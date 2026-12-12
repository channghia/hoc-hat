// Bộ mẫu có nhãn để kiểm tra thay-day.js: cùng một giai điệu giọng nam, mỗi mẫu cài sẵn một lỗi.
// can: lỗi chính thầy phải chọn (null = không có lỗi rõ). khong: lỗi không được báo (mức ≥ 0,35).
import { hat } from './mau-thu-ky-thuat.js';

// Giai điệu 4 câu, quanh Sol2–Fa#4. Mỗi câu: các nốt [MIDI, giây], nốt cuối câu ngân dài.
const CAU = [
  [[55, 0.5], [57, 0.5], [59, 0.5], [60, 0.6], [59, 0.45], [57, 1.6]],
  [[57, 0.5], [59, 0.5], [60, 0.5], [62, 0.6], [64, 0.5], [62, 1.6]],
  [[64, 0.5], [66, 0.55], [67, 0.7], [66, 0.5], [64, 0.5], [62, 1.6]],
  [[60, 0.5], [59, 0.5], [57, 0.6], [59, 0.5], [57, 0.45], [55, 1.8]]
];

// Dựng các đoạn cho hat(): f(not, laCuoiCau, chiSoCau, chiSoNot) trả về đoạn đã chỉnh
function giaiDieu(f = (n, cuoi) => n) {
  const segs = [{ d: 0.3, m: 0 }];
  CAU.forEach((cau, c) => {
    cau.forEach(([m, d], i) => segs.push(f({ d, m }, i === cau.length - 1, c, i)));
    segs.push({ d: 0.45, m: 0 });
  });
  return segs;
}
const rungNhe = (s, cuoi) => cuoi ? Object.assign(s, { vib: { toc: 5.8, rong: 35, tre: 0.5 } }) : s;
const lech = [0, 0.35, -0.1, -0.35, 0.05, 0.4, -0.3, 0.1, 0.3]; // lệch có chủ ý kiểu người mới: vài nốt đúng, nhiều nốt lệch 30–40 cent
// (lệch quá ±50 cent thì thành gần nốt bên cạnh, không có giai điệu gốc thì không phân biệt được)
const ham = (s, f) => { const m0 = s.m; return Object.assign(s, { m: t => f(m0, t) }); };

export const MAU_THAY = [
  { id: 'chuan', ten: 'Hát chuẩn: đúng nốt, ngân vững, rung nhẹ cuối câu', can: null, khong: ['hutHoi', 'lechNot', 'chao', 'notCao', 'vuot', 'rung', 'hoi'],
    segs: giaiDieu(rungNhe) },
  { id: 'chuan-thang', ten: 'Hát chuẩn, ngân thẳng không rung (thầy nên gợi ý tập rung)', can: null, nangCao: 'hocRung', khong: ['hutHoi', 'lechNot', 'chao', 'vuot'],
    segs: giaiDieu() },
  { id: 'lech-chung', ten: 'Đúng nốt nhưng cả bài thấp đều 40 cent (không nhạc nền nên không tính là lỗi)', can: null, khong: ['lechNot', 'notCao'],
    segs: giaiDieu((s, cuoi) => rungNhe(Object.assign(s, { m: s.m - 0.4 }), cuoi)) },
  { id: 'hut-hoi', ten: 'Cuối câu tụt 60 cent và nhỏ dần (hụt hơi)', can: 'hutHoi', khong: ['vuot', 'rung'],
    segs: giaiDieu((s, cuoi) => cuoi ? Object.assign(ham(s, (m, t) => m - 0.6 * Math.max(0, (t / s.d - 0.5) / 0.5)), { env: u => 1 - 0.55 * Math.max(0, u - 0.5) / 0.5 }) : s) },
  { id: 'lech-not', ten: 'Nhiều nốt lệch 30–40 cent, lẫn với nốt đúng', can: 'lechNot', khong: ['hutHoi', 'vuot', 'rung'],
    segs: giaiDieu((s, cuoi, c, i) => Object.assign(s, { m: s.m + lech[(c * 2 + i) % lech.length] })) },
  { id: 'chao', ten: 'Ngân bị chao chậm ±35 cent', can: 'chao', khong: ['vuot', 'rung'],
    segs: giaiDieu((s, cuoi) => s.d >= 0.6 ? ham(s, (m, t) => m + 0.35 * Math.sin(2 * Math.PI * 1.7 * t + 1)) : s) },
  { id: 'not-cao', ten: 'Nốt cao (Fa#4, Sol4) non 45 cent', can: 'notCao', khong: ['hutHoi', 'vuot'],
    segs: giaiDieu((s, cuoi) => s.m >= 66 ? Object.assign(s, { m: s.m - 0.45 }) : rungNhe(s, cuoi)) },
  { id: 'vuot', ten: 'Nốt nào cũng vuốt từ dưới 2 nửa cung', can: 'vuot', khong: ['hutHoi', 'rung'],
    segs: giaiDieu((s, cuoi) => ham(s, (m, t) => t < 0.14 ? m - 2 + 2 * t / 0.14 : m)) },
  { id: 'rung-lac', ten: 'Rung chậm rộng 3,8 lần/giây ±130 cent (lắc)', can: 'rung', khong: ['hutHoi', 'vuot'],
    segs: giaiDieu((s, cuoi) => cuoi ? Object.assign(s, { vib: { toc: 3.8, rong: 130, tre: 0.2 } }) : s) },
  { id: 'hoi', ten: 'Hát nhiều hơi, nhỏ', sach: true, can: 'hoi', khong: ['vuot', 'rung'],
    segs: giaiDieu((s, cuoi, c) => s.m < 66 ? Object.assign(s, { kieu: 'hoi', to: -4 }) : s) },
  { id: 'ngan', ten: 'Hát quá ngắn (một câu)', thieu: true,
    segs: [{ d: 0.3, m: 0 }, ...CAU[0].map(([m, d]) => ({ d, m })), { d: 0.3, m: 0 }] }
];

// Cặp trước/sau để kiểm tra phần chấm lại
export const CAP_THAY = [
  { id: 'hut-hoi>do', ten: 'Hụt hơi 60 cent → còn 15 cent', k: 'hutHoi', truoc: 'hut-hoi', can: ['het', 'tot'],
    sau: giaiDieu((s, cuoi) => cuoi ? ham(s, (m, t) => m - 0.15 * Math.max(0, (t / s.d - 0.5) / 0.5)) : s) },
  { id: 'lech>nhu', ten: 'Lệch nốt, hát lại vẫn lệch như cũ', k: 'lechNot', truoc: 'lech-not', can: ['nhu'],
    sau: giaiDieu((s, cuoi, c, i) => Object.assign(s, { m: s.m + 0.95 * lech[(c * 2 + i + 1) % lech.length] })) },
  { id: 'chao>lui', ten: 'Chao ±20 cent → ±45 cent', k: 'chao', truocSegs: giaiDieu((s) => s.d >= 0.6 ? ham(s, (m, t) => m + 0.2 * Math.sin(2 * Math.PI * 1.7 * t + 1)) : s), can: ['lui'],
    sau: giaiDieu((s) => s.d >= 0.6 ? ham(s, (m, t) => m + 0.45 * Math.sin(2 * Math.PI * 1.7 * t + 1)) : s) }
];

export function taoMauThay(segs, seed = 11) { return hat(segs, { seed }); }

// Chấm một mẫu: { dat, sai[] }
export function chamThay(m, cd, kh) {
  const sai = [];
  if (m.thieu) { if (cd.du) sai.push('phải báo "chưa đủ để nghe"'); return { dat: !sai.length, sai }; }
  if (!cd.du) return { dat: false, sai: ['báo chưa đủ: ' + cd.lyDo] };
  const chinh = kh.loiChinh ? kh.loiChinh.k : null;
  if (chinh !== m.can) sai.push(`lỗi chính là ${chinh || 'không có'}, cần ${m.can || 'không có'}`);
  for (const k of m.khong || []) { const x = cd.loi.find(l => l.k === k); if (x && x.muc >= 0.35) sai.push(`báo thừa ${k} (mức ${x.muc})`); }
  if (m.nangCao && (!kh.nangCao || kh.nangCao.k !== m.nangCao)) sai.push(`gợi ý nâng cao là ${kh.nangCao ? kh.nangCao.k : 'không có'}, cần ${m.nangCao}`);
  return { dat: !sai.length, sai };
}

// ---------- Kiểm tra phần "thầy nhớ bài": chọn lỗi theo lịch sử, đổi bộ bài, đánh dấu bài đã tập ----------
// Không cần âm thanh: dựng kết quả chẩn đoán giả với mức nặng cho trước.
import { LOI, keHoach, tienDoBai } from './thay-day.js';
const S_GIA = { tutCuoi: -30, tiLeTut: 50, lechTB: 20, tiLeLech: 30, chao: 25, caoLech: -30, thuongLech: 0, caoTu: 66, beltCao: 0, vuot: 4, tiLeVuot: 60,
  tiLeHoi: 40, rungToc: 5.8, rungRong: 50, tuongPhan: 6, notTut: [], notLech: [], notChao: [], notCao: [], notVuot: [], notHoi: [], notRung: [] };
function cdGia(muc) {
  const loi = Object.keys(LOI).map(k => ({ k, ten: LOI[k].ten, muc: muc[k] || 0, diem: +((muc[k] || 0) * LOI[k].uuTien).toFixed(2), chiSo: muc['_' + k] ?? 10 })).sort((a, b) => b.diem - a.diem);
  return { du: true, S: S_GIA, loi, co: loi.filter(x => x.muc >= 0.35), nangCao: { k: 'linhHoat', ten: 'Giọng linh hoạt hơn', ex: ['run', 'turn', 'rossini'] } };
}
const buoi = (k, v, bo = 'A', d = 1) => ({ d, loiChinh: k, bo, chiSo: { [k]: v }, muc: { [k]: 0.6 } });

export const KIEM_LICH_SU = [
  { ten: 'Đang sửa hụt hơi, hụt hơi vẫn còn: không nhảy sang lỗi cao độ dù lỗi đó nặng hơn một chút',
    chay: () => keHoach(cdGia({ hutHoi: 0.5, lechNot: 0.6 }), [buoi('hutHoi', 40)]), dung: kh => kh.loiChinh.k === 'hutHoi' },
  { ten: 'Đang sửa hụt hơi nhưng lỗi khác nặng hẳn hơn: chuyển sang lỗi nặng',
    chay: () => keHoach(cdGia({ hutHoi: 0.36, lechNot: 1 }), [buoi('hutHoi', 40)]), dung: kh => kh.loiChinh.k === 'lechNot' },
  { ten: 'Hụt hơi đã hết: chuyển sang lỗi tiếp theo',
    chay: () => keHoach(cdGia({ hutHoi: 0.2, chao: 0.6 }), [buoi('hutHoi', 40)]), dung: kh => kh.loiChinh.k === 'chao' },
  { ten: 'Ba buổi liền không đỡ (40, 41, 39 cent): đổi sang bộ bài B',
    chay: () => keHoach(cdGia({ hutHoi: 0.6 }), [buoi('hutHoi', 40), buoi('hutHoi', 41), buoi('hutHoi', 39)]),
    dung: kh => kh.bo === 'B' && kh.bai.some(b => b.ex === LOI.hutHoi.exB[0]) && /đổi/.test(kh.ghiChu) },
  { ten: 'Ba buổi đang đỡ dần (40, 30, 25 cent): giữ bộ bài A và khen',
    chay: () => keHoach(cdGia({ hutHoi: 0.5 }), [buoi('hutHoi', 40), buoi('hutHoi', 30), buoi('hutHoi', 25)]),
    dung: kh => kh.bo === 'A' && /nhẹ đi/.test(kh.ghiChu) },
  { ten: 'Bộ B ba buổi vẫn không đỡ: quay lại bộ A',
    chay: () => keHoach(cdGia({ hutHoi: 0.6 }), [buoi('hutHoi', 40, 'B'), buoi('hutHoi', 40, 'B'), buoi('hutHoi', 40, 'B')]), dung: kh => kh.bo === 'A' },
  { ten: 'Vừa đổi sang bộ B (buổi đầu với bộ B): giữ bộ B, không đổi ngược ngay',
    chay: () => keHoach(cdGia({ hutHoi: 0.6 }), [buoi('hutHoi', 40), buoi('hutHoi', 40), buoi('hutHoi', 40), buoi('hutHoi', 40, 'B')]), dung: kh => kh.bo === 'B' && !kh.ghiChu },
  { ten: 'Không còn lỗi rõ: giao bài nâng cao, có khởi động và hạ giọng',
    chay: () => keHoach(cdGia({}), []), dung: kh => !kh.loiChinh && kh.nangCao && kh.bai[0].phan === 'Khởi động' && kh.bai[kh.bai.length - 1].ex === 'cool' },
  { ten: 'Lỗi khác được ghi "để buổi sau", mỗi buổi chỉ một lỗi',
    chay: () => keHoach(cdGia({ hutHoi: 0.9, vuot: 0.5 }), []), dung: kh => kh.loiChinh.k === 'hutHoi' && /Hay vuốt/.test(kh.loiNhan) },
  { ten: 'Đánh dấu bài: xì hơi đạt mục tiêu theo kỷ lục cũ, thang 5 nốt cần 3 lượt ≥ 80%',
    chay: () => {
      const kh = keHoach(cdGia({ lechNot: 0.8, hutHoi: 0 }), [], { hiss: 20 });
      const log = [{ d: 5, k: 'hum', s: 85 }, { d: 6, k: 'hum', s: 90 }, { d: 7, k: 'hum', s: 82 }, { d: 8, k: 'scale5', s: 85 }, { d: 9, k: 'scale5', s: 60 }, { d: 1, k: 'hold', s: 99 }];
      return tienDoBai(kh, log, 3);
    },
    dung: td => td.find(b => b.ex === 'hum').xong && !td.find(b => b.ex === 'scale5').xong && td.find(b => b.ex === 'scale5').dat === 1 && !td.find(b => b.ex === 'hold').xong },
  { ten: 'Mục tiêu xì hơi = kỷ lục + 2 giây',
    chay: () => keHoach(cdGia({ hutHoi: 0.8 }), [], { hiss: 20 }), dung: kh => kh.bai.find(b => b.ex === 'hiss').can === 22 }
];
