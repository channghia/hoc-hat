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
      RaLoa: 'Tiếng đang ra loa iPhone nên chưa bật nghe giọng, để tránh hú. Cắm lại tai nghe rồi bấm lần nữa.',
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
  // iPhone/iPad: KHÔNG đòi đích danh mic hay loa của tai nghe. Trang không nêu tên mic thì Safari để iOS tự chọn (mã nguồn WebKit:
  // CoreAudioCaptureUnit::captureDeviceChanged bỏ "preferred input"), và iOS đưa cả mic lẫn loa sang tai nghe đang cắm. Các bản
  // ép theo tên (1/1/2027) làm ô Thu/Phát ghi tên tai nghe mà Nghe giọng câm: tên mic không cho biết tiếng thật đi đâu.
  // Vì vậy "đã nối" được kiểm bằng tiếng thật: phát hai tiếng tít nhỏ rồi xem mic có nghe thấy không (doVong).
  const TAI = 'hh.taiNghe', KEY = 'hh.micIos', CUA_MAY = /iphone|ipad/i, cho = ms => new Promise(r => setTimeout(r, ms));
  const ghi = t => { try { G.NhatKy && NhatKy.ghi('micro', t); } catch (_) {} try { G.logMic && logMic(t); } catch (_) {} };
  const nho = () => { try { return localStorage.getItem(KEY) || ''; } catch (_) { return ''; } };
  let tay = '';   // mic tự chọn trong lần mở trang này; chỉ mic của máy mới nhớ sang lần sau
  G.nhoMicIos = ten => { tay = ten || ''; try { localStorage.setItem(KEY, CUA_MAY.test(tay) ? tay : ''); } catch (_) {} };
  const ghim = () => tay || (CUA_MAY.test(nho()) ? nho() : '');
  const phien = t => { try { if (navigator.audioSession) navigator.audioSession.type = t; } catch (_) {} };
  const cacMic = async () => (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput' && d.deviceId && d.label);
  const coTai = async () => { const d = (await cacMic().catch(() => [])).find(d => !CUA_MAY.test(d.label)); if (d) try { localStorage.setItem(TAI, JSON.stringify({ ten: d.label, luc: Date.now() })); } catch (_) {} return d || null; };
  // Vừa dùng tai nghe trong 12 giờ qua: danh sách mic thiếu tai nghe thì vẫn đáng nối lại.
  G.vuaCoTaiNghe = () => { try { const t = JSON.parse(localStorage.getItem(TAI) || 'null'); return !!(IOS && t && Date.now() - t.luc < 432e5 && !ghim()); } catch (_) { return false; } };
  G.quenTaiNghe = () => { try { localStorage.removeItem(TAI); } catch (_) {} };
  G.moMicTaiNghe = async function (audio, dich) {
    const md = navigator.mediaDevices, xin = id => md.getUserMedia({ audio: id ? { ...audio, deviceId: { exact: id } } : audio });
    if (!IOS || !md.enumerateDevices) return xin();
    // Đang đổi đường tiếng thì iOS có lúc báo "No AVAudioSessionCaptureDevice device" (không phải bị chặn quyền): chờ rồi thử lại.
    const mo = async id => { for (let i = 0; ; i++) { try { return await xin(id); } catch (e) { if (i >= 2 || !/AVAudioSession/.test((e && e.message) || '')) throw e; await cho(700); } } };
    // Phiên 'playback' (chỉ phát) thì iOS từ chối mở mic: InvalidStateError (nhật ký Luyện cảm âm 14/12/2026).
    const ss = navigator.audioSession; if (ss && !['auto', 'play-and-record'].includes(ss.type)) phien('auto');
    const ten = dich || ghim();
    const dichDanh = async () => { const d = (await cacMic().catch(() => [])).find(d => d.label === ten); if (d) try { return await mo(d.deviceId); } catch (e) { if (e.name === 'NotAllowedError') throw e; } return null; };
    if (ten) { const s = await dichDanh(); if (s) return s; }
    const s = await mo();
    if (ten && s.getAudioTracks()[0].label !== ten) {   // lần đầu chưa có quyền thì tên mic còn trống, giờ mới tìm được
      if ((await cacMic().catch(() => [])).some(d => d.label === ten)) { s.getTracks().forEach(t => t.stop()); return await dichDanh() || mo(); }
    }
    // Mở mic xong iOS có thể còn để tiếng ở máy; đổi kiểu phiên một nhịp thì nó chọn lại (WebKit bug 282939, bình luận 6).
    if (ss && ss.type === 'auto' && !CUA_MAY.test(ghim())) { phien('play-and-record'); await cho(250); phien('auto'); }
    return s;
  };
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
    phien('playback');
    let phat = true;
    try { im.currentTime = 0; im.play().catch(() => { phat = false; }); } catch (_) { phat = false; }
    await cho(700);
    try { im.pause(); } catch (_) {}
    phien(cu === 'play-and-record' ? cu : 'auto');
    return phat;
  };
  // Đo thật: phát hai tiếng tít nhỏ rồi đo đúng hai tần số đó ở mic, so với lúc chưa phát. Trả về số dB mic nhận được so với mức
  // phát ra (loa ngoài gần mic thì cao, tai nghe thì rất thấp), hoặc null khi âm thanh chưa chạy nên chưa đo được.
  const NGUONG = -34, TIT = [1130, 2370], BIEN = 0.08;
  G.doVong = async function (s, ctx) {
    if (!ctx || ctx.state !== 'running') return null;
    const src = ctx.createMediaStreamSource(s), an = ctx.createAnalyser(), g = ctx.createGain(), b = new Float32Array(2048); an.fftSize = 2048; src.connect(an);
    const muc = f => { an.getFloatTimeDomainData(b); const w = 2 * Math.PI * f / ctx.sampleRate; let x = 0, y = 0, n = b.length; for (let i = 0; i < n; i++) { const h = b[i] * (1 - Math.cos(2 * Math.PI * i / n)); x += h * Math.cos(w * i); y += h * Math.sin(w * i); } return 2 * Math.hypot(x, y) / n; };
    const nghe = async (f, ms) => { let m = 0; for (const t = performance.now(); performance.now() - t < ms;) { await cho(25); m = Math.max(m, muc(f)); } return m; };
    const kq = [];
    try {
      await cho(150);
      for (const f of TIT) {
        const nen = await nghe(f, 180), o = ctx.createOscillator(), t = ctx.currentTime + 0.02; o.frequency.value = f; g.connect(ctx.destination);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(BIEN, t + 0.02); g.gain.setValueAtTime(BIEN, t + 0.16); g.gain.linearRampToValueAtTime(0, t + 0.2);
        o.connect(g); o.start(t); o.stop(t + 0.22);
        kq.push(Math.max(1e-6, await nghe(f, 420) - nen));
      }
    } finally { try { src.disconnect(); g.disconnect(); } catch (_) {} }
    if (ctx.state !== 'running') return null;
    return 20 * Math.log10(Math.min(...kq) / BIEN);   // lấy số nhỏ: giọng hát tình cờ trùng một tần số thì không bị tính nhầm
  };
  let daThua = false;   // đã thử mà iOS không chịu: thôi, chờ cú chạm (G.tuyenLech)
  G.tuyenLech = false;
  G.tiengOk = null;     // true: đã đo, mic không nghe thấy tiếng app phát (không hú); false: tiếng đang ra loa; null: chưa đo được
  G.taiNgheMoi = () => { daThua = false; G.tuyenLech = false; };
  // do_: true = đo khi có (hoặc vừa dùng) tai nghe, 'ep' = đo luôn (người dùng bấm bật nghe giọng), bỏ trống = chỉ xem tên mic.
  // Gọi sau khi mở mic và có AudioContext, TRƯỚC khi nối mic hay bắt đầu thu. Đeo tai nghe mà mic vẫn là của máy, hoặc (do = true)
  // đo thấy tiếng ra loa, thì nối lại kiểu Nghe lại rồi mở lại mic; lần cuối mới đòi đích danh. Trả về luồng mic dùng được.
  G.giuMicTaiNghe = async function (s, audio, ctx, con, do_) {
    con = con || (() => true); G.tiengOk = null; G.tuyenLech = false;
    if (!IOS) return s;
    if (ctx) { ctx.resume().catch(() => {}); for (let i = 0; i < 12 && ctx.state !== 'running' && con(); i++) await cho(50); }
    for (let i = 0; con(); i++) {
      await cho(350);
      const tai = await coTai(), ten = s.getAudioTracks()[0].label, can = !ghim() && (tai || G.vuaCoTaiNghe());
      let vong = null; if ((do_ === 'ep' || (do_ && can)) && con()) vong = await G.doVong(s, ctx).catch(e => { ghi('Đo đường tiếng lỗi: ' + e.message); return null; });
      G.tiengOk = vong == null ? null : vong < NGUONG;
      if (do_ || can) ghi(`Kiểm đường tiếng lần ${i + 1}: mic "${ten}" · ` + (vong == null ? 'chưa đo tiếng' : `mic nghe thấy tiếng app ${vong.toFixed(0)} dB → ${G.tiengOk ? 'không ra loa' : 'đang ra loa'}`));
      if (!can || (!CUA_MAY.test(ten) && G.tiengOk !== false)) { if (can) daThua = false; break; }
      if (!con()) break;
      if (i >= 2 || daThua) { if (daThua && !tai) G.quenTaiNghe(); G.tuyenLech = !daThua; daThua = true; break; }
      s.getTracks().forEach(t => t.stop());
      if (!await G.keoTuyen()) ghi('Chưa được phát đoạn im lặng (cần cú chạm)');
      s = await G.moMicTaiNghe(audio, i === 1 && tai ? tai.label : '');
    }
    return s;
  };
})(window);
