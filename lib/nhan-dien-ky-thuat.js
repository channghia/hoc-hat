// Nhận diện kỹ thuật thanh nhạc trong một bản thu giọng hát (chạy hoàn toàn trong trình duyệt).
// Đầu vào: PCM mono (Float32Array), tốt nhất là giọng đã tách khỏi nhạc nền.
// Đầu ra: cao độ theo thời gian, các nốt, và danh sách sự kiện kỹ thuật {k, t0, t1, ...}.
// Đây là ước đoán từ cao độ, độ to và phổ, không thay được tai của giáo viên.

const HOP = 0.01;           // 10 ms mỗi khung
const W = 1024;             // cửa sổ YIN / phổ ở 16 kHz = 64 ms
const SR = 16000, FMIN = 75, FMAX = 1400; // dưới ~75 Hz thường là trống/bass, không phải giọng hát

function makeFFT(n) {
  const cos = new Float64Array(n / 2), sin = new Float64Array(n / 2), rev = new Uint32Array(n), bits = Math.log2(n);
  for (let i = 0; i < n / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / n); sin[i] = -Math.sin(2 * Math.PI * i / n); }
  for (let i = 0; i < n; i++) { let r = 0; for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b); rev[i] = r; }
  return (r, m, inv) => {
    for (let i = 0; i < n; i++) { const j = rev[i]; if (j > i) { let t = r[i]; r[i] = r[j]; r[j] = t; t = m[i]; m[i] = m[j]; m[j] = t; } }
    for (let size = 2; size <= n; size <<= 1) {
      const half = size >> 1, step = n / size;
      for (let i = 0; i < n; i += size) for (let j = 0, k = 0; j < half; j++, k += step) {
        const wr = cos[k], wi = inv ? -sin[k] : sin[k], a = i + j, b = a + half;
        const tr = r[b] * wr - m[b] * wi, ti = r[b] * wi + m[b] * wr;
        r[b] = r[a] - tr; m[b] = m[a] - ti; r[a] += tr; m[a] += ti;
      }
    }
  };
}

// Đổi tần số lấy mẫu về 16 kHz (nội suy tuyến tính sau lọc trung bình đơn giản).
export function veMau16k(pcm, sr) {
  if (sr === SR) return pcm;
  const k = sr / SR, n = Math.floor(pcm.length / k), out = new Float32Array(n), w = Math.max(1, Math.round(k));
  for (let i = 0; i < n; i++) {
    const c = Math.floor(i * k); let s = 0, c2 = 0;
    for (let j = c; j < c + w && j < pcm.length; j++) { s += pcm[j]; c2++; }
    out[i] = c2 ? s / c2 : 0;
  }
  return out;
}

const med = a => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
const pct = (a, p) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p / 100 * s.length))]; };
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN;

// ---------- 1. Đặc trưng từng khung ----------
async function khung(x, onProgress) {
  const hop = Math.round(SR * HOP), maxTau = Math.ceil(SR / FMIN), minTau = Math.floor(SR / FMAX);
  const N = 4096, fft = makeFFT(N), re = new Float64Array(N), im = new Float64Array(N), re2 = new Float64Array(N), im2 = new Float64Array(N);
  const NS = 2048, fftS = makeFFT(NS), sr_ = new Float64Array(NS), si = new Float64Array(NS), mag = new Float64Array(NS / 2);
  const han = new Float64Array(W); for (let i = 0; i < W; i++) han[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (W - 1));
  const e = new Float64Array(W + maxTau + 1), d = new Float32Array(maxTau + 1);
  const nF = Math.max(0, Math.floor((x.length - W - maxTau) / hop));
  const F = { t: new Float32Array(nF), db: new Float32Array(nF), m: new Float32Array(nF), ap: new Float32Array(nF),
    h12: new Float32Array(nF), bright: new Float32Array(nF), noise: new Float32Array(nF), n: nF };
  const bin = f => Math.round(f / SR * NS);
  const band = (a, b) => { let s = 0; for (let k = bin(a); k <= Math.min(NS / 2 - 1, bin(b)); k++) s += mag[k] * mag[k]; return s; };
  const peak = f => { const c = f / SR * NS, w = Math.max(1, Math.round(c * 0.2)); let mx = 0; for (let k = Math.max(1, Math.round(c) - w); k <= Math.min(NS / 2 - 1, Math.round(c) + w); k++) mx = Math.max(mx, mag[k]); return mx; };
  for (let f = 0; f < nF; f++) {
    const o = f * hop; let s = 0;
    for (let i = 0; i < W; i++) s += x[o + i] * x[o + i];
    const rms = Math.sqrt(s / W); F.t[f] = (o + W / 2) / SR; F.db[f] = 20 * Math.log10(rms + 1e-9);
    if (rms < 1e-4) { F.ap[f] = 1; continue; }
    // YIN tính tự tương quan qua FFT
    re.fill(0); im.fill(0); re2.fill(0); im2.fill(0);
    for (let i = 0; i < W + maxTau; i++) re[i] = x[o + i];
    for (let i = 0; i < W; i++) re2[i] = x[o + i];
    fft(re, im, false); fft(re2, im2, false);
    for (let i = 0; i < N; i++) { const a = re[i], b = im[i], c = re2[i], dd = -im2[i]; re[i] = a * c - b * dd; im[i] = a * dd + b * c; }
    fft(re, im, true);
    e[0] = 0; for (let i = 0; i < W + maxTau; i++) e[i + 1] = e[i] + x[o + i] * x[o + i];
    let sum = 0; d[0] = 1;
    for (let tau = 1; tau <= maxTau; tau++) { const v = e[W] + (e[tau + W] - e[tau]) - 2 * re[tau] / N; sum += v; d[tau] = sum > 0 ? v * tau / sum : 1; }
    let tau = -1;
    for (let t = minTau; t < maxTau; t++) if (d[t] < 0.2) { while (t + 1 < maxTau && d[t + 1] < d[t]) t++; tau = t; break; }
    if (tau < 0) { let best = 1; for (let t = minTau; t < maxTau; t++) if (d[t] < best) { best = d[t]; tau = t; } if (best > 0.45) tau = -1; }
    if (tau < 1 || tau >= maxTau) { F.ap[f] = 1; continue; }
    const a = d[tau - 1], b = d[tau], c = d[tau + 1], den = a - 2 * b + c;
    const hz = SR / (den ? tau + (a - c) / (2 * den) : tau);
    F.ap[f] = Math.max(0, b);
    if (hz < FMIN || hz > FMAX) continue;
    F.m[f] = 69 + 12 * Math.log2(hz / 440);
    // Phổ: H1-H2, độ sáng 2–4 kHz, tiếng hơi 5–7.8 kHz
    sr_.fill(0); si.fill(0); for (let i = 0; i < W; i++) sr_[i] = x[o + i] * han[i];
    fftS(sr_, si, false); for (let k = 0; k < NS / 2; k++) mag[k] = Math.hypot(sr_[k], si[k]);
    F.h12[f] = 20 * Math.log10((peak(hz) + 1e-9) / (peak(2 * hz) + 1e-9));
    const lo = band(80, 1000) + 1e-12, tot = band(80, 7800) + 1e-12;
    F.bright[f] = 10 * Math.log10(band(2000, 4000) / lo + 1e-12);
    F.noise[f] = 10 * Math.log10(band(5000, 7800) / tot + 1e-12);
    if (onProgress && f % 400 === 0) { onProgress(f / nF); await new Promise(r => setTimeout(r)); }
  }
  return F;
}

// ---------- 2. Làm sạch cao độ, chia đoạn có tiếng ----------
function lamSach(F) {
  const n = F.n, loud = [];
  for (let i = 0; i < n; i++) if (F.m[i]) loud.push(F.db[i]);
  const p95 = pct(loud, 95), gate = Math.max(-60, p95 - 32);
  const m = new Float32Array(n);
  for (let i = 0; i < n; i++) m[i] = F.m[i] && F.db[i] > gate && F.ap[i] < 0.45 ? F.m[i] : 0;
  // trung vị 5 khung + sửa nhảy quãng 8
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    if (!m[i]) continue;
    const w = []; for (let j = Math.max(0, i - 2); j <= Math.min(n - 1, i + 2); j++) if (m[j]) w.push(m[j]);
    let v = w.length >= 3 ? med(w) : m[i];
    const nb = []; for (let j = Math.max(0, i - 15); j <= Math.min(n - 1, i + 15); j++) if (m[j]) nb.push(m[j]);
    const c = med(nb); if (Math.abs(v - c - 12) < 1.5) v -= 12; else if (Math.abs(v - c + 12) < 1.5) v += 12;
    out[i] = v;
  }
  // bỏ mẩu có tiếng quá ngắn (< 60 ms)
  for (let i = 0; i < n;) { if (!out[i]) { i++; continue; } let j = i; while (j < n && out[j]) j++; if (j - i < 6) out.fill(0, i, j); i = j; }
  // đoạn có tiếng: cho phép hở ≤ 60 ms
  const runs = [];
  for (let i = 0; i < n;) {
    if (!out[i]) { i++; continue; }
    let j = i, last = i;
    while (j < n && (out[j] || j - last <= 6)) { if (out[j]) last = j; j++; }
    if (last - i >= 12) runs.push({ a: i, b: last + 1 });
    i = last + 1;
  }
  // nội suy chỗ hở trong đoạn
  const lap = new Uint8Array(n); // khung được nội suy (không nghe thấy thật)
  for (const r of runs) for (let i = r.a; i < r.b; i++) if (!out[i]) { let k = i; while (!out[k]) k++; const v0 = out[i - 1], v1 = out[k]; for (let j = i; j < k; j++) { out[j] = v0 + (v1 - v0) * (j - i + 1) / (k - i + 1); lap[j] = 1; } i = k; }
  return { m: out, runs, p95, gate, lap };
}

const trungBinhTruot = (a, i0, i1, k) => {
  const o = new Float32Array(i1 - i0);
  for (let i = i0; i < i1; i++) { let s = 0, c = 0; for (let j = Math.max(i0, i - k); j <= Math.min(i1 - 1, i + k); j++) { s += a[j]; c++; } o[i - i0] = s / c; }
  return o;
};

// ---------- 3. Rung giọng (vibrato) theo cửa sổ trượt ----------
function rung(m, runs, n) {
  const vib = new Uint8Array(n), rate = new Float32Array(n), ext = new Float32Array(n), smooth = new Float32Array(n);
  for (const r of runs) {
    const sm = trungBinhTruot(m, r.a, r.b, 9); smooth.set(sm, r.a);
    const L = 50; // 0.5 s
    for (let s = r.a; s + L <= r.b; s += 5) {
      const trend = Math.abs(smooth[s + L - 1] - smooth[s]);
      if (trend > 1.2) continue;
      // bỏ xu hướng tuyến tính trong cửa sổ (giữ nguyên biên độ rung)
      let sx = 0, sy = 0, sxx = 0, sxy = 0;
      for (let i = 0; i < L; i++) { const y = m[s + i]; sx += i; sy += y; sxx += i * i; sxy += i * y; }
      const b1 = (L * sxy - sx * sy) / (L * sxx - sx * sx), b0 = (sy - b1 * sx) / L;
      const res = []; for (let i = 0; i < L; i++) res.push((m[s + i] - b0 - b1 * i) * 100);
      const cr = []; for (let i = 1; i < L; i++) if ((res[i - 1] < 0) !== (res[i] < 0)) cr.push(i - 1 + res[i - 1] / (res[i - 1] - res[i]));
      if (cr.length < 4) continue;
      const rt = (cr.length - 1) / 2 / ((cr[cr.length - 1] - cr[0]) * HOP);
      // cửa sổ YIN 64 ms làm mờ bớt độ rung: bù lại theo hàm sinc
      const xw = Math.PI * rt * W / SR, ex = Math.sqrt(mean(res.map(v => v * v))) * Math.SQRT2 / (Math.sin(xw) / xw);
      if (rt < 3.8 || rt > 8.5 || ex < 18 || ex > 200) continue;
      // đều đặn: tự tương quan dương rõ ở 1 và 2 chu kỳ, âm ở nửa chu kỳ
      const ac = lag => { let q = 0, q0 = 0; for (let i = 0; i + lag < L; i++) { q += res[i] * res[i + lag]; q0 += res[i] * res[i]; } return q0 > 0 ? q / q0 * L / (L - lag) : 0; };
      const per = 1 / rt / HOP;
      if (ac(Math.round(per)) < 0.3 || ac(Math.round(per / 2)) > -0.1 || (2 * per < L - 8 && ac(Math.round(2 * per)) < 0.1)) continue;
      for (let i = s; i < s + L; i++) { vib[i] = 1; rate[i] = rt; ext[i] = ex; }
    }
  }
  return { vib, rate, ext, smooth };
}

// ---------- 4. Chia nốt ----------
function chiaNot(m, runs, V) {
  const notes = [];
  for (const r of runs) {
    const p = i => V.vib[i] ? V.smooth[i] : m[i];
    let a = r.a, anchor = p(a), out = 0;
    const close = b => { if (b - a >= 5) notes.push({ a, b, run: r }); };
    for (let i = r.a + 1; i < r.b; i++) {
      if (Math.abs(p(i) - anchor) > 0.6) { out++; if (out >= 4) { close(i - 3); a = i - 3; anchor = p(i); out = 0; } }
      else { out = 0; const w = []; for (let j = Math.max(a, i - 10); j <= i; j++) w.push(p(j)); anchor = med(w); }
    }
    close(r.b);
  }
  // gộp hai nốt liền nhau gần như cùng cao độ (bị tách vì nhiễu thoáng qua)
  const pm = q => { const w = []; for (let i = q.a; i < q.b; i++) w.push(V.vib[i] ? V.smooth[i] : m[i]); return med(w); };
  for (let i = notes.length - 1; i > 0; i--) {
    const x = notes[i - 1], y = notes[i];
    if (x.run === y.run && y.a - x.b <= 6 && Math.abs(pm(x) - pm(y)) < 0.5) { x.b = y.b; notes.splice(i, 1); }
  }
  return notes;
}

// ---------- 5. Trượt cao độ (vuốt, trượt, buông) ----------
function truot(m, runs, lap) {
  const spans = [];
  for (const r of runs) {
    const sm = trungBinhTruot(m, r.a, r.b, 2);
    let i = 1;
    while (i < sm.length) {
      const d0 = Math.sign(sm[i] - sm[i - 1]);
      if (!d0 || Math.abs(sm[i] - sm[i - 1]) / HOP < 4) { i++; continue; }
      let j = i; while (j < sm.length && Math.sign(sm[j] - sm[j - 1]) === d0 && Math.abs(sm[j] - sm[j - 1]) / HOP >= 4) j++;
      const dt = (j - i + 1) * HOP, dm = sm[j - 1] - sm[i - 1];
      let gap = 0; for (let q = r.a + i - 1; q < r.a + j; q++) gap += lap[q];
      if (gap < 3 && dt >= 0.08 && (Math.abs(dm) >= 2 || (i <= 8 && dm >= 1.2))) spans.push({ a: r.a + i - 1, b: r.a + j - 1, dm, run: r });
      i = j + 1;
    }
  }
  return spans;
}

// ---------- Phân tích chính ----------
// opts.voice: 'nam' | 'nu' | '' (tự đoán); opts.sach: true nếu chỉ có giọng hát (đã tách hoặc thu mộc)
export async function phanTich(pcm, sr, opts = {}) {
  const x = veMau16k(pcm, sr);
  const F = await khung(x, opts.onProgress);
  const { m, runs, p95, lap } = lamSach(F);
  const n = F.n, t = i => +(i * HOP + W / 2 / SR).toFixed(2);
  const V = rung(m, runs, n);
  const notes = chiaNot(m, runs, V);
  const spans = truot(m, runs, lap);
  const ev = [];
  const add = (k, a, b, info = {}) => ev.push(Object.assign({ k, t0: t(a), t1: t(b) }, info));

  // đặc trưng từng nốt
  const voiced = []; for (const r of runs) for (let i = r.a; i < r.b; i++) voiced.push(i);
  const brightMed = med(voiced.map(i => F.bright[i]).filter(Number.isFinite));
  const noiseMed = med(voiced.map(i => F.noise[i]).filter(Number.isFinite));
  for (const nt of notes) {
    const idx = []; for (let i = nt.a; i < nt.b; i++) idx.push(i);
    nt.dur = (nt.b - nt.a) * HOP; nt.t0 = t(nt.a); nt.t1 = t(nt.b);
    nt.p = med(idx.map(i => V.vib[i] ? V.smooth[i] : m[i]));
    nt.vibFrac = mean(idx.map(i => V.vib[i]));
    nt.std = med(idx.map(i => Math.abs(m[i] - nt.p))) * 148; // độ lệch bền (MAD), cent
    nt.db = mean(idx.map(i => F.db[i])); nt.rel = nt.db - p95;
    nt.h12 = med(idx.map(i => F.h12[i])); nt.bright = med(idx.map(i => F.bright[i])); nt.noise = med(idx.map(i => F.noise[i]));
    nt.ap = mean(idx.map(i => F.ap[i]));
  }

  // giọng nam / nữ
  const allM = notes.flatMap(nt => Array(Math.max(1, Math.round(nt.dur * 10))).fill(nt.p));
  const medM = med(allM);
  const voice = opts.voice || (medM < 62 ? 'nam' : 'nu');
  const caoTu = voice === 'nu' ? 72 : 66; // trên mức này coi là nốt cao (qua vùng chuyển)

  // rung giọng, ngân thẳng, rung trễ, ngân dài, to/nhỏ dần
  for (const nt of notes) {
    if (nt.dur < 0.5) continue;
    const idx = []; for (let i = nt.a; i < nt.b; i++) idx.push(i);
    const vi = idx.filter(i => V.vib[i]);
    if (nt.vibFrac >= 0.4) {
      const head = mean(idx.slice(0, Math.round(idx.length * 0.3)).map(i => V.vib[i])), tail = mean(idx.slice(Math.round(idx.length * 0.5)).map(i => V.vib[i]));
      const info = { not: nt.p, toc: +mean(vi.map(i => V.rate[i])).toFixed(1), rong: Math.round(mean(vi.map(i => V.ext[i]))) };
      add(head < 0.15 && tail > 0.6 && nt.dur >= 1 ? 'vibLate' : 'vib', nt.a, nt.b, info);
    } else if (nt.dur >= 0.7 && nt.vibFrac < 0.1 && nt.std < 25) add('straight', nt.a, nt.b, { not: nt.p });
    if (nt.dur >= 2) add('longNote', nt.a, nt.b, { not: nt.p, dai: +nt.dur.toFixed(1) });
    if (nt.dur >= 1.2) {
      const k = Math.floor(idx.length / 3), d1 = mean(idx.slice(0, k).map(i => F.db[i])), d2 = mean(idx.slice(k, 2 * k).map(i => F.db[i])), d3 = mean(idx.slice(2 * k).map(i => F.db[i]));
      if (d2 - d1 >= 4 && d2 - d3 >= 4) add('cresc', nt.a, nt.b, { kieu: 'nhỏ – to – nhỏ', not: nt.p });
      else if (d3 - d1 >= 6) add('cresc', nt.a, nt.b, { kieu: 'to dần', not: nt.p });
      else if (d1 - d3 >= 8 && d3 > p95 - 25) add('cresc', nt.a, nt.b, { kieu: 'nhỏ dần', not: nt.p });
    }
  }

  // trượt: vuốt vào nốt, trượt giữa nốt, buông cuối câu
  for (const s of spans) {
    let vibOv = 0; for (let i = s.a; i <= s.b; i++) vibOv += V.vib[i]; if (vibOv > (s.b - s.a) * 0.5) continue;
    const fromStart = s.a - s.run.a <= 8, toEnd = s.run.b - s.b <= 8;
    if (s.dm > 0 && fromStart) add('scoop', s.a, s.b, { tu: m[s.a], den: m[s.b] });
    else if (s.dm < 0 && toEnd) add('fall', s.a, s.b, { tu: m[s.a], den: m[s.b] });
    else if (!fromStart && !toEnd && Math.abs(s.dm) >= 3 && notes.some(q => q.dur >= 0.15 && Math.abs(q.b - s.a) <= 6) && notes.some(q => q.dur >= 0.15 && Math.abs(q.a - s.b) <= 6)) add('slide', s.a, s.b, { tu: m[s.a], den: m[s.b] });
  }
  // vuốt nhỏ ở đầu câu (1–2 nửa cung) mà phần trên chưa bắt
  for (const r of runs) {
    const nt = notes.find(q => q.run === r && q.dur >= 0.25 && q.a - r.a <= 30); if (!nt) continue;
    const st = med([m[r.a], m[r.a + 1], m[r.a + 2]]);
    if (nt.p - st >= 0.9 && !ev.some(e => e.k === 'scoop' && Math.abs(e.t0 - t(r.a)) < 0.15)) add('scoop', r.a, nt.a + 5, { tu: st, den: nt.p });
  }

  // luyến nhanh (run) và láy: chuỗi nốt ngắn liền nhau
  const inSpan = i => spans.some(s => i >= s.a && i <= s.b);
  for (let i = 0; i < notes.length;) {
    let j = i;
    while (j < notes.length && notes[j].dur <= 0.25 && (j === i || (notes[j].run === notes[j - 1].run && notes[j].a - notes[j - 1].b <= 4))) j++;
    const seq = notes.slice(i, j);
    const lien = (x, y) => x && y && x.run === y.run && y.a - x.b <= 4;
    const prev = seq.length && lien(notes[i - 1], seq[0]) ? notes[i - 1] : null, next = seq.length && lien(seq[seq.length - 1], notes[j]) ? notes[j] : null;
    if (seq.length >= 2) {
      const ps = [prev, ...seq, next].filter(Boolean).map(q => q.p), span = Math.max(...ps) - Math.min(...ps);
      let dirCh = 0; for (let k = 2; k < ps.length; k++) if (Math.sign(ps[k] - ps[k - 1]) !== Math.sign(ps[k - 1] - ps[k - 2])) dirCh++;
      let gl = 0, tot = 0; for (let q = seq[0].a; q < seq[seq.length - 1].b; q++) { tot++; if (inSpan(q)) gl++; }
      if (span >= 1.5 && gl / tot < 0.6) {
        if (seq.length >= 5) add('run', seq[0].a, seq[seq.length - 1].b, { so: seq.length, rong: Math.round(span) });
        else if (dirCh >= 2) add('turn', (prev || seq[0]).a, (next || seq[seq.length - 1]).b, { so: seq.length });
      }
    }
    i = Math.max(j, i + 1);
  }

  // nhảy quãng rộng
  const dai = notes.filter(q => q.dur >= 0.15);
  for (let i = 1; i < dai.length; i++) {
    const a = dai[i - 1], b = dai[i];
    if (b.a - a.b > 40 || Math.abs(b.p - a.p) < 7) continue;
    if (ev.some(e => e.k === 'slide' && e.t0 >= t(a.a) - 0.05 && e.t1 <= t(b.b) + 0.05)) continue; // đã là trượt
    add('leap', a.a, b.b, { tu: a.p, den: b.p });
  }

  // ngắt tiếng: ≥4 đoạn rất ngắn cách nhau bởi khoảng lặng ngắn
  for (let i = 0; i < runs.length;) {
    let j = i; while (j < runs.length && runs[j].b - runs[j].a <= 25 && (j === i || (runs[j].a - runs[j - 1].b >= 3 && runs[j].a - runs[j - 1].b <= 30))) j++;
    if (j - i >= 4) add('stacc', runs[i].a, runs[j - 1].b, { so: j - i });
    i = Math.max(j, i + 1);
  }

  // câu dài một hơi (khoảng lặng < 0.3 s vẫn tính là cùng câu)
  const phrases = [];
  for (const r of runs) { const l = phrases[phrases.length - 1]; if (l && r.a - l.b < 30) l.b = r.b; else phrases.push({ a: r.a, b: r.b }); }
  for (const p of phrases) if ((p.b - p.a) * HOP >= 7) add('longPhrase', p.a, p.b, { dai: +((p.b - p.a) * HOP).toFixed(1) });

  // vùng giọng ở nốt cao, tiếng hơi: chỉ khi bản thu chỉ có giọng
  if (opts.sach) {
    for (const nt of notes) {
      if (nt.dur < 0.3) continue;
      if (nt.p >= caoTu) {
        let k;
        if (nt.h12 >= 9 || (nt.rel <= -12 && nt.bright < brightMed - 3)) k = 'head';
        else if (nt.rel >= -7 && nt.h12 <= 3 && (nt.bright >= -14 || nt.bright >= brightMed + 4)) k = 'belt';
        else k = 'mix';
        add(k, nt.a, nt.b, { not: nt.p });
      } else if (nt.ap >= 0.1 && nt.noise >= Math.min(noiseMed + 3, -24) && nt.rel <= -4) add('breathy', nt.a, nt.b, { not: nt.p });
    }
  }

  // tổng quát
  const ws = notes.filter(q => q.dur >= 0.15);
  const pm = ws.flatMap(q => Array(Math.max(1, Math.round(q.dur * 10))).fill(Math.round(q.p)));
  const phraseDb = phrases.map(p => { const a = []; for (let i = p.a; i < p.b; i++) a.push(F.db[i]); return mean(a); });
  const tong = {
    thoiLuong: +(n * HOP).toFixed(1), giong: voice, giongTuDoan: !opts.voice,
    thap: pct(pm, 3), cao: pct(pm, 97), thapNhat: Math.min(...pm), caoNhat: Math.max(...pm),
    tamCu: [pct(pm, 25), pct(pm, 75)], caoTu,
    tiLeCoTieng: Math.round(100 * voiced.length / Math.max(1, n)),
    cauDaiNhat: phrases.length ? +Math.max(...phrases.map(p => (p.b - p.a) * HOP)).toFixed(1) : 0,
    soCau: phrases.length,
    doTuongPhan: phraseDb.length >= 3 ? Math.round(pct(phraseDb, 90) - pct(phraseDb, 10)) : 0,
    rungToc: +mean(ev.filter(e => e.k === 'vib' || e.k === 'vibLate').map(e => e.toc)).toFixed(1) || 0,
    rungRong: Math.round(mean(ev.filter(e => e.k === 'vib' || e.k === 'vibLate').map(e => e.rong))) || 0,
    notCaoNhat: ws.filter(q => q.dur >= 0.3).sort((a, b) => b.p - a.p).slice(0, 5).map(q => ({ not: q.p, t0: q.t0 }))
  };
  // đường cao độ để vẽ
  const curve = { t0: t(0), hop: HOP, m: Array.from(m, v => v ? +v.toFixed(2) : 0) };
  ev.sort((a, b) => a.t0 - b.t0);
  const r2 = (v, k = 1) => Number.isFinite(v) ? +v.toFixed(k) : null;
  return { tong, ev, notes: notes.map(q => ({ t0: q.t0, t1: q.t1, p: r2(q.p, 2), h12: r2(q.h12), sang: r2(q.bright), hoi: r2(q.noise), ap: r2(q.ap, 2), rel: r2(q.rel), rung: r2(q.vibFrac, 2) })), curve };
}

// Tên ngắn của từng kỹ thuật (dùng cho trang test)
export const TEN_KY_THUAT = {
  vib: 'Rung giọng', vibLate: 'Ngân thẳng rồi rung', straight: 'Ngân thẳng', longNote: 'Ngân dài', run: 'Luyến nhanh (run)', turn: 'Láy',
  scoop: 'Vuốt vào nốt', slide: 'Trượt giữa hai nốt', fall: 'Buông cuối câu', leap: 'Nhảy quãng rộng', belt: 'Belting (ngực mạnh)',
  mix: 'Giọng pha (mix)', head: 'Giọng đầu / giọng gió', breathy: 'Hát nhiều hơi', stacc: 'Ngắt tiếng', longPhrase: 'Câu dài một hơi', cresc: 'To dần / nhỏ dần'
};
