// Lời báo khi không mở được micro: nói rõ nguyên nhân và cách sửa, kèm tên lỗi để đối chiếu nhật ký.
(function (G) {
  const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const INAPP = /Zalo|FBAN|FBAV|FB_IAB|Messenger|Instagram|Line\/|TikTok|musical_ly/i.test(navigator.userAgent);
  G.loiMic = function (e) {
    const n = (e && e.name) || String(e || '?');
    let khung = false; try { khung = G.top !== G.self; } catch (_) { khung = true; }
    if (khung && n === 'NotAllowedError') return 'Trang đang chạy trong khung xem trước (ví dụ trong app Claude), khung này chặn micro. Mở bằng link https://channghia.github.io/hoc-hat/' + location.pathname.split('/').pop() + ' trong Safari. [' + n + ']';
    if (INAPP) return 'Trang đang mở trong Zalo/Messenger nên không dùng được micro. Bấm ⋯ → Mở bằng trình duyệt (Safari/Chrome). [' + n + ']';
    const m = {
      NotAllowedError: IOS ? 'Micro bị chặn. Bấm "aA" trên thanh địa chỉ → Cài đặt trang web → Micro → Cho phép, rồi tải lại trang. Nếu vẫn bị: Cài đặt iPhone → Safari → Micro → Hỏi hoặc Cho phép.'
        : 'Micro bị chặn. Bấm biểu tượng ổ khoá cạnh địa chỉ trang → Micro → Cho phép, rồi tải lại trang.',
      NotFoundError: 'Không thấy micro. Rút ra cắm lại tai nghe rồi thử lại.',
      NotReadableError: 'Micro đang bị ứng dụng khác giữ (cuộc gọi, ghi âm, Zalo, trang khác đang thu). Đóng ứng dụng đó rồi thử lại.',
      AbortError: 'Máy ngắt micro giữa chừng (thường do cuộc gọi hoặc app khác). Thử lại.',
      SecurityError: 'Micro chỉ chạy khi trang mở qua https.',
      Insecure: 'Micro chỉ chạy khi trang mở qua https.',
      NoMedia: 'Trình duyệt này không mở được micro. Hãy mở bằng Safari hoặc Chrome, không mở trong Zalo hay Messenger.'
    };
    return (m[n] || 'Không mở được micro.') + ' [' + n + (e && e.message ? ': ' + e.message : '') + ']';
  };
  G.moMic = async function (audio) {
    if (!G.isSecureContext) throw { name: 'Insecure' };
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw { name: 'NoMedia' };
    return navigator.mediaDevices.getUserMedia({ audio });
  };
})(window);
