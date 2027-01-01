// Đưa tiếng ra đều hai tai khi chỉ một kênh có tiếng.
// Lỗi của Safari/iPhone (WebKit bug 281978, 259193, chưa sửa): tắt lọc tiếng vọng thì mic một kênh được đưa ra thành
// hai kênh mà chỉ kênh trái có tiếng, nên bản thu chỉ nghe một bên tai. App luôn tắt lọc tiếng vọng để giữ đúng giọng thật.
(function (G) {
  const LECH = 1e-4;   // năng lượng kênh nhỏ dưới 1/10000 kênh lớn (-40 dB) thì coi là kênh trống
  const WEBKIT = /AppleWebKit/.test(navigator.userAgent) && !/Chrome\/|Chromium|Edg\/|Android/.test(navigator.userAgent);
  // 't' chỉ trái có tiếng, 'p' chỉ phải, 'hai' cả hai, '' chưa có tiếng nào
  const xet = (l, r) => l + r < 1e-12 ? '' : r < l * LECH ? 't' : l < r * LECH ? 'p' : 'hai';
  // Nút nối giữa `vao` và chỗ nghe/thu: tự đo hai kênh, kênh nào trống thì lấy tiếng kênh kia đắp sang.
  // soLan: đo đủ ngần ấy lần có tiếng thì chốt (mic); bỏ trống thì đo suốt (phát file).
  function nut(ctx, vao, dau, soLan) {
    const tach = ctx.createChannelSplitter(2), gop = ctx.createChannelMerger(2), an = [0, 1].map(() => ctx.createAnalyser());
    const g = [0, 1].map(v => [0, 1].map(r => { const x = ctx.createGain(); tach.connect(x, v); x.connect(gop, 0, r); return x; }));
    an.forEach((a, k) => { a.fftSize = 2048; tach.connect(a, k); });
    const b = new Float32Array(2048), o = { ra: gop, kieu: '' }; let e = [0, 0], dem = 0, hen = 0;
    const dat = k => { o.kieu = k; const m = k === 't' ? [[1, 1], [0, 0]] : k === 'p' ? [[0, 0], [1, 1]] : [[1, 0], [0, 1]]; g.forEach((d, v) => d.forEach((x, r) => { x.gain.value = m[v][r]; })); };
    const do1 = () => {
      const n = an.map(a => { a.getFloatTimeDomainData(b); let s = 0; for (const x of b) s += x * x; return s; });
      if (n[0] + n[1] < 1e-12) return;
      e = e.map((x, k) => x + n[k]); const k = xet(e[0], e[1]); if (k && k !== o.kieu) dat(k);
      if (soLan && ++dem >= soLan) clearInterval(hen);
    };
    o.do = () => { clearInterval(hen); hen = setInterval(do1, 100); };
    o.nghi = () => clearInterval(hen);
    o.moi = () => { e = [0, 0]; dem = 0; dat(dau); o.do(); };
    o.bo = () => { clearInterval(hen); try { vao.disconnect(tach); } catch (_) {} gop.disconnect(); };
    vao.connect(tach); o.moi(); return o;
  }
  const H = G.HaiTai = {
    WEBKIT, nut,
    // Luồng để đưa vào MediaRecorder. Trình duyệt khác Safari/iPhone không bị lỗi này nên vẫn thu thẳng từ mic.
    mic(ctx, src, stream) {
      if (!WEBKIT || !ctx.createMediaStreamDestination) return { luong: () => stream, bo() {}, kieu: '' };
      const n = nut(ctx, src, 't', 20), d = ctx.createMediaStreamDestination(); n.ra.connect(d);
      // Mic bị ngắt hẳn (rút tai nghe) thì bản thu cũng dừng và lưu phần đã thu, như khi thu thẳng từ mic
      stream.getAudioTracks()[0].addEventListener('ended', () => d.stream.getTracks().forEach(t => t.stop()));
      return { luong: () => ctx.state === 'running' ? d.stream : stream, bo: n.bo, get kieu() { return n.kieu; } };
    },
    // Bản thu đã giải mã (AudioBuffer): sửa tại chỗ
    deu(buf) {
      if (buf.numberOfChannels !== 2) return buf;
      const c = [buf.getChannelData(0), buf.getChannelData(1)], e = c.map(x => { let s = 0; for (const v of x) s += v * v; return s; }), k = xet(e[0], e[1]);
      if (k === 't') c[1].set(c[0]); else if (k === 'p') c[0].set(c[1]);
      return buf;
    }
  };
})(window);
