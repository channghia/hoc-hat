// Chấm điểm giọng người học so với giọng ca sĩ cho từng câu.
// Cao độ (pYIN), khẩu hình (MFCC + DTW, có bù khác biệt giọng nam/nữ), nhịp (độ lệch thời gian trên đường DTW).
// Mọi phép tính chạy trên máy, ở 16 kHz mono.
(function (G) {
  const HIGH = 72, SR = 16000, HOP = 160, WIN = 512, PWIN = 1024;

  // Chuyển AudioBuffer (hoặc một đoạn) về mono 16 kHz
  async function toMono16k(buf, t0 = 0, t1 = null) {
    const sr = buf.sampleRate, s = Math.max(0, Math.floor(t0 * sr)), e = Math.min(buf.length, t1 == null ? buf.length : Math.ceil(t1 * sr));
    const len = Math.max(1, e - s);
    const Ctx = G.OfflineAudioContext || G.webkitOfflineAudioContext;
    const ctx = new Ctx(1, Math.max(1, Math.ceil(len * SR / sr)), SR);
    const b = ctx.createBuffer(buf.numberOfChannels, len, sr);
    for (let c = 0; c < buf.numberOfChannels; c++) b.copyToChannel(buf.getChannelData(c).subarray(s, s + len), c);
    const src = ctx.createBufferSource(); src.buffer = b; src.connect(ctx.destination); src.start();
    return (await ctx.startRendering()).getChannelData(0).slice();
  }
  async function decodeBlob(blob) {
    const Ctx = G.AudioContext || G.webkitAudioContext;
    const ctx = decodeBlob.ctx || (decodeBlob.ctx = new Ctx());
    const ab = await blob.arrayBuffer();
    return new Promise((ok, no) => { const p = ctx.decodeAudioData(ab, ok, no); if (p && p.then) p.then(ok, no); });
  }

  // ---- FFT (radix-2) ----
  function fft(re, im) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
    for (let len = 2; len <= n; len <<= 1) {
      const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a);
      for (let i = 0; i < n; i += len) {
        let cr = 1, ci = 0;
        for (let k = 0; k < len / 2; k++) {
          const ur = re[i + k], ui = im[i + k], vr = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci, vi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
          re[i + k] = ur + vr; im[i + k] = ui + vi; re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi;
          const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
        }
      }
    }
  }
  const HANN = Float32Array.from({ length: WIN }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (WIN - 1)));
  const NMEL = 26, NCEP = 12;
  // Băng lọc mel. a: hệ số co giãn trục tần số của người học so với ca sĩ (bù chiều dài ống thanh quản:
  // giọng nam có formant thấp hơn giọng nữ chừng 15 đến 20%, nên cùng một nguyên âm phổ vẫn khác nhau).
  const melBank = a => {
    const mel = f => 2595 * Math.log10(1 + f / 700), inv = m => 700 * (10 ** (m / 2595) - 1);
    const lo = mel(80), hi = mel(7600), pts = Array.from({ length: NMEL + 2 }, (_, i) => Math.min(WIN / 2, Math.floor((WIN + 1) * a * inv(lo + (hi - lo) * i / (NMEL + 1)) / SR)));
    return Array.from({ length: NMEL }, (_, m) => { const w = new Float32Array(WIN / 2 + 1); for (let k = pts[m]; k < pts[m + 1]; k++) w[k] = (k - pts[m]) / Math.max(1, pts[m + 1] - pts[m]); for (let k = pts[m + 1]; k < pts[m + 2]; k++) w[k] = (pts[m + 2] - k) / Math.max(1, pts[m + 2] - pts[m + 1]); return w; });
  };
  const BANKS = new Map(), bank = a => { const k = a.toFixed(3); if (!BANKS.has(k)) BANKS.set(k, melBank(a)); return BANKS.get(k); };
  const DCT = Array.from({ length: NCEP }, (_, c) => Float32Array.from({ length: NMEL }, (_, m) => Math.cos(Math.PI * (c + 1) * (m + 0.5) / NMEL)));

  // ---- pYIN (Mauch & Dixon 2014) ----
  // YIN cũ chọn một nốt cho từng khung riêng lẻ nên hay nhảy quãng 8 hoặc nhảy lên quãng 6 ở nốt cao.
  // pYIN: mỗi khung giữ nhiều ứng viên nốt kèm xác suất (thử nhiều ngưỡng theo phân bố Beta),
  // rồi dùng HMM + Viterbi chọn đường nốt liền mạch nhất qua các khung, cùng quyết định có tiếng hay không.
  const PY = (() => {
    const W = PWIN >> 1, tMin = Math.floor(SR / 2100), tMax = Math.floor(SR / 40);
    // 100 ngưỡng 0,01…1, trọng số Beta(2, 9) (trung bình ~0,18; đo trên giọng ca sĩ thật cho kết quả tốt hơn Beta(2, 18))
    const NT = 100, TH = new Float64Array(NT), TW = new Float64Array(NT);
    let sw = 0; for (let k = 0; k < NT; k++) { const t = (k + 1) / NT; TH[k] = t; TW[k] = t * (1 - t) ** 8; sw += TW[k]; }
    for (let k = 0; k < NT; k++) TW[k] /= sw;
    // Lưới nốt 20 cent từ 40 Hz đến 2,1 kHz
    const STEP = 0.2, M0 = 69 + 12 * Math.log2(40 / 440), NB = Math.ceil((69 + 12 * Math.log2(2100 / 440) - M0) / STEP) + 1;
    return { W, tMin, tMax, TH, TW, NT, STEP, M0, NB, d: new Float64Array(tMax + 2) };
  })();
  // Ứng viên của một khung: [[nốt (MIDI, thập phân), xác suất], ...]
  function pyinCands(x, off) {
    const { W, tMin, tMax, TH, TW, NT, d } = PY;
    if (off + W + tMax >= x.length) return [];
    for (let tau = 1; tau <= tMax; tau++) { let s = 0; for (let i = 0; i < W; i++) { const v = x[off + i] - x[off + i + tau]; s += v * v; } d[tau] = s; }
    let run = 0; for (let tau = 1; tau <= tMax; tau++) { run += d[tau]; d[tau] = run ? d[tau] * tau / run : 1; }
    const mins = []; let gi = -1;
    for (let t = tMin; t < tMax; t++) if (d[t] < d[t - 1] && d[t] <= d[t + 1]) {
      const a = d[t - 1], b = d[t], c = d[t + 1], den = a + c - 2 * b, sh = den ? (a - c) / (2 * den) : 0;
      mins.push({ tau: t + sh, v: b, p: 0 }); if (gi < 0 || b < mins[gi].v) gi = mins.length - 1;
    }
    if (!mins.length) return [];
    for (let k = 0; k < NT; k++) {
      const m = mins.find(m => m.v < TH[k]);
      if (m) m.p += TW[k]; else mins[gi].p += TW[k] * 0.01;
    }
    // Chống đọc cao lên một quãng tám (họa âm bậc 2 trội hơn âm gốc): ứng viên có đáy sâu hơn hẳn (dưới 30 %, và đáy vừa chọn không quá sâu: > 0,08; tránh nhầm do làm tròn chu kỳ) ở 2 lần chu kỳ
    // thì nhường xác suất cho ứng viên đó. (Đo trên trang Kiểm tra máy đo 15/12.)
    for (const m of mins) { if (!(m.p > 0) || !(m.v > 0.08)) continue; const m2 = mins.find(q => Math.abs(q.tau - 2 * m.tau) <= 2 && q.v < 0.3 * m.v); if (m2) { m2.p += m.p; m.p = 0; } }
    return mins.filter(m => m.p > 1e-4).map(m => [69 + 12 * Math.log2(SR / m.tau / 440), m.p]);
  }
  // Viterbi trên lưới nốt × {có tiếng, không tiếng}. cands[i] = null khi khung im lặng.
  function pyinTrack(cands) {
    const { STEP, M0, NB } = PY, n = cands.length, S = 2 * NB, JUMP = 12, SW = 0.01; // nhảy tối đa 12 ô (2,4 cung) mỗi 10 ms
    const tw = []; let tws = 0; for (let k = -JUMP; k <= JUMP; k++) { const w = JUMP + 1 - Math.abs(k); tw.push(w); tws += w; }
    const ltr = tw.map(w => Math.log(w / tws)), lst = Math.log(1 - SW), lsw = Math.log(SW);
    let prev = new Float64Array(S).fill(-Math.log(S)), cur = new Float64Array(S);
    const back = Array.from({ length: n }, () => new Int32Array(S));
    const obs = new Float64Array(S), best = new Float64Array(S);
    for (let i = 0; i < n; i++) {
      obs.fill(0); let pv = 0;
      if (cands[i]) for (const [m, p] of cands[i]) { const b = Math.round((m - M0) / STEP); if (b >= 0 && b < NB) { obs[b] += p; pv += p; } }
      pv = Math.min(pv, 1); const un = (1 - pv) / NB, vs = cands[i] ? 1 : 0;
      for (let b = 0; b < NB; b++) { obs[b] = Math.log(obs[b] * vs + 1e-12); obs[NB + b] = Math.log(cands[i] ? un + 1e-12 : 1 / NB); }
      // cùng trạng thái có tiếng / không tiếng: nhảy trong cửa sổ; đổi trạng thái: giữ nguyên ô
      const bk = back[i];
      for (let half = 0; half < 2; half++) {
        const o = half * NB;
        for (let b = 0; b < NB; b++) {
          let bv = -Infinity, bi = 0;
          if (half === 0) { for (let k = -JUMP; k <= JUMP; k++) { const q = b + k; if (q < 0 || q >= NB) continue; const v = prev[q] + ltr[k + JUMP]; if (v > bv) { bv = v; bi = q; } } bv += lst; }
          else { bv = prev[NB + b] + lst; bi = NB + b; }
          const sv = prev[(1 - half) * NB + b] + lsw; if (sv > bv) { bv = sv; bi = (1 - half) * NB + b; }
          cur[o + b] = bv + obs[o + b]; bk[o + b] = bi;
        }
      }
      let mx = -Infinity; for (let s = 0; s < S; s++) if (cur[s] > mx) mx = cur[s];
      for (let s = 0; s < S; s++) prev[s] = cur[s] - mx;
    }
    let s = 0; for (let k = 1; k < S; k++) if (prev[k] > prev[s]) s = k;
    const out = new Float32Array(n);
    for (let i = n - 1; i >= 0; i--) {
      if (s < NB && cands[i]) {
        // lấy ứng viên gần ô nhất cho số lẻ chính xác
        const c = M0 + s * STEP; let m = c, dmin = STEP; for (const [mm] of cands[i]) if (Math.abs(mm - c) < dmin) { dmin = Math.abs(mm - c); m = mm; }
        out[i] = 440 * 2 ** ((m - 69) / 12);
      }
      s = back[i][s];
    }
    return out;
  }

  // Cepstrum (chuẩn hoá trung bình trên khung có tiếng) từ phổ công suất, với băng lọc co giãn theo a
  function cepstra(F, a = 1) {
    const B = bank(a), cep = [];
    for (const p of F.pow) {
      const lm = new Float32Array(NMEL);
      for (let m = 0; m < NMEL; m++) { let e = 0; const w = B[m]; for (let k = 0; k <= WIN / 2; k++) if (w[k]) e += w[k] * p[k]; lm[m] = Math.log(e + 1e-9); }
      cep.push(DCT.map(row => { let c = 0; for (let m = 0; m < NMEL; m++) c += row[m] * lm[m]; return c; }));
    }
    const vi = []; for (let i = 0; i < F.n; i++) if (F.voiced[i]) vi.push(i);
    if (vi.length) for (let c = 0; c < NCEP; c++) { let m = 0; for (const i of vi) m += cep[i][c]; m /= vi.length; for (let i = 0; i < F.n; i++) cep[i][c] -= m; }
    return cep;
  }

  // Trích đặc trưng từng khung 10 ms
  function features(x) {
    const n = Math.max(0, Math.floor((x.length - PWIN) / HOP));
    const rms = new Float32Array(n), f0 = new Float32Array(n), pow = [];
    const re = new Float32Array(WIN), im = new Float32Array(WIN);
    for (let i = 0; i < n; i++) {
      const o = i * HOP;
      let s = 0; for (let k = 0; k < WIN; k++) { const v = x[o + k]; s += v * v; re[k] = v * HANN[k]; im[k] = 0; }
      rms[i] = Math.sqrt(s / WIN);
      fft(re, im);
      const p = new Float32Array(WIN / 2 + 1); for (let k = 0; k <= WIN / 2; k++) p[k] = re[k] * re[k] + im[k] * im[k];
      pow.push(p);
    }
    const sorted = Array.from(rms).sort((a, b) => a - b), p95 = sorted[Math.floor(sorted.length * 0.95)] || 0;
    const thr = Math.max(2e-3, p95 * 0.12);
    const voiced = new Uint8Array(n);
    const cands = new Array(n).fill(null);
    for (let i = 0; i < n; i++) if (rms[i] > thr) { voiced[i] = 1; cands[i] = pyinCands(x, i * HOP); }
    f0.set(pyinTrack(cands));
    // bỏ khung nhảy quãng 8 đơn lẻ
    const st = Array.from(f0, f => f ? 12 * Math.log2(f / 440) + 69 : NaN);
    for (let i = 2; i < n - 2; i++) if (!isNaN(st[i])) { const nb = [st[i - 2], st[i - 1], st[i + 1], st[i + 2]].filter(v => !isNaN(v)); if (nb.length >= 2) { const m = nb.sort((a, b) => a - b)[nb.length >> 1]; if (Math.abs(st[i] - m) > 5) st[i] = m; } }
    const vi = []; for (let i = 0; i < n; i++) if (voiced[i]) vi.push(i);
    const F = { n, rms, st, voiced, pow, first: vi[0] ?? 0, last: vi[vi.length - 1] ?? n - 1, nVoiced: vi.length };
    F.cep = cepstra(F, 1);
    return F;
  }

  // DTW giữa hai dãy (chỉ lấy đoạn có tiếng)
  function dtw(A, B, a0, a1, b0, b1, rev) {
    const n = a1 - a0 + 1, m = b1 - b0 + 1, INF = 1e18;
    const D = new Float64Array((n + 1) * (m + 1)).fill(INF); D[0] = 0;
    const bj = j => rev ? b1 - (j - 1) : b0 + j - 1;
    const band = Math.max(Math.abs(n - m) + 20, Math.floor(Math.max(n, m) * 0.35));
    for (let i = 1; i <= n; i++) {
      const lo = Math.max(1, Math.floor(i * m / n) - band), hi = Math.min(m, Math.ceil(i * m / n) + band);
      for (let j = lo; j <= hi; j++) {
        const x = A[a0 + i - 1], y = B[bj(j)]; let d = 0; for (let c = 0; c < NCEP; c++) { const t = x[c] - y[c]; d += t * t; } d = Math.sqrt(d);
        D[i * (m + 1) + j] = d + Math.min(D[(i - 1) * (m + 1) + j - 1], D[(i - 1) * (m + 1) + j], D[i * (m + 1) + j - 1]);
      }
    }
    const cost = D[n * (m + 1) + m] / (n + m);
    if (rev) return { cost };
    const path = []; let i = n, j = m;
    while (i > 0 && j > 0) { path.push([a0 + i - 1, b0 + j - 1]); const d = D[(i - 1) * (m + 1) + j - 1], u = D[(i - 1) * (m + 1) + j], l = D[i * (m + 1) + j - 1]; if (d <= u && d <= l) { i--; j--; } else if (u < l) i--; else j--; }
    return { cost, path: path.reverse() };
  }

  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

  // user, ref: Float32Array 16 kHz. opts.offset: giây mà bản thu đi trước câu hát (chế độ hát cùng). opts.units: số chữ/từ.
  function compare(user, ref, opts = {}) {
    const U = features(user), R = features(ref);
    if (opts.tong) R.st = R.st.map(v => v + opts.tong);   // hát theo nhạc đã đổi tông (số nửa cung): dời nốt mẫu theo
    if (U.nVoiced < 15) return { error: 'Không nghe rõ giọng bạn. Hát to hơn hoặc gần micro hơn.' };
    if (R.nVoiced < 15) return { error: 'Đoạn nhạc mẫu của câu này gần như không có tiếng.' };
    // k: tốc độ phát (hát ở 0,5× thì thời gian của bạn dài gấp đôi mẫu)
    const k = opts.rate || 1;
    // Hát cùng nhạc thì biết trước ca sĩ hát từ đâu tới đâu: chỉ so khoảng đó, nới mỗi đầu LE giây cho người vào sớm / muộn.
    // Nếu không, tiếng nhạc loa ngoài lọt vào mic ở chỗ nghỉ cuối câu bị tính là giọng bạn, kéo lệch cả câu: người hát đúng cũng ra nhịp 0.
    if (opts.offset != null) {
      const LE = 0.5 * SR / HOP, o = opts.offset * SR / HOP, tu = Math.floor(o + R.first / k - LE), den = Math.ceil(o + R.last / k + LE), vi = [];
      for (let i = Math.max(0, tu); i <= Math.min(U.n - 1, den); i++) if (U.voiced[i]) vi.push(i);
      if (vi.length < 15) return { error: 'Không nghe rõ giọng bạn ở chỗ ca sĩ hát. Hát to hơn hoặc gần micro hơn.' };
      U.first = vi[0]; U.last = vi[vi.length - 1];
    }
    const pad = 5, a0 = Math.max(0, U.first - pad), a1 = Math.min(U.n - 1, U.last + pad), b0 = Math.max(0, R.first - pad), b1 = Math.min(R.n - 1, R.last + pad);
    // Bù khác biệt giọng (nam/nữ, trẻ/lớn): thử co giãn trục tần số của người học, lấy hệ số khớp nhất.
    // Tìm thô rồi tinh; opts.warp = 1 để tắt, hoặc một số cố định.
    let warp = 1, fw;
    if (opts.warp == null) {
      const tryA = a => { const cep = a === 1 ? U.cep : cepstra(U, a); return { a, cep, r: dtw(cep, R.cep, a0, a1, b0, b1) }; };
      let best = null; const seen = new Map();
      const test = a => { a = Math.round(a * 100) / 100; if (seen.has(a)) return seen.get(a); const t = tryA(a); seen.set(a, t); if (!best || t.r.cost < best.r.cost) best = t; return t; };
      [0.8, 0.88, 1, 1.12, 1.24].forEach(test);
      const c = best.a; [c - 0.04, c + 0.04].forEach(a => { if (a >= 0.76 && a <= 1.28) test(a); });
      const c2 = best.a; [c2 - 0.02, c2 + 0.02].forEach(a => { if (a >= 0.76 && a <= 1.28) test(a); });
      warp = best.a; U.cep = best.cep; fw = best.r;
    } else { warp = opts.warp; if (warp !== 1) U.cep = cepstra(U, warp); fw = dtw(U.cep, R.cep, a0, a1, b0, b1); }
    const bw = dtw(U.cep, R.cep, a0, a1, b0, b1, true);
    // Khẩu hình: so với mức "đọc lệch hoàn toàn" (mẫu đảo ngược)
    const ratio = fw.cost / Math.max(1e-6, bw.cost);
    const globalDiction = Math.round(100 * clamp((1.02 - ratio) / 0.3));
    // Cao độ: trên đường DTW, cho phép lệch quãng 8
    let ps = 0, pn = 0; const pitchPairs = [];
    for (const [i, j] of fw.path) {
      const u = U.st[i], r = R.st[j];
      if (isNaN(u) || isNaN(r)) continue;
      let d = u - r; d -= 12 * Math.round(d / 12);
      ps += clamp(1 - (Math.abs(d) - 0.5) / 1.5); pn++;
      pitchPairs.push([j, r, r + d, d]);
    }
    const pitch = pn > 10 ? Math.round(100 * ps / pn) : null;
    // Nhịp: độ lệch thời gian dọc đường DTW (ms), cộng lệch lúc vào câu nếu hát cùng nhạc
    const off = opts.offset != null ? opts.offset * SR / HOP : U.first - R.first / k;
    const toRef = i => (i - off) * k;
    let dev = 0; for (const [i, j] of fw.path) dev += Math.abs(toRef(i) - j); dev = dev / fw.path.length * 10;
    const rhythm = Math.round(100 * clamp(1 - (dev - 40) / 300));
    const startLag = opts.offset != null ? Math.round((toRef(U.first) - R.first) * 10) : null;
    // Điểm từng chữ: chia đoạn có tiếng của mẫu đều theo số chữ
    const units = Math.max(1, opts.units || 1), span = R.last - R.first + 1, per = [];
    for (let k = 0; k < units; k++) {
      const j0 = R.first + Math.floor(k * span / units), j1 = R.first + Math.floor((k + 1) * span / units);
      const pp = pitchPairs.filter(p => p[0] >= j0 && p[0] < j1);
      const pk = pp.length > 3 ? 100 * pp.reduce((s, p) => s + clamp(1 - (Math.abs(p[3]) - 0.5) / 1.5), 0) / pp.length : null;
      let cd = 0, cn = 0; for (const [i, j] of fw.path) if (j >= j0 && j < j1) { let d = 0; for (let c = 0; c < NCEP; c++) { const t = U.cep[i][c] - R.cep[j][c]; d += t * t; } cd += Math.sqrt(d); cn++; }
      const rs = []; for (let j = j0; j < j1; j++) if (!isNaN(R.st[j])) rs.push(R.st[j]); rs.sort((a, b) => a - b);
      const refNote = rs.length ? rs[rs.length >> 1] : null;
      const sharp = pp.length > 3 ? pp.reduce((s, p) => s + p[3], 0) / pp.length : 0;
      // Từ C5 (MIDI 72) trở lên ca sĩ nào cũng phải đổi nguyên âm nên không chấm khẩu hình
      per.push({ pitch: pk == null ? null : Math.round(pk), dist: cn ? cd / cn : null, sharp, refNote, userNote: refNote == null ? null : refNote + sharp, high: refNote != null && refNote >= HIGH });
    }
    // Khẩu hình từng chữ: khoảng cách so với mức lệch hoàn toàn (ngưỡng tạm, cần chỉnh với giọng thật)
    per.forEach(p => { p.r = p.dist == null ? null : p.dist / bw.cost; p.diction = p.r == null || p.high ? null : Math.round(100 * clamp((1.4 - p.r) / 0.6)); });
    const pd = per.filter(p => p.diction != null), allHigh = per.every(p => p.high);
    const diction = allHigh ? null : pd.length ? Math.round(Math.min(globalDiction, pd.reduce((s, p) => s + p.diction, 0) / pd.length)) : globalDiction;
    const parts = [[pitch, 0.45], [rhythm, 0.25], [diction, 0.30]].filter(p => p[0] != null);
    const total = Math.round(parts.reduce((s, p) => s + p[0] * p[1], 0) / parts.reduce((s, p) => s + p[1], 0));
    return { total, ratio, pitch, rhythm, diction, warp, highCount: per.filter(p => p.high).length, devMs: Math.round(dev), startLag, per, user: U.st, curve: { ref: R.st, from: R.first, to: R.last, pairs: pitchPairs } };
  }

  // Nốt của ca sĩ cho từng chữ trong câu: chia đoạn có tiếng đều theo số chữ, lấy trung vị cao độ
  function lineNotes(pcm, units) {
    const R = features(pcm), out = [];
    if (R.nVoiced < 5) return Array(units).fill(null);
    const span = R.last - R.first + 1;
    for (let k = 0; k < units; k++) {
      const j0 = R.first + Math.floor(k * span / units), j1 = R.first + Math.floor((k + 1) * span / units), v = [];
      for (let j = j0; j < j1; j++) if (!isNaN(R.st[j])) v.push(R.st[j]);
      v.sort((a, b) => a - b);
      out.push(v.length >= 3 ? Math.round(v[v.length >> 1]) : null);
    }
    return out;
  }

  G.ChamDiem = { toMono16k, decodeBlob, features, compare, lineNotes, SR };
})(typeof window !== 'undefined' ? window : globalThis);
