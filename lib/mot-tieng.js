// Cả app mỗi lúc chỉ phát MỘT bản: bản mới bắt đầu thì bản đang phát tự dừng, kể cả ở thẻ (tab) khác của app.
// Đặt <script src="lib/mot-tieng.js"></script> trước lib/khung.js. Thẻ <audio>/<video>, new Audio() và giọng đọc của máy
// được lo sẵn. Chỗ nào phát bằng Web Audio thì tự báo:
//   MotTieng.phat(khoa, dung)  gọi ngay trước khi phát; dung() là hàm dừng của chỗ đó
//   MotTieng.xong(khoa)        khi đã phát xong
// Nhiều lớp cố ý phát cùng lúc (nhạc nền + giọng ca sĩ) thì đặt cùng el.nhom = 'tên', được tính là một bản.
(function () {
  const dang = new Map();   // khoá -> hàm dừng
  const kenh = window.BroadcastChannel ? new BroadcastChannel('hh.mot-tieng') : null;
  const M = window.MotTieng = {
    giuTab: () => false,   // trang đang thu âm trả về true: thẻ khác phát thì không cắt nhạc của bản đang thu
    phat(khoa, dung) { dungHet(khoa); dang.set(khoa, dung); if (kenh) kenh.postMessage(1); },
    xong(khoa) { dang.delete(khoa); }
  };
  function dungHet(tru) {
    for (const [k, dung] of [...dang]) if (k !== tru) { dang.delete(k); try { dung(); } catch (e) { console.warn(e); } }
  }
  if (kenh) kenh.onmessage = () => { if (!M.giuTab()) dungHet(); };

  // ---- <audio>, <video>, new Audio() ----
  const nhom = new Map();   // khoá -> các phần tử đang phát của khoá đó
  function vao(el) {
    if (el.khongTinh) return;   // đoạn im lặng để nối tai nghe trên iPhone (lib/loi-mic.js)
    if (el.srcObject || (el.muted && !el.nhom)) return;   // đường dẫn tiếng ra loa đã chọn, hoặc hình không tiếng
    const k = el.nhom || el;
    if (!nhom.has(k)) nhom.set(k, new Set());
    nhom.get(k).add(el);
    if (!el._motTieng) {
      el._motTieng = true;
      const ra = () => { const k = el.nhom || el, s = nhom.get(k); if (!s || !el.paused && !el.ended) return; s.delete(el); if (!s.size) { nhom.delete(k); M.xong(k); } };
      el.addEventListener('pause', ra); el.addEventListener('ended', ra);
    }
    M.phat(k, () => { const s = nhom.get(k); nhom.delete(k); if (s) s.forEach(x => { x._nhuong = true; x.pause(); }); });
  }
  const goc = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    this._nhuong = false; vao(this);
    const p = goc.apply(this, arguments);
    // Bị nhường chỗ khi còn đang tải thì không phải lỗi: đừng để trang báo "Không phát được".
    return p && p.catch(e => { if (this._nhuong && e.name === 'AbortError') return new Promise(() => {}); M.xong(this.nhom || this); throw e; });
  };
  // Bấm nút phát có sẵn trên khung video/audio thì không đi qua hàm play() ở trên.
  document.addEventListener('play', e => { if (e.target instanceof HTMLMediaElement && !e.target.paused) vao(e.target); }, true);

  // ---- Giọng đọc của máy ----
  if (window.speechSynthesis && window.SpeechSynthesis) {
    const noi = SpeechSynthesis.prototype.speak;
    SpeechSynthesis.prototype.speak = function (u) {
      const k = 'giong-doc'; M.phat(k, () => this.cancel());
      const het = () => { if (!this.speaking && !this.pending) M.xong(k); };
      u.addEventListener('end', het); u.addEventListener('error', het);
      return noi.call(this, u);
    };
  }
})();
