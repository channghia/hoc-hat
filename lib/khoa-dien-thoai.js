/* Khóa tạm trang Bài hát (luyen-bai.html, tach-bai.html) trên điện thoại.
   Lý do: tách giọng (Demucs ~172 MB) và chép lời (Whisper 80–250 MB) quá nặng với điện thoại.
   Gỡ khóa: xoá dòng <script src="lib/khoa-dien-thoai.js"> ở hai trang trên, rồi xoá file này.
   Mở thử trên điện thoại (bỏ qua khóa): thêm ?mo-dien-thoai=1 vào cuối link. */
(function () {
  var ua = navigator.userAgent || '';
  var laDienThoai = (navigator.userAgentData && navigator.userAgentData.mobile) ||
    /iPhone|iPod|Android.+Mobile|Windows Phone|Mobi/i.test(ua);
  if (!laDienThoai || /[?&]mo-dien-thoai=1/.test(location.search)) return;

  // Ẩn nội dung trang ngay từ đầu để không nháy giao diện cũ.
  var st = document.createElement('style');
  st.textContent = 'body > :not(#khoaDT){display:none !important}' +
    '#khoaDT{position:fixed;inset:0;overflow:auto;background:#F7F9FB;color:#163C56;' +
    'font:16px/1.5 -apple-system,system-ui,sans-serif;padding:max(24px,env(safe-area-inset-top)) 20px 24px;' +
    'display:flex;flex-direction:column;gap:14px;z-index:99999}' +
    '#khoaDT h1{font-size:20px;margin:8px 0 0}#khoaDT p{margin:0;color:#556D7E}' +
    '#khoaDT a{display:block;padding:14px 16px;border:1px solid #D5DEE7;border-radius:8px;background:#fff;' +
    'color:#075784;font-weight:600;text-decoration:none}';
  document.head.appendChild(st);

  function hien() {
    var d = document.createElement('div');
    d.id = 'khoaDT';
    d.innerHTML = '<h1>Tạm thời chỉ dùng trên máy tính</h1>' +
      '<p>Phần Bài hát cần tải mô hình tách giọng và chép lời nặng vài trăm MB, ' +
      'điện thoại chưa chạy nổi. Mở link này trên máy tính để dùng.</p>' +
      '<p>Trên điện thoại vẫn dùng được:</p>' +
      '<a href="./">Phòng thu</a>' +
      '<a href="./phat-am.html">Phát âm</a>' +
      '<a href="./ky-thuat.html">Thanh nhạc</a>' +
      '<a href="./cam-am.html">Luyện cảm âm</a>';
    document.body.appendChild(d);
  }
  if (document.body) hien(); else document.addEventListener('DOMContentLoaded', hien);
})();
