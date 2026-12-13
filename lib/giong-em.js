// Bộ chỉ số "giọng êm" cho một khúc ngân (một nốt giữ đều).
// Dùng chung trong trình duyệt (window.GiongEm) và Node (module.exports) để kiểm thử so với Praat.
//
// Vào: x (Float32Array mẫu âm thanh), sr (Hz), t0..t1 (giây, khúc cần đo), hz (cao độ của khúc),
//      tr (tuỳ chọn) = { f0: Float32Array cao độ từng khung, hop: giây/khung } để đo rung và vào nốt,
//      k0 (tuỳ chọn) = khung bắt đầu có giọng (để đo vào nốt).
// Ra: { cpp, hnr, jitter, shimmer, h1h2, spr, vib_hz, vib_cent, vib_deu, vao_muot, vao_gia_toc, len_tieng_ms }
(function (root) {
  'use strict';
  // ---------------------------------------------------------------- FFT (cơ số 2, phức, tại chỗ)
  function fft(re, im, inv) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) {
      let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b;
      if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
    }
    for (let len = 2; len <= n; len <<= 1) {
      const a = (inv ? 2 : -2) * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a);
      for (let i = 0; i < n; i += len) {
        let cr = 1, ci = 0;
        for (let k = 0; k < len >> 1; k++) {
          const p = i + k, q = p + (len >> 1), tr = re[q] * cr - im[q] * ci, ti = re[q] * ci + im[q] * cr;
          re[q] = re[p] - tr; im[q] = im[p] - ti; re[p] += tr; im[p] += ti;
          const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
        }
      }
    }
    if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
  }
  const pow2 = n => { let p = 1; while (p < n) p <<= 1; return p; };
  const hann = n => { const w = new Float64Array(n); for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * (i + 0.5) / n); return w; };
  const median = a => { const b = a.filter(Number.isFinite).sort((p, q) => p - q); if (!b.length) return null; const h = b.length >> 1; return b.length & 1 ? b[h] : (b[h - 1] + b[h]) / 2; };
  const mean = a => a.length ? a.reduce((p, v) => p + v, 0) / a.length : null;
  // phổ công suất một khung: cửa sổ Hann dài W mẫu bắt đầu tại a, đệm 0 tới N
  function powSpec(x, a, W, N, w) {
    const re = new Float64Array(N), im = new Float64Array(N);
    let m = 0; for (let i = 0; i < W; i++) m += x[a + i]; m /= W;
    for (let i = 0; i < W; i++) re[i] = (x[a + i] - m) * w[i];
    fft(re, im, false);
    const P = new Float64Array(N / 2 + 1); for (let k = 0; k <= N / 2; k++) P[k] = re[k] * re[k] + im[k] * im[k];
    return P;
  }
  // các khung đặt cách nhau hop giây, nằm trọn trong [t0, t1]
  function frames(sr, t0, t1, W, hop, n) {
    const out = [], a0 = Math.max(0, Math.floor(t0 * sr)), b = Math.min(n, Math.floor(t1 * sr));
    for (let a = a0; a + W <= b; a += Math.round(hop * sr)) out.push(a);
    return out;
  }

  // ---------------------------------------------------------------- 1. CPP (độ nổi đỉnh cepstrum, dB)
  // Cepstrum = phổ của (phổ dB). Giọng tuần hoàn rõ → các hoạ âm cách đều nhau F0 → cepstrum có đỉnh nhọn ở quefrency = 1/F0.
  // CPP = độ cao đỉnh đó so với đường xu hướng (hồi quy thẳng) của cepstrum. Khàn, hơi xì, rè → đỉnh thấp.
  // Khung 3 chu kỳ (tối thiểu 40 ms), cách 10 ms; dải tần 0–5 kHz và cách làm mượt theo CPPS của Praat; lấy trung vị các khung.
  function cpp(x, sr, t0, t1, hz) {
    const W = Math.max(Math.round(0.04 * sr), Math.round(3 * sr / hz)), N = pow2(2 * W), w = hann(W);
    const F = frames(sr, t0, t1, W, 0.01, x.length); if (F.length < 3) return null;
    const kMax = Math.min(N / 2 - 1, Math.round(5000 * N / sr)), M = pow2(2 * kMax), df = 5000 / (M / 2), H = M / 2;
    const q2s = 10000;                       // mỗi ô cepstrum = 0,1 ms
    // cepstrum công suất từng khung (phổ dB 0–5 kHz nội suy lên lưới đều, như lấy mẫu lại 10 kHz, rồi FFT ngược)
    const cs = F.map(a => {
      const P = powSpec(x, a, W, N, w), re = new Float64Array(M), im = new Float64Array(M);
      for (let j = 0; j <= H; j++) { const kf = j * df * N / sr, k = Math.min(Math.floor(kf), N / 2 - 1), u = kf - k;
        const d = 10 * Math.log10((1 - u) * P[k] + u * P[k + 1] + 1e-20); re[j] = d; if (j && j < H) re[M - j] = d; }
      fft(re, im, true);
      const c = new Float64Array(H); for (let q = 0; q < H; q++) c[q] = re[q] * re[q] + im[q] * im[q];
      return c;
    });
    // làm mượt kiểu CPPS (Praat): trung bình 3 khung liền nhau (≈ 20 ms) và 5 ô quefrency (0,5 ms), rồi đổi ra dB
    const qLo = Math.max(2, Math.floor(q2s / (hz * 1.25))), qHi = Math.min(H - 3, Math.ceil(q2s / (hz * 0.8))), q1 = Math.ceil(0.001 * q2s);
    const res = [];
    for (let f = 1; f < cs.length - 1; f++) {
      const C = new Float64Array(H);
      for (let q = 0; q < H; q++) { let s = 0, n = 0; for (let g = f - 1; g <= f + 1; g++) for (let e = Math.max(0, q - 2); e <= Math.min(H - 1, q + 2); e++) { s += cs[g][e]; n++; } C[q] = 10 * Math.log10(s / n + 1e-30); }
      let bq = qLo; for (let q = qLo; q <= qHi; q++) if (C[q] > C[bq]) bq = q;
      // đường xu hướng: hồi quy thẳng C theo quefrency, từ 1 ms tới hết
      let sx = 0, sy = 0, sxx = 0, sxy = 0, n = 0;
      for (let q = q1; q < H; q++) { sx += q; sy += C[q]; sxx += q * q; sxy += q * C[q]; n++; }
      const sl = (n * sxy - sx * sy) / (n * sxx - sx * sx), ic = (sy - sl * sx) / n;
      const y0 = C[bq - 1], y1 = C[bq], y2 = C[bq + 1], den = y0 - 2 * y1 + y2, d = den < 0 ? Math.max(-0.5, Math.min(0.5, 0.5 * (y0 - y2) / den)) : 0;
      res.push(y1 - 0.25 * (y0 - y2) * d - (ic + sl * (bq + d)));
    }
    return median(res);
  }

  // ---------------------------------------------------------------- 2. HNR (tỉ lệ hoạ âm/tạp âm, dB) — phương pháp tự tương quan của Boersma (1993), như Praat
  // r = độ giống nhau giữa sóng và chính nó trễ đúng 1 chu kỳ (0..1), đã chia cho tự tương quan của cửa sổ.
  // Phần lặp lại được = hoạ âm, phần không lặp = tạp âm → HNR = 10·log10(r / (1 − r)).
  // Khung 6 chu kỳ, cách 10 ms; trung bình dB các khung.
  function hnr(x, sr, t0, t1, hz) {
    const W = Math.max(Math.round(0.06 * sr), Math.round(4.5 * sr / hz)), N = pow2(2 * W), w = hann(W);
    const F = frames(sr, t0, t1, W, 0.01, x.length); if (F.length < 2) return null;
    const re = new Float64Array(N), im = new Float64Array(N);
    for (let i = 0; i < W; i++) re[i] = w[i]; fft(re, im, false);
    for (let k = 0; k < N; k++) { re[k] = re[k] * re[k] + im[k] * im[k]; im[k] = 0; } fft(re, im, true);
    const rw = Float64Array.from(re.subarray(0, W));
    const T = sr / hz, lo = Math.max(2, Math.floor(T * 0.8)), hi = Math.min(W - 2, Math.ceil(T * 1.25));
    const out = [];
    for (const a of F) {
      const P = powSpec(x, a, W, N, w), R = new Float64Array(N), I = new Float64Array(N);
      for (let k = 0; k <= N / 2; k++) { R[k] = P[k]; if (k && k < N / 2) R[N - k] = P[k]; }
      fft(R, I, true);
      if (!(R[0] > 0)) continue;
      const r = t => (R[t] / R[0]) / (rw[t] / rw[0]);
      let bt = lo; for (let t = lo; t <= hi; t++) if (r(t) > r(bt)) bt = t;
      const y0 = r(bt - 1), y1 = r(bt), y2 = r(bt + 1), den = y0 - 2 * y1 + y2, d = den < 0 ? Math.max(-0.5, Math.min(0.5, 0.5 * (y0 - y2) / den)) : 0;
      const rm = Math.min(0.999999, y1 - 0.25 * (y0 - y2) * d);
      if (rm > 0) out.push(10 * Math.log10(rm / (1 - rm)));
    }
    return out.length ? mean(out) : null;
  }

  // ---------------------------------------------------------------- 3. Chu kỳ dây thanh → jitter & shimmer
  // Dò nối tiếp từng chu kỳ bằng tương quan chéo 1 chu kỳ (0,8–1,25 T), nội suy parabol để lấy độ dài lẻ mẫu.
  // Jitter local = TB |T(i) − T(i−1)| ÷ TB T. Shimmer local = TB |A(i) − A(i−1)| ÷ TB A, A = biên độ đỉnh-đỉnh mỗi chu kỳ.
  // Định nghĩa giống Praat; bỏ cặp chu kỳ chênh nhau > 1,3 lần (dò sai). Ngưỡng bệnh lý Praat: jitter 1,04 %, shimmer 3,81 %.
  function cycles(x, sr, t0, t1, hz) {
    const a = Math.max(0, Math.floor(t0 * sr)), b = Math.min(x.length, Math.floor(t1 * sr));
    let T = sr / hz; const T0 = T; if (b - a < 4 * T) return null;
    const nc = (p, q, W) => { let s = 0, e1 = 0, e2 = 0; for (let i = 0; i < W; i++) { const u = x[p + i], v = x[q + i]; s += u * v; e1 += u * u; e2 += v * v; } return s / (Math.sqrt(e1 * e2) + 1e-12); };
    const seqs = []; let cur = [], p = a;
    while (true) {
      const W = Math.round(T), lo = Math.max(2, Math.floor(T * 0.8)), hi = Math.ceil(T * 1.25);
      if (Math.round(p) + hi + W + 1 >= b) break;
      const pi = Math.round(p); let best = -2, bt = 0; const r = [];
      for (let t = lo - 1; t <= hi + 1; t++) r[t] = nc(pi, pi + t, W);
      for (let t = lo; t <= hi; t++) if (r[t] > best && r[t] >= r[t - 1] && r[t] >= r[t + 1]) { best = r[t]; bt = t; }
      if (!bt || best < 0.8) { if (cur.length) seqs.push(cur); cur = []; p += T; T = T0; continue; }
      const y0 = r[bt - 1], y1 = r[bt], y2 = r[bt + 1], den = y0 - 2 * y1 + y2, d = den < 0 ? 0.5 * (y0 - y2) / den : 0;
      const tau = bt + Math.max(-0.5, Math.min(0.5, d));
      let mx = -Infinity, mn = Infinity; for (let i = pi; i < pi + Math.round(tau); i++) { if (x[i] > mx) mx = x[i]; if (x[i] < mn) mn = x[i]; }
      cur.push({ T: tau, A: mx - mn }); T = tau; p += tau;
    }
    if (cur.length) seqs.push(cur);
    let sdT = 0, sdA = 0, nd = 0, sT = 0, sA = 0, nT = 0;
    for (const s of seqs) for (let i = 0; i < s.length; i++) {
      sT += s[i].T; sA += s[i].A; nT++;
      if (i && Math.max(s[i].T, s[i - 1].T) / Math.min(s[i].T, s[i - 1].T) <= 1.3) { sdT += Math.abs(s[i].T - s[i - 1].T); sdA += Math.abs(s[i].A - s[i - 1].A); nd++; }
    }
    if (nd < 3) return null;
    return { jitter: 100 * (sdT / nd) / (sT / nT), shimmer: 100 * (sdA / nd) / (sA / nT), us: 1e6 * (sdT / nd) / sr, chu_ky: nT };
  }

  // ---------------------------------------------------------------- 4. H1−H2 (dB) và 5. SPR vùng vang (dB)
  // Khung 40 ms (tối thiểu 4 chu kỳ), đệm 0 tới ≥ 8192 điểm để đọc đỉnh hoạ âm chính xác.
  // H1, H2 = mức dB đỉnh cao nhất quanh F0 và quanh 2F0 (±10 %). H1−H2 lớn → dây thanh khép lỏng (nhiều hơi);
  //   nhỏ / âm → khép chặt (ép). Chưa hiệu chỉnh formant, nên chỉ so được khi cùng nguyên âm và cùng nốt.
  // SPR (Singing Power Ratio, Omori 1996) = đỉnh cao nhất trong 2–4 kHz − đỉnh cao nhất trong 0–2 kHz, trên phổ trung bình dài hạn (LTAS).
  //   Càng gần 0 (ít âm) → vùng "vang, sáng" quanh 3 kHz càng mạnh so với phần trầm.
  function spectral(x, sr, t0, t1, hz) {
    const W = Math.max(Math.round(0.04 * sr), Math.round(4 * sr / hz)), N = Math.max(8192, pow2(2 * W)), w = hann(W);
    const F = frames(sr, t0, t1, W, 0.01, x.length); if (F.length < 2) return { h1h2: null, spr: null };
    const lt = new Float64Array(N / 2 + 1), d12 = [];
    const bin = f => f * N / sr;
    const peak = (P, f) => { let m = 0; for (let k = Math.floor(bin(f * 0.9)); k <= Math.ceil(bin(f * 1.1)); k++) if (P[k] > m) m = P[k]; return 10 * Math.log10(m + 1e-20); };
    for (const a of F) {
      const P = powSpec(x, a, W, N, w);
      for (let k = 0; k < P.length; k++) lt[k] += P[k];
      if (2.2 * hz < sr / 2) d12.push(peak(P, hz) - peak(P, 2 * hz));
    }
    const mx = (f1, f2) => { let m = 0; for (let k = Math.max(1, Math.floor(bin(f1))); k <= Math.min(N / 2, Math.ceil(bin(f2))); k++) if (lt[k] > m) m = lt[k]; return 10 * Math.log10(m + 1e-20); };
    return { h1h2: median(d12), spr: sr >= 8000 ? mx(2000, 4000) - mx(50, 2000) : null };
  }

  // ---------------------------------------------------------------- 6. Rung (vibrato) từ đường cao độ
  // Cao độ từng khung 10 ms đổi ra cent, trừ đường cong bậc 2 (bỏ phần trôi chậm), còn lại là dao động.
  // Tần số rung: đỉnh tự tương quan đầu tiên trong khoảng chu kỳ 1/9–1/3,5 s (tức 3,5–9 Hz). Độ rõ < 0,3 → coi như không rung đều.
  // Biên độ (±cent): trung vị nửa khoảng cách đỉnh–đáy liền nhau; dưới ±15 cent coi là giọng thẳng (không báo tần số). Độ đều: hệ số biến thiên (%) độ dài các nửa chu kỳ, thấp = đều.
  function vibrato(tr, t0, t1) {
    if (!tr || !tr.f0) return null;
    const { f0, hop } = tr, a = Math.max(0, Math.floor(t0 / hop)), b = Math.min(f0.length, Math.ceil(t1 / hop));
    if ((b - a) * hop < 0.4) return null;
    const c = []; let last = null;
    for (let i = a; i < b; i++) c.push(f0[i] > 0 ? 1200 * Math.log2(f0[i]) : NaN);
    // lấp khung mất tiếng bằng nội suy thẳng
    for (let i = 0; i < c.length; i++) if (!Number.isFinite(c[i])) { let j = i; while (j < c.length && !Number.isFinite(c[j])) j++; const L = last != null ? c[last] : c[j], R = j < c.length ? c[j] : L; for (let q = i; q < j; q++) c[q] = L + (R - L) * (q - i + 1) / (j - i + 1); i = j - 1; } else last = i;
    if (c.some(v => !Number.isFinite(v))) return null;
    // trừ đường bậc 2 (bình phương tối thiểu)
    const n = c.length, t = c.map((_, i) => i / (n - 1) - 0.5);
    let S = [0, 0, 0, 0, 0], Y = [0, 0, 0];
    for (let i = 0; i < n; i++) { let p = 1; for (let k = 0; k < 5; k++) { S[k] += p; if (k < 3) Y[k] += p * c[i]; p *= t[i]; } }
    const A = [[S[0], S[1], S[2]], [S[1], S[2], S[3]], [S[2], S[3], S[4]]];
    const det = m => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
    const D = det(A), co = [0, 1, 2].map(k => det(A.map((r, i) => r.map((v, j) => j === k ? Y[i] : v))) / D);
    const v = c.map((x, i) => x - (co[0] + co[1] * t[i] + co[2] * t[i] * t[i]));
    const e0 = v.reduce((p, x) => p + x * x, 0); if (!(e0 > 0)) return { hz: null, cent: 0, deu: null };
    const lo = Math.max(2, Math.floor(1 / 9 / hop)), hi = Math.min(n - 2, Math.ceil(1 / 3.5 / hop));
    const r = []; for (let L = 0; L <= hi + 1; L++) { let s = 0; for (let i = 0; i + L < n; i++) s += v[i] * v[i + L]; r[L] = s / e0 * n / (n - L); }
    let bl = 0; for (let L = lo; L <= hi; L++) if (r[L] > r[L - 1] && r[L] >= r[L + 1] && (!bl || r[L] > r[bl])) bl = L;
    // đỉnh/đáy: làm mượt 3 điểm rồi tìm điểm đổi chiều
    const s = v.map((_, i) => (v[Math.max(0, i - 1)] + v[i] + v[Math.min(n - 1, i + 1)]) / 3), ex = [];
    for (let i = 1; i < n - 1; i++) if ((s[i] - s[i - 1]) * (s[i + 1] - s[i]) < 0) { if (ex.length && Math.sign(s[i]) === Math.sign(s[ex[ex.length - 1]])) { if (Math.abs(s[i]) > Math.abs(s[ex[ex.length - 1]])) ex[ex.length - 1] = i; } else ex.push(i); }
    // biên độ đọc trên đường gốc (chưa làm mượt) tại đỉnh/đáy để không bị hụt
    const pk = i => { let b = i; for (let q = Math.max(0, i - 1); q <= Math.min(n - 1, i + 1); q++) if (Math.abs(v[q]) > Math.abs(v[b])) b = q; return v[b]; };
    const half = [], ext = []; for (let i = 1; i < ex.length; i++) { half.push((ex[i] - ex[i - 1]) * hop); ext.push(Math.abs(pk(ex[i]) - pk(ex[i - 1])) / 2); }
    const sdRaw = Math.sqrt(e0 / n);
    // không có chu kỳ rõ, hoặc biên độ < ±15 cent (dưới mức tai nhận ra là rung) → coi là giọng thẳng, chỉ báo biên độ lắc
    if (!bl || r[bl] < 0.3 || half.length < 3 || median(ext) < 15) return { hz: null, cent: ext.length ? median(ext) : sdRaw * Math.SQRT2, deu: null, ro: bl ? r[bl] : 0 };
    const y0 = r[bl - 1], y1 = r[bl], y2 = r[bl + 1], den = y0 - 2 * y1 + y2, d = den < 0 ? Math.max(-0.5, Math.min(0.5, 0.5 * (y0 - y2) / den)) : 0;
    const mh = mean(half), cv = 100 * Math.sqrt(mean(half.map(h => (h - mh) ** 2))) / mh;
    return { hz: 1 / ((bl + d) * hop), cent: median(ext), deu: cv, ro: y1 };
  }

  // ---------------------------------------------------------------- 7. Vào nốt
  // Tính trên 250 ms đầu kể từ lúc có giọng (khung k0). Cao độ làm mượt (trung vị 3 khung rồi TB 3 khung) để bớt nhiễu dò.
  // Độ mượt vào nốt = TB |Δcent| giữa 2 khung (cent/10 ms) = vận tốc trượt cao độ.
  // Gia tốc vào nốt = TB |Δ²cent| (cent/10 ms²) = đạo hàm của vận tốc: lớn khi cao độ đổi hướng/đổi tốc đột ngột (khựng, vọt).
  // Lên tiếng (ms) = thời gian âm lượng (RMS 5 ms) đi từ 10 % lên 90 % mức của thân nốt: ngắn = vào bật, dài = vào nhẹ/vào hơi.
  function onset(x, sr, tr, k0, t0, t1) {
    if (!tr || !tr.f0 || k0 == null) return {};
    const { f0, hop } = tr, e = Math.min(f0.length, k0 + Math.round(0.25 / hop));
    const raw = []; for (let i = k0; i < e; i++) raw.push(f0[i] > 0 ? 1200 * Math.log2(f0[i]) : NaN);
    const med = raw.map((_, i) => median([raw[i - 1], raw[i], raw[i + 1]].filter(v => v != null && Number.isFinite(v))));
    const sm = med.map((_, i) => mean([med[i - 1], med[i], med[i + 1]].filter(v => v != null)));
    const v1 = [], v2 = [];
    for (let i = 1; i < sm.length; i++) if (sm[i] != null && sm[i - 1] != null) v1.push(sm[i] - sm[i - 1]); else v1.push(NaN);
    for (let i = 1; i < v1.length; i++) if (Number.isFinite(v1[i]) && Number.isFinite(v1[i - 1])) v2.push(Math.abs(v1[i] - v1[i - 1]));
    const a1 = v1.filter(Number.isFinite).map(Math.abs);
    // âm lượng: RMS 5 ms, bước 1 ms, từ 50 ms trước lúc có giọng
    const W = Math.round(0.005 * sr), st = Math.round(0.001 * sr), s0 = Math.max(0, Math.round((k0 * hop - 0.05) * sr));
    const rms = p => { let s = 0; for (let i = p; i < p + W && i < x.length; i++) s += x[i] * x[i]; return Math.sqrt(s / W); };
    const body = []; for (let p = Math.floor(t0 * sr); p + W < Math.floor(t1 * sr); p += 4 * st) body.push(rms(p));
    const lv = median(body); let p10 = null, p90 = null;
    if (lv) for (let p = s0; p < Math.min(x.length - W, s0 + Math.round(0.5 * sr)); p += st) { const r = rms(p); if (p10 == null && r >= 0.1 * lv) p10 = p; if (p10 != null && r >= 0.9 * lv) { p90 = p; break; } }
    return { vao_muot: a1.length ? mean(a1) : null, vao_gia_toc: v2.length ? mean(v2) : null, len_tieng_ms: p10 != null && p90 != null ? Math.round(1000 * (p90 - p10) / sr) : null };
  }

  function doKhuc(x, sr, t0, t1, hz, tr, k0) {
    const r1 = n => n == null || !Number.isFinite(n) ? null : Math.round(n * 10) / 10, r2 = n => n == null || !Number.isFinite(n) ? null : Math.round(n * 100) / 100;
    const cy = cycles(x, sr, t0, t1, hz), sp = spectral(x, sr, t0, t1, hz), vb = vibrato(tr, t0, t1), on = onset(x, sr, tr, k0, t0, t1);
    return {
      cpp: r1(cpp(x, sr, t0, t1, hz)), hnr: r1(hnr(x, sr, t0, t1, hz)),
      jitter: cy ? r2(cy.jitter) : null, jitter_us: cy ? Math.round(cy.us) : null, shimmer: cy ? r2(cy.shimmer) : null, chu_ky: cy ? cy.chu_ky : null,
      h1h2: r1(sp.h1h2), spr: r1(sp.spr),
      vib_hz: vb ? r2(vb.hz) : null, vib_cent: vb ? r1(vb.cent) : null, vib_deu: vb ? r1(vb.deu) : null,
      vao_muot: r1(on.vao_muot), vao_gia_toc: r1(on.vao_gia_toc), len_tieng_ms: on.len_tieng_ms ?? null,
    };
  }
  const api = { doKhuc, cpp, hnr, cycles, spectral, vibrato, onset, fft };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GiongEm = api;
})(typeof window !== 'undefined' ? window : this);
