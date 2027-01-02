// Đổi tông (hạ/nâng theo nửa cung) mà giữ nguyên tốc độ, dùng ở Thu âm (index.html) và Ghép bài (ghep.html).
// Làm sẵn cả file một lần rồi mới phát, không đổi trực tiếp lúc phát: đổi trực tiếp thì nhạc bị trễ, giọng thu lệch nhịp.
// File đã đổi dài đúng bằng file gốc và khớp từng thời điểm, nên mốc câu, đường cao độ dùng lại nguyên vẹn.
//   await DoiTong.lay(song, 'nhac' | 'giong', nua, tien)  → Blob WAV (nua = 0 thì trả file gốc). tien(0..1) báo tiến độ.
//   DoiTong.cua(idBai) / DoiTong.dat(idBai, nua)          → tông đang chọn của bài (nhớ theo bài)
// Thư viện: lib/signalsmith-stretch.mjs (MIT, xem LICENSE-signalsmith-stretch).
(function () {
  const SR = 44100, DEM = 0.5, TOI_DA = Kho.TONG_TOI_DA, GIU = 6;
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
    cua: id => Kho.tong(id),
    dat: (id, nua) => Kho.ls.set('hh.k.tong.' + id, Math.max(-TOI_DA, Math.min(TOI_DA, Math.round(nua)))),
    ten: Kho.tenTong,
    async lay(song, phan, nua, tien) {
      const b = nguon(song, phan); if (!b || !nua) return b || null;
      const k = [song.id, phan, nua, b.size].join('|');
      if (dang.has(k)) return dang.get(k);
      const p = (async () => {
        try { const c = await gd('readonly', s => s.get(k)); if (c) return new Blob([c.data], { type: 'audio/wav' }); } catch (_) {}
        const r = await lam(b, nua, tien); await cat(k, r); return r;
      })();
      dang.set(k, p); p.finally(() => dang.delete(k)).catch(() => {}); return p;
    },
    lam
  };
})();
