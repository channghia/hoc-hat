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
  const NS = 'http://www.w3.org/2000/svg';
  const C = { da: '#F3E3D6', vien: '#B08B74', xuong: '#E9E4D8', xuongV: '#9C9483', phoi: '#FFD3D8', phoiV: '#E79AA6', co: '#EE7A68', coNhat: '#F8C9BC',
    luoi: '#F2899A', luoiV: '#D0647A', khoang: '#FFFFFF', mui: '#EAF1F6', hoi: '#2F80C2', chu: '#163C56', mo: '#556D7E', thanh: '#9C72D6', cam: '#FF5FA2' };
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
  const NGHI = [[57, 140], [68, 130], [92, 120], [118, 119], [140, 130], [150, 156], [146, 186]];   // lúc nghỉ mặt lưỡi gần sát vòm miệng
  const AM = {
    nghi: { luoi: NGHI, ham: 2, moi: 1, tron: 0, vom: 0 },
    a: { luoi: [[59, 147], [74, 145], [98, 140], [124, 138], [143, 148], [154, 170], [150, 190]], ham: 11, moi: 0, tron: 0, vom: 1 },
    e: { luoi: [[57, 140], [70, 128], [93, 120], [118, 121], [138, 135], [148, 160], [146, 188]], ham: 6, moi: 0, tron: 0, vom: 1 },
    i: { luoi: [[56, 138], [68, 123], [88, 115], [113, 115], [134, 128], [143, 158], [142, 188]], ham: 3, moi: 0, tron: 0, vom: 1 },
    o: { luoi: [[59, 146], [74, 141], [99, 131], [124, 123], [143, 132], [152, 160], [148, 189]], ham: 7, moi: 0.35, tron: 0.8, vom: 1 },
    u: { luoi: [[59, 147], [74, 142], [99, 128], [126, 116], [145, 124], [152, 158], [147, 189]], ham: 4, moi: 0.55, tron: 1, vom: 1 },
    s: { luoi: [[56, 137], [62, 125], [80, 121], [106, 123], [133, 133], [146, 156], [145, 188]], ham: 1, moi: 0, tron: 0, vom: 1 },
    f: { luoi: NGHI, ham: 1.5, moi: 0, tron: 0, vom: 1, f: 1 },
    m: { luoi: NGHI, ham: 2, moi: 1, tron: 0, vom: 0 },
    n: { luoi: [[55, 124], [63, 116], [86, 119], [114, 122], [138, 134], [149, 158], [146, 187]], ham: 3, moi: 0, tron: 0, vom: 0 },
    br: { luoi: NGHI, ham: 2, moi: 1, tron: 0.3, vom: 1 },
    ong: { luoi: [[58, 143], [72, 137], [97, 127], [123, 120], [142, 130], [151, 158], [147, 188]], ham: 3, moi: 0.75, tron: 1, vom: 1, ong: 1 },
    h: { luoi: [[59, 147], [74, 145], [98, 140], [124, 138], [143, 148], [154, 170], [150, 190]], ham: 9, moi: 0, tron: 0, vom: 1 }
  };
  // Lưỡi nhìn từ trước: độ cao mặt lưỡi tại 7 điểm từ mép trái sang mép phải (y nhỏ = cao; vòm miệng giữa ≈ 4, mặt nhai răng hàm ≈ 26)
  const NGANG = { nghi: [24, 15, 10, 9, 10, 15, 24], a: [33, 31, 30, 30, 30, 31, 33], e: [25, 17, 13, 12, 13, 17, 25], i: [22, 12, 7, 6, 7, 12, 22],
    o: [27, 20, 16, 15, 16, 20, 27], u: [23, 13, 8, 7, 8, 13, 23], s: [22, 12, 9, 18, 9, 12, 22], n: [22, 13, 9, 8, 9, 13, 22], h: [32, 30, 29, 29, 29, 30, 32], ong: [24, 16, 11, 10, 11, 16, 24] };
  const W_HAM = [1, 0.9, 0.7, 0.45, 0.2, 0.05, 0];   // phần lưỡi đi theo hàm
  const KHOP = [140, 104];                            // khớp thái dương hàm (tâm quay của hàm dưới)
  const palY = x => x < 56 ? 121 : x < 70 ? lerp(120, 113, (x - 56) / 14) : lerp(113, 112, (x - 70) / 60) - Math.sin(cl((x - 70) / 60) * Math.PI) * 3;
  // Vòm hoành (nhìn thẳng): hai vòm, vòm phải (bên trái hình) cao hơn một chút, giữa là gân trung tâm.
  const yHoanh = (x, yd, yb) => { const u = (x - 115) / 96; return yd + (yb - yd) * u * u - 5 * Math.exp(-(((x - 72) / 24) ** 2)) - 3 * Math.exp(-(((x - 158) / 24) ** 2)) + 3 * Math.exp(-(((x - 115) / 14) ** 2)); };

  let goc = null, hinh = {}, hat = [], tCu = 0, kh = null;   // kh: khẩu hình đang hiện (nội suy dần cho mượt)

  function gan(cha) {
    if (!cha) return;
    cha.innerHTML = '';
    const svg = el('svg', { viewBox: '0 0 480 300', role: 'img', 'aria-label': 'Mô phỏng phổi, cơ hoành, lưỡi và thanh quản' }, cha);
    svg.style.cssText = 'width:100%;height:100%;display:block';
    el('style', {}, svg).textContent = 'text{paint-order:stroke;stroke:#fff;stroke-width:3px;stroke-linejoin:round}';
    const nhan = (x, y, t, cha2, anchor) => { const e = el('text', { x, y, 'font-size': 11, fill: C.chu, 'text-anchor': anchor || 'start', 'font-family': '-apple-system, Segoe UI, sans-serif' }, cha2); e.textContent = t; return e; };

    // ===== Thân: nhìn thẳng =====
    // ===== Hình 1, nhìn thẳng: đầu (cắt ngang qua miệng để thấy lưỡi từ phía trước) + thân (phổi, cơ hô hấp) =====
    nhan(6, 12, 'Nhìn thẳng', svg).setAttribute('font-weight', '600');
    el('path', { d: 'M106 98 L106 124 L126 124 L126 98 Z', fill: '#F5E1D3', stroke: '#F3C59A', 'stroke-width': 2 }, svg);   // cổ
    el('ellipse', { cx: 75, cy: 58, rx: 5, ry: 10, fill: '#F5E1D3', stroke: '#F3C59A', 'stroke-width': 2 }, svg);          // tai
    el('ellipse', { cx: 157, cy: 58, rx: 5, ry: 10, fill: '#F5E1D3', stroke: '#F3C59A', 'stroke-width': 2 }, svg);
    el('ellipse', { cx: 116, cy: 56, rx: 41, ry: 47, fill: '#F5E1D3', stroke: '#F3C59A', 'stroke-width': 3 }, svg);         // đầu trọc
    // nét mặt tối giản: mắt nhắm, mũi, miệng (khép/mở theo hàm)
    for (const x of [102, 130]) { el('ellipse', { cx: x, cy: 58, rx: 4.2, ry: 5, fill: '#3E3A45' }, svg); el('circle', { cx: x + 1.4, cy: 56.3, r: 1.5, fill: '#fff' }, svg); }   // mắt
    el('path', { d: 'M96 49 q6 -3 11 -1 M125 48 q5 -2 11 1', fill: 'none', stroke: '#D7A98A', 'stroke-width': 1.6, 'stroke-linecap': 'round' }, svg);   // lông mày nhạt
    for (const x of [94, 138]) el('ellipse', { cx: x, cy: 74, rx: 7, ry: 4.5, fill: '#FFA3B1', opacity: 0.55 }, svg);   // má hồng
    el('path', { d: 'M114 70 q2 3 4 0', fill: 'none', stroke: '#D29A80', 'stroke-width': 1.5, 'stroke-linecap': 'round' }, svg);   // mũi
    hinh.mieng = el('path', { fill: '#E0727A', stroke: '#E0727A', 'stroke-width': 1.4, 'stroke-linejoin': 'round' }, svg);
    // đường cắt ngang qua răng hàm + đường chỉ sang ô phóng to
    el('path', { d: 'M78 84 H154 M154 84 L166 76', fill: 'none', stroke: '#7A8C99', 'stroke-width': 1, 'stroke-dasharray': '3 2' }, svg);
    const than = el('g', { transform: 'translate(47,118) scale(0.6)' }, svg);
    hinh.thanVien = el('path', { fill: '#FBF3EC', stroke: C.vien, 'stroke-width': 1.2 }, than);
    hinh.bung = el('path', { fill: C.co }, than);
    el('path', { d: 'M115 0 L115 60 M115 60 Q104 66 96 80 M115 60 Q126 66 134 80', fill: 'none', stroke: '#C5D2DC', 'stroke-width': 9, 'stroke-linecap': 'round' }, than);
    hinh.phoiT = el('path', { fill: C.phoi, stroke: C.phoiV, 'stroke-width': 1.2, 'fill-opacity': 0.9 }, than);
    hinh.phoiP = el('path', { fill: C.phoi, stroke: C.phoiV, 'stroke-width': 1.2, 'fill-opacity': 0.9 }, than);
    hinh.tim = el('path', { fill: '#F5ABAE', stroke: '#DE8A90', 'stroke-width': 1 }, than);
    hinh.hoiThan = el('g', { fill: C.hoi }, than);
    hinh.suon = el('g', { fill: 'none', stroke: '#D6C6AE', 'stroke-width': 3.4, 'stroke-linecap': 'round', opacity: 0.85 }, than);
    hinh.lienSuon = el('path', { fill: 'none', stroke: C.co, 'stroke-width': 1.8, 'stroke-linecap': 'round' }, than);
    hinh.lienSuonT = el('path', { fill: 'none', stroke: '#8E3A8C', 'stroke-width': 1.8, 'stroke-linecap': 'round' }, than);
    el('rect', { x: 111, y: 40, width: 8, height: 90, rx: 4, fill: C.xuong, stroke: C.xuongV, opacity: 0.9 }, than);   // xương ức
    hinh.hoanh = el('path', { fill: 'none', 'stroke-linecap': 'round' }, than);
    hinh.nPhoi = nhan(58, 105, 'phổi', than, 'middle');
    hinh.nHoanh = nhan(115, 0, 'cơ hoành', than, 'middle');
    hinh.nSuon = nhan(232, 46, 'cơ liên sườn', than, 'end');
    hinh.camThan = el('g', { fill: C.cam }, than);
    // ===== Dải dưới: chú giải + lưỡi nhìn từ trước (mặt cắt đứng ngang qua răng hàm) =====
    const cg = el('g', {}, svg);
    el('rect', { x: 6, y: 288, width: 12, height: 8, rx: 2, fill: C.co, opacity: 0.8 }, cg); nhan(22, 295, 'đậm = cơ đang co', cg).setAttribute('font-size', 9.5);
    el('circle', { cx: 112, cy: 292, r: 5, fill: C.cam, opacity: 0.6 }, cg); nhan(121, 295, 'hồng = chỗ nên cảm thấy', cg).setAttribute('font-size', 9.5);
    el('circle', { cx: 240, cy: 292, r: 2.5, fill: C.hoi }, cg); nhan(247, 295, 'chấm xanh = luồng hơi', cg).setAttribute('font-size', 9.5);
    // Ô phóng to: mặt cắt đứng ngang (coronal) qua răng hàm, nhìn từ phía trước
    const ngNgoai = el('g', { transform: 'translate(166,22) scale(0.62)' }, svg);
    el('clipPath', { id: 'mpNg' }, el('defs', {}, svg)).appendChild(el('rect', { x: 0, y: 0, width: 120, height: 100, rx: 10 }));
    el('rect', { x: 0, y: 0, width: 120, height: 100, rx: 10, fill: '#F5E1D3' }, ngNgoai);
    const ng = el('g', { 'clip-path': 'url(#mpNg)' }, ngNgoai);
    el('path', { d: 'M32 23 L50 5 L70 5 L88 23 Z', fill: '#FFFFFF', stroke: '#E4CDBB', 'stroke-width': 1 }, ng);   // hốc mũi
    el('path', { d: 'M60 6 V23', stroke: '#E4CDBB', 'stroke-width': 2 }, ng);                                   // vách ngăn mũi
    el('ellipse', { cx: 17, cy: 19, rx: 10, ry: 9, fill: '#FFFFFF', stroke: '#E4CDBB', 'stroke-width': 1 }, ng);  // xoang hàm trên
    el('ellipse', { cx: 103, cy: 19, rx: 10, ry: 9, fill: '#FFFFFF', stroke: '#E4CDBB', 'stroke-width': 1 }, ng);
    hinh.ngSan = el('path', { fill: 'none', stroke: '#E2A99A', 'stroke-width': 4, 'stroke-linecap': 'round' }, ng);   // cơ sàn miệng
    hinh.ngKhoang = el('path', { fill: '#FFFFFF' }, ng);
    hinh.ngVom = el('path', { fill: C.xuong, stroke: C.xuongV, 'stroke-width': 1 }, ng);
    hinh.ngHam = el('path', { fill: C.xuong, stroke: C.xuongV, 'stroke-width': 1 }, ng);
    hinh.ngLuoi = el('path', { fill: C.luoi, stroke: C.luoiV, 'stroke-width': 1.2 }, ng);
    hinh.ngRangT = el('path', { fill: '#FFFFFF', stroke: C.xuongV, 'stroke-width': 1 }, ng);
    hinh.ngRangD = el('path', { fill: '#FFFFFF', stroke: C.xuongV, 'stroke-width': 1 }, ng);
    hinh.ngHoi = el('g', { fill: C.hoi }, ng);
    hinh.camNgang = el('g', { fill: C.cam }, ng);
    el('rect', { x: 0, y: 0, width: 120, height: 100, rx: 10, fill: 'none', stroke: '#7A8C99', 'stroke-width': 1.5 }, ngNgoai);
    const ntd = nhan(60, -6, 'cắt qua răng hàm', ngNgoai, 'middle'); ntd.setAttribute('font-size', 13);
    const nt = nhan(60, 114, '', ngNgoai, 'middle'); nt.setAttribute('font-size', 14); nt.setAttribute('font-weight', '600'); hinh.ngChu = nt;
    hinh.nBung = nhan(115, 250, 'cơ bụng', than, 'middle');
    hinh.nVai = nhan(6, 30, '', than);

    // ===== Đầu cổ: mặt cắt dọc giữa =====
    // Cả đầu (đầu trọc, không phân nam nữ) thu nhỏ 0,8 để vừa khung; chữ trong đầu đặt cỡ lớn hơn để sau khi thu vẫn đọc được.
    const dau = el('g', { transform: 'translate(256,46) scale(0.8)' }, svg);
    // phần đầu cắt ở trán (không vẽ hộp sọ, não), viền da dày màu da cam nhạt như mô hình giải phẫu
    el('clipPath', { id: 'mpCat' }, el('defs', {}, svg)).appendChild(el('rect', { x: -300, y: -80, width: 700, height: 362 }));
    dau.setAttribute('clip-path', 'url(#mpCat)');
    hinh.daVien = el('path', { fill: '#F5E1D3', stroke: '#F3C59A', 'stroke-width': 4.5, 'stroke-linejoin': 'round' }, dau);
    el('path', { d: 'M186 84 C200 84 212 86 220 92 C226 140 212 180 204 290 L184 290 C186 200 190 140 186 84 Z', fill: '#F8D7CC' }, dau);   // cơ gáy (tô phẳng)
    const cot = el('g', {}, dau);   // cột sống cổ: thân đốt sống + đĩa đệm
    for (let y = 88; y < 290; y += 21) { el('rect', { x: 171, y, width: 16, height: 17, rx: 3, fill: '#EFE6D2', stroke: '#CDBD9E', 'stroke-width': 1 }, cot); el('rect', { x: 172, y: y + 17.5, width: 14, height: 3, rx: 1.5, fill: '#BFD6E6' }, cot); }
    hinh.mui = el('path', { fill: C.mui, stroke: '#A9B7C3', 'stroke-width': 1 }, dau);
    hinh.hong = el('path', { fill: C.khoang, stroke: '#D7C2B4', 'stroke-width': 1 }, dau);       // đường thở: miệng, họng, thanh quản, khí quản
    el('path', { d: 'M156 224 L156 290 L167 290 L167 214 Z', fill: '#F8DAD1', stroke: '#E8B9AD', 'stroke-width': 1 }, dau);   // thực quản (khép)
    hinh.moiT = el('path', { fill: '#F29C95', stroke: '#DB7F79', 'stroke-width': 0.8 }, dau);
    hinh.moiD = el('path', { fill: '#F29C95', stroke: '#DB7F79', 'stroke-width': 0.8 }, dau);
    hinh.vomCung = el('path', { fill: C.xuong, stroke: C.xuongV, 'stroke-width': 1 }, dau);
    hinh.ham = el('path', { fill: C.xuong, stroke: C.xuongV, 'stroke-width': 1 }, dau);
    hinh.rangT = el('path', { fill: '#FFFFFF', stroke: C.xuongV, 'stroke-width': 1 }, dau);
    hinh.rangD = el('path', { fill: '#FFFFFF', stroke: C.xuongV, 'stroke-width': 1 }, dau);
    hinh.luoi = el('path', { fill: C.luoi, stroke: C.luoiV, 'stroke-width': 1.2 }, dau);
    hinh.vomMem = el('path', { fill: 'none', stroke: '#F0919F', 'stroke-width': 7, 'stroke-linecap': 'round' }, dau);
    hinh.thanhThiet = el('path', { fill: 'none', stroke: '#C9A27E', 'stroke-width': 3.5, 'stroke-linecap': 'round' }, dau);   // nắp thanh quản
    el('ellipse', { cx: 128, cy: 202, rx: 5, ry: 3, fill: C.xuong, stroke: C.xuongV }, dau);   // xương móng
    hinh.giap = el('path', { fill: 'none', stroke: C.xuongV, 'stroke-width': 2.5, 'stroke-linecap': 'round' }, dau);   // sụn giáp
    el('path', { d: 'M126 244 L152 248', stroke: C.xuongV, 'stroke-width': 3, 'stroke-linecap': 'round' }, dau);       // sụn nhẫn
    hinh.day = el('path', { stroke: 'none' }, dau);   // dây thanh (nhìn nghiêng)
    hinh.ong = el('path', { fill: '#FFFFFF', stroke: '#7C8B97', 'stroke-width': 1.2, opacity: 0 }, dau);
    hinh.hoiDau = el('g', { fill: C.hoi }, dau);
    hinh.song = el('g', { fill: 'none', stroke: C.thanh, 'stroke-width': 1.4 }, dau);
    hinh.camDau = el('g', { fill: C.cam }, dau);
    dau.querySelectorAll('text').forEach(t => t.setAttribute('font-size', 13.5));
    nhan(246, 12, 'Mặt cắt dọc giữa đầu – cổ', svg).setAttribute('font-weight', '600');
    hinh.nLuoi = nhan(98, 0, 'lưỡi', dau, 'middle'); hinh.nLuoi.setAttribute('fill', '#fff'); hinh.nLuoi.style.stroke = 'none'; hinh.nLuoi.setAttribute('font-weight', '600');
    hinh.nVom = nhan(100, 97, 'vòm mềm', dau);
    hinh.nDay = nhan(178, 226, 'dây thanh', dau);
    nhan(182, 262, 'khí quản', dau);
    nhan(60, 86, 'khoang mũi', dau);
    el('path', { d: 'M128 99 L142 112', stroke: C.mo, 'stroke-width': 0.8 }, dau);
    el('path', { d: 'M176 223 L152 229', stroke: C.mo, 'stroke-width': 0.8 }, dau);

    // ===== Thanh môn nhìn từ trên xuống =====
    const tm = el('g', { transform: 'translate(240,0)' }, svg);
    el('circle', { cx: 50, cy: 223, r: 28, fill: '#D9849B', stroke: '#C46B84', 'stroke-width': 1 }, tm);
    hinh.dayT = el('path', { fill: '#F4E9EC', stroke: '#B88894', 'stroke-width': 1 }, tm);
    hinh.dayP = el('path', { fill: '#F4E9EC', stroke: '#B88894', 'stroke-width': 1 }, tm);
    nhan(50, 260, 'thanh môn (nhìn từ trên)', tm, 'middle').setAttribute('font-size', 9);
    const tr = nhan(19, 226, 'trước', tm, 'end'); tr.setAttribute('font-size', 8);
    hinh.nTm2 = nhan(50, 270, '', tm, 'middle'); hinh.nTm2.setAttribute('font-size', 9);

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
    for (let i = 0; i < nSuon; i++) {
      const y = 44 + i * 19, nang = (i + 1) / nSuon * v * 8;
      for (const s of [-1, 1]) {
        const a = [115 + s * 5, y + 2], c = [115 + s * (55 + i * 2 + mo * 0.6), y - 14 - nang * 0.4], e = [115 + s * (84 + i * 1.5 + mo), y + 24 - nang];
        suonD.push({ a, c, e, s, i });
      }
    }
    hinh.suon.innerHTML = suonD.map(r => `<path d="M${r.a[0]} ${r.a[1]} Q${r.c[0].toFixed(1)} ${r.c[1].toFixed(1)} ${r.e[0].toFixed(1)} ${r.e[1].toFixed(1)}"/>`).join('');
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
    hinh.nSuon.textContent = st > 0.3 ? 'cơ liên sườn trong' : 'cơ liên sườn ngoài';
    hinh.nSuon.setAttribute('fill', st > 0.3 ? '#8E3A8C' : tt.suon > 0.3 ? C.co : C.mo);
    // vòm hoành
    const xb = 92 + mo, hp = []; for (let x = 115 - xb; x <= 115 + xb + 0.1; x += xb / 12) hp.push([x, yHoanh(x, yd, yb)]);
    hinh.hoanh.setAttribute('d', S(hp));
    hinh.hoanh.setAttribute('stroke', C.co); hinh.hoanh.setAttribute('stroke-opacity', (0.35 + 0.65 * cl(tt.hoanh)).toFixed(2));
    hinh.hoanh.setAttribute('stroke-width', (4 + 3 * cl(tt.hoanh)).toFixed(1));
    hinh.nHoanh.setAttribute('y', (yHoanh(115, yd, yb) + 16).toFixed(1));
    hinh.nHoanh.setAttribute('fill', tt.hoanh > 0.3 ? C.co : C.mo);
    // phổi: đáy tựa trên vòm hoành, cạnh ngoài theo lồng ngực, cạnh trong là trung thất (phổi trái có khuyết tim)
    const phoi = s => {
      const ngoai = 115 + s * (84 + mo), trong = 115 + s * (s > 0 ? 24 : 13), pts = [[115 + s * 26, 28], [115 + s * 50, 30], [115 + s * 72, 52], [ngoai - s * 2, 95], [ngoai, yb - 20]];
      for (let k = 0; k <= 8; k++) { const x = lerp(ngoai - s * 3, trong, k / 8); pts.push([x, yHoanh(x, yd, yb) - 3]); }
      pts.push([trong + s * (s > 0 ? 6 : 0), yd - 30]); pts.push([115 + s * 16, 90]); pts.push([115 + s * 14, 50]);
      return S(pts, true);
    };
    hinh.phoiT.setAttribute('d', phoi(-1)); hinh.phoiP.setAttribute('d', phoi(1));
    const yt = yHoanh(122, yd, yb);
    hinh.tim.setAttribute('d', S([[108, yt - 40], [134, yt - 42], [148, yt - 22], [140, yt - 4], [114, yt - 2], [101, yt - 18]], true));
    // vỏ thân + thành bụng: hít vào bụng và sườn dưới nở ra (tạng bị cơ hoành đẩy xuống)
    const nb = v * 8;
    hinh.thanVien.setAttribute('d', S([[96, 0], [88, 16], [42, 28], [24, 62], [21 - mo * 0.5, 130], [25 - mo, 190], [34 - nb, 228], [44 - nb * 0.6, 272], [186 + nb * 0.6, 272], [196 + nb, 228], [205 + mo, 190], [209 + mo * 0.5, 130], [206, 62], [188, 28], [142, 16], [134, 0]]));
    hinh.bung.setAttribute('d', S([[38 - nb, 212], [72, yb + 12], [115, yb + 20], [158, yb + 12], [192 + nb, 212], [182 + nb * 0.6, 262], [115, 268], [48 - nb * 0.6, 262]], true));
    hinh.bung.setAttribute('opacity', (0.06 + 0.42 * cl(tt.bung)).toFixed(2));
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
    const sanMieng = [[132, 203], [100, 191], J([72, 174]), J([61, 158]), J([56, 148])];
    hinh.luoi.setAttribute('d', S([...luoi, ...sanMieng], true));
    const gl = luoi[3]; hinh.nLuoi.setAttribute('x', (gl[0] - 14).toFixed(1)); hinh.nLuoi.setAttribute('y', (gl[1] + 22).toFixed(1));
    // môi: chu tròn thì đưa ra trước và thu hẹp khe; khép thì môi dưới chạm môi trên; âm f thì môi dưới chạm răng cửa trên
    const chu = kh.tron * 6;
    const UL = [38 - chu, 127 - kh.tron * 1.5 + kh.moi * 1.5];
    let LL = J([39, 131]); LL = [LL[0] - chu, LL[1]];
    LL[1] = lerp(LL[1], UL[1] + 0.5, cl(kh.moi));
    if (kh.tron > 0.05 && kh.moi < 0.9) LL[1] = Math.min(LL[1], UL[1] + 4 + (1 - kh.tron) * 6);
    if (kh.f > 0.01) LL = [lerp(LL[0], 46, kh.f), lerp(LL[1], 130, kh.f)];
    if (tt.am === 'br' && tt.thanh > 0.05) LL[1] += Math.abs(Math.sin(now * Math.PI * 5)) * 2.2;  // rung môi (quay chậm)
    const moiTren = [34 - chu, 117], moiDuoi = J([35 - chu * 0.8, 140]), lom = J([44, 148]), cam = J([39, 164]), duoiCam = J([54, 178]);
    hinh.daVien.setAttribute('d', S([[54, 6], [72, -32], [114, -54], [166, -55], [212, -32], [238, 12], [244, 70], [234, 124], [210, 172], [202, 292], [102, 292], [104, 214], [98, 194], duoiCam, cam, lom, moiDuoi, LL, UL, moiTren, [38, 108], [22, 101], [26, 92], [46, 68], [48, 52], [50, 30]], true));
    hinh.moiT.setAttribute('d', S([moiTren, [38 - chu * 0.6, 121], UL, [46, 125], [47, 118], [42, 114]], true));
    hinh.moiD.setAttribute('d', S([LL, [47, 130 + (LL[1] - 131) * 0.6], J([49, 139]), J([44, 143]), moiDuoi], true));
    hinh.mui.setAttribute('d', S([[27, 99], [40, 80], [70, 72], [120, 72], [156, 84], [166, 100], [150, 104], [120, 106], [80, 106], [50, 107], [36, 104]], true));
    // đường thở (miệng → họng → thanh quản → khí quản); lưỡi vẽ đè lên
    hinh.hong.setAttribute('d', S([UL, [50, 121], [58, 120], [80, 114], [120, 113], [150, 104], [162, 98], [168, 118], [168, 150], [165, 180], [159, 205], [154, 224], [153, 250], [152, 290], [126, 290], [125, 246], [121, 228], [127, 212], [137, 200], [140, 192], J([58, 142]), J([50, 134]), LL], true));
    hinh.vomCung.setAttribute('d', S([[46, 112], [56, 108], [90, 106], [130, 106], [132, 110], [120, 113], [80, 114], [60, 119], [54, 121]], true));
    const vomTip = [lerp(150, 165, kh.vom), lerp(138, 106, kh.vom)];
    hinh.vomMem.setAttribute('d', S([[131, 110], [lerp(144, 152, kh.vom), lerp(122, 104, kh.vom)], vomTip]));
    hinh.nVom.setAttribute('y', 120);
    hinh.ham.setAttribute('d', S([J([50, 148]), J([56, 150]), J([62, 160]), J([60, 174]), J([50, 176]), J([43, 165]), J([44, 154])], true));
    hinh.rangT.setAttribute('d', 'M47 108 L54 110 L53 120 L49 131 L46 130 L45 118 Z');
    hinh.rangD.setAttribute('d', P([J([48, 132]), J([52, 133]), J([56, 146]), J([51, 151]), J([46, 141])]) + 'Z');
    hinh.ong.setAttribute('opacity', kh.ong.toFixed(2));
    hinh.ong.setAttribute('d', `M-6 126 L${UL[0] + 8} 126 L${UL[0] + 8} 130 L-6 130 Z`);
    // thanh quản: nắp thanh quản, sụn giáp; nốt cao thì sụn giáp nghiêng về trước (cơ nhẫn giáp kéo dài dây thanh)
    hinh.thanhThiet.setAttribute('d', S([[138, 204], [145, 192], [151, 180]]));
    const cao = cl(tt.cao), ngh = cao * 5;
    hinh.giap.setAttribute('d', S([[128, 206], [120 - ngh, 216], [119 - ngh, 230], [124, 242]]));
    const rung = cl(tt.thanh), dy = rung > 0.05 ? Math.sin(now * 2 * Math.PI * 3) * 1.6 * rung : 0, day = 7 - 4 * cao;
    hinh.day.setAttribute('d', `M${122 - ngh} ${230 - day / 2} L152 ${229 + dy} L152 ${231 + dy} L${122 - ngh} ${230 + day / 2} Z`);
    hinh.day.setAttribute('fill', rung > 0.05 ? C.thanh : '#B88894');
    // sóng âm thoát ra ở miệng (hoặc mũi với m, n)
    let song = '';
    if (rung > 0.05) {
      const ra = (tt.am === 'm' || tt.am === 'n') ? [20, 100] : [UL[0] - 3, (UL[1] + LL[1]) / 2];
      for (let j = 0; j < 3; j++) { const r = 5 + ((now * 22 + j * 9) % 27); song += `<path d="M${(ra[0] - r * 0.35).toFixed(1)} ${(ra[1] - r).toFixed(1)} A${r.toFixed(1)} ${r.toFixed(1)} 0 0 0 ${(ra[0] - r * 0.35).toFixed(1)} ${(ra[1] + r).toFixed(1)}" opacity="${((1 - r / 33) * cl(0.35 + tt.to)).toFixed(2)}"/>`; }
    }
    hinh.song.innerHTML = song;
        hinh.nDay.setAttribute('fill', rung > 0.05 ? C.thanh : C.chu);

    // ===== Thanh môn nhìn từ trên (phía trước ở bên trái) =====
    const cx = 50, cy = 223, A = [cx - 16 - cao * 10, cy];
    let mo2;
    if (rung > 0.05) mo2 = 0.3 + 2.4 * rung * (0.5 + 0.5 * Math.sin(now * 2 * Math.PI * 3));   // khép – mở theo chu kỳ (quay chậm)
    else if (tt.am === 's' || tt.am === 'f' || tt.am === 'h') mo2 = 8;
    else mo2 = Math.abs(tt.khi) > 0.3 ? 13 : 10;
    const be = 6.5 - cao * 3.5;
    const dayTm = s => S([A, [cx, cy + s * mo2 * 0.5], [cx + 20, cy + s * mo2], [cx + 26, cy + s * (mo2 + 6)], [cx + 6, cy + s * (mo2 * 0.5 + be * 1.8)], [A[0] + 3, cy + s * 3]], true);
    hinh.dayT.setAttribute('d', dayTm(-1)); hinh.dayP.setAttribute('d', dayTm(1));
    hinh.nTm2.textContent = rung > 0.05 ? 'khép lại và rung (quay chậm)' : Math.abs(tt.khi) < 0.02 ? 'mở, không nín hơi ở cổ' : mo2 >= 12 ? 'mở rộng để thở' : 'mở: hơi đi qua, không rung';

    // ===== Lưỡi nhìn từ trước =====
    const dichN = NGANG[tt.am] || NGANG.nghi;
    if (!kh.ngang) kh.ngang = dichN.slice();
    kh.ngang = kh.ngang.map((y, i) => lerp(y, dichN[i], k));
    const hm = kh.ham * 0.8, xsN = [25, 36, 48, 60, 72, 84, 95], vomY = x => 34 - 8 * Math.sin(Math.PI * cl((x - 20) / 80));
    const matLuoi = xsN.map((x, i) => [x, 23.9 + 0.71 * kh.ngang[i] + hm * 0.8]);
    hinh.ngKhoang.setAttribute('d', `M20 34 ${xsN.map(x => `L${x} ${vomY(x).toFixed(1)}`).join(' ')} L100 34 L100 ${58 + hm} L20 ${58 + hm} Z`);
    hinh.ngVom.setAttribute('d', 'M6 36 Q60 8 114 36 L100 35 Q60 18 20 35 Z');   // xương khẩu cái (vòm miệng cứng)
    hinh.ngRangT.setAttribute('d', 'M9 32 h12 v10 h-12 Z M99 32 h12 v10 h-12 Z');
    hinh.ngRangD.setAttribute('d', `M9 ${44 + hm} h12 v10 h-12 Z M99 ${44 + hm} h12 v10 h-12 Z`);
    hinh.ngHam.setAttribute('d', `M7 ${55 + hm} h16 q2 14 -3 26 q-6 4 -11 0 q-4 -12 -2 -26 Z M97 ${55 + hm} h16 q2 14 -2 26 q-5 4 -11 0 q-5 -12 -3 -26 Z`);   // thân xương hàm dưới, cắt thành 2 khối hai bên
    hinh.ngSan.setAttribute('d', `M22 ${74 + hm} Q60 ${92 + hm} 98 ${74 + hm}`);
    hinh.ngLuoi.setAttribute('d', S([[22, 70 + hm], [22, matLuoi[0][1] + 2], ...matLuoi, [98, matLuoi[6][1] + 2], [98, 70 + hm], [60, 76 + hm]], true));
    const mh = Math.max(0.6, kh.ham * 0.55);
    hinh.mieng.setAttribute('d', `M108 87 Q116 ${89.5 - mh * 0.2} 124 87 Q116 ${92 + mh} 108 87 Z`);   // miệng cười nhẹ, hé theo hàm
    hinh.ngChu.textContent = tt.am === 's' ? 'mép lưỡi chạm răng hàm' : tt.am === 'a' || tt.am === 'h' ? 'lưỡi hạ thấp, phẳng' : tt.am === 'i' ? 'lưỡi nâng cao' : 'lưỡi thả lỏng';
    hinh.ngHoi.innerHTML = tt.am === 's' && tt.khi < -0.05 ? [0, 1, 2].map(j => `<circle cx="60" cy="${(40 - ((now * 3 + j / 3) % 1) * 9).toFixed(1)}" r="1.6"/>`).join('') : '';

    // ===== Chỗ nên cảm thấy (tô hồng, nhấp nháy nhẹ) =====
    const camSet = new Set(tt.cam || []), nhip = (0.42 + 0.18 * Math.sin(now * 4)).toFixed(2);
    const tron = (x, y, rx, ry) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" opacity="${nhip}"/>`;
    let ct = '';
    if (camSet.has('suon')) ct += tron(115 - 86 - mo, 172, 11, 30) + tron(115 + 86 + mo, 172, 11, 30);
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
      const tren = quaMui ? [[14, 100], [40, 90], [90, 88], [140, 90], [160, 104]]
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
