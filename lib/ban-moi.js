// Trình duyệt có thể giữ trang cũ trong bộ nhớ đệm một lúc sau khi web cập nhật. File này hỏi máy chủ ngày sửa của trang:
// có bản mới hơn thì tải lại ngay nếu người dùng chưa chạm gì, không thì hiện thanh "Có bản mới" để họ tự bấm.
(function () {
  const nk = t => { try { window.NhatKy && NhatKy.ghi('phiên bản', t); } catch (_) {} };
  const cua = Date.parse(document.lastModified), vn = t => new Date(t).toLocaleString('vi-VN');
  let cham = false, dang = false;
  ['pointerdown', 'keydown', 'change'].forEach(k => addEventListener(k, () => { cham = true; }, { capture: true, passive: true }));
  async function taiLai(moi) {
    try { sessionStorage.setItem('hh.taiLai', String(moi)); } catch (_) { return; }
    const ds = [...new Set(performance.getEntriesByType('resource').map(r => r.name.split('#')[0]).filter(u => u.startsWith(location.origin) && /\.(js|css)(\?|$)/.test(u)))];
    await Promise.race([Promise.allSettled([location.href, ...ds].map(u => fetch(u, { cache: 'reload' }))), new Promise(r => setTimeout(r, 6000))]);
    location.reload();
  }
  function thanh(moi) {
    if (document.getElementById('banMoi')) return;
    const d = document.createElement('button'); d.id = 'banMoi'; d.type = 'button'; d.textContent = 'App có bản mới. Bấm để tải lại';
    d.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:400;min-height:48px;border:0;border-radius:10px;background:#075784;color:#fff;font:600 16px -apple-system,system-ui,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.3)';
    d.onclick = () => { d.disabled = true; d.textContent = 'Đang tải bản mới…'; taiLai(moi); };
    document.body.appendChild(d);
  }
  async function kiem(luc) {
    if (dang) return; dang = true;
    try {
      const r = await fetch(location.pathname, { method: 'HEAD', cache: 'no-store' }), moi = Date.parse(r.headers.get('last-modified') || '');
      if (!r.ok || !moi || !cua || moi - cua < 2000) { if (luc === 'mở') nk('trang ngày ' + vn(cua) + (moi ? ', là bản mới nhất' : '')); return; }
      let roi = ''; try { roi = sessionStorage.getItem('hh.taiLai') || ''; } catch (_) {}
      nk(`trang ngày ${vn(cua)}, web đã có bản ${vn(moi)}`);
      if (luc === 'mở' && !cham && roi !== String(moi)) taiLai(moi); else thanh(moi);
    } catch (_) {} finally { dang = false; }
  }
  const mo = () => kiem('mở');
  if (document.readyState === 'complete') mo(); else addEventListener('load', mo);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kiem('quay lại'); });
})();
