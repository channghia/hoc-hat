// Nhật ký hoạt động dùng chung cho mọi trang của app.
// Ghi lại trên máy (localStorage, chung cho cả trang cảm âm và các trang học hát): mở trang, bấm nút,
// thu âm, micro và tai nghe đang dùng, điểm chấm, thông báo và lỗi. Không gửi đi đâu.
// Nút 📝 ở mép trái màn hình mở bảng: ghi góp ý kèm thời điểm, sao chép hoặc tải nhật ký để dán vào chat.
// Trang gọi thêm: NhatKy.ghi('loại', 'nội dung', {chi tiết}).
(function (G) {
  if (G.NhatKy) return;
  const KEY = 'hh.nhatky', MAX = 4000;
  const trang = (location.pathname.split('/').pop() || 'index.html').replace(/\.html$/, '') || 'index';
  const doc = () => { try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (_) { return []; } };
  let ds = doc();
  let dauTrang = true, moLuc = Date.now(); // dòng đầu của mỗi lần mở trang mang b: 1, để chép riêng phần mới nhất
  let hen = 0;
  const luu = () => { clearTimeout(hen); hen = setTimeout(luuNgay, 400); };
  function luuNgay() {
    clearTimeout(hen);
    if (ds.length > MAX) ds = ds.slice(-MAX);
    try { localStorage.setItem(KEY, JSON.stringify(ds)); }
    catch (_) { ds = ds.slice(-Math.floor(MAX / 2)); try { localStorage.setItem(KEY, JSON.stringify(ds)); } catch (_) {} }
  }
  const cat = (s, n = 160) => { s = String(s ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
  let lap = null; // gộp các dòng giống hệt nhau liên tiếp (vd. kéo thanh trượt)
  function ghi(loai, noiDung, chiTiet) {
    const m = cat(noiDung, 300);
    const last = ds[ds.length - 1];
    if (last && last.k === loai && last.m === m && last.p === trang && !chiTiet && Date.now() - last.t < 3000) { last.n = (last.n || 1) + 1; last.t = Date.now(); luu(); return; }
    const e = { t: Date.now(), p: trang, k: loai, m };
    if (chiTiet != null) { try { const s = JSON.stringify(chiTiet); e.d = s.length > 1500 ? s.slice(0, 1500) + '…' : s; } catch (_) {} }
    if (dauTrang) { e.b = 1; dauTrang = false; } else if (loai === 'mở') e.b = 0;
    ds.push(e); luu();
  }

  // ---- Tự ghi ----
  const nhan = el => {
    if (!el) return '';
    const t = el.getAttribute('aria-label') || el.title || el.textContent || el.value || el.id || el.tagName;
    return cat(t, 40) + (el.id ? ` #${el.id}` : '');
  };
  addEventListener('click', e => {
    const el = e.target.closest && e.target.closest('button, a, [role=tab], [data-a], .tk, .ln, label');
    if (!el || el.closest('#nkHop, #nkNut')) return;
    ghi('bấm', nhan(el));
  }, true);
  addEventListener('change', e => {
    const el = e.target; if (!el || !el.tagName || el.closest('#nkHop')) return;
    let v = el.type === 'checkbox' ? (el.checked ? 'bật' : 'tắt') : el.type === 'file' ? [...(el.files || [])].map(f => `${f.name} (${Math.round(f.size / 1024)} KB)`).join(', ') : el.tagName === 'SELECT' ? (el.selectedOptions[0]?.textContent || el.value) : el.value;
    const lb = (el.labels && el.labels[0] && el.labels[0].textContent) || el.getAttribute('aria-label') || el.name || el.id;
    ghi('chỉnh', `${cat(lb, 40)} = ${cat(v, 120)}`);
  }, true);
  addEventListener('error', e => { if (e.message) ghi('lỗi', `${e.message} @ ${(e.filename || '').split('/').pop()}:${e.lineno}`); else if (e.target && e.target.src) ghi('lỗi', 'Không tải được ' + e.target.src.split('/').pop()); }, true);
  addEventListener('unhandledrejection', e => ghi('lỗi', 'Promise: ' + cat(e.reason && (e.reason.message || e.reason.name) || e.reason)));
  ['error', 'warn'].forEach(k => { const f = console[k]; console[k] = function (...a) { try { ghi(k === 'error' ? 'lỗi' : 'cảnh báo', a.map(x => x && x.message ? x.message : typeof x === 'object' ? JSON.stringify(x) : String(x)).join(' ')); } catch (_) {} return f.apply(this, a); }; });
  let anLuc = 0;
  document.addEventListener('visibilitychange', () => { if (document.hidden) { anLuc = Date.now(); luuNgay(); } else if (anLuc) { ghi('trang', `quay lại sau ${Math.round((Date.now() - anLuc) / 1000)} s (đã chuyển app hoặc khóa máy)`); anLuc = 0; } });
  addEventListener('pagehide', luuNgay);
  // Bấm quay lại thì trình duyệt dựng lại trang cũ nguyên trạng: đọc lại nhật ký, kẻo ghi đè mất dòng của trang vừa rời.
  addEventListener('pageshow', e => { if (e.persisted) { ds = doc(); dauTrang = true; moLuc = Date.now(); ghi('mở', `${document.title || trang}${location.search} (quay lại trang)`); } });

  // Micro: ghi thiết bị và thông số thật sau khi mở
  const md = navigator.mediaDevices, mics = [];
  if (md && md.getUserMedia) {
    const gum = md.getUserMedia.bind(md);
    md.getUserMedia = async c => {
      try {
        const s = await gum(c);
        const tr = s.getAudioTracks()[0];
        if (tr) { mics.push(tr); if (mics.length > 8) mics.shift(); const st = tr.getSettings ? tr.getSettings() : {}; ghi('micro', `Mở: ${tr.label || '(không tên)'}`, { sampleRate: st.sampleRate, channelCount: st.channelCount, latency: st.latency, echoCancellation: st.echoCancellation, noiseSuppression: st.noiseSuppression, autoGainControl: st.autoGainControl }); }
        return s;
      } catch (err) { ghi('lỗi', `Micro: ${err.name} ${err.message || ''}`); throw err; }
    };
  }
  // AudioContext: tần số mẫu và độ trễ (ghi một lần mỗi kiểu)
  ['AudioContext', 'webkitAudioContext'].forEach(n => {
    const A = G[n]; if (!A || A.__nk) return;
    const B = function (...a) {
      const ctx = new A(...a);
      setTimeout(() => ghi('âm thanh', `AudioContext ${ctx.sampleRate} Hz, trễ vào ${Math.round((ctx.baseLatency || 0) * 1000)} ms, ra ${Math.round((ctx.outputLatency || 0) * 1000)} ms, ${ctx.state}`), 300);
      return ctx;
    };
    B.prototype = A.prototype; B.__nk = 1; Object.setPrototypeOf(B, A);
    try { G[n] = B; } catch (_) {}
  });

  // Thông báo trên trang: bắt chữ hiện trong các ô báo (toast, hint, status…)
  function theoDoiThongBao() {
    const sel = '#toast, #hint, #status, #msg, .toast, #copyInfo, #sepPh';
    document.querySelectorAll(sel).forEach(el => {
      let cu = '';
      new MutationObserver(() => { const t = cat(el.textContent, 200); if (t && t !== cu) { cu = t; ghi('báo', t); } }).observe(el, { childList: true, characterData: true, subtree: true });
    });
  }

  // ---- Bảng nhật ký ----
  const gio = t => { const d = new Date(t), p = n => String(n).padStart(2, '0'); return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`; };
  const ngay = t => { const d = new Date(t); return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`; };
  // Bỏ dòng không thêm thông tin: cùng một câu ghi hai lần dưới hai loại ("micro" và "phòng thu"), và các dòng về máy,
  // phiên bản khi vẫn y như lần in trước. Chỉ lọc lúc xuất, bản lưu trong máy giữ nguyên. Số đo không bị lọc.
  function locLap(rows) {
    const cu = { may: 'Trình duyệt: ' + navigator.userAgent }, out = [];
    const doi = (k, v) => cu[k] !== v && (cu[k] = v, true);
    for (const e of rows) {
      const gan = out.slice(-4).filter(x => x.p === e.p && Math.abs(e.t - x.t) < 1000);
      if (!e.d && gan.some(x => x.k !== e.k && x.m === e.m)) continue;
      if (/^LỖI (JS|promise): /.test(e.m) && gan.some(x => x.k === 'lỗi')) continue;
      if (e.m.startsWith('Trình duyệt: ') && !doi('may', e.m)) continue;
      if (e.m.startsWith('secureContext=true')) continue;
      if (e.k === 'phiên bản' && !doi('pb', e.m)) continue;
      if (e.m.startsWith('Lưu bền: ') && !doi('ben', e.m)) continue;
      out.push(e.k === 'mở' && e.d && !doi('mo', e.d) ? { ...e, d: '' } : e);
    }
    return out;
  }
  // Phần mới nhất: từ lần mở trang gần nhất. Lần đó mới có vài dòng thì lấy thêm lần mở ngay trước (cách không quá 30 phút),
  // vì lỗi thường nằm ở đó. Dài quá thì bỏ khúc giữa cho dễ dán, vẫn giữ các dòng góp ý.
  const IT = 30, DAU = 20, CUOI = 230;
  function phanMoi() {
    let rows = [];
    for (let i = ds.length - 1; i >= 0; i--) {
      const e = ds[i]; if (i && !(e.b === 1 || (e.k === 'mở' && e.b === undefined))) continue;
      rows = locLap(ds.slice(i));
      if (rows.length >= IT || !i || e.t - ds[i - 1].t > 18e5) break;
    }
    const n = rows.length; if (n <= DAU + CUOI) return { rows, bo: 0 };
    const giu = rows.filter((e, i) => i < DAU || i >= n - CUOI || e.k === 'GÓP Ý');
    return { rows: giu, bo: n - giu.length };
  }

  // Vài dòng tóm tắt. Tên thiết bị trên iPhone không cho biết tiếng thật đi đâu, nên "tiếng ra" chỉ dựa vào câu trả lời
  // của người dùng hoặc số đo bằng tiếng tít (lib/loi-mic.js); không có thì nói là chưa biết.
  const laLoi = e => e.k === 'lỗi' || (['phòng thu', 'micro', 'ghép bài'].includes(e.k) && /^LỖI |^[^"]{0,40} lỗi: |^Nhạc: file lỗi|^Không (mở|đọc|tạo) được|^Mic (bị|quá to)/.test(e.m));
  function tiengRa() {
    const r = ds.filter(e => e.t >= moLuc && e.p === trang), may = r.map(e => /· ra: "(.+)"$/.exec(e.m)).filter(Boolean).pop();
    const ten = may && may[1] !== '?' ? ` Máy báo loa "${may[1]}", nhưng tên này chưa chắc đúng nơi phát.` : '';
    let kq = '', sau = false; const dung = {};
    for (const e of r) {
      const nd = /^Người dùng: cách (\d+) nghe ở (TAI NGHE|LOA IPHONE|KHÔNG NGHE THẤY)/.exec(e.m);
      const d = /^(?:Cách nối (\d+): |Kiểm tai nghe không mic: ).*nghe thấy tiếng app (?:(-?\d+) dB|chưa đo được)/.exec(e.m);
      if (nd) {
        if (nd[2] === 'TAI NGHE') dung[nd[1]] = e.t;
        kq = `${({ 'TAI NGHE': 'tai nghe', 'LOA IPHONE': 'loa iPhone' })[nd[2]] || 'không nghe thấy ở đâu'} (bạn trả lời lúc ${gio(e.t)}, cách nối ${nd[1]})`; sau = false;
      } else if (d) {
        const so = d[2] == null ? 'chưa đo được' : `mic nghe tiếng app ${d[2]} dB`, luc = `lúc ${gio(e.t)}`;
        kq = / → đạt/.test(e.m) && dung[d[1]] ? `tai nghe (bạn xác nhận cách nối ${d[1]} lúc ${gio(dung[d[1]])}, đo lại ${luc} vẫn đạt: ${so})`
          : d[2] == null ? '' : `chưa biết chắc, mới có số đo ${luc}: ${so} (${+d[2] < -34 ? 'nhỏ, không giống tiếng từ loa ngoài' : 'to, có thể là loa ngoài'})`;
        sau = false;
      } else if (/^(Thiết bị thay đổi|Nghi tiếng|iOS tự đổi|Đã thử hết|Kiểm lại cách|Mic bị ngắt|Tạm tắt mic|Tai nghe không còn)/.test(e.m)) sau = true;
    }
    return kq ? kq + (sau ? '. Sau đó đường tiếng có thay đổi, chưa kiểm lại' : '') + '.' : 'chưa biết (trang này chưa đo và chưa hỏi bạn).' + ten;
  }
  function tomTat(rows) {
    const song = mics.filter(t => t.readyState === 'live').pop(), cu = mics[mics.length - 1], loi = rows.filter(laLoi).pop();
    return ['Mic: ' + (song ? `${song.label || '(không tên)'}, đang mở${song.muted ? ' nhưng bị máy tạm tắt tiếng' : ''} (tên do máy báo)` : cu ? `đang tắt, lần cuối dùng ${cu.label || '(không tên)'}` : 'chưa mở ở trang này'),
      'Tiếng ra: ' + tiengRa(),
      'Lỗi gần nhất: ' + (loi ? `${gio(loi.t)} [${loi.p}] ${cat(loi.m, 160)}` : 'không có trong phần này')];
  }
  function inRa(rows, bo) {
    const out = [`=== NHẬT KÝ HỌC HÁT · ${rows.length} dòng · xuất lúc ${ngay(Date.now())} ${gio(Date.now())} ===`, ...tomTat(rows), `Máy: ${navigator.userAgent}`, `Màn hình ${screen.width}×${screen.height}, ${matchMedia('(display-mode: standalone)').matches ? 'mở như app' : 'trong trình duyệt'}`];
    if (bo) out.push(`(Đã bỏ ${bo} dòng ở giữa cho gọn, bản đầy đủ: Chép tất cả)`);
    let d0 = '';
    for (const e of rows) {
      const d = ngay(e.t); if (d !== d0) { out.push(`--- ${d} ---`); d0 = d; }
      out.push(`${gio(e.t)} [${e.p}] ${e.k}: ${e.m}${e.n > 1 ? ` (×${e.n})` : ''}${e.d ? ' ' + e.d : ''}`);
    }
    return out.join('\n');
  }
  const vanBan = (tuLuc = 0) => inRa(locLap(ds.filter(e => e.t >= tuLuc)));
  const vanBanMoi = () => { const { rows, bo } = phanMoi(); return inRa(rows, bo); };
  async function chep(text) {
    try { await navigator.clipboard.writeText(text); return true; }
    catch (_) {
      const ta = document.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
      document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, text.length);
      const ok = document.execCommand('copy'); ta.remove(); return ok;
    }
  }
  let nut, hop;
  function dung() {
    const css = document.createElement('style');
    css.textContent = `
#nkNut{position:fixed;left:0;top:58%;z-index:9998;width:26px;height:44px;border-radius:0 12px 12px 0;border:1px solid rgba(0,0,0,.15);border-left:0;background:rgba(255,255,255,.9);box-shadow:0 2px 8px rgba(0,0,0,.15);font-size:14px;line-height:42px;text-align:center;padding:0 0 0 2px;cursor:pointer;opacity:.6;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
#nkNut:hover{opacity:1}
#nkHop{position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.35);display:flex;align-items:flex-end;justify-content:center}
#nkHop[hidden]{display:none}
#nkHop .nk{background:#fff;color:#1d1d1f;width:100%;max-width:560px;border-radius:16px 16px 0 0;padding:16px 16px calc(16px + env(safe-area-inset-bottom));font:14px/1.45 -apple-system,system-ui,sans-serif;max-height:85vh;overflow:auto;box-sizing:border-box}
#nkHop h3{margin:0 0 4px;font-size:17px}
#nkHop .dim{color:#6e6e73;font-size:12.5px}
#nkHop textarea{width:100%;box-sizing:border-box;min-height:70px;margin:10px 0 6px;padding:8px;border:1px solid #d2d2d7;border-radius:10px;font:inherit;resize:vertical}
#nkHop .h{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
#nkHop button{font:inherit;padding:8px 12px;border-radius:10px;border:1px solid #d2d2d7;background:#f5f5f7;color:inherit;cursor:pointer}
#nkHop button.pri{background:#0a84ff;border-color:#0a84ff;color:#fff}
#nkHop button.bad{color:#d70015}
#nkHop pre{background:#f5f5f7;border-radius:10px;padding:8px;font:11.5px/1.4 ui-monospace,Menlo,monospace;white-space:pre-wrap;word-break:break-word;max-height:30vh;overflow:auto;margin:10px 0 0}
#nkHop .tt{background:#f5f5f7;border-radius:10px;padding:8px 10px;margin-top:10px;font-size:13px;overflow-wrap:anywhere}
#nkHop details{margin-top:12px}
#nkHop summary{cursor:pointer;padding:6px 0;color:#0a6fd6}
#nkHop #nkTb{min-height:1.2em;margin-top:6px;color:#1e8e5a}`;
    document.head.appendChild(css);
    nut = document.createElement('button'); nut.id = 'nkNut'; nut.type = 'button'; nut.title = 'Nhật ký hoạt động và góp ý'; nut.setAttribute('aria-label', 'Nhật ký và góp ý'); nut.textContent = '📝';
    hop = document.createElement('div'); hop.id = 'nkHop'; hop.hidden = true;
    hop.innerHTML = `<div class="nk" role="dialog" aria-label="Nhật ký hoạt động">
<h3>Nhật ký và góp ý</h3>
<div class="dim">App tự ghi lại những gì bạn bấm, micro đang dùng, điểm chấm và lỗi, lưu ngay trên máy này. Thấy gì lạ thì gõ vài chữ vào ô dưới rồi bấm Ghi góp ý: dòng góp ý sẽ nằm đúng chỗ trong nhật ký. Khi muốn báo lại, bấm Chép phần mới nhất rồi dán vào chat.</div>
<div class="tt" id="nkTt"></div>
<textarea id="nkGy" placeholder="Ví dụ: câu 3 hát đúng mà khẩu hình chỉ được 30 điểm"></textarea>
<div class="h"><button class="pri" id="nkChepMoi">Chép phần mới nhất</button><button id="nkGhi">Ghi góp ý</button><button id="nkDong">Đóng</button></div>
<div id="nkTb" role="status"></div>
<details><summary>Thêm: chép cả ngày, tải file, xoá</summary><div class="h"><button id="nkXem">Xem phần mới nhất</button><button id="nkChepNay">Chép hôm nay</button><button id="nkChep">Chép tất cả</button><button id="nkTai">Tải file</button><button class="bad" id="nkXoa">Xoá</button></div>
<div class="dim" id="nkSo" style="margin-top:8px"></div><pre id="nkPre" hidden></pre></details></div>`;
    document.body.append(nut, hop);
    const $ = id => hop.querySelector('#' + id), tb = s => { $('nkTb').textContent = s; };
    const capNhat = () => {
      const { rows, bo } = phanMoi();
      $('nkTt').replaceChildren(...tomTat(rows).map(x => { const d = document.createElement('div'); d.textContent = x; return d; }));
      $('nkSo').textContent = `Lưu ${ds.length} dòng${ds.length ? `, từ ${ngay(ds[0].t)} ${gio(ds[0].t)}` : ''}. Phần mới nhất: ${rows.length} dòng.`;
      if (!$('nkPre').hidden) { $('nkPre').textContent = inRa(rows, bo); $('nkPre').scrollTop = 1e9; }
    };
    const homNay = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
    nut.onclick = () => { hop.hidden = false; tb(''); capNhat(); };
    hop.onclick = e => { if (e.target === hop) hop.hidden = true; };
    $('nkDong').onclick = () => { hop.hidden = true; };
    $('nkGhi').onclick = () => { const v = $('nkGy').value.trim(); if (!v) { tb('Gõ góp ý vào ô trước đã.'); return; } ghi('GÓP Ý', v); luuNgay(); $('nkGy').value = ''; tb('Đã ghi góp ý.'); capNhat(); };
    $('nkChepMoi').onclick = async () => {
      const v = $('nkGy').value.trim(); if (v) { ghi('GÓP Ý', v); $('nkGy').value = ''; }   // gõ góp ý mà quên bấm Ghi thì vẫn chép kèm
      luuNgay(); capNhat(); const t = vanBanMoi();
      tb(await chep(t) ? `Đã chép ${phanMoi().rows.length} dòng mới nhất${v ? ', kèm góp ý của bạn' : ''}. Dán vào chat là xong.` : 'Không chép được, mở mục Thêm rồi bấm Tải file.');
    };
    $('nkChepNay').onclick = async () => { luuNgay(); tb(await chep(vanBan(homNay())) ? 'Đã chép nhật ký hôm nay, dán vào chat.' : 'Không chép được, thử Tải file.'); };
    $('nkChep').onclick = async () => { luuNgay(); tb(await chep(vanBan(0)) ? 'Đã chép toàn bộ nhật ký, dán vào chat.' : 'Không chép được, thử Tải file.'); };
    $('nkTai').onclick = () => {
      const d = new Date(), p = n => String(n).padStart(2, '0');
      const f = new File([vanBan(0)], `nhat-ky-hoc-hat-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.txt`, { type: 'text/plain' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) { navigator.share({ files: [f] }).catch(() => {}); return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); tb('Đã tải ' + f.name);
    };
    $('nkXem').onclick = () => { $('nkPre').hidden = !$('nkPre').hidden; capNhat(); };
    let xacNhan = 0;
    $('nkXoa').onclick = () => { if (Date.now() - xacNhan > 3000) { xacNhan = Date.now(); tb('Bấm Xoá lần nữa để xoá hết nhật ký.'); return; } ds = []; luuNgay(); tb('Đã xoá nhật ký.'); capNhat(); };
  }

  const batDau = () => {
    ghi('mở', `${document.title || trang}${location.search}`, { w: innerWidth, h: innerHeight, lang: navigator.language });
    dung(); theoDoiThongBao();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', batDau); else batDau();

  G.NhatKy = { ghi, vanBan, vanBanMoi, xoa: () => { ds = []; luuNgay(); }, get ds() { return ds; } };
})(window);
