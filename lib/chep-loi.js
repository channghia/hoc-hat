// Tự nhận ngôn ngữ và chép lời bài hát bằng Whisper (transformers.js), chạy ngay trong trình duyệt.
import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';
env.allowLocalModels = false;

let asr = null, asrKey = '';

// Câu Whisper hay "bịa" ở đoạn chỉ có nhạc, và dòng chỉ có dấu câu, ký hiệu (♪...).
// Lưu ý: không dùng \W, vì không có cờ u thì \W coi mọi chữ Nhật, Trung, Việt có dấu là "không phải chữ".
const JUNK = /(字幕|subtitles? by|thanks? for watching|thank you for watching|ご視聴|시청해 주셔서|請不吝點贊|订阅|訂閱|amara\.org|^[\p{P}\p{S}\s]*$)/iu;

// Dung lượng ước tính (MB) theo mô hình và cách chạy, để hỏi người dùng trước khi tải
export function dungLuongMB(big) {
  const gpu = !!navigator.gpu;
  return big ? (gpu ? 450 : 250) : (gpu ? 120 : 80);
}
// transformers.js giữ file mô hình trong Cache Storage tên 'transformers-cache'
export async function daCoMoHinh(big) {
  const id = big ? 'whisper-small' : 'whisper-base';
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
export const TEN_NGON_NGU = { vi: 'Tiếng Việt', zh: 'Tiếng Trung', ja: 'Tiếng Nhật', ko: 'Tiếng Hàn', en: 'Tiếng Anh' };

// pcm16k: giọng đã tách, mono 16 kHz. lang: 'vi' | 'zh' | 'ja' hoặc rỗng để tự nhận.
// Trả về { lines: [{ t, end, text }], lang }.
export async function chepLoi(pcm16k, { big = false, lang = '', onStep = () => {} } = {}) {
  const model = big ? 'onnx-community/whisper-small' : 'onnx-community/whisper-base';
  const device = navigator.gpu ? 'webgpu' : 'wasm';
  if (!asr || asrKey !== model + device) {
    const files = {};
    onStep('download', 0);
    asr = await pipeline('automatic-speech-recognition', model, {
      device,
      dtype: device === 'webgpu' ? { encoder_model: 'fp32', decoder_model_merged: 'q4' } : 'q8',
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
  onStep('transcribe', 0);
  // Chép từng đoạn 30 giây để báo tiến độ
  const SR = 16000, STEP = 28 * SR, WIN = 30 * SR, out = [];
  for (let s = 0; s < pcm16k.length; s += STEP) {
    const part = pcm16k.subarray(s, Math.min(pcm16k.length, s + WIN));
    if (part.length < SR) break;
    const opt = { return_timestamps: true, task: 'transcribe' };
    if (lang) opt.language = lang;
    const r = await asr(part, opt);
    for (const c of r.chunks || []) {
      const t0 = (c.timestamp[0] ?? 0) + s / SR, t1 = (c.timestamp[1] ?? (c.timestamp[0] + 3)) + s / SR;
      // bỏ phần chồng lấn đã chép ở đoạn trước
      if (out.length && t0 < out[out.length - 1].t1 - 0.5) continue;
      const text = c.text.trim();
      if (!text || JUNK.test(text)) continue;
      if (out.length && out[out.length - 1].text === text && t0 - out[out.length - 1].t1 < 1) continue;
      out.push({ t0, t1, text });
    }
    // Đoạn đầu có lời thì chốt ngôn ngữ cho cả bài, tránh mỗi đoạn 30 giây nhận một kiểu
    if (!lang) lang = doanNgonNgu(out.map(c => c.text).join(' ')) || '';
    onStep('transcribe', Math.min(1, (s + WIN) / pcm16k.length));
  }
  const lines = splitLines(out);
  return { lines, lang: lang || doanNgonNgu(lines.map(l => l.text).join(' ')) };
}

// Câu dài thì tách theo dấu câu / khoảng trắng, chia thời gian theo số chữ
function splitLines(chunks) {
  const lines = [];
  for (const c of chunks) {
    const parts = c.text.split(/(?<=[，。！？、,.!?])\s*|\s{2,}|(?<=[　-鿿가-힯])\s+(?=[　-鿿가-힯])/).map(s => s.replace(/[，。、,.]+$/, '').trim()).filter(Boolean);
    if (parts.length < 2 || c.t1 - c.t0 < 5) { lines.push({ t: c.t0, end: c.t1, text: c.text.replace(/[，。、,.]+$/, '') }); continue; }
    const total = parts.reduce((s, p) => s + p.length, 0); let acc = 0;
    for (const p of parts) { const a = acc; acc += p.length; lines.push({ t: c.t0 + (c.t1 - c.t0) * a / total, end: c.t0 + (c.t1 - c.t0) * acc / total, text: p }); }
  }
  return lines;
}
