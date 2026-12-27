// Xuất hình khẩu hình (mặt cắt dọc + ô môi nhìn thẳng) cho trang Phát âm: mỗi thế miệng một tệp media/khau-hinh/<mã>.webp.
// Dựng trên hình đầu người của lib/mo-phong.js, cùng cách với "Bản đồ vị trí cấu âm" của app học tiếng Trung.
// Không phải phụ thuộc của app. Cần Playwright, Chrome và ffmpeg. Chạy ở gốc repo:
//   NODE_PATH=$(npm root -g) node cong-cu/ve-khau-hinh.js <thư mục tạm chứa png> [chỉ các mã, cách nhau dấu phẩy]
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const HH = path.join(__dirname, '..'), TAM = process.argv[2], CHI = process.argv[3] ? process.argv[3].split(',') : null;
if (!TAM) { console.error('Thiếu thư mục tạm'); process.exit(1); }
const KHOP = [140, 104], W_HAM = [1, 0.9, 0.7, 0.45, 0.2, 0.05, 0];
const quay = (p, o, g) => { const c = Math.cos(g), s = Math.sin(g), x = p[0] - o[0], y = p[1] - o[1]; return [o[0] + x * c - y * s, o[1] + x * s + y * c]; };
// luoi: vị trí THẬT trên hình (đã tính hàm mở), 7 điểm từ đầu lưỡi tới gốc lưỡi; đổi ngược về toạ độ gốc của mo-phong.
const am = (luoi, ham, them = {}) => ({ luoi: luoi.map((p, i) => quay(p, KHOP, ham * Math.PI / 180 * W_HAM[i]).map(v => +v.toFixed(2))), ham, moi: 0, tron: 0, vom: 1, ...them });
const THAP = [[55, 133], [64, 126], [88, 122], [114, 123], [137, 131], [148, 156], [145, 188]];
const DAU = tip => [...tip, [104, 123.5], [133, 133.5], [147, 157], [146, 187.5]];
const LOI = DAU([[57.5, 129], [61.5, 118.7], [72, 122]]), LOI_KHE = DAU([[57, 130], [61.5, 121.4], [74, 122]]);
const RANG = DAU([[54.4, 130], [56.6, 122.6], [75, 121.5]]), RANG_KHE = DAU([[54.2, 131.5], [57, 125], [76, 121.5]]);
const CONG = DAU([[63, 131], [68, 115.4], [77, 124]]), CONG_KHE = DAU([[63, 131.5], [68, 117.6], [77, 124.5]]);
const VOM = [[57.5, 139], [63, 125], [78, 114.6], [100, 113.6], [128, 124], [146, 154], [145, 188]];
const VOM_KHE = [[57.5, 139], [63, 125.5], [78, 116.4], [100, 115.4], [128, 124.5], [146, 154], [145, 188]];
const SAU_LOI = [[58, 134], [65, 117], [78, 115.8], [102, 118], [129, 127], [146, 155], [145, 188]];
const SAU_LOI_KHE = [[58, 135], [65, 119.6], [78, 118], [102, 119.5], [129, 127.5], [146, 155], [145, 188]];
const MEM = [[60, 143], [72, 140], [96, 133], [121, 119], [139, 115.5], [150, 150], [146, 188]];
const MEM_KHE = [[60, 143], [72, 140], [96, 133.5], [121, 121.5], [139, 118.6], [150, 151], [146, 188]];
// Tiếng Hàn: lưỡi trước áp từ răng trên tới gờ lợi; ㅈ dùng mặt lưỡi trước ở gờ lợi; ㄹ vỗ thì thân lưỡi thấp theo nguyên âm.
const RANG_KO = DAU([[55.2, 129], [58.4, 119.4], [71, 118.6]]), RANG_KHE_KO = DAU([[55, 131], [59.6, 123.4], [73, 121.2]]);
const LOI_XAT_KO = [[56, 133], [59.8, 119.2], [66.5, 114.8], [92, 117.2], [127, 126.5], [146, 155], [145, 188]];
const LOI_VO_KO = [[57.5, 129], [61.5, 118.7], [71, 126], [100, 134], [130, 138], [149, 161], [146, 188]];
// Nguyên âm: chỗ cao nhất của lưỡi theo hình thang nguyên âm IPA (trước–sau, cao–thấp).
const V = {
  i: [[57, 137], [66, 124], [84, 116.5], [106, 116.5], [130, 127], [146, 156], [145, 188]],
  ih: [[57.5, 139], [67, 127.5], [87, 120.5], [109, 120.5], [131, 129], [147, 157], [145, 188]],
  ee: [[58, 141], [68, 130], [88, 122.5], [110, 122.5], [132, 130.5], [147, 158], [145, 188]],
  e: [[58.5, 145], [69, 135], [89, 128], [112, 128], [134, 135], [149, 160], [146, 188]],
  ae: [[59, 149], [70, 141], [90, 135], [113, 134.5], [135, 140], [150, 163], [147, 189]],
  a: [[59.5, 152], [73, 148], [96, 142.5], [120, 140.5], [140, 146], [152, 168], [148, 190]],
  aw: [[60, 150], [74, 147], [98, 138], [122, 131.5], [142, 137], [152, 162], [148, 189]],
  ow: [[59, 146], [73, 139], [96, 130.5], [118, 128], [139, 134.5], [150, 160], [147, 188]],
  uh: [[59.5, 148], [73, 143], [97, 135.5], [121, 131.5], [141, 137], [151, 162], [148, 189]],
  o: [[60, 145], [74, 141], [98, 131.5], [123, 123.5], [142, 129.5], [152, 158], [148, 188]],
  uu: [[60, 143], [74, 138.5], [98, 128.5], [123, 120.5], [142, 125.5], [152, 156], [147, 188]],
  u: [[60, 142], [74, 138], [98, 126.5], [124, 117.2], [142, 121.5], [152, 155], [147, 188]],
  uwko: [[58.5, 140], [70, 131.5], [91, 121], [113, 117.4], [135, 123.5], [148, 155], [146, 188]],
  uj: [[59, 141], [72, 135], [95, 123.5], [118, 117.5], [138, 123], [150, 155], [146, 188]],
};
// Tiếng Nhật: t/d/n áp cả phần trước lưỡi lên răng và lợi; し ち に ở ngay sau lợi; ひ lùi hơn し; う có đỉnh lưỡi gần え hơn お; わ chỉ hẹp ở môi.
const NHAT_T = DAU([[55, 128], [59.6, 119.4], [75, 118.6]]);
const NHAT_CH = [[57.5, 138], [62.5, 121.5], [73, 114.2], [94, 115.6], [126, 125], [146, 154.5], [145, 188]];
const NHAT_SH = [[57.5, 138], [62.5, 123], [73, 116.2], [94, 117], [126, 125.5], [146, 154.5], [145, 188]];
const NHAT_HI = [[58, 140], [66, 128], [82, 118], [102, 113.8], [129, 124], [146, 154], [145, 188]];
const NHAT_W = [[58, 142], [70, 134], [92, 129.5], [116, 129.5], [137, 136], [150, 161], [147, 188]];
const NHAT_U = [[58.5, 141], [70, 132], [90, 122], [110, 118.5], [133, 126], [148, 156], [145, 188]];
const NHAT_E = [[58, 143], [68.5, 132.5], [88.5, 125.2], [111, 125.2], [133, 132.7], [148, 159], [145.5, 188]];
const NHAT_O = [[62, 153], [76, 151], [99, 144.5], [121, 136.8], [135, 135], [152, 157], [150, 189]];   // MRI 24 người Nhật: đỉnh lưỡi chỉ cao hơn あ một phần tư khoảng あ–い, lùi sau, phía trước lưỡi thấp
// Tiếng Việt (giọng Hà Nội), đối chiếu Kirby 2011 (JIPA 41:3) và số đo cộng hưởng 6 người nói của Emerich 2012 (luận án, bảng 4.2):
// ư trước hơn u một chút; ơ thấp hơn ô một chút; ch, nh đầu chữ chạm sau lợi; -ch, -nh cuối chữ chạm ở cuối ngạc cứng, không chạm lợi.
// 27/12: chỉnh ư, ơ theo số đo người nói thật (bộ ViMD, Hà Nội và 4 tỉnh sát bên): F2 ư/u ≈ 1,42; độ cao ơ ≈ 0,4 (0 = i, 1 = a). Vẽ theo chính số này nên chưa phải kiểm tra độc lập.
const UW_VI = [[59.2, 140.8], [72, 134.5], [94.5, 124], [119.5, 117], [139, 122.9], [150.5, 155.2], [146.5, 188]];
const OW_VI = [[59, 145.2], [72.8, 138], [95.6, 129.2], [117.6, 126.6], [138.8, 133.2], [150, 159.6], [147, 188]];
const CH_VI = [[57.5, 138.5], [61.5, 123], [70, 115.2], [92, 114.6], [126, 125], [146, 154.5], [145, 188]];
const NH_CUOI = [[58.5, 142], [69.5, 135], [93, 121.5], [118, 113.2], [138.5, 119.5], [149, 151], [146, 188]];
const AM = {
  nghi: am(THAP, 2, { moi: 1, vom: 0 }),
  moi: am(THAP, 2, { moi: 1 }), 'moi-mui': am(THAP, 2, { moi: 1, vom: 0 }), 'moi-khe': am(THAP, 2.2, { moi: 0.72, tron: 0.2 }),
  f: { luoi: [[57, 136], [68, 127], [92, 121], [118, 120], [140, 131], [150, 156], [146, 186]], ham: 2.6, moi: 0, tron: 0, vom: 1, f: 1 },
  th: am([[42.5, 135.2], [51, 131.6], [72, 123.5], [104, 124], [133, 133.5], [147, 157], [146, 187.5]], 6.4),
  rang: am(RANG, 2.6), 'rang-khe': am(RANG_KHE, 2.6),
  loi: am(LOI, 3.6), 'loi-mui': am(LOI, 3.6, { vom: 0 }), 'loi-khe': am(LOI_KHE, 2.6),
  cong: am(CONG, 3.8), 'cong-khe': am(CONG_KHE, 3.8),
  'sau-loi': am(SAU_LOI, 2.8, { tron: 0.45 }), 'sau-loi-khe': am(SAU_LOI_KHE, 2.8, { tron: 0.45 }),
  vom: am(VOM, 2.8), 'vom-khe': am(VOM_KHE, 2.8), 'vom-mui': am(VOM, 2.8, { vom: 0 }),
  mem: am(MEM, 4.2), 'mem-khe': am(MEM_KHE, 4.2), 'mem-mui': am(MEM, 4.2, { vom: 0 }), 'mem-tron': am(MEM, 3, { moi: 1, tron: 0.6, vom: 0 }), 'mem-tron-tac': am(MEM, 3, { moi: 1, tron: 0.6 }),
  h: am(V.a, 9), w: am(V.u, 3.6, { tron: 1, moi: 0.7 }),
  r: am([[66, 135], [72, 123], [84, 124.5], [106, 122], [131, 130], [148, 158], [146, 188]], 3.8, { tron: 0.45 }),
  i: am(V.i, 3.2), ih: am(V.ih, 4), y: am(V.i, 3.2, { tron: 1, moi: 0.6 }), ee: am(V.ee, 4.8), e: am(V.e, 7), ae: am(V.ae, 9.5), a: am(V.a, 11),
  aw: am(V.aw, 9.5, { tron: 0.6 }), ow: am(V.ow, 6), uh: am(V.uh, 8), o: am(V.o, 6, { tron: 0.85, moi: 0.35 }),
  // Tiếng Hàn (đuôi -ko), nguồn ghi ở lib/khau-hinh.js.
  'rang-ko': am(RANG_KO, 2.6), 'rang-mui-ko': am(RANG_KO, 2.6, { vom: 0 }), 'rang-khe-ko': am(RANG_KHE_KO, 2.6), 'loi-xat-ko': am(LOI_XAT_KO, 2.8), 'loi-vo-ko': am(LOI_VO_KO, 6), 'uw-ko': am(V.uwko, 3.4),
  uu: am(V.uu, 5, { tron: 0.6, moi: 0.35 }), u: am(V.u, 4.4, { tron: 1, moi: 0.6 }), uw: am(V.u, 3.6), uj: am(V.uj, 3.6, { tron: 0.2 }),
  // Tiếng Nhật (đuôi -ja). Nguồn: Okada 1999 (IPA): t d n sát răng và lợi, う môi không chu; Kochetov 2025 (EPG): t s ở lợi, ch chạm giống t;
  // Maekawa (rtMRI, Viện Quốc ngữ Nhật): わ chỉ hẹp ở môi, ら vỗ ở lợi cùng vùng s, ん cuối theo nguyên âm trước; JASA 149:2426 (MRI): し khác ひ;
  // Nogita 2013 (siêu âm): う gần え hơn お; Fukuda & Hiki 1982: môi う rộng gần え, お hẹp hơn. Kiểm lại 27/12 bằng đường viền MRI 24 người (rtMRIDB_cont 0.9): お sửa theo số đo; え đo được 0,58 (hình 0,64), chưa đủ chắc để đổi.
  't-ja': am(NHAT_T, 2.8), 'n-ja': am(NHAT_T, 2.8, { vom: 0 }), 'ts-ja': am(LOI, 2.6),
  'ch-ja': am(NHAT_CH, 2.8), 'ni-ja': am(NHAT_CH, 2.8, { vom: 0 }), 'sh-ja': am(NHAT_SH, 2.6), 'hi-ja': am(NHAT_HI, 3),
  'w-ja': am(NHAT_W, 3.4, { moi: 0.6, tron: 0.1 }),
  'u-ja': am(NHAT_U, 3.6), 'e-ja': am(NHAT_E, 5.8), 'o-ja': am(NHAT_O, 5.4, { tron: 0.5, moi: 0.4 }),
  'uw-vi': am(UW_VI, 3.6), 'ow-vi': am(OW_VI, 5.8), 'ch-vi': am(CH_VI, 2.8), 'nh-vi': am(CH_VI, 2.8, { vom: 0 }),
  'nh-cuoi-vi': am(NH_CUOI, 3.6, { vom: 0 }), 'ch-cuoi-vi': am(NH_CUOI, 3.6),
  'moi-cuoi-vi': am(THAP, 2, { moi: 1 }), 'loi-cuoi-vi': am(LOI, 3.6), 'mem-cuoi-vi': am(MEM, 4.2),
};
// Tiếng Anh (đuôi -en): khe lưỡi–vòm và lưỡi–thành họng đo trên phim MRI người Mỹ bản ngữ (USC 75-speaker, Lim và cs. 2021, CC BY 4.0): nguyên âm 9 người, phụ âm 6 người.
// Khác bộ chung nhiều nhất ở gốc lưỡi: iː, uː đưa hẳn ra trước (họng rộng), ɑ ɔ lùi sát thành họng (họng hẹp).
Object.assign(AM, {
  'i-en': am([[57, 136], [66, 122], [84, 115.5], [106, 117.5], [124, 129], [131, 152], [137, 188]], 3.2),
  'ih-en': am([[57.5, 139], [67, 127], [87, 121.5], [108, 122.5], [128, 131], [137, 155], [140, 188]], 4),
  'e-en': am([[58, 143], [69, 132], [90, 126.5], [112, 127], [134, 133], [145, 157], [144, 188]], 6),
  'ae-en': am([[59, 147], [70, 137], [91, 130], [113, 128.5], [137, 133], [149, 158], [147, 189]], 8.5),
  'a-en': am([[59.5, 150], [73, 143.5], [96, 136], [119, 131.5], [141, 134], [151.5, 159], [148, 190]], 9.5),
  'uh-en': am([[59.5, 146], [73, 138.5], [96, 131], [119, 127.5], [140, 131.5], [149, 158], [147, 189]], 7),
  'ow-en': am([[59, 144], [71, 134], [94, 126.5], [117, 125], [138, 132.5], [145, 157], [145, 188]], 5.5),
  'aw-en': am([[61, 149], [76, 145], [99, 136], [122, 127], [145, 128.5], [152.5, 157], [147.5, 189]], 8.5, { tron: 0.45 }),
  'o-en': am([[61, 145], [75, 139], [97, 127.5], [120, 119.5], [140, 126], [147, 155], [145, 188]], 5.5, { tron: 0.85, moi: 0.35 }),
  'uu-en': am([[59.5, 142], [73, 134.5], [95, 125.5], [119, 121.5], [139, 129.5], [146, 156], [145, 188]], 5, { tron: 0.6, moi: 0.35 }),
  'u-en': am([[60, 139], [72, 129], [92, 119], [112, 116.5], [130, 126.5], [135, 152], [138, 188]], 4, { tron: 1, moi: 0.6 }),
  'u-l-en': am([[61, 143], [75, 138], [98, 126], [122, 117.5], [143, 124], [151, 155], [147, 188]], 4.4, { tron: 1, moi: 0.6 }),
  'r-en': am([[77, 138], [72, 124], [85, 119.5], [106, 122], [131, 127.5], [150, 157], [147, 188]], 3.8, { tron: 0.45 }),
  'l-en': am([[56.5, 127], [60.5, 118.8], [73, 125], [100, 128.5], [130, 126], [149, 157], [147, 188]], 4.2),
  'k-en': am([[60, 143], [71, 137.5], [91, 127], [112, 116.5], [129, 112.6], [141.5, 143], [143, 188]], 4.2),   // chạm quanh ranh giới ngạc cứng – ngạc mềm (aka, uku trên MRI, 6 người)
  'th-en': am([[42.5, 135.2], [51, 131.6], [73, 123.6], [101, 127], [130, 126.5], [147.5, 157], [146.5, 188]], 6),
  'w-en': am([[66, 146], [77, 138], [97, 128], [121, 117.5], [144, 123], [152, 156], [148, 188]], 3.6, { tron: 1, moi: 0.78 }),
  'h-en': am([[59.5, 150], [73, 143.5], [96, 136], [119, 131.5], [141, 134], [151.5, 159], [148, 190]], 8),
});
// Vùng, chỗ đánh dấu, kiểu (cham: chạm kín; khe: khe hẹp), mui: hơi ra mũi; moi: dáng môi nhìn thẳng [nửa rộng, nửa cao khe, độ chu].
const D = {
  nghi: { m: [13, 0] }, moi: { v: 0, q: [40.5, 131.6], k: 'cham', m: [13, 0] }, 'moi-mui': { v: 0, q: [40.5, 131.6], k: 'cham', mui: 1, m: [13, 0] },
  'moi-khe': { v: 0, q: [39, 131.6], k: 'khe', m: [9, 1.2] }, f: { v: 0, q: [47, 131.4], k: 'khe', m: [13, 2.2], rm: 1 },
  th: { v: 1, q: [51.5, 130.5], k: 'khe', m: [13, 4], luoi: 1 }, rang: { v: 1, q: [55.4, 123], k: 'cham', m: [14, 3] }, 'rang-khe': { v: 1, q: [55, 125.5], k: 'khe', m: [14, 3] },
  loi: { v: 2, q: [61.3, 118.4], k: 'cham', m: [13, 4] }, 'loi-mui': { v: 2, q: [61.3, 118.4], k: 'cham', mui: 1, m: [13, 4] }, 'loi-khe': { v: 2, q: [61.3, 119.6], k: 'khe', m: [14, 3] },
  cong: { v: 3, q: [68.2, 114.6], k: 'cham', m: [12, 4] }, 'cong-khe': { v: 3, q: [68.2, 115.4], k: 'khe', m: [12, 4] },
  'sau-loi': { v: 3, q: [68.5, 115], k: 'cham', m: [8.5, 4.5] }, 'sau-loi-khe': { v: 3, q: [69.5, 116.2], k: 'khe', m: [8.5, 4.5] },
  vom: { v: 4, q: [82, 113.2], k: 'cham', m: [14, 3] }, 'vom-khe': { v: 4, q: [82, 114], k: 'khe', m: [14, 3] }, 'vom-mui': { v: 4, q: [82, 113.2], k: 'cham', mui: 1, m: [14, 3] },
  mem: { v: 5, q: [139, 113.5], k: 'cham', m: [13, 5] }, 'mem-khe': { v: 5, q: [139, 115], k: 'khe', m: [13, 5] }, 'mem-mui': { v: 5, q: [138, 118], k: 'cham', mui: 1, m: [13, 5] },
  'mem-tron': { v: 5, q: [138, 118], k: 'cham', mui: 1, m: [8, 0] },
  'mem-tron-tac': { v: 5, q: [139, 113.5], k: 'cham', m: [8, 0] },
  'rang-ko': { v: 1, q: [57.5, 120.5], k: 'cham', m: [14, 3] }, 'rang-mui-ko': { v: 1, q: [57.5, 120.5], k: 'cham', mui: 1, m: [14, 3] }, 'rang-khe-ko': { v: 1, q: [57.5, 121.5], k: 'khe', m: [14, 3] },
  'loi-xat-ko': { v: 2, q: [61.5, 117.8], k: 'cham', m: [14, 3] }, 'loi-vo-ko': { v: 2, q: [61.3, 118.4], k: 'cham', m: [13, 6] }, 'uw-ko': { m: [15, 3.2] },
  h: { m: [13, 9] }, w: { m: [4, 3] }, r: { m: [9, 4.5] },
  i: { m: [16, 3] }, ih: { m: [14, 4] }, y: { m: [4.5, 3.5] }, ee: { m: [15, 5] }, e: { m: [14, 7.5] }, ae: { m: [15.5, 10] }, a: { m: [13, 12] }, aw: { m: [9.5, 9.5] }, ow: { m: [13, 6] },
  uh: { m: [13, 8] }, o: { m: [6.5, 6.5] }, uu: { m: [7.5, 5] }, u: { m: [4.5, 4] }, uw: { m: [15, 3.5] }, uj: { m: [11, 3.5] },
  't-ja': { v: 1, q: [58.6, 119.8], k: 'cham', m: [14, 3] }, 'n-ja': { v: 1, q: [58.6, 119.8], k: 'cham', mui: 1, m: [14, 3] },
  'ts-ja': { v: 2, q: [61.3, 118.4], k: 'cham', m: [13, 3] }, 'ch-ja': { v: 4, q: [73, 112.8], k: 'cham', m: [13, 3] }, 'ni-ja': { v: 4, q: [73, 112.8], k: 'cham', mui: 1, m: [13, 3] },
  'sh-ja': { v: 4, q: [73, 114], k: 'khe', m: [13, 3] }, 'hi-ja': { v: 4, q: [102, 111.8], k: 'khe', m: [14, 3] },
  'w-ja': { v: 0, m: [10, 2.2] }, 'u-ja': { m: [12.5, 3.2] }, 'e-ja': { m: [14.5, 6.2] }, 'o-ja': { m: [8, 4] },
  'uw-vi': { m: [15, 3.5] }, 'ow-vi': { m: [13, 5.5] },
  'ch-vi': { v: 4, q: [72, 113.6], k: 'cham', m: [14, 3] }, 'nh-vi': { v: 4, q: [72, 113.6], k: 'cham', mui: 1, m: [14, 3] },
  'nh-cuoi-vi': { v: 4, q: [120, 112], k: 'cham', mui: 1, m: [14, 4] }, 'ch-cuoi-vi': { v: 4, q: [120, 112], k: 'cham', m: [14, 4] },
  'moi-cuoi-vi': { v: 0, q: [40.5, 131.6], k: 'cham', m: [13, 0] }, 'loi-cuoi-vi': { v: 2, q: [61.3, 118.4], k: 'cham', m: [13, 4] }, 'mem-cuoi-vi': { v: 5, q: [139, 113.5], k: 'cham', m: [13, 5] },
};
Object.assign(D, {
  'i-en': D.i, 'ih-en': D.ih, 'e-en': { m: [14, 6.5] }, 'ae-en': D.ae, 'a-en': { m: [13, 11] }, 'uh-en': { m: [13, 7] }, 'ow-en': { m: [13, 5.5] }, 'aw-en': { m: [10.5, 9] },
  'o-en': D.o, 'uu-en': D.uu, 'u-en': D.u, 'u-l-en': D.u, 'r-en': D.r, 'l-en': D.loi, 'k-en': { v: 5, q: [130, 112.4], k: 'cham', m: [13, 5] }, 'th-en': D.th, 'w-en': { m: [4, 2.4] }, 'h-en': { m: [13, 8] },
});
const MAU = ['#8e6bbf', '#2f7fd1', '#1f9d55', '#f08c00', '#d6336c', '#7048e8'], KHOA = ['moi', 'rang', 'loi', 'sauloi', 'cung', 'mem'];
const mem = []; { const G = [131, 110], M = [152, 104], T = [165, 106]; for (let i = 0; i <= 8; i++) { const t = i / 10, a = 1 - t, p = [a * a * G[0] + 2 * a * t * M[0] + t * t * T[0], a * a * G[1] + 2 * a * t * M[1] + t * t * T[1]], tx = 2 * a * (M[0] - G[0]) + 2 * t * (T[0] - M[0]), ty = 2 * a * (M[1] - G[1]) + 2 * t * (T[1] - M[1]), L = Math.hypot(tx, ty), w = 1.6 + 3.6 * Math.sin(Math.PI * Math.min(1, t * 1.35) * 0.5); mem.push([p[0] - ty / L * w, p[1] + tx / L * w - 0.6]); } }
const DAI = { rang: [[55.2, 111.5], [54.8, 120], [51.6, 129.5]], loi: [[56, 120.4], [60, 118.6], [64.4, 115.2]], sauloi: [[64.4, 115.2], [68, 113.9], [72.5, 113.1]], cung: [[72.5, 113.1], [80, 112.6], [104, 111.2], [131, 110.8]], mem: [[131, 110.8], ...mem.slice(1)] };
const duong = p => p.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join(' ');
const CAT = [14, 84, 170, 196], RONG = 250, CAO = RONG * (CAT[3] - CAT[1]) * 4.3 / ((CAT[2] - CAT[0]) * 4.7);
const toa = q => [(q[0] - CAT[0]) * RONG / (CAT[2] - CAT[0]), (q[1] - CAT[1]) * CAO / (CAT[3] - CAT[1])];

// Ô môi nhìn thẳng ở góc dưới bên trái: khe miệng, hai môi, răng, lưỡi thò ra (âm th).
function moiThang(d) {
  const [w, h] = d.m, W = w + 5, H = h + (h ? 4.6 : 4.2);
  let s = `<rect x="-24" y="-19" width="48" height="38" rx="7" fill="#FDE3CB" stroke="#C9A58A"/>
    <path d="M${-W} 0 C${-W * .6} ${-H * .95} ${-W * .25} ${-H * 1.15} 0 ${-H * .9} C${W * .25} ${-H * 1.15} ${W * .6} ${-H * .95} ${W} 0 C${W * .6} ${H * 1.25} ${-W * .6} ${H * 1.25} ${-W} 0Z" fill="#E08A83" stroke="#4E2F20" stroke-width="1.1" stroke-linejoin="round"/>`;
  if (!h) return s + `<path d="M${-w} 0 Q0 1.6 ${w} 0" fill="none" stroke="#4E2F20" stroke-width="1.3" stroke-linecap="round"/>`;
  s += `<clipPath id="km"><ellipse rx="${w}" ry="${h}"/></clipPath><ellipse rx="${w}" ry="${h}" fill="#5A242D"/><g clip-path="url(#km)">`;
  if (h > 5.5) s += `<ellipse cx="0" cy="${h}" rx="${w * .75}" ry="${h * .55}" fill="#E58490"/>`;
  if (w > 7.5) s += `<rect x="${-w}" y="${-h}" width="${2 * w}" height="${Math.min(h * (h <= 3 ? 1 : .55), 4)}" fill="#fff"/>`;
  if (h <= 3 && w > 9 && !d.rm) s += `<rect x="${-w}" y="${h * .15}" width="${2 * w}" height="${h}" fill="#F3EEE8"/>`;
  s += '</g>';
  if (d.luoi) s += `<ellipse cx="0" cy="1.6" rx="7.5" ry="2.8" fill="#E58490" stroke="#8E4A50" stroke-width=".8"/>`;
  if (d.rm) s += `<path d="M-9 -1.4 H9 V2.2 Q4.5 3.4 0 2.2 Q-4.5 3.4 -9 2.2Z" fill="#fff" stroke="#8C7A6A" stroke-width=".7"/>`;
  return s;
}
(async () => {
  let ma = fs.readFileSync(path.join(HH, 'lib/mo-phong.js'), 'utf8');
  const anh = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(HH, 'media/nen-nghieng.jpg')).toString('base64'), n0 = ma.length;
  ma = ma.replace('const AM = {', 'const AM = { ...' + JSON.stringify(Object.fromEntries(Object.entries(AM).map(([k, v]) => ['z_' + k, v]))) + ',')
    .replace('const k = 1 - Math.exp(-dt * 16);', 'const k = 1;').replace("MEDIA + 'nen-nghieng.jpg'", 'window.__ANH');
  if (ma.length === n0 || !ma.includes('window.__ANH') || !ma.includes('const k = 1;')) throw new Error('mo-phong.js đã đổi, không vá được');
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 960, height: 700 }, deviceScaleFactor: 2 });
  await p.setContent('<body style="margin:0"><div id="tam" style="width:960px;height:600px"></div>');
  await p.evaluate(a => { window.__ANH = a; }, anh); await p.addScriptTag({ content: ma });
  const RA = path.join(HH, 'media/khau-hinh'); fs.mkdirSync(RA, { recursive: true }); fs.mkdirSync(TAM, { recursive: true });
  const p2 = await b.newPage({ viewport: { width: RONG, height: Math.ceil(CAO) }, deviceScaleFactor: 2 });
  for (const ten of Object.keys(AM)) {
    if (CHI && !CHI.includes(ten)) continue;
    const d = D[ten], sang = d.v == null ? null : KHOA[d.v];
    const hinh = await p.evaluate(({ ten, sang, mau, DAI, duongs, haVom, CAT }) => {
      const NS = 'http://www.w3.org/2000/svg', tam = document.getElementById('tam');
      MoPhong.gan(tam); for (let i = 0; i < 2; i++) MoPhong.ve({ am: 'z_' + ten, khi: 0, thanh: 0, duong: 'mieng' });
      const svg = tam.querySelector('svg');
      [...svg.children].forEach(c => { if (!(c.tagName === 'defs' || (c.getAttribute('transform') || '').startsWith('translate(292.9'))) c.remove(); });
      const gN = [...svg.querySelectorAll('g')].find(g => (g.getAttribute('transform') || '').startsWith('translate(131.2'));
      [...gN.querySelectorAll('text')].find(t => t.textContent === 'khí quản').parentNode.innerHTML = '';
      if (sang === 'moi') gN.querySelectorAll('path').forEach(q => { if (q.getAttribute('fill') === 'url(#mpMoi)') { q.setAttribute('stroke', mau); q.setAttribute('stroke-width', 1.8); } });
      const g = document.createElementNS(NS, 'g'); gN.appendChild(g);
      if (sang && sang !== 'moi' && !ten.startsWith('th') && !(sang === 'mem' && haVom)) { const e = document.createElementNS(NS, 'path'); e.setAttribute('d', duongs[sang]); e.setAttribute('fill', 'none'); e.setAttribute('stroke', mau); e.setAttribute('stroke-width', sang === 'rang' ? 2.2 : 3.2); g.appendChild(e); }
      if (ten.startsWith('th')) for (const [d, a] of [['M62 126.8 C54 128 47 130.4 42.6 131.8 C39.4 133 39.6 136 43 136.4 C49 137 55 138.4 61 141 Z', { fill: '#EE8E9A' }], ['M62 126.8 C54 128 47 130.4 42.6 131.8 C39.4 133 39.6 136 43 136.4 C47 136.7 50 137.2 53 138', { fill: 'none', stroke: '#8E4A50', 'stroke-width': 1.4, 'stroke-linecap': 'round' }]]) { const e = document.createElementNS(NS, 'path'); e.setAttribute('d', d); for (const k in a) e.setAttribute(k, a[k]); g.appendChild(e); }   // đầu lưỡi thè qua hai hàm răng (mo-phong cắt lưỡi trong khoang miệng)
      const X = x => 309.37 + 0.58985 * x, Y = y => 64.48 + 0.53965 * y;
      svg.setAttribute('viewBox', `${X(CAT[0])} ${Y(CAT[1])} ${0.58985 * (CAT[2] - CAT[0])} ${0.53965 * (CAT[3] - CAT[1])}`); svg.removeAttribute('style');
      return svg.outerHTML;
    }, { ten, sang, mau: sang && MAU[d.v], DAI, duongs: Object.fromEntries(Object.entries(DAI).map(([k, v]) => [k, duong(v)])), haVom: AM[ten].vom === 0, CAT });
    let lop = '';
    if (d.q) { const c = toa(d.q), r = RONG / 27; lop += `<circle cx="${c[0]}" cy="${c[1]}" r="${r}" fill="none" stroke="#fff" stroke-width="${r * .55}"/><circle cx="${c[0]}" cy="${c[1]}" r="${r}" fill="none" stroke="#111" stroke-width="${r * .28}"${d.k === 'khe' ? ` stroke-dasharray="${r * .55} ${r * .42}"` : ''}/>`; }
    if (d.mui) { const A = toa([33, 108]), B = toa([19, 115]); lop += `<path d="M${A} L${B} M${B[0] + 8} ${B[1] - 7} L${B} L${B[0] + 11} ${B[1] + 2}" fill="none" stroke="#1E78C8" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>`; }
    lop += `<g transform="translate(34,${CAO - 28}) scale(1.2)">${moiThang(d)}</g>`;
    await p2.setContent(`<body style="margin:0;background:#FBF6EA">${hinh.replace('<svg', `<svg width="${RONG}" height="${CAO}" preserveAspectRatio="none" style="position:absolute;left:0;top:0"`)}<svg width="${RONG}" height="${CAO}" style="position:absolute;left:0;top:0">${lop}</svg>`);
    await p2.waitForTimeout(60);
    const png = path.join(TAM, ten + '.png'); await p2.screenshot({ path: png });
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', png, '-c:v', 'libwebp', '-quality', '80', '-compression_level', '6', path.join(RA, ten + '.webp')]);
  }
  await b.close(); console.log('xong');
})();
