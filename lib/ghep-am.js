// Phần tính toán cho trang Ghép bài: chỗ chồng nhau giữa hai câu, chỗ cắt giọng, cân độ to, chặn vỡ tiếng.
// Không đụng tới giao diện hay Web Audio, chỉ làm việc trên mảng mẫu.
(() => {
  const G = {};
  const db = e => 10 * Math.log10(e + 1e-12);

  // Kho.cacCau cắt mỗi câu dư một chút ở hai đầu, nên câu sau bắt đầu trước khi câu trước hết.
  // Trả số giây hai đoạn trùng nhau trên bài nhạc; 0 nếu chúng không phải hai chỗ liền nhau của cùng một bài.
  G.chong = (t, s) => {
    if (!t || !t.song || !s.song || t.song.id !== s.song.id || t.f.nhacTu == null || s.f.nhacTu == null) return 0;
    const k = s.f.tocDo || 1; if ((t.f.tocDo || 1) !== k) return 0;
    const o = (Kho.giayNhac(t.f, t.b) - Kho.giayNhac(s.f, s.a)) / k;
    return o > 0.06 && o <= 1 && o < Math.min(t.b - t.a, s.b - s.a) / 2 ? o : 0;
  };

  // Bộ lọc K của ITU-R BS.1770 (tai nghe tiếng trầm yếu hơn tiếng cao)
  function locK(x, sr) {
    const bac2 = (y, b0, b1, b2, a0, a1, a2) => { let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < y.length; i++) { const v = y[i], o = (b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = v; y2 = y1; y1 = o; y[i] = o; } };
    const y = Float32Array.from(x);
    { const A = 10 ** (3.99984385397 / 40), w = 2 * Math.PI * 1681.9744509555319 / sr, c = Math.cos(w), al = Math.sin(w) / (2 * 0.7071752369554193), r = 2 * Math.sqrt(A) * al;
      bac2(y, A * (A + 1 + (A - 1) * c + r), -2 * A * (A - 1 + (A + 1) * c), A * (A + 1 + (A - 1) * c - r), A + 1 - (A - 1) * c + r, 2 * (A - 1 - (A + 1) * c), A + 1 - (A - 1) * c - r); }
    { const w = 2 * Math.PI * 38.13547087613982 / sr, c = Math.cos(w), al = Math.sin(w) / (2 * 0.5003270373253953);
      bac2(y, (1 + c) / 2, -(1 + c), (1 + c) / 2, 1 + al, -2 * c, 1 - al); }
    return y;
  }
  // Độ to (LUFS, một kênh) của phần có tiếng: khung 400 ms, bỏ khung nhỏ hơn trung bình 10 dB. null nếu gần như im lặng.
  G.doTo = (x, sr) => {
    const y = locK(x, sr), n = Math.min(y.length, Math.round(0.4 * sr)), h = Math.max(1, Math.round(0.1 * sr)), e = [];
    if (!n) return null;
    for (let i = 0; i + n <= y.length; i += h) { let s = 0; for (let j = i; j < i + n; j++) s += y[j] * y[j]; e.push(s / n); }
    const tb = a => a.reduce((p, q) => p + q, 0) / a.length, to = e.filter(v => db(v) > -60); if (!to.length) return null;
    const nguong = tb(to) / 10; return -0.691 + db(tb(to.filter(v => v > nguong)));
  };
  // Hệ số nhân cho từng đoạn để mọi đoạn to bằng mức ở giữa (trung vị); đổi tối đa 12 dB, đoạn im lặng giữ nguyên.
  G.canDoTo = muc => {
    const co = muc.filter(v => v != null).sort((a, b) => a - b); if (co.length < 2) return muc.map(() => 1);
    const m = co.length >> 1, dich = co.length % 2 ? co[m] : (co[m - 1] + co[m]) / 2;
    return muc.map(v => v == null ? 1 : 10 ** (Math.max(-12, Math.min(12, dich - v)) / 20));
  };

  // Chọn chỗ chuyển từ giọng câu trước (cu) sang giọng câu sau (moi) trong khoảng chồng nhau, tính bằng giây.
  // Hai mảng cùng độ dài, cùng thời điểm. Cắt ở đâu bỏ đi ít tiếng hát nhất. Mẩu tiếng nằm sau một quãng
  // lặng ở cuối câu trước (lỡ vào câu sau), hoặc trước một quãng lặng ở đầu câu sau (đuôi câu trước), thì nên bỏ.
  G.choCat = (cu, moi, sr) => {
    const h = Math.max(1, Math.round(0.01 * sr)), n = Math.floor(cu.length / h), LANG = 10, LANG_MEP = 4;   // khung 10 ms; lặng từ 100 ms, sát mép thì 40 ms là đủ vì quãng lặng còn kéo ra ngoài
    if (n < 2) return cu.length / sr / 2;
    const nl = x => Array.from({ length: n }, (_, k) => { let s = 0; for (let i = k * h; i < (k + 1) * h; i++) s += x[i] * x[i]; return s / h; });
    const a = nl(cu), b = nl(moi), nguong = Math.max(...a, ...b) * 10 ** -2.5;
    const quang = e => { const q = []; for (let i = 0; i < n;) { if (e[i] >= nguong) { i++; continue; } let j = i; while (j < n && e[j] < nguong) j++; if (j - i >= (i === 0 || j === n ? LANG_MEP : LANG)) q.push([i, j]); i = j; } return q; };
    const qa = quang(a), qb = quang(b), hetA = qa.length ? qa[0][0] : n, dauB = qb.length ? qb[qb.length - 1][1] : 0;
    let gia = 0; for (let i = 0; i < n; i++) gia += i < hetA ? a[i] : -a[i];   // cắt ngay đầu: bỏ hết câu trước, giữ hết câu sau
    let min = gia, cat = 0;
    for (let i = 0; i < n; i++) { gia += (i < hetA ? -a[i] : a[i]) + (i >= dauB ? b[i] : -b[i]); if (gia < min) { min = gia; cat = i + 1; } }
    return cat * h / sr;
  };

  // Chặn đỉnh vượt trần để không vỡ tiếng: hạ nhẹ quanh chỗ vượt (5 ms mỗi bên), chỗ khác giữ nguyên.
  G.chanDinh = (kenh, sr, tran = 0.89) => {
    const n = kenh[0].length, w = Math.round(0.005 * sr), g = new Float32Array(n).fill(1); let co = false;
    for (let i = 0; i < n; i++) {
      let p = 0; for (const k of kenh) p = Math.max(p, Math.abs(k[i])); if (p <= tran) continue;
      co = true; const c = tran / p;
      for (let j = Math.max(0, i - w); j <= Math.min(n - 1, i + w); j++) { const v = c + (1 - c) * Math.abs(j - i) / w; if (v < g[j]) g[j] = v; }
    }
    if (co) for (const k of kenh) for (let i = 0; i < n; i++) k[i] *= g[i];
  };
  window.GhepAm = G;
})();
