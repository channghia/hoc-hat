// "Làm đẹp giọng" cho trang Ghép bài: chỉnh cao độ theo ca sĩ, đưa âm sắc các lần thu về gần nhau, nén, vang.
// Chỉ làm trên bản sao lúc trộn; bản thu gốc trong Kho không bị đụng tới, và các số chấm vẫn lấy từ bản gốc.
(() => {
  const L = {}, KHUNG = 0.01;   // 10 ms một giá trị cao độ
  const db = e => 10 * Math.log10(e + 1e-14), giua = a => { const s = Array.from(a).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
  const kep = (v, a, b) => Math.max(a, Math.min(b, v));
  // Mức chỉnh cao độ: manh = kéo tâm nốt về đích bao nhiêu phần, phang = san phần trôi chậm trong nốt, cua = cửa sổ san (khung), muot = chuyển giữa hai nốt (khung)
  const MUC = { nhe: { manh: 0.6, phang: 0.25, cua: 25, muot: 3 }, vua: { manh: 0.95, phang: 0.5, cua: 25, muot: 2.5 }, ro: { manh: 1, phang: 1, cua: 5, muot: 0.8 } };

  /* ---------- Đường cao độ đích ---------- */
  // Giọng ca sĩ của bài: cứ 50 ms một giá trị, bậc thang âm của bài và độ lệch chuẩn so với A4 = 440 Hz
  L.thang = caoDo => {
    const het = caoDo.length ? caoDo[caoDo.length - 1][0] : 0, n = Math.ceil(het * 20) + 2, o = Array.from({ length: n }, () => []);
    for (const [t, v] of caoDo) if (t >= 0 && v > 0) o[Math.round(t * 20)].push(v);
    const P = Float32Array.from(o, x => x.length ? giua(x) : NaN);
    for (let i = 1; i < n - 1; i++) if (Math.abs(P[i] - P[i - 1]) > 4 && Math.abs(P[i] - P[i + 1]) > 4) P[i] = NaN;   // gai lẻ do dò sai
    let c = 0, s = 0; const dung = [];
    for (let i = 1; i < n - 1; i++) if (Math.abs(P[i] - P[i - 1]) < 0.3 && Math.abs(P[i + 1] - P[i]) < 0.3) { dung.push(P[i]); c += Math.cos(2 * Math.PI * P[i]); s += Math.sin(2 * Math.PI * P[i]); }
    const lech = Math.atan2(s, c) / (2 * Math.PI), dem = new Float32Array(12);
    for (const v of dung) dem[((Math.round(v - lech) % 12) + 12) % 12]++;
    const bac = [...dem.keys()].filter(k => dem[k] >= 0.03 * dung.length);
    return { P, lech, bac: bac.length >= 4 ? bac : [...Array(12).keys()] };
  };
  const caSi = (P, t) => { const k = t * 20, a = Math.floor(k); if (a < 0 || a + 1 >= P.length) return NaN; const x = P[a], y = P[a + 1], w = k - a; return isNaN(x) ? y : isNaN(y) ? x : Math.abs(x - y) < 3 ? x * (1 - w) + y * w : w < 0.5 ? x : y; };

  // u: cao độ người hát mỗi 10 ms; giay(i): giây trên bài nhạc của khung i. Trả { dich: số nửa cung cần dời mỗi khung, not: [...] } hoặc null
  L.dich = (u, th, giay, tong, muc) => {
    const n = u.length, m = MUC[muc], c0 = i => caSi(th.P, giay(i)) + tong;
    const d0 = []; for (let i = 0; i < n; i++) { const d = u[i] - c0(i); if (!isNaN(d)) d0.push(d); } if (d0.length < 10) return null;
    const q8 = 12 * Math.round(giua(d0) / 12);   // hát thấp/cao hơn ca sĩ trọn quãng tám thì giữ nguyên quãng tám đó
    // Người hát vào sớm/muộn hơn ca sĩ tới 0,25 giây: tìm độ trễ thay đổi êm theo thời gian (quy hoạch động)
    const K = 51, C = (i, k) => caSi(th.P, giay(i) + (k - 25) * KHUNG) + tong + q8, E = (i, k) => { const p = 0.003 * Math.abs(k - 25); if (isNaN(u[i])) return p; const d = Math.abs(u[i] - C(i, k)); return p + (isNaN(d) ? 1.2 : Math.min(d, 2.5)); };
    let D = Float64Array.from({ length: K }, (_, k) => E(0, k)); const B = [];
    for (let i = 1; i < n; i++) {
      const N = new Float64Array(K), b = new Uint8Array(K);
      for (let k = 0; k < K; k++) { let best = Infinity, j0 = k; for (let j = Math.max(0, k - 4); j <= Math.min(K - 1, k + 4); j++) { const v = D[j] + 0.25 * Math.abs(j - k); if (v < best) { best = v; j0 = j; } } N[k] = best + E(i, k); b[k] = j0; }
      B[i] = b; D = N;
    }
    const tre = new Uint8Array(n); tre[n - 1] = D.indexOf(Math.min(...D)); for (let i = n - 1; i > 0; i--) tre[i - 1] = B[i][tre[i]];
    // Đích = bậc thang âm của bài gần nhất với giọng ca sĩ
    const bac = []; for (let k = 24; k < 108; k++) if (th.bac.includes(k % 12)) bac.push(k + th.lech + tong);   // hạ tông thì bậc cũng dời theo
    const g = Float32Array.from(u, (v, i) => { const c = C(i, tre[i]) - q8; if (isNaN(v) || isNaN(c)) return NaN; let b = bac[0]; for (const x of bac) if (Math.abs(x - c) < Math.abs(b - c)) b = x; return b + q8; });
    let ns = []; for (let i = 0; i < n;) { if (isNaN(g[i])) { i++; continue; } let j = i; while (j < n && g[j] === g[i]) j++; ns.push({ a: i, b: j, dich: g[i] }); i = j; }
    // Nốt dưới 80 ms là chỗ luyến: nhập vào nốt liền kề gần giọng người hát hơn
    for (let k = 0; k < ns.length;) {
      const r = ns[k]; if (r.b - r.a >= 8) { k++; continue; }
      const m0 = giua(u.subarray(r.a, r.b)), ke = [ns[k - 1], ns[k + 1]].filter(x => x && (x.b === r.a || x.a === r.b)).sort((x, y) => Math.abs(x.dich - m0) - Math.abs(y.dich - m0))[0];
      if (!ke) { k++; continue; }
      ke.a = Math.min(ke.a, r.a); ke.b = Math.max(ke.b, r.b); ns.splice(k, 1); k = Math.max(0, k - 1);
    }
    const s = new Float32Array(n).fill(NaN);
    for (const r of ns) {
      const w = u.subarray(r.a, r.b), l = w.length, le = Math.floor(l / 6); r.tam = giua(l > 6 ? w.subarray(le, l - le) : w); const S = r.dich - r.tam;
      // lệch quá xa, hoặc nốt ngắn mà lệch xa: nhiều khả năng dò sai hay hát khác nốt, không ép
      r.bo = Math.abs(S) > 3.2 || l < 5 || (Math.abs(S) > 1.3 && l < 25); if (r.bo) continue;
      for (let i = 0; i < l; i++) { let t = 0, c = 0; for (let j = Math.max(0, i - (m.cua >> 1)); j <= Math.min(l - 1, i + (m.cua >> 1)); j++) { t += w[j]; c++; } s[r.a + i] = m.manh * S - (l > m.cua ? m.phang * kep(t / c - r.tam, -0.8, 0.8) : 0); }
    }
    // Chỗ không có nốt: nối thẳng giữa hai bên, rồi làm mượt
    let tr = -1; for (let i = 0; i <= n; i++) { if (i < n && isNaN(s[i])) continue; const a = tr >= 0 ? s[tr] : i < n ? s[i] : 0, b = i < n ? s[i] : a; for (let j = tr + 1; j < i; j++) s[j] = a + (b - a) * (j - tr) / (i - tr); tr = i; }
    const R = Math.ceil(m.muot * 3), out = new Float32Array(n);
    for (let i = 0; i < n; i++) { let t = 0, w = 0; for (let j = -R; j <= R; j++) { const v = s[kep(i + j, 0, n - 1)], q = Math.exp(-j * j / (2 * m.muot * m.muot)); t += v * q; w += q; } out[i] = t / w; }
    return { dich: out, not: ns.filter(r => r.b - r.a >= 10) };
  };

  /* ---------- Dời cao độ, giữ nguyên tốc độ và âm sắc (TD-PSOLA) ---------- */
  // u: cao độ gốc (MIDI, NaN = không có giọng), s: số nửa cung cần dời, cả hai mỗi 10 ms
  L.doi = (x, sr, u, s) => {
    const n = x.length, y = Float32Array.from(x), H = KHUNG * sr, lay = (a, t) => { const k = kep(t / H, 0, a.length - 1.001), i = Math.floor(k), w = k - i, p = a[i], q = a[Math.min(a.length - 1, i + 1)]; return isNaN(q) ? p : isNaN(p) ? q : p * (1 - w) + q * w; };
    const ky = t => sr / (440 * 2 ** ((lay(u, t) - 69) / 12));
    for (let i = 0; i < u.length;) {
      if (isNaN(u[i])) { i++; continue; }
      let j = i; while (j < u.length && !isNaN(u[j])) j++;
      const t0 = Math.round(i * H), t1 = Math.min(n, Math.round((j - 1) * H)); i = j; if (t1 - t0 < 0.04 * sr) continue;
      // Mốc chu kỳ: đỉnh to nhất gần giữa khúc, rồi lần sang hai bên theo chỗ giống chu kỳ trước nhất
      const mid = (t0 + t1) >> 1, T0 = ky(mid); let p = mid, dau = 1; { let m = 0; for (let k = Math.max(0, mid - Math.round(T0)); k < Math.min(n, mid + T0); k++) if (Math.abs(x[k]) > m) { m = Math.abs(x[k]); p = k; } dau = Math.sign(x[p]) || 1; }
      const tiep = (m, chieu) => {
        const T = ky(m), h = Math.round(T / 2), a = Math.round(m + chieu * T * 0.85), b = Math.round(m + chieu * T * 1.15); let best = -Infinity, k0 = Math.round(m + chieu * T);
        for (let k = Math.min(a, b); k <= Math.max(a, b); k++) { let c = 0, e = 1e-9; for (let z = -h; z <= h; z += 2) { const v = x[k + z] || 0; c += v * (x[m + z] || 0); e += v * v; } const g = c / Math.sqrt(e); if (g > best) { best = g; k0 = k; } }
        return k0;
      };
      const M = [p]; for (let m = tiep(p, 1); m < t1 && m > M[M.length - 1]; m = tiep(m, 1)) M.push(m); for (let m = tiep(p, -1); m > t0 && m < M[0]; m = tiep(m, -1)) M.unshift(m);
      if (M.length < 3) continue;
      const A = M[0], Z = M[M.length - 1], out = new Float32Array(Z - A + 1), W = new Float32Array(Z - A + 1);
      for (let t = A, k = 0; t <= Z;) {
        while (k + 1 < M.length && Math.abs(M[k + 1] - t) <= Math.abs(M[k] - t)) k++;
        const m = M[k], tr = k ? m - M[k - 1] : M[1] - M[0], ph = k + 1 < M.length ? M[k + 1] - m : tr, c = Math.round(t);
        for (let z = -tr; z <= ph; z++) { const o = c + z - A; if (o < 0 || o >= out.length) continue; const w = 0.5 + 0.5 * Math.cos(Math.PI * z / (z < 0 ? tr : ph)); out[o] += (x[m + z] || 0) * w; W[o] += w; }
        t += ky(t) / 2 ** (lay(s, t) / 12);
      }
      const f = Math.min(Math.round(T0), out.length >> 2);   // nối êm với phần không dời ở hai đầu, dài một chu kỳ
      for (let o = 0; o < out.length; o++) { const v = W[o] > 0.05 ? out[o] / Math.max(W[o], 0.3) : x[A + o], g = Math.min(1, o / f, (out.length - 1 - o) / f); y[A + o] = x[A + o] * (1 - g) + v * g; }
    }
    return y;
  };

  /* ---------- Âm sắc, nén ---------- */
  const loc = (x, sr, kieu, f, q, g = 0) => {   // bộ lọc bậc 2 (công thức RBJ)
    const w = 2 * Math.PI * Math.min(f, sr * 0.45) / sr, c = Math.cos(w), a = Math.sin(w) / (2 * q), A = 10 ** (g / 40), r = 2 * Math.sqrt(A) * a; let b0, b1, b2, a0, a1, a2;
    if (kieu === 'cao') { b0 = b2 = (1 + c) / 2; b1 = -(1 + c); a0 = 1 + a; a1 = -2 * c; a2 = 1 - a; }
    else if (kieu === 'thap') { b0 = b2 = (1 - c) / 2; b1 = 1 - c; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a; }
    else if (kieu === 'dinh') { b0 = 1 + a * A; b1 = a1 = -2 * c; b2 = 1 - a * A; a0 = 1 + a / A; a2 = 1 - a / A; }
    else { b0 = A * (A + 1 + (A - 1) * c + r); b1 = -2 * A * (A - 1 + (A + 1) * c); b2 = A * (A + 1 + (A - 1) * c - r); a0 = A + 1 - (A - 1) * c + r; a1 = 2 * (A - 1 - (A + 1) * c); a2 = A + 1 - (A - 1) * c - r; }
    const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; i++) { const v = x[i], o = (b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = v; y2 = y1; y1 = o; y[i] = o; }
    return y;
  };
  const khung = (x, h) => { const e = new Float32Array(Math.ceil(x.length / h)); for (let i = 0; i < x.length; i++) e[(i / h) | 0] += x[i] * x[i] / h; return e; };
  const DAI = [[300, 600], [600, 1200], [1200, 2400], [2400, 4800], [4800, 9000]], TOI = [2.5, 2.5, 2.5, 7, 6], PHAN = [0.5, 0.5, 0.5, 0.85, 0.7];
  // Độ mạnh từng dải so với cả tiếng, chỉ tính lúc đang hát
  L.doDai = (x, sr) => {
    const h = Math.round(0.02 * sr), e = khung(x, h), nguong = Math.max(...e) * 0.01, co = [...e.keys()].filter(i => e[i] > nguong), tb = a => co.reduce((p, i) => p + a[i], 0) / Math.max(1, co.length), ca = db(tb(e));
    return DAI.map(([a, b]) => { let y = x; for (const q of [0.54, 1.31]) y = loc(loc(y, sr, 'cao', a, q), sr, 'thap', b, q); return db(tb(khung(y, h))) - ca; });
  };
  // Các đoạn: đưa âm sắc về mức ở giữa của cả nhóm; giọng thiếu dải phụ âm (2,4 kHz trở lên) thì nâng thêm tối đa 6 dB
  L.chinhDai = ds => {
    const med = DAI.map((_, k) => giua(ds.map(d => d[k]))), them = kep(-15 - med[3], 0, 6);
    return ds.map(d => d.map((v, k) => kep(PHAN[k] * (med[k] - v), -TOI[k], TOI[k]) + (k >= 3 ? them : 0)));
  };
  L.amSac = (x, sr, g) => { let y = loc(x, sr, 'cao', 90, 0.707); DAI.forEach(([a, b], k) => { if (Math.abs(g[k]) > 0.2) y = k < 4 ? loc(y, sr, 'dinh', Math.sqrt(a * b), 1.2, g[k]) : loc(y, sr, 'ke', a, 0.707, g[k]); }); return y; };
  // Nén nhẹ: phần to hơn mức thường của chính đoạn đó bị kéo xuống 45 %
  L.nen = (x, sr) => {
    const h = Math.round(0.005 * sr), e = khung(x, h), l = Array.from(e, db), max = Math.max(...l), co = l.filter(v => v > max - 35).sort((a, b) => a - b); if (!co.length) return x;
    const th = co[Math.floor(co.length * 0.55)], g = l.map(v => -0.45 * Math.max(0, v - th)), t = g.map((_, i) => Math.min(...g.slice(Math.max(0, i - 2), i + 3))), m = t.map((_, i) => { const s = t.slice(Math.max(0, i - 3), i + 4); return s.reduce((a, b) => a + b, 0) / s.length; });
    return x.map((v, i) => { const k = kep(i / h - 0.5, 0, m.length - 1), a = Math.floor(k), w = k - a; return v * 10 ** ((m[a] * (1 - w) + m[Math.min(m.length - 1, a + 1)] * w) / 20); });
  };

  /* ---------- Vang ---------- */
  // Đáp ứng của một căn phòng nhỏ giả lập (vài phản xạ sớm + đuôi 1,5 giây). Số ngẫu nhiên cố định để lần nào trộn cũng như nhau.
  L.phong = (sr, muc) => {
    const n = Math.round(1.6 * sr), ra = []; let hat = 7; const nn = () => { hat = (hat * 1103515245 + 12345) % 2147483648; return hat / 1073741824 - 1; };
    const [duoi, som] = muc === 'nhieu' ? [-8.5, -9] : [-12.5, -11];
    for (let c = 0; c < 2; c++) {
      let t = new Float32Array(n); const tre = Math.round(0.028 * sr); for (let i = tre; i < n; i++) t[i] = nn() * 10 ** (-3 * (i - tre) / sr / 1.5) * Math.min(1, (i - tre) / (0.012 * sr));
      t = loc(loc(t, sr, 'cao', 280, 0.707), sr, 'thap', 6500, 0.707); const e = Math.sqrt(t.reduce((a, v) => a + v * v, 0)), y = t.map(v => v / e * 10 ** (duoi / 20));
      let s = new Float32Array(n); [[7, 0.5, 0], [11, 0.45, 1], [17, 0.38, 0], [23, 0.33, 1], [31, 0.25, 0], [41, 0.2, 1]].forEach(([ms, a, k]) => { if (k === c) s[Math.round(ms * sr / 1000)] = a; });
      s = loc(loc(s, sr, 'cao', 250, 0.707), sr, 'thap', 5000, 0.707); ra.push(y.map((v, i) => v + s[i] * 10 ** (som / 20)));
    }
    return ra;
  };

  // Dò cao độ của một đoạn giọng (dùng chung bộ dò với đường cao độ ca sĩ)
  L.caoDo = async (x, sr) => {
    const { doCaoDo } = await import('./cao-do.js'), le = 0.1, n = Math.ceil((x.length / sr + 2 * le) * 16000), off = new OfflineAudioContext(1, n, 16000), b = off.createBuffer(1, x.length, sr); b.copyToChannel(x, 0);
    const v = off.createBufferSource(); v.buffer = b; v.connect(off.destination); v.start(le); const u = await doCaoDo((await off.startRendering()).getChannelData(0).slice());
    return u.slice(Math.round(le / KHUNG), Math.round(le / KHUNG) + Math.ceil(x.length / sr / KHUNG) + 1);
  };
  window.LamDep = L;
})();
