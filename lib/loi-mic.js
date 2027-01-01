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
    return G.moMicTaiNghe(audio);
  };
  // iPhone/iPad: getUserMedia không nêu tên mic thường trả về mic của máy dù đang đeo tai nghe, và iOS kéo luôn
  // đường phát về loa của máy (WebKit bug 282939, 283037). Trên iOS mic và loa đi theo nhau, nên ở đây tự chọn
  // mic của tai nghe khi có. Người dùng tự chọn mic (ô Mic ở Thu âm) thì theo đúng lựa chọn đó, nhớ theo tên mic.
  const TAI = 'hh.taiNghe', cho = ms => new Promise(r => setTimeout(r, ms));
  const ghi = t => { try { G.NhatKy && NhatKy.ghi('micro', t); } catch (_) {} };
  // Ngay sau khi AudioContext chạy, iOS hay đổi đường tiếng và track đang mở nhảy từ mic tai nghe về mic của máy
  // (nhật ký iPhone 1/1/2027). Gọi hàm này sau khi mở mic và có AudioContext, TRƯỚC khi nối mic hay bắt đầu thu:
  // chờ AudioContext chạy, kiểm lại tên mic, sai thì mở lại. Trả về luồng mic dùng được.
  // Track mang tên tai nghe chưa chắc tiếng đã đi đường tai nghe. iOS xếp mic của đường tiếng đang dùng lên đầu danh sách:
  // mới vào trang thì mic iPhone đứng đầu, sau khi bấm Nghe lại thì tai nghe đứng đầu và Nghe giọng mới chạy (nhật ký 1/1/2027).
  G.dungTuyen = async () => { const d = (await navigator.mediaDevices.enumerateDevices()).find(d => d.kind === 'audioinput' && d.label); return !G.micMuon || !d || d.label === G.micMuon; };
  let imUrl = '', im = null;
  // Làm đúng việc Nghe lại vẫn làm: khi KHÔNG còn mic nào mở, chuyển sang phiên chỉ phát và phát một đoạn im lặng, để iOS
  // đưa tiếng sang tai nghe. Gọi thẳng trong cú chạm thì thẻ audio chắc chắn được phép phát.
  G.keoTuyen = async function () {
    const ss = navigator.audioSession, cu = ss && ss.type;
    if (!imUrl) {
      const n = 8000, b = new DataView(new ArrayBuffer(44 + n)), chu = (o, t) => [...t].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
      chu(0, 'RIFF'); b.setUint32(4, 36 + n, true); chu(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
      b.setUint32(24, 8000, true); b.setUint32(28, 8000, true); b.setUint16(32, 1, true); b.setUint16(34, 8, true); chu(36, 'data'); b.setUint32(40, n, true);
      for (let i = 0; i < n; i++) b.setUint8(44 + i, 128);
      imUrl = URL.createObjectURL(new Blob([b.buffer], { type: 'audio/wav' }));
    }
    if (!im) { im = new Audio(imUrl); im.khongTinh = true; }
    try { if (ss) ss.type = 'playback'; } catch (_) {}
    let phat = true;
    try { im.currentTime = 0; im.play().catch(() => { phat = false; }); } catch (_) { phat = false; }
    await cho(700);
    try { im.pause(); } catch (_) {}
    try { if (ss) ss.type = cu === 'play-and-record' ? cu : 'auto'; } catch (_) {}
    return phat;
  };
  let daThua = false;   // đã thử mà iOS không chịu: thôi, chờ cú chạm (G.tuyenLech)
  G.tuyenLech = false;
  G.tuyenChiuThua = () => daThua;
  G.giuMicTaiNghe = async function (s, audio, ctx, con) {
    con = con || (() => true);
    if (!IOS || !G.micMuon) return s;
    if (ctx) { ctx.resume().catch(() => {}); for (let i = 0; i < 12 && ctx.state !== 'running' && con(); i++) await cho(50); }
    for (let i = 0; i < 2 && con(); i++) {
      await cho(350);
      const ten = s.getAudioTracks()[0].label;
      if (!G.micMuon || !con()) break;
      const dung = await G.dungTuyen().catch(() => true), keo = !dung && !daThua;
      if (ten === G.micMuon && !keo) break;
      ghi(ten !== G.micMuon ? `iOS đổi mic về "${ten}", mở lại "${G.micMuon}" (lần ${i + 1})` : `Đường tiếng còn ở mic của máy, nối lại tai nghe (lần ${i + 1})`);
      s.getTracks().forEach(t => t.stop());
      if (keo && !await G.keoTuyen()) ghi('Chưa được phát đoạn im lặng (cần cú chạm)');
      s = await G.moMicTaiNghe(audio);
    }
    if (G.micMuon && con()) {
      const dung = await G.dungTuyen().catch(() => true);
      ghi('Đường tiếng: ' + (dung ? 'tai nghe' : 'mic của máy vẫn đứng đầu'));
      G.tuyenLech = !dung && !daThua; daThua = !dung;   // nối được rồi thì lần iOS đổi về sau lại được thử từ đầu
    }
    return s;
  };
  // Vừa dùng tai nghe trong 12 giờ qua (và không tự chọn mic của máy): danh sách mic thiếu tai nghe thì đáng tìm lại.
  G.vuaCoTaiNghe = () => { try { const t = JSON.parse(localStorage.getItem(TAI) || 'null'); return !!(IOS && t && Date.now() - t.luc < 432e5 && !CUA_MAY.test(nho())); } catch (_) { return false; } };
  G.quenTaiNghe = () => { try { localStorage.removeItem(TAI); } catch (_) {} };
  const KEY = 'hh.micIos', CUA_MAY = /iphone|ipad/i;
  const nho = () => { try { return localStorage.getItem(KEY) || ''; } catch (_) { return ''; } };
  G.nhoMicIos = ten => { try { localStorage.setItem(KEY, ten || ''); } catch (_) {} };
  async function micNenDung() {
    const ds = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput' && d.deviceId && d.label);
    return ds.find(d => d.label === nho()) || ds.find(d => !CUA_MAY.test(d.label)) || null;
  }
  G.moMicTaiNghe = async function (audio) {
    const md = navigator.mediaDevices, xin = id => md.getUserMedia({ audio: id ? { ...audio, deviceId: { exact: id } } : audio });
    // Đang đổi đường tiếng thì iOS có lúc báo "No AVAudioSessionCaptureDevice device" (không phải bị chặn quyền): chờ rồi thử lại.
    const mo = async id => { for (let i = 0; ; i++) { try { return await xin(id); } catch (e) { if (!IOS || i >= 2 || !/AVAudioSession/.test((e && e.message) || '')) throw e; await cho(700); } } };
    G.micMuon = '';   // tên mic tai nghe đang cần giữ; trang Thu âm dùng để biết iOS có tự đổi mic không
    // Phiên 'playback' (chỉ phát) thì iOS từ chối mở mic: InvalidStateError (nhật ký Luyện cảm âm 14/12/2026).
    const ss = navigator.audioSession;
    if (IOS && ss && !['auto', 'play-and-record'].includes(ss.type)) try { ss.type = 'auto'; } catch (_) {}
    if (!IOS || !md.enumerateDevices) return mo();
    const dung = (s, d) => {
      if (CUA_MAY.test(d.label)) return s;
      G.micMuon = d.label;
      try { localStorage.setItem(TAI, JSON.stringify({ ten: d.label, luc: Date.now() })); } catch (_) {}
      // iOS đổi đường tiếng thì track đang mở tự nhảy sang mic khác và đổi tên, không báo lỗi.
      const t = s.getAudioTracks()[0];
      t.addEventListener('configurationchange', () => { if (t.label !== d.label && G.NhatKy) NhatKy.ghi('micro', `iOS tự đổi mic: ${d.label} → ${t.label}`); });
      return s;
    };
    // Chưa được cấp quyền thì tên mic còn trống: mở mic mặc định trước, có quyền rồi mới biết có tai nghe hay không.
    let muon = await micNenDung().catch(() => null), s = null;
    if (muon) try { return dung(await mo(muon.deviceId), muon); } catch (e) { if (e.name === 'NotAllowedError') throw e; }
    s = await mo();
    const hong = muon && muon.deviceId;
    muon = await micNenDung().catch(() => null);
    const t = s.getAudioTracks()[0];
    if (!muon || muon.deviceId === hong || muon.label === t.label) return muon && muon.label === t.label ? dung(s, muon) : s;
    s.getTracks().forEach(x => x.stop());
    try { return dung(await mo(muon.deviceId), muon); } catch (_) { return mo(); }
  };
})(window);
