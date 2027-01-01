// Lõi luyện nói tiếng Trung, tách từ trang Phát âm (phat-am.html) của app học hát:
//  - Đọc mẫu bằng giọng đọc có sẵn của máy (speechSynthesis, zh-CN)
//  - Nghe người học nói: nhận dạng giọng nói của trình duyệt (ra chữ Hán) + dò cao độ YIN từng khung (ra đường thanh điệu)
//  - Chấm: "máy nghe ra đúng từ không" (so phiên âm không dấu, nên chữ đồng âm 他/她 vẫn tính là nói đúng)
//          và "thanh điệu đúng không" (so đường cao độ từng âm tiết với 4 mẫu thanh, có tính biến điệu 3-3)
// Cần: ../lib/pinyin-pro.js (window.pinyinPro), ../lib/loi-mic.js (moMic, loiMic).
(function (G) {
  const SRC = G.SpeechRecognition || G.webkitSpeechRecognition;
  const Noi = G.Noi = { coNhanDang: !!SRC, coDoc: 'speechSynthesis' in G };

  /* ============ Đọc mẫu ============ */
  let voices = [], docCham = localStorage.getItem('hsk1.cham') === '1';
  const napGiong = () => { voices = speechSynthesis.getVoices(); };
  if (Noi.coDoc) { napGiong(); speechSynthesis.onvoiceschanged = napGiong; }
  const chonGiong = () => voices.find(v => /zh[-_]CN/i.test(v.lang) && v.localService) || voices.find(v => /zh[-_]CN/i.test(v.lang)) || voices.find(v => /^zh/i.test(v.lang) && !/HK|TW/i.test(v.lang)) || voices.find(v => /^zh/i.test(v.lang));
  Noi.thieuGiong = () => Noi.coDoc && voices.length > 0 && !chonGiong();
  Noi.cham = v => { if (v != null) { docCham = v; localStorage.setItem('hsk1.cham', v ? '1' : '0'); } return docCham; };
  Noi.doc = (text, el, toc) => new Promise(ok => {
    if (!Noi.coDoc || !text) return ok();
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'zh-CN'; const v = chonGiong(); if (v) u.voice = v;
    u.rate = toc || (docCham ? 0.55 : 0.85);
    if (el) el.classList.add('dangdoc');
    let xong = false;
    const het = () => { if (xong) return; xong = true; if (el) el.classList.remove('dangdoc'); ok(); };
    u.onend = u.onerror = het;
    setTimeout(het, 1500 + 900 * [...text].length / u.rate);   // phòng khi máy không báo đọc xong
    speechSynthesis.speak(u);
  });

  /* ============ Chuẩn hóa chữ, phiên âm ============ */
  const SO = '零一二三四五六七八九';
  // Máy nhận dạng hay trả số Ả Rập (3块, 8:20). Đổi về chữ Hán để so với câu mẫu.
  function soRaChu(n) {
    n = +n; if (n < 10) return SO[n];
    if (n < 20) return '十' + (n % 10 ? SO[n % 10] : '');
    if (n < 100) return SO[Math.floor(n / 10)] + '十' + (n % 10 ? SO[n % 10] : '');
    if (n < 1000) { const t = n % 100; return SO[Math.floor(n / 100)] + '百' + (t === 0 ? '' : t < 10 ? '零' + SO[t] : (t < 20 ? '一' : '') + soRaChu(t)); }
    if (n < 10000) { const t = n % 1000; return (Math.floor(n / 1000) === 2 ? '两' : SO[Math.floor(n / 1000)]) + '千' + (t === 0 ? '' : t < 100 ? '零' + soRaChu(t) : soRaChu(t)); }
    return String(n).split('').map(d => SO[d]).join('');
  }
  const chuanHoa = s => String(s || '')
    .replace(/(\d{1,2})[:：](\d{2})/g, (_, h, m) => (+h === 2 ? '两' : soRaChu(h)) + '点' + (+m ? (+m < 10 ? '零' : '') + soRaChu(+m) + '分' : ''))
    .replace(/(\d{4})年/g, (_, y) => y.split('').map(d => SO[d]).join('') + '年')
    .replace(/(^|\D)2(?=[个本口块件只杯点岁天年位])/g, '$1两')   // 2个 → 两个
    .replace(/\d+/g, soRaChu)
    .replace(/([哪这那点条玩])儿/g, '$1')            // 哪儿 = 哪, máy có thể nghe ra có hay không có 儿
    .replace(/[^一-鿿]/g, '');
  Noi.chuanHoa = chuanHoa;
  const khongDau = s => pinyinPro.pinyin(s, { toneType: 'none', type: 'array' }).map(x => x.replace(/v/g, 'ü'));

  function lev(a, b) {
    const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i]);
    for (let j = 1; j <= n; j++) d[0][j] = j;
    for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[m][n];
  }
  // Độ giống tốt nhất của mẫu t với một đoạn bất kỳ trong h (đọc lặp, có thêm tiếng thừa vẫn được)
  function doanGiong(h, t) {
    if (!t.length) return 0;
    let tot = 1 - lev(h, t) / Math.max(h.length, t.length, 1);
    for (let L = Math.max(1, t.length - 1); L <= t.length + 1; L++) for (let i = 0; i + L <= h.length; i++) tot = Math.max(tot, 1 - lev(h.slice(i, i + L), t) / Math.max(L, t.length));
    return tot;
  }

  /* ============ Thanh điệu ============ */
  const DAU = { 'ā':1,'ē':1,'ī':1,'ō':1,'ū':1,'ǖ':1,'á':2,'é':2,'í':2,'ó':2,'ú':2,'ǘ':2,'ǎ':3,'ě':3,'ǐ':3,'ǒ':3,'ǔ':3,'ǚ':3,'à':4,'è':4,'ì':4,'ò':4,'ù':4,'ǜ':4 };
  const thanhCua = am => { for (const c of am.normalize('NFC')) if (DAU[c]) return DAU[c]; return 0; };
  Noi.thanhCua = thanhCua;
  // Mẫu đường thanh (bán cung so với mức giọng nói trung bình), 5 điểm. Thanh 3 có 2 dạng: 214 và 21 (nửa thanh 3).
  const TPL = { 1: [[4, 4, 4, 4, 4]], 2: [[0, .5, 1.5, 3, 4]], 3: [[-2, -3.5, -4, -1.5, 2], [-2, -3, -4, -4.5, -4.5]], 4: [[4, 3, 1, -1.5, -4]] };
  Noi.TPL = TPL;
  const tb = a => a.reduce((x, y) => x + y, 0) / a.length;
  const trungVi = a => { const b = a.slice().sort((x, y) => x - y); return b[b.length >> 1]; };
  function khoangCach(c, t, w) {
    const mc = tb(c), mt = tb(t), cc = c.map(v => v - mc), tc = t.map(v => v - mt);
    const tt = tc.reduce((s, v) => s + v * v, 0);
    const sc = tt ? Math.min(1.6, Math.max(0.5, cc.reduce((s, v, i) => s + v * tc[i], 0) / tt)) : 1;
    return tb(cc.map((v, i) => (v - sc * tc[i]) ** 2)) + w * (mc - mt) ** 2;
  }
  function phanLoai(c, w) {
    const d = {};
    for (const k in TPL) d[k] = Math.min(...TPL[k].map(t => khoangCach(c, t, w)));
    return { d, tot: +Object.keys(d).sort((a, b) => d[a] - d[b])[0] };
  }
  // Dò cao độ YIN, 70–500 Hz (giọng nói)
  function yin(buf, sr) {
    const W = buf.length >> 1, tMin = Math.floor(sr / 500), tMax = Math.min(W, Math.floor(sr / 70));
    const d = new Float32Array(tMax + 1);
    for (let tau = 1; tau <= tMax; tau++) { let s = 0; for (let i = 0; i < W; i++) { const x = buf[i] - buf[i + tau]; s += x * x; } d[tau] = s; }
    let run = 0;
    for (let tau = 1; tau <= tMax; tau++) { run += d[tau]; d[tau] = run ? d[tau] * tau / run : 1; }
    let tau = -1;
    for (let t = tMin; t < tMax; t++) if (d[t] < 0.15) { while (t + 1 < tMax && d[t + 1] < d[t]) t++; tau = t; break; }
    if (tau < 0) return 0;
    const a = d[tau - 1], b = d[tau], c = d[tau + 1], den = a + c - 2 * b;
    return sr / (tau + (den ? (a - c) / (2 * den) : 0));
  }
  // Chấm thanh điệu: chia các khung có tiếng thành N âm tiết theo chỗ ngắt, so từng âm tiết với mẫu
  function chamThanh(frames, sy, chu) {
    const tones = sy.map(thanhCua), N = sy.length;
    const spoken = tones.slice();
    for (let i = 0; i < N - 1; i++) if (tones[i] === 3 && tones[i + 1] === 3) spoken[i] = 2;
    const v = frames.filter(x => x.f);
    if (v.length < 6) return { none: 'Không nghe rõ giọng. Nói to hơn, gần micro hơn.' };
    const st = f => 12 * Math.log2(f);
    for (let k = 0; k < v.length; k++) {
      const win = v.slice(Math.max(0, k - 3), k + 4).map(x => st(x.f)), m = trungVi(win);
      v[k].s = Math.abs(st(v[k].f) - m) > 6 ? m : st(v[k].f);
    }
    let runs = [];
    for (const x of v) { const r = runs[runs.length - 1]; if (r && x.t - r[r.length - 1].t < 70) r.push(x); else runs.push([x]); }
    runs = runs.filter(r => r[r.length - 1].t - r[0].t > 60);
    if (!runs.length) return { none: 'Không nghe rõ giọng.' };
    while (runs.length > N) {
      let g = 1, gm = 1e9;
      for (let k = 1; k < runs.length; k++) { const gap = runs[k][0].t - runs[k - 1][runs[k - 1].length - 1].t; if (gap < gm) { gm = gap; g = k; } }
      runs.splice(g - 1, 2, runs[g - 1].concat(runs[g]));
    }
    while (runs.length < N) {
      let L = 0; runs.forEach((r, k) => { if (r.length > runs[L].length) L = k; });
      if (runs[L].length < 8) break;
      const r = runs[L], tm = (r[0].t + r[r.length - 1].t) / 2;
      runs.splice(L, 1, r.filter(x => x.t < tm), r.filter(x => x.t >= tm));
    }
    const recMed = trungVi(v.map(x => x.s)), saved = parseFloat(localStorage.getItem('hsk1.f0st'));
    const base = isNaN(saved) ? recMed : (N >= 3 ? recMed * 0.6 + saved * 0.4 : saved);
    localStorage.setItem('hsk1.f0st', isNaN(saved) ? recMed : saved * 0.8 + recMed * 0.2);
    const syl = sy.map((am, k) => {
      const r = runs[k], exp = spoken[k], ch = chu[k] || '';
      if (!r) return { ch, am, exp, miss: true };
      const a = Math.floor(r.length * 0.12), seg = r.slice(a, r.length - a || undefined).map(x => x.s - base);
      const curve = [0, 1, 2, 3, 4].map(b => tb(seg.slice(Math.floor(b * seg.length / 5), Math.max(Math.floor(b * seg.length / 5) + 1, Math.floor((b + 1) * seg.length / 5)))));
      if (!exp) {
        // Thanh nhẹ: không có đường nét riêng, chỉ cần ngắn và không vút lên
        const dur = r[r.length - 1].t - r[0].t, others = runs.filter((x, j) => j !== k && spoken[j]).map(x => x[x.length - 1].t - x[0].t);
        const lim = others.length ? Math.max(180, 0.85 * trungVi(others)) : 350;
        const rise = curve[4] - curve[0];
        let sc = dur <= lim ? 100 : Math.round(100 * Math.exp(-(dur - lim) / 450));
        if (rise > 3) sc = Math.round(sc * Math.exp(-(rise - 3) / 3));
        return { ch, am, exp, seg, sc, nheOk: sc >= 70, dai: dur > lim };
      }
      const c = phanLoai(curve, isNaN(saved) && N < 3 ? 0 : 0.13);
      const sc = c.tot === exp ? 100 : Math.round(100 * Math.exp(-(c.d[exp] - c.d[c.tot]) / 1.5));
      return { ch, am, exp, seg, got: c.tot, sc };
    });
    return { syl, score: Math.round(tb(syl.map(s => s.miss ? 0 : s.sc))), bienDieu: spoken.some((t, k) => t !== tones[k]) };
  }

  /* ============ Thu và chấm ============ */
  let ac, an, stream, micSrc, rec, chunks, recog, heard, recogErr, frames, raf, thuRa = null, phien = null;
  Noi.dangNghe = () => !!phien;
  Noi.dung = () => phien && phien.dung();
  // muc: { zh: chữ cần nói, sy: [âm tiết có dấu], chu: [chữ ứng từng âm tiết] }
  // onTT(chữ trạng thái), onMuc(0..1 âm lượng). Trả về kết quả chấm.
  Noi.nghe = async function (muc, onTT = () => {}, onMuc = () => {}) {
    if (phien) { phien.dung(); return null; }
    if (Noi.coDoc) speechSynthesis.cancel();
    const p = phien = { muc };
    onTT('Đang mở micro…');
    try {
      if (stream && !stream.getAudioTracks().some(t => t.readyState === 'live')) stream = null;
      if (!stream) { try { stream = await moMic({ echoCancellation: false, noiseSuppression: false, autoGainControl: false }); } catch (e) { e.laMic = 1; throw e; } }
      if (!ac) { const AC = G.AudioContext || G.webkitAudioContext; try { ac = new AC({ latencyHint: 'interactive' }); } catch (_) { ac = new AC(); } an = ac.createAnalyser(); an.fftSize = 2048; }
      if (micSrc) micSrc.disconnect();
      micSrc = ac.createMediaStreamSource(stream); micSrc.connect(an);
      await ac.resume();
    } catch (e) { phien = null; return { loi: e && e.laMic ? loiMic(e) : 'Lỗi âm thanh sau khi mở micro: ' + ((e && (e.message || e.name)) || e) }; }

    frames = []; heard = null; recogErr = null; chunks = [];
    if (Noi.ghiAm) { URL.revokeObjectURL(Noi.ghiAm); Noi.ghiAm = null; }
    try { if (thuRa) thuRa.bo(); thuRa = HaiTai.mic(ac, micSrc, stream); rec = new MediaRecorder(thuRa.luong()); rec.ondataavailable = e => e.data.size && chunks.push(e.data); rec.start(); } catch { rec = null; }
    if (SRC) {
      try {
        recog = new SRC(); recog.lang = 'zh-CN'; recog.interimResults = false; recog.continuous = true; recog.maxAlternatives = 5;
        recog.onresult = e => {
          const rs = [...e.results].filter(r => r.isFinal !== false), n = Math.max(...rs.map(r => r.length), 1);
          heard = Array.from({ length: n }, (_, a) => rs.map(r => r[Math.min(a, r.length - 1)].transcript).join('').trim()).filter(Boolean);
          if (!heard.length) heard = null;
        };
        recog.onerror = e => { recogErr = e.error; };
        recog.start();
      } catch (e) { recog = null; recogErr = 'start'; }
    } else recog = null;
    const motAm = muc.sy.length === 1;
    onTT(motAm ? 'Nói 2, 3 lần liền (máy hay bỏ qua từ chỉ một âm)' : 'Nói đi…');
    const t0 = performance.now(), buf = new Float32Array(an.fftSize);
    const maxT = 2500 + 650 * muc.sy.length + (motAm ? 2000 : 0), lang = motAm ? 1200 : 900;
    let noise = 1, batDau = false, cuoi = 0;
    const xong = new Promise(ok => { p.dung = ok; });
    const vong = () => {
      if (phien !== p) return;
      an.getFloatTimeDomainData(buf);
      let r = 0; for (let k = 0; k < buf.length; k++) r += buf[k] * buf[k]; r = Math.sqrt(r / buf.length);
      const t = performance.now() - t0;
      if (t < 250) noise = Math.min(noise, r);
      const f = r > Math.max(0.006, noise * 3) ? yin(buf, ac.sampleRate) : 0;
      frames.push({ t, r, f });
      if (f) { if (!batDau && frames.filter(x => x.f).length > 4) batDau = true; cuoi = t; }
      onMuc(Math.min(1, r * 4));
      if (t > maxT || (batDau && t - cuoi > lang)) return p.dung();
      raf = requestAnimationFrame(vong);
    };
    raf = requestAnimationFrame(vong);
    await xong;
    cancelAnimationFrame(raf);
    onTT('Đang chấm…');
    const recDone = rec && rec.state !== 'inactive' ? new Promise(r => { rec.onstop = r; rec.stop(); }) : Promise.resolve();
    const recogDone = recog ? new Promise(r => { const t = setTimeout(r, 2500); recog.onend = () => { clearTimeout(t); r(); }; try { recog.stop(); } catch { r(); } }) : Promise.resolve();
    await Promise.all([recDone, recogDone]);
    // Tắt mic ngay: khi mic còn mở, iPhone phát tiếng ra loa trong (loa nghe gọi) thay vì loa ngoài
    if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
    if (thuRa) { thuRa.bo(); thuRa = null; }
    if (micSrc) { micSrc.disconnect(); micSrc = null; }
    if (chunks.length) Noi.ghiAm = URL.createObjectURL(new Blob(chunks, { type: (rec && rec.mimeType) || 'audio/mp4' }));
    phien = null;
    return cham(muc);
  };

  // So chữ máy nghe được với mẫu: theo phiên âm không dấu (đồng âm vẫn đúng), và theo đúng mặt chữ
  function chamChu(muc) {
    if (!heard) return null;
    const mau = chuanHoa(muc.zh), mauAm = khongDau(mau);
    let tot = { diem: -1 };
    for (const h of heard) {
      const hc = chuanHoa(h); if (!hc) continue;
      const ha = khongDau(hc);
      const g = muc.sy.length === 1 || ha.length > mauAm.length + 1 ? doanGiong(ha, mauAm) : 1 - lev(ha, mauAm) / Math.max(ha.length, mauAm.length, 1);
      const diem = Math.round(100 * Math.max(0, g));
      if (diem > tot.diem) tot = { diem, nghe: h, dungMat: hc.includes(mau) };
    }
    return tot.diem < 0 ? null : tot;
  }
  function cham(muc) {
    const chu = chamChu(muc), thanh = chamThanh(frames, muc.sy, muc.chu || [...chuanHoa(muc.zh)]);
    const tt = thanh && thanh.score != null ? thanh.score : null;
    // Từ ngắn: thanh điệu và đúng âm quan trọng ngang nhau. Câu dài: máy tách âm tiết khó hơn nên thanh điệu chỉ tính 30%.
    const wT = muc.sy.length <= 3 ? 0.5 : 0.3;
    let tong = null;
    if (chu && tt != null) tong = Math.round(chu.diem * (1 - wT) + tt * wT);
    else if (chu) tong = chu.diem;
    else if (tt != null) tong = tt;
    return { chu, thanh, tong, loiNhanDang: recogErr, coNhanDang: !!SRC };
  }

  /* ============ Vẽ đường thanh ============ */
  Noi.veThanh = function (cv, syl) {
    const dpr = G.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight || 110;
    cv.width = W * dpr; cv.height = H * dpr;
    const g = cv.getContext('2d'); g.scale(dpr, dpr);
    const n = syl.length, cw = W / n, y = s => H / 2 - s * (H / 2 - 8) / 7;
    g.strokeStyle = '#D5DEE7'; g.lineWidth = 1;
    for (let k = 1; k < n; k++) { g.beginPath(); g.moveTo(k * cw, 4); g.lineTo(k * cw, H - 4); g.stroke(); }
    syl.forEach((s, k) => {
      const x0 = k * cw + 6, w = cw - 12;
      if (s.exp) {
        const t = TPL[s.exp][0]; g.setLineDash([4, 4]); g.strokeStyle = '#9AAAB6'; g.lineWidth = 2; g.beginPath();
        t.forEach((v, j) => { const x = x0 + w * j / 4; j ? g.lineTo(x, y(v)) : g.moveTo(x, y(v)); }); g.stroke(); g.setLineDash([]);
      }
      if (s.seg && s.seg.length > 1) {
        g.strokeStyle = !s.exp ? '#9AAAB6' : s.sc >= 80 ? '#075784' : s.sc >= 50 ? '#C98A1B' : '#B42318'; g.lineWidth = 3; g.beginPath();
        s.seg.forEach((v, j) => { const x = x0 + w * j / (s.seg.length - 1), yy = y(Math.max(-7, Math.min(7, v))); j ? g.lineTo(x, yy) : g.moveTo(x, yy); }); g.stroke();
      }
    });
  };
})(window);
