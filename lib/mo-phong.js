// Mô phỏng cơ thể khi tập: phổi + cơ hoành + lồng ngực (nhìn thẳng), mặt cắt dọc giữa đầu cổ
// (lưỡi, môi, hàm, vòm mềm, thanh quản) và thanh môn nhìn từ trên xuống.
// Hình vẽ là SƠ ĐỒ đơn giản hoá, đúng vị trí và hướng chuyển động, không đúng tỉ lệ tuyệt đối.
// Bản vẽ lại 21/12 (nhánh fable-ve-lai): cơ quan có chuyển màu và bóng nhẹ; hàm dưới, môi và cằm
// của nhân vật chuyển động thật theo từng âm ở CẢ HAI hình (cùng một góc mở hàm).
//
// Cách dùng: MoPhong.gan(phanTu) một lần, rồi mỗi khung hình gọi MoPhong.ve(tt) với
//   tt = { vol: 0..1 thể tích phổi, khi: +1 hít vào / −1 thở ra / 0 đứng yên (độ lớn = sức luồng hơi),
//          duong: 'mui' | 'mieng', am: 'nghi'|'a'|'e'|'i'|'o'|'u'|'s'|'f'|'m'|'n'|'br'|'ong'|'h',
//          hamThem: độ mở hàm cộng thêm (hát to thì miệng mở thêm), bien: độ rộng khi dây thanh rung (mặc định 1),
//          thanh: 0..1 dây thanh rung, cao: 0..1 cao độ trong quãng giọng, to: 0..1 âm lượng,
//          phong: phóng đại độ nghiêng sụn giáp (mặc định 1; bài luyến láy dùng 1,6),
//          hoanh: 0..1 cơ hoành co, suon: 0..1 cơ liên sườn ngoài co, bung: 0..1 cơ bụng co, chu: lời giải thích,
//          tai: 0..1 sóng âm đi vào tai (đang nghe mẫu), bong: chữ trong bóng suy nghĩ (nốt đang giữ trong đầu), bongMo: true = nét đứt, chỉ tưởng tượng }
(function () {
  // Ảnh nền nhân vật (vẽ bằng Google Flow) nằm ở media/ cạnh lib/; cơ quan bên trong vẽ bằng SVG đặt chồng lên.
  const MEDIA = ((document.currentScript && document.currentScript.src) || '').replace(/lib\/mo-phong\.js.*$/, 'media/');
  const NS = 'http://www.w3.org/2000/svg';
  const C = {
    giay: '#FBF6EA', da: '#FDD1AB', daBong: '#EDA688', net: '#4E2F20',
    xuong: '#EFDFC2', xuongDam: '#DCC59E', xuongV: '#8D6F5A', sun: '#D6E4ED', sunV: '#7C93A3',
    phoi: '#F5B5BF', phoiV: '#C46F7C', tim: '#E24E45', timV: '#8A2822',
    co: '#E0725E', luoiV: '#8E4A50', niem: '#E8929E', niemV: '#B85D6C',
    hoi: '#3588C9', chu: '#23455E', mo: '#62788A', thanh: '#8F68CC', cam: '#FF5FA2', lienTrong: '#934895'
  };
  const lerp = (a, b, t) => a + (b - a) * t, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const em = t => { t = cl(t); return t * t * (3 - 2 * t); };
  const el = (tag, at, cha) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (cha) cha.appendChild(e); return e; };
  const f1 = v => v.toFixed(1);
  // Đường cong mượt đi qua các điểm (Catmull-Rom → Bézier).
  const S = (pts, dong) => {
    const n = pts.length, g = i => pts[dong ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
    let d = 'M' + f1(pts[0][0]) + ' ' + f1(pts[0][1]);
    for (let i = 0; i < (dong ? n : n - 1); i++) {
      const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
      d += ` C${f1(p1[0] + (p2[0] - p0[0]) / 6)} ${f1(p1[1] + (p2[1] - p0[1]) / 6)} ${f1(p2[0] - (p3[0] - p1[0]) / 6)} ${f1(p2[1] - (p3[1] - p1[1]) / 6)} ${f1(p2[0])} ${f1(p2[1])}`;
    }
    return d + (dong ? 'Z' : '');
  };
  const PL = pts => pts.map((p, i) => (i ? 'L' : 'M') + f1(p[0]) + ' ' + f1(p[1])).join(' ');
  const quay = (p, o, goc) => { const c = Math.cos(goc), s = Math.sin(goc), x = p[0] - o[0], y = p[1] - o[1]; return [o[0] + x * c - y * s, o[1] + x * s + y * c]; };

  // ---------- Khẩu hình từng âm (toạ độ phần đầu, mặt quay sang trái) ----------
  // luoi: 7 điểm mặt trên lưỡi từ đầu lưỡi tới gốc lưỡi (khi hàm ở vị trí gốc), ham: góc mở hàm (độ),
  // moi: 0 hở … 1 khép kín, tron: 0..1 môi tròn/chu ra, vom: 0 vòm mềm hạ (mở đường mũi) … 1 nâng (đóng đường mũi)
  const NGHI = [[52, 119], [65, 113.5], [90, 111.5], [116, 112], [137, 119], [148, 152], [144, 186]];   // lúc nghỉ lưng lưỡi áp sát vòm miệng
  const F_LUOI = [[57, 136], [68, 127], [92, 121], [118, 120], [140, 131], [150, 156], [146, 186]];     // khe hẹp trên lưỡi cho hơi thổi qua miệng (f, br)
  const HAM_NGHI = 2;
  const AM = {
    nghi: { luoi: NGHI, ham: 2, moi: 1, tron: 0, vom: 0 },
    a: { luoi: [[59, 147], [74, 145], [98, 140], [124, 138], [143, 148], [154, 170], [150, 190]], ham: 11, moi: 0, tron: 0, vom: 1 },
    e: { luoi: [[57, 140], [70, 128], [93, 120], [118, 121], [138, 135], [148, 160], [146, 188]], ham: 6.5, moi: 0, tron: 0, vom: 1 },
    i: { luoi: [[56, 138], [68, 123], [88, 115], [113, 115], [134, 128], [143, 158], [142, 188]], ham: 3.5, moi: 0, tron: 0, vom: 1 },
    o: { luoi: [[59, 146], [74, 141], [99, 131], [124, 123], [143, 132], [152, 160], [148, 189]], ham: 9, moi: 0.12, tron: 0.8, vom: 1 },
    u: { luoi: [[59, 147], [74, 142], [99, 128], [126, 116], [145, 124], [152, 158], [147, 189]], ham: 5.5, moi: 0.25, tron: 1, vom: 1 },
    s: { luoi: [[56, 137], [62, 125], [80, 121], [106, 123], [133, 133], [146, 156], [145, 188]], ham: 2.4, moi: 0, tron: 0, vom: 1 },
    f: { luoi: F_LUOI, ham: 2.6, moi: 0, tron: 0, vom: 1, f: 1 },
    m: { luoi: NGHI, ham: 5, moi: 1, tron: 0, vom: 0 },   // môi khép nhưng hai hàm răng hở
    n: { luoi: [[55, 124], [63, 116], [86, 119], [114, 122], [138, 134], [149, 158], [146, 187]], ham: 3.5, moi: 0, tron: 0, vom: 0 },
    br: { luoi: F_LUOI, ham: 2.6, moi: 1, tron: 0.3, vom: 1 },
    ong: { luoi: [[58, 143], [72, 137], [97, 127], [123, 120], [142, 130], [151, 158], [147, 188]], ham: 4, moi: 0.75, tron: 1, vom: 1, ong: 1 },
    ow: { luoi: [[58, 143], [72, 135], [96, 126], [121, 122], [140, 133], [150, 160], [147, 188]], ham: 6.5, moi: 0, tron: 0, vom: 1 },   // "ơ" (phần đầu của "ây"): lưỡi giữa miệng, môi không tròn
    h: { luoi: [[59, 147], [74, 145], [98, 140], [124, 138], [143, 148], [154, 170], [150, 190]], ham: 9.5, moi: 0, tron: 0, vom: 1 }
  };
  // Lưỡi ở lát cắt đứng ngang qua răng hàm (ô phóng to): độ cao mặt lưỡi tại 4 điểm từ mép tới giữa (đối xứng).
  // Hệ toạ độ ô: vòm miệng giữa y = 19, mặt nhai răng hàm y ≈ 45,5. null = áp sát vòm miệng.
  const NGANG = { nghi: null, m: [38, 30, 25, 24], a: [51, 49.5, 48.5, 48.5], h: [51, 49.5, 48.5, 48.5], e: [43, 35, 30, 29], i: [38, 29.5, 24, 22.8],
    o: [46, 39, 35, 34], u: [42, 32, 26.5, 25.5], s: [36.4, 28.6, 25.5, 32.5], n: [36.6, 28.8, 23.4, 21.6], ong: [42, 34, 29, 28], f: [40, 32, 27, 26], br: [40, 32, 27, 26] };
  NGANG.ow = [44.5, 37, 32.5, 31.5];
  const XN = [25, 36, 48, 60, 72, 84, 95], vomN = x => 36 - 17 * Math.sin(Math.PI * cl((x - 22) / 76));
  const W_HAM = [1, 0.9, 0.7, 0.45, 0.2, 0.05, 0];   // phần lưỡi đi theo hàm
  const KHOP = [140, 104];                            // tâm quay của hàm dưới (gần lỗ hàm dưới, gộp cả xoay và trượt của khớp thái dương hàm)
  const palY = x => x < 56 ? 121 : x < 70 ? lerp(120, 113, (x - 56) / 14) : lerp(113, 112, (x - 70) / 60) - Math.sin(cl((x - 70) / 60) * Math.PI) * 3;
  // Vòm hoành (nhìn thẳng): hai vòm, vòm phải (bên trái hình) cao hơn một chút, giữa là gân trung tâm.
  const yHoanh = (x, yd, yb) => { const u = (x - 115) / 96; return yd + (yb - yd) * u * u - 5 * Math.exp(-(((x - 72) / 24) ** 2)) - 3 * Math.exp(-(((x - 158) / 24) ** 2)) + 3 * Math.exp(-(((x - 115) / 14) ** 2)); };
  // Viền hàm của nhân vật trong ảnh nhìn thẳng (đo trên ảnh; hệ toạ độ hinhTrai), từ ngang dái tai trái vòng qua cằm sang phải.
  const HAM_THANG = [[56.1, 78], [57.5, 82.6], [59.2, 86.5], [61.6, 90.2], [65, 94], [69.3, 97.8], [74.3, 101.1], [77.8, 103], [81.4, 104.2], [85, 104.9], [88.4, 104.7], [92, 103.7], [95.5, 102.2], [99.2, 100.1], [102.7, 97.5], [106.4, 94.7], [108.8, 92], [111.6, 88.2], [113.8, 84.4], [115.1, 80.6], [115.8, 78]];
  // Đường viền trước cổ trong ảnh nhìn nghiêng (đo trên ảnh; hệ toạ độ đầu), từ góc cằm – cổ xuống tới cổ áo.
  const CO_TRUOC = [[98, 185.8], [100.9, 191.8], [102.3, 197.7], [103.4, 203.6], [105.5, 209.6], [108.2, 215.5], [110, 221.4], [111.1, 227.4], [112.2, 233.3], [112.7, 239.2], [112.7, 245.1], [111.8, 251.1]];
  const TI_LE_THANG = 0.4;   // 1 đơn vị dọc ở hình nghiêng ứng với bấy nhiêu đơn vị ở hình nhìn thẳng (đo theo chiều cao khuôn mặt hai ảnh)

  let goc = null, hinh = {}, hat = [], tCu = 0, kh = null;   // kh: khẩu hình đang hiện (nội suy dần cho mượt)

  function gan(cha) {
    if (!cha) return;
    cha.innerHTML = ''; hinh = {};
    const svg = el('svg', { viewBox: '0 0 480 300', role: 'img', 'aria-label': 'Mô phỏng phổi, cơ hoành, lưỡi và thanh quản' }, cha);
    svg.style.cssText = 'width:100%;height:100%;display:block';
    el('style', {}, svg).textContent = 'text{paint-order:stroke;stroke:#F9F5E9;stroke-width:3px;stroke-linejoin:round}';
    const nhan = (x, y, t, cha2, anchor) => { const e = el('text', { x, y, 'font-size': 11, fill: C.chu, 'text-anchor': anchor || 'start', 'font-family': '-apple-system, Segoe UI, sans-serif' }, cha2); e.textContent = t; return e; };
    const defs = el('defs', {}, svg);
    const diem = (g, st) => st.forEach(s => el('stop', { offset: s[0], 'stop-color': s[1], 'stop-opacity': s[2] == null ? 1 : s[2] }, g));
    const lg = (id, x1, y1, x2, y2, st, them) => diem(el('linearGradient', Object.assign({ id, x1, y1, x2, y2 }, them || {}), defs), st);
    const rg = (id, cx, cy, r, st, them) => diem(el('radialGradient', Object.assign({ id, cx, cy, r }, them || {}), defs), st);
    const mo = (id, sd, vung) => el('feGaussianBlur', { stdDeviation: sd }, el('filter', Object.assign({ id }, vung || { x: '-20%', y: '-20%', width: '140%', height: '140%' }), defs));
    // --- Bảng chuyển màu dùng chung ---
    lg('mpXuong', 0, 0, 0, 1, [[0, '#F7ECD6'], [1, '#E3CEA9']]);
    lg('mpXuongN', 0, 0, 1, 0, [[0, '#F6EAD2'], [1, '#E1CBA4']]);
    lg('mpSun', 0, 0, 0, 1, [[0, '#E9F1F6'], [1, '#C5D7E2']]);
    lg('mpRang', 0, 0, 1, 1, [[0, '#FFFFFF'], [1, '#EFE4D3']]);
    rg('mpPhoi', '45%', '38%', '75%', [[0, '#FBD3D9'], [0.6, '#F4B1BC'], [1, '#E592A1']]);
    rg('mpTim', '38%', '30%', '75%', [[0, '#F47A6C'], [0.55, '#DD4A42'], [1, '#B5302D']]);
    lg('mpDongMach', 0, 0, 1, 0, [[0, '#EC6257'], [1, '#C23A35']]);
    lg('mpTinhMach', 0, 0, 1, 0, [[0, '#7FA6CF'], [1, '#4C77A8']]);
    lg('mpLuoi', 0, 0, 0.25, 1, [[0, '#F8AEB8'], [0.45, '#E8828F'], [1, '#BC5A6D']]);
    rg('mpLuoiN', '50%', '22%', '80%', [[0, '#F9B4BD'], [0.55, '#E78392'], [1, '#C05E70']]);
    lg('mpMo', 0, 0, 0, 1, [[0, '#F9E2D3'], [1, '#F3CDBB']]);
    lg('mpCoGay', 0, 0, 1, 0, [[0, '#EFC9B9'], [1, '#E2B3A2']]);
    lg('mpMui', 0, 0, 0, 1, [[0, '#EEF5F9'], [1, '#D8E7F0']]);
    lg('mpXoan', 0, 0, 0, 1, [[0, '#F6C9CD'], [1, '#E3A0AA']]);
    lg('mpKhi', 42, 0, 64, 0, [[0, C.giay], [1, '#FFFDF8']], { gradientUnits: 'userSpaceOnUse' });
    lg('mpVomMem', 0, 0, 0, 1, [[0, '#F3A2AE'], [1, '#DE7A8B']]);
    lg('mpMoi', 0, 0, 1, 0, [[0, '#EE9E8E'], [1, '#DC7F76']]);
    lg('mpCoSan', 0, 0, 0, 1, [[0, '#E5A198'], [1, '#D18478']]);
    rg('mpCam', '50%', '50%', '50%', [[0, C.cam, 1], [0.62, C.cam, 0.82], [1, C.cam, 0]]);
    rg('mpThanhMon', '50%', '50%', '55%', [[0, '#F6CDD3'], [0.7, '#EBAAB6'], [1, '#D78A99']]);
    lg('mpDay', 0, 0, 0, 1, [[0, '#FFFFFF'], [1, '#F0E2E0']]);
    rg('mpKhoangMieng', '50%', '45%', '65%', [[0, '#8A3A47'], [1, '#B9697A']]);
    rg('mpTrongMieng', '50%', '35%', '70%', [[0, '#4A1B22'], [1, '#7A313A']]);
    lg('mpHoanhG', 0, 0, 1, 0, [[0, '#fff', 0.0], [0.38, '#fff', 0.0], [0.5, '#FBE7DB', 0.85], [0.62, '#fff', 0.0], [1, '#fff', 0.0]]);
    mo('mpMo7', 7); mo('mpMo3', 3); mo('mpMo1', 1.2);
    el('rect', { x: 0, y: 0, width: 480, height: 300, fill: '#F9F5E9' }, svg);   // cùng màu nền giấy của ảnh Flow

    // =====================================================================================
    // Hình 1, NHÌN THẲNG. Ảnh Flow 1530×2720 thu nhỏ 0,1255; hinhTrai nằm trong hệ toạ độ ảnh.
    // =====================================================================================
    nhan(8, 14, 'Nhìn thẳng', svg).setAttribute('font-weight', '600');
    const gTrai = el('g', { transform: 'translate(-9.3,-17.65) scale(0.1255)' }, svg);
    el('clipPath', { id: 'mpAnhTrai' }, defs).appendChild(el('rect', { x: 90, y: 300, width: 1350, height: 2120 }));
    el('image', { href: MEDIA + 'nen-thang.jpg', x: 0, y: 0, width: 1530, height: 2720, 'clip-path': 'url(#mpAnhTrai)', preserveAspectRatio: 'none' }, gTrai);
    const hinhTrai = el('g', { transform: 'translate(11.5,297.5) scale(8.75)' }, gTrai);

    // --- Hàm dưới + miệng vẽ đè lên ảnh: cằm hạ xuống thật khi mở miệng (cùng góc mở hàm với hình nghiêng). Không vẽ răng. ---
    el('clipPath', { id: 'mpCoThang' }, defs).appendChild(el('rect', { x: 70.15, y: 90, width: 31.7, height: 40 }));
    hinh.tBong = el('path', { fill: C.daBong, 'clip-path': 'url(#mpCoThang)' }, hinhTrai);                       // bóng cằm đổ xuống cổ
    lg('mpHamMoG', 0, 78.2, 0, 83, [[0, '#000'], [1, '#fff']], { gradientUnits: 'userSpaceOnUse' });
    el('rect', { x: 40, y: 70, width: 92, height: 70, fill: 'url(#mpHamMoG)' }, el('mask', { id: 'mpHamMo', maskUnits: 'userSpaceOnUse', x: 40, y: 70, width: 92, height: 70 }, defs));
    const gHam = el('g', { mask: 'url(#mpHamMo)' }, hinhTrai);
    hinh.tHam = el('path', { fill: C.da }, gHam);
    hinh.tHamV = el('path', { fill: 'none', stroke: C.net, 'stroke-width': 1.22, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, gHam);
    const gMieng = el('g', {}, hinhTrai);
    hinh.tMoiDuoi = el('ellipse', { rx: 2.3, ry: 0.75, fill: '#EE9E88', opacity: 0.9 }, gMieng);                 // vệt hồng môi dưới như trong ảnh
    hinh.tKhep = el('g', {}, gMieng);
    el('path', { d: 'M78.4 86.3 Q82.6 84.6 86.1 86 Q89.6 84.6 93.8 86.3 Q86.1 88.3 78.4 86.3 Z', fill: '#EE9E88' }, hinh.tKhep);
    el('path', { d: 'M75.4 85.8 Q76.3 86.7 78.6 86.6 Q83 86.4 86.1 87.3 Q89.2 86.4 93.6 86.6 Q95.9 86.7 96.8 85.8', fill: 'none', stroke: C.net, 'stroke-width': 0.95, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, hinh.tKhep);
    hinh.tMo = el('g', { display: 'none' }, gMieng);
    hinh.tClip = el('path', {}, el('clipPath', { id: 'mpMiengMo' }, defs));
    hinh.tMoi = el('path', { fill: '#E8917F', stroke: '#E8917F', 'stroke-width': 2.1, 'stroke-linejoin': 'round' }, hinh.tMo);
    hinh.tLong = el('path', { fill: 'url(#mpTrongMieng)' }, hinh.tMo);
    const gTrongMieng = el('g', { 'clip-path': 'url(#mpMiengMo)' }, hinh.tMo);
    hinh.tLuoi = el('ellipse', { fill: 'url(#mpLuoiN)' }, gTrongMieng);
    hinh.tLuoiSang = el('ellipse', { fill: '#FFDDE1', opacity: 0.45 }, gTrongMieng);
    hinh.tVien = el('path', { fill: 'none', stroke: C.net, 'stroke-width': 0.8, 'stroke-linejoin': 'round' }, hinh.tMo);

    // --- Ô phóng to: lát cắt đứng ngang qua răng hàm (vòm miệng, lưỡi, răng hàm hai bên, xương hàm dưới, cơ hàm móng) ---
    const oTo = el('g', {}, svg);
    hinh.oDay = el('path', { fill: 'none', stroke: '#9AAAB8', 'stroke-width': 0.8, 'stroke-dasharray': '2 2' }, oTo);
    el('rect', { x: 135.6, y: 71, width: 72, height: 60, rx: 9, fill: '#8A6A5A', opacity: 0.16, filter: 'url(#mpMo1)' }, oTo);
    el('clipPath', { id: 'mpOTo' }, defs).appendChild(el('rect', { x: 135, y: 70, width: 72, height: 60, rx: 9 }));
    const ng = el('g', { transform: 'translate(135,70) scale(0.6)' }, el('g', { 'clip-path': 'url(#mpOTo)' }, oTo));
    el('rect', { x: 0, y: 0, width: 120, height: 100, fill: 'url(#mpMo)' }, ng);
    // xương hàm trên + khoang mũi phía trên vòm miệng (vách mũi ở giữa)
    const vomPts = []; for (let x = 22; x <= 98.01; x += 4.75) vomPts.push([x, vomN(x)]);
    el('path', { d: 'M4 -2 H116 V30 Q110 37 109 46 H97 V36 ' + PL(vomPts.slice().reverse()).replace('M', 'L') + ' V46 H11 Q10 37 4 30 Z', fill: 'url(#mpXuong)', stroke: C.xuongV, 'stroke-width': 1.3, 'stroke-linejoin': 'round' }, ng);
    el('path', { d: 'M40 -2 V8 Q50 13.5 60 13.5 Q70 13.5 80 8 V-2 Z', fill: 'url(#mpMui)', stroke: '#8E796C', 'stroke-width': 1 }, ng);
    el('path', { d: 'M60 -2 V13.5', stroke: C.xuongV, 'stroke-width': 1.4 }, ng);
    hinh.ngKhoang = el('path', { fill: 'url(#mpKhoangMieng)' }, ng);
    el('path', { d: S(vomPts), fill: 'none', stroke: C.niem, 'stroke-width': 2.6, 'stroke-linecap': 'round' }, ng);   // niêm mạc vòm miệng
    hinh.ngSan = el('path', { fill: 'none', stroke: 'url(#mpCoSan)', 'stroke-width': 5, 'stroke-linecap': 'round' }, ng);   // cơ hàm móng (sàn miệng)
    hinh.ngHam = el('path', { fill: 'url(#mpXuong)', stroke: C.xuongV, 'stroke-width': 1.3, 'stroke-linejoin': 'round' }, ng);
    hinh.ngHamTrong = el('path', { fill: '#FBF3E2', opacity: 0.7 }, ng);
    hinh.ngLuoi = el('path', { fill: 'url(#mpLuoiN)', stroke: C.luoiV, 'stroke-width': 1.5, 'stroke-linejoin': 'round' }, ng);
    hinh.ngSang = el('path', { fill: 'none', stroke: '#FFE3E6', 'stroke-width': 2.6, 'stroke-linecap': 'round', opacity: 0.55 }, ng);
    hinh.ngRanh = el('path', { fill: 'none', stroke: '#C4677A', 'stroke-width': 1, 'stroke-linecap': 'round', opacity: 0.6 }, ng);
    const rangHam = (y, lat) => { const k = lat ? -1 : 1, r = x => `M${x} ${y} h13 q1.6 0 1.6 ${1.8 * k} v${5 * k} q0 ${3.2 * k} -3.2 ${3.2 * k} q-1.8 ${-1.6 * k} -4.9 0 q-3.1 ${1.6 * k} -4.9 0 q-3.2 0 -3.2 ${-3.2 * k} v${-5 * k} q0 ${-1.8 * k} 1.6 ${-1.8 * k} Z`; return r(10.4) + r(96.6); };
    el('path', { d: rangHam(35.5, false), fill: 'url(#mpRang)', stroke: '#B39C86', 'stroke-width': 1.1, 'stroke-linejoin': 'round' }, ng);
    hinh.ngRangD = el('path', { fill: 'url(#mpRang)', stroke: '#B39C86', 'stroke-width': 1.1, 'stroke-linejoin': 'round' }, ng);
    hinh.ngHoi = el('g', { fill: C.hoi }, ng);
    hinh.camNgang = el('g', { fill: 'url(#mpCam)' }, ng);
    el('rect', { x: 135, y: 70, width: 72, height: 60, rx: 9, fill: 'none', stroke: '#A98C7C', 'stroke-width': 1 }, oTo);
    const nho = (x, y, t, a) => { const e = nhan(x, y, t, oTo, a); e.setAttribute('font-size', 7.2); return e; };
    nho(171, 67, 'vòm miệng', 'middle');
    nho(137, 139, 'răng hàm 2 bên', 'start');
    hinh.ngChu = nhan(171, 150, '', svg, 'middle'); hinh.ngChu.setAttribute('font-size', 8.4); hinh.ngChu.setAttribute('font-weight', '600');

    // --- Thân: cửa sổ nhìn xuyên qua áo (phổi, tim sau xương ức, sườn, cơ hoành, cơ bụng) ---
    const than = el('g', { transform: 'translate(30.46,117.09) scale(0.4834)' }, hinhTrai);
    const xQuangPath = S([[88, 28], [142, 28], [174, 42], [198, 78], [206, 132], [202, 184], [180, 204], [115, 208], [50, 204], [28, 184], [24, 132], [32, 78], [56, 42]], true);
    const xQuangClip = S([[84, -10], [146, -10], [186, 28], [212, 74], [218, 136], [214, 194], [190, 212], [115, 216], [40, 212], [16, 194], [12, 136], [18, 74], [44, 28]], true);
    el('clipPath', { id: 'mpXQuangCat' }, defs).appendChild(el('path', { d: xQuangClip }));
    lg('mpBungG', 0, 0, 0, 1, [[0, '#E98672'], [1, '#D8644F']]);
    hinh.bung = el('path', { fill: 'url(#mpBungG)' }, than);
    hinh.bungNet = el('path', { fill: 'none', stroke: '#FBE3D8', 'stroke-width': 1.5, 'stroke-linecap': 'round' }, than);   // đường trắng giữa + các vách gân của cơ thẳng bụng
    el('path', { d: xQuangPath, fill: '#E3EFF7', opacity: 0.78, filter: 'url(#mpMo7)' }, than);
    const xRayG = el('g', { 'clip-path': 'url(#mpXQuangCat)' }, than);
    hinh.phoiT = el('path', { fill: 'url(#mpPhoi)', stroke: C.phoiV, 'stroke-width': 1.4, 'stroke-linejoin': 'round' }, xRayG);
    hinh.phoiP = el('path', { fill: 'url(#mpPhoi)', stroke: C.phoiV, 'stroke-width': 1.4, 'stroke-linejoin': 'round' }, xRayG);
    hinh.phoiRanh = el('path', { fill: 'none', stroke: '#CF7F8D', 'stroke-width': 1.1, 'stroke-linecap': 'round', opacity: 0.75 }, xRayG);     // rãnh liên thuỳ: phổi phải 3 thuỳ, phổi trái 2 thuỳ
    hinh.phoiSang = el('path', { fill: 'none', stroke: '#FFF1F3', 'stroke-width': 3, 'stroke-linecap': 'round', opacity: 0.5 }, xRayG);
    // khí quản (vòng sụn chữ C) chia đôi thành hai phế quản gốc, rồi chia nhánh trong phổi
    hinh.pheQuan = el('path', { fill: 'none', stroke: '#F9DDE1', 'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: 0.9 }, xRayG);
    el('path', { d: 'M115 60 Q103 66 93 83 M115 60 Q127 66 137 83', fill: 'none', stroke: '#A98576', 'stroke-width': 9.6, 'stroke-linecap': 'round', opacity: 0.55 }, xRayG);
    el('path', { d: 'M115 60 Q103 66 93 83 M115 60 Q127 66 137 83', fill: 'none', stroke: '#F6E1D8', 'stroke-width': 7.6, 'stroke-linecap': 'round' }, xRayG);
    lg('mpKhiQuan', 0, 0, 1, 0, [[0, '#EBD0C5'], [0.45, '#FBEDE6'], [1, '#E6C6BA']]);
    el('path', { d: 'M108.4 26 V60 Q108.4 64 115 66 Q121.6 64 121.6 60 V26 Z', fill: 'url(#mpKhiQuan)', stroke: '#A98576', 'stroke-width': 1 }, xRayG);
    for (let y = 29; y <= 57; y += 5.6) el('path', { d: `M109 ${y} Q115 ${y + 2.2} 121 ${y}`, fill: 'none', stroke: '#C9D9E3', 'stroke-width': 2.6, 'stroke-linecap': 'round' }, xRayG);
    for (let y = 29; y <= 57; y += 5.6) el('path', { d: `M109 ${y} Q115 ${y + 2.2} 121 ${y}`, fill: 'none', stroke: C.sunV, 'stroke-width': 0.5, 'stroke-linecap': 'round', opacity: 0.6, transform: 'translate(0,1.4)' }, xRayG);
    hinh.hoiThan = el('g', { fill: C.hoi }, xRayG);
    hinh.suon = el('g', { fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, xRayG);
    hinh.lienSuon = el('path', { fill: 'none', stroke: C.co, 'stroke-width': 2.2, 'stroke-linecap': 'round' }, xRayG);
    hinh.lienSuonT = el('path', { fill: 'none', stroke: C.lienTrong, 'stroke-width': 2.2, 'stroke-linecap': 'round' }, xRayG);
    // Tim đặt SAU xương ức, lệch sang trái người (bên phải hình) nên phần lớn tim lộ ra cạnh xương ức
    const timG = el('g', {}, xRayG);
    hinh.timMach = el('g', {}, timG);
    hinh.tim = el('path', { fill: 'url(#mpTim)', stroke: C.timV, 'stroke-width': 1.3, 'stroke-linejoin': 'round' }, timG);
    hinh.timSang = el('path', { fill: 'none', stroke: '#FFC9BF', 'stroke-width': 2.6, 'stroke-linecap': 'round', opacity: 0.55 }, timG);
    // Xương đòn + xương ức (cán ức, thân ức, mỏm mũi kiếm), vẽ đè lên tim
    for (const s of [-1, 1]) {
      const d = `M${115 + s * 13} 37 Q${115 + s * 34} 42.5 ${115 + s * 52} 35 Q${115 + s * 60} 31.5 ${115 + s * 69} 32`;
      el('path', { d, fill: 'none', stroke: C.xuongV, 'stroke-width': 6.6, 'stroke-linecap': 'round', opacity: 0.9 }, xRayG);
      el('path', { d, fill: 'none', stroke: '#F3E6CC', 'stroke-width': 4.6, 'stroke-linecap': 'round' }, xRayG);
      el('path', { d, fill: 'none', stroke: '#FFFAEE', 'stroke-width': 1.4, 'stroke-linecap': 'round', opacity: 0.8, transform: 'translate(0,-1.2)' }, xRayG);
    }
    el('path', { d: 'M102 34 Q108 33 111 35.5 Q115 37.5 119 35.5 Q122 33 128 34 Q129 43 122 53 L121 112 Q118 126 115 131 Q112 126 109 112 L108 53 Q101 43 102 34 Z', fill: 'url(#mpXuongN)', stroke: C.xuongV, 'stroke-width': 1.4, 'stroke-linejoin': 'round' }, xRayG);
    el('path', { d: 'M108.6 53 H121.4 M109.4 112 H120.6', fill: 'none', stroke: C.xuongV, 'stroke-width': 0.9, opacity: 0.55 }, xRayG);
    el('path', { d: 'M111.5 57 V108', fill: 'none', stroke: '#FFFAEE', 'stroke-width': 1.6, 'stroke-linecap': 'round', opacity: 0.8 }, xRayG);
    lg('mpHoanhC', 0, 0, 0, 1, [[0, '#F08A78'], [1, '#D9604E']]);
    hinh.hoanh = el('path', { fill: 'none', 'stroke-linecap': 'round' }, xRayG);
    hinh.hoanhGan = el('path', { fill: 'none', stroke: '#FBE7DB', 'stroke-linecap': 'round', opacity: 0.9 }, xRayG);     // gân trung tâm của cơ hoành
    hinh.hoanhSang = el('path', { fill: 'none', stroke: '#FFD9CF', 'stroke-width': 1.3, 'stroke-linecap': 'round', opacity: 0.7 }, xRayG);
    hinh.nPhoi = nhan(60, 104, 'phổi', than, 'middle');
    hinh.nHoanh = nhan(115, 0, 'cơ hoành', than, 'middle');
    el('path', { d: 'M180 82 L250 58', fill: 'none', stroke: '#8B9AA6', 'stroke-width': 1.3, 'stroke-dasharray': '3 3', 'stroke-linecap': 'round' }, than);
    hinh.nSuon = nhan(254, 58, 'cơ liên sườn', than, 'start');
    hinh.camThan = el('g', { fill: 'url(#mpCam)' }, than);
    hinh.nBung = nhan(115, 250, 'cơ bụng', than, 'middle');

    // ===== Dải dưới: chú giải =====
    const cg = el('g', {}, svg);
    el('rect', { x: 6, y: 288, width: 12, height: 8, rx: 3, fill: C.co, opacity: 0.9 }, cg); nhan(22, 295, 'đậm = cơ đang co', cg).setAttribute('font-size', 9.5);
    el('circle', { cx: 112, cy: 292, r: 5.5, fill: 'url(#mpCam)' }, cg); nhan(121, 295, 'hồng = chỗ nên cảm thấy', cg).setAttribute('font-size', 9.5);
    el('circle', { cx: 240, cy: 292, r: 2.5, fill: C.hoi }, cg); nhan(247, 295, 'chấm xanh = luồng hơi', cg).setAttribute('font-size', 9.5);

    // =====================================================================================
    // Hình 2, MẶT CẮT DỌC GIỮA đầu – cổ. Ảnh Flow nhìn nghiêng làm nền; mọi thứ vẽ trong hệ toạ độ "đầu"
    // (dau → ảnh: translate(131.2,654.4) scale(4.7,4.3)). Nửa mặt dưới (môi, cằm, dưới cằm) vẽ lại bằng SVG để hàm hạ được.
    // =====================================================================================
    const gPhai = el('g', { transform: 'translate(292.9,-17.65) scale(0.1255)' }, svg);
    el('clipPath', { id: 'mpAnhPhai' }, defs).appendChild(el('rect', { x: 200, y: 300, width: 1200, height: 2120 }));
    el('image', { href: MEDIA + 'nen-nghieng.jpg', x: 0, y: 0, width: 1530, height: 2720, 'clip-path': 'url(#mpAnhPhai)', preserveAspectRatio: 'none' }, gPhai);
    const gN = el('g', { transform: 'translate(131.2,654.4) scale(4.7,4.3)' }, gPhai);
    // xoá môi – cằm có sẵn trong ảnh (tô màu giấy), rồi vẽ da mới theo đường viền động
    el('path', { d: 'M36.3 109.6 L22 111 L22 198 L92 198 L97.6 186.4 L97.6 176 L62 170 L55 121 L41.5 111.6 Z', fill: C.giay }, gN);
    el('ellipse', { cx: 67.5, cy: 50.8, rx: 12.5, ry: 11.6, fill: C.da, filter: 'url(#mpMo1)' }, gN);   // che mắt vẽ chi tiết có sẵn trong ảnh
    hinh.daClip = el('path', {}, el('clipPath', { id: 'mpDaN' }, defs));
    const gDa = el('g', { 'clip-path': 'url(#mpDaN)' }, gN);
    el('path', { d: 'M8 116 L39 114.5 L60 107 L126 101 L130 200 L101 203 L96 199 L8 199 Z', fill: C.da, filter: 'url(#mpMo3)' }, gDa);
    el('path', { d: 'M30 111.2 L41.5 111.2 L56 119 L64 168 L98.6 174 L98.6 187 L92 200 L20 200 Z', fill: C.da }, gDa);
    // vùng nhìn xuyên: mép mờ dần vào da trong ảnh ở trán, gáy; riêng nửa mặt dưới thì cắt sát đường viền da
    const vungTrong = 'M40 44 L60 30 L150 30 L180 60 L198 96 L218 140 L217 261 L92 261 L92 206 L8 206 L8 109 L33 106.5 Z';
    el('path', { d: vungTrong, fill: '#FFFFFF', filter: 'url(#mpMo7)' }, el('mask', { id: 'mpDauMo', maskUnits: 'userSpaceOnUse', x: -40, y: 0, width: 300, height: 360 }, defs));
    const dau = el('g', { mask: 'url(#mpDauMo)' }, gDa);
    el('path', { d: vungTrong, fill: 'url(#mpMo)', opacity: 0.82 }, dau);
    // Cơ gáy + ống sống (tuỷ sống) + cột sống cổ (7 đốt, đĩa đệm, mỏm gai)
    el('path', { d: 'M190 106 C202 106 210 112 214 138 C214 186 208 232 214 278 L184 295 L184 106 Z', fill: 'url(#mpCoGay)', stroke: '#B08976', 'stroke-width': 1 }, dau);
    el('path', { d: 'M200 120 Q206 180 202 280 M207 132 Q211 190 208 276', fill: 'none', stroke: '#C99A88', 'stroke-width': 0.8, opacity: 0.6 }, dau);
    el('path', { d: 'M188.6 104 L196.4 104 L196.4 294 L188.6 294 Z', fill: '#FCF4E2', stroke: '#B99E86', 'stroke-width': 0.8 }, dau);
    el('path', { d: 'M192.5 104 V294', stroke: '#EBD9B4', 'stroke-width': 3.2, 'stroke-linecap': 'round' }, dau);
    for (let i = 0; i < 7; i++) {
      const y = 108 + i * 25;
      el('path', { d: `M196 ${y + 4} L210 ${y + 10} Q212.5 ${y + 14} 208 ${y + 16.5} L196 ${y + 13} Z`, fill: 'url(#mpXuongN)', stroke: C.xuongV, 'stroke-width': 0.9, 'stroke-linejoin': 'round' }, dau);
      el('rect', { x: 172, y: y + 19.3, width: 14, height: 5, rx: 2.2, fill: 'url(#mpSun)', stroke: '#8EA6B4', 'stroke-width': 0.6 }, dau);
      el('rect', { x: 171, y, width: 16, height: 19, rx: 4.2, fill: 'url(#mpXuongN)', stroke: C.xuongV, 'stroke-width': 1.05 }, dau);
      el('rect', { x: 173.6, y: y + 2.8, width: 10.8, height: 13.4, rx: 3, fill: '#FBF3E2', opacity: 0.6 }, dau);
    }
    // Nền sọ + sống mũi (nằm gọn trong đường viền da mặt), khoang mũi với 3 xoăn mũi
    el('path', { d: 'M56 34 Q92 27 132 31 Q164 56 176 108 L163 108 L154 84 L128 41 L84 39 L62 46 Z', fill: 'url(#mpXuong)', stroke: C.xuongV, 'stroke-width': 1.05, 'stroke-linejoin': 'round' }, dau);
    el('path', { d: S([[36, 96], [42, 80], [50, 62], [62, 46], [88, 41], [126, 43], [150, 62], [162, 84], [164, 98], [150, 104], [120, 105], [80, 105], [52, 105], [39, 101]], true), fill: 'url(#mpMui)', stroke: '#8E796C', 'stroke-width': 1.2, 'stroke-linejoin': 'round' }, dau);   // khoang mũi cao tới ngang trần hốc mắt
    el('path', { d: 'M140 56 Q118 51.5 98 58 Q118 62.5 142 62 Z M150 72 Q110 66.5 72 74 Q110 80.5 150 78 Z M150 91 Q100 86.5 54 93 Q100 98.5 148 97 Z', fill: 'url(#mpXoan)', stroke: '#C48A8E', 'stroke-width': 0.8, 'stroke-linejoin': 'round' }, dau);
    el('path', { d: 'M104 57 Q120 55.2 136 57.4 M80 73.2 Q112 70 144 73.4 M62 92 Q102 89.6 142 92.4', fill: 'none', stroke: '#FDE9EA', 'stroke-width': 1.2, 'stroke-linecap': 'round', opacity: 0.85 }, dau);
    el('path', { d: 'M164 96 L174 104 L172 306 L152 306 L154 224 L157 205 L159 180 L161 150 L164 118 Z', fill: '#E9B9AE' }, dau);   // thành sau họng: niêm mạc + cơ trước cột sống
    hinh.hong = el('path', { fill: 'url(#mpKhi)', stroke: '#8E7262', 'stroke-width': 1.2, 'stroke-linejoin': 'round' }, dau);       // đường thở: miệng, họng, thanh quản, khí quản
    // Thực quản (xẹp) sau khí quản; vòng sụn khí quản
    el('path', { d: 'M156 218 L156 306 L168 306 L168 210 Z', fill: '#F1D0C6', stroke: '#A57E70', 'stroke-width': 1, 'stroke-linejoin': 'round' }, dau);
    el('path', { d: 'M162 216 V306', stroke: '#C99A8C', 'stroke-width': 0.8, 'stroke-dasharray': '3 2' }, dau);
    for (let y = 252; y <= 300; y += 10) {
      el('path', { d: `M127 ${y + 2} Q139 ${y + 4.4} 151 ${y + 2}`, fill: 'none', stroke: '#E9DDCF', 'stroke-width': 2, 'stroke-linecap': 'round' }, dau);
      el('rect', { x: 122.8, y: y - 1, width: 4.6, height: 6.2, rx: 2.1, fill: 'url(#mpSun)', stroke: C.sunV, 'stroke-width': 0.8 }, dau);
    }
    hinh.cauMong = el('path', { fill: 'url(#mpCoSan)', stroke: '#A86A64', 'stroke-width': 0.8, 'stroke-linejoin': 'round' }, dau);   // cơ cằm móng + cơ hàm móng: sàn miệng dưới lưỡi
    hinh.luoi = el('path', { fill: 'url(#mpLuoi)', stroke: C.luoiV, 'stroke-width': 1.25, 'stroke-linejoin': 'round' }, dau);
    hinh.luoiTho = el('path', { fill: 'none', stroke: '#A9475A', 'stroke-width': 0.8, 'stroke-linecap': 'round', opacity: 0.3 }, dau);   // thớ cơ cằm lưỡi toả hình quạt
    hinh.luoiSang = el('path', { fill: 'none', stroke: '#FFE6E9', 'stroke-width': 3, 'stroke-linecap': 'round', opacity: 0.6 }, dau);
    hinh.luoiGai = el('path', { fill: '#C8667A', opacity: 0.45 }, dau);
    hinh.rangT = el('path', { fill: 'url(#mpRang)', stroke: '#A68D78', 'stroke-width': 0.95, 'stroke-linejoin': 'round' }, dau);
    hinh.rangD = el('path', { fill: 'url(#mpRang)', stroke: '#A68D78', 'stroke-width': 0.95, 'stroke-linejoin': 'round' }, dau);
    hinh.vomCung = el('path', { fill: 'url(#mpXuong)', stroke: C.xuongV, 'stroke-width': 1.1, 'stroke-linejoin': 'round' }, dau);
    el('path', { d: 'M58 119.6 Q64 114.6 80 113.4 Q104 111.4 130 111.6', fill: 'none', stroke: C.niem, 'stroke-width': 1.8, 'stroke-linecap': 'round' }, dau);   // niêm mạc vòm miệng cứng
    hinh.ham = el('path', { fill: 'url(#mpXuong)', stroke: C.xuongV, 'stroke-width': 1.1, 'stroke-linejoin': 'round' }, dau);
    hinh.hamTrong = el('path', { fill: '#FBF3E2', opacity: 0.65 }, dau);
    hinh.vomMem = el('path', { fill: 'url(#mpVomMem)', stroke: C.niemV, 'stroke-width': 0.9, 'stroke-linejoin': 'round' }, dau);
    hinh.vomSang = el('path', { fill: 'none', stroke: '#FDD5DA', 'stroke-width': 1.6, 'stroke-linecap': 'round', opacity: 0.7 }, dau);
    hinh.thanhThiet = el('path', { fill: '#F2E3B4', stroke: C.niemV, 'stroke-width': 1.1, 'stroke-linejoin': 'round' }, dau);   // nắp thanh quản (sụn chun)
    el('ellipse', { cx: 127, cy: 201, rx: 5.6, ry: 3.3, fill: 'url(#mpXuong)', stroke: C.xuongV, 'stroke-width': 1 }, dau);           // xương móng
    hinh.giapV = el('path', { fill: 'none', stroke: C.sunV, 'stroke-width': 4.6, 'stroke-linecap': 'round' }, dau);         // sụn giáp
    hinh.giap = el('path', { fill: 'none', stroke: '#D9E6EE', 'stroke-width': 3, 'stroke-linecap': 'round' }, dau);
    el('rect', { x: 122.6, y: 241, width: 5, height: 7.6, rx: 2.2, fill: 'url(#mpSun)', stroke: C.sunV, 'stroke-width': 0.9 }, dau);   // sụn nhẫn: cung trước thấp
    el('rect', { x: 149.2, y: 233, width: 5.2, height: 17, rx: 2.4, fill: 'url(#mpSun)', stroke: C.sunV, 'stroke-width': 0.9 }, dau);  // sụn nhẫn: mảnh sau cao
    hinh.day = el('path', { stroke: '#8E5F6A', 'stroke-width': 0.6, 'stroke-linejoin': 'round' }, dau);   // dây thanh (nhìn nghiêng)
    el('path', { d: 'M148.5 226.5 L153 226 L153.6 232.4 L149 232.6 Z', fill: 'url(#mpSun)', stroke: C.sunV, 'stroke-width': 0.8, 'stroke-linejoin': 'round' }, dau);   // sụn phễu
    // lớp da quanh môi – cằm (mặt cắt), môi đỏ, rồi nét viền như nét của ảnh
    hinh.daDay = el('path', { fill: 'none', stroke: C.da, 'stroke-width': 6.4, 'stroke-linejoin': 'round' }, gDa);
    hinh.moiT = el('path', { fill: 'url(#mpMoi)' }, gDa);
    hinh.moiD = el('path', { fill: 'url(#mpMoi)' }, gDa);
    hinh.ong = el('path', { fill: '#FFFDF9', stroke: C.net, 'stroke-width': 1.2, opacity: 0 }, gN);
    hinh.kheGiay = el('path', { fill: 'none', stroke: C.giay, 'stroke-width': 1.2 }, gN);
    hinh.daNet = el('path', { fill: 'none', stroke: C.net, 'stroke-width': 2.1, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, gN);
    hinh.camDau = el('g', { fill: 'url(#mpCam)' }, gN);
    // Mắt dấu chấm, cùng kiểu với hình nhìn thẳng
    el('ellipse', { cx: 64.6, cy: 50.2, rx: 3.5, ry: 6.3, fill: '#3B2218' }, gN);
    const dauNgoai = el('g', {}, gN);   // nhãn, luồng hơi, sóng âm: không bị che
    hinh.hoiDau = el('g', { fill: C.hoi }, dauNgoai);
    hinh.song = el('g', { fill: 'none', stroke: C.thanh, 'stroke-width': 1.7, 'stroke-linecap': 'round' }, dauNgoai);
    nhan(242, 14, 'Mặt cắt dọc giữa đầu – cổ', svg).setAttribute('font-weight', '600');
    // Bài cảm âm: sóng âm đi vào tai và bóng suy nghĩ ghi nốt đang nghe / đang nhớ (cạnh hình nhìn thẳng)
    hinh.taiSong = el('g', { fill: 'none', stroke: C.hoi, 'stroke-width': 1.8, 'stroke-linecap': 'round' }, svg);
    hinh.bong = el('g', { visibility: 'hidden' }, svg);
    hinh.bongVien = el('path', { d: 'M150 24 H204 a14 14 0 0 1 0 28 H150 a14 14 0 0 1 0 -28 Z', fill: '#FFFFFF', stroke: C.hoi, 'stroke-width': 1.3 }, hinh.bong);
    el('circle', { cx: 131, cy: 49, r: 2.9, fill: '#FFFFFF', stroke: C.hoi, 'stroke-width': 1.1 }, hinh.bong);
    el('circle', { cx: 124.5, cy: 54, r: 1.7, fill: '#FFFFFF', stroke: C.hoi, 'stroke-width': 1 }, hinh.bong);
    hinh.bongChu = el('text', { x: 177, y: 43, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 700, fill: C.chu }, hinh.bong);
    hinh.nLuoi = nhan(98, 0, 'lưỡi', dauNgoai, 'middle'); hinh.nLuoi.setAttribute('fill', '#fff'); hinh.nLuoi.style.stroke = 'none'; hinh.nLuoi.setAttribute('font-weight', '600');
    hinh.nVom = nhan(-10, 106, 'vòm mềm', dauNgoai, 'end');
    hinh.nDay = nhan(200, 226, 'dây thanh', dauNgoai);
    nhan(204, 255, 'khí quản', dauNgoai);
    nhan(-10, 66, 'khoang mũi', dauNgoai, 'end');
    hinh.vomDay = el('path', { fill: 'none', stroke: C.mo, 'stroke-width': 1.2, 'stroke-linecap': 'round' }, dauNgoai);
    el('path', { d: 'M-4 61 L70 81', stroke: C.mo, 'stroke-width': 1.2, 'stroke-linecap': 'round' }, dauNgoai);
    el('path', { d: 'M196 223 L154 229', stroke: C.mo, 'stroke-width': 1.2, 'stroke-linecap': 'round' }, dauNgoai);
    el('path', { d: 'M200 252 L144 265', stroke: C.mo, 'stroke-width': 1.2, 'stroke-linecap': 'round' }, dauNgoai);
    dauNgoai.querySelectorAll('text').forEach(t => t.setAttribute('font-size', 15.5));

    // ===== Thanh môn nhìn từ trên xuống (phía trước ở bên trái) =====
    const tm = el('g', { transform: 'translate(210,10)' }, svg);
    el('circle', { cx: 50.6, cy: 224, r: 21.5, fill: '#6B4A3A', opacity: 0.18, filter: 'url(#mpMo1)' }, tm);
    el('clipPath', { id: 'mpTmCat' }, defs).appendChild(el('circle', { cx: 50, cy: 223, r: 21 }));
    const tmTrong = el('g', { 'clip-path': 'url(#mpTmCat)' }, tm);
    el('circle', { cx: 50, cy: 223, r: 21, fill: 'url(#mpThanhMon)' }, tmTrong);
    el('path', { d: 'M27 207 Q36.5 223 27 239 Q22 223 27 207 Z', fill: '#F4D9B4', stroke: C.niemV, 'stroke-width': 0.8 }, tmTrong);   // nắp thanh quản ở phía trước
    hinh.tmGia = el('path', { fill: '#F3BBC4', stroke: '#CF8E9A', 'stroke-width': 0.7 }, tmTrong);     // băng thanh thất (dây thanh giả)
    hinh.tmKhe = el('path', { fill: '#5A242D' }, tmTrong);                                               // khe thanh môn nhìn xuống khí quản
    hinh.tmVong = el('path', { fill: 'none', stroke: '#8A4852', 'stroke-width': 0.7, 'stroke-linecap': 'round', 'clip-path': 'url(#mpTmKhe)' }, tmTrong);
    hinh.tmKheClip = el('path', {}, el('clipPath', { id: 'mpTmKhe' }, defs));
    hinh.dayT = el('path', { fill: 'url(#mpDay)', stroke: '#9C7377', 'stroke-width': 0.9, 'stroke-linejoin': 'round' }, tmTrong);
    hinh.dayP = el('path', { fill: 'url(#mpDay)', stroke: '#9C7377', 'stroke-width': 0.9, 'stroke-linejoin': 'round' }, tmTrong);
    hinh.tmPheu = el('path', { fill: '#EFA9B5', stroke: '#B9717F', 'stroke-width': 0.8 }, tmTrong);     // hai sụn phễu ở phía sau
    el('circle', { cx: 50, cy: 223, r: 21, fill: 'none', stroke: C.net, 'stroke-width': 1.7 }, tm);
    nhan(50, 256, 'thanh môn (nhìn từ trên)', tm, 'middle').setAttribute('font-size', 9);
    nhan(25, 226, 'trước', tm, 'end').setAttribute('font-size', 8);
    hinh.nTm2 = nhan(50, 267, '', tm, 'middle'); hinh.nTm2.setAttribute('font-size', 9);

    than.querySelectorAll('text').forEach(t => t.setAttribute('font-size', 16));
    goc = svg; hat = []; kh = null;
    ve({ vol: 0.4, am: 'nghi', duong: 'mui' });
  }

  // ---------- Vẽ một khung ----------
  function ve(tt) {
    if (!goc || !goc.isConnected) return;
    tt = Object.assign({ vol: 0.4, khi: 0, duong: 'mui', am: 'nghi', thanh: 0, cao: 0.4, to: 0.5, hoanh: 0, suon: 0, suonTrong: 0, bung: 0 }, tt || {});
    const now = performance.now() / 1000, dt = tCu ? Math.min(0.1, now - tCu) : 0.016; tCu = now;
    const v = cl(tt.vol), dat = (n, d) => hinh[n].setAttribute('d', d);

    // ===== THÂN =====
    // Hít vào: vòm hoành hạ và phẳng ra, sườn nâng lên và mở ra hai bên (kiểu quai xô), bụng và eo nở.
    const yd = lerp(122, 160, v), yb = lerp(188, 198, v), mo = v * 7;
    const nSuon = 7, suonD = [];
    const wSuon = [54, 68, 79, 86, 90, 91, 87];
    const ribSpec = [[35, 44, 46, 11, 43], [51, 63, 66, 6.5, 57], [68, 83, 87, 6, 73], [85, 103, 108, 6, 89], [102, 123, 129, 6, 106], [120, 143, 150, 6, 118], [138, 163, 171, 22, 134]];
    for (let i = 0; i < nSuon; i++) {
      const sp = ribSpec[i], y = sp[0], nang = (i + 1) / nSuon * v * 8;
      const w = wSuon[i] + mo * (0.4 + 0.6 * i / (nSuon - 1));
      for (const s of [-1, 1]) suonD.push({ a: [115 + s * 6, y - 2], c: [115 + s * (w * 0.68), y - 14 - nang * 0.4], e: [115 + s * w, sp[1] - nang], s, i, w, sp });
    }
    hinh.suon.innerHTML = suonD.map(r => {
      const nang = (r.i + 1) / nSuon * v * 8, sp = r.sp;
      const k = [115 + r.s * (r.w * 0.56), sp[2] - nang];
      const st = [115 + r.s * sp[3], sp[4] - nang * (r.i >= 5 ? 0.4 : 0.35)];
      const cp = r.i <= 4 ? [lerp(k[0], st[0], 0.55), k[1] + 1] : r.i === 5 ? [115 + r.s * 24, 142 - nang * 0.5] : [115 + r.s * 36, 160 - nang * 0.6];
      const dSau = `M${r.a[0]} ${r.a[1]} Q${f1(r.c[0])} ${f1(r.c[1])} ${f1(r.e[0])} ${f1(r.e[1])}`;
      const dTruoc = `M${f1(r.e[0])} ${f1(r.e[1])} C${f1(r.e[0] + r.s * 1.2)} ${f1(r.e[1] + (k[1] - r.e[1]) * 0.85)} ${f1(k[0] + (r.e[0] - k[0]) * 0.45)} ${f1(k[1] + 2)} ${f1(k[0])} ${f1(k[1])}`;
      const dSun = `M${f1(k[0])} ${f1(k[1])} Q${f1(cp[0])} ${f1(cp[1])} ${f1(st[0])} ${f1(st[1])}`;
      return `<path d="${dSau}" stroke="#F3E4CB" stroke-width="3" opacity="0.42"/>`
        + `<path d="${dSun}" stroke="${C.sunV}" stroke-width="5.4" opacity="0.85"/><path d="${dSun}" stroke="#DCE8EF" stroke-width="3.6"/>`
        + `<path d="${dTruoc}" stroke="${C.xuongV}" stroke-width="6" opacity="0.9"/><path d="${dTruoc}" stroke="#F1E2C6" stroke-width="4"/>`
        + `<path d="${dTruoc}" stroke="#FFFAEE" stroke-width="1.2" opacity="0.85" transform="translate(0,-1)"/>`;
    }).join('');
    // cơ liên sườn ngoài: thớ chéo giữa hai sườn, chỉ hiện rõ khi đang co
    let ls = '';
    const qd = (r, t) => [(1 - t) ** 2 * r.a[0] + 2 * (1 - t) * t * r.c[0] + t * t * r.e[0], (1 - t) ** 2 * r.a[1] + 2 * (1 - t) * t * r.c[1] + t * t * r.e[1]];
    for (const r of suonD) { if (r.i >= nSuon - 1) continue; for (const t of [0.45, 0.62, 0.78, 0.92]) { const p = qd(r, t); ls += `M${f1(p[0])} ${f1(p[1] + 4)} l${f1(r.s * 3.5)} 10 `; } }
    dat('lienSuon', ls); hinh.lienSuon.setAttribute('opacity', (0.08 + 0.9 * cl(tt.suon)).toFixed(2));
    // cơ liên sườn trong: thớ chéo ngược chiều, kéo sườn xuống khi thở ra gắng (cuối hơi)
    let lt = '';
    for (const r of suonD) { if (r.i >= nSuon - 1) continue; for (const t of [0.53, 0.7, 0.85]) { const p = qd(r, t); lt += `M${f1(p[0] + r.s * 3.5)} ${f1(p[1] + 4)} l${f1(-r.s * 3.5)} 10 `; } }
    const st = cl(tt.suonTrong || 0);
    dat('lienSuonT', lt); hinh.lienSuonT.setAttribute('opacity', (0.9 * st).toFixed(2));
    hinh.nSuon.innerHTML = ['cơ liên sườn', st > 0.3 ? 'trong' : 'ngoài'].map((t, i) => `<tspan x="254" dy="${i ? 17 : 0}">${t}</tspan>`).join('');
    hinh.nSuon.setAttribute('fill', st > 0.3 ? C.lienTrong : tt.suon > 0.3 ? C.co : C.mo);
    // vòm hoành: dải cơ màu san hô, gân trung tâm sáng ở giữa; lúc co đậm và dày hơn
    const xb = 90 + mo, hp = []; for (let x = 115 - xb; x <= 115 + xb + 0.1; x += xb / 12) hp.push([x, yHoanh(x, yd, yb)]);
    const hCo = cl(tt.hoanh), dayH = 5 + 3.8 * hCo;
    dat('hoanh', S(hp));
    hinh.hoanh.setAttribute('stroke', `rgb(${Math.round(lerp(236, 208, hCo))},${Math.round(lerp(138, 82, hCo))},${Math.round(lerp(120, 62, hCo))})`);
    hinh.hoanh.setAttribute('stroke-width', f1(dayH));
    dat('hoanhGan', S(hp.slice(10, 15))); hinh.hoanhGan.setAttribute('stroke-width', f1(dayH * 0.62));
    dat('hoanhSang', S(hp.slice(2, 9).map(p => [p[0], p[1] - dayH * 0.26])) + S(hp.slice(16, 23).map(p => [p[0], p[1] - dayH * 0.26])));
    hinh.nHoanh.setAttribute('y', f1(yHoanh(115, yd, yb) + 16));
    hinh.nHoanh.setAttribute('fill', tt.hoanh > 0.3 ? '#D0523E' : C.mo);
    // phổi: đáy tựa trên vòm hoành, cạnh ngoài theo lồng ngực (hẹp trên rộng dưới), cạnh trong là trung thất (phổi trái có khuyết tim)
    const phoi = s => {
      const ngoai = 115 + s * (84 + mo), trong = 115 + s * (s > 0 ? 22 : 12), pts = [[115 + s * 22, 34], [115 + s * 44, 38], [115 + s * 64, 58], [115 + s * (79 + mo * 0.8), 96], [ngoai, yb - 24]];
      for (let k = 0; k <= 8; k++) { const x = lerp(ngoai - s * 3, trong, k / 8); pts.push([x, yHoanh(x, yd, yb) - 3]); }
      pts.push([trong + s * (s > 0 ? 7 : 0), yd - 28]); pts.push([115 + s * 15, 88]); pts.push([115 + s * 13, 52]);
      return S(pts, true);
    };
    dat('phoiT', phoi(-1)); dat('phoiP', phoi(1));
    const yDay = x => yHoanh(x, yd, yb) - 3;
    dat('phoiRanh', `M${f1(115 - 80 - mo * 0.8)} ${f1(lerp(100, 106, v))} Q${f1(115 - 52)} ${f1(lerp(132, 146, v))} ${f1(115 - 30)} ${f1(yDay(85) - 2)}`      // rãnh chếch phổi phải
      + ` M${f1(115 - 66)} ${f1(lerp(116, 124, v))} Q${f1(115 - 40)} ${f1(lerp(104, 110, v))} ${f1(115 - 16)} ${f1(lerp(102, 108, v))}`                          // rãnh ngang phổi phải
      + ` M${f1(115 + 80 + mo * 0.8)} ${f1(lerp(98, 104, v))} Q${f1(115 + 56)} ${f1(lerp(134, 148, v))} ${f1(115 + 36)} ${f1(yDay(151) - 2)}`);                  // rãnh chếch phổi trái
    dat('phoiSang', `M${115 - 34} 44 Q${f1(115 - 60)} 58 ${f1(115 - 70 - mo * 0.6)} 92 M${115 + 34} 44 Q${f1(115 + 60)} 58 ${f1(115 + 70 + mo * 0.6)} 92`);
    dat('pheQuan', [-1, 1].map(s => { const x = 115 + s * 22, n = (dx, dy) => `${f1(115 + s * (dx + mo * dx / 90))} ${f1(dy + v * dy / 26)}`; return `M${x} 83 Q${n(34, 86)} ${n(44, 74)} M${n(32, 84)} Q${n(46, 96)} ${n(60, 100)} M${n(42, 92)} Q${n(46, 112)} ${n(56, 126)} M${x} 83 Q${n(26, 104)} ${n(34, 122)} M${n(46, 78)} L${n(54, 66)} M${n(52, 98)} L${n(66, 114)}`; }).join(' '));
    // tim (sau xương ức, mỏm tim chếch sang trái người) + quai động mạch chủ, thân động mạch phổi, tĩnh mạch chủ trên
    const hy = lerp(110, 122, v), Y = d => f1(hy + d);
    dat('tim', S([[120, hy - 34], [137, hy - 36], [150, hy - 24], [152, hy - 8], [144, hy + 4], [128, hy + 3], [117, hy - 8], [114, hy - 22]], true));
    dat('timSang', `M122 ${Y(-27)} Q132 ${Y(-32)} 142 ${Y(-24)}`);
    hinh.timMach.innerHTML =
      `<path d="M116.5 ${Y(-28)} L116.5 ${Y(-50)} Q120 ${Y(-52)} 123.5 ${Y(-50)} L123.5 ${Y(-30)} Z" fill="url(#mpTinhMach)" stroke="#2F5073" stroke-width="1.1" stroke-linejoin="round"/>`
      + `<path d="M124 ${Y(-31)} Q124 ${Y(-49)} 133.5 ${Y(-49)} Q143 ${Y(-49)} 143.5 ${Y(-34)} L137 ${Y(-32.5)} Q136.5 ${Y(-42.5)} 132.5 ${Y(-42.5)} Q129.5 ${Y(-42.5)} 129.5 ${Y(-31)} Z" fill="url(#mpDongMach)" stroke="${C.timV}" stroke-width="1.1" stroke-linejoin="round"/>`
      + `<path d="M128.5 ${Y(-47.6)} v-5 M133 ${Y(-49)} v-5 M137.5 ${Y(-47.8)} v-5" stroke="${C.timV}" stroke-width="3.4" stroke-linecap="round"/><path d="M128.5 ${Y(-47.6)} v-5 M133 ${Y(-49)} v-5 M137.5 ${Y(-47.8)} v-5" stroke="#E2574D" stroke-width="1.8" stroke-linecap="round"/>`
      + `<path d="M126 ${Y(-31)} Q136 ${Y(-39.5)} 146 ${Y(-33)} L144 ${Y(-27.5)} Q136 ${Y(-33)} 128 ${Y(-27)} Z" fill="url(#mpTinhMach)" stroke="#2F5073" stroke-width="1.05" stroke-linejoin="round"/>`;
    // thành bụng: nở nhẹ khi hít vào; đậm lên khi cơ bụng co
    const nb = v * 8, bCo = cl(tt.bung);
    dat('bung', S([[54 - nb * 0.4, 214], [80, Math.max(209, yb + 12)], [115, Math.max(213, yb + 16)], [150, Math.max(209, yb + 12)], [176 + nb * 0.4, 214], [168 + nb * 0.35, 262], [115, 268], [62 - nb * 0.35, 262]], true));
    hinh.bung.setAttribute('opacity', (0.08 + 0.52 * bCo).toFixed(2));
    dat('bungNet', `M115 ${f1(Math.max(215, yb + 18))} V266 M${f1(84 - nb * 0.2)} 232 Q115 236 ${f1(146 + nb * 0.2)} 232 M${f1(86 - nb * 0.2)} 250 Q115 254 ${f1(144 + nb * 0.2)} 250`);
    hinh.bungNet.setAttribute('opacity', (0.1 + 0.55 * bCo).toFixed(2));
    hinh.nBung.setAttribute('fill', tt.bung > 0.3 ? C.co : C.mo);

    // ===== ĐẦU (mặt cắt dọc) =====
    const dich = AM[tt.am] || AM.nghi;
    if (!kh) kh = JSON.parse(JSON.stringify(dich));
    const k = 1 - Math.exp(-dt * 16);   // khẩu hình chuyển dần ~60 ms
    kh.luoi.forEach((p, i) => { p[0] = lerp(p[0], dich.luoi[i][0], k); p[1] = lerp(p[1], dich.luoi[i][1], k); });
    for (const key of ['ham', 'moi', 'tron', 'vom']) kh[key] = lerp(kh[key], dich[key] + (key === 'ham' ? tt.hamThem || 0 : 0), k);
    kh.f = lerp(kh.f || 0, dich.f || 0, k); kh.ong = lerp(kh.ong || 0, dich.ong || 0, k);
    const gH = -kh.ham * Math.PI / 180, J = p => quay(p, KHOP, gH);                      // xương, răng: toạ độ gốc lúc hàm khép hẳn
    const gD = -(kh.ham - HAM_NGHI) * Math.PI / 180, Jd = (p, w) => quay(p, KHOP, gD * (w == null ? 1 : w));   // da: toạ độ gốc lấy theo ảnh (tư thế nghỉ)
    // lưỡi: đầu lưỡi đi theo hàm, gốc lưỡi gần như đứng yên; mặt dưới lưỡi tựa trên sàn miệng
    const luoi = kh.luoi.map((p, i) => quay(p, KHOP, gH * W_HAM[i]));
    dat('luoi', S([...luoi, [129, 193], [100, 177], J([80, 165]), J([72, 158]), J([65.5, 149])], true));
    dat('cauMong', S([J([68.5, 166]), J([75, 168.5]), J([85, 171]), [105, 181], [124, 192], [127, 200], [103, 191], J([83, 181.5]), J([69, 177])], true));
    {
      const tam = J([104, 168]);   // gần giữa khối lưỡi, dùng để lấy điểm lùi vào trong mặt lưng
      const vao = (q, d) => { const dx = tam[0] - q[0], dy = tam[1] - q[1], L = Math.hypot(dx, dy) || 1; return [q[0] + dx / L * d, q[1] + dy / L * d]; };
      const lung = []; for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { const u = j / 4; lung.push([lerp(luoi[i][0], luoi[i + 1][0], u), lerp(luoi[i][1], luoi[i + 1][1], u)]); }
      lung.push(luoi[6]);
      dat('luoiSang', S(lung.slice(2, 18).map(q => vao(q, 3.4))));
      const gocCo = J([68.3, 165]);   // mặt trong xương cằm, chỗ bám của cơ cằm lưỡi
      dat('luoiTho', [3, 6, 9, 12, 15, 18, 21].map(i => { const t = vao(lung[i], 8), m = [(gocCo[0] + t[0]) / 2 - (t[1] - gocCo[1]) * 0.12, (gocCo[1] + t[1]) / 2 + (t[0] - gocCo[0]) * 0.12]; return `M${f1(gocCo[0])} ${f1(gocCo[1])} Q${f1(m[0])} ${f1(m[1])} ${f1(t[0])} ${f1(t[1])}`; }).join(' '));
      const gai = []; for (let i = 3; i < 22; i++) for (let h = 0; h < 2; h++) { const u = ((i * 7 + h * 3) % 5) / 5, q = [lerp(lung[i][0], lung[i + 1][0], u), lerp(lung[i][1], lung[i + 1][1], u)]; gai.push([vao(q, 1.7 + h * 2.2 + ((i + h) % 3) * 0.4), 0.5 + ((i + 2 * h) % 3) * 0.12]); }
      dat('luoiGai', gai.map(([c, r]) => `M${f1(c[0] - r)} ${f1(c[1])}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`).join(''));
    }
    const gl = luoi[3]; hinh.nLuoi.setAttribute('x', f1(gl[0] - 14)); hinh.nLuoi.setAttribute('y', f1(gl[1] + 22));
    // Môi và đường viền da nửa mặt dưới. Môi trên gắn với hàm trên (đứng yên), môi dưới + cằm xoay theo hàm dưới.
    // Chu môi (o, u): hai môi đưa ra trước; khép môi (m, lúc nghỉ): môi dưới lên chạm môi trên; âm f: môi dưới chạm răng cửa trên.
    const chu = kh.tron * 5.5, kp = cl(kh.moi);
    const A1 = [39.9 - chu * 0.2, 115.6], A2 = [39.3 - chu * 0.6, 121], LS = [37.5 - chu, 125.6 - (1 - kp) * 0.9], LF0 = [37.3 - chu * 1.05, 128.7 - (1 - kp) * 1.3];
    const UL = [41.2 - chu * 0.9, 131.4 - (1 - kp) * 1.7 - kh.tron * 0.6], ULi = [46.8 - chu * 0.3, UL[1] - 2.4];
    let LL = Jd([41.6, 132.5]), LF = Jd([39.9, 135.7]), LI = Jd([40.3, 139.8]), LJ = Jd([43, 146.2]), LLi = Jd([47.8, 133.8]);
    let nang = (LL[1] - (UL[1] + 0.9)) * kp;                 // khép môi: kéo môi dưới lên
    if (kh.tron > 0.05) nang = Math.max(nang, (LL[1] - UL[1]) - (7 + (1 - kh.tron) * 20));   // chu môi: khe môi không quá rộng
    if (tt.am === 'br' && tt.thanh > 0.05) nang -= Math.abs(Math.sin(now * Math.PI * 5)) * 2.2;   // rung môi (quay chậm)
    LL = [LL[0] - chu, LL[1] - nang]; LF = [LF[0] - chu * 1.05, LF[1] - nang * 0.9]; LI = [LI[0] - chu * 0.9, LI[1] - nang * 0.7]; LJ = [LJ[0] - chu * 0.4, LJ[1] - nang * 0.3]; LLi = [LLi[0] - chu * 0.3, LLi[1] - nang * 0.8];
    if (kh.f > 0.01) { LL = [lerp(LL[0], 46.2, kh.f), lerp(LL[1], 131.6, kh.f)]; LF = [lerp(LF[0], 44.2, kh.f), lerp(LF[1], 134.6, kh.f)]; LI = [lerp(LI[0], 43.6, kh.f), lerp(LI[1], 138.6, kh.f)]; LLi = [lerp(LLi[0], 50.5, kh.f), lerp(LLi[1], 133.6, kh.f)]; }
    LL[1] = Math.max(LL[1], UL[1] + 0.9);
    const khe = Math.max(0, LL[1] - UL[1] - 0.9);            // khe hở giữa hai môi (đơn vị hình nghiêng)
    const SU = Jd([46.4, 155.4]), PG = Jd([45.4, 165.8]), PG2 = Jd([47.6, 174.6]), ME = Jd([55.2, 181.4]);
    const duoiCam = [Jd([68, 183.2], 0.8), Jd([80, 183], 0.5), Jd([90, 183.2], 0.22)];
    const vienTren = [[36.4, 109.5], A1, A2, LS, LF0, UL, ULi], vienDuoi = [LLi, LL, LF, LI, LJ, SU, PG, PG2, ME, ...duoiCam, ...CO_TRUOC];
    dat('daNet', S(vienTren) + ' ' + S(vienDuoi));
    dat('daDay', S(vienTren) + ' ' + S(vienDuoi));
    dat('daClip', 'M99.7 -82.4 L48.7 1.3 L50 33.9 L43.6 61.8 L26.1 92 L23.6 96 L24.5 100 L27.2 103.8 L34 107.8 L36.4 109.5 ' + S(vienTren).replace('M', 'L') + ' ' + S(vienDuoi).replace('M', 'L') + ' L108 258 L104 272 L236 272 L218.9 210.6 L210.4 108.3 L248.7 10.6 L195.5 -82.4 Z');
    dat('moiT', S([LS, LF0, [UL[0] - 0.3, UL[1]], [ULi[0], ULi[1] + 0.5], [ULi[0] + 0.4, ULi[1] - 3.2], [LS[0] + 5.5, LS[1] + 0.6]], true));
    dat('moiD', S([[LL[0] - 0.2, LL[1]], LF, LI, [LI[0] + 5, LI[1] + 0.6], [LLi[0] + 0.6, LLi[1] + 3.6], [LLi[0], LLi[1] - 0.3]], true));
    dat('kheGiay', PL([ULi, LLi])); hinh.kheGiay.setAttribute('opacity', khe > 0.4 ? 1 : 0);
    // đường thở (miệng → họng → thanh quản → khí quản); lưỡi vẽ đè lên
    dat('hong', S([[UL[0] - 3, UL[1] - 1], [50, 121], [58, 120], [80, 114], [120, 113], [150, 104], [162, 98], [164, 118], [161, 150], [159, 180], [157, 205], [154, 224], [153, 250], [152, 306], [126, 306], [125, 246], [121, 228], [127, 212], [137, 200], [140, 192], J([66, 147]), J([56.5, 136]), [LL[0] - 3, LL[1] + 1]], true));
    dat('vomCung', S([[47.6, 110.4], [58, 107], [90, 106], [130, 106], [132, 110], [120, 113], [80, 114], [60, 119], [55, 122.4], [50.6, 122.6], [47.2, 118]], true));
    // vòm mềm: nâng lên áp thành sau họng (đóng đường mũi) hoặc hạ xuống tựa lưng lưỡi (mở đường mũi); đầu mút là lưỡi gà
    const vG = [131, 110], vM = [lerp(144, 152, kh.vom), lerp(122, 104, kh.vom)], vT = [lerp(150, 165, kh.vom), lerp(138, 106, kh.vom)];
    {
      const tr = [], du = [], N = 10;
      for (let i = 0; i <= N; i++) {
        const t = i / N, a = 1 - t, p = [a * a * vG[0] + 2 * a * t * vM[0] + t * t * vT[0], a * a * vG[1] + 2 * a * t * vM[1] + t * t * vT[1]];
        const tx = 2 * a * (vM[0] - vG[0]) + 2 * t * (vT[0] - vM[0]), ty = 2 * a * (vM[1] - vG[1]) + 2 * t * (vT[1] - vM[1]), L = Math.hypot(tx, ty) || 1;
        const w = (1.6 + 3.6 * Math.sin(Math.PI * Math.min(1, t * 1.35) * 0.5)) * (t > 0.82 ? 1 - (t - 0.82) * 2.2 : 1);
        tr.push([p[0] + ty / L * w, p[1] - tx / L * w]); du.unshift([p[0] - ty / L * w, p[1] + tx / L * w]);
      }
      const dm = [vT[0] + (vT[0] - vM[0]) * 0.22, vT[1] + (vT[1] - vM[1]) * 0.22];
      dat('vomMem', S([...tr, dm, ...du], true));
      dat('vomSang', S(tr.slice(2, 8).map((p, i) => [lerp(p[0], du[N - 2 - i][0], 0.25), lerp(p[1], du[N - 2 - i][1], 0.25)])));
    }
    dat('vomDay', `M-4 101 Q100 104 ${f1(lerp(144, 152, kh.vom))} ${f1(lerp(122, 108, kh.vom))}`);
    // xương hàm dưới (mặt cắt qua khớp cằm) và răng cửa: răng cửa dưới nằm sau răng cửa trên khi khép
    const hamPts = [[58.5, 147], [63, 148.5], [68.5, 160], [68, 171], [62, 178.5], [56.2, 172], [55.6, 158]];
    dat('ham', S(hamPts.map(J), true));
    dat('hamTrong', S(hamPts.map(p => J([lerp(p[0], 62.2, 0.42), lerp(p[1], 163.5, 0.36)])), true));
    dat('rangT', S([[49, 109], [55, 110], [54.4, 120], [50.4, 131.4], [47.4, 130], [47, 118]], true));
    dat('rangD', S([J([51.8, 130]), J([54.8, 132]), J([60.6, 148]), J([59, 153]), J([56, 151]), J([50.4, 139.5])], true));
    hinh.ong.setAttribute('opacity', kh.ong.toFixed(2));
    dat('ong', `M-8 ${f1(UL[1] - 0.6)} L${f1(UL[0] + 7)} ${f1(UL[1] - 0.6)} L${f1(UL[0] + 7)} ${f1(UL[1] + 3.6)} L-8 ${f1(UL[1] + 3.6)} Z`);
    // thanh quản: nắp thanh quản, sụn giáp; nốt cao thì sụn giáp nghiêng về trước (cơ nhẫn giáp kéo dài dây thanh)
    dat('thanhThiet', S([[137, 205], [142, 190], [148, 178], [152.4, 179], [147.4, 194], [141, 206]], true));
    const cao = cl(tt.cao), ngh = cao * 5 * (tt.phong || 1);
    const dGiap = S([[128, 206], [120 - ngh, 216], [119 - ngh, 230], [124, 241]]);
    dat('giap', dGiap); dat('giapV', dGiap);
    const rung = cl(tt.thanh), dy = rung > 0.05 ? Math.sin(now * 2 * Math.PI * 3) * 1.6 * rung : 0, day = 7 - 4 * cao;
    dat('day', `M${f1(122 - ngh)} ${f1(230 - day / 2)} Q137 ${f1(228.6 + dy - day * 0.12)} 150 ${f1(228.8 + dy)} L150 ${f1(231 + dy)} Q137 ${f1(231.2 + dy + day * 0.12)} ${f1(122 - ngh)} ${f1(230 + day / 2)} Z`);
    hinh.day.setAttribute('fill', rung > 0.05 ? C.thanh : '#C58C97');
    // sóng âm thoát ra ở miệng (hoặc mũi với m, n)
    let song = '';
    if (rung > 0.05) {
      const ra = (tt.am === 'm' || tt.am === 'n') ? [20, 100] : [UL[0] - 4, (UL[1] + LL[1]) / 2];
      for (let j = 0; j < 3; j++) { const r = 5 + ((now * 22 + j * 9) % 27); song += `<path d="M${f1(ra[0] - r * 0.35)} ${f1(ra[1] - r)} A${f1(r)} ${f1(r)} 0 0 0 ${f1(ra[0] - r * 0.35)} ${f1(ra[1] + r)}" opacity="${((1 - r / 33) * cl(0.35 + tt.to)).toFixed(2)}"/>`; }
    }
    hinh.song.innerHTML = song;
    hinh.nDay.setAttribute('fill', rung > 0.05 ? C.thanh : C.chu);

    // ===== NHÌN THẲNG: cằm hạ + miệng mở theo đúng góc mở hàm và khe môi của hình nghiêng =====
    {
      const ha = Math.max(0, (ME[1] - 181.4)) * TI_LE_THANG, h = khe * TI_LE_THANG;      // cằm hạ; chiều cao miệng mở
      const vien = HAM_THANG.map(p => [p[0] + (p[0] - 86) * 0.012 * ha * em((p[1] - 84) / 14) * -1, p[1] + ha * em((p[1] - 79) / 25)]);
      dat('tHamV', S(vien));
      dat('tHam', S(vien) + ' L122 74 L50 74 Z');
      dat('tBong', S([[69, 99], [71.2, 101.5 + ha * 0.5], [73.2, 105 + ha], [76.2, 107.8 + ha], [80.4, 110.6 + ha], [86, 112.2 + ha], [91.6, 110.6 + ha], [95.8, 107.8 + ha], [98.8, 105 + ha], [100.8, 101.5 + ha * 0.5], [103, 99]]) + ' L103 92 L69 92 Z');
      const mo2 = h > 0.22, cx = 86.1;
      hinh.tMo.setAttribute('display', mo2 ? '' : 'none'); hinh.tKhep.setAttribute('display', mo2 ? 'none' : '');
      hinh.tMoiDuoi.setAttribute('cx', cx); hinh.tMoiDuoi.setAttribute('cy', f1(91.7 + ha * 0.55 + h * 0.5));
      hinh.tMoiDuoi.setAttribute('rx', f1(2.3 * (1 - 0.3 * kh.tron)));
      if (mo2) {
        // khi dàn môi: hai mép nhọn, viền trên gần phẳng; khi chu môi: thu hẹp và tròn lại. Môi trên chỉ nhích lên ít, môi dưới theo hàm đi xuống.
        const hw = 10.6 * (1 - 0.56 * kh.tron) * (1 - 0.12 * cl(h / 8)), nangT = h * (0.16 + 0.14 * kh.tron);
        const yt = 86.5 - nangT, ybm = yt + h, yc = lerp(yt + h * 0.34, yt + h * 0.5, kh.tron), kx = hw * (0.52 + 0.3 * kh.tron);
        const yt2 = yt - h * (0.1 + 0.2 * kh.tron), yb2 = ybm + h * 0.3, f = x => x.toFixed(2);
        const d = `M${f(cx - hw)} ${f(yc)} C${f(cx - kx)} ${f(yt2)} ${f(cx + kx)} ${f(yt2)} ${f(cx + hw)} ${f(yc)} C${f(cx + kx)} ${f(yb2)} ${f(cx - kx)} ${f(yb2)} ${f(cx - hw)} ${f(yc)} Z`;
        ['tClip', 'tMoi', 'tLong', 'tVien'].forEach(n => dat(n, d));
        const lenLuoi = tt.am === 's' || tt.am === 'i' || tt.am === 'e' || tt.am === 'n' ? 0.5 : tt.am === 'a' || tt.am === 'h' ? 0.2 : 0.34;   // lưỡi lấp bấy nhiêu phần khoang nhìn thấy
        const ryL = Math.max(0.6, h * (0.3 + lenLuoi * 0.5)), cyL = ybm + h * 0.12 + ryL * 0.25 - h * lenLuoi * 0.3;
        hinh.tLuoi.setAttribute('cx', cx); hinh.tLuoi.setAttribute('cy', f(cyL)); hinh.tLuoi.setAttribute('rx', f(hw * 0.74)); hinh.tLuoi.setAttribute('ry', f(ryL));
        hinh.tLuoiSang.setAttribute('cx', cx); hinh.tLuoiSang.setAttribute('cy', f(cyL - ryL * 0.55)); hinh.tLuoiSang.setAttribute('rx', f(hw * 0.36)); hinh.tLuoiSang.setAttribute('ry', f(Math.max(0.2, ryL * 0.16)));
      }
      // hai nét đứt nối miệng với ô phóng to: gốc ở hai mép miệng, đi theo miệng khi mở
      const sx = x => -9.3 + 0.1255 * (11.5 + 8.75 * x), sy = y => -17.65 + 0.1255 * (297.5 + 8.75 * y);
      dat('oDay', `M${f1(sx(97.6))} ${f1(sy(85.4))} L135 77 M${f1(sx(97.2))} ${f1(sy(88 + h * 0.7))} L135 124`);
    }

    // ===== Thanh môn nhìn từ trên (phía trước ở bên trái) =====
    {
      const cx = 50, cy = 223, A = [cx - 13 - cao * 6.5, cy];
      let mo2;
      if (rung > 0.05) mo2 = 0.3 + 2.0 * rung * (tt.bien || 1) * (0.5 + 0.5 * Math.sin(now * 2 * Math.PI * 3));   // khép – mở theo chu kỳ (quay chậm)
      else if (tt.am === 's' || tt.am === 'f' || tt.am === 'h') mo2 = 6.0;
      else mo2 = Math.abs(tt.khi) > 0.3 ? 9.5 : 7.5;
      const be = 5.5 - cao * 3.0;
      const dayTm = s => S([A, [cx, cy + s * mo2 * 0.45], [cx + 14, cy + s * mo2 * 0.85], [cx + 17.5, cy + s * (mo2 * 0.85 + 3.2)], [cx + 4, cy + s * (mo2 * 0.45 + be * 1.5)], [A[0] + 2.5, cy + s * 2.5]], true);
      dat('dayT', dayTm(-1)); dat('dayP', dayTm(1));
      const kheD = S([A, [cx, cy - mo2 * 0.45], [cx + 14, cy - mo2 * 0.85], [cx + 18.5, cy], [cx + 14, cy + mo2 * 0.85], [cx, cy + mo2 * 0.45]], true);
      dat('tmKhe', kheD); dat('tmKheClip', kheD);
      dat('tmVong', [0, 1, 2].map(j => `M${cx + 1 + j * 5.5} ${cy - 9} Q${cx + 4 + j * 5.5} ${cy} ${cx + 1 + j * 5.5} ${cy + 9}`).join(' '));
      dat('tmGia', [-1, 1].map(s => S([[A[0] - 1, cy + s * 3], [cx - 2, cy + s * (mo2 * 0.45 + be * 1.5 + 2.2)], [cx + 12, cy + s * (mo2 * 0.85 + 7.5)], [cx + 19, cy + s * (mo2 * 0.85 + 8)], [cx + 16, cy + s * (mo2 * 0.85 + 12.5)], [cx, cy + s * (mo2 * 0.45 + be * 1.5 + 8.6)], [A[0] - 2, cy + s * 9]], true)).join(' '));
      dat('tmPheu', [-1, 1].map(s => { const x = cx + 17.6, y = cy + s * (mo2 * 0.85 + 2.2); return `M${f1(x - 2.6)} ${f1(y)} a2.6 3 0 1 0 5.2 0 a2.6 3 0 1 0 -5.2 0`; }).join(' '));
      hinh.nTm2.textContent = rung > 0.05 ? 'khép lại và rung (quay chậm)' : Math.abs(tt.khi) < 0.02 ? 'mở, không nín hơi ở cổ' : mo2 >= 9 ? 'mở rộng để thở' : 'mở: hơi đi qua, không rung';
    }

    // ===== Ô phóng to: lưỡi ở lát cắt đứng ngang qua răng hàm, hàm dưới hạ theo cùng góc mở hàm =====
    {
      const hm = Math.max(0, kh.ham - HAM_NGHI) * 1.05;
      const bang = NGANG[tt.am] === undefined ? null : NGANG[tt.am];
      const dichN = XN.map((x, i) => bang ? bang[i < 4 ? i : 6 - i] : vomN(x) + 1.7);
      if (!kh.ngang) kh.ngang = dichN.slice();
      kh.ngang = kh.ngang.map((y, i) => lerp(y, dichN[i], k));
      const mat = XN.map((x, i) => [x, Math.max(vomN(x) + 1.7, kh.ngang[i] + (bang ? hm * 0.85 : 0))]);
      dat('ngKhoang', `M22 36 ${PL(XN.map(x => [x, vomN(x)])).replace('M', 'L')} L98 36 L98 ${f1(72 + hm)} Q60 ${f1(88 + hm)} 22 ${f1(72 + hm)} Z`);
      dat('ngLuoi', S([[23.4, 71 + hm], [23.6, mat[0][1] + 4], ...mat, [96.4, mat[6][1] + 4], [96.6, 71 + hm], [82, 78.5 + hm], [60, 80.5 + hm], [38, 78.5 + hm]], true));
      dat('ngSang', S(mat.slice(1, 6).map((p, i) => [p[0], p[1] + 3.2 + (i === 2 ? 0.6 : 0)])));
      dat('ngRanh', `M60 ${f1(mat[3][1] + 1.2)} V${f1(Math.min(72 + hm, mat[3][1] + 13))}`);
      dat('ngRangD', (y => { const r = x => `M${x} ${y} h13 q1.6 0 1.6 -1.8 v-5 q0 -3.2 -3.2 -3.2 q-1.8 1.6 -4.9 0 q-3.1 -1.6 -4.9 0 q-3.2 0 -3.2 3.2 v5 q0 1.8 1.6 1.8 Z`; return r(10.4) + r(96.6); })(f1(56.2 + hm)));
      const hamN = x => `M${x} ${f1(56 + hm)} h15.6 q3 12 -1 23 q-6.6 6.4 -13.4 0 q-4.4 -11 -1.2 -23 Z`;
      dat('ngHam', hamN(9.2) + hamN(95.2));
      dat('ngHamTrong', [17, 103].map(x => `M${x - 4.4} ${f1(63 + hm)} q4.4 -3 8.8 0 q1.2 7 -1.2 13 q-3.2 2.6 -6.4 0 q-2.4 -6 -1.2 -13 Z`).join(' '));
      dat('ngSan', `M23 ${f1(77 + hm)} Q60 ${f1(93 + hm)} 97 ${f1(77 + hm)}`);
      const dongChu = tt.am === 's' ? ['mép lưỡi chạm', 'răng hàm'] : tt.am === 'a' || tt.am === 'h' ? ['lưỡi hạ thấp,', 'phẳng'] : tt.am === 'i' ? ['lưỡi nâng cao'] : tt.am === 'e' ? ['lưỡi nâng vừa'] : tt.am === 'o' || tt.am === 'u' ? ['lưỡi lùi', 'về sau'] : ['lưỡi thả lỏng'];
      hinh.ngChu.innerHTML = dongChu.map((t, i) => `<tspan x="171" dy="${i ? 10 : 0}">${t}</tspan>`).join('');
      hinh.ngHoi.innerHTML = tt.am === 's' && tt.khi < -0.05 ? [0, 1, 2].map(j => `<circle cx="60" cy="${f1(vomN(60) + 2.6 + ((now * 3 + j / 3) % 1) * (mat[3][1] - vomN(60) - 4))}" r="1.7"/>`).join('') : '';
    }

    // ===== Bài cảm âm: sóng âm vào tai, bóng suy nghĩ =====
    hinh.taiSong.innerHTML = tt.tai > 0.02 ? [0, 1, 2].map(j => { const u = (now * 0.9 + j / 3) % 1, x = 6 + u * 24, h = 13 - u * 7;
      return `<path d="M${f1(x)} ${f1(72 - h)} Q${f1(x + h * 0.55)} 72 ${f1(x)} ${f1(72 + h)}" opacity="${(tt.tai * Math.sin(Math.PI * u)).toFixed(2)}"/>`; }).join('') : '';
    hinh.bong.setAttribute('visibility', tt.bong ? 'visible' : 'hidden');
    if (tt.bong) {
      hinh.bongChu.textContent = tt.bong; hinh.bongVien.setAttribute('stroke-dasharray', tt.bongMo ? '4 3' : 'none');
      hinh.bongChu.setAttribute('opacity', tt.bongMo ? (0.72 + 0.28 * Math.sin(now * 4)).toFixed(2) : 1);
    }

    // ===== Chỗ nên cảm thấy (hồng toả mềm, nhấp nháy nhẹ) =====
    const camSet = new Set(tt.cam || []), nhip = (0.74 + 0.2 * Math.sin(now * 4)).toFixed(2);
    const tron = (x, y, rx, ry) => `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${rx}" ry="${ry}" opacity="${nhip}"/>`;
    let ct = '';
    if (camSet.has('suon')) ct += tron(115 - 74 - mo * 0.5, 164, 13, 31) + tron(115 + 74 + mo * 0.5, 164, 13, 31);
    if (camSet.has('bung')) ct += tron(115, yb + 34, 54, 25);
    if (camSet.has('nguc')) ct += tron(115, 70, 46, 27);
    hinh.camThan.innerHTML = ct;
    let cd = '';
    if (camSet.has('mui')) cd += tron(28, 100, 11, 9);
    if (camSet.has('mat')) cd += tron(40, 92, 18, 24);
    if (camSet.has('moi')) cd += tron(UL[0] + 3, (UL[1] + LL[1]) / 2, 10, 10);
    if (camSet.has('dauLuoi')) cd += tron(luoi[0][0] + 2, luoi[0][1] - 1, 9, 7.5);
    hinh.camDau.innerHTML = cd;
    hinh.camNgang.innerHTML = camSet.has('meLuoi') ? tron(25, 40.5, 7, 7) + tron(95, 40.5, 7, 7) : '';

    // ===== Luồng hơi (chấm xanh), đi liền từ mũi/miệng xuống khí quản rồi vào phổi =====
    const suc = Math.abs(tt.khi), dir = Math.sign(tt.khi);
    if (suc > 0.02) {
      const quaMui = tt.duong === 'mui' || tt.am === 'm' || tt.am === 'n', yM = (UL[1] + LL[1]) / 2;
      const tren = quaMui ? [[14, 105], [34, 101], [46, 90], [90, 88], [140, 90], [160, 104]]
        : [[UL[0] - 10, yM], [56, Math.max(yM - 3, 124)], [90, (palY(90) + luoi[2][1]) / 2], [122, (palY(122) + luoi[3][1]) / 2], [156, 122]];
      const duong = [...tren, [160, 160], [152, 200], [140, 226], [139, 284]];
      const L = [0]; for (let i = 1; i < duong.length; i++) L.push(L[i - 1] + Math.hypot(duong[i][0] - duong[i - 1][0], duong[i][1] - duong[i - 1][1]));
      const Ld = L[L.length - 1], tong = Ld + 150;
      const sinh = suc * 30 * dt;
      for (let q = sinh; q > 0; q--) if (hat.length < 70 && Math.random() < q) hat.push({ s: dir > 0 ? 0 : tong, dir, nh: Math.random() < 0.5 ? -1 : 1, lech: Math.random() });
      const vt = 70 + 150 * suc;
      hat.forEach(h => { h.s += h.dir * vt * dt; });
      hat = hat.filter(h => h.s >= 0 && h.s <= tong && h.dir === dir);
      let dD = '', dT = '';
      for (const h of hat) {
        if (h.s <= Ld) {
          let i = 1; while (i < L.length - 1 && L[i] < h.s) i++;
          const t = (h.s - L[i - 1]) / Math.max(1e-3, L[i] - L[i - 1]), a = duong[i - 1], b = duong[i];
          dD += `<circle cx="${f1(lerp(a[0], b[0], t))}" cy="${f1(lerp(a[1], b[1], t))}" r="2.2"/>`;
        } else {
          const u = (h.s - Ld) / 150;   // trong thân: khí quản → phế quản → lan ra trong phổi
          let x, y;
          if (u < 0.4) { x = 115; y = 26 + u / 0.4 * 34; }
          else { const w = (u - 0.4) / 0.6; x = 115 + h.nh * (12 + w * (30 + 28 * h.lech)); y = 60 + w * (30 + 60 * h.lech); }
          dT += `<circle cx="${f1(x)}" cy="${f1(y)}" r="2.2" opacity="${u < 0.4 ? 1 : (1 - (u - 0.4) / 0.6 * 0.6).toFixed(2)}"/>`;
        }
      }
      hinh.hoiDau.innerHTML = dD; hinh.hoiThan.innerHTML = dT;
    } else { hat = []; hinh.hoiDau.innerHTML = ''; hinh.hoiThan.innerHTML = ''; }
  }

  // ---------- Lời giải thích theo pha ----------
  const LOI = {
    hit: 'Hít vào dùng hai nhóm cơ: cơ hoành co lại, hạ xuống và phẳng ra; cơ liên sườn ngoài nâng sườn lên và mở sang hai bên. Lồng ngực rộng ra nên áp suất trong phổi giảm, không khí tự tràn vào. Bụng và eo nở vì tạng bị cơ hoành đẩy xuống. Vai đứng yên.',
    giu: 'Giữ: cơ hoành và cơ liên sườn vẫn giữ sườn mở. Thanh môn (khe giữa hai dây thanh) để mở, không nín ở cổ.',
    tho: 'Thở ra bằng miệng thành tiếng "fff" (vòm mềm nâng, đóng đường mũi). Lúc đầu phổi tự co lại nhờ đàn hồi, còn cơ hoành và cơ liên sườn ngoài nhả DẦN để hãm, cho hơi ra chậm (cách giữ hơi này thanh nhạc gọi là appoggio). Về cuối, cơ bụng và cơ liên sườn trong co lại để đẩy tiếp phần hơi còn lại.',
    xiNghe: 'Im lặng một giây để app nghe tiếng ồn phòng. Thở nhẹ như bình thường.',
    xiCho: 'Chuẩn bị: hít sâu bằng mũi (cơ hoành hạ, sườn mở), rồi đặt lưỡi cho âm "s": đầu lưỡi tựa sau răng cửa dưới, phiến lưỡi áp gần gờ lợi, hai hàm răng gần khít.',
    xi: 'Xì "s": thanh môn mở, dây thanh không rung. Phiến lưỡi áp gần gờ lợi (không chạm kín), hơi đi qua khe hẹp ở giữa lưỡi rồi đập vào răng cửa thành tiếng s. Lúc đầu cơ hoành và cơ liên sườn ngoài nhả dần để hãm hơi; về cuối, cơ bụng (cơ ngang bụng, cơ chéo bụng) và cơ liên sườn trong co dần để đẩy nốt phần hơi còn lại.',
    lay: 'Lấy hơi trước khi ngân: cơ hoành và cơ liên sườn ngoài co, sườn và bụng nở ra. Vai không nhô lên.',
    nghe: 'Nghe mẫu: thở nhẹ bằng mũi, vòm mềm hạ. Ngay trước khi hát, hít vào bằng cơ hoành và sườn.',
    ngan: 'Ngân: hai dây thanh khép lại, luồng hơi từ phổi làm chúng rung (hàng trăm lần mỗi giây, hình đang quay chậm). Vòm mềm nâng lên chặn đường mũi. Nốt càng cao, cơ nhẫn giáp càng kéo dây thanh dài, căng và mỏng hơn. Dây thanh trên hình dài ngắn theo cao độ bạn đang ngân (minh họa).',
    m: 'Ngân "m": môi khép, vòm mềm hạ nên tiếng đi ra đường mũi. Dây thanh vẫn khép và rung.',
    n: 'Âm "n": đầu lưỡi chạm gờ lợi, vòm mềm hạ, tiếng đi ra mũi; rồi lưỡi rời ra để mở nguyên âm.',
    br: 'Rung môi: môi khép lỏng, luồng hơi đẩy môi rung. Dây thanh khép và rung cùng lúc. Sức cản ở môi giúp dây thanh rung nhẹ, ít tốn sức.',
    ong: 'Ống hút: môi ngậm kín ống, sức cản ở ống làm áp suất trong miệng tăng, dây thanh rung nhẹ và đều hơn.',
    h: 'Âm "h": thanh môn mở cho hơi đi qua, cơ bụng nảy một nhịp ngắn; ngay sau đó dây thanh khép lại để vào "a".',
    xong: 'Nghỉ: thở bình thường.'
  };
  window.MoPhong = { gan, ve, LOI, AM: Object.keys(AM) };
})();
