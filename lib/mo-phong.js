// Mô phỏng cơ thể khi tập: phổi + cơ hoành + lồng ngực (nhìn thẳng), mặt cắt dọc giữa đầu cổ
// (lưỡi, môi, hàm, vòm mềm, thanh quản) và thanh môn nhìn từ trên xuống.
// Hình vẽ là SƠ ĐỒ đơn giản hoá, đúng vị trí và hướng chuyển động, không đúng tỉ lệ tuyệt đối.
//
// Cách dùng: MoPhong.gan(phanTu) một lần, rồi mỗi khung hình gọi MoPhong.ve(tt) với
//   tt = { vol: 0..1 thể tích phổi, khi: +1 hít vào / −1 thở ra / 0 đứng yên (độ lớn = sức luồng hơi),
//          duong: 'mui' | 'mieng', am: 'nghi'|'a'|'e'|'i'|'o'|'u'|'s'|'f'|'m'|'n'|'br'|'ong'|'h',
//          thanh: 0..1 dây thanh rung, cao: 0..1 cao độ trong quãng giọng, to: 0..1 âm lượng,
//          hoanh: 0..1 cơ hoành co, suon: 0..1 cơ liên sườn ngoài co, bung: 0..1 cơ bụng co, chu: lời giải thích }
(function () {
  // Ảnh nền nhân vật (vẽ bằng Google Flow) nằm ở media/ cạnh lib/; cơ quan bên trong vẽ bằng SVG đặt chồng lên.
  const MEDIA = ((document.currentScript && document.currentScript.src) || '').replace(/lib\/mo-phong\.js.*$/, 'media/');
  const NS = 'http://www.w3.org/2000/svg';
  const C = {
    da: '#F4D1B6', daBong: '#E4BA9A', daV: '#6B4A3A', vien: '#6B4A3A',
    ao: '#BBDDF0', aoCo: '#A4CEE6', xQuang: '#DDECF5',
    xuong: '#EAD7B9', xuongV: '#8D6F5A', suonKem: '#F3E4CB', sun: '#D6E4ED', sunV: '#7C93A3',
    phoi: '#F5B5BF', phoiV: '#C46F7C', tim: '#E24E45', timV: '#8A2822',
    co: '#E0725E', coNhat: '#F3C5BA',
    luoi: '#EE8B99', luoiV: '#6B4A3A', khoang: '#FFFDF9', mui: '#E2EFF6',
    hoi: '#3588C9', chu: '#23455E', mo: '#62788A', thanh: '#8F68CC', cam: '#FF5FA2'
  };
  const lerp = (a, b, t) => a + (b - a) * t, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const el = (tag, at, cha) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (cha) cha.appendChild(e); return e; };
  const P = pts => pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  // Đường cong mượt đi qua các điểm (Catmull-Rom → Bézier).
  const S = (pts, dong) => {
    const n = pts.length, g = i => pts[dong ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
    let d = 'M' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1);
    for (let i = 0; i < (dong ? n : n - 1); i++) {
      const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
      d += ` C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)} ${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)} ${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
    }
    return d + (dong ? 'Z' : '');
  };
  const quay = (p, o, goc) => { const c = Math.cos(goc), s = Math.sin(goc), x = p[0] - o[0], y = p[1] - o[1]; return [o[0] + x * c - y * s, o[1] + x * s + y * c]; };

  // ---------- Khẩu hình từng âm (toạ độ phần đầu, mặt quay sang trái) ----------
  // luoi: 7 điểm mặt trên lưỡi từ đầu lưỡi tới gốc lưỡi (khi hàm ở vị trí gốc), ham: góc mở hàm (độ),
  // moi: 0 hở … 1 khép kín, tron: 0..1 môi tròn/chu ra, vom: 0 vòm mềm hạ (mở đường mũi) … 1 nâng (đóng đường mũi)
  const NGHI = [[52, 119], [65, 113.5], [90, 111.5], [116, 112], [137, 119], [148, 152], [144, 186]];   // lúc nghỉ lưng lưỡi áp sát vòm miệng, không có khe hở
  const F_LUOI = [[57, 136], [68, 127], [92, 121], [118, 120], [140, 131], [150, 156], [146, 186]];   // khe hẹp trên lưỡi cho hơi thổi qua miệng (f, br)
  const AM = {
    nghi: { luoi: NGHI, ham: 2, moi: 1, tron: 0, vom: 0 },
    a: { luoi: [[59, 147], [74, 145], [98, 140], [124, 138], [143, 148], [154, 170], [150, 190]], ham: 11, moi: 0, tron: 0, vom: 1 },
    e: { luoi: [[57, 140], [70, 128], [93, 120], [118, 121], [138, 135], [148, 160], [146, 188]], ham: 6, moi: 0, tron: 0, vom: 1 },
    i: { luoi: [[56, 138], [68, 123], [88, 115], [113, 115], [134, 128], [143, 158], [142, 188]], ham: 3, moi: 0, tron: 0, vom: 1 },
    o: { luoi: [[59, 146], [74, 141], [99, 131], [124, 123], [143, 132], [152, 160], [148, 189]], ham: 7, moi: 0.35, tron: 0.8, vom: 1 },
    u: { luoi: [[59, 147], [74, 142], [99, 128], [126, 116], [145, 124], [152, 158], [147, 189]], ham: 4, moi: 0.55, tron: 1, vom: 1 },
    s: { luoi: [[56, 137], [62, 125], [80, 121], [106, 123], [133, 133], [146, 156], [145, 188]], ham: 1, moi: 0, tron: 0, vom: 1 },
    f: { luoi: F_LUOI, ham: 1.5, moi: 0, tron: 0, vom: 1, f: 1 },
    m: { luoi: NGHI, ham: 2, moi: 1, tron: 0, vom: 0 },
    n: { luoi: [[55, 124], [63, 116], [86, 119], [114, 122], [138, 134], [149, 158], [146, 187]], ham: 3, moi: 0, tron: 0, vom: 0 },
    br: { luoi: F_LUOI, ham: 2, moi: 1, tron: 0.3, vom: 1 },
    ong: { luoi: [[58, 143], [72, 137], [97, 127], [123, 120], [142, 130], [151, 158], [147, 188]], ham: 3, moi: 0.75, tron: 1, vom: 1, ong: 1 },
    h: { luoi: [[59, 147], [74, 145], [98, 140], [124, 138], [143, 148], [154, 170], [150, 190]], ham: 9, moi: 0, tron: 0, vom: 1 }
  };
  // Lưỡi nhìn từ trước: độ cao mặt lưỡi tại 7 điểm từ mép trái sang mép phải (y nhỏ = cao; vòm miệng giữa ≈ 4, mặt nhai răng hàm ≈ 26)
  const NGANG = { nghi: [24, 15, 10, 9, 10, 15, 24], a: [33, 31, 30, 30, 30, 31, 33], e: [25, 17, 13, 12, 13, 17, 25], i: [22, 12, 7, 6, 7, 12, 22],
    o: [27, 20, 16, 15, 16, 20, 27], u: [23, 13, 8, 7, 8, 13, 23], s: [22, 12, 9, 18, 9, 12, 22], n: [22, 13, 9, 8, 9, 13, 22], h: [32, 30, 29, 29, 29, 30, 32], ong: [24, 16, 11, 10, 11, 16, 24] };
  const W_HAM = [1, 0.9, 0.7, 0.45, 0.2, 0.05, 0];   // phần lưỡi đi theo hàm
  const KHOP = [140, 104];
  // Hàm dưới trong ảnh nghiêng (toạ độ điểm ảnh gốc 1530×2720): HAM_ANH gồm cả viền nét đen để cắt ảnh, HAM_DA theo mép da để làm mặt nạ
  const KHOP_ANH = [789.2, 1101.6];
  const HAM_ANH = 'M290 1234 L337 1233 L423 1236 L789 1102 L800 1380 L620 1472 L601 1466 L575 1455 L500 1451 L400 1447 L375 1434 L349 1397 L341 1347 L343 1304 L324 1285 L316 1255 L290 1250 Z';
  const HAM_DA = 'M330 1234 L423 1236 L789 1102 L800 1380 L620 1470 L592 1454 L570 1439 L420 1439 L384 1426 L356 1376 L358 1340 L362 1300 L338 1258 Z';                            // khớp thái dương hàm (tâm quay của hàm dưới)
  const palY = x => x < 56 ? 121 : x < 70 ? lerp(120, 113, (x - 56) / 14) : lerp(113, 112, (x - 70) / 60) - Math.sin(cl((x - 70) / 60) * Math.PI) * 3;
  // Vòm hoành (nhìn thẳng): hai vòm, vòm phải (bên trái hình) cao hơn một chút, giữa là gân trung tâm.
  const yHoanh = (x, yd, yb) => { const u = (x - 115) / 96; return yd + (yb - yd) * u * u - 5 * Math.exp(-(((x - 72) / 24) ** 2)) - 3 * Math.exp(-(((x - 158) / 24) ** 2)) + 3 * Math.exp(-(((x - 115) / 14) ** 2)); };

  let goc = null, hinh = {}, hat = [], tCu = 0, kh = null;   // kh: khẩu hình đang hiện (nội suy dần cho mượt)

  function gan(cha) {
    if (!cha) return;
    cha.innerHTML = '';
    const svg = el('svg', { viewBox: '0 0 480 300', role: 'img', 'aria-label': 'Mô phỏng phổi, cơ hoành, lưỡi và thanh quản' }, cha);
    svg.style.cssText = 'width:100%;height:100%;display:block';
    el('style', {}, svg).textContent = 'text{paint-order:stroke;stroke:#F9F5E9;stroke-width:3px;stroke-linejoin:round}';
    const nhan = (x, y, t, cha2, anchor) => { const e = el('text', { x, y, 'font-size': 11, fill: C.chu, 'text-anchor': anchor || 'start', 'font-family': '-apple-system, Segoe UI, sans-serif' }, cha2); e.textContent = t; return e; };

    const defs = el('defs', {}, svg);
    el('rect', { x: 0, y: 0, width: 480, height: 300, fill: '#F9F5E9' }, svg);   // cùng màu nền giấy của ảnh Flow
    // Mask làm vùng miệng trong suốt nhẹ, mép mờ mịn dần ra má, không tạo lỗ khoét gắt
    const gLoMo = el('radialGradient', { id: 'mpLoMo', cx: '50%', cy: '50%', r: '50%' }, defs);
    el('stop', { offset: '0%', 'stop-color': '#1C1C1C' }, gLoMo);
    el('stop', { offset: '50%', 'stop-color': '#3A3A3A' }, gLoMo);
    el('stop', { offset: '74%', 'stop-color': '#9A9A9A' }, gLoMo);
    el('stop', { offset: '90%', 'stop-color': '#E8E8E8' }, gLoMo);
    el('stop', { offset: '100%', 'stop-color': '#FFFFFF' }, gLoMo);
    const maskDa = el('mask', { id: 'mpDaMo', maskUnits: 'userSpaceOnUse', x: 40, y: 15, width: 95, height: 100 }, defs);
    el('rect', { x: 40, y: 15, width: 95, height: 100, fill: '#FFFFFF' }, maskDa);
    el('ellipse', { cx: 86, cy: 87.5, rx: 23.5, ry: 15, fill: 'url(#mpLoMo)' }, maskDa);
    const gCuaSo = el('radialGradient', { id: 'mpCuaSo', cx: '50%', cy: '50%', r: '50%' }, defs);
    el('stop', { offset: '0%', 'stop-color': '#FFFFFF' }, gCuaSo);
    el('stop', { offset: '55%', 'stop-color': '#E6E6E6' }, gCuaSo);
    el('stop', { offset: '82%', 'stop-color': '#707070' }, gCuaSo);
    el('stop', { offset: '100%', 'stop-color': '#000000' }, gCuaSo);
    const gMaHong = el('radialGradient', { id: 'mpMaHong', cx: '50%', cy: '50%', r: '50%' }, defs);
    el('stop', { offset: '0%', 'stop-color': '#F28E93', 'stop-opacity': '0.38' }, gMaHong);
    el('stop', { offset: '60%', 'stop-color': '#F28E93', 'stop-opacity': '0.16' }, gMaHong);
    el('stop', { offset: '100%', 'stop-color': '#F28E93', 'stop-opacity': '0' }, gMaHong);
    const fLuoiMo = el('filter', { id: 'mpLuoiMo', x: '-20%', y: '-20%', width: '140%', height: '140%' }, defs);
    el('feGaussianBlur', { stdDeviation: '1.2' }, fLuoiMo);
    const fNguc = el('filter', { id: 'mpNgucMo', x: '-15%', y: '-15%', width: '130%', height: '130%' }, defs);
    el('feGaussianBlur', { stdDeviation: '7' }, fNguc);

    const dauPath = S([[86, 17.5], [108, 22.5], [120, 41], [122, 61], [116.5, 82], [104, 99.5], [86, 107], [68, 99.5], [55.5, 82], [50, 61], [52, 41], [64, 22.5]], true);
    const xQuangPath = S([[88, 28], [142, 28], [174, 42], [198, 78], [206, 132], [202, 184], [180, 204], [115, 208], [50, 204], [28, 184], [24, 132], [32, 78], [56, 42]], true);
    const xQuangClip = S([[84, -10], [146, -10], [186, 28], [212, 74], [218, 136], [214, 194], [190, 212], [115, 216], [40, 212], [16, 194], [12, 136], [18, 74], [44, 28]], true);
    el('clipPath', { id: 'mpDauCat' }, defs).appendChild(el('path', { d: dauPath }));
    el('clipPath', { id: 'mpXQuangCat' }, defs).appendChild(el('path', { d: xQuangClip }));
    el('clipPath', { id: 'mpCat' }, defs).appendChild(el('rect', { x: -120, y: -80, width: 500, height: 478 }));

    // ===== Hình 1, nhìn thẳng: đầu hơi to mềm dễ thương, áo phông xanh nhạt, nhìn xuyên không viền =====
    nhan(8, 14, 'Nhìn thẳng', svg).setAttribute('font-weight', '600');
    // Ảnh Flow 1530×2720 thu nhỏ 0,1255; hinhTrai đặt trong hệ toạ độ ảnh để cơ quan khớp với người trong ảnh.
    const gTrai = el('g', { transform: 'translate(-9.3,-17.65) scale(0.1255)' }, svg);
    el('clipPath', { id: 'mpAnhTrai' }, defs).appendChild(el('rect', { x: 90, y: 300, width: 1350, height: 2120 }));
    el('image', { href: MEDIA + 'nen-thang.jpg', x: 0, y: 0, width: 1530, height: 2720, 'clip-path': 'url(#mpAnhTrai)', preserveAspectRatio: 'none' }, gTrai);
    // Hàm dưới nhìn thẳng (môi dưới tới cằm): kéo giãn xuống quanh đường miệng khi há, để cằm hạ cùng lúc với hình nghiêng
    el('clipPath', { id: 'mpCamThang' }, defs).appendChild(el('path', { d: 'M520 1056 L995 1056 L965 1110 L915 1165 L855 1208 L771 1228 L688 1208 L615 1165 L565 1110 Z' }));
    hinh.camThang = el('g', { display: 'none' }, gTrai);
    el('image', { href: MEDIA + 'nen-thang.jpg', x: 0, y: 0, width: 1530, height: 2720, 'clip-path': 'url(#mpCamThang)', preserveAspectRatio: 'none' }, hinh.camThang);
    const hinhTrai = el('g', { transform: 'translate(11.5,297.5) scale(8.75)' }, gTrai);
    const an = el('g', { display: 'none' }, svg);   // phần vẽ người cũ (không hiện, chỉ giữ để mã cập nhật không lỗi)
    el('path', { d: 'M70 96 Q71 113 60 138 L112 138 Q101 113 102 96 Z', fill: C.da, stroke: C.vien, 'stroke-width': 1.9, 'stroke-linejoin': 'round' }, an);   // cổ ngắn và rộng
    el('path', { d: 'M70 101 Q86 113 102 101 L102 108 Q86 118 70 108 Z', fill: C.daBong }, an);
    // Khí quản nhìn xuyên qua da cổ với các vòng sụn ngang màu kem
    el('rect', { x: 82, y: 110, width: 8, height: 26, rx: 3, fill: '#F4D7CE', opacity: 0.72 }, an);
    el('path', { d: 'M82 111 V136 M90 111 V136', fill: 'none', stroke: '#9A7866', 'stroke-width': 0.9, opacity: 0.7 }, an);
    for (let y = 112.5; y <= 132; y += 3.5) {
      el('rect', { x: 82.4, y, width: 7.2, height: 2.1, rx: 0.9, fill: C.suonKem, stroke: '#9A7866', 'stroke-width': 0.55, opacity: 0.88 }, an);
    }
    el('path', { d: 'M51.5 60 C44.5 57.5 43 64.5 45 70.5 C46.5 74.8 51 75.5 53 72.5 Z', fill: C.da, stroke: C.vien, 'stroke-width': 1.9, 'stroke-linejoin': 'round' }, an);     // tai trái đơn giản
    el('path', { d: 'M120.5 60 C127.5 57.5 129 64.5 127 70.5 C125.5 74.8 121 75.5 119 72.5 Z', fill: C.da, stroke: C.vien, 'stroke-width': 1.9, 'stroke-linejoin': 'round' }, an); // tai phải đơn giản
    el('path', { d: 'M49 62.5 Q45.7 66.2 48.5 70.2 M123 62.5 Q126.3 66.2 123.5 70.2', fill: 'none', stroke: C.vien, 'stroke-width': 1.2, 'stroke-linecap': 'round' }, an);
    // Lớp nền da đầu + khoang miệng nhìn xuyên dịu sau môi (cắt gọn trong đường viền đầu)
    // Cửa sổ nhìn xuyên vùng miệng: lưỡi hiện rõ ở giữa, mờ dần ra mép rồi hoà vào da trong ảnh
    const maskMieng = el('mask', { id: 'mpMieng', maskUnits: 'userSpaceOnUse', x: 50, y: 60, width: 72, height: 55 }, defs);
    el('ellipse', { cx: 86, cy: 87.5, rx: 22, ry: 14, fill: 'url(#mpCuaSo)' }, maskMieng);
    const dauTrong = el('g', { mask: 'url(#mpMieng)' }, defs);   // không vẽ trên mặt (user bỏ 21/12), chỉ dùng cho ô phóng to
    el('ellipse', { cx: 86, cy: 87.5, rx: 22, ry: 14, fill: '#F6DCCB' }, dauTrong);
    const ng = el('g', { id: 'mpNg', transform: 'translate(66.8,70.8) scale(0.32)' }, dauTrong);
    hinh.ngKhoang = el('path', { fill: '#C9707C', opacity: 0.35 }, ng);
    hinh.ngVom = el('path', { fill: '#E9CDB4', stroke: 'none', opacity: 0.85 }, ng);
    hinh.ngHam = el('path', { fill: C.xuong, stroke: 'none', opacity: 0.1 }, ng);
    hinh.ngSan = el('path', { fill: 'none', stroke: '#E49FA8', 'stroke-width': 1.0, 'stroke-linecap': 'round', opacity: 0.14 }, ng);
    const gNg = el('radialGradient', { id: 'mpLuoiNg', cx: '50%', cy: '25%', r: '70%' }, defs);
    el('stop', { offset: '0%', 'stop-color': '#F7AAB4' }, gNg);
    el('stop', { offset: '60%', 'stop-color': '#E57E8D' }, gNg);
    el('stop', { offset: '100%', 'stop-color': '#BF5C6E' }, gNg);
    hinh.ngLuoi = el('path', { fill: 'url(#mpLuoiNg)', stroke: '#9A4E58', 'stroke-width': 1.6, 'stroke-linejoin': 'round', opacity: 1 }, ng);
    hinh.ngRan = el('path', { fill: 'none', stroke: '#D97B88', 'stroke-width': 0.7, 'stroke-linecap': 'round', opacity: 0.45 }, ng);
    hinh.ngRangT = el('path', { fill: '#FFFBF4', stroke: '#C9A98F', 'stroke-width': 1.2, opacity: 0.8 }, ng);
    hinh.ngRangD = el('path', { fill: '#FFFBF4', stroke: '#C9A98F', 'stroke-width': 1.2, opacity: 0.8 }, ng);
    hinh.ngHoi = el('g', { fill: C.hoi }, ng);
    hinh.camNgang = el('g', { fill: C.cam }, ng);
    // Lớp da khuôn mặt phủ vùng miệng, mờ mịn vào giữa bằng mask; má hồng nhẹ + nét cười khép mỉm dễ thương
    el('path', { d: dauPath, fill: C.da, mask: 'url(#mpDaMo)' }, an);
    el('ellipse', { cx: 63.5, cy: 73.5, rx: 6.8, ry: 3.8, fill: 'url(#mpMaHong)' }, an);
    el('ellipse', { cx: 108.5, cy: 73.5, rx: 6.8, ry: 3.8, fill: 'url(#mpMaHong)' }, an);
    el('path', { d: dauPath, fill: 'none', stroke: C.vien, 'stroke-width': 1.95, 'stroke-linejoin': 'round' }, an);
    el('path', { d: 'M63.5 51.2 Q70.5 46.8 77.2 50.6 M94.8 50.6 Q101.5 46.8 108.5 51.2', fill: 'none', stroke: C.vien, 'stroke-width': 1.65, 'stroke-linecap': 'round' }, an);   // lông mày cong dịu
    el('ellipse', { cx: 71.2, cy: 61.2, rx: 2.95, ry: 3.4, fill: '#3E271C' }, an);                                                                      // mắt trái
    el('ellipse', { cx: 100.8, cy: 61.2, rx: 2.95, ry: 3.4, fill: '#3E271C' }, an);                                                                     // mắt phải
    el('circle', { cx: 70.2, cy: 59.9, r: 1.05, fill: '#FFFDF9', opacity: 0.9 }, an);                                                                   // điểm sáng mắt trái
    el('circle', { cx: 99.8, cy: 59.9, r: 1.05, fill: '#FFFDF9', opacity: 0.9 }, an);                                                                   // điểm sáng mắt phải
    el('path', { d: 'M86.4 67.2 Q87.0 71.2 85.8 72.9 Q85.0 73.4 84.5 72.8', fill: 'none', stroke: C.vien, 'stroke-width': 1.45, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, an);   // mũi nét móc nhỏ
    hinh.mKhep = el('path', { d: 'M78.5 85.2 Q86 88.4 93.5 85.2', fill: 'none', stroke: '#7A4A3A', 'stroke-width': 0.55, opacity: 0.85, 'stroke-linecap': 'round' }, hinhTrai);              // môi khép cười mỉm nâu mềm
    // Miệng mở nhìn thẳng: độ mở lấy từ khe môi ở hình mặt cắt dọc (cùng tỉ lệ ảnh nên hai hình khớp nhau); không vẽ răng
    hinh.mMo = el('g', { display: 'none' }, hinhTrai);
    const cpMieng = el('clipPath', { id: 'mpMiengMo' }, defs);
    hinh.mClip = el('path', {}, cpMieng);
    const fDa = el('filter', { id: 'mpDaMieng', x: '-20%', y: '-50%', width: '140%', height: '200%' }, defs); el('feGaussianBlur', { stdDeviation: 0.7 }, fDa);
    el('ellipse', { cx: 86.2, cy: 86.4, rx: 12.2, ry: 2.6, fill: '#FED2AD', filter: 'url(#mpDaMieng)' }, hinh.mMo);   // che nét môi khép có sẵn trong ảnh
    hinh.mMoi = el('path', { fill: '#C9756E', stroke: '#C9756E', 'stroke-width': 1.8, 'stroke-linejoin': 'round' }, hinh.mMo);
    hinh.mLong = el('path', { fill: '#4A1F26' }, hinh.mMo);
    hinh.mLuoi = el('ellipse', { fill: '#D9737E', 'clip-path': 'url(#mpMiengMo)' }, hinh.mMo);
    hinh.mVien = el('path', { fill: 'none', stroke: '#3B2018', 'stroke-width': 0.75, 'stroke-linejoin': 'round' }, hinh.mMo);
    // Chú thích cho phần lưỡi nhìn từ trước (gọn bên phải đầu, tránh đè hình bên phải)
    // Ô phóng to vùng miệng (nhìn xuyên, lát cắt qua răng hàm), dùng lại chính hình lưỡi ở miệng nên chạy cùng lúc
    const oTo = el('g', {}, svg);
    el('path', { d: 'M99 109 L135 76 M99 119 L135 126', fill: 'none', stroke: '#9AAAB8', 'stroke-width': 0.8, 'stroke-dasharray': '2 2' }, oTo);
    el('rect', { x: 135, y: 70, width: 72, height: 60, rx: 9, fill: '#FBE9E0', stroke: '#B89A8A', 'stroke-width': 1 }, oTo);
    el('clipPath', { id: 'mpOTo' }, defs).appendChild(el('rect', { x: 135, y: 70, width: 72, height: 60, rx: 9 }));
    const oToTrong = el('g', { 'clip-path': 'url(#mpOTo)' }, oTo);
    // hệ toạ độ hinhTrai → svg: x' = -9,3 + 0,1255·(11,5 + 8,75x); phóng ×1,9 quanh tâm miệng (86; 86,8) đặt về (171; 100)
    const toTrong = el('g', { transform: 'translate(-9.3,-17.65) scale(0.1255) translate(11.5,297.5) scale(8.75) translate(162.9,73.1) scale(1.9) translate(-86,-86.8)' }, oToTrong);
    el('use', { href: '#mpNg' }, toTrong);
    const nho = (x, y, t, a) => { const e = nhan(x, y, t, oTo, a); e.setAttribute('font-size', 7.2); return e; };
    nho(171, 67, 'vòm miệng', 'middle');
    nho(137, 139, 'răng hàm 2 bên', 'start');
    hinh.ngChu = nhan(171, 150, '', svg, 'middle'); hinh.ngChu.setAttribute('font-size', 8.4); hinh.ngChu.setAttribute('font-weight', '600');

    // ===== Thân: áo phông cổ tròn vai dốc, tay áo loe, cánh tay buông sát thân, vùng nhìn xuyên hòa vào áo =====
    const than = el('g', { transform: 'translate(30.46,117.09) scale(0.4834)' }, hinhTrai);
    const armG = el('g', {}, an);
    el('path', { d: S([[-1, 108], [-4, 165], [-2, 228], [0, 252], [6, 268], [16, 268], [22, 252], [23, 228], [26, 165], [27, 112]], true), fill: C.da, stroke: C.vien, 'stroke-width': 3.3, 'stroke-linejoin': 'round' }, armG);       // tay trái
    el('path', { d: S([[231, 108], [234, 165], [232, 228], [230, 252], [224, 268], [214, 268], [208, 252], [207, 228], [204, 165], [203, 112]], true), fill: C.da, stroke: C.vien, 'stroke-width': 3.3, 'stroke-linejoin': 'round' }, armG);   // tay phải
    el('path', { d: 'M-2 114 L27 114 L26 123 L-3 121 Z M203 114 L232 114 L233 121 L204 123 Z', fill: C.daBong }, armG);
    hinh.thanVien = el('path', { fill: C.ao, stroke: C.vien, 'stroke-width': 3.3, 'stroke-linejoin': 'round' }, an);
    const sleeveG = el('g', {}, an);
    el('path', { d: 'M46 25 Q18 33 -13 108 L26 120 L43 80 Q44 50 46 25 Z', fill: C.ao, stroke: C.vien, 'stroke-width': 3.3, 'stroke-linejoin': 'round' }, sleeveG);       // tay áo trái loe
    el('path', { d: 'M184 25 Q212 33 243 108 L204 120 L187 80 Q186 50 184 25 Z', fill: C.ao, stroke: C.vien, 'stroke-width': 3.3, 'stroke-linejoin': 'round' }, sleeveG);   // tay áo phải loe
    el('path', { d: 'M83 11 Q115 37 147 11 L149 18 Q115 46 81 18 Z', fill: C.aoCo, stroke: C.vien, 'stroke-width': 2.8, 'stroke-linejoin': 'round' }, sleeveG);         // cổ áo tròn
    hinh.bung = el('path', { fill: C.co }, than);
    el('path', { d: xQuangPath, fill: C.xQuang, opacity: 0.72, filter: 'url(#mpNgucMo)' }, than);
    const xRayG = el('g', { 'clip-path': 'url(#mpXQuangCat)' }, than);
    // Khí quản tiếp nối từ cổ xuống giữa ngực và chia đôi phế quản
    el('path', { d: 'M108.2 31 V63 M121.8 31 V63', fill: 'none', stroke: '#9A7866', 'stroke-width': 1.2 }, xRayG);
    el('path', { d: 'M108.6 31 H121.4 V63 H108.6 Z', fill: '#F4D7CE', opacity: 0.72 }, xRayG);
    el('path', { d: 'M115 62 Q102 68 92 84 M115 62 Q128 68 138 84', fill: 'none', stroke: '#EED6CB', 'stroke-width': 9, 'stroke-linecap': 'round' }, xRayG);
    el('path', { d: 'M115 62 Q102 68 92 84 M115 62 Q128 68 138 84', fill: 'none', stroke: '#9A7866', 'stroke-width': 9.6, 'stroke-linecap': 'round', opacity: 0.28 }, xRayG);
    for (let y = 32; y <= 58; y += 6) {
      el('rect', { x: 108.8, y, width: 12.4, height: 3.4, rx: 1.5, fill: C.suonKem, stroke: '#9A7866', 'stroke-width': 0.9 }, xRayG);
    }
    hinh.phoiT = el('path', { fill: C.phoi, stroke: C.phoiV, 'stroke-width': 1.5, 'stroke-linejoin': 'round' }, xRayG);
    hinh.phoiP = el('path', { fill: C.phoi, stroke: C.phoiV, 'stroke-width': 1.5, 'stroke-linejoin': 'round' }, xRayG);
    hinh.hoiThan = el('g', { fill: C.hoi }, xRayG);
    hinh.suon = el('g', { fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, xRayG);
    hinh.lienSuon = el('path', { fill: 'none', stroke: C.co, 'stroke-width': 2.2, 'stroke-linecap': 'round' }, xRayG);
    hinh.lienSuonT = el('path', { fill: 'none', stroke: '#934895', 'stroke-width': 2.2, 'stroke-linecap': 'round' }, xRayG);
    // Tim đặt SAU xương ức (nằm giữa sườn và xương ức), lệch sang trái người để phần lớn tim lộ ra bên phải xương ức
    const timG = el('g', {}, xRayG);
    hinh.timMach = el('g', {}, timG);
    hinh.tim = el('path', { fill: C.tim, stroke: C.timV, 'stroke-width': 1.5, 'stroke-linejoin': 'round' }, timG);
    // Xương ức màu kem có cán ức rộng ở trên, thân ức và mỏm kiếm ở dưới (vẽ đè lên tim)
    el('path', { d: 'M102 34 Q115 39 128 34 Q129 43 122 53 L121 112 Q118 126 115 130 Q112 126 109 112 L108 53 Q101 43 102 34 Z', fill: C.suonKem, stroke: C.xuongV, 'stroke-width': 1.5, 'stroke-linejoin': 'round' }, xRayG);
    el('path', { d: 'M109 53 H121', fill: 'none', stroke: C.xuongV, 'stroke-width': 1.0, opacity: 0.55 }, xRayG);
    hinh.hoanh = el('path', { fill: 'none', 'stroke-linecap': 'round' }, xRayG);
    hinh.nPhoi = nhan(60, 104, 'phổi', than, 'middle');
    hinh.nHoanh = nhan(115, 0, 'cơ hoành', than, 'middle');
    el('path', { d: 'M180 82 L250 58', fill: 'none', stroke: '#8B9AA6', 'stroke-width': 1.3, 'stroke-dasharray': '3 3', 'stroke-linecap': 'round' }, than);
    hinh.nSuon = nhan(254, 58, 'cơ liên sườn', than, 'start');
    hinh.camThan = el('g', { fill: C.cam }, than);
    hinh.nBung = nhan(115, 250, 'cơ bụng', than, 'middle');
    hinh.nVai = nhan(6, 30, '', than);

    // ===== Dải dưới: chú giải =====
    const cg = el('g', {}, svg);
    el('rect', { x: 6, y: 288, width: 12, height: 8, rx: 3, fill: C.co, opacity: 0.85 }, cg); nhan(22, 295, 'đậm = cơ đang co', cg).setAttribute('font-size', 9.5);
    el('circle', { cx: 112, cy: 292, r: 4.5, fill: C.cam, opacity: 0.65 }, cg); nhan(121, 295, 'hồng = chỗ nên cảm thấy', cg).setAttribute('font-size', 9.5);
    el('circle', { cx: 240, cy: 292, r: 2.5, fill: C.hoi }, cg); nhan(247, 295, 'chấm xanh = luồng hơi', cg).setAttribute('font-size', 9.5);

    // ===== Đầu cổ: mặt cắt dọc giữa kiểu s2 (đầu trọc nhìn nghiêng trái có mặt, tai, cổ, vai áo xanh nhạt) =====
    // Ảnh Flow nhìn nghiêng làm nền; phần bên trong (mũi, miệng, họng, thanh quản, cột sống) hiện qua cửa sổ mờ mép.
    const gPhai = el('g', { transform: 'translate(292.9,-17.65) scale(0.1255)' }, svg);
    el('clipPath', { id: 'mpAnhPhai' }, defs).appendChild(el('rect', { x: 200, y: 300, width: 1200, height: 2120 }));
    el('image', { href: MEDIA + 'nen-nghieng.jpg', x: 0, y: 0, width: 1530, height: 2720, 'clip-path': 'url(#mpAnhPhai)', preserveAspectRatio: 'none' }, gPhai);
    // Hàm dưới trong ảnh (môi dưới, cằm, dưới cằm) cắt riêng ra và quay quanh khớp thái dương hàm theo độ mở hàm.
    // Ảnh gốc là lúc nghỉ (ham = 2°); chỗ cằm cũ để trống thì tô màu nền.
    hinh.hamXoa = el('path', { d: 'M240 1238 L337 1238 L423 1240 L440 1320 L470 1430 L480 1462 L240 1530 Z', fill: '#FCF3E8', display: 'none' }, gPhai);
    el('clipPath', { id: 'mpHamAnh' }, defs).appendChild(el('path', { d: HAM_ANH }));
    hinh.hamAnh = el('g', { display: 'none' }, gPhai);
    el('image', { href: MEDIA + 'nen-nghieng.jpg', x: 0, y: 0, width: 1530, height: 2720, 'clip-path': 'url(#mpHamAnh)', preserveAspectRatio: 'none' }, hinh.hamAnh);
    const fDau = el('filter', { id: 'mpDauMoF', x: '-20%', y: '-20%', width: '140%', height: '140%' }, defs);
    el('feGaussianBlur', { stdDeviation: '7' }, fDau);
    const vungTrong = 'M40 44 L60 30 L150 30 L180 60 L198 96 L218 140 L216 300 L112 300 L102 214 L66 178 L44 150 L30 112 Z';
    const maskDau = el('mask', { id: 'mpDauMo', maskUnits: 'userSpaceOnUse', x: -40, y: 0, width: 300, height: 360 }, defs);
    el('path', { d: vungTrong, fill: '#FFFFFF', filter: 'url(#mpDauMoF)' }, maskDau);
    // Không cho phần bên trong lấn ra ngoài da: cắt theo đường viền mặt, cằm, cổ trong ảnh (toạ độ điểm ảnh gốc).
    const maskDaN = el('mask', { id: 'mpDaNghieng', maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: 1530, height: 2720 }, defs);
    // phần trên (sọ, mặt tới môi trên, cổ) đứng yên; phần hàm dưới quay theo hàm; khe giữa hai môi mở ra thì cho thấy khoang miệng
    el('path', { d: 'M600 300 L360 660 L366 800 L336 920 L254 1050 L270 1088 L352 1104 L326 1150 L324 1210 L337 1234 L423 1236 L789 1102 L800 1380 L620 1470 L610 1520 L646 1780 L1240 1780 L1160 1560 L1120 1120 L1300 700 L1050 300 Z', fill: '#FFFFFF' }, maskDaN);
    hinh.hamMask = el('path', { d: HAM_DA, fill: '#FFFFFF' }, maskDaN);
    hinh.kheMoi = el('path', { fill: '#FFFFFF' }, maskDaN);
    const gDa = el('g', { mask: 'url(#mpDaNghieng)' }, gPhai);
    const dau = el('g', { transform: 'translate(131.2,654.4) scale(4.7,4.3)', mask: 'url(#mpDauMo)' }, gDa);
    // Mắt và lông mày trong ảnh vẽ đè lại lên trên, để khoang mũi cao không che mất mắt nhân vật
    const fMat = el('filter', { id: 'mpMatF', x: '-30%', y: '-30%', width: '160%', height: '160%' }, defs);
    el('feGaussianBlur', { stdDeviation: '10' }, fMat);
    const maskMat = el('mask', { id: 'mpMat', maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: 1530, height: 2720 }, defs);
    el('ellipse', { cx: 448, cy: 850, rx: 96, ry: 82, fill: '#FFFFFF', filter: 'url(#mpMatF)' }, maskMat);
    el('image', { href: MEDIA + 'nen-nghieng.jpg', x: 0, y: 0, width: 1530, height: 2720, mask: 'url(#mpMat)', preserveAspectRatio: 'none' }, gPhai);
    // Mắt nhìn nghiêng vẽ lại thành chấm bầu dục như mắt ở hình nhìn thẳng (che mắt kiểu thật trong ảnh bằng màu da)
    const fDaMat = el('filter', { id: 'mpDaMat', x: '-30%', y: '-30%', width: '160%', height: '160%' }, defs); el('feGaussianBlur', { stdDeviation: 5 }, fDaMat);
    el('ellipse', { cx: 449, cy: 868, rx: 64, ry: 52, fill: '#FDD1AC', filter: 'url(#mpDaMat)' }, gPhai);
    el('ellipse', { cx: 441, cy: 866, rx: 17, ry: 33, fill: '#4A2A1E' }, gPhai);
    const dauNgoai = el('g', { transform: 'translate(131.2,654.4) scale(4.7,4.3)' }, gPhai);   // nhãn, luồng hơi, sóng âm: không bị che
    el('path', { d: vungTrong, fill: '#FBEFE6', opacity: 0.6 }, dau);
    hinh.daVien = el('path', { fill: C.da, stroke: C.vien, 'stroke-width': 3.2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, an);
    // Nét mặt bên ngoài (lông mày cong dịu, mắt to có chấm sáng, má hồng nhẹ, cánh mũi nhỏ, tai)
    el('ellipse', { cx: 63, cy: 57, rx: 7.5, ry: 4.2, fill: 'url(#mpMaHong)' }, an);
    el('path', { d: 'M50 35 Q61 28.5 72 34.5', fill: 'none', stroke: C.vien, 'stroke-width': 2.7, 'stroke-linecap': 'round' }, an);
    el('ellipse', { cx: 60, cy: 48, rx: 3.8, ry: 4.7, fill: '#3E271C' }, an);
    el('circle', { cx: 58.9, cy: 46.5, r: 1.35, fill: '#FFFDF9', opacity: 0.9 }, an);
    el('path', { d: 'M30 98 Q35 94 39 98', fill: 'none', stroke: C.vien, 'stroke-width': 1.6, 'stroke-linecap': 'round', opacity: 0.78 }, an);
    el('path', { d: 'M166 68 C170 55 188 55 190 70 C192 85 182 103 170 101 C165 100 164 94 166 87', fill: C.da, stroke: C.vien, 'stroke-width': 2.5, 'stroke-linejoin': 'round' }, an);
    el('path', { d: 'M171 70 C176 64 183 66 183 74 C183 82 177 91 171 91', fill: 'none', stroke: C.vien, 'stroke-width': 1.6, 'stroke-linecap': 'round' }, an);
    el('path', { d: 'M172 78 Q177 80 175 86', fill: 'none', stroke: C.vien, 'stroke-width': 1.4, 'stroke-linecap': 'round' }, an);
    // Cơ gáy + ống tuỷ + cột sống cổ (7 đốt sống, đĩa đệm xanh, mỏm gai)
    el('path', { d: 'M190 106 C202 106 210 112 214 138 C214 186 208 232 214 278 L184 295 L184 106 Z', fill: '#ECC5B4', stroke: '#B08976', 'stroke-width': 1.1 }, dau);
    el('path', { d: 'M189 108 L196 108 L196 292 L189 292 Z', fill: '#FBF2DE', stroke: '#B99E86', 'stroke-width': 0.9 }, dau);
    const cot = el('g', {}, dau);
    for (let i = 0; i < 7; i++) {
      const y = 108 + i * 25;
      el('path', { d: `M196 ${y + 4} L210 ${y + 10} Q212 ${y + 14} 208 ${y + 16} L196 ${y + 13} Z`, fill: C.xuong, stroke: C.xuongV, 'stroke-width': 0.9, 'stroke-linejoin': 'round' }, cot);
      el('rect', { x: 171, y, width: 16, height: 19, rx: 4, fill: C.xuong, stroke: C.xuongV, 'stroke-width': 1.1 }, cot);
      el('rect', { x: 172, y: y + 19.5, width: 14, height: 4.5, rx: 2, fill: '#C2D9E6', stroke: '#8EA6B4', 'stroke-width': 0.6 }, cot);
    }
    // Khung xương nền sọ & sống mũi nằm GỌN bên trong đường viền da mặt
    el('path', { d: 'M56 34 Q92 27 132 31 Q164 56 176 108 L163 108 L154 84 L128 41 L84 39 L62 46 Z', fill: C.xuong, stroke: C.xuongV, 'stroke-width': 1.1, 'stroke-linejoin': 'round' }, dau);
    hinh.mui = el('path', { fill: '#E8F1F6', stroke: '#8E796C', 'stroke-width': 1.3, 'stroke-linejoin': 'round' }, dau);
    // 3 xoăn mũi (trên, giữa, dưới) trong hốc mũi
    el('path', { d: 'M140 56 Q118 52 98 58 Q118 62 142 62 Z M150 72 Q110 67 72 74 Q110 80 150 78 Z M150 91 Q100 87 54 93 Q100 98 148 97 Z', fill: '#EAB2B8', stroke: '#C48A8E', 'stroke-width': 0.9, opacity: 0.78 }, dau);
    el('path', { d: 'M164 96 L174 104 L172 306 L152 306 L154 224 L157 205 L159 180 L161 150 L164 118 Z', fill: '#E7B3A9', stroke: 'none' }, dau);   // thành sau họng: niêm mạc + cơ trước cột sống
    hinh.hong = el('path', { fill: C.khoang, stroke: '#8E7262', 'stroke-width': 1.3, 'stroke-linejoin': 'round' }, dau);       // đường thở: miệng, họng, thanh quản, khí quản
    // Thực quản phía sau khí quản & vòng sụn khí quản (mặt cắt thành trước/sau + cung sụn ngang)
    el('path', { d: 'M156 218 L156 306 L168 306 L168 210 Z', fill: '#F1D0C6', stroke: '#A57E70', 'stroke-width': 1.1, 'stroke-linejoin': 'round' }, dau);
    for (let y = 250; y <= 300; y += 10) {
      el('path', { d: `M126 ${y + 2} Q139 ${y + 4} 152 ${y + 2}`, fill: 'none', stroke: '#E5D8C8', 'stroke-width': 2.2, 'stroke-linecap': 'round' }, dau);
      el('rect', { x: 123, y: y - 1, width: 4.5, height: 6, rx: 2, fill: C.suonKem, stroke: C.xuongV, 'stroke-width': 0.9 }, dau);
      el('rect', { x: 149.5, y: y - 1, width: 4.5, height: 6, rx: 2, fill: C.suonKem, stroke: C.xuongV, 'stroke-width': 0.9 }, dau);
    }
    // Lưỡi có khối: mặt lưng sáng, dưới tối dần; thớ cơ cằm lưỡi (genioglossus) toả hình quạt từ mặt trong cằm; gai lưỡi trên mặt lưng.
    const gLuoi = el('linearGradient', { id: 'mpLuoiKhoi', x1: '0', y1: '0', x2: '0.25', y2: '1' }, defs);
    el('stop', { offset: '0%', 'stop-color': '#F6A3AE' }, gLuoi);
    el('stop', { offset: '45%', 'stop-color': '#E57E8D' }, gLuoi);
    el('stop', { offset: '100%', 'stop-color': '#B9566A' }, gLuoi);
    hinh.cauMong = el('path', { fill: '#D9918A', stroke: '#A86A64', 'stroke-width': 0.8, 'stroke-linejoin': 'round' }, dau);   // cơ cằm móng + cơ hàm móng: sàn miệng dưới lưỡi
    hinh.luoi = el('path', { fill: 'url(#mpLuoiKhoi)', stroke: '#8E4A50', 'stroke-width': 1.3, 'stroke-linejoin': 'round' }, dau);
    hinh.luoiTho = el('path', { fill: 'none', stroke: '#A9475A', 'stroke-width': 0.9, 'stroke-linecap': 'round', opacity: 0.32 }, dau);
    hinh.luoiSang = el('path', { fill: 'none', stroke: '#FFE3E6', 'stroke-width': 3.2, 'stroke-linecap': 'round', opacity: 0.55 }, dau);
    hinh.luoiGai = el('path', { fill: '#C8667A', stroke: 'none', opacity: 0.5 }, dau);
    hinh.vomCung = el('path', { fill: C.xuong, stroke: C.vien, 'stroke-width': 1.2, 'stroke-linejoin': 'round' }, dau);
    hinh.ham = el('path', { fill: C.xuong, stroke: C.vien, 'stroke-width': 1.2, 'stroke-linejoin': 'round' }, dau);
    hinh.rangT = el('path', { fill: '#FFFBF4', stroke: C.vien, 'stroke-width': 1.1, 'stroke-linejoin': 'round' }, dau);
    hinh.rangD = el('path', { fill: '#FFFBF4', stroke: C.vien, 'stroke-width': 1.1, 'stroke-linejoin': 'round' }, dau);
    hinh.vomMem = el('path', { fill: 'none', stroke: '#EA8897', 'stroke-width': 7.5, 'stroke-linecap': 'round' }, dau);
    hinh.luoiGa = el('ellipse', { rx: 3.2, ry: 4.6, fill: '#E57F90', stroke: '#B85D6C', 'stroke-width': 0.8 }, dau);   // lưỡi gà ở đầu vòm mềm
    hinh.moiT = el('path', { fill: '#EEAE9E', stroke: C.vien, 'stroke-width': 1.1, 'stroke-linejoin': 'round' }, an);
    hinh.moiD = el('path', { fill: '#EEAE9E', stroke: C.vien, 'stroke-width': 1.1, 'stroke-linejoin': 'round' }, an);
    hinh.thanhThiet = el('path', { fill: C.xuong, stroke: C.vien, 'stroke-width': 1.2, 'stroke-linejoin': 'round' }, dau);   // nắp thanh quản
    el('ellipse', { cx: 127, cy: 201, rx: 5.5, ry: 3.2, fill: C.xuong, stroke: C.vien, 'stroke-width': 1.1 }, dau);           // xương móng
    hinh.giap = el('path', { fill: 'none', stroke: C.xuongV, 'stroke-width': 3.2, 'stroke-linecap': 'round' }, dau);         // sụn giáp
    el('path', { d: 'M126 244 L152 248', stroke: C.xuongV, 'stroke-width': 3.2, 'stroke-linecap': 'round' }, dau);           // sụn nhẫn
    hinh.day = el('path', { stroke: 'none' }, dau);   // dây thanh (nhìn nghiêng)
    hinh.ong = el('path', { fill: '#FFFDF9', stroke: C.vien, 'stroke-width': 1.4, opacity: 0 }, dau);
    hinh.hoiDau = el('g', { fill: C.hoi }, dauNgoai);
    hinh.song = el('g', { fill: 'none', stroke: C.thanh, 'stroke-width': 1.7, 'stroke-linecap': 'round' }, dauNgoai);
    hinh.camDau = el('g', { fill: C.cam }, dau);
    // Vai & áo phông xanh nhạt ở đáy (che gọn chân cổ/khí quản/cột sống)
    const aoPhai = el('g', {}, an);
    el('path', { d: 'M104 308 Q162 292 214 262 Q244 276 256 305 Q270 365 272 450 L56 450 Q74 370 104 308 Z', fill: C.ao, stroke: C.vien, 'stroke-width': 3.2, 'stroke-linejoin': 'round' }, aoPhai);
    el('path', { d: 'M102 308 Q160 290 214 260 L220 269 Q164 301 106 319 Z', fill: C.aoCo, stroke: C.vien, 'stroke-width': 2.5, 'stroke-linejoin': 'round' }, aoPhai);
    el('path', { d: 'M232 325 Q186 355 170 450 M242 405 L240 450 M152 415 L146 450', fill: 'none', stroke: C.vien, 'stroke-width': 2.0, 'stroke-linecap': 'round' }, aoPhai);
    nhan(242, 14, 'Mặt cắt dọc giữa đầu – cổ', svg).setAttribute('font-weight', '600');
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

    // ===== Thanh môn nhìn từ trên xuống (gọn ở góc dưới trái của vùng hình phải) =====
    const tm = el('g', { transform: 'translate(210,10)' }, svg);
    el('circle', { cx: 50, cy: 223, r: 21, fill: '#EBBAC5', stroke: C.vien, 'stroke-width': 1.8 }, tm);
    hinh.dayT = el('path', { fill: '#FAF4F2', stroke: C.vien, 'stroke-width': 1.15, 'stroke-linejoin': 'round' }, tm);
    hinh.dayP = el('path', { fill: '#FAF4F2', stroke: C.vien, 'stroke-width': 1.15, 'stroke-linejoin': 'round' }, tm);
    nhan(50, 256, 'thanh môn (nhìn từ trên)', tm, 'middle').setAttribute('font-size', 9);
    const tr = nhan(25, 226, 'trước', tm, 'end'); tr.setAttribute('font-size', 8);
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
    const v = cl(tt.vol);

    // ===== THÂN =====
    // Hít vào: vòm hoành hạ và phẳng ra, sườn nâng lên và mở ra hai bên (kiểu quai xô), bụng và eo nở.
    const yd = lerp(122, 160, v), yb = lerp(188, 198, v), mo = v * 7;
    const nSuon = 7, suonD = [];
    const wSuon = [54, 68, 79, 86, 90, 91, 87];
    const ribSpec = [
      [35, 44, 46, 11, 43],
      [51, 63, 66, 6.5, 57],
      [68, 83, 87, 6, 73],
      [85, 103, 108, 6, 89],
      [102, 123, 129, 6, 106],
      [120, 143, 150, 6, 118],
      [138, 163, 171, 22, 134]
    ];
    for (let i = 0; i < nSuon; i++) {
      const sp = ribSpec[i], y = sp[0], nang = (i + 1) / nSuon * v * 8;
      const w = wSuon[i] + mo * (0.4 + 0.6 * i / (nSuon - 1));
      for (const s of [-1, 1]) {
        const a = [115 + s * 6, y - 2], c = [115 + s * (w * 0.68), y - 14 - nang * 0.4], e = [115 + s * w, sp[1] - nang];
        suonD.push({ a, c, e, s, i, w, sp });
      }
    }
    hinh.suon.innerHTML = suonD.map(r => {
      const nang = (r.i + 1) / nSuon * v * 8, sp = r.sp;
      const k = [115 + r.s * (r.w * 0.56), sp[2] - nang];
      const st = [115 + r.s * sp[3], sp[4] - nang * (r.i >= 5 ? 0.4 : 0.35)];
      const cp = r.i <= 4 ? [lerp(k[0], st[0], 0.55), k[1] + 1] : r.i === 5 ? [115 + r.s * 24, 142 - nang * 0.5] : [115 + r.s * 36, 160 - nang * 0.6];
      const dSau = `M${r.a[0]} ${r.a[1]} Q${r.c[0].toFixed(1)} ${r.c[1].toFixed(1)} ${r.e[0].toFixed(1)} ${r.e[1].toFixed(1)}`;
      const c1x = r.e[0] + r.s * 1.2, c1y = r.e[1] + (k[1] - r.e[1]) * 0.85;
      const c2x = k[0] + (r.e[0] - k[0]) * 0.45, c2y = k[1] + 2;
      const dTruoc = `M${r.e[0].toFixed(1)} ${r.e[1].toFixed(1)} C${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${k[0].toFixed(1)} ${k[1].toFixed(1)}`;
      const dSun = `M${k[0].toFixed(1)} ${k[1].toFixed(1)} Q${cp[0].toFixed(1)} ${cp[1].toFixed(1)} ${st[0].toFixed(1)} ${st[1].toFixed(1)}`;
      return `<path d="${dSau}" stroke="${C.suonKem}" stroke-width="3.2" opacity="0.48"/>`
        + `<path d="${dTruoc}" stroke="${C.xuongV}" stroke-width="6.0" opacity="0.9"/><path d="${dTruoc}" stroke="${C.suonKem}" stroke-width="3.9"/>`
        + `<path d="${dSun}" stroke="${C.sunV}" stroke-width="5.6" opacity="0.9"/><path d="${dSun}" stroke="${C.sun}" stroke-width="3.6"/>`;
    }).join('');
    // cơ liên sườn ngoài: thớ chéo giữa hai sườn, chỉ hiện rõ khi đang co
    let ls = '';
    const qd = (r, t) => [(1 - t) ** 2 * r.a[0] + 2 * (1 - t) * t * r.c[0] + t * t * r.e[0], (1 - t) ** 2 * r.a[1] + 2 * (1 - t) * t * r.c[1] + t * t * r.e[1]];
    for (const r of suonD) { if (r.i >= nSuon - 1) continue; for (const t of [0.45, 0.62, 0.78, 0.92]) { const p = qd(r, t); ls += `M${p[0].toFixed(1)} ${(p[1] + 4).toFixed(1)} l${(r.s * 3.5).toFixed(1)} 10 `; } }
    hinh.lienSuon.setAttribute('d', ls); hinh.lienSuon.setAttribute('opacity', (0.08 + 0.9 * cl(tt.suon)).toFixed(2));
    // cơ liên sườn trong: thớ chéo ngược chiều, kéo sườn xuống khi thở ra gắng (cuối hơi)
    let lt = '';
    for (const r of suonD) { if (r.i >= nSuon - 1) continue; for (const t of [0.53, 0.7, 0.85]) { const p = qd(r, t); lt += `M${(p[0] + r.s * 3.5).toFixed(1)} ${(p[1] + 4).toFixed(1)} l${(-r.s * 3.5).toFixed(1)} 10 `; } }
    const st = cl(tt.suonTrong || 0);
    hinh.lienSuonT.setAttribute('d', lt); hinh.lienSuonT.setAttribute('opacity', (0.9 * st).toFixed(2));
    const suonText = st > 0.3 ? ['cơ liên sườn', 'trong'] : ['cơ liên sườn', 'ngoài'];
    hinh.nSuon.innerHTML = suonText.map((t, i) => `<tspan x="254" dy="${i ? 17 : 0}">${t}</tspan>`).join('');
    hinh.nSuon.setAttribute('fill', st > 0.3 ? '#934895' : tt.suon > 0.3 ? C.co : C.mo);
    // vòm hoành (màu san hô rõ ngay cả lúc nghỉ; lúc co đậm và dày hơn)
    const xb = 90 + mo, hp = []; for (let x = 115 - xb; x <= 115 + xb + 0.1; x += xb / 12) hp.push([x, yHoanh(x, yd, yb)]);
    const hCo = cl(tt.hoanh);
    hinh.hoanh.setAttribute('d', S(hp));
    hinh.hoanh.setAttribute('stroke', `rgb(${Math.round(lerp(235, 208, hCo))},${Math.round(lerp(134, 82, hCo))},${Math.round(lerp(116, 62, hCo))})`);
    hinh.hoanh.setAttribute('stroke-opacity', '1');
    hinh.hoanh.setAttribute('stroke-width', (5.0 + 3.8 * hCo).toFixed(1));
    hinh.nHoanh.setAttribute('y', (yHoanh(115, yd, yb) + 16).toFixed(1));
    hinh.nHoanh.setAttribute('fill', tt.hoanh > 0.3 ? '#D0523E' : C.mo);
    // phổi: đáy tựa trên vòm hoành, cạnh ngoài theo lồng ngực (hẹp trên rộng dưới), cạnh trong là trung thất
    const phoi = s => {
      const ngoai = 115 + s * (84 + mo), trong = 115 + s * (s > 0 ? 22 : 12), pts = [[115 + s * 22, 34], [115 + s * 44, 38], [115 + s * 64, 58], [115 + s * (79 + mo * 0.8), 96], [ngoai, yb - 24]];
      for (let k = 0; k <= 8; k++) { const x = lerp(ngoai - s * 3, trong, k / 8); pts.push([x, yHoanh(x, yd, yb) - 3]); }
      pts.push([trong + s * (s > 0 ? 7 : 0), yd - 28]); pts.push([115 + s * 15, 88]); pts.push([115 + s * 13, 52]);
      return S(pts, true);
    };
    hinh.phoiT.setAttribute('d', phoi(-1)); hinh.phoiP.setAttribute('d', phoi(1));
    // tim (nằm sau xương ức, lệch sang phải người xem = trái người nên phần lớn lộ ra cạnh xương ức)
    const hy = lerp(110, 122, v);
    hinh.tim.setAttribute('d', S([[120, hy - 34], [137, hy - 36], [151, hy - 22], [151, hy - 6], [142, hy + 5], [124, hy + 2], [115, hy - 14]], true));
    hinh.timMach.innerHTML =
      `<path d="M118 ${(hy - 30).toFixed(1)} L118 ${(hy - 46).toFixed(1)} L124 ${(hy - 46).toFixed(1)} L124 ${(hy - 32).toFixed(1)} Z" fill="#5584B5" stroke="#2F5073" stroke-width="1.2" stroke-linejoin="round"/>`
      + `<path d="M124 ${(hy - 34).toFixed(1)} Q134 ${(hy - 38).toFixed(1)} 140 ${(hy - 33).toFixed(1)} L138 ${(hy - 28).toFixed(1)} Q132 ${(hy - 32).toFixed(1)} 124 ${(hy - 29).toFixed(1)} Z" fill="#5584B5" stroke="#2F5073" stroke-width="1.1" stroke-linejoin="round"/>`
      + `<path d="M124 ${(hy - 31).toFixed(1)} Q124 ${(hy - 48).toFixed(1)} 133 ${(hy - 48).toFixed(1)} Q142 ${(hy - 48).toFixed(1)} 142 ${(hy - 35).toFixed(1)} L136 ${(hy - 33).toFixed(1)} Q136 ${(hy - 42).toFixed(1)} 132 ${(hy - 42).toFixed(1)} Q129 ${(hy - 42).toFixed(1)} 129 ${(hy - 31).toFixed(1)} Z" fill="${C.tim}" stroke="${C.timV}" stroke-width="1.2" stroke-linejoin="round"/>`
      + `<path d="M128 ${(hy - 47).toFixed(1)} v-4 M132 ${(hy - 48).toFixed(1)} v-4 M136 ${(hy - 47).toFixed(1)} v-4" stroke="${C.timV}" stroke-width="2.2" stroke-linecap="round"/>`;
    // áo phông thân + thành bụng: vai dốc tròn, thân áo gọn hơn tay áo loe, nở nhẹ khi hít vào
    const nb = v * 8;
    hinh.thanVien.setAttribute('d', S([[83, 13], [46, 25], [43, 78], [41 - mo * 0.4, 130], [40 - mo * 0.45, 190], [42 - nb * 0.4, 230], [46 - nb * 0.35, 274], [115, 276], [184 + nb * 0.35, 274], [188 + nb * 0.4, 230], [190 + mo * 0.45, 190], [189 + mo * 0.4, 130], [187, 78], [184, 25], [147, 13], [115, 36]], true));
    hinh.bung.setAttribute('d', S([[54 - nb * 0.4, 214], [80, Math.max(209, yb + 12)], [115, Math.max(213, yb + 16)], [150, Math.max(209, yb + 12)], [176 + nb * 0.4, 214], [168 + nb * 0.35, 262], [115, 268], [62 - nb * 0.35, 262]], true));
    hinh.bung.setAttribute('opacity', (0.08 + 0.52 * cl(tt.bung)).toFixed(2));
    hinh.nBung.setAttribute('fill', tt.bung > 0.3 ? C.co : C.mo);

    // ===== ĐẦU =====
    const dich = AM[tt.am] || AM.nghi;
    if (!kh) kh = JSON.parse(JSON.stringify(dich));
    const k = 1 - Math.exp(-dt * 16);   // khẩu hình chuyển dần ~60 ms
    kh.luoi.forEach((p, i) => { p[0] = lerp(p[0], dich.luoi[i][0], k); p[1] = lerp(p[1], dich.luoi[i][1], k); });
    for (const key of ['ham', 'moi', 'tron', 'vom']) kh[key] = lerp(kh[key], dich[key], k);
    kh.f = lerp(kh.f || 0, dich.f || 0, k); kh.ong = lerp(kh.ong || 0, dich.ong || 0, k);
    const gH = -kh.ham * Math.PI / 180, J = p => quay(p, KHOP, gH);
    // lưỡi: đầu lưỡi đi theo hàm, gốc lưỡi gần như đứng yên; mặt dưới lưỡi là sàn miệng
    const luoi = kh.luoi.map((p, i) => quay(p, KHOP, gH * W_HAM[i]));
    const sanMieng = [[129, 193], [100, 177], J([73, 162]), J([62, 153]), J([56, 147])];   // sàn miệng (cơ hàm móng) ngang bờ dưới xương hàm
    hinh.luoi.setAttribute('d', S([...luoi, ...sanMieng], true));
    hinh.cauMong.setAttribute('d', S([J([58, 152]), J([66, 156]), J([76, 161]), [100, 176], [124, 191], [127, 199], [100, 186], J([76, 172]), J([62, 168])], true));
    {
      const tam = J([104, 168]);   // gần giữa khối lưỡi, dùng để lấy điểm lùi vào trong mặt lưng
      const vao = (q, d) => { const dx = tam[0] - q[0], dy = tam[1] - q[1], L = Math.hypot(dx, dy) || 1; return [q[0] + dx / L * d, q[1] + dy / L * d]; };
      const lung = []; for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { const u = j / 4; lung.push([lerp(luoi[i][0], luoi[i + 1][0], u), lerp(luoi[i][1], luoi[i + 1][1], u)]); }
      lung.push(luoi[6]);
      hinh.luoiSang.setAttribute('d', S(lung.slice(2, 18).map(q => vao(q, 3.2))));
      const goc = J([61, 157]);   // mặt trong xương cằm, chỗ bám của cơ cằm lưỡi
      hinh.luoiTho.setAttribute('d', [3, 6, 9, 12, 15, 18, 21].map(i => { const t = vao(lung[i], 7), m = [(goc[0] + t[0]) / 2 - (t[1] - goc[1]) * 0.12, (goc[1] + t[1]) / 2 + (t[0] - goc[0]) * 0.12]; return `M${goc[0].toFixed(1)} ${goc[1].toFixed(1)} Q${m[0].toFixed(1)} ${m[1].toFixed(1)} ${t[0].toFixed(1)} ${t[1].toFixed(1)}`; }).join(' '));
      const gai = []; for (let i = 3; i < 22; i++) for (let h = 0; h < 3; h++) { const u = ((i * 7 + h * 3) % 5) / 5, q = [lerp(lung[i][0], lung[i + 1][0], u), lerp(lung[i][1], lung[i + 1][1], u)]; gai.push([vao(q, 1.6 + h * 2.1 + ((i + h) % 3) * 0.4), 0.55 + ((i + 2 * h) % 3) * 0.15]); }
      hinh.luoiGai.setAttribute('d', gai.map(([c, r]) => `M${(c[0] - r).toFixed(1)} ${c[1].toFixed(1)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`).join(''));
    }
    const gl = luoi[3]; hinh.nLuoi.setAttribute('x', (gl[0] - 14).toFixed(1)); hinh.nLuoi.setAttribute('y', (gl[1] + 22).toFixed(1));
    // môi: chu tròn thì đưa ra trước và thu hẹp khe; khép thì môi dưới chạm môi trên; âm f thì môi dưới chạm răng cửa trên
    const chu = kh.tron * 6;
    const UL = [38 - chu, 127 - kh.tron * 1.5 + kh.moi * 1.5];
    let LL = J([39, 131]); LL = [LL[0] - chu, LL[1]];
    LL[1] = lerp(LL[1], UL[1] + 0.5, cl(kh.moi));
    if (kh.tron > 0.05 && kh.moi < 0.9) LL[1] = Math.min(LL[1], UL[1] + 4 + (1 - kh.tron) * 6);
    if (kh.f > 0.01) LL = [lerp(LL[0], 46, kh.f), lerp(LL[1], 130, kh.f)];
    if (tt.am === 'br' && tt.thanh > 0.05) LL[1] += Math.abs(Math.sin(now * Math.PI * 5)) * 2.2;  // rung môi (quay chậm)
    {
      const h = Math.max(0, LL[1] - UL[1] - 0.6) * 4.3 / 8.75;   // khe môi: đơn vị đầu nghiêng → đơn vị hình nhìn thẳng
      const mo = h > 0.25;
      hinh.mMo.setAttribute('display', mo ? '' : 'none'); hinh.mKhep.setAttribute('opacity', mo ? 0 : 0.85);
      hinh.camThang.setAttribute('display', mo ? '' : 'none');
      if (mo) hinh.camThang.setAttribute('transform', `translate(0 1056) scale(1 ${(1 + h * 8.75 / 172).toFixed(3)}) translate(0 -1056)`);
      if (mo) {
        // hình thấu kính (hai mép nhọn) khi môi dàn ngang, gần tròn khi môi chu; mép trên chỉ nhích lên ít, môi dưới theo hàm xuống nhiều hơn
        const cx = 86.2, cy = 86.2, hw = 10.6 * (1 - 0.55 * kh.tron), lift = h * (0.38 + 0.12 * kh.tron);
        const ty = (cy - lift * 1.33).toFixed(2), by = (cy + (h - lift) * 1.33).toFixed(2), kx = hw * (0.5 + 0.42 * kh.tron), f = v => v.toFixed(2);
        const d = `M${f(cx - hw)} ${cy} C${f(cx - kx)} ${ty} ${f(cx + kx)} ${ty} ${f(cx + hw)} ${cy} C${f(cx + kx)} ${by} ${f(cx - kx)} ${by} ${f(cx - hw)} ${cy} Z`;
        ['mClip', 'mMoi', 'mLong', 'mVien'].forEach(n => hinh[n].setAttribute('d', d));
        const ly = tt.am === 's' || tt.am === 'i' || tt.am === 'e' ? 0.75 : 1.0;   // lưỡi nhô lên gần khe môi khi nâng
        hinh.mLuoi.setAttribute('cx', cx); hinh.mLuoi.setAttribute('cy', (cy + (h - lift) * ly + h * 0.15).toFixed(2));
        hinh.mLuoi.setAttribute('rx', (hw * 0.62).toFixed(2)); hinh.mLuoi.setAttribute('ry', (h * 0.42).toFixed(2));
      }
    }
    {
      const gocHam = -(kh.ham - 2), moHam = Math.abs(gocHam) > 0.3;
      hinh.hamXoa.setAttribute('display', moHam ? '' : 'none'); hinh.hamAnh.setAttribute('display', moHam ? '' : 'none');
      const tf = `rotate(${gocHam.toFixed(2)} ${KHOP_ANH[0]} ${KHOP_ANH[1]})`;
      hinh.hamAnh.setAttribute('transform', tf); hinh.hamMask.setAttribute('transform', tf);
      const r = gocHam * Math.PI / 180, q = pt => quay(pt, KHOP_ANH, r).map(v => v.toFixed(1)).join(' ');
      hinh.kheMoi.setAttribute('d', moHam ? `M300 1228 L337 1232 L423 1236 L789 1102 L${q([423, 1236])} L${q([337, 1234])} L${q([300, 1240])} Z` : 'M0 0');
    }
    const moiTren = [35 - chu, 120], nhanTrung = [39 - chu * 0.35, 110], moiDuoi = J([38 - chu * 0.8, 136]), lom = J([45, 144]), cam = J([41, 159]), duoiCam = J([62, 178]);
    hinh.daVien.setAttribute('d', S([[50, 34], [51, 10], [72, -13], [108, -23], [148, -24], [188, -13], [215, 14], [226, 52], [218, 98], [202, 140], [196, 182], [212, 266], [104, 314], [106, 258], [104, 214], [96, 190], duoiCam, cam, lom, moiDuoi, LL, UL, moiTren, nhanTrung, [36, 104], [24, 96], [24, 88], [39, 60], [44, 52], [46, 42]], true));
    hinh.moiT.setAttribute('d', S([[38 - chu * 0.3, 116], moiTren, [38 - chu * 0.6, 123], UL, [47, 125], [47, 118]], true));
    hinh.moiD.setAttribute('d', S([LL, [47, 130 + (LL[1] - 131) * 0.6], J([48, 139]), J([43, 142]), moiDuoi], true));
    hinh.mui.setAttribute('d', S([[36, 96], [42, 80], [50, 62], [62, 46], [88, 41], [126, 43], [150, 62], [162, 84], [164, 98], [150, 104], [120, 105], [80, 105], [52, 105], [39, 101]], true));   // khoang mũi cao tới ngang trần hốc mắt
    // đường thở (miệng → họng → thanh quản → khí quản); lưỡi vẽ đè lên
    hinh.hong.setAttribute('d', S([UL, [50, 121], [58, 120], [80, 114], [120, 113], [150, 104], [162, 98], [164, 118], [161, 150], [159, 180], [157, 205], [154, 224], [153, 250], [152, 306], [126, 306], [125, 246], [121, 228], [127, 212], [137, 200], [140, 192], J([58, 142]), J([50, 134]), LL], true));
    hinh.vomCung.setAttribute('d', S([[51, 112], [58, 108], [90, 106], [130, 106], [132, 110], [120, 113], [80, 114], [60, 119], [54, 121]], true));
    const vomTip = [lerp(150, 165, kh.vom), lerp(138, 106, kh.vom)];
    hinh.vomMem.setAttribute('d', S([[131, 110], [lerp(144, 152, kh.vom), lerp(122, 104, kh.vom)], vomTip]));
    { const g0 = Math.atan2(vomTip[1] - lerp(122, 104, kh.vom), vomTip[0] - lerp(144, 152, kh.vom)) * 180 / Math.PI - 90;
      hinh.luoiGa.setAttribute('cx', vomTip[0].toFixed(1)); hinh.luoiGa.setAttribute('cy', vomTip[1].toFixed(1)); hinh.luoiGa.setAttribute('transform', `rotate(${g0.toFixed(1)} ${vomTip[0].toFixed(1)} ${vomTip[1].toFixed(1)})`); }
    hinh.vomDay.setAttribute('d', `M-4 101 Q100 104 ${lerp(144, 152, kh.vom).toFixed(1)} ${lerp(122, 108, kh.vom).toFixed(1)}`);
    hinh.ham.setAttribute('d', S([J([50, 148]), J([56, 150]), J([62, 160]), J([60, 174]), J([50, 176]), J([45, 165]), J([46, 154])], true));
    hinh.rangT.setAttribute('d', S([[49, 109], [55, 110], [54, 120], [50, 131], [47, 130], [47, 118]], true));
    hinh.rangD.setAttribute('d', S([J([49, 132]), J([53, 133]), J([56, 146]), J([51, 151]), J([47, 141])], true));
    hinh.ong.setAttribute('opacity', kh.ong.toFixed(2));
    hinh.ong.setAttribute('d', `M-6 126 L${UL[0] + 8} 126 L${UL[0] + 8} 130 L-6 130 Z`);
    // thanh quản: nắp thanh quản, sụn giáp; nốt cao thì sụn giáp nghiêng về trước (cơ nhẫn giáp kéo dài dây thanh)
    hinh.thanhThiet.setAttribute('d', S([[137, 205], [142, 190], [148, 178], [152, 179], [147, 194], [141, 206]], true));
    const cao = cl(tt.cao), ngh = cao * 5;
    hinh.giap.setAttribute('d', S([[128, 206], [120 - ngh, 216], [119 - ngh, 230], [124, 242]]));
    const rung = cl(tt.thanh), dy = rung > 0.05 ? Math.sin(now * 2 * Math.PI * 3) * 1.6 * rung : 0, day = 7 - 4 * cao;
    hinh.day.setAttribute('d', `M${122 - ngh} ${230 - day / 2} L152 ${229 + dy} L152 ${231 + dy} L${122 - ngh} ${230 + day / 2} Z`);
    hinh.day.setAttribute('fill', rung > 0.05 ? C.thanh : '#BA808B');
    // sóng âm thoát ra ở miệng (hoặc mũi với m, n)
    let song = '';
    if (rung > 0.05) {
      const ra = (tt.am === 'm' || tt.am === 'n') ? [20, 100] : [UL[0] - 3, (UL[1] + LL[1]) / 2];
      for (let j = 0; j < 3; j++) { const r = 5 + ((now * 22 + j * 9) % 27); song += `<path d="M${(ra[0] - r * 0.35).toFixed(1)} ${(ra[1] - r).toFixed(1)} A${r.toFixed(1)} ${r.toFixed(1)} 0 0 0 ${(ra[0] - r * 0.35).toFixed(1)} ${(ra[1] + r).toFixed(1)}" opacity="${((1 - r / 33) * cl(0.35 + tt.to)).toFixed(2)}"/>`; }
    }
    hinh.song.innerHTML = song;
    hinh.nDay.setAttribute('fill', rung > 0.05 ? C.thanh : C.chu);

    // ===== Thanh môn nhìn từ trên (phía trước ở bên trái) =====
    const cx = 50, cy = 223, A = [cx - 13 - cao * 6.5, cy];
    let mo2;
    if (rung > 0.05) mo2 = 0.3 + 2.0 * rung * (0.5 + 0.5 * Math.sin(now * 2 * Math.PI * 3));   // khép – mở theo chu kỳ (quay chậm)
    else if (tt.am === 's' || tt.am === 'f' || tt.am === 'h') mo2 = 6.0;
    else mo2 = Math.abs(tt.khi) > 0.3 ? 9.5 : 7.5;
    const be = 5.5 - cao * 3.0;
    const dayTm = s => S([A, [cx, cy + s * mo2 * 0.45], [cx + 14, cy + s * mo2 * 0.85], [cx + 17.5, cy + s * (mo2 * 0.85 + 3.2)], [cx + 4, cy + s * (mo2 * 0.45 + be * 1.5)], [A[0] + 2.5, cy + s * 2.5]], true);
    hinh.dayT.setAttribute('d', dayTm(-1)); hinh.dayP.setAttribute('d', dayTm(1));
    hinh.nTm2.textContent = rung > 0.05 ? 'khép lại và rung (quay chậm)' : Math.abs(tt.khi) < 0.02 ? 'mở, không nín hơi ở cổ' : mo2 >= 9 ? 'mở rộng để thở' : 'mở: hơi đi qua, không rung';

    // ===== Lưỡi nhìn từ trước (xuyên qua vùng miệng và má dưới trong suốt, mờ dịu không viền) =====
    const dichN = NGANG[tt.am] || NGANG.nghi;
    if (!kh.ngang) kh.ngang = dichN.slice();
    kh.ngang = kh.ngang.map((y, i) => lerp(y, dichN[i], k));
    const hm = kh.ham * 0.8, xsN = [25, 36, 48, 60, 72, 84, 95], vomY = x => 34 - 8 * Math.sin(Math.PI * cl((x - 20) / 80));
    const matLuoi = xsN.map((x, i) => [x, 23.9 + 0.71 * kh.ngang[i] + hm * 0.8]);
    hinh.ngKhoang.setAttribute('d', `M20 34 ${xsN.map(x => `L${x} ${vomY(x).toFixed(1)}`).join(' ')} L100 34 L100 ${(73 + hm).toFixed(1)} Q60 ${(90 + hm).toFixed(1)} 20 ${(73 + hm).toFixed(1)} Z`);
    hinh.ngVom.setAttribute('d', 'M8 36 Q60 10 112 36 L100 34 Q60 18 20 34 Z');   // vòm miệng cứng
    hinh.ngRangT.setAttribute('d', 'M10 32 H20 A2 2 0 0 1 22 34 V40 A2 2 0 0 1 20 42 H10 Z M100 32 H110 V42 H100 A2 2 0 0 1 98 40 V34 A2 2 0 0 1 100 32 Z');
    hinh.ngRangD.setAttribute('d', `M10 ${(45 + hm).toFixed(1)} H20 A2 2 0 0 1 22 ${(47 + hm).toFixed(1)} V${(53 + hm).toFixed(1)} A2 2 0 0 1 20 ${(55 + hm).toFixed(1)} H10 Z M100 ${(45 + hm).toFixed(1)} H110 V${(55 + hm).toFixed(1)} H100 A2 2 0 0 1 98 ${(53 + hm).toFixed(1)} V${(47 + hm).toFixed(1)} A2 2 0 0 1 100 ${(45 + hm).toFixed(1)} Z`);
    hinh.ngHam.setAttribute('d', `M11 ${(56 + hm).toFixed(1)} h11 q2 9 -2 16 q-4 3 -8 0 q-3 -7 -1 -16 Z M98 ${(56 + hm).toFixed(1)} h11 q2 9 -1 16 q-4 3 -8 0 q-4 -7 -2 -16 Z`);   // thân xương hàm dưới hai bên
    hinh.ngSan.setAttribute('d', `M22 ${(72 + hm).toFixed(1)} Q60 ${(88 + hm).toFixed(1)} 98 ${(72 + hm).toFixed(1)}`);
    hinh.ngLuoi.setAttribute('d', S([[22, 70 + hm], [22, matLuoi[0][1] + 2], ...matLuoi, [98, matLuoi[6][1] + 2], [98, 70 + hm], [60, 76 + hm]], true));
    hinh.ngRan.setAttribute('d', `M60 ${(matLuoi[3][1] + 3).toFixed(1)} Q60 ${(matLuoi[3][1] + 10).toFixed(1)} 60 ${(Math.min(66 + hm, matLuoi[3][1] + 16)).toFixed(1)}`);
    const dongChu = tt.am === 's' ? ['mép lưỡi chạm', 'răng hàm'] : tt.am === 'a' || tt.am === 'h' ? ['lưỡi hạ thấp,', 'phẳng'] : tt.am === 'i' ? ['lưỡi nâng cao'] : ['lưỡi thả lỏng'];
    hinh.ngChu.innerHTML = dongChu.map((t, i) => `<tspan x="171" dy="${i ? 10 : 0}">${t}</tspan>`).join('');
    hinh.ngHoi.innerHTML = tt.am === 's' && tt.khi < -0.05 ? [0, 1, 2].map(j => `<circle cx="60" cy="${(40 - ((now * 3 + j / 3) % 1) * 9).toFixed(1)}" r="1.6"/>`).join('') : '';

    // ===== Chỗ nên cảm thấy (tô hồng, nhấp nháy nhẹ) =====
    const camSet = new Set(tt.cam || []), nhip = (0.42 + 0.18 * Math.sin(now * 4)).toFixed(2);
    const tron = (x, y, rx, ry) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" opacity="${nhip}"/>`;
    let ct = '';
    if (camSet.has('suon')) ct += tron(115 - 74 - mo * 0.5, 164, 10, 26) + tron(115 + 74 + mo * 0.5, 164, 10, 26);
    if (camSet.has('bung')) ct += tron(115, yb + 34, 46, 20);
    if (camSet.has('nguc')) ct += tron(115, 70, 38, 22);
    hinh.camThan.innerHTML = ct;
    let cd = '';
    if (camSet.has('mui')) cd += tron(28, 100, 9, 7);
    if (camSet.has('mat')) cd += tron(40, 92, 16, 22);
    if (camSet.has('moi')) cd += tron(UL[0] + 4, (UL[1] + LL[1]) / 2, 8, 8);
    if (camSet.has('dauLuoi')) cd += tron(58, 124, 8, 6);
    hinh.camDau.innerHTML = cd;
    hinh.camNgang.innerHTML = camSet.has('meLuoi') ? tron(24, 43, 5, 5) + tron(96, 43, 5, 5) : '';

    // ===== Luồng hơi (chấm xanh), đi liền từ mũi/miệng xuống khí quản rồi vào phổi =====
    const suc = Math.abs(tt.khi), dir = Math.sign(tt.khi);
    if (suc > 0.02) {
      const quaMui = tt.duong === 'mui' || tt.am === 'm' || tt.am === 'n';
      const tren = quaMui ? [[14, 105], [34, 101], [46, 90], [90, 88], [140, 90], [160, 104]]
        : [[UL[0] - 10, (UL[1] + LL[1]) / 2], [56, (UL[1] + LL[1]) / 2 - 3], [90, (palY(90) + luoi[2][1]) / 2], [122, (palY(122) + luoi[3][1]) / 2], [156, 122]];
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
          dD += `<circle cx="${lerp(a[0], b[0], t).toFixed(1)}" cy="${lerp(a[1], b[1], t).toFixed(1)}" r="2.2"/>`;
        } else {
          const u = (h.s - Ld) / 150;   // trong thân: khí quản → phế quản → lan ra trong phổi
          let x, y;
          if (u < 0.4) { x = 115; y = u / 0.4 * 60; }
          else { const w = (u - 0.4) / 0.6; x = 115 + h.nh * (12 + w * (30 + 28 * h.lech)); y = 60 + w * (30 + 60 * h.lech); }
          dT += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.2" opacity="${u < 0.4 ? 1 : (1 - (u - 0.4) / 0.6 * 0.6).toFixed(2)}"/>`;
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
