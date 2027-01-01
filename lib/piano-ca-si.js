// Đàn lại giai điệu ca sĩ bằng tiếng piano, dùng khi đổi tông nhiều (giọng ca sĩ đổi xa quá nghe méo). Gọi từ lib/doi-tong.js.
//   PianoCaSi.not(caoDo, { bao, moc })  → { not: [{ a, b, n, to }], lech }   a, b: giây; n: nốt MIDI (số nguyên); to: 0..1;
//                                          lech: bài lên dây lệch chuẩn A4 = 440 Hz bao nhiêu nửa cung (piano lệch theo để khớp nhạc nền)
//   PianoCaSi.ve(not, { nua, lech, dai, sr })  → Float32Array (mono), nốt nào vang đúng giây nốt đó trong bài gốc
(function (G) {
  const med = a => { a = a.slice().sort((x, y) => x - y); return a[a.length >> 1]; };

  // Bài lên dây lệch bao nhiêu: trung bình vòng của phần lẻ, chỉ lấy chỗ giọng đứng yên
  function doLech(p) {
    let c = 0, s = 0, k = 0;
    for (let i = 2; i < p.length - 2; i++) {
      if (p[i + 2][0] - p[i - 2][0] > 0.3 || Math.abs(p[i + 2][1] - p[i - 2][1]) > 0.3) continue;
      const g = 2 * Math.PI * p[i][1]; c += Math.cos(g); s += Math.sin(g); k++;
    }
    return k > 30 && Math.hypot(c, s) / k > 0.2 ? Math.atan2(s, c) / (2 * Math.PI) : 0;
  }
  // 7 nốt của giọng (âm giai) hợp nhất với bài, để lúc luyến không bắt nhầm nốt lướt ở giữa
  function amGiai(p, lech) {
    const h = new Float64Array(12); for (const [, v] of p) { const n = Math.round(v - lech); h[((n % 12) + 12) % 12] += Math.max(0, 1 - 2 * Math.abs(v - lech - n)); }
    const B = [0, 2, 4, 5, 7, 9, 11]; let tot = -1, kq = null, tong = 0; for (const x of h) tong += x;
    for (let k = 0; k < 12; k++) { let s = 0; for (const x of B) s += h[(k + x) % 12]; if (s > tot) { tot = s; kq = new Set(B.map(x => (k + x) % 12)); } }
    return tong && tot / tong > 0.8 ? kq : null;   // bài chuyển giọng nhiều thì không ép
  }
  // Chọn bằng cách so với bản nhạc bài 牵丝戏 (313 nốt ca sĩ có hát): 94,6 % nốt ra đúng.
  const PHAT_DOI = 0.06, PHAT_NGOAI = 0.5, NGAN = 0.13, HO = 0.07;   // giây·nửa cung mỗi lần đổi nốt; phạt nốt ngoài âm giai; nốt ngắn nhất; khoảng hở coi là ngắt tiếng
  function not(caoDo, o = {}) {
    const p = (caoDo || []).filter(x => x && isFinite(x[1])); if (p.length < 20) return { not: [], lech: 0 };
    const buoc = med(p.slice(1).map((x, i) => x[0] - p[i][0])), lech = doLech(p), ag = amGiai(p, lech), ra = [], ho = Math.max(HO, buoc * 1.6);
    for (let i = 0; i < p.length;) {
      let j = i + 1; while (j < p.length && p[j][0] - p[j - 1][0] < ho) j++;
      const kh = p.slice(i, j); i = j;
      if (kh.length * buoc < 0.06) continue;
      // Viterbi: mỗi lúc chọn một nốt sao cho vừa gần đường giọng hát vừa ít đổi nốt (rung và luyến không thành chùm nốt vụn)
      let lo = Infinity, hi = -Infinity; for (const [, v] of kh) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
      lo = Math.round(lo - lech) - 1; const S = Math.round(hi - lech) + 2 - lo, T = kh.length;
      let c = new Float64Array(S); const tu = [];
      for (let t = 0; t < T; t++) {
        let m = 0; for (let s = 1; s < S; s++) if (c[s] < c[m]) m = s;
        const d = new Float64Array(S), b = new Int16Array(S);
        for (let s = 0; s < S; s++) {
          const x = Math.abs(kh[t][1] - lech - lo - s), n = (((lo + s) % 12) + 12) % 12, doi = c[m] + (t ? PHAT_DOI : 0);
          b[s] = c[s] <= doi ? s : m; d[s] = Math.min(c[s], doi) + buoc * (Math.min(x, 2.5) + (ag && !ag.has(n) ? PHAT_NGOAI : 0));
        }
        tu.push(b); c = d;
      }
      let s = 0; for (let k = 1; k < S; k++) if (c[k] < c[s]) s = k;
      const duong = new Int16Array(T); for (let t = T - 1; t >= 0; t--) { duong[t] = s; s = tu[t][s]; }
      const ds = [];
      for (let t = 0; t < T; t++) { const n = lo + duong[t], cu = ds[ds.length - 1]; if (cu && cu.n === n) cu.b = kh[t][0] + buoc; else ds.push({ a: kh[t][0], b: kh[t][0] + buoc, n }); }
      // Nốt quá ngắn là lúc trượt giọng: nhập vào nốt kề sau (đàn bấm thẳng vào nốt đích), cuối khúc thì bỏ
      for (let k = 0; k < ds.length; k++) if (ds[k].b - ds[k].a < NGAN && ds.length > 1) {
        if (k + 1 < ds.length) ds[k + 1].a = ds[k].a; else ds[k - 1].b = ds[k].b;
        ds.splice(k, 1); k = Math.max(-1, k - 2);
      }
      for (let k = 1; k < ds.length; k++) if (ds[k].n === ds[k - 1].n) { ds[k - 1].b = ds[k].b; ds.splice(k--, 1); }
      ra.push(...ds);
    }
    return { not: nhacLai(ra, o), lech };
  }
  // Hai chữ liền nhau cùng một nốt thì phải gõ phím lần nữa: cắt ở đầu câu và ở chỗ tiếng hát hụt hẳn xuống (phụ âm) giữa nốt.
  // bao: { v: độ to mỗi 10 ms }; moc: giây bắt đầu các câu
  function nhacLai(ds, { bao, moc }) {
    const out = [];
    for (const x of ds) {
      const cat = (moc || []).filter(t => t != null && t > x.a + 0.12 && t < x.b - 0.12);
      if (bao) {
        const v = bao, i0 = Math.round(x.a * 100), i1 = Math.min(v.length, Math.round(x.b * 100));
        for (let i = i0 + 10; i < i1 - 10; i++) {
          let m = true; for (let k = i - 5; k <= i + 5 && m; k++) if (v[k] < v[i]) m = false; if (!m) continue;
          let L = 0, R = 0; for (let k = Math.max(i0, i - 20); k < i; k++) L = Math.max(L, v[k]); for (let k = i + 1; k < Math.min(i1, i + 20); k++) R = Math.max(R, v[k]);
          if (v[i] < 0.35 * Math.min(L, R) && !cat.some(t => Math.abs(t - i / 100) < 0.12)) cat.push(i / 100);
        }
      }
      let a = x.a; for (const t of cat.sort((p, q) => p - q)) { out.push({ a, b: t, n: x.n }); a = t; }
      out.push({ a, b: x.b, n: x.n });
    }
    if (bao) {   // bấm mạnh nhẹ theo ca sĩ hát to nhỏ
      const to = out.map(x => { let m = 0; for (let i = Math.round(x.a * 100); i < Math.min(bao.length, Math.round(x.b * 100)); i++) m = Math.max(m, bao[i]); return m; });
      const chuan = to.length ? to.slice().sort((a, b) => a - b)[Math.floor(to.length * 0.8)] || 1 : 1;
      out.forEach((x, i) => { x.to = Math.max(0.45, Math.min(1, Math.sqrt(to[i] / chuan))); });
    } else out.forEach(x => { x.to = 0.8; });
    return out;
  }

  // Tiếng piano: cộng họa âm, họa âm cao tắt nhanh hơn, dây hơi cứng nên họa âm hơi cao dần như đàn thật
  async function ve(ds, { nua = 0, lech = 0, dai, sr = 22050, tien }) {
    const x = new Float32Array(Math.ceil(dai * sr)), NHA = 0.14; let luc = Date.now();
    for (let q = 0; q < ds.length; q++) {
      const d = ds[q], f = 440 * 2 ** ((d.n + nua + lech - 69) / 12), i0 = Math.max(0, Math.round(d.a * sr)), g = Math.round((d.b - d.a) * sr), n = Math.min(x.length - i0, g + Math.round(NHA * sr));
      if (n <= 0) continue;
      const B = 0.0003, k1 = Math.sqrt(1 + B);
      for (let h = 1; h <= 10; h++) {
        const fh = f * h * Math.sqrt(1 + B * h * h) / k1; if (fh > sr * 0.42) break;
        const w = 2 * Math.PI * fh / sr, c2 = 2 * Math.cos(w), am = 0.3 * d.to * h ** -(1.15 + (1 - d.to) * 0.8);
        let s1 = Math.sin(-w), s2 = Math.sin(-2 * w);   // dao động bằng truy hồi, nhanh hơn gọi sin từng mẫu
        // hai pha tắt: nhanh lúc đầu rồi ngân dài
        const nhanh = Math.exp(-(2.2 + 1.3 * h) / sr), cham = Math.exp(-(0.35 + 0.28 * h) * (f / 262) ** 0.5 / sr), nha = Math.exp(-1 / (0.035 * sr));
        let e1 = 0.6 * am, e2 = 0.4 * am, r = 1;
        for (let i = 0; i < n; i++) { const s = c2 * s1 - s2; s2 = s1; s1 = s; if (i > g) r *= nha; x[i0 + i] += s * (e1 + e2) * r * (i < 60 ? i / 60 : 1); e1 *= nhanh; e2 *= cham; }
      }
      if (Date.now() - luc > 40) { tien && tien(q / ds.length); await new Promise(r => setTimeout(r, 0)); luc = Date.now(); }
    }
    return x;
  }
  G.PianoCaSi = { not, ve };
})(typeof window !== 'undefined' ? window : globalThis);
