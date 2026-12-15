// Khung chung cho mọi trang: menu 4 mục (Bài hát · Luyện tập · Thu âm · Kiến thức) và hàng mục con.
// Đặt <nav id="khung"></nav><script src="lib/khung.js"></script> ngay chỗ menu, menu dựng ngay lúc tải (không chớp).
// Mỗi chức năng chỉ có MỘT chỗ trong cây dưới đây. Thêm trang con thì chỉ sửa MUC và viTri().
(function () {
  const kt = (muc, cheDo) => './ky-thuat.html?' + (cheDo ? 'che-do=' + cheDo + '&' : '') + 'muc=' + encodeURIComponent(muc);
  const MUC = [
    { id: 'bai-hat', ten: 'Bài hát', con: [
      ['ds', 'Danh sách bài', './luyen-bai.html'],
      ['them', 'Thêm bài', './tach-bai.html']] },
    { id: 'luyen-tap', ten: 'Luyện tập', con: [
      ['cam-am', 'Cảm âm', './cam-am.html?che-do=kb'],
      ['Khởi động', 'Khởi động', kt('Khởi động', 'tap')],
      ['Vùng giọng', 'Vùng giọng', kt('Vùng giọng', 'tap')],
      ['Giữ nốt', 'Giữ nốt', kt('Giữ nốt', 'tap')],
      ['Luyến láy', 'Luyến láy', kt('Luyến láy', 'tap')],
      ['phat-am', 'Phát âm', './phat-am.html'],
      ['Lịch tập', 'Lịch tập', kt('Lịch tập', 'tap')]] },
    { id: 'thu-am', ten: 'Thu âm', con: [
      ['thu', 'Thu & nghe lại', './'],
      ['phan-tich', 'Phân tích đoạn ngân', './cam-am.html?che-do=loop'],
      ['kiem-tra', 'Kiểm tra máy đo', './kiem-tra.html'],
      ['lich-su', 'Lịch sử & tiến bộ', './lich-su.html']] },
    { id: 'kien-thuc', ten: 'Kiến thức', con: [
      ['Hơi thở', 'Hơi thở', kt('Hơi thở')],
      ['Khẩu hình', 'Khẩu hình', kt('Khẩu hình')],
      ['Vùng giọng', 'Vùng giọng', kt('Vùng giọng')],
      ['Khởi động', 'Khởi động', kt('Khởi động')],
      ['Giữ nốt', 'Giữ nốt', kt('Giữ nốt')],
      ['Luyến láy', 'Luyến láy', kt('Luyến láy')],
      ['cam-am', 'Cảm âm & chỉ số', './ky-thuat.html?trang=cam-am']] }
  ];
  // Mục Luyện tập của ky-thuat gom bài tập của nhiều phần lý thuyết (Khởi động có cả bài hơi thở, khẩu hình).
  const TAP_CUA = { 'Hơi thở': 'Khởi động', 'Khẩu hình': 'Khởi động' };

  function viTri() {
    const q = new URLSearchParams(location.search), f = location.pathname.split('/').pop() || 'index.html';
    if (f === 'luyen-bai.html') return ['bai-hat', 'ds'];
    if (f === 'tach-bai.html') return ['bai-hat', 'them'];
    if (f === 'phat-am.html') return ['luyen-tap', 'phat-am'];
    if (f === 'kiem-tra.html') return ['thu-am', 'kiem-tra'];
    if (f === 'lich-su.html') return ['thu-am', 'lich-su'];
    if (f === 'cam-am.html') return q.get('che-do') === 'loop' ? ['thu-am', 'phan-tich'] : ['luyen-tap', 'cam-am'];
    if (f === 'ky-thuat.html') {
      if (q.get('trang') === 'cam-am' || q.get('muc') === 'Cảm âm') return ['kien-thuc', 'cam-am'];
      const muc = window.KT_MUC || q.get('muc') || 'Hơi thở';
      if (q.get('che-do') === 'tap' || q.get('bai')) return ['luyen-tap', TAP_CUA[muc] || muc];
      return ['kien-thuc', muc];
    }
    if (q.get('bai')) return ['bai-hat', 'hat'];   // Thu âm mở kèm một bài = đang hát theo bài đó
    return ['thu-am', 'thu'];
  }

  const css = `
#khung { display: flex; flex-direction: column; gap: 6px; flex: 0 0 auto; }
#khung .k4 { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 2px; background: #EDF1F5; padding: 3px; border-radius: 6px; }
#khung .k4 a { min-height: 38px; display: grid; place-items: center; border-radius: 4px; color: #556D7E; text-decoration: none; font: 600 14px/1.2 'Segoe UI', -apple-system, system-ui, 'Noto Sans', sans-serif; text-align: center; padding: 0 2px; }
#khung .k4 a[aria-current] { background: #FFFFFF; color: #075784; box-shadow: 0 1px 2px rgba(22,60,86,.15); }
#khung .kc { display: flex; gap: 6px; overflow-x: auto; scrollbar-width: none; }
#khung .kc::-webkit-scrollbar { display: none; }
#khung .kc a { flex: 0 0 auto; min-height: 30px; padding: 0 12px; display: grid; place-items: center; border: 1px solid #D5DEE7; border-radius: 15px; color: #556D7E; background: #FFFFFF; text-decoration: none; font: 600 13px/1.2 'Segoe UI', -apple-system, system-ui, 'Noto Sans', sans-serif; white-space: nowrap; }
#khung .kc a[aria-current] { border-color: #075784; color: #075784; background: #E6F0F6; }
@media (max-width: 380px) { #khung .k4 a { font-size: 13px; } }
#kMon { font: 600 15px/1.2 'Segoe UI', -apple-system, system-ui, 'Noto Sans', sans-serif; min-height: 40px; padding: 0 10px; white-space: nowrap; flex: 0 0 auto;
  border: 1px solid #D5DEE7; border-radius: 6px; background: #FFFFFF; color: #163C56; cursor: pointer; margin-left: auto; }
#kMon.on { background: #E6F0F6; border-color: #075784; color: #075784; }
#kToast { position: fixed; left: 50%; top: 60px; transform: translateX(-50%); background: #163C56; color: #fff; padding: 8px 14px; border-radius: 6px;
  font: 14px/1.35 'Segoe UI', -apple-system, system-ui, sans-serif; z-index: 99; max-width: 90vw; opacity: 0; transition: opacity .2s; pointer-events: none; }
#kToast.show { opacity: 1; }
@media (max-width: 420px) { #kMon .mt { display: none; } }`;

  // ---------------- 🎧 Nghe giọng (monitor) dùng chung mọi trang ----------------
  // Trạng thái nhớ ở localStorage 'hh.ngheGiong' ('1' bật, '0' tắt) để sang trang khác vẫn giữ.
  // Trang có sẵn đường mic riêng (Thu âm, Luyện cảm âm) đăng ký bộ điều khiển bằng Khung.giaoMon({ bat, tat, dang });
  // trang khác dùng bộ mặc định dưới đây (mic riêng, đi thẳng ra loa/tai nghe).
  const KEY = 'hh.ngheGiong';
  const doc = k => { try { return localStorage.getItem(k); } catch (_) { return null; } };
  const luu = on => { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (_) {} };
  let ad = null, toastT = 0;
  function toast(t, ms) {
    let d = document.getElementById('kToast'); if (!d) { d = document.createElement('div'); d.id = 'kToast'; document.body.appendChild(d); }
    d.textContent = t; d.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => d.classList.remove('show'), ms || 3500);
  }
  const chung = {
    ctx: null, stream: null, nodes: [], on: false,
    async bat() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!this.ctx) this.ctx = new AC({ latencyHint: 'interactive' });
      const o = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
      this.stream = window.moMic ? await moMic(o) : await navigator.mediaDevices.getUserMedia({ audio: o });
      const c = this.ctx; if (c.state !== 'running') await c.resume().catch(() => {});
      const src = c.createMediaStreamSource(this.stream), g = c.createGain(), sh = c.createWaveShaper(), K = 2048, cv = new Float32Array(K);
      for (let i = 0; i < K; i++) { const x = i / (K - 1) * 2 - 1; cv[i] = 0.5 * Math.tanh(2 * x); }   // trần an toàn cho tai
      sh.curve = cv; g.gain.value = +(doc('hh.monVol') || 1) || 1;
      src.connect(g); g.connect(sh); sh.connect(c.destination); this.nodes = [src, g, sh]; this.on = true;
    },
    tat() {
      this.nodes.forEach(n => { try { n.disconnect(); } catch (_) {} }); this.nodes = [];
      if (this.stream) this.stream.getTracks().forEach(t => t.stop()); this.stream = null; this.on = false;
    },
    dang() { return this.on; }
  };
  const dk = () => ad || chung;
  function veMon() {
    const b = document.getElementById('kMon'); if (!b) return;
    const on = dk().dang(), cho = !on && doc(KEY) === '1';
    b.className = on ? 'on' : ''; b.setAttribute('aria-pressed', on);
    b.innerHTML = '🎧 <span class="mt">Nghe giọng: </span>' + (on ? 'bật' : cho ? 'chạm để bật' : 'tắt');
  }
  async function bamMon() {
    const a = dk();
    if (a.dang()) { a.tat(); luu(false); veMon(); return; }
    toast('Chỉ bật khi đang đeo tai nghe. Nghe bằng loa ngoài sẽ bị hú.');   // trang có thể thay bằng cảnh báo cụ thể hơn
    try { await a.bat(); } catch (e) { luu(false); veMon(); toast(window.loiMic ? loiMic(e) : 'Không mở được micro.', 9000); return; }
    luu(true); veMon();
  }
  function ganNut() {
    if (document.getElementById('kMon')) return;
    const nav = document.getElementById('khung'); if (!nav) return;
    let hd = nav.previousElementSibling; if (!hd || hd.tagName !== 'HEADER') hd = document.querySelector('header'); if (!hd) return;
    const b = document.createElement('button'); b.id = 'kMon'; b.type = 'button'; b.title = 'Nghe giọng mình qua tai nghe (monitor), dùng được ở mọi trang';
    b.onclick = bamMon;
    const icons = hd.querySelectorAll('.icon'), last = icons[icons.length - 1];
    if (last) last.parentNode.insertBefore(b, last); else hd.appendChild(b);
    veMon();
  }
  // Đã bật ở trang trước: trình duyệt chỉ cho phát tiếng sau một lần chạm, nên bật lại ở lần chạm đầu tiên.
  if (doc(KEY) === '1') {
    const lan = e => {
      if (e.target && e.target.closest && e.target.closest('#kMon')) return;   // bấm chính nút thì để nút xử lý
      removeEventListener('pointerdown', lan, true);
      const a = dk(); if (!a.dang() && doc(KEY) === '1') a.bat().then(veMon, err => { luu(false); veMon(); toast(window.loiMic ? loiMic(err) : 'Không mở được micro.', 9000); });
    };
    addEventListener('pointerdown', lan, true);
  }
  function giaoMon(a) { if (chung.on) chung.tat(); ad = a; veMon(); }

  function dung() {
    const nav = document.getElementById('khung'); if (!nav) return;
    if (!document.getElementById('khung-css')) { const s = document.createElement('style'); s.id = 'khung-css'; s.textContent = css; document.head.appendChild(s); }
    const [m, c] = viTri(), muc = MUC.find(x => x.id === m);
    nav.setAttribute('aria-label', 'Menu chính');
    const con = muc.con.slice();
    if (m === 'bai-hat' && c === 'hat') con.push(['hat', 'Hát theo', location.pathname + location.search]);
    nav.innerHTML = '<div class="k4">' + MUC.map(x => `<a href="${x.con[0][2]}"${x.id === m ? ' aria-current="page"' : ''}>${x.ten}</a>`).join('') + '</div>'
      + '<div class="kc">' + con.map(([id, ten, href]) => `<a href="${href}"${id === c ? ' aria-current="page"' : ''}>${ten}</a>`).join('') + '</div>';
    const on = nav.querySelector('.kc a[aria-current]'); if (on && on.scrollIntoView) on.scrollIntoView({ inline: 'nearest', block: 'nearest' });
    ganNut();
  }
  window.Khung = { dung, viTri, MUC, giaoMon, veMon, bamMon, muonMon: () => doc(KEY), toast };
  dung();
})();
