// Dò cao độ giọng ca sĩ cả bài (giọng đã tách, mono 16 kHz), mỗi 10 ms một giá trị MIDI (NaN = không có giọng).
// Làm riêng cho đường cao độ liền mạch: YIN ngưỡng nới + lấy đáy sâu nhất khi giọng có hơi, ngưỡng tiếng theo
// độ to quanh đó (câu hát nhỏ vẫn nhận), sửa nhảy quãng tám theo trung vị lân cận, nối chỗ hụt ngắn, làm mượt.
export const SR = 16000, HOP = 160, W = 1024;
const FMIN = 65, FMAX = 1100, TMIN = Math.floor(SR / FMAX), TMAX = Math.ceil(SR / FMIN);

function yin(x, off, d) {
  const N = W - TMAX; // độ dài cửa sổ so sánh
  if (off + N + TMAX > x.length) return [0, 1];
  d[0] = 1;
  for (let tau = 1; tau <= TMAX; tau++) { let s = 0; for (let i = 0; i < N; i++) { const v = x[off + i] - x[off + i + tau]; s += v * v; } d[tau] = s; }
  let run = 0; for (let tau = 1; tau <= TMAX; tau++) { run += d[tau]; d[tau] = run ? d[tau] * tau / run : 1; }
  let t = -1;
  for (let k = TMIN; k < TMAX; k++) if (d[k] < 0.2) { while (k + 1 < TMAX && d[k + 1] < d[k]) k++; t = k; break; }
  if (t < 0) {
    // không có đáy dưới 0,2 (giọng có hơi, tiếng vang còn sót): lấy đáy đầu tiên gần bằng đáy sâu nhất
    let best = 1; for (let k = TMIN; k < TMAX; k++) if (d[k] < best) best = d[k];
    if (best >= 0.45) return [0, best];
    const lim = Math.min(0.45, best * 1.25 + 0.03);
    for (let k = TMIN; k < TMAX; k++) if (d[k] < lim) { while (k + 1 < TMAX && d[k + 1] < d[k]) k++; t = k; break; }
  }
  // Chống đọc cao lên một quãng tám: khi họa âm bậc 2 trội hơn âm gốc (mic đặt lệch, loa nhỏ) YIN thấy đáy ở NỬA chu kỳ thật.
  // Quanh 2 lần chu kỳ vừa chọn mà có đáy sâu hơn hẳn (dưới 30 %, và đáy vừa chọn không quá sâu: > 0,08; tránh nhầm do làm tròn chu kỳ) thì đó mới là chu kỳ thật. (Đo trên trang Kiểm tra máy đo 15/12.)
  if (t >= 1 && t * 2 + 3 <= TMAX && d[t] > 0.08) { const t2 = t * 2; let k2 = t2 - 2; for (let j = t2 - 1; j <= t2 + 2; j++) if (d[j] < d[k2]) k2 = j; if (d[k2] < 0.3 * d[t]) t = k2; }
  if (t < 1 || t + 1 > TMAX) return [0, 1];
  const a = d[t - 1], b = d[t], c = d[t + 1], den = a + c - 2 * b;
  return [SR / (t + (den ? (a - c) / (2 * den) : 0)), b];
}

export async function doCaoDo(pcm, onP = () => {}) {
  const n = Math.max(0, Math.floor((pcm.length - W) / HOP));
  const rms = new Float32Array(n), raw = new Float32Array(n).fill(NaN), d = new Float32Array(TMAX + 2);
  for (let i = 0; i < n; i++) { let s = 0; const o = i * HOP; for (let k = 0; k < 512; k++) { const v = pcm[o + 256 + k]; s += v * v; } rms[i] = Math.sqrt(s / 512); }
  // Ngưỡng tiếng: theo độ to lớn nhất trong ±3 giây (câu nhỏ vẫn nhận), và không dưới mức ồn chung của bài
  const sorted = Array.from(rms).filter(v => v > 0).sort((a, b) => a - b);
  const san = Math.max(4e-4, (sorted[Math.floor(sorted.length * 0.99)] || 0) * 0.012);
  const thr = new Float32Array(n), R = 300;
  { // cực đại trượt (dùng khối 1 giây cho nhanh)
    const B = 100, nb = Math.ceil(n / B), bm = new Float32Array(nb);
    for (let i = 0; i < n; i++) bm[(i / B) | 0] = Math.max(bm[(i / B) | 0], rms[i]);
    for (let i = 0; i < n; i++) { const b = (i / B) | 0; let m = 0; for (let k = Math.max(0, b - R / B); k <= Math.min(nb - 1, b + R / B); k++) m = Math.max(m, bm[k]); thr[i] = Math.max(san, m * 0.05); }
  }
  for (let i = 0; i < n; i++) {
    if (rms[i] > thr[i]) { const [f, q] = yin(pcm, i * HOP, d); if (f) raw[i] = 69 + 12 * Math.log2(f / 440); }
    if (i % 2000 === 1999) { onP(0.8 * i / n); await new Promise(r => setTimeout(r, 0)); }
  }
  // Sửa nhảy quãng tám: so với trung vị các khung có tiếng trong ±0,4 giây
  const H = 40, fix = new Float32Array(n).fill(NaN);
  for (let i = 0; i < n; i++) {
    const v = raw[i]; if (isNaN(v)) continue;
    const w = []; for (let j = Math.max(0, i - H); j <= Math.min(n - 1, i + H); j++) if (!isNaN(raw[j])) w.push(raw[j]);
    if (w.length < 12) { fix[i] = v; continue; }
    w.sort((a, b) => a - b); const med = w[w.length >> 1];
    let best = NaN, bd = 1e9;
    for (const k of [0, 12, -12, 24, -24]) { const x = v + k, dd = Math.abs(x - med); if (dd < bd - (k ? 2 : 0)) { bd = dd; best = x; } }
    fix[i] = bd <= 9 ? best : NaN;   // lệch quá 9 nửa cung so với cả vùng xung quanh: coi là lỗi
  }
  // Bỏ khung lẻ nhảy > 2 cung so với cả hai bên (gai nhọn)
  for (let i = 1; i < n - 1; i++) {
    const a = fix[i - 1], b = fix[i], c = fix[i + 1];
    if (!isNaN(b) && !isNaN(a) && !isNaN(c) && Math.abs(b - a) > 4 && Math.abs(b - c) > 4 && Math.abs(a - c) < 2) fix[i] = (a + c) / 2;
  }
  // Nối chỗ hụt ngắn (tới 120 ms) nếu hai bên gần nhau (dưới 3 nửa cung)
  for (let i = 0; i < n;) {
    if (!isNaN(fix[i])) { i++; continue; }
    let j = i; while (j < n && isNaN(fix[j])) j++;
    if (i > 0 && j < n && j - i <= 12 && Math.abs(fix[i - 1] - fix[j]) < 3 && rms.subarray(i, j).some(v => v > thr[i] * 0.5)) {
      const a = fix[i - 1], b = fix[j]; for (let k = i; k < j; k++) fix[k] = a + (b - a) * (k - i + 1) / (j - i + 1);
    }
    i = j;
  }
  // Làm mượt nhẹ: trung vị 5 khung, giữ nguyên chỗ đổi nốt
  const out = new Float32Array(n).fill(NaN);
  for (let i = 0; i < n; i++) {
    if (isNaN(fix[i])) continue;
    const w = []; for (let j = i - 2; j <= i + 2; j++) if (j >= 0 && j < n && !isNaN(fix[j])) w.push(fix[j]);
    w.sort((a, b) => a - b); out[i] = w[w.length >> 1];
  }
  // Bỏ mẩu nhảy lạc: chia thành từng khúc liền (khung kề nhau lệch dưới 1,5 nửa cung); khúc ngắn dưới 120 ms
  // mà lệch quá 3 nửa cung so với cả khúc đứng trước lẫn khúc đứng sau thì bỏ, rồi nối lại chỗ trống.
  for (let lap = 0; lap < 2; lap++) {
    const ks = [];
    for (let i = 0; i < n;) {
      if (isNaN(out[i])) { i++; continue; }
      let j = i + 1; while (j < n && !isNaN(out[j]) && Math.abs(out[j] - out[j - 1]) < 1.5) j++;
      const v = Array.from(out.subarray(i, j)).sort((x, y) => x - y); ks.push({ a: i, b: j, m: v[v.length >> 1] });
      i = j;
    }
    for (let k = 0; k < ks.length; k++) {
      const c = ks[k], p = ks[k - 1], q = ks[k + 1];
      if (c.b - c.a >= 12) continue;
      const xa = p && c.a - p.b < 15 ? Math.abs(c.m - p.m) : null, xb = q && q.a - c.b < 15 ? Math.abs(c.m - q.m) : null;
      if ((xa != null || xb != null) && (xa == null || xa > 3) && (xb == null || xb > 3)) out.fill(NaN, c.a, c.b);
    }
  }
  for (let i = 0; i < n;) {
    if (!isNaN(out[i])) { i++; continue; }
    let j = i; while (j < n && isNaN(out[j])) j++;
    if (i > 0 && j < n && j - i <= 12 && Math.abs(out[i - 1] - out[j]) < 3) { const a = out[i - 1], b = out[j]; for (let k = i; k < j; k++) out[k] = a + (b - a) * (k - i + 1) / (j - i + 1); }
    i = j;
  }
  // Bỏ mẩu quá ngắn (dưới 60 ms)
  for (let i = 0; i < n;) {
    if (isNaN(out[i])) { i++; continue; }
    let j = i; while (j < n && !isNaN(out[j])) j++;
    if (j - i < 6) out.fill(NaN, i, j);
    i = j;
  }
  onP(1);
  // Khung i phân tích đoạn [i·10 ms, i·10 ms + 64 ms]: dời 3 khung để giá trị nằm đúng giữa đoạn đó
  const res = new Float32Array(n + 3).fill(NaN); res.set(out, 3);
  return res;
}
