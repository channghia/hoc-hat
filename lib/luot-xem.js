// Đếm lượt truy cập bằng GoatCounter (miễn phí, không cookie). Chủ web xem số ở https://<MA>.goatcounter.com
// MA để trống thì không gửi gì. Chỉ gửi: tên trang, trang web dẫn tới (chỉ tên miền), bề ngang màn hình.
// KHÔNG gửi ?bai=…, tên bài hay tiêu đề trang, vì đó là dữ liệu riêng của người dùng.
// Mở trang với #khong-dem để máy này không bị đếm (chủ web dùng); mở lại lần nữa để đếm lại.
(function () {
  const MA = 'hoc-hat';
  const WEB = 'channghia.github.io', KEY = 'hh.khongDem';
  const TEN = { index: 'Thu âm', ghep: 'Ghép bài', 'luyen-bai': 'Kho bài', 'tach-bai': 'Thêm bài', 'phat-am': 'Phát âm',
    'cam-am': 'Cảm âm', 'ky-thuat': 'Luyện tập', 'kiem-tra': 'Kiểm tra máy đo', 'lich-su': 'Lịch sử & tiến bộ', hsk1: 'HSK1' };

  function trang() {
    const p = location.pathname, q = new URLSearchParams(location.search);
    const f = /\/hsk1\//.test(p) ? 'hsk1' : (p.split('/').pop() || 'index').replace(/\.html$/, '');
    if (!TEN[f]) return null;
    const phu = f === 'ky-thuat' ? q.get('nhom') : f === 'cam-am' ? q.get('che-do') : '';   // chỉ hai tham số cố định của app
    const con = /^[a-z0-9-]{1,30}$/.test(phu || '') ? phu : '';
    return { p: '/' + f + (con ? '/' + con : ''), t: TEN[f] + (con ? ' · ' + con : '') };
  }
  function nguon() {
    try { const u = new URL(document.referrer); return u.hostname === location.hostname ? '' : u.origin; } catch (_) { return ''; }
  }
  function dem() {
    let bo = false; try { bo = localStorage.getItem(KEY) === '1'; } catch (_) {}
    if (!MA || bo || location.hostname !== WEB || window !== window.top || navigator.webdriver) return;
    const d = trang(); if (!d) return;
    const q = new URLSearchParams({ p: d.p, t: d.t, s: screen.width, rnd: Math.random().toString(36).slice(2, 7) });
    const r = nguon(); if (r) q.set('r', r);
    const url = 'https://' + MA + '.goatcounter.com/count?' + q;
    try { if (navigator.sendBeacon && navigator.sendBeacon(url)) return; } catch (_) {}
    new Image().src = url;
  }
  function doiMay() {
    if (location.hash !== '#khong-dem') return;
    let bo = false;
    try { bo = localStorage.getItem(KEY) !== '1'; localStorage.setItem(KEY, bo ? '1' : '0'); } catch (_) { return; }
    history.replaceState(null, '', location.pathname + location.search);
    if (window.Khung) Khung.toast(bo ? 'Máy này sẽ không được tính vào lượt truy cập.' : 'Máy này được tính lại vào lượt truy cập.', 6000);
  }
  function chay() {
    doiMay();
    if (document.visibilityState === 'visible') return dem();
    const f = () => { if (document.visibilityState === 'visible') { document.removeEventListener('visibilitychange', f); dem(); } };
    document.addEventListener('visibilitychange', f);
  }
  if (document.readyState === 'complete') chay(); else addEventListener('load', chay);
})();
