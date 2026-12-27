// Căn lời bài vào giọng hát bằng "căn cưỡng bức" (CTC forced alignment), mô hình MMS-300M của Meta.
// Khác Whisper + can-loi.js: không chép lời rồi đi so chữ. Mô hình cho biết ở mỗi 20 ms âm nào (a–z) đang vang lên,
// còn lời đã biết trước, nên chỉ việc tìm cách xếp toàn bộ lời vào thời gian sao cho khớp tiếng hát nhất (Viterbi).
// Mô hình: onnx-community/mms-300m-1130-forced-aligner-ONNX, giấy phép CC-BY-NC 4.0 (chỉ dùng phi thương mại).
import { AutoModelForCTC, Tensor, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';
import { amDoc, phienAm, tachPhienAm } from './can-loi.js';
env.allowLocalModels = false;

const MODEL = 'onnx-community/mms-300m-1130-forced-aligner-ONNX';
// Bảng ký tự của mô hình (vocab.json); 0 là ô trống (blank)
const VOCAB = { a: 4, i: 5, e: 6, n: 7, o: 8, u: 9, t: 10, s: 11, r: 12, m: 13, k: 14, l: 15, d: 16, g: 17, h: 18, y: 19, b: 20, p: 21, w: 22, c: 23, v: 24, j: 25, z: 26, f: 27, "'": 28, q: 29, x: 30 };
const NV = 31, SR = 16000, HOP = 320;   // 1 khung = 20 ms
export const KHUNG_GIAY = SR / HOP;
export const DUNG_LUONG_MB = 240;

export async function daCoMoHinh() {
  try { return (await (await caches.open('transformers-cache')).keys()).some(r => r.url.includes(MODEL) && r.url.includes('.onnx')); } catch { return false; }
}

let model = null, gpu = null, boGpu = false;
async function napMoHinh(onP, opt) {
  if (model) return model;
  const files = {}; gpu = boGpu ? null : await globalThis.navigator?.gpu?.requestAdapter().catch(() => null);   // có navigator.gpu chưa chắc có card dùng được
  model = await AutoModelForCTC.from_pretrained(MODEL, {
    device: gpu ? 'webgpu' : 'wasm', dtype: 'q4', ...opt,
    progress_callback: p => {
      if (p.status !== 'progress' || !p.total) return;
      files[p.file] = [p.loaded, p.total];
      const v = Object.values(files); onP(v.reduce((s, x) => s + x[0], 0) / v.reduce((s, x) => s + x[1], 0));
    },
  });
  return model;
}

// Chạy mô hình trên cả bài (mono 16 kHz). Trả về log xác suất: Float32Array T × 31.
// Cắt cửa sổ 30 giây, mỗi bên thừa 2 giây rồi bỏ đi, để chỗ nối không bị sai.
export async function phatXa(pcm, o = {}) {
  try { return await chayMoHinh(pcm, o); }
  catch (e) {   // card đồ họa báo lỗi: chạy lại bằng CPU (chậm hơn nhiều nhưng cùng kết quả)
    if (!gpu) throw e;
    console.warn('WebGPU lỗi, chuyển sang CPU:', e); model = null; boGpu = true;
    return await chayMoHinh(pcm, o);
  }
}
async function chayMoHinh(pcm, { onStep = () => {}, opt = {} } = {}) {
  onStep('download', 0);
  const m = await napMoHinh(p => onStep('download', p), opt);
  const LOI = 26 * SR, BIEN = 2 * SR, T = Math.ceil(pcm.length / HOP), out = new Float32Array(T * NV);
  for (let t = 0; t < T; t++) out.fill(-20, t * NV + 1, (t + 1) * NV);   // mặc định: im lặng
  onStep('listen', 0);
  for (let s = 0; s < pcm.length; s += LOI) {
    const a = Math.max(0, s - BIEN), b = Math.min(pcm.length, s + LOI + BIEN), x = new Float32Array(Math.max(b - a, SR));
    x.set(pcm.subarray(a, b));
    let tb = 0, ph = 0; for (const v of x) tb += v; tb /= x.length; for (const v of x) ph += (v - tb) ** 2; ph /= x.length;
    if (ph > 1e-8) {   // đoạn hoàn toàn im lặng thì khỏi chạy
      const k = 1 / Math.sqrt(ph + 1e-7); for (let i = 0; i < x.length; i++) x[i] = (x[i] - tb) * k;
      const { logits } = await m({ input_values: new Tensor('float32', x, [1, x.length]) });
      const L = logits.data, n = logits.dims[1], bo = (s - a) / HOP, het = Math.min(T, Math.ceil(Math.min(pcm.length, s + LOI) / HOP));
      for (let t = s / HOP; t < het; t++) {
        const o = Math.min(n - 1, t - s / HOP + bo) * NV; let mx = -Infinity, z = 0;
        for (let v = 0; v < NV; v++) mx = Math.max(mx, Number(L[o + v]));
        for (let v = 0; v < NV; v++) z += Math.exp(Number(L[o + v]) - mx);
        z = mx + Math.log(z);
        for (let v = 0; v < NV; v++) out[t * NV + v] = Number(L[o + v]) - z;
      }
      logits.dispose?.();
    }
    onStep('listen', Math.min(1, (s + LOI) / pcm.length));
  }
  return out;
}

export const maHoa = s => [...s.toLowerCase()].map(c => VOCAB[c]).filter(Boolean);

// Xếp các câu (mỗi câu là mảng mã ký tự) vào lưới log xác suất. PHAT_LA: điểm trừ mỗi khung khi coi tiếng hát
// giữa hai câu là "tiếng lạ" (bè phụ, câu láy không có trong lời), để tiếng đó không kéo lệch câu thật.
// Trả về mỗi câu { t, end, diem } (giây; diem 0..1: mức chắc chắn) hoặc null nếu câu không có ký tự đọc được.
export function xepCau(logp, cau, { PHAT_LA = 1.5 } = {}) {
  const T = logp.length / NV;
  // Trạng thái: 0 = nghỉ/tiếng lạ; mỗi ký tự 1 trạng thái, sau mỗi ký tự 1 ô trống (sau ký tự cuối câu: nghỉ/tiếng lạ)
  const ma = [-1], cuaCau = [-1];
  cau.forEach((c, i) => c.forEach((k, j) => { ma.push(k); cuaCau.push(i); ma.push(j === c.length - 1 ? -1 : 0); cuaCau.push(-1); }));
  const S = ma.length, tot = new Float32Array(T);
  for (let t = 0; t < T; t++) { let m = -Infinity; for (let v = 0; v < NV; v++) m = Math.max(m, logp[t * NV + v]); tot[t] = m; }
  if (S < 3 || T < S / 2) return cau.map(() => null);
  const di = new Uint8Array(T * S); let p = new Float32Array(S).fill(-Infinity), q = new Float32Array(S);
  const phat = (t, s) => ma[s] === -1 ? Math.max(logp[t * NV], tot[t] - PHAT_LA) : logp[t * NV + ma[s]];
  p[0] = phat(0, 0); p[1] = phat(0, 1);
  for (let t = 1; t < T; t++) {
    for (let s = 0; s < S; s++) {
      let b = p[s], d = 0;
      if (s > 0 && p[s - 1] > b) { b = p[s - 1]; d = 1; }
      if (s > 1 && s % 2 === 1 && ma[s] !== ma[s - 2] && p[s - 2] > b) { b = p[s - 2]; d = 2; }   // bỏ qua ô trống giữa hai ký tự khác nhau
      q[s] = b + phat(t, s); di[t * S + s] = d;
    }
    [p, q] = [q, p];
  }
  let s = p[S - 1] >= p[S - 2] ? S - 1 : S - 2;
  const dau = new Int32Array(S).fill(-1), cuoi = new Int32Array(S).fill(-1), cao = new Float32Array(S).fill(-Infinity);
  for (let t = T - 1; t >= 0; t--) { if (cuoi[s] < 0) cuoi[s] = t; dau[s] = t; if (s % 2) cao[s] = Math.max(cao[s], logp[t * NV + ma[s]]); s -= di[t * S + s]; }
  const ra = cau.map(() => null);
  for (let k = 1; k < S; k += 2) {
    const r = ra[cuaCau[k]] ||= { t: dau[k] / KHUNG_GIAY, end: 0, diem: 0, n: 0, chu: [] };
    r.end = (cuoi[k] + 1) / KHUNG_GIAY; r.diem += Math.exp(cao[k]); r.n++; r.chu.push(dau[k] / KHUNG_GIAY);
  }
  for (const r of ra) if (r) r.diem /= r.n;
  return ra;
}

// ---- Lời bài -> chữ cái a–z mà mô hình hiểu ----
const HAN_DAU = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h'];
const HAN_GIUA = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i'];
const HAN_CUOI = ['', 'k', 'k', 'k', 'n', 'n', 'n', 't', 'l', 'k', 'm', 'l', 'l', 'l', 'l', 'l', 'm', 'p', 'p', 't', 't', 'ng', 't', 't', 'k', 't', 'p', 't'];
const hanLatin = s => s.replace(/[가-힣]/g, c => { const k = c.charCodeAt(0) - 0xac00; return HAN_DAU[Math.floor(k / 588)] + HAN_GIUA[Math.floor(k % 588 / 28)] + HAN_CUOI[k % 28]; });
async function chuLatin(lang, base) {
  if (lang === 'ko') return hanLatin;
  const doc = await amDoc(lang, base);
  if (lang === 'ja') { await phienAm('ja', base); return s => self.wanakana.toRomaji(doc(s).join('')); }   // phienAm nạp sẵn wanakana
  return s => doc(s).join('');
}

// Căn cả bài. cau: mảng câu lời; lang: 'zh' | 'ja' | 'vi' | 'ko' | 'en'...
// Trả về { lines: [{ t, end, text, doan, nghi }], diem } giống canLoi; nghi = nên nghe lại để kiểm.
export async function canLoiCtc(pcm, cau, lang, { base = './', onStep, opt } = {}) {
  const doc = await chuLatin(lang, base), ma = cau.map(l => maHoa(doc(tachPhienAm(l).text)));
  const r = xepCau(await phatXa(pcm, { onStep, opt }), ma), n = cau.length, het = pcm.length / SR;
  const lines = cau.map((text, i) => {
    if (r[i]) return { t: r[i].t, end: r[i].end, text, doan: false, nghi: r[i].diem < NGHI, diem: r[i].diem };
    let a = i - 1; while (a >= 0 && !r[a]) a--;   // câu không có chữ đọc được: chia đều khoảng giữa hai câu bên cạnh
    let b = i + 1; while (b < n && !r[b]) b++;
    const ta = a >= 0 ? r[a].end : 0, tb = b < n ? r[b].t : het, t = ta + (tb - ta) * (i - a) / (b - a);
    return { t, end: t + (tb - ta) / (b - a), text, doan: true, nghi: true, diem: 0 };
  });
  return { lines, diem: lines.reduce((s, l) => s + l.diem, 0) / Math.max(1, n) };
}
const NGHI = 0.3;   // thử trên 232 câu: bắt đủ 9/9 câu lệch quá 1 giây, tô vàng 45 câu
