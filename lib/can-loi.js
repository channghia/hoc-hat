// Căn thời gian cho lời gốc người dùng dán vào, dựa trên lời Whisper chép được (có thời điểm).
// Whisper có thể chép sai chữ (giọng tổng hợp, hát nhanh), nhưng âm đọc thường gần đúng và thời điểm đúng.
// Cách làm: đổi cả hai về chuỗi âm đọc (Nhật: hiragana, Trung: pinyin không dấu, Việt: chữ cái không dấu),
// rồi gióng hàng toàn cục (Needleman–Wunsch); mỗi câu lời gốc lấy thời điểm của âm đầu tiên khớp được.

// Đọc lời dạng LRC: trả về [{ t, text }] nếu đa số dòng có thời điểm, ngược lại null
export function docLrc(text) {
  const rows = text.split(/\r?\n/).map(s => s.trim()).filter(Boolean), out = [];
  let tagged = 0;
  for (const r of rows) {
    if (/^\[[a-z]+:.*\]$/i.test(r)) continue; // [ti:...], [la:...]
    const tags = [...r.matchAll(/\[(\d+):(\d+(?:[.:]\d+)?)\]/g)];
    if (!tags.length) continue;
    tagged++;
    const body = tachPhienAm(r.replace(/\[\d+:\d+(?:[.:]\d+)?\]/g, '').trim()).text;
    for (const m of tags) out.push({ t: +m[1] * 60 + parseFloat(m[2].replace(':', '.')), text: body });
  }
  if (!out.length || tagged < rows.filter(r => !/^\[[a-z]+:.*\]$/i.test(r)).length / 2) return null;
  return out.filter(l => l.text).sort((a, b) => a.t - b.t);
}

// Một dòng lời có thể viết kèm phiên âm theo dạng "văn bản gốc / phiên âm" (ví dụ 我爱你 / wǒ ài nǐ).
// Tách ra { text, pa }; pa rỗng nếu dòng không có phiên âm.
const CJK = '\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af', RE_PA = new RegExp(`^([^/]*[${CJK}][^/]*?)\\s*/\\s*([^${CJK}]*\\p{L}[^${CJK}]*)$`, 'u');
export function tachPhienAm(line) {
  // Dòng chữ Hán/Nhật/Hàn: dấu / không cần cách, miễn phần sau không còn chữ tượng hình. Giữ giống Kho.tachPhienAm.
  const l = String(line).trim(), m = l.match(RE_PA) || l.match(/^(.*?\S)\s+\/\s+(.+)$/);
  return m ? { text: m[1].trim(), pa: m[2].trim() } : { text: l, pa: '' };
}
export function dongLoi(text) {
  return text.split(/\r?\n/).map(s => tachPhienAm(s).text).filter(Boolean);
}
// Phiên âm người dùng tự ghi trong lời dán vào: Map văn bản gốc -> phiên âm
export function phienAmTay(text) {
  const m = new Map();
  for (const r of text.split(/\r?\n/)) { const x = tachPhienAm(r.replace(/\[[^\]]*\]/g, '')); if (x.text && x.pa) m.set(x.text, x.pa); }
  return m;
}

// ---- Âm đọc ----
const kata2hira = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
let kuro = null;
function loadScript(src) {
  return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('Không nạp được ' + src)); document.head.appendChild(s); });
}
async function kuromojiTok(base) {
  if (kuro) return kuro;
  if (!self.kuromoji) await loadScript(base + 'lib/kuromoji.js');
  kuro = await new Promise((ok, no) => self.kuromoji.builder({ dicPath: base + 'lib/kuromoji-dict/' }).build((e, t) => e ? no(e) : ok(t)));
  return kuro;
}
async function pinyinLib(base) {
  if (!self.pinyinPro) await loadScript(base + 'lib/pinyin-pro.js');
  return self.pinyinPro;
}

// Phiên âm để đọc theo: tiếng Trung pinyin có dấu, tiếng Nhật romaji. Trả về hàm text -> chuỗi, hoặc null.
export async function phienAm(lang, base = './') {
  if (lang === 'zh') {
    const pp = await pinyinLib(base);
    return text => pp.pinyin(text.replace(/[^\p{L}\p{M}\p{N}\s']+/gu, ' '), { nonZh: 'consecutive' }).replace(/\s+/g, ' ').trim();
  }
  if (lang === 'ja') {
    const tk = await kuromojiTok(base);
    if (!self.wanakana) await loadScript(base + 'lib/wanakana.js');
    return text => tk.tokenize(text.normalize('NFKC')).filter(w => w.surface_form.trim() && !/^[\p{P}\p{S}]+$/u.test(w.surface_form))
      .map(w => w.surface_form === 'は' && w.pos === '助詞' ? 'wa' : w.surface_form === 'を' ? 'o' : w.surface_form === 'へ' && w.pos === '助詞' ? 'e'
        : self.wanakana.toRomaji(w.pronunciation && w.pronunciation !== '*' ? w.pronunciation : w.reading && w.reading !== '*' ? w.reading : w.surface_form)).join(' ');
  }
  return null;
}

// Trả về hàm text -> mảng âm (mỗi phần tử một ký tự âm đọc)
export async function amDoc(lang, base = './') {
  if (lang === 'ja') {
    const tk = await kuromojiTok(base);
    return text => {
      let s = '';
      for (const w of tk.tokenize(text.normalize('NFKC'))) s += w.reading && w.reading !== '*' ? w.reading : w.surface_form;
      return [...kata2hira(s).toLowerCase()].filter(c => /[\p{L}\p{N}ー]/u.test(c));
    };
  }
  if (lang === 'zh') {
    const pp = await pinyinLib(base);
    return text => [...pp.pinyin(text, { toneType: 'none', type: 'array', nonZh: 'consecutive', v: true }).join('').toLowerCase()].filter(c => /[\p{L}\p{N}]/u.test(c));
  }
  return text => [...text.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase()].filter(c => /[\p{L}\p{N}]/u.test(c));
}

// ref: các câu lời gốc; segs: [{ t, end, text }] của Whisper; doc: hàm âm đọc.
// Trả về [{ t, end, text }] cho từng câu lời gốc, cùng tỉ lệ âm khớp được (để báo độ tin cậy).
export function canLoi(ref, segs, doc) {
  const R = [], H = [];
  ref.forEach((line, i) => { for (const c of doc(line)) R.push({ c, line: i }); });
  for (const s of segs) {
    const ph = doc(s.text), t0 = s.t, t1 = Math.max(s.end ?? s.t + 2, s.t + 0.2);
    ph.forEach((c, k) => H.push({ c, t: t0 + (t1 - t0) * k / ph.length }));
  }
  const n = R.length, m = H.length;
  const times = new Array(ref.length).fill(null), ends = new Array(ref.length).fill(null);
  let matched = 0;
  if (n && m) {
    // Needleman–Wunsch: khớp +2, sai -1, bỏ -1; lưu hướng đi để lần ngược
    const MATCH = 2, MIS = -1, GAP = -1, W = m + 1;
    const dir = new Uint8Array((n + 1) * W);
    let prev = new Int32Array(W), cur = new Int32Array(W);
    for (let j = 1; j <= m; j++) { prev[j] = j * GAP; dir[j] = 2; }
    for (let i = 1; i <= n; i++) {
      cur[0] = i * GAP; dir[i * W] = 1;
      const rc = R[i - 1].c;
      for (let j = 1; j <= m; j++) {
        const d = prev[j - 1] + (rc === H[j - 1].c ? MATCH : MIS), u = prev[j] + GAP, l = cur[j - 1] + GAP;
        if (d >= u && d >= l) { cur[j] = d; dir[i * W + j] = 0; } else if (u >= l) { cur[j] = u; dir[i * W + j] = 1; } else { cur[j] = l; dir[i * W + j] = 2; }
      }
      [prev, cur] = [cur, prev];
    }
    let i = n, j = m;
    const at = new Array(n).fill(null);
    while (i > 0 || j > 0) {
      const d = i > 0 && j > 0 ? dir[i * W + j] : i > 0 ? 1 : 2;
      if (d === 0) { if (R[i - 1].c === H[j - 1].c) { at[i - 1] = H[j - 1].t; matched++; } i--; j--; }
      else if (d === 1) i--; else j--;
    }
    // thời điểm câu = âm khớp đầu tiên; câu khớp quá ít âm (dưới 30%) thì coi như không gióng được
    const cnt = new Array(ref.length).fill(0), tot = new Array(ref.length).fill(0);
    for (let k = 0; k < n; k++) { const l = R[k].line; tot[l]++; if (at[k] != null) { cnt[l]++; if (times[l] == null) times[l] = at[k]; ends[l] = at[k]; } }
    for (let l = 0; l < ref.length; l++) if (cnt[l] < Math.max(2, 0.3 * tot[l])) times[l] = ends[l] = null;
  }
  const doan = times.map(t => t == null);   // câu nội suy (đoán), để trang gọi tô màu cho người dùng kiểm
  // câu không gióng được: nội suy theo số âm giữa hai câu đã biết
  const len = ref.map(l => Math.max(1, doc(l).length));
  for (let l = 0; l < ref.length; l++) {
    if (times[l] != null) continue;
    let a = l - 1; while (a >= 0 && times[a] == null) a--;
    let b = l + 1; while (b < ref.length && times[b] == null) b++;
    const ta = a >= 0 ? (ends[a] != null ? ends[a] + 0.3 : times[a]) : (segs[0]?.t ?? 0), tb = b < ref.length ? times[b] : (segs.at(-1)?.end ?? ta + 5);
    let before = 0, total = 0;
    for (let k = Math.max(0, a); k < Math.min(ref.length, b); k++) { total += len[k]; if (k < l) before += len[k]; }
    times[l] = ta + (tb - ta) * (total ? before / total : 0.5);
  }
  // giữ thứ tự tăng dần
  for (let l = 1; l < ref.length; l++) if (times[l] < times[l - 1]) times[l] = times[l - 1] + 0.05;
  const lines = ref.map((text, l) => {
    const next = l + 1 < ref.length ? times[l + 1] : Infinity;
    const e = ends[l] != null && ends[l] > times[l] ? ends[l] + 0.4 : times[l] + Math.min(6, 0.35 * len[l] + 0.5);
    return { t: times[l], end: Math.min(e, next), text, doan: doan[l], nghi: doan[l] };
  });
  return { lines, khop: n ? matched / n : 0 };
}
