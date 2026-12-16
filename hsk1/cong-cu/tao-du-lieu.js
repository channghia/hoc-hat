// Tạo ../du-lieu.js từ danh sách HSK1 chính thức (đề cương 2025) + nghĩa tiếng Việt và ngữ pháp soạn tay.
// Chạy: node tao-du-lieu.js
const fs = require('fs'), path = require('path');
const pinyinPro = require('../../lib/pinyin-pro.js');
const HV = JSON.parse(fs.readFileSync(path.join(__dirname, '../../lib/han-viet.json'), 'utf8'));
const doc = f => fs.readFileSync(path.join(__dirname, f), 'utf8');

// Từ chính thức: type, word, pinyin, từ loại, thứ tự, cấp
const goc = {};
for (const l of doc('hsk1-tu.tsv').trim().split('\n')) { const c = l.split('\t'); goc[c[1].replace(/\d/g, '')] = { py: c[2].split('/')[0].trim(), loai: c[3] }; }

// Nghĩa và bài
const HV_SUA = { 儿: 'nhi', 喝: 'hát', 听: 'thính', 冷: 'lãnh', 觉: 'giác', 姐: 'tỷ', 几: 'kỷ', 去: 'khứ', 哪: 'na', 读: 'độc', 子: 'tử', 正: 'chính', 司: 'ti' };
const UON = /^(哪儿|这儿|那儿|一点儿|有点儿|面条儿|好玩儿)$/;
const BAI = [], TU = [];
let bai = 0;
for (const l of doc('nghia.txt').split('\n')) {
  if (!l.trim()) continue;
  if (l.startsWith('# ')) { const [so, ten] = l.slice(2).split('|'); bai = +so; BAI.push({ so: bai, ten }); continue; }
  const [w, nghia] = l.split('|');
  if (!goc[w]) throw new Error('Không có trong HSK1: ' + w);
  TU.push({ w, py: goc[w].py, nghia, bai, hv: hanViet(w, goc[w].py), sy: amTiet(w, goc[w].py) });
}
if (TU.length !== 300) throw new Error('Số từ ' + TU.length);

// Âm Hán Việt từng chữ (bỏ 儿 cuối của từ uốn lưỡi như 哪儿). Một số chữ bảng tự động chọn sai âm thì sửa tay.
function hanViet(w, py) {
  const goc = UON.test(w) ? w.slice(0, -1) : w, chars = [...goc];
  const num = pinyinPro.pinyin(goc, { toneType: 'num', type: 'array' });
  return chars.map((ch, i) => {
    if (HV_SUA[ch]) return HV_SUA[ch];
    const e = HV[ch]; if (!e) return '';
    const k = String(num[i] || '').replace(/ü|v/g, 'u:').replace(/0$/, '5');
    return (e[k] || e['*'] || Object.values(e)[0] || '').split('/')[0];
  }).join(' ');
}

// Phiên âm câu bằng pinyin-pro (có biến điệu 一, 不), rồi sửa những chỗ nó đọc khác cách đọc chuẩn:
// thanh nhẹ (包子 bāozi, 朋友 péngyou...), 儿 uốn lưỡi (哪儿 nǎr), 只 lượng từ, 谁 shéi, 个 nhẹ trong câu.
const NHE = { 子: /[包饺桌椅杯孩儿]/, 西: /东/, 友: /朋/, 字: /名/, 谢: /谢/, 上: /[晚早]/, 边: /[外前后里]/, 个: /./, 么: /./, 们: /./ };
function bo(p) { return p.normalize('NFD').replace(/[\u0300\u0301\u0304\u030c]/g, '').normalize('NFC'); }
function pyCau(zh) {
  const a = pinyinPro.pinyin(zh, { type: 'all', toneSandhi: true }).filter(x => x.isZh);
  const out = [];
  a.forEach((x, i) => {
    const truoc = i ? a[i - 1].origin : '';
    let p = x.pinyin;
    if (x.origin === '只') p = 'zhī';
    if (x.origin === '谁') p = 'shéi';
    if (NHE[x.origin] && truoc && NHE[x.origin].test(truoc)) p = bo(p);
    if (x.origin === '儿' && /[哪这那点条玩]/.test(truoc)) { out[out.length - 1] += 'r'; return; }
    out.push(p);
  });
  return out;
}

// Tách phiên âm chính thức của từ thành từng âm tiết (giữ đúng thanh, kể cả thanh nhẹ: xǐhuan → xǐ, huan).
// Lấy ranh giới âm tiết từ pinyin-pro, còn dấu thanh lấy từ bản chính thức. 儿 uốn lưỡi nhập vào âm trước (nǎr).
function amTiet(w, py) {
  const goc = UON.test(w) ? w.slice(0, -1) : w;
  if ([...goc].length === 1) return [py.replace(/\s/g, '').toLowerCase()];
  const ps = pinyinPro.pinyin(goc, { toneType: 'none', type: 'array', toneSandhi: false }).map(x => x.replace(/v/g, 'ü'));
  const src = [...py.normalize('NFC').replace(/[\s’']/g, '')];
  const out = []; let k = 0;
  for (let i = 0; i < ps.length; i++) {
    let take = '';
    for (const ch of ps[i]) {
      while (k < src.length && bo(src[k]).toLowerCase() !== ch) k++;
      if (k >= src.length) throw new Error('Không tách được ' + w + ' ' + py);
      take += src[k++];
    }
    if (i === ps.length - 1 && UON.test(w)) take += 'r', k++;
    out.push(take.toLowerCase());
  }
  return out;
}

const NP = [];
let cur = null;
for (const l of doc('ngu-phap.txt').split('\n')) {
  if (!l.trim() || (l.startsWith('#') && !l.startsWith('##'))) continue;
  if (l.startsWith('## ')) { const [so, ten, ct, gt] = l.slice(3).split('|'); cur = { bai: +so, ten, ct, gt, cau: [] }; NP.push(cur); continue; }
  const [zh, vi] = l.split('|');
  const sy = pyCau(zh), chu = [...zh.replace(/[^\u4e00-\u9fff]/g, '').replace(/([哪这那点条玩])儿/g, '$1')];
  if (sy.length !== chu.length) throw new Error('Lệch âm tiết: ' + zh);
  cur.cau.push({ zh, vi, py: sy.join(' '), sy });
}

// Chữ cần nhận mặt: 246 chữ chính thức + chữ có trong từ HSK1
const CHU = [...new Set([...doc('hsk1-chu.tsv').trim().split('\n').map(l => l.split('\t')[1].trim()), ...TU.flatMap(t => [...t.w])])];
// Nhóm chữ trông giống nhau (chỉ dùng chữ HSK1), để luyện phân biệt
const GIONG = ['大太天', '人八个', '日白百', '午牛年千', '买卖', '他她它也', '们问间', '学字子', '见现视先', '东车', '今会个', '几九儿机', '士十千', '本米来', '口日中回', '了子', '上下', '小少水', '外名多', '在再', '哥歌可', '回四国', '期朋明', '星是生', '雨两', '习写', '打找手', '高商亮', '五正', '冷今', '热点', '吃喝吗呢吧', '话说读语请', '课谁谢认识', '妈妹姐好奶', '你住作做休件什', '明时昨晚早', '校机椅样桌', '爸吧', '元先', '床房', '饭钱', '电东', '开天', '去会', '白自']
  .map(g => [...g].filter(c => CHU.includes(c))).filter(g => g.length >= 2);

const out = '// Tạo tự động bởi cong-cu/tao-du-lieu.js. Đừng sửa tay: sửa nghia.txt, ngu-phap.txt rồi chạy lại.\n' +
  '// Danh sách từ, chữ và câu ví dụ theo đề cương HSK 3.0 cấp 1 (2025), nguồn chinesetest.cn qua github.com/chelsea6502/hsk-2025-data.\n' +
  'window.HSK1 = ' + JSON.stringify({ BAI, TU, NP, CHU, GIONG }) + ';\n';
fs.writeFileSync(path.join(__dirname, '../du-lieu.js'), out);
console.log('từ', TU.length, 'bài', BAI.length, 'điểm ngữ pháp', NP.length, 'câu', NP.reduce((a, n) => a + n.cau.length, 0), 'chữ', CHU.length, 'nhóm', GIONG.length);
console.log(TU.map(t => t.w + ':' + t.sy.join('-')).join(' '));
