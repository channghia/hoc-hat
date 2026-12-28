// Lịch sử tiến bộ: MỘT kho chung cho số đo của mọi lần thu / lượt tập trong app.
// Trang ghi: Thu & nghe lại (index), Phân tích đoạn ngân (cam-am ?che-do=loop), bài tập Luyện tập (ky-thuat),
// Bài hát (luyen-bai, điểm từng câu), Phát âm (phat-am). Trang xem: lich-su.html (đồ thị, so sánh 2 lần, xuất CSV).
// Khác nhật ký 📝 (lib/nhat-ky.js): nhật ký là dòng chữ để góp ý/gỡ lỗi; đây là bảng số để so sánh theo thời gian.
// Lưu ở localStorage 'hh.lichsu' (mảng JSON, tối đa MAX dòng). Bản thu âm thanh vẫn nằm ở IndexedDB 'hoc-hat' (recs), nối qua recId.
(function () {
  const KEY = 'hh.lichsu', MAX = 3000;
  const NN = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const tenNot = m => m == null || isNaN(m) ? '–' : NN[((Math.round(m) % 12) + 12) % 12] + (Math.floor(Math.round(m) / 12) - 1);

  // Loại lần ghi. Mỗi lần ghi còn có 'nhom' (cùng bài tập / cùng bài hát…) để chỉ so những lần cùng loại việc.
  const LOAI = {
    'thu': 'Thu & nghe lại',
    'ngan': 'Đoạn ngân',
    'bai-tap': 'Bài tập',
    'bai-hat': 'Bài hát (từng câu)',
    'phat-am': 'Phát âm'
  };
  // Chỉ số. huong: 1 = cao hơn là tốt, -1 = thấp hơn là tốt, 'abs' = gần 0 là tốt, 'khoang' = nằm trong khoang là tốt, 0 = chỉ báo thay đổi.
  // nguong: thay đổi nhỏ hơn mức này coi là chưa khác (ước lượng sai số đo của app, không phải số đo độ lặp lại).
  const CS = {
    diem: { ten: 'Điểm', dv: '', huong: 1, nguong: 5, f: 0 },
    caoDo: { ten: 'Điểm cao độ', dv: '', huong: 1, nguong: 5, f: 0 },
    nhip: { ten: 'Điểm nhịp', dv: '', huong: 1, nguong: 5, f: 0 },
    khauHinh: { ten: 'Điểm khẩu hình', dv: '', huong: 1, nguong: 5, f: 0 },
    chu: { ten: 'Điểm đúng chữ', dv: '', huong: 1, nguong: 5, f: 0 },
    thanh: { ten: 'Điểm thanh điệu', dv: '', huong: 1, nguong: 5, f: 0 },
    lechBai: { ten: 'Lệch so với giai điệu', dv: 'cent', huong: -1, nguong: 8, f: 0, giai: 'Trung vị |cent| giữa giọng bạn và giai điệu ca sĩ cùng thời điểm, đã quy về cùng quãng 8 (giọng nam hát bài nữ vẫn so được).' },
    dungBai: { ten: 'Khớp giai điệu', dv: '%', huong: 1, nguong: 8, f: 0, giai: 'Tỉ lệ khung hát nằm trong ±50 cent so với giai điệu ca sĩ (đã quy về cùng quãng 8).' },
    lech: { ten: 'Lệch cao độ TB', dv: 'cent', huong: -1, nguong: 5, f: 0, giai: 'Trung bình |cent| của các nốt ngân so với nốt chuẩn gần nhất (A4 = 440 Hz). Hát không nhạc mà cả bài lệch đều thì số này cũng tăng.' },
    lechDau: { ten: 'Thiên phô / non', dv: 'cent', huong: 'abs', nguong: 5, f: 0, giai: 'Trung bình có dấu: dương là phô (cao hơn nốt), âm là non (thấp hơn).' },
    dung: { ten: 'Trong ±25 cent', dv: '%', huong: 1, nguong: 8, f: 0, giai: 'Tỉ lệ thời gian ngân nằm trong ±25 cent của nốt (đã làm mượt 0,2 s để không tính rung là lệch).' },
    chao: { ten: 'Độ chao', dv: 'cent', huong: -1, nguong: 4, f: 0, giai: 'Độ lệch chuẩn cao độ trong nốt ngân sau khi làm mượt 0,2 s (đã bỏ rung): càng nhỏ giữ nốt càng vững.' },
    rungHz: { ten: 'Tốc độ rung', dv: 'Hz', huong: 'khoang', khoang: [4.5, 7], nguong: 0.3, f: 1, giai: 'Số lần rung mỗi giây. Ca sĩ cổ điển thường 4,5–7 Hz.' },
    rungCent: { ten: 'Biên độ rung', dv: 'cent', huong: 0, nguong: 8, f: 0, giai: 'Rung lên xuống bao nhiêu cent quanh nốt. Không có mức đúng chung, tùy phong cách.' },
    coRung: { ten: 'Thời gian có rung', dv: '%', huong: 0, nguong: 10, f: 0 },
    cpp: { ten: 'CPP (độ sạch tiếng)', dv: 'dB', huong: 1, nguong: 1, f: 1 },
    hnr: { ten: 'HNR (tiếng / tạp)', dv: 'dB', huong: 1, nguong: 1.5, f: 1 },
    jitter: { ten: 'Jitter', dv: '%', huong: -1, nguong: 0.2, f: 2 },
    shimmer: { ten: 'Shimmer', dv: '%', huong: -1, nguong: 0.8, f: 2 },
    h1h2: { ten: 'H1−H2', dv: 'dB', huong: 0, nguong: 2, f: 1 },
    spr: { ten: 'SPR (vùng vang 2–4 kHz)', dv: 'dB', huong: 0, nguong: 2, f: 1 },
    vaoMs: { ten: 'Vào nốt', dv: 'ms', huong: -1, nguong: 40, f: 0, giai: 'Từ lúc bắt đầu có giọng tới khi cao độ ổn định.' },
    notThap: { ten: 'Nốt ngân thấp nhất', dv: '', huong: -1, nguong: 1, not: true },
    notCao: { ten: 'Nốt ngân cao nhất', dv: '', huong: 1, nguong: 1, not: true },
    not: { ten: 'Nốt', dv: '', huong: 0, nguong: 1, not: true },
    hoi: { ten: 'Giữ hơi (xì "sss")', dv: 's', huong: 1, nguong: 2, f: 0 },
    giay: { ten: 'Thời gian có giọng', dv: 's', huong: 0, nguong: 2, f: 1 },
    dai: { ten: 'Độ dài đoạn đo', dv: 's', huong: 0, nguong: 0.5, f: 2 },
    soNot: { ten: 'Số nốt ngân', dv: '', huong: 0, nguong: 2, f: 0 }
  };

  function doc() { try { const a = JSON.parse(localStorage.getItem(KEY) || 'null'); return Array.isArray(a) ? a : null; } catch (_) { return null; } }
  function luu(a) {
    a = a.slice(-MAX);
    for (let n = a.length; n > 0; n = Math.floor(n * 0.8)) {   // đầy bộ nhớ thì bỏ bớt lần cũ nhất
      try { localStorage.setItem(KEY, JSON.stringify(a.slice(-n))); return true; } catch (_) {}
    }
    return false;
  }
  // Tên bài tập (chép từ EX trong ky-thuat.html) cho điểm cũ chuyển từ hh.kt.log.
  const TEN_BAI = {"breath": "Nhịp thở 4 – 4 – 8", "hiss": "Xì \"sss\" thật đều", "staccato": "\"Ha\" ngắt tiếng", "hum": "Ngân \"mmm\"", "vowels": "Mi – me – ma – mo – mu", "lip": "Rung môi 5 nốt", "scale5": "Thang 5 nốt \"a\"", "arp": "Rải hợp âm \"nây\"", "siren": "Trượt còi quãng 8", "octave": "Nhảy quãng 8 rồi đi xuống", "rossini": "Thang 9 nốt", "straw": "Thổi qua ống hút", "cool": "Hạ giọng: 5 nốt đi xuống", "coolglide": "Hạ giọng: trượt xuống", "earSame": "Nghe một nốt, hát lại", "earMem": "Nhớ nốt 4 giây", "earInt": "Hát theo quãng", "hold": "Giữ nốt thẳng", "messa": "Nhỏ – to – nhỏ trên một nốt", "run": "Luyến nhanh 5 nốt", "turn": "Láy quanh nốt chính", "vibtrain": "Rung có chủ ý: chậm rồi nhanh", "vibcheck": "Đo độ rung"};
  // Lần đầu: chuyển lịch sử điểm bài tập cũ (hh.kt.log của Lịch tập) sang kho chung.
  function tatCa() {
    let a = doc();
    if (!a) {
      a = [];
      try { for (const x of JSON.parse(localStorage.getItem('hh.kt.log') || '[]')) a.push({ id: x.d, t: x.d, loai: 'bai-tap', nhom: x.k, ten: TEN_BAI[x.k] || x.k, [x.k === 'hiss' ? 'hoi' : 'diem']: x.s }); } catch (_) {}
      luu(a);
    }
    return a;
  }
  let lastId = 0;
  function ghi(e) {
    if (!e || !e.loai) return null;
    const t = e.t || Date.now(); let id = e.id || t; if (id <= lastId) id = lastId + 1; lastId = id;
    const r = { id, t, ...e };
    for (const k of Object.keys(r)) if (typeof r[k] === 'number' && CS[k]) r[k] = +r[k].toFixed(CS[k].f == null ? 2 : Math.max(CS[k].f, 1));
    for (const k of Object.keys(r)) if (r[k] == null || (typeof r[k] === 'number' && !isFinite(r[k]))) delete r[k];
    const a = tatCa(); a.push(r); luu(a);
    return r;
  }
  function xoa(id) { luu(tatCa().filter(x => x.id !== id)); }

  // ---------------- Số đo từ đường cao độ [[giây, midi], ...] (bản thu Thu & nghe lại) ----------------
  const med = v => { const s = [...v].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : null; };
  function lamMuot(seg, w) {   // trung bình trượt ±w giây
    const out = new Array(seg.length); let a = 0, b = 0, s = 0;
    for (let i = 0; i < seg.length; i++) {
      while (b < seg.length && seg[b][0] <= seg[i][0] + w) s += seg[b++][1];
      while (seg[a][0] < seg[i][0] - w) s -= seg[a++][1];
      out[i] = s / (b - a);
    }
    return out;
  }
  // Độ rung: bỏ xu hướng bằng trung bình trượt ±0,11 s, đếm lần cắt qua 0 (cùng cách với bài Đo độ rung ở Luyện tập).
  function rung(seg) {
    const T = seg[seg.length - 1][0] - seg[0][0]; if (T < 0.8 || seg.length < 20) return null;
    const tr = lamMuot(seg, 0.11), dv = seg.map((p, i) => (p[1] - tr[i]) * 100);
    const k0 = seg.findIndex(p => p[0] >= seg[0][0] + 0.11), k1 = seg.length - 1 - [...seg].reverse().findIndex(p => p[0] <= seg[seg.length - 1][0] - 0.11);
    const core = dv.slice(k0, k1 + 1); if (core.length < 10) return null;
    let zc = 0; for (let i = 1; i < core.length; i++) if ((core[i - 1] < 0) !== (core[i] < 0)) zc++;
    const span = seg[k1][0] - seg[k0][0], rate = zc / 2 / span, ext = Math.sqrt(core.reduce((a, v) => a + v * v, 0) / core.length) * Math.SQRT2;
    return rate >= 3.5 && rate <= 9 && ext >= 12 && ext <= 220 ? { rate, ext } : null;
  }
  function tachNot(tr) {
    const segs = []; let cur = [];
    const dong = () => { if (cur.length > 5 && cur[cur.length - 1][0] - cur[0][0] >= 0.4) segs.push(cur); cur = []; };
    for (const p of tr) {
      if (cur.length) {
        const last = cur[cur.length - 1];
        if (p[0] - last[0] > 0.12) dong();
        else { const w = cur.filter(q => q[0] >= p[0] - 0.25).map(q => q[1]); if (Math.abs(p[1] - med(w)) > 0.7) dong(); }
      }
      cur.push(p);
    }
    dong();
    return segs;
  }
  function phanTichVet(tr) {
    if (!tr || tr.length < 20) return null;
    const dts = []; for (let i = 1; i < tr.length; i++) { const d = tr[i][0] - tr[i - 1][0]; if (d > 0 && d < 0.1) dts.push(d); }
    const dt = med(dts) || 1 / 60, out = { giay: tr.length * dt, soNot: 0 };
    const segs = tachNot(tr); if (!segs.length) return out;
    let W = 0, sLech = 0, sDau = 0, sChao = 0, nIn = 0, nAll = 0, Wr = 0, sHz = 0, sExt = 0, lo = 1e9, hi = -1e9;
    for (const seg of segs) {
      const T = seg[seg.length - 1][0] - seg[0][0], c = med(seg.map(p => p[1])), n = Math.round(c), ce = (c - n) * 100;
      const mu = lamMuot(seg, 0.1), body = mu.filter((_, i) => seg[i][0] >= seg[0][0] + 0.15).map(m => (m - n) * 100);
      if (body.length < 5) continue;
      const mean = body.reduce((a, b) => a + b, 0) / body.length, sd = Math.sqrt(body.reduce((a, b) => a + (b - mean) ** 2, 0) / body.length);
      W += T; sLech += Math.abs(ce) * T; sDau += ce * T; sChao += sd * T;
      nIn += body.filter(x => Math.abs(x) <= 25).length; nAll += body.length;
      const r = rung(seg); if (r) { Wr += T; sHz += r.rate * T; sExt += r.ext * T; }
      lo = Math.min(lo, n); hi = Math.max(hi, n); out.soNot++;
    }
    if (!W) return out;
    Object.assign(out, { lech: sLech / W, lechDau: sDau / W, chao: sChao / W, dung: 100 * nIn / nAll, coRung: 100 * Wr / W, notThap: lo, notCao: hi });
    if (Wr) { out.rungHz = sHz / Wr; out.rungCent = sExt / Wr; }
    return out;
  }
  // So đường cao độ người hát với giai điệu ca sĩ của bài (cả hai theo giây của nhạc nền). Thử trễ −0,4…+0,4 s, lấy trễ khớp nhất.
  // Quy về cùng quãng 8 để giọng nam hát bài ca sĩ nữ (thấp hơn 1 quãng 8) vẫn so được.
  // tong: số nửa cung đã đổi lúc thu, khi ref là đường ca sĩ ở tông gốc
  function soGiaiDieu(tr, ref, nhacTu, tong = 0) {
    if (!tr || !ref || ref.length < 50 || nhacTu == null || tr.length < 30) return null;
    let best = null;
    for (let off = -0.4; off <= 0.4001; off += 0.05) {
      const d = []; let j = 0;
      for (const [t, m] of tr) {
        const tt = t + nhacTu + off; while (j < ref.length - 1 && ref[j + 1][0] <= tt) j++;
        if (Math.abs(ref[j][0] - tt) < 0.05) { let c = (m - ref[j][1] - tong) * 100; c = ((c % 1200) + 1800) % 1200 - 600; d.push(Math.abs(c)); }
      }
      if (d.length < 30) continue;
      const m = med(d); if (!best || m < best.m) best = { m, d };
    }
    if (!best) return null;
    return { lechBai: best.m, dungBai: 100 * best.d.filter(x => x <= 50).length / best.d.length };
  }

  window.LichSu = { KEY, LOAI, CS, tatCa, ghi, xoa, luu, tenNot, phanTichVet, soGiaiDieu };
})();
