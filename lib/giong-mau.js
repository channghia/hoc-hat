// Bộ giọng mẫu dùng chung với trang Luyện cảm âm (cam-am.html).
// Đọc đúng chỗ cam-am lưu: IndexedDB "cam-am" (mẫu "Giọng tôi"), mau-giong/manifest.json (VocalSet),
// và cài đặt localStorage "camAm" (bộ giọng đang chọn, mượn mẫu, giữ formant).
// Cách dựng nốt giống cam-am: chọn mẫu (ưu tiên mẫu được giao dải nốt, rồi mẫu gần nhất, mượn bộ khác khi phải dịch quá 2 bán cung),
// nối vòng crossfade, dịch cao độ bằng PSOLA (giữ formant) hoặc Hermite.
window.GiongMau = (() => {
  'use strict';
  const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const midiHz = m => 440 * Math.pow(2, (m - 69) / 12);
  const midiName = m => NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
  const nameMidi = n => { const r = /^([A-G])(#?)(-?\d)$/.exec(n || ''); return r ? 12 * (+r[3] + 1) + NAMES.indexOf(r[1] + r[2]) : null; };
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  let gioiTrang = null;
  const gioi = () => gioiTrang || cfg().gioi || 'nam';
  // bộ đang dùng: theo cam-am; nếu là bộ VocalSet khác giới người hát thì lấy bộ cùng giới đầu tiên
  function curPack() {
    const c = cfg(); let p = PACKS.find(q => q.id === c.pack) || PACKS[0];
    if (p.gioi && p.gioi !== gioi()) p = PACKS.find(q => q.gioi === gioi()) || p;
    return p;
  }
  // chỉ mượn mẫu cùng giới; "Giọng tôi" không có giới thì theo giới người hát
  const cungGioi = (p, o) => !o.gioi || o.gioi === (p.gioi || gioi());
  const cfg = () => { let o = {}; try { o = JSON.parse(localStorage.getItem('camAm') || '{}'); } catch (_) {} return Object.assign({ pack: 'vocalset-m6', fill: true, psola: true }, o); };

  function hermiteResample(x, step, outLen) {
    const n = x.length, y = new Float32Array(outLen); let pos = 0;
    for (let k = 0; k < outLen; k++, pos += step) {
      const i = Math.floor(pos), f = pos - i;
      if (i >= n - 1) { y[k] = 0; continue; }
      const xm1 = x[i > 0 ? i - 1 : 0], x0 = x[i], x1 = x[i + 1], x2 = x[i + 2 < n ? i + 2 : n - 1];
      const c1 = 0.5 * (x1 - xm1), c2 = xm1 - 2.5 * x0 + 2 * x1 - 0.5 * x2, c3 = 0.5 * (x2 - xm1) + 1.5 * (x0 - x1);
      y[k] = ((c3 * f + c2) * f + c1) * f + x0;
    }
    return y;
  }
  function makeCycle(seg, sr, hz) {
    const L = seg.length, per = hz ? sr / hz : sr / 150;
    let xf = Math.round(clamp(0.25 * L, 0.03 * sr, 0.12 * sr)); xf = Math.min(xf, Math.floor(L / 3));
    let best = -Infinity, Lc = L - xf; const lo = Math.max(xf + 1, Math.floor(L - xf - per * 1.5));
    for (let c = L - xf; c >= lo; c--) { let r = 0; for (let j = 0; j < xf; j += 2) r += seg[j] * seg[c + j]; if (r > best) { best = r; Lc = c; } }
    const cyc = seg.slice(0, Lc);
    for (let j = 0; j < xf; j++) { const t = (j / xf) * Math.PI / 2; cyc[j] = seg[j] * Math.sin(t) + seg[Lc + j] * Math.cos(t); }
    return cyc;
  }
  function tile(cyc, n, sr, fi, fo) {
    const out = new Float32Array(n), L = cyc.length;
    for (let i = 0; i < n; i++) out[i] = cyc[i % L];
    const a = Math.min(n, Math.round(fi * sr)), b = Math.min(n, Math.round(fo * sr));
    for (let i = 0; i < a; i++) out[i] *= Math.sin((i / a) * Math.PI / 2) ** 2;
    for (let i = 0; i < b; i++) out[n - 1 - i] *= Math.sin((i / b) * Math.PI / 2) ** 2;
    return out;
  }
  function rmsNorm(x, target = 0.12) {
    let s = 0, pk = 0; for (let i = 0; i < x.length; i++) { s += x[i] * x[i]; pk = Math.max(pk, Math.abs(x[i])); }
    const g = Math.min(target / (Math.sqrt(s / Math.max(1, x.length)) || 1), 0.95 / (pk || 1));
    for (let i = 0; i < x.length; i++) x[i] *= g;
    return x;
  }
  function pulseMarks(x, sr, hz) {
    let T = sr / hz; const T0 = T, out = []; let p = 0;
    const nc = (a, b, W) => { let s = 0, e1 = 0, e2 = 0; for (let i = 0; i < W; i++) { const u = x[a + i], v = x[b + i]; s += u * v; e1 += u * u; e2 += v * v; } return s / (Math.sqrt(e1 * e2) + 1e-12); };
    while (true) {
      const W = Math.round(T), lo = Math.max(2, Math.floor(T * 0.8)), hi = Math.ceil(T * 1.25), pi = Math.round(p);
      if (pi + hi + W + 1 >= x.length) break;
      out.push(pi); let best = -2, bt = 0; const r = [];
      for (let t = lo - 1; t <= hi + 1; t++) r[t] = nc(pi, pi + t, W);
      for (let t = lo; t <= hi; t++) if (r[t] > best && r[t] >= r[t - 1] && r[t] >= r[t + 1]) { best = r[t]; bt = t; }
      if (!bt || best < 0.5) { p += T0; T = T0; continue; }
      const y0 = r[bt - 1], y1 = r[bt], y2 = r[bt + 1], den = y0 - 2 * y1 + y2;
      T = bt + (den < 0 ? Math.max(-0.5, Math.min(0.5, 0.5 * (y0 - y2) / den)) : 0); p += T;
    }
    return out;
  }
  function psolaShift(x, sr, hz, semis, nOut) {
    const f = Math.pow(2, semis / 12), P = pulseMarks(x, sr, hz);
    if (P.length < 4) return null;
    const y = new Float32Array(nOut + 1), wsum = new Float32Array(nOut + 1);
    let k = 0, t = P[1];
    while (t < nOut) {
      while (k + 1 < P.length - 1 && Math.abs(P[k + 1] - t) <= Math.abs(P[k] - t)) k++;
      const i0 = Math.max(1, Math.min(P.length - 2, k)), c = P[i0];
      const Tl = Math.round((P[i0 + 1] - P[i0 - 1]) / 2), Tout = Tl / f, ti = Math.round(t);
      for (let j = -Tl; j <= Tl; j++) { const o = ti + j; if (o < 0 || o > nOut) continue; const w = 0.5 + 0.5 * Math.cos(Math.PI * j / Tl); y[o] += w * (x[c + j] || 0); wsum[o] += w; }
      t += Tout;
    }
    let mw = 0; for (let i = 0; i < nOut; i++) mw += wsum[i]; mw /= nOut;
    for (let i = 0; i < nOut; i++) y[i] /= Math.max(wsum[i], 0.5 * mw, 1e-6);
    return y.subarray(0, nOut);
  }

  // ---------- nạp bộ giọng ----------
  const PACKS = [{ id: 'toi', ten: 'Giọng tôi', samples: [] }];
  let ac = null, loading = null;
  function dbAll() {
    return new Promise(ok => {
      let r; try { r = indexedDB.open('cam-am', 1); } catch (_) { ok([]); return; }
      r.onupgradeneeded = () => r.result.createObjectStore('mau', { keyPath: 'id', autoIncrement: true });
      r.onerror = () => ok([]);
      r.onsuccess = () => { try { const q = r.result.transaction('mau', 'readonly').objectStore('mau').getAll(); q.onsuccess = () => ok(q.result || []); q.onerror = () => ok([]); } catch (_) { ok([]); } };
    });
  }
  async function ensurePack(p) {
    if (p.samples) return p;
    p.samples = [];
    await Promise.all(Object.entries(p.files || {}).map(async ([note, path]) => {
      try {
        const buf = await (await fetch('mau-giong/' + path)).arrayBuffer();
        const ab = await new Promise((ok, no) => { const q = ac.decodeAudioData(buf, ok, no); if (q && q.catch) q.catch(no); });
        p.samples.push({ note, midi: nameMidi(note), sr: ab.sampleRate, data: ab.getChannelData(0).slice() });
      } catch (_) {}
    }));
    return p;
  }
  // Gọi một lần (sau khi có AudioContext). Trả về số mẫu dùng được.
  function load(audioCtx) {
    ac = audioCtx;
    if (loading) return loading;
    loading = (async () => {
      const rows = await dbAll();
      PACKS[0].samples = rows.map(r => ({ note: r.note, midi: nameMidi(r.note), sr: r.sr, data: r.data, phu: r.phu })).filter(s => s.midi != null && s.data);
      try {
        const r = await fetch('mau-giong/manifest.json', { cache: 'no-cache' });
        if (r.ok) for (const p of (await r.json()).packs) PACKS.push({ id: p.id, ten: p.ten, gioi: p.gioi || 'nam', files: p.notes, samples: null });
      } catch (_) {}
      const c = cfg(), cur = curPack();
      await (c.fill ? Promise.all(PACKS.filter(o => cungGioi(cur, o)).map(ensurePack)) : ensurePack(cur));
      return PACKS.reduce((a, p) => a + (p.samples ? p.samples.length : 0), 0);
    })();
    return loading;
  }

  // ---------- dựng một nốt ----------
  const cyc = new WeakMap(), cache = new Map();
  function render(midi, dur, sr) {
    const c = cfg(), p = curPack();
    const key = p.id + '|' + midi + '|' + dur.toFixed(3) + '|' + sr;
    if (cache.has(key)) return cache.get(key);
    const own = p.samples || [];
    let s = null, borrowed = null;
    for (const q of own) if (!s || Math.abs(q.midi - midi) < Math.abs(s.midi - midi)) s = q;
    const phu = PACKS[0].samples.filter(q => q.phu && midi >= q.phu[0] && midi <= q.phu[1]);
    if (phu.length) { s = phu.reduce((a, b) => Math.abs(b.midi - midi) < Math.abs(a.midi - midi) ? b : a); if (p !== PACKS[0]) borrowed = PACKS[0].ten; }
    else if (!s || c.fill && Math.abs(s.midi - midi) > 2) {
      for (const o of PACKS) if (o !== p && o.samples && cungGioi(p, o)) for (const q of o.samples)
        if (!s || Math.abs(q.midi - midi) + 1 < Math.abs(s.midi - midi)) { s = q; borrowed = o.ten; }
    }
    if (!s) return null;
    let base = cyc.get(s);
    if (!base) { const pad = Math.round(0.1 * s.sr), body = s.data.length > 4 * pad ? s.data.slice(pad, s.data.length - pad) : s.data; base = makeCycle(body, s.sr, midiHz(s.midi)); cyc.set(s, base); }
    const n = Math.max(1, Math.round(dur * sr)), r2 = s.sr / sr;
    let y = null;
    if (c.psola && midi !== s.midi) {
      const nIn = Math.ceil(n * r2) + 8, need = nIn + Math.round(0.1 * s.sr), src = new Float32Array(need);
      for (let i = 0; i < need; i++) src[i] = base[i % base.length];
      const z = psolaShift(src, s.sr, midiHz(s.midi), midi - s.midi, nIn);
      if (z) y = r2 === 1 ? z.slice(0, n) : hermiteResample(z, r2, n);
    }
    if (!y) {
      const ratio = Math.pow(2, (midi - s.midi) / 12) * r2, need = Math.ceil(n * ratio) + 4, src = new Float32Array(need);
      for (let i = 0; i < need; i++) src[i] = base[i % base.length];
      y = hermiteResample(src, ratio, n);
    }
    const shift = midi - s.midi;
    const out = { data: rmsNorm(tile(y, n, sr, 0.012, Math.min(0.06, dur / 4))), from: s.note, shift,
      label: (shift ? `mẫu ${s.note} dịch ${shift > 0 ? '+' : ''}${shift}` : `mẫu gốc ${s.note}`) + (borrowed ? ` (${borrowed})` : '') };
    if (cache.size > 200) cache.clear();
    cache.set(key, out);
    return out;
  }
  const packName = () => { const p = curPack(); return p ? p.ten : cfg().pack; };
  // Trang gọi có thể báo giới của người hát (vd. Thanh nhạc theo loại giọng đã đặt): bộ VocalSet khác giới thì thay bằng bộ cùng giới đầu tiên.
  const setGioi = g => {
    gioiTrang = g === 'nu' || g === 'nam' ? g : null;
    if (!ac || !loading) return Promise.resolve();
    return loading.then(() => { const c = cfg(), cur = curPack(); return c.fill ? Promise.all(PACKS.filter(o => cungGioi(cur, o)).map(ensurePack)) : ensurePack(cur); });
  };
  return { load, render, packName, midiName, nameMidi, setGioi };
})();
