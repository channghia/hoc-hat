// Tự nhận ngôn ngữ và chép lời bài hát bằng Whisper (transformers.js), chạy ngay trong trình duyệt.
import { pipeline, env, Tensor } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';
env.allowLocalModels = false;

let asr = null, asrKey = '';

// Câu Whisper hay "bịa" ở đoạn chỉ có nhạc, và dòng chỉ có dấu câu, ký hiệu (♪...).
// Lưu ý: không dùng \W, vì không có cờ u thì \W coi mọi chữ Nhật, Trung, Việt có dấu là "không phải chữ".
const JUNK = /(字幕|subtitles? by|thanks? for watching|thank you for watching|ご視聴|시청해 주셔서|請不吝點贊|订阅|訂閱|amara\.org|^[\p{P}\p{S}\s]*$)/iu;

// Dung lượng ước tính (MB) theo mô hình và cách chạy, để hỏi người dùng trước khi tải
// size: 'base' | 'small' | 'turbo' (large-v3-turbo, kỹ nhất, nặng nhất)
const MODELS = { base: 'onnx-community/whisper-base', small: 'onnx-community/whisper-small', turbo: 'onnx-community/whisper-large-v3-turbo' };
const SIZE_MB = { base: [120, 80], small: [450, 250], turbo: [550, 850] }; // [WebGPU, WASM]
const dtypeOf = (size, gpu) => gpu ? { encoder_model: size === 'turbo' ? 'q4' : 'fp32', decoder_model_merged: 'q4' } : 'q8';
export function dungLuongMB(size) { return SIZE_MB[size][navigator.gpu ? 0 : 1]; }
// transformers.js giữ file mô hình trong Cache Storage tên 'transformers-cache'
export async function daCoMoHinh(size) {
  const id = MODELS[size].split('/')[1];
  try {
    const keys = await (await caches.open('transformers-cache')).keys();
    return keys.some(r => r.url.includes(id) && r.url.endsWith('.onnx')) || keys.some(r => r.url.includes(id) && /onnx_data|\.onnx/.test(r.url));
  } catch { return false; }
}

// Đoán ngôn ngữ theo chữ viết của lời đã chép
export function doanNgonNgu(text) {
  const n = re => (text.match(re) || []).length;
  const kana = n(/[\u3040-\u30ff]/g), han = n(/[\u4e00-\u9fff]/g), hangul = n(/[\uac00-\ud7af]/g);
  const viet = n(/[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/gi), latin = n(/[a-z]/gi);
  if (kana > 0 && kana + han > latin) return 'ja';
  if (han > latin && han >= hangul) return 'zh';
  if (hangul > latin) return 'ko';
  if (viet >= 2) return 'vi';
  return latin ? 'en' : null;
}
// Số giây có giọng hát trong khoảng [t0, t1] (midi: 100 khung/giây, NaN là không có tiếng)
function hatTrong(midi, t0, t1) {
  let c = 0; for (let i = Math.max(0, Math.floor(t0 * 100)), e = Math.min(midi.length, Math.ceil(t1 * 100)); i < e; i++) if (!isNaN(midi[i])) c++;
  return c / 100;
}
// Chuỗi lặp vô nghĩa kiểu "ririririru", "lalala...": ít ký tự khác nhau so với độ dài
function lapVoNghia(text) {
  const ch = [...text.replace(/[\s\p{P}]/gu, '').toLowerCase()];
  if (ch.length < 8) return false;
  return new Set(ch).size / ch.length < 0.25 || /(.{1,4})\1{4,}/u.test(ch.join(''));
}

// Chỉ chọn trong Việt, Trung, Nhật. Chữ Latin không dấu (tiếng Anh xen vào, câu bịa) không tính.
export function chonNgonNgu(text) {
  const n = re => (text.match(re) || []).length;
  const kana = n(/[\u3040-\u30ff]/g), han = n(/[\u4e00-\u9fff]/g);
  const viet = n(/[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/gi);
  if (kana >= 3) return 'ja';
  if (han >= 5 && kana === 0) return 'zh';
  if (viet >= 3) return 'vi';
  return null;
}
export const TEN_NGON_NGU = { vi: 'Tiếng Việt', zh: 'Tiếng Trung', ja: 'Tiếng Nhật', ko: 'Tiếng Hàn', en: 'Tiếng Anh' };

// pcm16k: giọng đã tách, mono 16 kHz. lang: 'vi' | 'zh' | 'ja' hoặc rỗng để tự nhận.
// midi (tuỳ chọn): cao độ 100 khung/giây, NaN là không có tiếng; dùng để bỏ qua đoạn không có giọng hát
// và để nhận ngôn ngữ trên những đoạn hát nhiều nhất, không phải đoạn nhạc dạo.
// Trả về { lines: [{ t, end, text }], lang, auto }.
export async function chepLoi(pcm16k, { size = 'small', lang = '', midi = null, onStep = () => {} } = {}) {
  const model = MODELS[size];
  const device = navigator.gpu ? 'webgpu' : 'wasm';
  if (!asr || asrKey !== model + device) {
    const files = {};
    onStep('download', 0);
    asr = await pipeline('automatic-speech-recognition', model, {
      device,
      dtype: dtypeOf(size, device === 'webgpu'),
      progress_callback: p => {
        if (p.status === 'progress' && p.file && p.total) {
          files[p.file] = [p.loaded, p.total];
          const v = Object.values(files), got = v.reduce((s, x) => s + x[0], 0), all = v.reduce((s, x) => s + x[1], 0);
          onStep('download', all ? got / all : 0);
        }
      },
    });
    asrKey = model + device;
  }
  const SR = 16000, STEP = 28 * SR, WIN = 30 * SR, out = [];
  // số giây có giọng hát trong mỗi đoạn 30 giây
  const starts = []; for (let s = 0; s < pcm16k.length; s += STEP) if (pcm16k.length - s >= SR) starts.push(s);
  const sung = s => { if (!midi) return 30; let c = 0; for (let i = s / 160, e = Math.min(midi.length, (s + WIN) / 160); i < e; i++) if (!isNaN(midi[i])) c++; return c / 100; };
  const auto = !lang;
  let conf = null;
  if (auto) {
    // Nhận ngôn ngữ bằng chính Whisper trên 3 đoạn hát nhiều nhất (không dùng đoạn nhạc dạo).
    // transformers.js không tự nhận ngôn ngữ (thiếu tham số language là nó mặc định tiếng Anh),
    // nên tự chạy một bước giải mã sau <|startoftranscript|> rồi so xác suất các token <|vi|>, <|zh|>, <|ja|>.
    onStep('detect', 0);
    const pick = [...starts].sort((a, b) => sung(b) - sung(a)).slice(0, 3);
    try {
      const sc = await nhanNgonNgu(pick.map(s => pcm16k.subarray(s, Math.min(pcm16k.length, s + WIN))), p => onStep('detect', p));
      const best = Object.entries(sc).sort((a, b) => b[1] - a[1])[0];
      console.log('Nhận ngôn ngữ:', sc);
      lang = best[0]; conf = best[1];
    } catch (e) { console.warn('Không nhận được ngôn ngữ:', e); lang = ''; }
  }
  onStep('transcribe', 0);
  // Chép từng đoạn 30 giây để báo tiến độ; đoạn có dưới 1 giây giọng hát thì bỏ qua (đỡ chép bịa trên nhạc dạo)
  for (const s of starts) {
    if (sung(s) < 1) { onStep('transcribe', Math.min(1, (s + WIN) / pcm16k.length)); continue; }
    const part = pcm16k.subarray(s, Math.min(pcm16k.length, s + WIN));
    const opt = { return_timestamps: true, task: 'transcribe' };
    if (lang) opt.language = lang;
    const r = await asr(part, opt);
    for (const c of r.chunks || []) {
      const t0 = (c.timestamp[0] ?? 0) + s / SR, t1 = (c.timestamp[1] ?? (c.timestamp[0] + 3)) + s / SR;
      // bỏ phần chồng lấn đã chép ở đoạn trước
      if (out.length && t0 < out[out.length - 1].t1 - 0.5) continue;
      const text = c.text.trim();
      if (!text || JUNK.test(text)) continue;
      // Câu nằm trên đoạn gần như không có giọng hát, hoặc lặp vô nghĩa: có thể là câu bịa.
      // Không xoá (tránh mất lời thật), chỉ đánh dấu để người dùng tự quyết.
      const nghi = lapVoNghia(text) || (midi ? hatTrong(midi, t0, t1) < Math.max(0.3, 0.25 * (t1 - t0)) : false);
      if (out.length && out[out.length - 1].text === text && t0 - out[out.length - 1].t1 < 1) continue;
      out.push({ t0, t1, text, nghi });
    }
    onStep('transcribe', Math.min(1, (s + WIN) / pcm16k.length));
  }
  const lines = splitLines(out);
  return { lines, lang: lang || chonNgonNgu(lines.map(l => l.text).join(' ')) || '', auto, conf };
}

// Trả về xác suất trung bình (chỉ trong 3 tiếng) cho mỗi tiếng: { vi, zh, ja }
async function nhanNgonNgu(clips, onP) {
  const m = asr.model, gc = m.generation_config || {}, l2i = gc.lang_to_id || {};
  const ids = { vi: l2i['<|vi|>'] ?? 50278, zh: l2i['<|zh|>'] ?? 50260, ja: l2i['<|ja|>'] ?? 50266 };
  const sot = gc.decoder_start_token_id ?? 50258;
  const sc = { vi: 0, zh: 0, ja: 0 };
  for (const [k, c] of clips.entries()) {
    const { input_features } = await asr.processor(c);
    const out = await m({ input_features, decoder_input_ids: new Tensor('int64', BigInt64Array.from([BigInt(sot)]), [1, 1]) });
    const L = out.logits, V = L.dims[L.dims.length - 1], base = L.data.length - V;
    const v = {}; for (const l in ids) v[l] = Number(L.data[base + ids[l]]);
    const mx = Math.max(...Object.values(v)), z = Object.values(v).reduce((a, x) => a + Math.exp(x - mx), 0);
    for (const l in v) sc[l] += Math.exp(v[l] - mx) / z / clips.length;
    onP((k + 1) / clips.length);
  }
  return sc;
}

// Câu dài thì tách theo dấu câu / khoảng trắng, chia thời gian theo số chữ
function splitLines(chunks) {
  const lines = [];
  for (const c of chunks) {
    const parts = c.text.split(/(?<=[，。！？、,.!?])\s*|\s{2,}|(?<=[　-鿿가-힯])\s+(?=[　-鿿가-힯])/).map(s => s.replace(/[，。、,.]+$/, '').trim()).filter(Boolean);
    if (parts.length < 2 || c.t1 - c.t0 < 5) { lines.push({ t: c.t0, end: c.t1, text: c.text.replace(/[，。、,.]+$/, ''), nghi: c.nghi }); continue; }
    const total = parts.reduce((s, p) => s + p.length, 0); let acc = 0;
    for (const p of parts) { const a = acc; acc += p.length; lines.push({ t: c.t0 + (c.t1 - c.t0) * a / total, end: c.t0 + (c.t1 - c.t0) * acc / total, text: p, nghi: c.nghi }); }
  }
  return lines;
}
