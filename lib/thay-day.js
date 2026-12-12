// "Thầy dạy hát": nghe bản hát, chẩn đoán lỗi chính, giảng ngắn, giao bài, chấm lại, theo dõi tiến bộ.
// Chỉ có logic, không đụng giao diện. Đầu vào là kết quả phanTich() của lib/nhan-dien-ky-thuat.js.
// Không có giai điệu gốc để so, nên "lệch nốt" là lệch so với nốt gần nhất (sau khi trừ độ lệch chung
// của cả bài): hát đúng một nốt sai giai điệu sẽ không bị bắt. Phần đó để trang Luyện bài lo.

const med = a => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN;
const kep = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const r0 = v => Number.isFinite(v) ? Math.round(v) : null;
const r1 = v => Number.isFinite(v) ? +v.toFixed(1) : null;
const NOT = ['Đô', 'Đô#', 'Rê', 'Rê#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si'];
export const tenNot = m => NOT[((Math.round(m) % 12) + 12) % 12] + (Math.floor(Math.round(m) / 12) - 1);
const giay = t => t.toFixed(1).replace('.', ',') + ' s';

// ---------- 1. Số đo từ kết quả phân tích ----------
// Đoạn cao độ (nửa cung MIDI) của một khoảng trong nốt, u0..u1 là tỉ lệ 0–1 của độ dài nốt
function doan(curve, nt, u0, u1) {
  const d = nt.t1 - nt.t0, a = Math.round((nt.t0 + d * u0 - curve.t0) / curve.hop), b = Math.round((nt.t0 + d * u1 - curve.t0) / curve.hop);
  const out = []; for (let i = Math.max(0, a); i < Math.min(curve.m.length, b); i++) if (curve.m[i]) out.push(curve.m[i]);
  return out;
}

export function soDo(kq) {
  const { tong, ev, curve } = kq;
  const notes = kq.notes.map(q => Object.assign({ dur: q.t1 - q.t0 }, q)).filter(q => Number.isFinite(q.p));
  const dai = notes.filter(q => q.dur >= 0.2); // nốt đủ dài để đo cao độ (bỏ nốt lướt và lỗi bắt nhầm quãng 8)
  const giongCo = notes.reduce((a, q) => a + q.dur, 0);
  const S = { soNot: dai.length, giayCoTieng: r1(giongCo), thoiLuong: tong.thoiLuong, caoTu: tong.caoTu, giong: tong.giong };

  // Độ lệch chung của cả bài (người hát không nhạc nền có thể lệch đều so với La 440): trung bình vòng
  let sx = 0, sy = 0;
  for (const q of dai) { const a = 2 * Math.PI * (q.p - Math.round(q.p)); sx += Math.cos(a) * q.dur; sy += Math.sin(a) * q.dur; }
  const lechChung = dai.length ? Math.atan2(sy, sx) / (2 * Math.PI) : 0;
  const lech = q => { const v = q.p - lechChung; return (v - Math.round(v)) * 100; };
  for (const q of dai) { q.lech = lech(q); q.cao = q.p - lechChung >= tong.caoTu - 1.5; }
  S.lechChung = r0(lechChung * 100);

  // Cao độ: lệch trung bình (cent) và tỉ lệ nốt lệch quá 30 cent
  const thuong = dai.filter(q => !q.cao);
  S.lechTB = r0(mean(dai.map(q => Math.abs(q.lech))));
  S.tiLeLech = dai.length ? r0(100 * dai.filter(q => Math.abs(q.lech) > 30).length / dai.length) : null;
  S.notLech = dai.filter(q => Math.abs(q.lech) > 30).sort((a, b) => Math.abs(b.lech) - Math.abs(a.lech)).slice(0, 4).map(q => ({ t0: q.t0, t1: q.t1, not: q.p, c: r0(q.lech) }));

  // Nốt cao: lệch có dấu (âm = non) so với các nốt khác
  const cao = dai.filter(q => q.cao);
  S.soNotCao = cao.length;
  S.caoLech = cao.length ? r0(mean(cao.map(q => q.lech))) : null;
  S.thuongLech = thuong.length ? r0(mean(thuong.map(q => q.lech))) : null;
  S.notCao = cao.sort((a, b) => a.lech - b.lech).slice(0, 4).map(q => ({ t0: q.t0, t1: q.t1, not: q.p, c: r0(q.lech) }));
  const belt = ev.filter(e => e.k === 'belt' && e.not >= tong.caoTu + 1);
  S.beltCao = belt.length;

  // Ngân bị chao: độ lệch bền giữa nốt (bỏ đầu/cuối), chỉ nốt dài không rung
  const ngan = notes.filter(q => q.dur >= 0.6 && (q.rung || 0) < 0.3).map(q => {
    const x = doan(curve, q, 0.2, 0.8); if (x.length < 15) return null;
    // bỏ xu hướng tuyến tính (trôi chậm cả nốt tính ở phần hụt hơi), chỉ đo dao động
    const n = x.length, mx = (n - 1) / 2, my = mean(x); let sxy = 0, sxx = 0;
    for (let i = 0; i < n; i++) { sxy += (i - mx) * (x[i] - my); sxx += (i - mx) ** 2; }
    const k = sxy / sxx, res = x.map((v, i) => v - my - k * (i - mx));
    return { t0: q.t0, t1: q.t1, not: q.p, c: med(res.map(Math.abs)) * 148 };
  }).filter(Boolean);
  S.soNotNgan = ngan.length;
  S.chao = r0(med(ngan.map(q => q.c)));
  S.notChao = ngan.filter(q => q.c > 20).sort((a, b) => b.c - a.c).slice(0, 3).map(q => ({ t0: q.t0, t1: q.t1, not: q.not, c: r0(q.c) }));

  // Hụt hơi: nốt cuối câu (sau đó lặng > 0,25 s) bị tụt cao độ ở phần cuối, hoặc câu ngắn liên tục
  const cuoi = [];
  for (let i = 0; i < notes.length; i++) {
    const q = notes[i], nx = notes[i + 1];
    if (q.dur < 0.8 || (nx && nx.t0 - q.t1 < 0.25)) continue;
    const vib = (q.rung || 0) >= 0.4, giua = doan(curve, q, 0.2, 0.55), het = doan(curve, q, vib ? 0.65 : 0.75, 0.95);
    if (giua.length < 8 || het.length < 5) continue;
    const f = vib ? mean : med;
    cuoi.push({ t0: q.t0, t1: q.t1, not: q.p, c: (f(het) - f(giua)) * 100 });
  }
  S.soCuoiCau = cuoi.length;
  S.tutCuoi = r0(mean(cuoi.map(q => q.c)));
  S.tiLeTut = cuoi.length ? r0(100 * cuoi.filter(q => q.c < -25).length / cuoi.length) : null;
  S.notTut = cuoi.filter(q => q.c < -25).sort((a, b) => a.c - b.c).slice(0, 3).map(q => ({ t0: q.t0, t1: q.t1, not: q.not, c: r0(q.c) }));
  S.buong = ev.filter(e => e.k === 'fall').length;
  S.soCau = tong.soCau; S.cauDaiNhat = tong.cauDaiNhat;

  // Vuốt vào nốt: số lần / số đầu câu
  const vuot = ev.filter(e => e.k === 'scoop');
  // số lần vào tiếng: nốt bắt đầu sau một quãng lặng
  let vao = 0;
  for (let i = 0, lang = 99, dai = 0; i <= curve.m.length; i++) {
    if (i < curve.m.length && curve.m[i]) { if (lang * curve.hop >= 0.05) dai = 0; dai++; lang = 0; if (dai * curve.hop >= 0.2 && dai - 1 < 0.2 / curve.hop) vao++; }
    else lang++;
  }
  S.vuot = vuot.length; S.soVao = vao; S.tiLeVuot = vao ? r0(100 * Math.min(1, vuot.length / Math.max(vao, tong.soCau))) : null;
  S.notVuot = vuot.slice(0, 3).map(e => ({ t0: e.t0, t1: e.t1, not: e.den }));

  // Tiếng hơi (chỉ khi bản thu sạch)
  const hoi = ev.filter(e => e.k === 'breathy');
  const hoiMau = thuong.filter(q => q.dur >= 0.3).length;
  S.hoi = hoi.length; S.tiLeHoi = hoiMau ? r0(100 * Math.min(1, hoi.length / hoiMau)) : null;
  S.notHoi = hoi.slice(0, 3).map(e => ({ t0: e.t0, t1: e.t1, not: e.not }));

  // Rung giọng
  const vib = ev.filter(e => e.k === 'vib' || e.k === 'vibLate');
  S.soRung = vib.length; S.rungToc = vib.length ? r1(mean(vib.map(e => e.toc))) : null; S.rungRong = vib.length ? r0(mean(vib.map(e => e.rong))) : null;
  S.notRung = vib.slice(0, 3).map(e => ({ t0: e.t0, t1: e.t1, not: e.not, toc: e.toc, rong: e.rong }));
  S.ngThang = ev.filter(e => e.k === 'straight').length;

  // Sắc thái và quãng
  S.tuongPhan = tong.doTuongPhan;
  S.thap = tong.thapNhat; S.caoNhat = tong.caoNhat;
  return S;
}

// ---------- 2. Các lỗi thầy biết bắt ----------
// muc(S): mức nặng 0–1 (≥ 0,35 mới coi là lỗi). chiSo: số dùng để so trước/sau, càng nhỏ càng tốt.
// ex: bài luyện trong trang Thanh nhạc (ky-thuat.html), exB: bộ bài thay thế khi bộ đầu không hiệu quả.
export const LOI = {
  hutHoi: {
    ten: 'Hụt hơi cuối câu', uuTien: 1.25,
    muc: S => S.soCuoiCau < 2 ? 0 : kep(Math.max((-S.tutCuoi - 12) / 30, (S.tiLeTut - 20) / 60) + (S.buong >= 3 ? 0.1 : 0)),
    chiSo: S => Math.max(0, -S.tutCuoi), donVi: 'cent tụt ở cuối câu',
    nhanXet: S => `Cuối câu, nốt ngân của bạn thường tụt xuống khoảng <b>${Math.max(0, -S.tutCuoi)} cent</b> (${S.tiLeTut}% số câu tụt rõ). Đó là dấu hiệu hơi đã yếu khi câu chưa xong.`,
    bang: S => S.notTut,
    giang: [
      'Khi hơi gần hết, dây thanh mất lực đỡ nên cao độ tụt và tiếng nhỏ, rè đi. Lỗi nằm ở cách cấp hơi, không phải ở cổ.',
      'Trước mỗi câu, hít vừa đủ bằng bụng và sườn (tay để ở eo thấy nở ra). Không hít vội lên ngực, không nâng vai.',
      'Trong lúc hát, giữ sườn còn mở, cho hơi ra đều như rót nước. Đừng thóp bụng hết ngay từ đầu câu.',
      'Ở chữ cuối câu, nghĩ "giữ ngang và sáng" thay vì buông. Câu quá dài thì chọn chỗ lấy hơi sớm hơn.'
    ],
    tuKiem: 'Nốt cuối câu giữ ngang tới lúc ngắt, không rơi.',
    ex: ['hiss', 'hold', 'rossini'], exB: ['breath', 'straw', 'messa']
  },
  lechNot: {
    ten: 'Cao độ chưa chuẩn', uuTien: 1.2,
    muc: S => S.soNot < 5 ? 0 : kep(Math.max((S.lechTB - 12) / 16, (S.tiLeLech - 10) / 35)),
    chiSo: S => S.lechTB, donVi: 'cent lệch trung bình',
    nhanXet: S => `Các nốt ngân lệch trung bình <b>${S.lechTB} cent</b> so với nốt đúng, <b>${S.tiLeLech}%</b> số nốt lệch quá 30 cent (khoảng một phần ba nửa cung, tai người nghe đã thấy "phô" hoặc "non").`,
    bang: S => S.notLech,
    giang: [
      'Lệch nốt thường do chưa nghe rõ nốt trong đầu trước khi hát, hoặc do cổ căng và hơi không đều.',
      'Trước mỗi nốt, "nghe" nốt đó trong đầu nửa giây rồi mới cất tiếng.',
      'Hát nhỏ và chậm lại. Nốt nào khó, ngân "mmm" để tìm đúng nốt rồi mới mở ra nguyên âm.',
      'Nhìn đường cao độ trong bài luyện: thấy lệch thì chỉnh ngay trên nốt đó, đừng bỏ qua.'
    ],
    tuKiem: 'Nốt ngân nằm trong dải xanh (±25 cent).',
    ex: ['hum', 'scale5', 'hold'], exB: ['vowels', 'arp', 'lip']
  },
  chao: {
    ten: 'Nốt ngân bị chao', uuTien: 1.1,
    muc: S => S.soNotNgan < 2 ? 0 : kep((S.chao - 14) / 22),
    chiSo: S => S.chao, donVi: 'cent chao giữa nốt',
    nhanXet: S => `Khi ngân dài, cao độ lượn lên xuống khoảng <b>${S.chao} cent</b>, chậm và không đều. Đây không phải rung giọng (rung đều 5–7 lần mỗi giây), mà là hơi chưa đều.`,
    bang: S => S.notChao,
    giang: [
      'Nốt chao vì luồng hơi lúc mạnh lúc yếu, hoặc hàm và lưỡi cử động trong khi ngân.',
      'Giữ hàm và lưỡi yên khi ngân. Đặt tay ở eo, giữ sườn mở đều suốt nốt.',
      'Tập ngân thẳng trước, ngắn 4 giây cho thật đều, rồi mới kéo dài.',
      'Ngân qua ống hút giúp hơi đều mà cổ không phải gồng.'
    ],
    tuKiem: 'Đường vạch khi ngân thẳng như kẻ chỉ.',
    ex: ['hold', 'straw', 'hiss'], exB: ['messa', 'lip', 'hum']
  },
  notCao: {
    ten: 'Nốt cao bị non hoặc gắng', uuTien: 1.05,
    muc: S => S.soNotCao < 2 ? 0 : kep(Math.max((-(S.caoLech - (S.thuongLech || 0)) - 12) / 25, S.beltCao >= 3 ? 0.4 : 0)),
    chiSo: S => Math.max(0, -(S.caoLech - (S.thuongLech || 0))), donVi: 'cent non ở nốt cao',
    nhanXet: S => `Ở các nốt cao (từ ${tenNot(S.caoTu - 1)} trở lên), bạn hát thấp hơn nốt khoảng <b>${Math.max(0, -(S.caoLech - (S.thuongLech || 0)))} cent</b> so với các nốt khác${S.beltCao >= 3 ? ', và hay dùng giọng ngực mạnh để với lên' : ''}. Đây là vùng chuyển giọng, chỗ khó nhất với người mới.`,
    bang: S => S.notCao.filter(q => q.c < -15),
    giang: [
      'Lên tới vùng chuyển giọng, nếu giữ nguyên độ dày giọng ngực và đẩy hơi mạnh, cổ sẽ bóp lại và nốt bị non hoặc gãy.',
      'Gần nốt cao, hát nhỏ đi một chút thay vì to lên. Để giọng tự mỏng và nhẹ đi.',
      'Đổi nguyên âm nhẹ: "a" về "ơ", "i" về "ư". Hàm mở dọc thêm.',
      'Nghĩ nốt cao "từ trên rơi xuống" thay vì với lên. Thấy rát hay đau là dừng.'
    ],
    tuKiem: 'Nốt cao vào đúng, cổ không căng, không phải gào.',
    ex: ['siren', 'arp', 'octave'], exB: ['straw', 'lip', 'rossini']
  },
  vuot: {
    ten: 'Hay vuốt từ dưới vào nốt', uuTien: 0.85,
    muc: S => S.vuot < 3 ? 0 : kep((S.tiLeVuot - 40) / 50),
    chiSo: S => S.tiLeVuot, donVi: '% số lần vào tiếng bằng vuốt',
    nhanXet: S => `Bạn vào nốt bằng cách trượt từ dưới lên <b>${S.vuot} lần</b> (khoảng ${S.tiLeVuot}% số lần vào tiếng). Thỉnh thoảng vuốt là màu sắc, nhưng lần nào cũng vuốt thì nghe như chưa tìm thấy nốt.`,
    bang: S => S.notVuot,
    giang: [
      'Vuốt liên tục thường là vì chưa nghe nốt trước, nên giọng "dò" từ dưới lên.',
      'Nghe nốt trong đầu, rồi vào thẳng nốt đó, gọn như bấm một phím đàn.',
      'Tập tiếng "ha" ngắt: mỗi tiếng vào đúng nốt ngay, không trượt.',
      'Khi đã vào sạch được, lúc nào muốn vuốt để diễn cảm thì vuốt có chủ ý.'
    ],
    tuKiem: 'Đầu mỗi nốt trên đường cao độ là một bậc thẳng, không có đuôi dốc lên.',
    ex: ['staccato', 'hold', 'scale5'], exB: ['octave', 'hum', 'arp']
  },
  hoi: {
    ten: 'Tiếng lẫn nhiều hơi', uuTien: 0.9,
    muc: S => S.hoi < 2 ? 0 : kep((S.tiLeHoi - 20) / 50),
    chiSo: S => S.tiLeHoi, donVi: '% số nốt lẫn hơi',
    nhanXet: S => `Khoảng <b>${S.tiLeHoi}%</b> số nốt nghe lẫn nhiều hơi (tiếng gió), giọng mờ và nhanh hết hơi.`,
    bang: S => S.notHoi,
    giang: [
      'Tiếng hơi là khi dây thanh khép lỏng, hơi thoát ra mà không thành tiếng.',
      'Nói "ha – a – ạ": tiếng đầu nhiều hơi, tiếng cuối bị nén, tiếng giữa là cân bằng. Tìm tiếng giữa đó.',
      'Ngân "mmm" rồi mở ra "a", giữ độ rõ của tiếng "m".',
      'Không cần hát to. Rõ tiếng, nhỏ vừa, là đủ.'
    ],
    tuKiem: 'Tiếng rõ, không nghe thấy gió, câu dài mà không hết hơi sớm.',
    ex: ['staccato', 'hum', 'vowels'], exB: ['straw', 'lip', 'hold']
  },
  rung: {
    ten: 'Độ rung chưa đều', uuTien: 0.8,
    muc: S => !S.soRung ? 0 : kep(Math.max((4.7 - S.rungToc) / 1.2, (S.rungToc - 7.6) / 1.2, (S.rungRong - 130) / 80)),
    chiSo: S => S.rungToc < 5.5 ? +(5.5 - S.rungToc).toFixed(1) : S.rungToc > 7 ? +(S.rungToc - 7).toFixed(1) : 0, donVi: 'lần/giây lệch khỏi vùng 5,5–7',
    nhanXet: S => S.rungToc < 4.7 ? `Rung của bạn chậm (<b>${S.rungToc} lần/giây</b>) và rộng ±${S.rungRong} cent, nghe như giọng bị lắc. Thường do đẩy hơi nặng.`
      : S.rungToc > 7.6 ? `Rung của bạn nhanh (<b>${S.rungToc} lần/giây</b>), nghe như giọng run. Thường do cổ hoặc hàm căng.`
      : `Rung của bạn rộng (±<b>${S.rungRong} cent</b>), dễ làm người nghe khó nhận ra nốt.`,
    bang: S => S.notRung,
    giang: [
      'Rung tự nhiên khoảng 5–7 lần mỗi giây và xuất hiện khi hơi đều, cổ thả lỏng.',
      'Rung chậm, rộng (lắc): bớt đẩy hơi, hát nhẹ đi một chút.',
      'Rung nhanh, hẹp (run): thả hàm, lưỡi và vai. Ngân thẳng trước cho vững.',
      'Không tạo rung bằng cách lắc hàm hay nhún bụng.'
    ],
    tuKiem: 'Bài "Đo độ rung" cho 5–7 lần/giây.',
    ex: ['hold', 'vibcheck', 'vibtrain'], exB: ['straw', 'messa', 'hiss']
  }
};

// Mục tiêu nâng cao khi chưa thấy lỗi rõ
const NANG_CAO = [
  { k: 'hocRung', dk: S => !S.soRung && S.ngThang >= 2, ten: 'Tập rung giọng tự nhiên',
    nhanXet: 'Bạn ngân thẳng, đều và đúng nốt. Bước tiếp theo là để giọng rung tự nhiên ở cuối nốt dài.', ex: ['hold', 'vibtrain', 'vibcheck'] },
  { k: 'sacThai', dk: S => S.soCau >= 4 && S.tuongPhan != null && S.tuongPhan < 4, ten: 'Hát có to có nhỏ',
    nhanXet: 'Bạn hát đúng và vững. Nhưng các câu gần như cùng một mức to nhỏ nên bài nghe phẳng. Thầy cho bạn tập điều khiển âm lượng: câu kể nhỏ, câu cao trào to dần.', ex: ['messa', 'hold', 'hiss'] },
  { k: 'moQuang', dk: S => S.caoNhat - S.thap < 14, ten: 'Mở rộng quãng giọng',
    nhanXet: 'Đoạn bạn hát nằm gọn trong một quãng hẹp. Thầy cho bạn mở dần lên vùng cao bằng bài trượt nhẹ.', ex: ['siren', 'arp', 'octave'] },
  { k: 'linhHoat', dk: () => true, ten: 'Giọng linh hoạt hơn',
    nhanXet: 'Đoạn này bạn hát khá vững. Thầy cho thêm bài luyến nhanh để giọng linh hoạt.', ex: ['run', 'turn', 'rossini'] }
];

// ---------- 3. Chẩn đoán ----------
// Trả về { du, lyDo, S, loi: [{k, ten, muc, diem, chiSo}], nangCao }
export function chanDoan(kq, opts = {}) {
  const S = soDo(kq);
  if (S.soNot < 8 || S.giayCoTieng < 8) return { du: false, lyDo: `Thầy mới nghe được ${S.giayCoTieng} giây có tiếng hát (${S.soNot} nốt ngân). Hãy hát một đoạn dài hơn, khoảng 20–40 giây, không nhạc nền.`, S, loi: [] };
  const loi = Object.entries(LOI).map(([k, L]) => {
    let m = L.muc(S); if (!Number.isFinite(m)) m = 0;
    if (k === 'hoi' && !opts.sach) m = 0; // tiếng hơi chỉ tin được khi bản thu sạch
    return { k, ten: L.ten, muc: +m.toFixed(2), diem: +(m * L.uuTien).toFixed(2), chiSo: r1(L.chiSo(S)) };
  }).sort((a, b) => b.diem - a.diem);
  const co = loi.filter(x => x.muc >= 0.35);
  const nc = co.length ? null : NANG_CAO.find(x => x.dk(S));
  return { du: true, S, loi, co, nangCao: nc && { k: nc.k, ten: nc.ten, nhanXet: nc.nhanXet, ex: nc.ex } };
}

// ---------- 4. Chọn việc cho buổi học ----------
// lichSu: các buổi trước [{ d, loiChinh, chiSo: {k: số}, muc: {k: mức}, bo: 'A'|'B' }], mới nhất ở cuối
export function chonLoiChinh(cd, lichSu = []) {
  if (!cd.du) return null;
  const truoc = lichSu[lichSu.length - 1];
  // Đang sửa dở lỗi nào mà lỗi đó vẫn còn: tiếp tục, như thầy không nhảy sang chuyện khác giữa chừng
  if (truoc && truoc.loiChinh && LOI[truoc.loiChinh]) {
    const x = cd.loi.find(l => l.k === truoc.loiChinh);
    const nangHon = cd.co[0] && cd.co[0].k !== x.k && cd.co[0].diem >= x.diem + 0.35;
    if (x && x.muc >= 0.35 && !nangHon) return x.k;
  }
  return cd.co.length ? cd.co[0].k : null;
}

// Số buổi liền nhau đã học lỗi k, và lỗi đó có nhẹ đi không
export function dienBien(k, lichSu) {
  // chuỗi buổi liền nhau cùng lỗi k và cùng bộ bài (đổi bộ thì đếm lại từ đầu)
  const bo0 = lichSu.length ? lichSu[lichSu.length - 1].bo || 'A' : 'A', buoi = [];
  for (let i = lichSu.length - 1; i >= 0 && lichSu[i].loiChinh === k && (lichSu[i].bo || 'A') === bo0; i--) buoi.unshift(lichSu[i]);
  const ds = lichSu.filter(b => b.chiSo && b.chiSo[k] != null).map(b => ({ d: b.d, v: b.chiSo[k], muc: b.muc ? b.muc[k] : null }));
  const dau = buoi.length ? buoi[0].chiSo[k] : null, cuoi = buoi.length ? buoi[buoi.length - 1].chiSo[k] : null;
  const tienBo = buoi.length >= 2 && dau != null && cuoi != null && cuoi <= dau * 0.85;
  return { soBuoi: buoi.length, tienBo, ds, boDangDung: buoi.length ? bo0 : 'A' };
}

// Bài cần đạt trong buổi: mỗi bài có mục tiêu điểm (pat, hold: %; hiss: giây) và số lượt
function mucTieu(ex, kyLuc) {
  if (ex === 'hiss') return { ex, can: Math.max(15, Math.min(40, (kyLuc.hiss || 0) + 2)), donVi: 'giây', luot: 1 };
  if (ex === 'breath') return { ex, can: 100, donVi: '%', luot: 1 };
  if (['hold', 'messa', 'vibcheck'].includes(ex)) return { ex, can: 70, donVi: '%', luot: 2 };
  return { ex, can: 80, donVi: '%', luot: 3 };
}

// Kế hoạch một buổi: khởi động, bài chính cho lỗi, hát lại cho thầy nghe, hạ giọng
export function keHoach(cd, lichSu = [], kyLuc = {}) {
  if (!cd.du) return null;
  const k = chonLoiChinh(cd, lichSu);
  let bo = 'A', loiChinh = null, ex, loiNhan = '', ghiChu = '';
  if (k) {
    const L = LOI[k], db = dienBien(k, lichSu);
    bo = db.boDangDung;
    // 3 buổi liền mà chỉ số không nhẹ đi: đổi sang bộ bài khác, hạ độ khó
    if (db.soBuoi >= 3 && !db.tienBo) { bo = bo === 'A' ? 'B' : 'A'; ghiChu = `Đã ${db.soBuoi} buổi tập lỗi này mà chưa đỡ, thầy đổi sang bộ bài khác. Tập chậm hơn, hạ nốt gốc xuống 1–2 nửa cung.`; }
    else if (db.soBuoi >= 1 && db.tienBo) ghiChu = 'Lỗi này đã nhẹ đi so với buổi đầu. Giữ nhịp tập như vậy.';
    ex = bo === 'A' ? L.ex : L.exB;
    const x = cd.loi.find(l => l.k === k);
    loiChinh = { k, ten: L.ten, muc: x.muc, chiSo: x.chiSo, donVi: L.donVi, nhanXet: L.nhanXet(cd.S), giang: L.giang, tuKiem: L.tuKiem, bang: (L.bang(cd.S) || []).slice(0, 3) };
    const khac = cd.co.filter(l => l.k !== k).map(l => l.ten);
    if (khac.length) loiNhan = 'Để buổi sau: ' + khac.join(', ') + '. Mỗi buổi chỉ sửa một lỗi cho chắc.';
  } else ex = cd.nangCao.ex;
  const khoiDong = (lichSu.length % 2 ? 'straw' : 'lip');
  const bai = [
    { phan: 'Khởi động', ...mucTieu(khoiDong, kyLuc), lyDo: 'Làm ấm giọng nhẹ nhàng trước khi tập.' },
    ...ex.filter(e => e !== khoiDong).map(e => ({ phan: 'Bài chính', ...mucTieu(e, kyLuc), lyDo: loiChinh ? 'Sửa: ' + loiChinh.ten.toLowerCase() + '.' : cd.nangCao.ten + '.' })),
    { phan: 'Hạ giọng', ex: 'cool', can: 0, donVi: '', luot: 1, lyDo: 'Thả lỏng giọng sau buổi tập.' }
  ];
  return { loiChinh, nangCao: loiChinh ? null : cd.nangCao, bo, bai, ghiChu, loiNhan };
}

// ---------- 5. Theo dõi bài đã tập (đọc nhật ký hh.kt.log của trang Thanh nhạc) ----------
// nhatKy: [{ d, k, s }]. Trả về từng bài: đã làm bao nhiêu lượt đạt, tốt nhất bao nhiêu, xong chưa.
export function tienDoBai(keHoach, nhatKy, tu) {
  return keHoach.bai.map(b => {
    const x = nhatKy.filter(e => e.k === b.ex && e.d >= tu), dat = x.filter(e => e.s >= b.can);
    return Object.assign({}, b, { lam: x.length, dat: dat.length, tot: x.length ? Math.max(...x.map(e => e.s)) : null, xong: b.ex === 'cool' ? x.length >= 1 : dat.length >= b.luot });
  });
}

// ---------- 6. Chấm lại: so bản hát sau buổi tập với bản trước ----------
export function soSanh(truoc, sau, k) {
  if (!truoc.du || !sau.du) return { kq: 'thieu', loi: sau.du ? '' : sau.lyDo };
  const L = LOI[k], a = truoc.loi.find(l => l.k === k), b = sau.loi.find(l => l.k === k);
  // so bằng chỉ số đo được (không lấy mức nặng, để lời nhận xét khớp với con số người học thấy); chênh dưới 8 đơn vị coi như nhau
  const giam = (a.chiSo - b.chiSo) / Math.max(8, a.chiSo);
  let kq, loi;
  if (b.muc < 0.35 && a.muc >= 0.35) { kq = 'het'; loi = `Lỗi "${L.ten.toLowerCase()}" gần như không còn trong bản này (${a.chiSo} → ${b.chiSo} ${L.donVi}). Rất tốt! Hát lại thêm một buổi nữa vẫn sạch thì thầy chuyển sang việc tiếp theo.`; }
  else if (giam >= 0.25) { kq = 'tot'; loi = `Đã đỡ hơn: ${a.chiSo} → ${b.chiSo} ${L.donVi}. Đúng hướng rồi, tập tiếp bộ bài này.`; }
  else if (giam <= -0.25) { kq = 'lui'; loi = `Bản này nặng hơn lúc đầu (${a.chiSo} → ${b.chiSo} ${L.donVi}). Có thể giọng đã mệt: nghỉ 5 phút, uống nước, rồi hát nhỏ hơn.`; }
  else { kq = 'nhu'; loi = `Chưa khác nhiều (${a.chiSo} → ${b.chiSo} ${L.donVi}). Bình thường thôi, cơ cần vài buổi mới quen. Tập chậm và nhỏ, chú ý đúng điểm thầy đã dặn.`; }
  // lỗi khác mới nổi lên rõ
  const moi = sau.co.filter(l => l.k !== k && !(truoc.co || []).some(x => x.k === l.k)).map(l => l.ten);
  return { kq, loi, truoc: a.chiSo, sau: b.chiSo, mucTruoc: a.muc, mucSau: b.muc, moi };
}

// ---------- 7. Ghi một buổi vào lịch sử ----------
export function banGhi(cd, kh, ketQua) {
  const chiSo = {}, muc = {}; for (const l of cd.loi || []) { chiSo[l.k] = l.chiSo; muc[l.k] = l.muc; }
  return { d: Date.now(), loiChinh: kh && kh.loiChinh ? kh.loiChinh.k : null, bo: kh ? kh.bo : 'A', chiSo, muc, ketQua: ketQua || null };
}

export { giay };
