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

// blob: file nhạc. onStep(phase, fraction). Trả về Blob WAV mono 32 kHz chỉ có giọng hát.
export async function tachGiong(blob, onStep = () => {}) {
  ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 2) : 1;
  if (!proc) {
    onStep('download', 0);
    const buf = await modelBuffer((a, t) => onStep('download', a / t));
    onStep('init', 0);
    proc = new DemucsProcessor({ ort, onlyTrack: 'vocals', sessionOptions: { executionProviders: navigator.gpu ? ['webgpu', 'wasm'] : ['wasm'] } });
    await proc.loadModel(buf);
  }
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
  // hạ xuống 32 kHz cho nhẹ file
  const SR = 32000, off = new OfflineAudioContext(1, Math.ceil(mono.length * SR / CONSTANTS.SAMPLE_RATE), SR);
  const b = off.createBuffer(1, mono.length, CONSTANTS.SAMPLE_RATE); b.copyToChannel(mono, 0);
  const s = off.createBufferSource(); s.buffer = b; s.connect(off.destination); s.start();
  const r = await off.startRendering();
  return wav16(r.getChannelData(0), SR);
}
export const backend = () => (navigator.gpu ? 'WebGPU' : 'WASM');
