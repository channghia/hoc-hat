// Khẩu hình cho trang Phát âm: mỗi âm trỏ tới một hình mặt cắt miệng trong media/khau-hinh/ (xuất bằng cong-cu/ve-khau-hinh.js).
// Chuyển từ phần khẩu hình của app học tiếng Trung, mở rộng cho cả 5 thứ tiếng.
(function () {
  // Vùng cấu âm: [màu, tên, lưỡi (hoặc môi) làm gì]
  const VUNG = {
    moi: ['#8e6bbf', 'Môi', 'Âm tạo chủ yếu ở môi.'],
    rang: ['#2f7fd1', 'Răng', 'Đầu lưỡi đưa ra sát răng cửa trên.'],
    loi: ['#1f9d55', 'Lợi (gờ cứng ngay sau răng trên)', 'Đầu lưỡi hoặc phần trước lưỡi đưa lên gờ lợi.'],
    sauloi: ['#f08c00', 'Sau lợi', 'Lưỡi lùi ra sau gờ lợi một chút.'],
    cung: ['#d6336c', 'Ngạc cứng', 'Mặt lưỡi áp lên, đầu lưỡi hạ xuống sau răng dưới.'],
    mem: ['#7048e8', 'Ngạc mềm', 'Phần sau của lưỡi nâng lên, đầu lưỡi nằm thấp.'],
    hong: ['#5c6b73', 'Thanh môn', 'Hơi qua khe giữa hai dây thanh, lưỡi và môi để theo nguyên âm đứng sau.'],
    na: ['#C2410C', 'Nguyên âm', 'Không chỗ nào chạm nhau. Âm khác nhau ở độ mở hàm, lưỡi đưa trước hay lùi sau, môi tròn hay dẹt.'],
  };
  // Mỗi thế miệng (tên tệp hình): cách đặt miệng.
  const THE = {
    moi: 'Hai môi khép kín rồi mở ra.', 'moi-mui': 'Hai môi khép kín, hơi ra đường mũi.', 'moi-khe': 'Hai môi đưa lại gần nhau, thổi hơi nhẹ qua khe. Răng không chạm môi.',
    f: 'Răng cửa trên chạm nhẹ môi dưới, hơi xát qua khe.', th: 'Thè nhẹ đầu lưỡi giữa hai hàm răng, thổi hơi qua khe giữa lưỡi và răng trên.',
    rang: 'Đầu lưỡi để phẳng, chạm sau răng cửa trên rồi rời ra.', 'rang-khe': 'Đầu lưỡi để phẳng, sát sau răng cửa, hơi xát qua khe hẹp.',
    loi: 'Đầu lưỡi chạm gờ lợi rồi rời ra.', 'loi-mui': 'Đầu lưỡi chạm gờ lợi, hơi ra đường mũi.', 'loi-khe': 'Đầu lưỡi sát gờ lợi nhưng không chạm, hơi xát qua khe hẹp.',
    cong: 'Đầu lưỡi cong lên chạm phía sau gờ lợi rồi hé ra.', 'cong-khe': 'Đầu lưỡi cong lên sát phía sau gờ lợi, để khe hẹp.',
    'sau-loi': 'Phần trước lưỡi chạm phía sau gờ lợi rồi hé ra, môi chu nhẹ.', 'sau-loi-khe': 'Phần trước lưỡi nâng sát phía sau gờ lợi, để khe hẹp, môi chu nhẹ.',
    vom: 'Mặt lưỡi áp ngạc cứng rồi hé ra, đầu lưỡi ở sau răng dưới, môi dẹt.', 'vom-khe': 'Mặt lưỡi sát ngạc cứng, để khe hẹp, môi dẹt.', 'vom-mui': 'Mặt lưỡi áp ngạc cứng, hơi ra đường mũi.',
    mem: 'Phần sau lưỡi chạm ngạc mềm rồi rời ra.', 'mem-khe': 'Phần sau lưỡi sát ngạc mềm, để khe hẹp cho hơi xát qua.', 'mem-mui': 'Phần sau lưỡi chạm ngạc mềm, hơi ra đường mũi.',
    'mem-tron': 'Phần sau lưỡi chạm ngạc mềm, cùng lúc hai môi khép tròn lại. Hơi ra đường mũi.',
    'mem-tron-tac': 'Phần sau lưỡi chạm ngạc mềm, cùng lúc hai môi khép tròn lại.',
    h: 'Miệng mở sẵn cho nguyên âm sau, thở hơi ra nhẹ. Lưỡi không chặn hơi.', w: 'Môi chu tròn, thu nhỏ rồi mở nhanh sang nguyên âm sau. Răng không chạm môi.',
    r: 'Lưỡi co lên, lùi về sau, không chạm vào đâu.',
    i: 'Mặt lưỡi nâng cao phía trước, môi dẹt, hàm gần khép.', ih: 'Như "i" nhưng lưỡi thấp hơn một chút và thả lỏng.', y: 'Lưỡi đặt như "i", môi chúm tròn như "u".',
    ee: 'Lưỡi phía trước, cao vừa, môi hơi dẹt.', e: 'Lưỡi phía trước, hạ thấp hơn "ê", miệng mở vừa.', ae: 'Hàm hạ nhiều, lưỡi vẫn đưa ra trước, khoé miệng kéo rộng.',
    a: 'Hàm hạ, lưỡi nằm thấp, miệng mở rộng.', aw: 'Hàm hạ, lưỡi lùi sau và thấp, môi tròn mở rộng.', ow: 'Lưỡi ở khoảng giữa miệng, môi thả lỏng, không tròn.',
    uh: 'Hàm mở vừa, lưỡi hơi lùi sau, môi không tròn.', o: 'Lưỡi lùi sau, cao vừa, môi tròn.', uu: 'Như "u" nhưng lưỡi thấp hơn một chút, môi tròn lỏng.',
    'rang-ko': 'Đầu lưỡi và phần lưỡi ngay sau nó áp từ mặt sau răng cửa trên tới gờ lợi.', 'rang-mui-ko': 'Đầu lưỡi và phần lưỡi ngay sau nó áp từ mặt sau răng cửa trên tới gờ lợi, hơi ra đường mũi.',
    'rang-khe-ko': 'Phần trước lưỡi nâng sát răng cửa trên và gờ lợi nhưng không chạm, hơi xát qua khe hẹp.', 'loi-xat-ko': 'Mặt trước của lưỡi áp gờ lợi rồi hé ra cho hơi xát qua. Môi để tự nhiên, không chu.',
    'loi-vo-ko': 'Đầu lưỡi vỗ nhanh một cái vào gờ lợi, thân lưỡi nằm thấp theo nguyên âm.', 'uw-ko': 'Mặt lưỡi nâng cao và khá phẳng ở giữa miệng, đưa ra trước hơn "u". Môi dẹt, không tròn.',
    u: 'Phần sau lưỡi nâng cao, môi chúm tròn.', uw: 'Lưỡi nâng cao phía sau như "u" nhưng môi dẹt, không tròn.', uj: 'Lưỡi nâng cao, môi gần như thả lỏng, không chu ra.',
    // Riêng tiếng Nhật
    't-ja': 'Phần trước lưỡi áp vào chân răng cửa trên và gờ lợi rồi rời ra.', 'n-ja': 'Phần trước lưỡi áp vào chân răng cửa trên và gờ lợi, hơi ra đường mũi.',
    'ts-ja': 'Đầu lưỡi chạm gờ lợi rồi hé ra thành tiếng xát "s", hàm gần khép.',
    'ch-ja': 'Mặt trước của lưỡi áp vòm miệng ngay sau gờ lợi rồi hé ra. Đầu lưỡi hạ xuống sau răng dưới, môi không chu.', 'sh-ja': 'Mặt trước của lưỡi nâng sát vòm miệng ngay sau gờ lợi, để khe hẹp. Đầu lưỡi hạ xuống sau răng dưới, môi không chu.',
    'ni-ja': 'Mặt trước của lưỡi áp vòm miệng ngay sau gờ lợi, đầu lưỡi hạ xuống, hơi ra đường mũi.', 'hi-ja': 'Giữa lưỡi nâng sát ngạc cứng, để khe hẹp ở phía sau hơn し. Đầu lưỡi nằm thấp, môi dẹt.',
    'w-ja': 'Hai môi đưa lại gần nhau rồi mở ngay sang nguyên âm sau, không chu tròn. Lưỡi không cần nâng phía sau.',
    'u-ja': 'Lưỡi nâng cao ở khoảng giữa miệng, không lùi hẳn về sau như "u" tiếng Việt. Hai môi gần nhau, không chu mạnh.',
    'e-ja': 'Lưỡi phía trước, cao ở khoảng giữa "ê" và "e" tiếng Việt, miệng mở vừa.', 'o-ja': 'Lưỡi lùi sau và nằm thấp, phần sau chỉ nhô cao hơn あ một chút. Hai môi thu gần lại, tròn nhẹ, không chu mạnh.',
    // Tiếng Việt, giọng Hà Nội (nguồn ghi trong cong-cu/ve-khau-hinh.js)
    'uw-vi': 'Lưỡi nâng cao, lùi sau nhưng không sâu bằng "u". Môi dẹt, không tròn.', 'ow-vi': 'Giữa lưỡi nâng vừa, thấp hơn "ô" một chút. Môi thả lỏng, không tròn.',
    'ch-vi': 'Mặt trước lưỡi áp vào ngay sau gờ lợi rồi hé ra thành tiếng xát ngắn. Đầu lưỡi ở sau răng dưới, môi dẹt.', 'nh-vi': 'Mặt trước lưỡi áp vào ngay sau gờ lợi, đầu lưỡi ở sau răng dưới. Hơi ra đường mũi.',
    'nh-cuoi-vi': 'Lưng lưỡi nâng lên chạm phần cuối ngạc cứng, đầu lưỡi nằm thấp, không chạm lợi. Hơi ra đường mũi.', 'ch-cuoi-vi': 'Lưng lưỡi nâng lên chạm phần cuối ngạc cứng rồi giữ yên. Đầu lưỡi nằm thấp, không chạm lợi.',
    'moi-cuoi-vi': 'Hai môi khép kín rồi giữ yên.', 'loi-cuoi-vi': 'Đầu lưỡi chạm gờ lợi rồi giữ yên.', 'mem-cuoi-vi': 'Phần sau lưỡi chạm ngạc mềm rồi giữ yên.',
    // Riêng tiếng Anh (đối chiếu phim MRI, xem cong-cu/ve-khau-hinh.js)
    'i-en': 'Mặt lưỡi nâng cao phía trước, gốc lưỡi đưa ra trước nên họng rộng. Môi dẹt, hàm gần khép.', 'ih-en': 'Như "iː" nhưng lưỡi thấp hơn một chút, gốc lưỡi bớt đưa ra trước, thả lỏng.',
    'e-en': 'Lưỡi phía trước, cao vừa, miệng mở vừa.', 'ae-en': 'Hàm hạ nhiều, phần trước lưỡi hạ thấp, đầu lưỡi vẫn ở sau răng dưới, khoé miệng kéo rộng.',
    'a-en': 'Hàm hạ, lưỡi nằm thấp, miệng mở rộng.', 'uh-en': 'Hàm mở vừa, lưỡi thấp vừa và hơi lùi sau, môi thả lỏng, không tròn.', 'ow-en': 'Lưỡi ở khoảng giữa miệng, hàm mở ít, môi thả lỏng, không tròn.',
    'aw-en': 'Hàm hạ, thân lưỡi lùi sâu về sau, gốc lưỡi gần thành họng. Môi hơi tròn.', 'o-en': 'Phần sau lưỡi nâng cao vừa, môi tròn.',
    'uu-en': 'Lưỡi nâng vừa ở khoảng giữa miệng, môi hơi tròn, thả lỏng.', 'u-en': 'Mặt lưỡi nâng cao ở giữa vòm miệng, không lùi sâu như "u" tiếng Việt. Môi chúm tròn.', 'u-l-en': 'Phần sau lưỡi nâng cao và lùi về sau, môi chúm tròn.',
    'r-en': 'Đầu lưỡi nhấc lên nhưng không chạm vào đâu, để khoảng trống dưới lưỡi. Gốc lưỡi lùi về sau, môi hơi tròn.',
    'l-en': 'Đầu lưỡi chạm gờ lợi, phần lưỡi ngay sau đó võng xuống.', 'k-en': 'Phần sau lưỡi chạm chỗ ngạc cứng chuyển sang ngạc mềm rồi rời ra.',
    'th-en': 'Đưa nhẹ đầu lưỡi ra giữa hai hàm răng, thân lưỡi để phẳng, thổi hơi qua khe giữa lưỡi và răng trên.',
    'w-en': 'Môi chu tròn, thu rất nhỏ rồi mở nhanh sang nguyên âm sau. Phần sau lưỡi nâng lên. Răng không chạm môi.', 'h-en': 'Miệng mở sẵn cho nguyên âm sau, thở hơi ra nhẹ. Lưỡi không chặn hơi.',
  };
  // Dấu hiệu đi kèm: [nhãn ngắn, giải thích]
  const DAU = {
    r: ['dây thanh rung', 'Đặt tay lên cổ thấy rung.'], k: ['không rung', 'Dây thanh không rung khi phát phụ âm này.'], h: ['bật hơi mạnh', 'Đặt tay trước miệng thấy luồng hơi.'], n: ['không bật hơi', 'Đặt tay trước miệng gần như không thấy hơi.'],
    c: ['căng', 'Siết ở họng, không cho hơi bật ra.'], g: ['giữ kín', 'Chặn hơi lại ở cuối chữ, không bật ra.'], b: ['hơi ra hai bên lưỡi', 'Giữa lưỡi chặn, hơi thoát ra hai bên lưỡi.'],
    v: ['vỗ một cái', 'Đầu lưỡi vỗ rất nhanh một lần rồi rời ra.'], d: ['kéo dài', ''], x: ['chỉ lướt nhẹ', ''],
  };
  // Mỗi tiếng: [vùng, [[ký hiệu, thế miệng, dấu, chữ ví dụ, ghi chú?]...]]. Ký hiệu dùng lại ở BAI bên dưới.
  const TIENG = {
    zh: [
      ['moi', [['b', 'moi', 'kn', '爸'], ['p', 'moi', 'kh', '怕'], ['m', 'moi-mui', 'r', '妈'], ['f', 'f', 'k', '风'], ['w', 'w', 'rx', '我', 'Là "u" đứng đầu chữ khi không có phụ âm đầu. Trước "a", "e" (như 外, 问), nhiều người Bắc Kinh đọc gần như "v".']]],
      ['rang', [['z', 'rang', 'kn', '在'], ['c', 'rang', 'kh', '菜'], ['s', 'rang-khe', 'k', '三']]],
      ['loi', [['d', 'loi', 'kn', '大'], ['t', 'loi', 'kh', '他'], ['n', 'loi-mui', 'r', '你'], ['l', 'loi', 'rb', '来']]],
      ['sauloi', [['zh', 'cong', 'kn', '知'], ['ch', 'cong', 'kh', '吃'], ['sh', 'cong-khe', 'k', '是'], ['r', 'cong-khe', 'r', '日']]],
      ['cung', [['j', 'vom', 'kn', '家'], ['q', 'vom', 'kh', '去'], ['x', 'vom-khe', 'k', '心'], ['y', 'i', 'rx', '也', 'Là "i" đứng đầu chữ khi không có phụ âm đầu.'], ['yu', 'y', 'rx', '月', 'Là "ü" đứng đầu chữ khi không có phụ âm đầu, viết bỏ hai chấm. Giữ môi tròn từ đầu.']]],
      ['mem', [['g', 'mem', 'kn', '哥'], ['k', 'mem', 'kh', '可'], ['h', 'mem-khe', 'k', '好'], ['-ng', 'mem-mui', 'r', '星']]],
      ['na', [['a', 'a', '', '啊'], ['o', 'o', '', '我'], ['e', 'ow', '', '歌', 'Lưỡi lùi về sau hơn "ơ" tiếng Việt một chút.'], ['ê', 'e', '', '月', 'Âm "e" trong ie, üe, ian.'], ['i', 'i', '', '一'], ['u', 'u', '', '路'], ['ü', 'y', '', '雨'],
        ['-i cong', 'cong-khe', 'r', '是', 'Vần -i sau zh ch sh r: giữ nguyên lưỡi cong rồi kéo dài, gần "ư".'], ['-i phẳng', 'rang-khe', 'r', '字', 'Vần -i sau z c s: giữ nguyên lưỡi phẳng rồi kéo dài, gần "ư".'], ['er', 'r', '', '儿', 'Đọc "ơ" rồi cong lưỡi lên.']]],
    ],
    vi: [
      ['moi', [['b', 'moi', 'r', 'ba', 'Thường có hơi hút nhẹ vào lúc môi đang khép.'], ['m', 'moi-mui', 'r', 'mẹ'], ['ph', 'f', 'k', 'phố'], ['v', 'f', 'r', 'về'], ['-p', 'moi-cuoi-vi', 'g', 'đẹp'], ['o, u lướt', 'w', 'rx', 'hoa', 'Âm đệm, giống "w": viết "o" trong hoa, viết "u" trong quê, thuở. Môi tròn ngay từ phụ âm đầu.']]],
      ['rang', [['t', 'rang', 'kn', 'ta'], ['th', 'rang', 'kh', 'thu'], ['x', 'rang-khe', 'k', 'xa'], ['d, gi', 'rang-khe', 'r', 'da', 'Theo giọng Bắc. Giọng Nam đọc như "y".']]],
      ['loi', [['đ', 'loi', 'r', 'đi', 'Thường có hơi hút nhẹ vào lúc lưỡi đang chặn.'], ['n', 'loi-mui', 'r', 'nắng'], ['l', 'loi', 'rb', 'là'], ['-t', 'loi-cuoi-vi', 'g', 'mắt']]],
      ['sauloi', [['tr', 'cong', 'kn', 'trăng', 'Giọng Hà Nội thường đọc như "ch".'], ['s', 'cong-khe', 'k', 'sao', 'Giọng Hà Nội thường đọc như "x".'], ['r', 'cong-khe', 'r', 'ra', 'Giọng Hà Nội thường đọc như "d".']]],
      ['cung', [['ch', 'ch-vi', 'kn', 'cho'], ['nh', 'nh-vi', 'r', 'nhớ'], ['-nh', 'nh-cuoi-vi', 'r', 'anh', 'Theo giọng Bắc. Giọng Nam đọc như "-n".'], ['-ch', 'ch-cuoi-vi', 'g', 'sách', 'Theo giọng Bắc. Giọng Nam đọc như "-t".']]],
      ['mem', [['c, k', 'mem', 'kn', 'ca'], ['ng', 'mem-mui', 'r', 'nghe'], ['kh', 'mem-khe', 'k', 'khi'], ['g', 'mem-khe', 'r', 'gà'], ['-c', 'mem-cuoi-vi', 'g', 'nhạc'], ['-ng tròn', 'mem-tron', 'r', 'mong', 'Âm -ng sau o, ô, u.'], ['-c tròn', 'mem-tron-tac', 'g', 'học', 'Âm -c sau o, ô, u, theo giọng Bắc.']]],
      ['hong', [['h', 'h', 'k', 'hát']]],
      ['na', [['i', 'i', '', 'đi'], ['ê', 'ee', '', 'về'], ['e', 'e', '', 'mẹ'], ['a', 'a', '', 'ca', '"ă" cùng thế miệng nhưng đọc ngắn.'], ['ư', 'uw-vi', '', 'thư'], ['ơ', 'ow-vi', '', 'mơ'], ['â', 'ow', '', 'câm', 'Đọc ngắn. Lưỡi thấp hơn "ơ" một chút.'], ['u', 'u', '', 'thu'], ['ô', 'o', '', 'cô'], ['o', 'aw', '', 'to']]],
    ],
    en: [
      ['moi', [['p', 'moi', 'kh', 'pop', 'Bật hơi rõ nhất khi đứng đầu từ.'], ['b', 'moi', 'r', 'baby'], ['m', 'moi-mui', 'r', 'my'], ['w', 'w-en', 'r', 'wave'], ['f', 'f', 'k', 'fall'], ['v', 'f', 'r', 'very']]],
      ['rang', [['θ', 'th-en', 'k', 'think'], ['ð', 'th-en', 'r', 'that']]],
      ['loi', [['t', 'loi', 'kh', 'time', 'Bật hơi rõ nhất khi đứng đầu từ.'], ['d', 'loi', 'r', 'day'], ['n', 'loi-mui', 'r', 'night'], ['l', 'l-en', 'rb', 'light'], ['-l', 'l-en', 'rb', 'full', 'Âm l ở cuối từ. Vẫn đưa đầu lưỡi lên chạm lợi, đừng đọc thành "n" hay bỏ mất.'], ['s', 'loi-khe', 'k', 'see'], ['z', 'loi-khe', 'r', 'zero']]],
      ['sauloi', [['ʃ', 'sau-loi-khe', 'k', 'she'], ['ʒ', 'sau-loi-khe', 'r', 'vision'], ['tʃ', 'sau-loi', 'k', 'child'], ['dʒ', 'sau-loi', 'r', 'jump'], ['r', 'r-en', 'r', 'right', 'Có người nhấc đầu lưỡi, có người hạ đầu lưỡi và gồ thân lưỡi lên, cả hai đều đúng.']]],
      ['cung', [['j', 'i-en', 'rx', 'you', 'Chữ viết thường là "y". Lướt ngay sang nguyên âm sau.']]],
      ['mem', [['k', 'k-en', 'kh', 'call', 'Bật hơi rõ nhất khi đứng đầu từ.'], ['g', 'k-en', 'r', 'go'], ['ŋ', 'mem-mui', 'r', 'song']]],
      ['hong', [['h', 'h-en', 'k', 'heart']]],
      ['na', [['iː', 'i-en', '', 'sheep'], ['ɪ', 'ih-en', '', 'ship'], ['e', 'e-en', '', 'bed'], ['æ', 'ae-en', '', 'bad'], ['a', 'a-en', '', 'my', 'Phần đầu của âm đôi /aɪ/.'], ['ʌ', 'uh-en', '', 'cup'], ['ə', 'ow-en', 'x', 'about'], ['ɔː', 'aw-en', '', 'all'], ['o', 'o-en', '', 'go', 'Phần đầu của âm đôi /oʊ/.'], ['ʊ', 'uu-en', '', 'full'], ['uː', 'u-en', '', 'food'], ['uː trước l', 'u-l-en', '', 'fool', 'Âm l cuối kéo lưỡi lùi về sau, nên "u" này lùi hơn "u" trong food.']]],
    ],
    ja: [
      ['moi', [['p', 'moi', 'k', 'ぱ'], ['b', 'moi', 'r', 'ば'], ['m', 'moi-mui', 'r', 'ま'], ['f (ふ)', 'moi-khe', 'k', 'ふ'], ['w (わ)', 'w-ja', 'rx', 'わ']]],
      ['rang', [['t', 't-ja', 'k', 'た'], ['d', 't-ja', 'r', 'だ'], ['n', 'n-ja', 'r', 'な']]],
      ['loi', [['s', 'loi-khe', 'k', 'さ'], ['z (ざ)', 'loi-khe', 'r', 'ざ', 'Ở đầu câu, đầu lưỡi thường chạm gờ lợi một chút rồi mới xát.'], ['ts (つ)', 'ts-ja', 'k', 'つ'], ['r (ら)', 'loi', 'rv', 'ら']]],
      ['cung', [['sh (し)', 'sh-ja', 'k', 'し'], ['ch (ち)', 'ch-ja', 'k', 'ち'], ['j (じ)', 'ch-ja', 'r', 'じ'], ['ny (に)', 'ni-ja', 'r', 'に'], ['hy (ひ)', 'hi-ja', 'k', 'ひ'], ['y (や)', 'i', 'rx', 'や', 'Lướt ngay sang nguyên âm sau.']]],
      ['mem', [['k', 'mem', 'k', 'か', 'Trước い (き), chỗ chạm dịch ra trước một chút.'], ['g', 'mem', 'r', 'が', 'Trước い (ぎ), chỗ chạm dịch ra trước một chút.'], ['g mũi', 'mem-mui', 'r', 'かがみ', 'Cách hát が giữa câu thành "nga" mềm.'], ['ん cuối', 'mem-mui', 'r', 'ほん', 'Chỗ chạm đổi theo nguyên âm đứng trước: sau い ở phía trước hơn, sau あ và お ở phía sau hơn.']]],
      ['hong', [['h', 'h', 'k', 'は']]],
      ['na', [['a', 'a', '', 'あ'], ['i', 'i', '', 'い'], ['u', 'u-ja', '', 'う'], ['e', 'e-ja', '', 'え'], ['o', 'o-ja', '', 'お']]],
    ],
    // Tiếng Hàn đã đối chiếu số đo (27/12/2026):
    // ㄷ ㅌ ㄸ ㅅ ㅆ ㅈ ㅊ ㅉ: Anderson, Ko, O'Grady & Choo 2004 (dấu lưỡi trên vòm miệng, 5 người Seoul); ICPhS 2003 tr. 1767 (MRI, 2 người): ㅈ ㅊ ㅉ là mặt lưỡi trước ở gờ lợi, không phải ngạc cứng.
    // ㅈ ㅊ ㅉ xếp vào vùng Lợi: Kim 2004 (Phonetica 61:4, MRI) và Kang, Han, Kochetov & Kong (Japanese/Korean Linguistics 32:1, tr. 31): "lamino-(denti-)alveolar", có khi lan tới sau lợi.
    // ㄹ: sail.usc.edu/span/pdfs/lee2015systematic.pdf (MRI thời gian thực, 2 người); siêu âm 3D, 5 người, Phonetics Speech Sci. 11(1), 2019: chỗ chạm của ㄹ cuối khác nhau theo người.
    // ㅡ đưa ra trước hơn ㅜ, ㅔ và ㅐ trùng nhau: JASA Express Lett. 6, 125202 (siêu âm lưỡi, 60 người); ㅡ lưỡi phẳng, ㅣ hẹp ở giữa ngạc cứng: doi 10.22469/jkslp.2025.36.3.87 (MRI).
    ko: [
      ['moi', [['ㅂ', 'moi', 'k', '바', 'Đầu từ hơi ra nhẹ. Giữa hai nguyên âm thì dây thanh rung.'], ['ㅍ', 'moi', 'kh', '파'], ['ㅃ', 'moi', 'kc', '빠'], ['ㅁ', 'moi-mui', 'r', '마'], ['-p', 'moi', 'g', '밥'], ['ㅗ, ㅜ lướt', 'w', 'rx', '와', 'Giống "w". Tiếng Hàn không có chữ phụ âm riêng cho âm này, nó nằm sẵn trong ㅘ, ㅙ, ㅝ, ㅞ.']]],
      ['rang', [['ㄷ', 'rang-ko', 'k', '다', 'Đầu từ hơi ra nhẹ. Giữa hai nguyên âm thì dây thanh rung.'], ['ㅌ', 'rang-ko', 'kh', '타'], ['ㄸ', 'rang-ko', 'kc', '따'], ['ㄴ', 'rang-mui-ko', 'r', '나'], ['ㅅ', 'rang-khe-ko', 'k', '사'], ['ㅆ', 'rang-khe-ko', 'kc', '싸'], ['-t', 'rang-ko', 'g', '꽃']]],
      ['loi', [['ㅈ', 'loi-xat-ko', 'k', '자', 'Đầu từ hơi ra nhẹ. Giữa hai nguyên âm thì dây thanh rung.'], ['ㅊ', 'loi-xat-ko', 'kh', '차'], ['ㅉ', 'loi-xat-ko', 'kc', '짜'], ['ㄹ đầu', 'loi-vo-ko', 'rv', '라'], ['ㄹ cuối', 'loi', 'rb', '달']]],
      ['cung', [['ㅅ + ㅣ', 'vom-khe', 'k', '시', 'Đứng trước ㅣ, ㅅ lùi vào trong thành âm gần như "x" trong tiếng Trung.'], ['ㅣ lướt', 'i', 'rx', '야', 'Giống "y" trong tiếng Anh. Nằm sẵn trong ㅑ, ㅕ, ㅛ, ㅠ, ㅒ, ㅖ.']]],
      ['mem', [['ㄱ', 'mem', 'k', '가', 'Đầu từ hơi ra nhẹ. Giữa hai nguyên âm thì dây thanh rung.'], ['ㅋ', 'mem', 'kh', '카'], ['ㄲ', 'mem', 'kc', '까'], ['ㅇ cuối', 'mem-mui', 'r', '사랑'], ['-k', 'mem', 'g', '책']]],
      ['hong', [['ㅎ', 'h', 'k', '하늘']]],
      ['na', [['ㅏ', 'a', '', '아'], ['ㅓ', 'uh', '', '어'], ['ㅗ', 'o', '', '오'], ['ㅜ', 'u', '', '우'], ['ㅡ', 'uw-ko', '', '으'], ['ㅣ', 'i', '', '이'], ['ㅐ, ㅔ', 'e', '', '애', 'Người Seoul ngày nay đọc hai chữ này gần như giống nhau.']]],
    ],
  };
  // Khẩu hình của từng mục trong các phần bài: chữ → các ký hiệu ở trên, cách nhau bằng "|". Nhiều âm là đọc lướt từ trái sang phải.
  const BAI = {
    zh: {
      'Phụ âm': { 爸: 'b', 怕: 'p', 大: 'd', 他: 't', 哥: 'g', 可: 'k', 好: 'h', 知: 'zh', 吃: 'ch', 是: 'sh', 日: 'r', 人: 'r', 在: 'z', 菜: 'c', 三: 's', 家: 'j', 去: 'q', 心: 'x', 风: 'f', 我: 'w|o', 五: 'u', 也: 'y|ê', 一: 'i', 月: 'yu|ê', 雨: 'ü' },
      'Vần': { 雨: 'ü', 绿: 'ü', 是: '-i cong', 字: '-i phẳng', 歌: 'e', 人: 'e|n', 风: 'e|-ng', 天: 'i|ê|n', 心: 'i|n', 星: 'i|-ng', 我: 'u|o', 走: 'o|u', 美: 'ê|i', 对: 'u|ê|i', 六: 'i|o|u', 春: 'u|e|n', 远: 'ü|ê|n', 儿: 'er' },
      'Nhả chữ': { 爱: 'a|i', 想: 'x|a|-ng', 天: 't|ê|n', 我: 'u|o', 心: 'x|i|n', 梦: 'm|e|-ng' },
    },
    vi: {
      'Âm cuối': { mắt: '-t', mặt: '-t', đẹp: '-p', tháp: '-p', nhạc: '-c', học: '-c tròn', mong: '-ng tròn', không: '-ng tròn', anh: 'a|-nh', tình: 'i|-nh', em: 'e|m', đêm: 'ê|m' },
      'Nguyên âm': { thư: 'ư', thu: 'u', cơm: 'ơ', câm: 'â', an: 'a', ăn: 'a', mưa: 'ư|ơ', mua: 'u|ơ', thương: 'ư|ơ', biết: 'i|ê' },
    },
    en: {
      'Âm khó': { think: 'θ', the: 'ð', that: 'ð', very: 'v', wave: 'w', light: 'l', right: 'r', she: 'ʃ', see: 's', judge: 'dʒ', jump: 'dʒ', zero: 'z', easy: 'z' },
      'Âm cuối': { kiss: 's', eyes: 'z', love: 'v', world: 'r|-l|d', night: 't', tonight: 't', heart: 'r|t', start: 'r|t', dreams: 'm|z', streets: 't|s' },
      'Nguyên âm': { ship: 'ɪ', sheep: 'iː', full: 'ʊ|-l', fool: 'uː trước l|-l', bed: 'e', bad: 'æ', cup: 'ʌ', love: 'ʌ', about: 'ə', to: 'ə', my: 'a|ɪ', time: 'a|ɪ', go: 'o|ʊ', know: 'o|ʊ' },
    },
    ja: { 'Âm khó': { う: 'u', す: 's|u', です: 'd|e|s', 'ら り る れ ろ': 'r (ら)', つ: 'ts (つ)|u', ふ: 'f (ふ)|u', し: 'sh (し)|i', ち: 'ch (ち)|i', 私が: 'g mũi|a', しんぶん: 'sh (し)|i|m|b|u|ん cuối', を: 'o' } },
    ko: {
      'Phụ âm': { 가: 'ㄱ', 카: 'ㅋ', 까: 'ㄲ', 다: 'ㄷ', 타: 'ㅌ', 따: 'ㄸ', 바: 'ㅂ', 파: 'ㅍ', 빠: 'ㅃ', 자: 'ㅈ', 차: 'ㅊ', 짜: 'ㅉ', 사: 'ㅅ', 싸: 'ㅆ', 라: 'ㄹ đầu', 달: 'ㄹ cuối' },
      'Nguyên âm': { 어: 'ㅓ', 오: 'ㅗ', 으: 'ㅡ', 애: 'ㅐ, ㅔ', 에: 'ㅐ, ㅔ', 워: 'ㅜ|ㅓ', 의: 'ㅡ|ㅣ' },
      'Patchim & nối âm': { 꽃: '-t' },
    },
  };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // Tra một ký hiệu: { kh ký hiệu, the thế miệng, dau, vd ví dụ, ghi, vung, mau }
  const tim = (lang, kh) => {
    for (const [v, ds] of TIENG[lang] || []) for (const a of ds) if (a[0] === kh) return { kh, the: a[1], hoi: a[2].includes('h'), dau: [...a[2]].map(d => DAU[d]), vd: a[3], ghi: a[4] || '', vung: v, mau: VUNG[v][0] };
    return null;
  };
  const cua = (lang, sec, chu) => ((((BAI[lang] || {})[sec] || {})[chu]) || '').split('|').filter(Boolean).map(k => tim(lang, k)).filter(Boolean);
  const TIA = '<svg class="khTia" viewBox="0 0 250 164" aria-hidden="true"><path d="M31 63 L10 52 M29 70 L6 70 M31 77 L10 88" stroke="#1E78C8" stroke-width="4" stroke-linecap="round"/></svg>';   // bật hơi mạnh
  const anh = a => `<span class="khAnh"><img src="media/khau-hinh/${a.the}.webp" width="250" height="164" loading="lazy" decoding="async" alt="Mặt cắt miệng khi đọc ${esc(a.kh)}: ${esc(THE[a.the])}">${a.hoi ? TIA : ''}</span>`;
  const nut = a => `<button type="button" class="khO" data-kh="${esc(a.kh)}" style="--m:${a.mau}">${anh(a)}<b>${esc(a.kh)}</b></button>`;
  // Dải hình nhỏ của một mục bài. ben: các chữ trong mục (爸 · 怕 là hai bên).
  function dai(lang, sec, ben) {
    const co = ben.map(c => [c, cua(lang, sec, c)]).filter(x => x[1].length);
    const gop = []; co.forEach(([c, ds]) => { const k = ds.map(a => a.kh).join('|'), g = gop.find(x => x.k === k); if (g) g.c.push(c); else gop.push({ k, c: [c], ds }); });   // hai chữ cùng khẩu hình thì chỉ vẽ một lần
    return gop.length ? `<div class="kh">${gop.map(g => `<div class="khNhom">${ben.length > 1 ? `<small>${esc(g.c.join(' · '))}</small>` : ''}<div class="khChuoi">${g.ds.map(nut).join('<i>→</i>')}</div></div>`).join('')}</div>` : '';
  }
  // Trang "Khẩu hình" của một tiếng: xếp theo vùng cấu âm.
  const trang = (lang, giong) => `<details class="khCach"><summary>Cách xem hình</summary><ul>
      <li>Hình là <b>mặt cắt dọc giữa đầu</b>, mặt quay sang trái. Ô nhỏ bên dưới là <b>môi nhìn thẳng</b>.</li>
      <li><b>Vòng liền</b>: chạm kín. <b>Vòng nét đứt</b>: chỉ tiến sát, để khe hẹp cho hơi xát qua.</li>
      <li><b>Ba tia xanh trước môi</b>: bật hơi mạnh.</li>
      <li><b>Mũi tên xanh ở mũi</b>: hơi ra đường mũi, ngạc mềm hạ xuống.</li></ul></details>`
    + TIENG[lang].map(([v, ds]) => `<section class="khVung" style="--m:${VUNG[v][0]}"><h3>${VUNG[v][1]}</h3><p>${VUNG[v][2]}</p>
      <div class="khLuoi">${ds.map(a => { const t = tim(lang, a[0]); return `<button type="button" class="khO" data-kh="${esc(t.kh)}">${anh(t)}<b>${esc(t.kh)}</b><span lang="${giong}">${esc(t.vd)}</span>${t.dau.length ? `<small>${t.dau.map(d => d[0]).join(', ')}</small>` : ''}</button>`; }).join('')}</div></section>`).join('');
  // Bảng phóng to một âm. Âm cùng thế miệng được kể ra để thấy khác nhau ở đâu.
  function chiTiet(lang, kh, giong) {
    const a = tim(lang, kh); if (!a) return '';
    const cung = (TIENG[lang] || []).flatMap(x => x[1]).filter(x => x[1] === a.the && x[0] !== kh).map(x => tim(lang, x[0]));
    return `<div class="khTo" style="--m:${a.mau}"><div class="khTen"><b>${esc(a.kh)}</b><span>như trong <em lang="${giong}">${esc(a.vd)}</em></span></div>${anh(a).replace(' loading="lazy"', '')}
      <p>${esc(THE[a.the])}${a.ghi ? ' ' + esc(a.ghi) : ''}</p>
      ${a.dau.length ? `<ul>${a.dau.map(d => `<li><b>${d[0]}</b>${d[1] ? ': ' + d[1] : ''}</li>`).join('')}</ul>` : ''}
      ${cung.length ? `<p class="khCung">Cùng thế miệng: ${cung.map(c => `<button type="button" class="khLk" data-kh="${esc(c.kh)}">${esc(c.kh)}${c.dau.length ? ` <small>${c.dau.map(d => d[0]).join(', ')}</small>` : ''}</button>`).join(' ')}</p>` : ''}</div>`;
  }
  // Nhắc khẩu hình sau khi chấm (hình không bấm được).
  const nhac = (lang, sec, chu) => { const ds = cua(lang, sec, chu); return ds.length ? `<div class="khNhac"><small>Xem lại khẩu hình</small>${ds.map(a => `<div>${anh(a)}<span><b style="color:${a.mau}">${esc(a.kh)}</b> ${esc(THE[a.the])}${a.dau.length ? ' (' + a.dau.map(d => d[0]).join(', ') + ')' : ''}</span></div>`).join('')}</div>` : ''; };
  window.KhauHinh = { TEN: 'Khẩu hình', TIENG, BAI, THE, tim, dai, trang, chiTiet, nhac };
})();
