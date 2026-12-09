// Tách giọng ca sĩ ngay trong trình duyệt bằng Demucs (HTDemucs, ONNX Runtime Web).
// Nên chạy trên máy tính: mô hình nặng khoảng 172 MB, tách một bài mất vài phút.
import * as ort from 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/ort.webgpu.min.mjs';
import { DemucsProcessor } from './demucs/processor.js';
import { CONSTANTS } from './demucs/constants.js';

const MODEL_URL = CONSTANTS.DEFAULT_MODEL_URL;
const CACHE = 'hochat-models-v1';
let proc = null;

// Tải mô hình một lần rồi giữ trong bộ nhớ đệm của trình duyệt
async function modelBuffer(onDl) {
  let cache = null;
  try { cache = await caches.open(CACHE); const hit = await cache.match(MODEL_URL); if (hit) return await hit.arrayBuffer(); } catch { cache = null; }
  let res; try { res = await fetch(MODEL_URL); } catch { throw new Error('Không tải được mô hình tách giọng từ Hugging Face. Kiểm tra mạng rồi thử lại.'); }
  if (!res.ok) throw new Error('Không tải được mô hình (' + res.status + ')');
  const total = +res.headers.get('Content-Length') || 172e6, reader = res.body.getReader(), chunks = [];
  let got = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); got += value.length; onDl(got, total); }
  const buf = new Uint8Array(got); let o = 0; for (const c of chunks) { buf.set(c, o); o += c.length; }
  if (cache) cache.put(MODEL_URL, new Response(buf.slice().buffer, { headers: { 'Content-Type': 'application/octet-stream' } })).catch(() => {});
  return buf.buffer;
}

function wav16(pcm, sr) {
  const b = new ArrayBuffer(44 + pcm.length * 2), v = new DataView(b), w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + pcm.length * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, pcm[i])) * 32767, true);
  return new Blob([b], { type: 'audio/wav' });
}

export function wavStereo(L, R, sr) {
  const n = L.length, b = new ArrayBuffer(44 + n * 4), v = new DataView(b), w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 4, true);
  const c = x => Math.max(-1, Math.min(1, x)) * 32767;
  for (let i = 0, o = 44; i < n; i++, o += 4) { v.setInt16(o, c(L[i]), true); v.setInt16(o + 2, c(R[i]), true); }
  return new Blob([b], { type: 'audio/wav' });
}

export async function resample(x, from, to) {
  const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(x.length * to / from)), to);
  const b = off.createBuffer(1, x.length, from); b.copyToChannel(x, 0);
  const s = off.createBufferSource(); s.buffer = b; s.connect(off.destination); s.start();
  return (await off.startRendering()).getChannelData(0).slice();
}

async function loadProc(onStep) {
  ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 2) : 1;
  if (proc) return;
  onStep('download', 0);
  const buf = await modelBuffer((a, t) => onStep('download', a / t));
  onStep('init', 0);
  proc = new DemucsProcessor({ ort, onlyTrack: 'vocals', sessionOptions: { executionProviders: navigator.gpu ? ['webgpu', 'wasm'] : ['wasm'] } });
  await proc.loadModel(buf);
}

// Tách bài thành 2 phần: giọng ca sĩ và nhạc nền (nhạc nền = bản gốc trừ giọng, nên không mất nhạc cụ nào).
// Trả về { giong, nhac } là WAV stereo 44.1 kHz, cùng giong16k (Float32Array mono 16 kHz) để chép lời và dò cao độ.
export async function tachBai(blob, onStep = () => {}) {
  await loadProc(onStep);
  onStep('decode', 0);
  const SR = CONSTANTS.SAMPLE_RATE, ctx = new (self.AudioContext || self.webkitAudioContext)({ sampleRate: SR });
  const audio = await ctx.decodeAudioData(await blob.arrayBuffer());
  ctx.close();
  const L = audio.getChannelData(0), R = audio.numberOfChannels > 1 ? audio.getChannelData(1) : L;
  proc.onProgress = p => onStep('separate', p.progress);
  const v = (await proc.separate(L, R)).vocals;
  onStep('encode', 0);
  const giong = wavStereo(v.left, v.right, SR);
  const mono = new Float32Array(L.length);
  for (let i = 0; i < mono.length; i++) mono[i] = 0.5 * (v.left[i] + v.right[i]);
  // nhạc nền: ghi đè lên mảng giọng để đỡ tốn bộ nhớ
  for (let i = 0; i < L.length; i++) { v.left[i] = L[i] - v.left[i]; v.right[i] = R[i] - v.right[i]; }
  const nhac = wavStereo(v.left, v.right, SR);
  // độ to của nhạc nền mỗi 10 ms, để biết đoạn nào có nhạc, đoạn nào im lặng
  const HOP = SR / 100, nhacRms = new Float32Array(Math.floor(L.length / HOP));
  for (let k = 0; k < nhacRms.length; k++) { let e = 0; for (let i = k * HOP; i < (k + 1) * HOP; i++) { const x = 0.5 * (v.left[i] + v.right[i]); e += x * x; } nhacRms[k] = Math.sqrt(e / HOP); }
  const giong16k = await resample(mono, SR, 16000);
  return { giong, nhac, giong16k, nhacRms, duration: L.length / SR };
}

// Bản cũ, trang Luyện bài vẫn dùng: chỉ trả giọng, mono 32 kHz.
export async function tachGiong(blob, onStep = () => {}) {
  await loadProc(onStep);
  onStep('decode', 0);
  const ctx = new (self.AudioContext || self.webkitAudioContext)({ sampleRate: CONSTANTS.SAMPLE_RATE });
  const audio = await ctx.decodeAudioData(await blob.arrayBuffer());
  ctx.close();
  const L = audio.getChannelData(0), R = audio.numberOfChannels > 1 ? audio.getChannelData(1) : L;
  proc.onProgress = p => onStep('separate', p.progress);
  const out = await proc.separate(L, R);
  onStep('encode', 0);
  const mono = new Float32Array(out.vocals.left.length);
  for (let i = 0; i < mono.length; i++) mono[i] = 0.5 * (out.vocals.left[i] + out.vocals.right[i]);
  return wav16(await resample(mono, CONSTANTS.SAMPLE_RATE, 32000), 32000);
}
// Mô hình đã nằm trong bộ nhớ đệm của trình duyệt chưa (để hỏi trước khi tải)
export async function daCoMoHinh() {
  try { return !!(await (await caches.open(CACHE)).match(MODEL_URL)); } catch { return false; }
}
export const DUNG_LUONG_MB = 172;
export const backend = () => (navigator.gpu ? 'WebGPU' : 'WASM');
