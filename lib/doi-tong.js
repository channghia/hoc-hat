// Đổi tông (hạ/nâng theo nửa cung) mà giữ nguyên tốc độ, dùng ở Thu âm (index.html) và Ghép bài (ghep.html).
// Làm sẵn cả file một lần rồi mới phát, không đổi trực tiếp lúc phát: đổi trực tiếp thì nhạc bị trễ, giọng thu lệch nhịp.
// File đã đổi dài đúng bằng file gốc và khớp từng thời điểm, nên mốc câu, đường cao độ dùng lại nguyên vẹn.
//   await DoiTong.lay(song, 'nhac' | 'giong', nua, tien)  → Blob WAV (nua = 0 thì trả file gốc). tien(0..1) báo tiến độ.
//     Đổi từ NGUONG_PIANO nửa cung trở lên (hạ hay nâng) thì 'giong' là tiếng piano đàn lại giai điệu ca sĩ, vì giọng người
//     đổi xa quá nghe méo (user chọn 1/1/2027: quá 2 nấc). Vẫn là file dài bằng file gốc nên mọi chỗ phát dùng y như giọng.
//   DoiTong.cua(idBai) / DoiTong.dat(idBai, nua)          → tông đang chọn của bài (nhớ theo bài)
// Thư viện: lib/signalsmith-stretch.mjs (MIT, xem LICENSE-signalsmith-stretch).
(function () {
  const SR = 44100, DEM = 0.5, TOI_DA = 7, GIU = 6, NGUONG_PIANO = 3;
  const goc = new URL('./', document.currentScript.src).href;
  const nguon = (s, phan) => phan === 'giong' ? s.vocal : (s.nhacNen || s.audio);

  async function lam(blob, nua, tien) {
    const SS = (await import(goc + 'signalsmith-stretch.mjs')).default;
    const buf = await new OfflineAudioContext(2, 1, SR).decodeAudioData(await blob.arrayBuffer());
    const ch = Math.min(2, buf.numberOfChannels), dem = Math.round(DEM * SR);
    // Chừa 0,5 giây trống ở đầu cho thư viện lấy đà, xong cắt đi
    const off = new OfflineAudioContext(ch, buf.length + dem, SR);
    const nut = await SS(off, { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [ch] });
    const vao = []; for (let c = 0; c < ch; c++) { const x = new Float32Array(buf.length + dem * 2); x.set(buf.getChannelData(c), dem); vao.push(x); }
    await nut.addBuffers(vao);
    // Không bật bù formant của thư viện: thử với giọng hát thật (hạ 5) thì âm sắc hầu như không khá hơn mà cao độ kém chính xác hơn
    await nut.schedule({ output: 0, input: 0, active: true, rate: 1, semitones: nua });
    nut.connect(off.destination);
    const hen = tien && setInterval(() => tien(Math.min(1, off.currentTime * SR / off.length)), 150);
    let ra; try { ra = await off.startRendering(); } finally { clearInterval(hen); }
    const kq = new AudioBuffer({ numberOfChannels: ch, length: buf.length, sampleRate: SR });
    for (let c = 0; c < ch; c++) kq.copyToChannel(ra.getChannelData(c).subarray(dem, dem + buf.length), c);
    return Kho.wav(kq);
  }

  // Giai điệu ca sĩ bằng piano ở tông mới. Không đủ nốt để đàn thì trả null (khi đó dùng giọng đã đổi).
  async function lamPiano(song, nua, tien) {
    if (!window.PianoCaSi) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = goc + 'piano-ca-si.js'; s.onload = ok; s.onerror = () => no(new Error('không tải được phần tiếng piano')); document.head.appendChild(s); });
    const g16 = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(await song.vocal.arrayBuffer()), dai = g16.duration, x = g16.getChannelData(0);
    let cd = song.caoDo;
    if (!cd || !cd.length) { const m = await (await import(goc + 'cao-do.js')).doCaoDo(x, p => tien && tien(p * 0.6)); cd = []; for (let i = 0; i < m.length; i += 2) if (!isNaN(m[i])) cd.push([i * 0.01, m[i]]); }
    const bao = new Float32Array(Math.floor(x.length / 160)); for (let i = 0; i < bao.length; i++) { let s = 0; for (let k = i * 160; k < i * 160 + 160; k++) s += x[k] * x[k]; bao[i] = Math.sqrt(s / 160); }
    const { not, lech } = PianoCaSi.not(cd, { bao, moc: song.times }); if (not.length < 5) return null;
    const sr = 22050, y = await PianoCaSi.ve(not, { nua, lech, dai, sr, tien: p => tien && tien(0.6 + 0.4 * p) });
    // To ngang giọng ca sĩ (đo ở chỗ có hát), không vỡ tiếng
    const to = (z, r) => { let s = 0, n = 0; for (const d of not) for (let i = Math.floor(d.a * r); i < Math.min(z.length, d.b * r); i += 3) { s += z[i] * z[i]; n++; } return Math.sqrt(s / Math.max(1, n)); };
    let dinh = 0; for (const v of y) dinh = Math.max(dinh, Math.abs(v));
    const k = Math.min(0.9 / (dinh || 1), to(x, 16000) / (to(y, sr) || 1)); for (let i = 0; i < y.length; i++) y[i] *= k;
    const kq = new AudioBuffer({ numberOfChannels: 1, length: y.length, sampleRate: sr }); kq.copyToChannel(y, 0);
    return Kho.wav(kq);
  }

  // Giữ vài file đã đổi gần nhất trong máy để lần sau mở bài khỏi làm lại
  let dbp = null;
  const db = () => dbp || (dbp = new Promise((ok, no) => {
    const r = indexedDB.open('hh-doi-tong', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('f', { keyPath: 'k' });
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  }));
  const gd = async (mode, fn) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('f', mode), q = fn(t.objectStore('f')); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error); }); };
  async function cat(k, blob) {
    try {
      const data = await blob.arrayBuffer();
      const cu = await gd('readonly', s => s.getAllKeys());
      const luc = Kho.ls.get('hh.tong.luc', {}); luc[k] = Date.now();
      const bo = cu.filter(x => x !== k).sort((a, b) => (luc[b] || 0) - (luc[a] || 0)).slice(GIU - 1);
      await gd('readwrite', s => { bo.forEach(x => { s.delete(x); delete luc[x]; }); return s.put({ k, data }); });
      Kho.ls.set('hh.tong.luc', luc);
    } catch (_) {}   // hết chỗ thì thôi, lần sau làm lại
  }

  const dang = new Map();   // khoá -> đang làm, để hai chỗ cùng hỏi không làm hai lần
  const D = window.DoiTong = {
    TOI_DA,
    laPiano: nua => Math.abs(nua) >= NGUONG_PIANO,
    cua: id => Kho.tong(id),
    dat: (id, nua) => Kho.ls.set('hh.k.tong.' + id, Math.max(-TOI_DA, Math.min(TOI_DA, Math.round(nua)))),
    ten: Kho.tenTong,
    async lay(song, phan, nua, tien) {
      const b = nguon(song, phan); if (!b || !nua) return b || null;
      const pn = phan === 'giong' && D.laPiano(nua), cd = song.caoDo || [];
      const k = [song.id, pn ? 'piano1' : phan, nua, b.size, ...(pn ? [cd.length, (song.times || []).join()] : [])].join('|');
      if (dang.has(k)) return dang.get(k);
      const p = (async () => {
        try { const c = await gd('readonly', s => s.get(k)); if (c) return new Blob([c.data], { type: 'audio/wav' }); } catch (_) {}
        const r = (pn && await lamPiano(song, nua, tien)) || await lam(b, nua, tien); await cat(k, r); return r;
      })();
      dang.set(k, p); p.finally(() => dang.delete(k)).catch(() => {}); return p;
    },
    lam
  };
})();
