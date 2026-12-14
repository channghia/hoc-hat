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
      ['phan-tich', 'Phân tích đoạn ngân', './cam-am.html?che-do=loop']] },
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
@media (max-width: 380px) { #khung .k4 a { font-size: 13px; } }`;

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
  }
  window.Khung = { dung, viTri, MUC };
  dung();
})();
