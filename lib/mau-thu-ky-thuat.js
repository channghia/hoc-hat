// Bộ mẫu có nhãn để kiểm tra lib/nhan-dien-ky-thuat.js.
// Mỗi mẫu là tiếng hát tổng hợp (nguồn hoạ âm + đỉnh cộng hưởng nguyên âm "a" + rung nhẹ tự nhiên),
// biết trước kỹ thuật nào có mặt (can) và kỹ thuật nào không được báo (khong).

const SR = 16000;

// Bộ sinh số ngẫu nhiên cố định để kết quả lặp lại được
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// Đỉnh cộng hưởng nguyên âm "a": F1 750, F2 1200, F3 2600 Hz (và 3000 Hz cho tiếng vang ca sĩ)
function formant(f, ring) {
  const pk = (c, bw, g) => g / (1 + ((f - c) / bw) ** 2);
  return 0.15 + pk(750, 120, 1) + pk(1200, 150, 0.7) + pk(2600, 250, 0.35) + pk(3000, 300, ring);
}

// Hát một chuỗi đoạn. Mỗi đoạn: { d: giây, m: số MIDI hoặc hàm (t) => MIDI, 0 = lặng,
//   kieu: 'nguc' | 'belt' | 'pha' | 'gio' | 'hoi', to: dB so với mức chuẩn, vib: {toc, rong} (rong = cent biên độ) }
export function hat(segs, opt = {}) {
  const r = rng(opt.seed || 7), tot = segs.reduce((a, s) => a + s.d, 0) + 0.3;
  const x = new Float32Array(Math.ceil(tot * SR));
  let ph = 0, i = 0, drift = 0;
  for (const s of segs) {
    const n = Math.round(s.d * SR), kieu = s.kieu || 'nguc';
    const tilt = { nguc: 1.2, belt: 0.7, pha: 1.5, gio: 3.2, hoi: 2.2 }[kieu];
    const ring = { nguc: 0.25, belt: 0.6, pha: 0.2, gio: 0.02, hoi: 0.05 }[kieu];
    const h1boost = kieu === 'gio' ? 2.5 : kieu === 'hoi' ? 1.6 : 1;
    const noiseAmt = kieu === 'hoi' ? 0.12 : kieu === 'gio' ? 0.08 : 0.01;
    const baseAmp = 0.25 * 10 ** (((s.to || 0) + (kieu === 'belt' ? 3 : kieu === 'gio' || kieu === 'hoi' ? -8 : 0)) / 20);
    let lp = 0;
    for (let k = 0; k < n; k++, i++) {
      const t = k / SR, m0 = typeof s.m === 'function' ? s.m(t) : s.m;
      if (!m0) { ph = 0; x[i] = (r() - 0.5) * 0.002; continue; }
      if (k % 160 === 0) drift = drift * 0.9 + (r() - 0.5) * 0.04; // trôi nhẹ vài cent
      const vib = s.vib && t > (s.vib.tre || 0.12) ? s.vib.rong / 100 * Math.sin(2 * Math.PI * s.vib.toc * t) : 0;
      const f = 440 * 2 ** ((m0 + vib + drift - 69) / 12);
      ph += 2 * Math.PI * f / SR;
      let v = 0;
      for (let h = 1; h * f < 7600 && h <= 40; h++) v += (h === 1 ? h1boost : 1) * formant(h * f, ring) * Math.sin(h * ph) / h ** tilt;
      lp = lp * 0.6 + (r() - 0.5) * 0.4; // tiếng hơi
      const env = Math.min(1, t / 0.03, (s.d - t) / 0.04) * (s.env ? s.env(t / s.d) : 1);
      x[i] = baseAmp * env * (v + noiseAmt * ((r() - 0.5) - lp) * 3);
    }
  }
  return x;
}

// Nhạc nền giả: hợp âm Đô trưởng tiếng răng cưa, trống nhẹ, trộn vào giọng
export function tronNhacNen(x, db = -12) {
  const y = Float32Array.from(x), g = 10 ** (db / 20) * 0.25, chords = [[48, 52, 55], [45, 48, 52], [41, 45, 48], [43, 47, 50]];
  for (let i = 0; i < y.length; i++) {
    const t = i / SR, ch = chords[Math.floor(t / 2) % 4];
    let v = 0; for (const m of ch) { const f = 440 * 2 ** ((m - 69) / 12); v += ((t * f) % 1 - 0.5) * 0.5; }
    const beat = t % 0.5, kick = beat < 0.08 ? Math.sin(2 * Math.PI * 60 * beat) * (1 - beat / 0.08) : 0;
    y[i] += g * (v + kick * 1.5);
  }
  return y;
}

const lang = d => ({ d, m: 0 });
const truot = (a, b, d) => t => a + (b - a) * Math.min(1, t / d);

// Danh sách mẫu. Giọng nam (nốt quanh Đô3–Sol4) trừ khi ghi khác.
export const MAU = [
  { id: 'vib-55', ten: 'Rung 5,5 lần/giây, ±50 cent', can: ['vib'], khong: ['straight'], kiem: { toc: [5, 6], rong: [30, 75] },
    segs: [lang(0.3), { d: 2.5, m: 57, vib: { toc: 5.5, rong: 50 } }, lang(0.3)] },
  { id: 'vib-45-rong', ten: 'Rung chậm rộng 4,5 lần/giây, ±100 cent (kiểu cổ điển)', can: ['vib'], kiem: { toc: [4, 5.2], rong: [60, 140] },
    segs: [lang(0.3), { d: 3, m: 55, vib: { toc: 4.5, rong: 100 } }, lang(0.3)] },
  { id: 'vib-7-hep', ten: 'Rung nhanh hẹp 7 lần/giây, ±25 cent (kiểu pop)', can: ['vib'], kiem: { toc: [6.3, 7.7] },
    segs: [lang(0.3), { d: 2.5, m: 60, vib: { toc: 7, rong: 25 } }, lang(0.3)] },
  { id: 'vib-tre', ten: 'Ngân thẳng 1 giây rồi mới rung', can: ['vibLate'], khong: ['straight'],
    segs: [lang(0.3), { d: 3, m: 57, vib: { toc: 5.5, rong: 50, tre: 1.1 } }, lang(0.3)] },
  { id: 'thang', ten: 'Ngân thẳng 2 giây', can: ['straight', 'longNote'], khong: ['vib', 'vibLate', 'scoop', 'fall'],
    segs: [lang(0.3), { d: 2.2, m: 59 }, lang(0.3)] },
  { id: 'chao', ten: 'Ngân bị chao chậm 2 lần/giây (không phải rung)', can: [], khong: ['vib', 'vibLate', 'run', 'turn'],
    segs: [lang(0.3), { d: 2.5, m: t => 57 + 0.4 * Math.sin(2 * Math.PI * 2 * t) }, lang(0.3)] },
  { id: 'run-9', ten: 'Luyến nhanh 9 nốt (run)', can: ['run'], khong: ['vib', 'slide'],
    segs: [lang(0.3), ...[57, 59, 60, 62, 64, 62, 60, 59, 57].map(m => ({ d: 0.13, m })), { d: 0.7, m: 57 }, lang(0.3)] },
  { id: 'run-nhanh', ten: 'Luyến rất nhanh 7 nốt, 0,09 giây mỗi nốt', can: ['run'],
    segs: [lang(0.3), ...[64, 62, 60, 62, 60, 59, 57].map(m => ({ d: 0.09, m })), { d: 0.6, m: 55 }, lang(0.3)] },
  { id: 'lay', ten: 'Láy quanh nốt (lên, về, xuống, về)', can: ['turn'], khong: ['run'],
    segs: [lang(0.3), { d: 0.4, m: 60 }, { d: 0.14, m: 62 }, { d: 0.14, m: 60 }, { d: 0.14, m: 59 }, { d: 0.8, m: 60 }, lang(0.3)] },
  { id: 'vuot', ten: 'Vuốt từ dưới 2 nửa cung vào nốt', can: ['scoop'], khong: ['fall', 'slide'],
    segs: [lang(0.3), { d: 1.2, m: t => t < 0.15 ? 58 + 2 * t / 0.15 : 60 }, lang(0.3)] },
  { id: 'truot', ten: 'Trượt liền quãng 5 giữa hai nốt (portamento)', can: ['slide'], khong: ['run', 'leap'],
    segs: [lang(0.3), { d: 0.6, m: 55 }, { d: 0.25, m: truot(55, 62, 0.25) }, { d: 0.8, m: 62 }, lang(0.3)] },
  { id: 'buong', ten: 'Buông xuống 4 nửa cung cuối câu', can: ['fall'], khong: ['scoop'],
    segs: [lang(0.3), { d: 1, m: 60 }, { d: 0.3, m: truot(60, 56, 0.3), env: u => 1 - 0.6 * u }, lang(0.3)] },
  { id: 'nhay', ten: 'Nhảy quãng 8 (không trượt)', can: ['leap'], khong: ['slide', 'run'],
    segs: [lang(0.3), { d: 0.6, m: 55 }, lang(0.08), { d: 0.8, m: 67 }, lang(0.3)] },
  { id: 'ngat', ten: 'Ngắt tiếng "ha ha ha ha ha"', can: ['stacc'], khong: ['run', 'vib'],
    segs: [lang(0.3), ...[0, 1, 2, 3, 4].flatMap(k => [{ d: 0.14, m: [57, 60, 64, 60, 57][k] }, lang(0.12)]), lang(0.3)] },
  { id: 'cau-dai', ten: 'Câu dài 8 giây không lấy hơi', can: ['longPhrase'],
    segs: [lang(0.3), ...[57, 59, 60, 62, 60, 59, 57, 55].map(m => ({ d: 1, m })), lang(0.3)] },
  { id: 'messa', ten: 'Nhỏ – to – nhỏ trên một nốt', can: ['cresc'],
    segs: [lang(0.3), { d: 3, m: 57, env: u => 0.25 + 0.75 * Math.sin(Math.PI * u) }, lang(0.3)] },
  { id: 'belt', ten: 'Nốt cao giọng ngực mạnh (belting) Sol4', giong: 'nam', sach: true, can: ['belt'], khong: ['head'],
    segs: [lang(0.3), { d: 0.8, m: 60 }, { d: 1.5, m: 67, kieu: 'belt' }, lang(0.3)] },
  { id: 'gio', ten: 'Nốt cao giọng gió (falsetto) Sol4', giong: 'nam', sach: true, can: ['head'], khong: ['belt'],
    segs: [lang(0.3), { d: 0.8, m: 60 }, { d: 1.5, m: 67, kieu: 'gio' }, lang(0.3)] },
  { id: 'pha', ten: 'Nốt cao giọng pha (mix) Sol4', giong: 'nam', sach: true, can: ['mix'], khong: ['belt', 'head'],
    segs: [lang(0.3), { d: 0.8, m: 60 }, { d: 1.5, m: 67, kieu: 'pha' }, lang(0.3)] },
  { id: 'hoi', ten: 'Hát nhiều hơi, nhỏ (breathy)', giong: 'nam', sach: true, can: ['breathy'], khong: ['belt'],
    segs: [lang(0.3), { d: 1.2, m: 57 }, lang(0.2), { d: 1.5, m: 55, kieu: 'hoi', to: -4 }, lang(0.3)] },
  { id: 'nu-vib', ten: 'Giọng nữ: rung ở La4', giong: 'nu', can: ['vib'], kiem: { toc: [5, 6.5] },
    segs: [lang(0.3), { d: 2.5, m: 69, vib: { toc: 5.8, rong: 45 } }, lang(0.3)] },
  { id: 'nu-run', ten: 'Giọng nữ: luyến 6 nốt quanh Rê5', giong: 'nu', can: ['run'],
    segs: [lang(0.3), ...[74, 72, 71, 69, 71, 72].map(m => ({ d: 0.12, m })), { d: 0.7, m: 74 }, lang(0.3)] }
];

// Mẫu có nhạc nền: cùng nội dung, trộn nhạc ở -12 dB (mức giọng nổi trên nhạc thường gặp), phân tích không tách giọng (chỉ các kỹ thuật dựa trên cao độ)
export const MAU_NHAC = ['vib-55', 'thang', 'run-9', 'truot', 'nhay', 'buong'].map(id => {
  const m = MAU.find(q => q.id === id);
  return Object.assign({}, m, { id: id + '+nhac', ten: m.ten + ' (có nhạc nền)', nhac: true });
});

// (Chưa có 'hoi': hát hơi nhỏ trong phòng ồn hiện chưa nhận được, đây là giới hạn đã biết.)
// Mẫu thu bằng điện thoại trong phòng: thêm tiếng ồn nền khoảng 30 dB dưới giọng, và nhỏ đi 12 dB
export const MAU_ON = ['vib-7-hep', 'thang', 'run-nhanh', 'lay', 'vuot', 'belt', 'gio', 'pha'].map(id => {
  const m = MAU.find(q => q.id === id);
  return Object.assign({}, m, { id: id + '+on', ten: m.ten + ' (phòng ồn, thu nhỏ)', on: true });
});

export function taoMau(m) {
  let x = hat(m.segs, { seed: m.id.length * 31 });
  if (m.nhac) x = tronNhacNen(x);
  if (m.on) { const r = rng(99); let b = 0; for (let i = 0; i < x.length; i++) { b = 0.97 * b + (r() - 0.5) * 0.02; x[i] = x[i] * 0.25 + b * 0.25 + (r() - 0.5) * 0.0015; } }
  return x;
}
export { SR };

// Chấm một mẫu: trả về { dat, thieu[], thua[], chiTiet }
export function cham(m, kq) {
  const co = new Set(kq.ev.map(e => e.k));
  const thieu = (m.can || []).filter(k => !co.has(k)), thua = (m.khong || []).filter(k => co.has(k));
  const sai = [];
  if (m.kiem) {
    const v = kq.ev.filter(e => e.k === 'vib' || e.k === 'vibLate');
    if (v.length) {
      const toc = v[0].toc, rong = v[0].rong;
      if (m.kiem.toc && (toc < m.kiem.toc[0] || toc > m.kiem.toc[1])) sai.push(`tốc độ rung ${toc} ngoài ${m.kiem.toc.join('–')}`);
      if (m.kiem.rong && (rong < m.kiem.rong[0] || rong > m.kiem.rong[1])) sai.push(`độ rộng rung ${rong} ngoài ${m.kiem.rong.join('–')}`);
    }
  }
  return { dat: !thieu.length && !thua.length && !sai.length, thieu, thua, sai, co: [...co] };
}
