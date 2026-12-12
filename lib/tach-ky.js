// Tách kỹ, hai bước:
//  1. Giọng / nhạc nền: Mel-Band RoFormer bản vocals của Kimberley Jensen (xuất ONNX float16 bởi audiojs, MIT).
//     Mô hình tách giọng tốt nhất chạy được trong trình duyệt; ít nhầm sáo, kèn thành giọng hơn bản kara2.
//     Nhạc nền = bản gốc − giọng.
//  2. Bè: Mel-Band RoFormer "duality kara2 student" (Apache-2.0, xuất ONNX bởi Musetric) chạy trên phần giọng
//     của bước 1; giọng chính = giọng − bè.
// Bước 2 — STFT, iSTFT, chia khúc làm ở đây (theo đúng quy ước của Musetric):
// 44,1 kHz, n_fft 2048, hop 441, cửa sổ Hann tuần hoàn, đệm phản xạ 1024 mẫu, khúc 1100 khung (≈11 giây),
// bước 8 giây, ghép khúc bằng trọng số Hamming. Mô hình cần WebGPU.
import * as ort from 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/ort.webgpu.min.mjs';
import { resample, doToNhac, ghiFile } from './tach-giong.js';

const REPO = 'https://huggingface.co/musetric/mel-band-roformer-duality-kara2-student-onnx/resolve/48a53200678a45f88e21dc1af957f1e4b55ba5ae/';
const FILES = {
  model: { name: 'duality_kara2_student_core_t1100.onnx', bytes: 6230015, sha256: '86a884e0225233a7d77f88e60d9a7e2febdb0d386d19ddc9476fcf51ed858228' },
  data: { name: 'duality_kara2_student_core_t1100.onnx.data', bytes: 235400588, sha256: '176673d2446d8578976dd1a17ebca5fa0651dd23446967ff44fad5bf22c45d5c' },
};
// Bước 1: Kim Mel-Band RoFormer (vocals). Vào mix_spec, ra stems_spec (phổ giọng), cùng dạng [1, 4, 1025, 801]:
// kênh L thực, L ảo, R thực, R ảo; STFT n 2048, hop 441, Hann 2048, không chuẩn hoá, có đệm phản xạ ở giữa.
// Khúc 8 giây, bước 4 giây, mờ dần 0,8 giây ở hai đầu, đầu bài và cuối bài đệm phản xạ (như demix() của ZFTurbo).
const KIM_REPO = 'https://huggingface.co/audiojs/mel-roformer/resolve/c1aba02c00a0bee852d6754fe6ede8164f90a4b3/';
const KIM = { name: 'mel-roformer.fp16.onnx', bytes: 464050097, sha256: 'adcbbb826f12453fbb86652b503242d565a9c81cdef1bca2fe0e54752eba91ef' };
export const DUNG_LUONG_KY_MB = Math.round((FILES.model.bytes + FILES.data.bytes + KIM.bytes) / 1e6);
const CACHE = 'hochat-models-v1';
export const SR = 44100, NFFT = 2048, HOP = 441, FRAMES = 1100, PAD = NFFT / 2, BINS = NFFT / 2 + 1;
export const CHUNK = HOP * (FRAMES - 1), STEP = 8 * SR;

export const hoTroKy = () => !!navigator.gpu;
export async function daCoMoHinhKy() {
  try { const c = await caches.open(CACHE); return !!(await c.match(REPO + FILES.data.name)) && !!(await c.match(REPO + FILES.model.name)) && !!(await c.match(KIM_REPO + KIM.name)); } catch { return false; }
}

async function taiFile(f, onBytes, repo = REPO) {
  const url = repo + f.name;
  let cache = null;
  try { cache = await caches.open(CACHE); const hit = await cache.match(url); if (hit) { const b = new Uint8Array(await hit.arrayBuffer()); onBytes(b.length); return b; } } catch { cache = null; }
  let res; try { res = await fetch(url); } catch { throw new Error('Không tải được mô hình tách kỹ từ Hugging Face. Kiểm tra mạng rồi thử lại.'); }
  if (!res.ok) throw new Error('Không tải được mô hình tách kỹ (' + res.status + ')');
  const reader = res.body.getReader(), chunks = []; let got = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); got += value.length; onBytes(got); }
  const buf = new Uint8Array(got); let o = 0; for (const c of chunks) { buf.set(c, o); o += c.length; }
  const hex = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', buf)), x => x.toString(16).padStart(2, '0')).join('');
  if (buf.length !== f.bytes || hex !== f.sha256) throw new Error('File mô hình tách kỹ tải về bị lỗi, thử lại.');
  if (cache) cache.put(url, new Response(buf.slice(), { headers: { 'Content-Type': 'application/octet-stream' } })).catch(() => {});
  return buf;
}

// Tải cả hai mô hình trước (một thanh tiến độ), nạp từng cái khi dùng để không giữ cả hai trong bộ nhớ.
async function taiHet(onStep) {
  onStep('download', 0);
  const total = FILES.model.bytes + FILES.data.bytes + KIM.bytes, got = [0, 0, 0], bao = () => onStep('download', (got[0] + got[1] + got[2]) / total);
  const kim = await taiFile(KIM, x => { got[0] = x; bao(); }, KIM_REPO);
  const model = await taiFile(FILES.model, x => { got[1] = x; bao(); });
  const data = await taiFile(FILES.data, x => { got[2] = x; bao(); });
  return { kim, model, data };
}
async function moKara(f) {
  return ort.InferenceSession.create(f.model, { executionProviders: ['webgpu'], externalData: [{ path: FILES.data.name, data: f.data }] });
}
async function moKim(f) {
  return ort.InferenceSession.create(f.kim, { executionProviders: ['webgpu'] });
}

// ---- FFT phức radix-2, kích thước NFFT ----
const LOG = Math.log2(NFFT), REV = new Uint16Array(NFFT), COS = new Float64Array(NFFT / 2), SIN = new Float64Array(NFFT / 2);
for (let i = 0; i < NFFT; i++) { let r = 0; for (let b = 0; b < LOG; b++) r |= ((i >> b) & 1) << (LOG - 1 - b); REV[i] = r; }
for (let k = 0; k < NFFT / 2; k++) { COS[k] = Math.cos(2 * Math.PI * k / NFFT); SIN[k] = Math.sin(2 * Math.PI * k / NFFT); }
const WIN = Float64Array.from({ length: NFFT }, (_, n) => 0.5 - 0.5 * Math.cos(2 * Math.PI * n / NFFT));
function fft(re, im, inv) {
  for (let i = 0; i < NFFT; i++) { const j = REV[i]; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let len = 2; len <= NFFT; len <<= 1) {
    const half = len >> 1, step = NFFT / len;
    for (let i = 0; i < NFFT; i += len) for (let k = 0; k < half; k++) {
      const wr = COS[k * step], wi = inv ? SIN[k * step] : -SIN[k * step];
      const a = i + k, b = a + half, xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr;
      re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
    }
  }
}
const reflect = (i, n) => (i < 0 ? -i : i >= n ? 2 * n - 2 - i : i);

// x: [L, R] mỗi kênh dài CHUNK. Trả về mảng [1, 2050, 1100, 2]: chỉ số ((tần số*2 + kênh)*1100 + khung)*2 + (thực|ảo)
export function stftChunk(x) {
  const out = new Float32Array(BINS * 2 * FRAMES * 2), re = new Float64Array(NFFT), im = new Float64Array(NFFT);
  for (let ch = 0; ch < 2; ch++) for (let f = 0; f < FRAMES; f++) {
    const src = x[ch];
    for (let n = 0; n < NFFT; n++) { re[n] = src[reflect(f * HOP + n - PAD, CHUNK)] * WIN[n]; im[n] = 0; }
    fft(re, im, false);
    for (let k = 0; k < BINS; k++) { const o = ((k * 2 + ch) * FRAMES + f) * 2; out[o] = re[k]; out[o + 1] = im[k]; }
  }
  return out;
}
// spec như trên (sau khi nhân mặt nạ). Trả về [L, R] dài CHUNK.
export function istftChunk(spec) {
  const re = new Float64Array(NFFT), im = new Float64Array(NFFT), out = [];
  for (let ch = 0; ch < 2; ch++) {
    const acc = new Float64Array(CHUNK + NFFT), env = new Float64Array(CHUNK + NFFT);
    for (let f = 0; f < FRAMES; f++) {
      for (let k = 0; k < BINS; k++) { const o = ((k * 2 + ch) * FRAMES + f) * 2; re[k] = spec[o]; im[k] = spec[o + 1]; }
      for (let k = 1; k < NFFT / 2; k++) { re[NFFT - k] = re[k]; im[NFFT - k] = -im[k]; }
      im[0] = 0; im[NFFT / 2] = 0;
      fft(re, im, true);
      const base = f * HOP; // vị trí trong khung đã đệm PAD
      for (let n = 0; n < NFFT; n++) { const w = WIN[n]; acc[base + n] += re[n] / NFFT * w; env[base + n] += w * w; }
    }
    const y = new Float32Array(CHUNK);
    for (let i = 0; i < CHUNK; i++) { const e = env[i + PAD]; y[i] = e > 1e-8 ? acc[i + PAD] / e : 0; }
    out.push(y);
  }
  return out;
}
// Nhân phức S với các mặt nạ đầu tiên của `masks` ([2, 2050, 1100, 2]); n = 1: giọng, n = 2: bè
export function nhanMatNa(S, masks, n) {
  const P = S.length, out = Float32Array.from(S);
  for (let m = 0; m < n; m++) for (let o = 0; o < P; o += 2) {
    const mr = masks[m * P + o], mi = masks[m * P + o + 1], r = out[o], i = out[o + 1];
    out[o] = r * mr - i * mi; out[o + 1] = r * mi + i * mr;
  }
  return out;
}
export function keHoach(len) {
  const u = [];
  for (let s = 0; s < len; s += STEP) { if (s + CHUNK <= len) u.push(s); else { u.push(Math.max(0, len - CHUNK)); break; } }
  return [...new Set(u)];
}

// ---- Bước 1: Kim Mel-Band RoFormer ----
export const KC = 8 * SR, KF = KC / HOP + 1, KSTEP = KC / 2, KFADE = KC / 10;
// x: [L, R] dài KC. Ra Float32Array [4, BINS, KF]: chỉ số ((kênh*2 + thực|ảo) * BINS + tần số) * KF + khung
export function stftKim(x) {
  const out = new Float32Array(4 * BINS * KF), re = new Float64Array(NFFT), im = new Float64Array(NFFT);
  for (let ch = 0; ch < 2; ch++) for (let f = 0; f < KF; f++) {
    const src = x[ch];
    for (let n = 0; n < NFFT; n++) { re[n] = src[reflect(f * HOP + n - PAD, KC)] * WIN[n]; im[n] = 0; }
    fft(re, im, false);
    for (let k = 0; k < BINS; k++) { out[((ch * 2) * BINS + k) * KF + f] = re[k]; out[((ch * 2 + 1) * BINS + k) * KF + f] = im[k]; }
  }
  return out;
}
export function istftKim(spec) {
  const re = new Float64Array(NFFT), im = new Float64Array(NFFT), out = [];
  for (let ch = 0; ch < 2; ch++) {
    const acc = new Float64Array(KC + NFFT), env = new Float64Array(KC + NFFT);
    for (let f = 0; f < KF; f++) {
      for (let k = 0; k < BINS; k++) { re[k] = spec[((ch * 2) * BINS + k) * KF + f]; im[k] = spec[((ch * 2 + 1) * BINS + k) * KF + f]; }
      for (let k = 1; k < NFFT / 2; k++) { re[NFFT - k] = re[k]; im[NFFT - k] = -im[k]; }
      im[0] = 0; im[NFFT / 2] = 0;
      fft(re, im, true);
      const base = f * HOP;
      for (let n = 0; n < NFFT; n++) { const w = WIN[n]; acc[base + n] += re[n] / NFFT * w; env[base + n] += w * w; }
    }
    const y = new Float32Array(KC);
    for (let i = 0; i < KC; i++) { const e = env[i + PAD]; y[i] = e > 1e-8 ? acc[i + PAD] / e : 0; }
    out.push(y);
  }
  return out;
}
// L, R: bản gốc. chay(spec) -> phổ giọng cùng dạng. Trả về giọng [L, R] cùng độ dài bản gốc.
export async function tachKim(L, R, chay, onP = () => {}) {
  const n = L.length, pad = n > 2 * (KC - KSTEP) ? KC - KSTEP : 0, P = n + 2 * pad;
  const X = [L, R].map(c => { const a = new Float32Array(P); for (let i = 0; i < P; i++) a[i] = c[reflect(i - pad, n)]; return a; });
  const V = [new Float32Array(P), new Float32Array(P)], W = new Float32Array(P);
  const starts = []; for (let s = 0; s < P; s += KSTEP) starts.push(s);
  for (const [k, s] of starts.entries()) {
    const len = Math.min(KC, P - s), x = X.map(c => { const a = new Float32Array(KC); a.set(c.subarray(s, s + len)); return a; });
    const v = istftKim(await chay(stftKim(x)));
    const first = k === 0, last = s + KSTEP >= P;
    for (let i = 0; i < len; i++) {
      let w = 1;
      if (!first && i < KFADE) w = i / KFADE;
      if (!last && i >= KC - KFADE) w = Math.min(w, (KC - i) / KFADE);
      V[0][s + i] += v[0][i] * w; V[1][s + i] += v[1][i] * w; W[s + i] += w;
    }
    onP((k + 1) / starts.length);
    await new Promise(r => setTimeout(r, 0));
  }
  const out = [new Float32Array(n), new Float32Array(n)];
  for (let i = 0; i < n; i++) { const w = Math.max(W[i + pad], 1e-10); out[0][i] = V[0][i + pad] / w; out[1][i] = V[1][i + pad] / w; }
  return out;
}

// ---- Bước 2: kara2 ----
// L, R: bản gốc 44,1 kHz. chay(input Float32Array) -> Float32Array mặt nạ. Trả về { V: [L,R], B: [L,R] }
export async function tachCore(L, R, chay, onP = () => {}) {
  const len = L.length, V = [new Float32Array(len), new Float32Array(len)], B = [new Float32Array(len), new Float32Array(len)], W = new Float32Array(len);
  const plan = keHoach(len), wt = Float32Array.from({ length: CHUNK }, (_, p) => 0.54 - 0.46 * Math.cos(2 * Math.PI * p / CHUNK));
  for (const [k, s] of plan.entries()) {
    const x = [L, R].map(c => { const a = new Float32Array(CHUNK); a.set(c.subarray(s, Math.min(len, s + CHUNK))); return a; });
    const S = stftChunk(x), masks = await chay(S);
    const v = istftChunk(nhanMatNa(S, masks, 1)), b = istftChunk(nhanMatNa(S, masks, 2));
    for (let i = 0, e = Math.min(CHUNK, len - s); i < e; i++) {
      const w = wt[i]; W[s + i] += w;
      V[0][s + i] += v[0][i] * w; V[1][s + i] += v[1][i] * w; B[0][s + i] += b[0][i] * w; B[1][s + i] += b[1][i] * w;
    }
    onP((k + 1) / plan.length);
    await new Promise(r => setTimeout(r, 0));
  }
  for (let i = 0; i < len; i++) { const w = Math.max(W[i], 1e-10); V[0][i] /= w; V[1][i] /= w; B[0][i] /= w; B[1][i] /= w; }
  return { V, B };
}

// Giống tachBai nhưng kỹ hơn. Trả về giong16k (giọng chính), nhacRms, duration và lamFile(khoang) ghi
// { giong (toàn bộ giọng), giongChinh, be, nhac }.
export async function tachKy(blob, onStep = () => {}) {
  if (!navigator.gpu) throw new Error('Tách kỹ cần WebGPU (Chrome hoặc Edge mới trên máy tính). Hãy chọn Tách nhanh.');
  const f = await taiHet(onStep);
  onStep('decode', 0);
  const ctx = new (self.AudioContext || self.webkitAudioContext)({ sampleRate: SR });
  const audio = await ctx.decodeAudioData(await blob.arrayBuffer()); ctx.close();
  const L = audio.getChannelData(0), R = audio.numberOfChannels > 1 ? audio.getChannelData(1) : L;
  const doc = async t => (t.getData ? await t.getData() : t.data);
  // Bước 1 (khoảng 3/4 thời gian): giọng và nhạc nền
  onStep('init', 0);
  let ses = await moKim(f); f.kim = null;
  onStep('separate', 0);
  const V = await tachKim(L, R, async S => { const r = await ses.run({ [ses.inputNames[0]]: new ort.Tensor('float32', S, [1, 4, BINS, KF]) }); return doc(r[ses.outputNames[0]]); }, p => onStep('separate', p * 0.75));
  await ses.release?.(); ses = null;
  // Bước 2: bè trong phần giọng
  ses = await moKara(f);
  const { B } = await tachCore(V[0], V[1], async S => { const r = await ses.run({ [ses.inputNames[0]]: new ort.Tensor('float32', S, [1, BINS * 2, FRAMES, 2]) }); return doc(r[ses.outputNames[0]]); }, p => onStep('separate', 0.75 + p * 0.25));
  await ses.release?.(); ses = null;
  onStep('encode', 0);
  const len = L.length, mono = new Float32Array(len);
  for (let i = 0; i < len; i++) mono[i] = 0.5 * (V[0][i] - B[0][i] + V[1][i] - B[1][i]);
  const giong16k = await resample(mono, SR, 16000);
  return { giong16k, nhacRms: doToNhac(L, R, V, SR), duration: len / SR, lamFile: khoang => ghiFile({ L, R, V, B, sr: SR }, khoang) };
}
