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
      RaLoa: 'Chưa chắc tiếng ra tai nghe nên chưa bật nghe giọng, để tránh hú. Vào trang Thu âm, bấm nút 🎧 Nghe giọng một lần, app sẽ nhớ cách nối cho các trang khác.',
      CanHoi: 'Trả lời câu hỏi ở dòng thông báo trên trang để app biết tiếng có ra tai nghe không.',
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
  // iPhone/iPad: vừa vào trang, iOS để cả mic lẫn loa ở máy dù đang cắm tai nghe (WebKit bug 282939). Để iOS tự chọn cũng không được:
  // nhật ký iPhone 1/1/2027 21:19 đo thấy tiếng vẫn ra loa. Cách từng chạy được (21:06:24): chạm, tắt mic, phát tiếng, mở lại đích danh
  // mic tai nghe và phát qua thẻ audio đặt đích danh loa tai nghe. Tên thiết bị không cho biết tiếng thật đi đâu, nên app đo bằng tiếng
  // tít, chưa chắc thì hỏi người dùng nghe ở đâu rồi nhớ cách đó (trang Thu âm, CACH_NOI).
  const TAI = 'hh.taiNghe', KEY = 'hh.micIos', CUA_MAY = /iphone|ipad/i, cho = ms => new Promise(r => setTimeout(r, ms));
  const ghi = t => { try { G.NhatKy && NhatKy.ghi('micro', t); } catch (_) {} try { G.logMic && logMic(t); } catch (_) {} };
  const nho = () => { try { return localStorage.getItem(KEY) || ''; } catch (_) { return ''; } };
  let idRa = '';  // loa cùng tên với mic tai nghe
  let tay = '';   // mic tự chọn trong lần mở trang này; chỉ mic của máy mới nhớ sang lần sau
  G.nhoMicIos = ten => { tay = ten || ''; try { localStorage.setItem(KEY, CUA_MAY.test(tay) ? tay : ''); } catch (_) {} };
  const ghim = () => CUA_MAY.test(tay) ? tay : !tay && CUA_MAY.test(nho()) ? nho() : '';   // chỉ tính khi tự chọn mic của máy
  const phien = t => { try { if (navigator.audioSession) navigator.audioSession.type = t; } catch (_) {} };
  const cacMic = async () => (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput' && d.deviceId && d.label);
  const coTai = G.coTaiNghe = async () => { const ds = await navigator.mediaDevices.enumerateDevices().catch(() => []), d = ds.find(d => d.kind === 'audioinput' && d.deviceId && d.label && !CUA_MAY.test(d.label)), r = d && ds.find(x => x.kind === 'audiooutput' && x.label === d.label); idRa = r ? r.deviceId : ''; if (d) try { localStorage.setItem(TAI, JSON.stringify({ ten: d.label, luc: Date.now() })); } catch (_) {} return d || null; };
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
    return s;
  };
  // Làm đúng việc Nghe lại vẫn làm (lần duy nhất giữ được tai nghe trong nhật ký iPhone 1/1/2027 21:06:24): khi KHÔNG còn mic nào mở,
  // chuyển sang phiên chỉ phát và phát tiếng (rất nhỏ, không phải im lặng), để iOS đưa tiếng sang tai nghe, rồi mới mở lại mic.
  // iOS chỉ cho thẻ audio phát sau một cú chạm. Chạm lần đầu ở bất kỳ đâu thì mở khoá thẻ này, về sau app tự nối lại được.
  let im = null, daMoKhoa = false;
  const the = () => {
    if (im) return im;
    const sr = 8000, n = sr * 6, b = new DataView(new ArrayBuffer(44 + n * 2)), chu = (o, t) => [...t].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
    chu(0, 'RIFF'); b.setUint32(4, 36 + n * 2, true); chu(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
    b.setUint32(24, sr, true); b.setUint32(28, sr * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); chu(36, 'data'); b.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) b.setInt16(44 + i * 2, 100 * Math.sin(2 * Math.PI * 220 * i / sr), true);   // khoảng -50 dB
    im = new Audio(URL.createObjectURL(new Blob([b.buffer], { type: 'audio/wav' }))); im.khongTinh = true; return im;
  };
  let dangKeo = false;
  if (IOS) document.addEventListener('click', () => {
    if (daMoKhoa || dangKeo) return;
    try { const a = the(); a.play().then(() => { daMoKhoa = true; if (!dangKeo) a.pause(); }, () => {}); } catch (_) {}
  }, { capture: true });
  // Đường ra 'dich': tiếng đi qua một thẻ audio đặt đích danh loa tai nghe. setSinkId phải gọi ngay trong cú chạm.
  let R = null;
  G.chuanRa = async function (ctx) {
    if (!IOS || !ctx || !idRa || !HTMLMediaElement.prototype.setSinkId) return false;
    if (!R || R.ctx !== ctx) {
      const vao = ctx.createGain(), d = ctx.createMediaStreamDestination(), el = new Audio(); vao.connect(d); el.setAttribute('playsinline', ''); el.khongTinh = true; el.srcObject = d.stream;
      R = { ctx, vao, el, id: '' };
      el.onpause = () => setTimeout(() => { if (R && R.el === el && el.paused) el.play().catch(() => {}); }, 200);
    }
    const r = R, id = idRa;
    try {
      const a = r.id === id ? null : r.el.setSinkId(id), b = r.el.paused ? r.el.play() : null;
      await a; r.id = id; await b; return true;
    } catch (e) { ghi('Chọn loa tai nghe lỗi: ' + (e.name || '') + ' ' + (e.message || '')); return false; }
  };
  G.duongRa = (kieu, ctx) => kieu === 'dich' && R && R.ctx === ctx && R.id ? R.vao : ctx.destination;
  G.keoTuyen = async function (ms) {
    const ss = navigator.audioSession, cu = ss && ss.type, a = the(); dangKeo = true;
    try {
      phien('playback');
      try { a.currentTime = 0; } catch (_) {}
      const phat = await Promise.race([a.play().then(() => true, () => false), cho(1500).then(() => false)]);
      if (phat) { daMoKhoa = true; await cho(ms || 1200); }
      return phat;
    } finally { dangKeo = false; try { a.pause(); } catch (_) {} phien(cu === 'play-and-record' ? cu : 'auto'); }
  };
  // Đo thật: phát hai tiếng tít nhỏ rồi đo đúng hai tần số đó ở mic, so với lúc chưa phát. Trả về số dB mic nhận được so với mức
  // phát ra (loa ngoài gần mic thì cao, tai nghe thì rất thấp), hoặc null khi âm thanh chưa chạy nên chưa đo được.
  const NGUONG = -34, TIT = [1130, 2370], BIEN = 0.08;
  G.doVong = async function (s, ctx, ra) {
    if (!ctx || ctx.state !== 'running') return null;
    const src = ctx.createMediaStreamSource(s), an = ctx.createAnalyser(), g = ctx.createGain(), b = new Float32Array(2048); an.fftSize = 2048; src.connect(an);
    const muc = f => { an.getFloatTimeDomainData(b); const w = 2 * Math.PI * f / ctx.sampleRate; let x = 0, y = 0, n = b.length; for (let i = 0; i < n; i++) { const h = b[i] * (1 - Math.cos(2 * Math.PI * i / n)); x += h * Math.cos(w * i); y += h * Math.sin(w * i); } return 2 * Math.hypot(x, y) / n; };
    const nghe = async (f, ms) => { let m = 0; for (const t = performance.now(); performance.now() - t < ms;) { await cho(25); m = Math.max(m, muc(f)); } return m; };
    const kq = [];
    try {
      await cho(150);
      for (const f of TIT) {
        const nen = await nghe(f, 180), o = ctx.createOscillator(), t = ctx.currentTime + 0.02; o.frequency.value = f; g.connect(ra || ctx.destination);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(BIEN, t + 0.02); g.gain.setValueAtTime(BIEN, t + 0.16); g.gain.linearRampToValueAtTime(0, t + 0.2);
        o.connect(g); o.start(t); o.stop(t + 0.22);
        kq.push(Math.max(1e-6, await nghe(f, 420) - nen));
      }
    } finally { try { src.disconnect(); g.disconnect(); } catch (_) {} }
    if (ctx.state !== 'running') return null;
    return 20 * Math.log10(Math.min(...kq) / BIEN);   // lấy số nhỏ: giọng hát tình cờ trùng một tần số thì không bị tính nhầm
  };
  // Ba tiếng tít rõ để người dùng nghe xem phát ở đâu.
  G.titHoi = async function (ctx, ra) {
    for (let i = 0; i < 3; i++) {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + 0.05 + i * 0.35; o.frequency.value = 880; o.connect(g); g.connect(ra || ctx.destination);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.2, t + 0.02); g.gain.setValueAtTime(0.2, t + 0.18); g.gain.linearRampToValueAtTime(0, t + 0.22); o.start(t); o.stop(t + 0.25);
    }
    await cho(1150);
  };
  // Các cách nối. keo: số ms phát tiếng lúc mic tắt. mic: 'dich' = đích danh tai nghe, 'iphone' = đích danh mic của máy, 'may' = iOS chọn.
  // ra: 'dich' = đích danh loa tai nghe, 'may' = iOS chọn. Người dùng ưu tiên tiếng RA tai nghe, mic tính sau (1/1/2027),
  // nên có cả cách dùng mic của máy. Cách 1–2 và 3–4 dùng chung một lần mở mic, chỉ khác đường ra.
  G.CACH_NOI = [{ keo: 1500, mic: 'dich', ra: 'dich' }, { keo: 1500, mic: 'dich', ra: 'may' }, { keo: 1500, mic: 'iphone', ra: 'dich' }, { keo: 1500, mic: 'iphone', ra: 'may' },
    { keo: 1500, mic: 'may', ra: 'dich' }, { keo: 4500, mic: 'dich', ra: 'dich' }];
  const NHO = 'hh.cachNoi';
  G.cachNho = () => { try { const c = JSON.parse(localStorage.getItem(NHO) || 'null'); return c && G.CACH_NOI[c.i] && c.tai === (JSON.parse(localStorage.getItem(TAI) || '{}').ten) ? c : null; } catch (_) { return null; } };
  G.nhoCach = (i, muc) => { try { localStorage.setItem(NHO, JSON.stringify({ i, muc, tai: JSON.parse(localStorage.getItem(TAI) || '{}').ten })); } catch (_) {} };
  const ten = s => s.getAudioTracks()[0].label;
  const choChay = async ctx => { ctx.resume().catch(() => {}); for (let i = 0; i < 12 && ctx.state !== 'running'; i++) await cho(50); };
  // Nối theo cách thứ i. s: luồng mic đang mở (sẽ tắt). keo = false khi vừa Nghe lại xong, tức là đã phát tiếng lúc mic tắt rồi.
  // muc: dB mic nghe thấy tiếng app. ok: mức đủ nhỏ, hoặc không lớn hơn mức người dùng từng xác nhận "nghe ở tai nghe".
  G.noiTai = async function (i, audio, ctx, s, keo) {
    const k = G.CACH_NOI[i], nho = G.cachNho(), tai = await coTai();
    if (s) s.getTracks().forEach(t => t.stop());
    if (keo !== false && k.keo && !await G.keoTuyen(k.keo)) ghi('iPhone chưa cho phát tiếng để nối tai nghe');
    s = await G.moMicTaiNghe(audio, k.mic === 'dich' && tai ? tai.label : k.mic === 'iphone' ? ((await cacMic().catch(() => [])).find(d => CUA_MAY.test(d.label)) || {}).label || '' : '');
    await choChay(ctx); await cho(400); await coTai();
    return G.doCach(i, s, ctx, nho);
  };
  G.doCach = async function (i, s, ctx, nho) {
    const k = G.CACH_NOI[i], ra = G.duongRa(k.ra, ctx), muc = await G.doVong(s, ctx, ra).catch(() => null);
    const ok = muc != null && (muc < NGUONG || !!(nho && nho.i === i && nho.muc != null && muc <= nho.muc + 5));
    ghi(`Cách nối ${i + 1}: phát trước ${k.keo} ms · mic ${({ dich: 'đích danh tai nghe', iphone: 'đích danh iPhone', may: 'iOS chọn' })[k.mic]} · loa ${ra === ctx.destination ? (k.ra === 'dich' ? 'đích danh KHÔNG đặt được' : 'iOS chọn') : 'đích danh'} → mic đang là "${ten(s)}" · nghe thấy tiếng app ${muc == null ? 'chưa đo được' : muc.toFixed(0) + ' dB'} → ${ok ? 'đạt' : 'chưa chắc'}`);
    return { i, s, ra, muc, ok };
  };
  // Đo độ trễ thật của đường nghe giọng: phát ba tiếng chuýt rất ngắn đúng giờ của AudioContext rồi tìm chúng trong tiếng mic thu về.
  // Thời gian đi hết vòng app → tai nghe → mic → app cũng là thời gian giọng bạn đi mic → app → tai nghe. Số trình duyệt báo
  // (baseLatency, outputLatency) không tính bộ đệm của thẻ audio nên thấp hơn nhiều. Trả { ms, muc } hoặc null khi không nghe rõ.
  const DAI = 0.06, LUC = [0.1, 0.4, 0.77], XA = 0.7, F0 = 900, F1 = 3400;
  const ghiMau = `registerProcessor('hh-ghi', class extends AudioWorkletProcessor {
    constructor(o) { super(); this.b = new Float32Array(o.processorOptions.n); this.i = 0; this.t = currentFrame; }
    process(v) { const x = v[0][0]; if (x) this.b.set(x.subarray(0, Math.max(0, this.b.length - this.i)), Math.min(this.i, this.b.length)); this.i += 128;
      if (this.i < this.b.length) return true; if (!this.x) { this.x = 1; this.port.postMessage({ b: this.b, t: this.t }); } return false; } })`;
  G.doTre = async function (s, ctx, ra) {
    if (!ctx || ctx.state !== 'running' || !ctx.audioWorklet) return null;
    if (!ctx.hhGhi) ctx.hhGhi = ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([ghiMau], { type: 'text/javascript' })));
    await ctx.hhGhi;
    const sr = ctx.sampleRate, giay = LUC[2] + DAI + XA + 0.1, src = ctx.createMediaStreamSource(s), cam = ctx.createGain(), g = ctx.createGain();
    const w = new AudioWorkletNode(ctx, 'hh-ghi', { processorOptions: { n: Math.ceil(giay * sr) } }), xong = new Promise(r => { w.port.onmessage = e => r(e.data); });
    const n = Math.round(DAI * sr), mau = ctx.createBuffer(1, n, sr), m = mau.getChannelData(0);
    for (let i = 0; i < n; i++) { const t = i / sr; m[i] = 0.2 * Math.sin(2 * Math.PI * (F0 * t + (F1 - F0) * t * t / (2 * DAI))) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n)); }
    let d;
    const t0 = ctx.currentTime;
    try {
      cam.gain.value = 0; src.connect(w); w.connect(cam); cam.connect(ctx.destination); g.connect(ra);
      for (const t of LUC) { const o = ctx.createBufferSource(); o.buffer = mau; o.connect(g); o.start(t0 + t); }
      d = await Promise.race([xong, cho(giay * 1000 + 1500).then(() => null)]);
    } finally { try { src.disconnect(); w.disconnect(); cam.disconnect(); g.disconnect(); } catch (_) {} }
    if (!d) return null;
    // Gộp 4 mẫu thành 1 cho nhẹ máy, rồi trượt tiếng mẫu trên tiếng thu. Ba lần phát cách nhau không đều nên chỉ độ trễ đúng mới cộng dồn.
    const gop = (x, L) => { const y = new Float32Array(L); for (let i = 0; i < L; i++) y[i] = ((x[i * 4] || 0) + (x[i * 4 + 1] || 0) + (x[i * 4 + 2] || 0) + (x[i * 4 + 3] || 0)) / 4; return y; };
    const sg = sr / 4, a = gop(m, Math.floor(n / 4)), y = gop(d.b, Math.floor(d.b.length / 4)), dau = LUC.map(t => Math.round((t0 + t - d.t / sr) * sg)), L = Math.round(XA * sg);
    let nl = 0; for (const v of a) nl += v * v;
    const c = new Float32Array(L); let dinh = 0, o = 0, bp = 0;
    const tq = k => { let z = 0; for (let i = 0; i < a.length; i++) z += a[i] * (y[k + i] || 0); return z / nl; };
    for (let i = 0; i < L; i++) { for (const k of dau) c[i] += tq(k + i) / 3; bp += c[i] * c[i]; if (Math.abs(c[i]) > dinh) { dinh = Math.abs(c[i]); o = i; } }
    const ro = dinh / Math.sqrt(bp / L), W = Math.round(0.015 * sg);   // cho mỗi tiếng xê dịch 15 ms, phòng máy bận làm hụt tiếng
    const deu = dau.filter(k => { for (let i = Math.max(0, o - W); i <= o + W; i++) if (Math.abs(tq(k + i)) > dinh * 0.5) return true; return false; }).length;
    return ro > 6 && deu >= 2 ? { ms: Math.round(o / sg * 1000), muc: 20 * Math.log10(dinh) } : null;
  };
  // Loa đích danh đi qua một thẻ audio, có thêm bộ đệm nên trễ. Khi đã nối xong, iPhone thường đưa luôn cả tiếng đi thẳng ra tai nghe.
  // Chỉ chuyển sang đường thẳng khi mic nghe thấy nó ở mức gần bằng đường đang chạy (ra loa thì to hơn khoảng 20 dB, bị câm thì không thấy),
  // mức đó đủ nhỏ để chắc không phải loa (dưới NGUONG), và nó nhanh hơn thật. Không chắc thì giữ nguyên. Thẻ audio vẫn để chạy (im lặng) cho iPhone giữ loa tai nghe.
  const doLai = async (...a) => await G.doTre(...a) || G.doTre(...a);   // tiếng ồn bất chợt làm hỏng một lần đo thì đo lại
  G.duongNhanh = async function (k, ctx) {
    k.tre = null;
    try {
      const a = await doLai(k.s, ctx, k.ra); k.tre = a && a.ms; let chu = a ? `${a.ms} ms (${a.muc.toFixed(0)} dB)` : 'không đo được';
      if (k.ra !== ctx.destination) {
        const b = a && await doLai(k.s, ctx, ctx.destination), cung = b && a.muc < NGUONG && Math.abs(b.muc - a.muc) <= 8, nhanh = cung && b.ms <= a.ms - 10;
        chu = `qua thẻ audio ${chu} · đi thẳng ${b ? `${b.ms} ms (${b.muc.toFixed(0)} dB)` : a ? 'không nghe thấy' : 'không thử'} → ${nhanh ? 'chuyển sang đi thẳng' : 'giữ thẻ audio' + (b && !cung ? ', vì chưa chắc đường thẳng ra tai nghe' : '')}`;
        if (nhanh) { k.ra = ctx.destination; k.tre = b.ms; }
      }
      ghi('Độ trễ nghe giọng đo thật: ' + chu);
    } catch (e) { ghi('Đo độ trễ lỗi: ' + (e.name || '') + ' ' + (e.message || '')); }
    return k;
  };
  // Cho các trang chỉ cần thu (Phát âm, luyện tập): mic đang là của máy thì nối lại một lần rồi dùng, không đo tiếng, không bắt chờ lâu.
  let daThua = false;
  G.giuMicTaiNghe = async function (s, audio, ctx) {
    if (!IOS) return s;
    if (ctx) await choChay(ctx);
    await cho(350);
    const tai = await coTai();
    if (!tai || ghim() || !CUA_MAY.test(ten(s)) || daThua || !daMoKhoa) return s;
    s.getTracks().forEach(t => t.stop());
    await G.keoTuyen(); s = await G.moMicTaiNghe(audio, tai.label); await cho(300);
    daThua = CUA_MAY.test(ten(s)); ghi(`Nối lại tai nghe: mic đang là "${ten(s)}"`);
    return s;
  };
  G.chonMicMay = () => !!ghim();
})(window);
