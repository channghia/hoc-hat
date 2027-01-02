// Kho bài: lớp dữ liệu chung cho Kho bài (luyen-bai.html), Thu âm (index.html) và Ghép bài (ghep.html).
// - Bài đã tách nằm ở IndexedDB 'hochat-luyenbai' / store 'songs' (như cũ).
// - Mọi file của người dùng (bản thu, file tải lên, bản ghép) nằm ở IndexedDB 'hoc-hat' / store 'recs' (kho bản thu cũ của
//   Phòng thu, giữ nguyên để không mất bản thu cũ). Mỗi bản ghi:
//   { id (ms), loai: 'thu' | 'tai' | 'ghep', ten?, type, data (ArrayBuffer), dur (giây), thuMuc?,
//     bai? (id bài), nhacTu? (giây nhạc nền lúc bắt đầu thu), tocDo? (1, 0.75…), tong? (số nửa cung đã đổi lúc thu, âm là hạ), caoDo? ([giây từ lúc thu, midi]),
//     cau? (số câu nếu là "Thu câu"), ghep? ({ doan: [...], kemNhac }), taiXuong? (lần tải xuống gần nhất) }
// - Thư mục là KHOÁ CHỮ, không phải bản ghi: 'tu-do', 'tai-len', 'ghep-chung', 'bai:<id>/thu|tai|ghep', 'tm:<id>'.
//   Thư mục người dùng tạo (một cấp) giữ ở localStorage 'hh.kho.tm'.
// - ⭐ của từng câu: localStorage 'hh.sao.<id bài>' = { "<câu>": "<id bản thu>" }.
(function () {
  const ls = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} } };
  const mo = (name, store, key) => new Promise((ok, no) => {
    const r = indexedDB.open(name, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(store, { keyPath: key });
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
  let dbR = null, dbS = null;
  const giaoDich = async (which, mode, fn) => {
    const d = which === 'recs' ? (dbR = dbR || mo('hoc-hat', 'recs', 'id')) : (dbS = dbS || mo('hochat-luyenbai', 'songs', 'id'));
    const db = await d;
    return new Promise((ok, no) => { const t = db.transaction(which, mode), q = fn(t.objectStore(which)); t.oncomplete = () => ok(q && q.result); t.onerror = () => no(t.error); t.onabort = () => no(t.error); });
  };
  const K = {
    files: async () => ((await giaoDich('recs', 'readonly', s => s.getAll())) || []),
    file: id => giaoDich('recs', 'readonly', s => s.get(+id)),
    luu: r => giaoDich('recs', 'readwrite', s => s.put(r)),
    xoa: id => giaoDich('recs', 'readwrite', s => s.delete(+id)),
    songs: async () => ((await giaoDich('songs', 'readonly', s => s.getAll())) || []),
    song: id => giaoDich('songs', 'readonly', s => s.get(id)),
    luuBai: s => giaoDich('songs', 'readwrite', st => st.put(s)),
    xoaBai: id => giaoDich('songs', 'readwrite', s => s.delete(id)),
  };

  /* ---------- Thư mục ---------- */
  const CO_DINH = [['tu-do', 'Thu tự do', 'bản thu không gắn bài'], ['tai-len', 'Tải lên', 'file tải lên ở ngoài cùng'], ['ghep-chung', 'Ghép chung', 'bản ghép lấy file từ nhiều bài']];
  const CON_BAI = [['thu', 'Bản thu'], ['tai', 'Tải lên'], ['ghep', 'Bản ghép']];
  K.CO_DINH = CO_DINH; K.CON_BAI = CON_BAI;
  K.thuMuc = r => r.thuMuc || (r.loai === 'ghep' ? (r.bai ? `bai:${r.bai}/ghep` : 'ghep-chung') : r.loai === 'tai' ? (r.bai ? `bai:${r.bai}/tai` : 'tai-len') : (r.bai ? `bai:${r.bai}/thu` : 'tu-do'));
  K.baiCuaThuMuc = tm => { const m = /^bai:(.+)\/(thu|tai|ghep)$/.exec(tm || ''); return m ? m[1] : null; };
  K.thuMucRieng = () => ls.get('hh.kho.tm', []);
  K.taoThuMuc = ten => {
    ten = String(ten || '').trim().slice(0, 60); if (!ten) return null;
    const ds = K.thuMucRieng(); let t = ten, n = 2; while (ds.some(x => x.ten === t)) t = `${ten} (${n++})`;
    const tm = { id: 'tm' + Date.now(), ten: t, t: Date.now() }; ds.push(tm); ls.set('hh.kho.tm', ds); return tm;
  };
  K.doiTenThuMuc = (id, ten) => { const ds = K.thuMucRieng(), x = ds.find(d => d.id === id); if (x && String(ten).trim()) { x.ten = String(ten).trim().slice(0, 60); ls.set('hh.kho.tm', ds); } };
  K.xoaThuMucRieng = id => ls.set('hh.kho.tm', K.thuMucRieng().filter(d => d.id !== id));
  // Lần dùng gần nhất của thư mục (để xếp ngoài cùng)
  K.dung = key => { const m = ls.get('hh.kho.dung', {}); m[key] = Date.now(); ls.set('hh.kho.dung', m); };
  K.lanDung = key => ls.get('hh.kho.dung', {})[key] || 0;
  K.tenThuMuc = (tm, songs) => {
    const c = CO_DINH.find(x => x[0] === tm); if (c) return c[1];
    const b = K.baiCuaThuMuc(tm); if (b) { const s = (songs || []).find(x => x.id === b); return (s ? s.title : 'Bài đã xoá') + ' / ' + CON_BAI.find(x => tm.endsWith('/' + x[0]))[1]; }
    const r = K.thuMucRieng().find(x => 'tm:' + x.id === tm); return r ? r.ten : tm;
  };

  /* ---------- Câu và chấm cent ---------- */
  // Một dòng lời có thể kèm phiên âm: "gốc / phiên âm". Dòng chữ Hán/Nhật/Hàn thì dấu / không cần cách ("扬威/ yáng wēi"),
  // miễn phần sau không còn chữ tượng hình. Giữ giống tachPhienAm trong lib/can-loi.js.
  const CJK = '\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af', RE_PA = new RegExp(`^([^/]*[${CJK}][^/]*?)\\s*/\\s*([^${CJK}]*\\p{L}[^${CJK}]*)$`, 'u');
  K.tachPhienAm = line => {
    const l = String(line).trim(), m = l.match(RE_PA) || l.match(/^(.*?\S)\s+\/\s+(.+)$/);
    return m ? { text: m[1].trim(), pa: m[2].trim() } : { text: l, pa: '' };
  };
  // Bài nạp bằng bản cũ còn phiên âm dính trong lời: tách ra lúc đọc (chỉ trong bộ nhớ, không ghi lại Kho)
  K.chuanLoi = s => {
    if (!s || !s.lines) return s;
    const pa = (s.pa || []).slice();
    s.lines = s.lines.map((l, i) => { const x = K.tachPhienAm(l); if (!x.pa) return l; pa[i] = x.pa; return x.text; });
    s.pa = s.lines.map((_, i) => pa[i] || ''); return s;
  };
  // Mốc câu i của bài: [đầu, cuối] theo giây nhạc. Cuối = đầu câu sau có mốc, hoặc hết bài.
  K.mocCau = (song, i, dai) => {
    const t = song.times || []; if (t[i] == null) return null;
    let e = null; for (let k = i + 1; k < t.length; k++) if (t[k] != null) { e = t[k]; break; }
    // câu cuối: hết bài; chưa biết độ dài bài thì lấy hết đường cao độ ca sĩ
    const cd = song.caoDo && song.caoDo.length ? song.caoDo[song.caoDo.length - 1][0] + 0.5 : null;
    return [t[i], e != null ? e : (dai || (cd && cd > t[i] + 1 ? cd : t[i] + 8))];
  };
  // Giây trong bản thu ↔ giây nhạc
  K.giayNhac = (r, t) => r.nhacTu + t * (r.tocDo || 1);
  K.giayThu = (r, s) => (s - r.nhacTu) / (r.tocDo || 1);
  // Các câu mà bản thu này phủ trọn (ít nhất 80 % câu). Trả [{ i, a, b }] với a, b là giây trong bản thu.
  K.cacCau = (r, song) => {
    if (!song || r.bai !== song.id || r.nhacTu == null || r.loai !== 'thu') return [];
    const out = [];
    (song.lines || []).forEach((_, i) => {
      if (r.cau != null && r.cau !== i) return;
      if (r.boCau && r.boCau.includes(i)) return;   // người dùng đã xoá lần thu câu này (file thu liền vẫn giữ cho câu khác)
      const m = K.mocCau(song, i); if (!m) return;
      const a = K.giayThu(r, m[0]), b = K.giayThu(r, m[1]);
      const pa = Math.max(0, a), pb = Math.min(r.dur || 0, b);
      if (pb - pa >= 0.8 * (b - a)) out.push({ i, a: Math.max(0, a - 0.15), b: Math.min(r.dur || b, b + 0.25) });
    });
    return out;
  };
  const NN = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  K.tenNot = m => { const r = Math.round(m); return NN[((r % 12) + 12) % 12] + (Math.floor(r / 12) - 1); };
  // Tông đang chọn của bài (số nửa cung, 0 = tông gốc). Đổi tiếng nằm ở lib/doi-tong.js.
  // Giới hạn mỗi chiều 2 nấc: quá nữa thì giọng ca sĩ nghe méo (user chọn 2/1/2027). Bài lưu mức lớn hơn từ trước thì kéo về giới hạn.
  K.TONG_TOI_DA = 2;
  K.tong = id => Math.max(-K.TONG_TOI_DA, Math.min(K.TONG_TOI_DA, ls.get('hh.k.tong.' + id, 0) || 0));
  K.tenTong = n => n ? 'tông ' + (n > 0 ? '+' : '−') + Math.abs(n) : 'tông gốc';
  // So đường cao độ của bạn (đo trực tiếp lúc thu) với đường cao độ ca sĩ trong câu i.
  // Lệch được quy về cùng quãng tám (giọng nam hát thấp hơn giọng nữ một quãng tám vẫn là đúng nốt).
  // Thử dịch thời gian −0,35…+0,35 s để bù độ trễ tai nghe và tìm bạn vào câu sớm hay muộn.
  // Trả { cent: lệch trung bình (cent), dung: % thời gian lệch ≤ 50 cent, lechMs: + là muộn, te: nốt lệch nhiều nhất, n } hoặc null.
  const cache = new Map();
  K.cham = (r, song, i) => {
    const key = r.id + ':' + i + ':' + (song.times || [])[i];
    if (cache.has(key)) return cache.get(key);
    const res = chamThat(r, song, i); cache.set(key, res); return res;
  };
  function chamThat(r, song, i) {
    // Thu ở tông nào thì so với đường ca sĩ đã dời theo tông đó
    const tong = r.tong || 0, ref = tong && song.caoDo ? song.caoDo.map(([t, v]) => [t, v + tong]) : song.caoDo, tr = r.caoDo; if (!ref || ref.length < 10 || !tr || tr.length < 8 || r.nhacTu == null) return null;
    const m = K.mocCau(song, i); if (!m) return null;
    const pts = tr.map(([t, v]) => [K.giayNhac(r, t), v]).filter(([s]) => s >= m[0] - 0.4 && s <= m[1] + 0.4);
    if (pts.length < 8) return null;
    const refAt = s => { let lo = 0, hi = ref.length - 1; while (lo < hi) { const md = (lo + hi + 1) >> 1; if (ref[md][0] <= s) lo = md; else hi = md - 1; }
      const c = [ref[lo], ref[lo + 1]].filter(Boolean).sort((x, y) => Math.abs(x[0] - s) - Math.abs(y[0] - s))[0]; return c && Math.abs(c[0] - s) <= 0.03 ? c : null; };
    const fold = d => d - 1200 * Math.round(d / 1200);
    let best = null;
    for (let off = -0.35; off <= 0.3501; off += 0.025) {
      const ds = [];
      for (const [s, v] of pts) { const q = s + off; if (q < m[0] || q > m[1]) continue; const c = refAt(q); if (c) ds.push(fold((v - c[1]) * 100)); }
      if (ds.length < 8) continue;
      const ab = ds.map(Math.abs).sort((a, b) => a - b), med = ab[ab.length >> 1];
      // dịch thời gian chỉ được chọn khi khớp hơn rõ rệt (phạt nhẹ 1 cent mỗi 100 ms), để nốt ngân dài không bị coi là vào muộn
      const diem = med + Math.abs(off) * 10;
      if (!best || diem < best.diem) best = { med, off, ds, diem };
    }
    if (!best) return null;
    const ab = best.ds.map(Math.abs);
    const cent = Math.round(ab.reduce((a, b) => a + Math.min(b, 300), 0) / ab.length);
    const dung = Math.round(ab.filter(x => x <= 50).length / ab.length * 100);
    // Chia đường ca sĩ thành các nốt (đoạn ổn định ≥ 0,15 s), tìm nốt bạn lệch trung bình nhiều nhất.
    const notes = []; let cur = null;
    for (const [s, v] of ref) { if (s < m[0] || s > m[1]) continue;
      if (cur && s - cur.e < 0.05 && Math.abs(v - cur.v) < 0.5) { cur.e = s; } else { if (cur && cur.e - cur.s >= 0.15) notes.push(cur); cur = { s, e: s, v }; } }
    if (cur && cur.e - cur.s >= 0.15) notes.push(cur);
    let te = null;
    for (const nt of notes) {
      const ds = []; for (const [s, v] of pts) { const q = s + best.off; if (q >= nt.s && q <= nt.e) ds.push(fold((v - nt.v) * 100)); }
      if (ds.length < 4) continue; ds.sort((a, b) => a - b); const md = ds[ds.length >> 1];
      if (!te || Math.abs(md) > Math.abs(te.cent)) te = { not: K.tenNot(nt.v), cent: Math.round(md), t: nt.s };
    }
    return { cent, dung, lechMs: Math.round(-best.off * 1000), te, n: ab.length };
  }
  // Bạn vào câu sớm hay muộn bao nhiêu ms (+ là muộn). pts: [[giây nhạc, midi], ...] đo từ file thu.
  // Dịch đường của bạn −0,5…+0,5 s, chọn chỗ sai lệch trung bình (chặn ở 300 cent) nhỏ nhất, sau khi bỏ phần hát cao/thấp đều cả câu.
  // Không dùng trung vị như chamThat: nốt dài thì trung vị gần như không đổi khi lệch 200 ms. Không rõ rệt thì trả null.
  K.treCau = (pts, song, i) => {
    const m = K.mocCau(song, i), ref = m && (song.caoDo || []).filter(([t]) => t >= m[0] - 0.1 && t <= m[1] + 0.1);
    if (!ref || ref.length < 10) return null;
    const luoi = new Map(); for (const [t, v] of ref) luoi.set(Math.round(t * 50), v);   // lưới 20 ms
    const fold = d => d - 12 * Math.round(d / 12), ks = [];
    for (let off = -0.5; off <= 0.5001; off += 0.02) {
      const ds = []; for (const [s, v] of pts) { const c = luoi.get(Math.round((s - off) * 50)); if (c != null) ds.push(fold(v - c)); }
      if (ds.length < 30) { ks.push([off, Infinity]); continue; }
      const med = ds.slice().sort((a, b) => a - b)[ds.length >> 1];
      ks.push([off, ds.reduce((a, d) => a + Math.min(3, Math.abs(fold(d - med))), 0) / ds.length]);
    }
    const best = ks.reduce((a, b) => b[1] < a[1] ? b : a), co = ks.filter(k => k[1] < Infinity).map(k => k[1]).sort((a, b) => a - b);
    if (best[1] === Infinity || Math.abs(best[0]) > 0.49 || best[1] > 0.85 * co[co.length >> 1]) return null;
    return Math.round(best[0] * 1000);
  };
  K.mauCent = c => c == null ? 'no' : c <= 20 ? 'g' : c <= 35 ? 'y' : 'r';

  /* ---------- ⭐ ---------- */
  K.saoBai = id => ls.get('hh.sao.' + id, {});
  K.datSao = (id, i, recId) => { const m = K.saoBai(id); if (recId == null) delete m[i]; else m[i] = String(recId); ls.set('hh.sao.' + id, m); };
  // Các lần thu của từng câu: { i: [{ r, a, b, kq }] } (cũ trước, mới sau). ⭐ = lần đã chọn, không thì lần lệch ít nhất
  // trong các lần thu ở tông đang chọn (để bản ghép tự chọn không lẫn tông; tông này chưa thu thì mới lấy lần khác).
  K.lanThu = (files, song) => {
    const by = {};
    files.filter(r => r.bai === song.id && r.loai !== 'tai' && r.loai !== 'ghep').sort((a, b) => a.id - b.id).forEach(r => {
      for (const c of K.cacCau(r, song)) (by[c.i] = by[c.i] || []).push({ r, a: c.a, b: c.b, kq: K.cham(r, song, c.i) });
    });
    const sao = K.saoBai(song.id), tong = K.tong(song.id);
    for (const i in by) {
      let s = by[i].find(x => String(x.r.id) === sao[i]);
      const cung = by[i].filter(x => (x.r.tong || 0) === tong), ds = cung.length ? cung : by[i];
      if (!s) s = ds.filter(x => x.kq).sort((a, b) => a.kq.cent - b.kq.cent)[0] || ds[ds.length - 1];
      s.sao = true; by[i].sao = s;
    }
    return by;
  };

  /* ---------- Tải xuống, nén .zip ---------- */
  const pad = n => String(n).padStart(2, '0');
  const duoi = t => /webm/.test(t || '') ? 'webm' : /wav/.test(t || '') ? 'wav' : /mpeg|mp3/.test(t || '') ? 'mp3' : /ogg/.test(t || '') ? 'ogg' : 'm4a';
  const sach = s => String(s).replace(/[\\/:*?"<>|]+/g, '_').trim();
  K.tenFile = (r, song) => {
    if (r.ten) return sach(r.ten);
    const d = new Date(r.id), ngay = `${pad(d.getDate())}-${pad(d.getMonth() + 1)} ${pad(d.getHours())}h${pad(d.getMinutes())}`;
    const bai = song ? sach(song.title) + ' - ' : '';
    if (r.loai === 'ghep') return `${bai}ghep ${ngay}.wav`;
    if (r.cau != null) return `${bai}cau ${pad(r.cau + 1)} ${ngay}.${duoi(r.type)}`;
    return `${bai}${r.bai ? 'thu lien' : 'thu'} ${ngay}.${duoi(r.type)}`;
  };
  K.blob = r => new Blob([r.data], { type: r.type || 'audio/mp4' });
  K.taiXuong = async (name, blob) => {
    const file = new File([blob], name, { type: blob.type || 'application/octet-stream' });
    const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (ios && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return false; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true;
  };
  K.daTai = async rs => { const t = Date.now(); for (const r of rs) { r.taiXuong = t; try { await K.luu(r); } catch (_) {} } ls.set('hh.kho.saoLuu', t); };
  // .zip kiểu lưu thẳng (không nén: file âm thanh vốn đã nén), đủ để mọi máy mở được.
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = u => { let c = 0xFFFFFFFF; for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  K.zip = async items => {   // items: [{ name, blob }]
    const enc = new TextEncoder(), parts = [], dir = []; let off = 0; const used = new Set();
    for (const it of items) {
      let name = it.name, n = 2; while (used.has(name)) name = it.name.replace(/(\.[^.]+)?$/, m => ` (${n})${m}`), n++; used.add(name);
      const data = new Uint8Array(await it.blob.arrayBuffer()), nm = enc.encode(name), crc = crc32(data);
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nm.length, true);
      parts.push(h.buffer, nm, data);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
      c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
      dir.push(c.buffer, nm); off += 30 + nm.length + data.length;
    }
    const dirLen = dir.reduce((a, b) => a + b.byteLength, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, items.length, true); e.setUint16(10, items.length, true); e.setUint32(12, dirLen, true); e.setUint32(16, off, true);
    return new Blob([...parts, ...dir, e.buffer], { type: 'application/zip' });
  };

  /* ---------- WAV ---------- */
  K.wav = buf => {   // AudioBuffer → Blob WAV 16 bit
    const ch = buf.numberOfChannels, n = buf.length, sr = buf.sampleRate, out = new DataView(new ArrayBuffer(44 + n * ch * 2));
    const w = (o, s) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); out.setUint32(4, 36 + n * ch * 2, true); w(8, 'WAVE'); w(12, 'fmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true);
    out.setUint16(22, ch, true); out.setUint32(24, sr, true); out.setUint32(28, sr * ch * 2, true); out.setUint16(32, ch * 2, true); out.setUint16(34, 16, true);
    w(36, 'data'); out.setUint32(40, n * ch * 2, true);
    const cs = []; for (let c = 0; c < ch; c++) cs.push(buf.getChannelData(c));
    let o = 44; for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { const v = Math.max(-1, Math.min(1, cs[c][i])); out.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7FFF, true); o += 2; }
    return new Blob([out.buffer], { type: 'audio/wav' });
  };

  /* ---------- Cảnh báo lưu trữ ---------- */
  // Dữ liệu chỉ nằm trong trình duyệt. Trả về lời nhắc cần hiện (hoặc null).
  K.canhBao = async files => {
    if (!ls.get('hh.kho.daBao', 0)) return { lan: 'dau', text: 'Mọi bài, bản thu và bản ghép chỉ được lưu trong trình duyệt trên máy này, không có bản sao ở đâu khác. Safari có thể tự xoá dữ liệu của trang nếu 7 ngày không mở; xoá dữ liệu duyệt web hoặc đổi trình duyệt cũng mất. Bản nào quan trọng, hãy tải xuống để giữ.' };
    let day = null;
    try { if (navigator.storage && navigator.storage.estimate) { const e = await navigator.storage.estimate(); if (e.quota && e.usage / e.quota > 0.8) day = Math.round(e.usage / e.quota * 100); } } catch (_) {}
    if (day) return { lan: 'day', text: `Bộ nhớ trình duyệt đã dùng ${day} %. Khi đầy, bản thu mới sẽ không lưu được. Hãy tải xuống rồi xoá bớt bản không cần.` };
    const tuan = 7 * 864e5, now = Date.now(), luu = ls.get('hh.kho.saoLuu', 0);
    const quanTrong = (files || []).filter(r => (r.loai === 'ghep' || r.sao) && !r.taiXuong && now - r.id > tuan);
    if (quanTrong.length && now - luu > tuan) return { lan: 'nhac', text: `Có ${quanTrong.length} bản ghép chưa tải xuống từ hơn 7 ngày trước. Dữ liệu trong trình duyệt có thể mất bất cứ lúc nào.` };
    return null;
  };
  K.daDocCanhBao = () => ls.set('hh.kho.daBao', Date.now());
  K.xinGiuLau = () => { try { if (navigator.storage && navigator.storage.persist) return navigator.storage.persist(); } catch (_) {} return Promise.resolve(false); };
  K.ls = ls;

  /* ---------- Bảng chọn bài (dùng ở Thu âm, Phát âm): trả về bài đã chọn, '' = không theo bài, null = đóng ---------- */
  K.chonBai = (o = {}) => new Promise(async xong => {
    const ds = (await K.songs()).sort((a, b) => (K.lanDung('bai:' + b.id) || b.created || 0) - (K.lanDung('bai:' + a.id) || a.created || 0));
    const nen = document.createElement('div');
    nen.style.cssText = 'position:fixed;inset:0;z-index:300;background:rgba(15,23,42,.45);display:flex;align-items:flex-end;justify-content:center';
    nen.innerHTML = `<div style="background:var(--card,#fff);color:var(--text,#111);width:100%;max-width:560px;max-height:80vh;display:flex;flex-direction:column;border-radius:14px 14px 0 0;padding:14px 14px 18px;box-sizing:border-box">
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:10px"><b style="flex:1;font-size:17px">${o.tieuDe || 'Chọn bài từ Kho'}</b><button data-x style="min-height:36px">Đóng</button></div>
      <input type="search" placeholder="Tìm tên bài…" style="font:inherit;font-size:15px;padding:8px 10px;border:1px solid var(--line,#ccd);border-radius:6px;margin-bottom:8px">
      <div data-ds style="overflow:auto;flex:1"></div></div>`;
    const e = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const row = (id, ten, sub, on) => `<button data-id="${id}" style="display:block;width:100%;text-align:left;padding:10px 12px;margin:0 0 6px;border:1px solid ${on ? 'var(--acc,#075784)' : 'var(--line,#dde)'};border-radius:8px;background:${on ? 'var(--acc-soft,#e6f0f7)' : 'var(--card,#fff)'};color:inherit;font:inherit;min-height:48px"><b style="font-size:15px">${e(ten)}</b><br><small style="color:var(--dim,#667)">${e(sub)}</small></button>`;
    const ve = q => {
      q = (q || '').trim().toLowerCase();
      const loc = ds.filter(s => !q || s.title.toLowerCase().includes(q));
      nen.querySelector('[data-ds]').innerHTML = (o.tuDo && !q ? row('', o.tuDo, 'không nạp bài nào', !o.dang) : '')
        + loc.map(s => row(s.id, s.title, [(s.lines || []).length + ' câu', s.nhacNen ? 'có nhạc nền' : 'chưa tách nhạc nền', s.caoDo && s.caoDo.length ? 'có đường ca sĩ' : 'chưa có đường ca sĩ'].join(' · '), o.dang === s.id)).join('')
        + (!ds.length ? '<p style="color:var(--dim,#667)">Kho chưa có bài nào. Vào Kho bài › + Thêm bài.</p>' : !loc.length ? '<p style="color:var(--dim,#667)">Không có bài nào khớp.</p>' : '');
    };
    ve('');
    const dong = v => { nen.remove(); xong(v); };
    nen.addEventListener('click', ev => {
      if (ev.target === nen || ev.target.closest('[data-x]')) return dong(null);
      const b = ev.target.closest('[data-id]'); if (!b) return;
      const id = b.dataset.id; if (id) K.dung('bai:' + id);
      dong(id ? ds.find(s => s.id === id) : '');
    });
    nen.querySelector('input').addEventListener('input', ev => ve(ev.target.value));
    document.body.appendChild(nen);
  });
  window.Kho = K;
})();
