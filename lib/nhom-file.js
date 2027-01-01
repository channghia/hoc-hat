// Ghép các file rời trong một thư mục (nhạc, nhạc nền, giọng ca sĩ, lời) thành từng bài, theo tên file và thư mục con.
// Dùng ở luyen-bai.html. nhomFile([{ path, f }]) → { bai: [{ ten, khoa, audio, nhacNen, vocal, loi }], thua: [tên file không biết ghép vào đâu] }
(function (g) {
  const NHAC = /\.(mp3|m4a|aac|wav|flac|ogg|webm|mp4|mov)$/i, LOI = /\.(lrc|txt)$/i;
  // Thư mục bản thu do Kho trên máy tính chép ra: không phải bài hát
  const BO = new Set(['bản thu', 'bản ghép', 'tải lên', 'thu tự do', 'ghép chung', 'cho iphone']);
  const khongDau = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
  // Từ chỉ vai trò trong tên file. Chỉ nhận cụm rõ nghĩa để không cắt nhầm tên bài ("Lời yêu", "Giọng hát").
  const VAI = [
    ['nhacNen', /(^|[\s_\-.(\[])(nhac[\s_-]*nen|no[\s_-]*vocals?|instrumental|accompaniment|karaoke|beat|backing(?:[\s_-]*track)?)(?=$|[\s_\-.)\]])/],
    ['vocal', /(^|[\s_\-.(\[])(giong[\s_-]*ca[\s_-]*si|vocals?|acapella)(?=$|[\s_\-.)\]])/],
    ['audio', /(^|[\s_\-.(\[])(bai[\s_-]*goc|nhac[\s_-]*goc|original)(?=$|[\s_\-.)\]])/],
    ['loi', /(^|[\s_\-.(\[])(loi(?:[\s_-]*bai(?:[\s_-]*hat)?)?|lyrics?)$/],
  ];
  function tach(ten, laLoi) {   // tên file (bỏ đuôi) → { vai, goc: phần tên bài }
    const k = khongDau(ten), nfc = ten.normalize('NFC');
    for (const [vai, re] of VAI) {
      if ((vai === 'loi') !== laLoi) continue;
      const m = re.exec(k); if (!m || k.length !== nfc.length) continue;
      if (vai === 'loi' && m[2] === 'loi' && m.index === 0 && m[0].length !== k.length) continue;
      const a = m.index; let b = a + m[0].length;
      if (/[(\[]/.test(m[1]) && /[)\]]/.test(nfc[b] || '')) b++;   // "Tên (nhạc nền)": bỏ cả ngoặc
      return { vai, goc: (nfc.slice(0, a) + ' ' + nfc.slice(b)).replace(/[(\[]\s*[)\]]/g, ' ').replace(/^[\s_\-.()\[\]]+|[\s_\-.]+$/g, '').replace(/\s+/g, ' ') };
    }
    return { vai: laLoi ? 'loi' : 'audio', goc: nfc.trim() };
  }
  const chuan = s => khongDau(s).replace(/[\s_\-.]+/g, ' ').trim();
  function nhomFile(ds) {
    const tm = new Map(), thua = [], bai = [];
    for (const { path, f } of ds) {
      const p = path.normalize('NFC').split('/'), ten = p.pop();
      if (ten.startsWith('.') || p.slice(1).some(x => BO.has(x.toLowerCase()))) continue;
      const laLoi = LOI.test(ten); if (!laLoi && !NHAC.test(ten)) continue;
      if (laLoi && /^(readme|license|index)\b/i.test(ten)) continue;
      const dir = p.join('/'); if (!tm.has(dir)) tm.set(dir, []);
      tm.get(dir).push({ f, ten, laLoi, ...tach(ten.replace(/\.[^.]+$/, ''), laLoi) });
    }
    for (const [dir, fs] of tm) {
      const p = dir.split('/'), cuoi = p[p.length - 1];
      const nl = cuoi.toLowerCase() === 'nguyên liệu', tenTm = nl ? p[p.length - 2] || '' : cuoi;   // chọn thẳng "Nguyên liệu" thì không biết tên bài
      const nhom = new Map();
      for (const x of fs.filter(x => !x.laLoi)) {
        const k = chuan(x.goc); if (!nhom.has(k)) nhom.set(k, { ten: x.goc });
        const n = nhom.get(k); if (n[x.vai]) thua.push(x.ten); else n[x.vai] = x.f;
      }
      // File chỉ có tên vai trò ("nhạc nền.wav") thuộc về bài duy nhất trong thư mục
      if (nhom.has('') && nhom.size === 2) {
        const [[, chinh]] = [...nhom].filter(([k]) => k), r = nhom.get('');
        if (!['audio', 'nhacNen', 'vocal'].some(v => r[v] && chinh[v])) { for (const v of ['audio', 'nhacNen', 'vocal']) if (r[v]) chinh[v] = r[v]; nhom.delete(''); }
      }
      let conLai = [];
      for (const x of fs.filter(x => x.laLoi)) { const n = nhom.get(chuan(x.goc)); if (n && !n.loi) n.loi = x.f; else conLai.push(x); }
      if (conLai.length && nhom.size === 1) { const [n] = nhom.values(); if (!n.loi) n.loi = conLai.shift().f; }
      thua.push(...conLai.map(x => x.ten));
      for (const [k, n] of nhom) {
        if (!n.audio && !n.nhacNen) { thua.push(n.vocal.name); continue; }
        const ten = n.ten || tenTm || 'Bài chưa đặt tên';
        bai.push({ ten, chuaTen: !n.ten && !tenTm, khoa: p.slice(1).concat(k).join('/'), audio: n.audio || n.nhacNen, nhacNen: n.audio ? n.nhacNen || null : null, vocal: n.vocal || null, loi: n.loi || null });
      }
    }
    return { bai, thua };
  }
  g.nhomFile = nhomFile;
  if (typeof module !== 'undefined') module.exports = { nhomFile };
})(typeof window !== 'undefined' ? window : globalThis);
