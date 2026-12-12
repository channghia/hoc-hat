// Chạy bộ mẫu có nhãn qua bộ nhận diện:  node tools/kiem-tra-nhan-dien.mjs [id...]
import { phanTich } from '../lib/nhan-dien-ky-thuat.js';
import { MAU, MAU_NHAC, MAU_ON, taoMau, cham, SR } from '../lib/mau-thu-ky-thuat.js';
const chon = process.argv.slice(2), ds = [...MAU, ...MAU_NHAC, ...MAU_ON].filter(m => !chon.length || chon.includes(m.id));
let dat = 0;
for (const m of ds) {
  const kq = await phanTich(taoMau(m), SR, { sach: !m.nhac, voice: m.giong || '' });
  const c = cham(m, kq); if (c.dat) dat++;
  const v = kq.ev.find(e => e.k === 'vib' || e.k === 'vibLate');
  console.log(`${c.dat ? 'ĐẠT ' : 'TRƯỢT'} ${m.id.padEnd(14)} thấy: ${c.co.join(',') || '-'}` + (c.thieu.length ? `  | thiếu: ${c.thieu}` : '') + (c.thua.length ? `  | thừa: ${c.thua}` : '') + (c.sai.length ? `  | ${c.sai.join('; ')}` : '') + (v ? `  [rung ${v.toc}/s ±${v.rong}]` : ''));
  if (process.env.CHI_TIET) console.log('   ', JSON.stringify(kq.notes.filter(n => n.t1 - n.t0 >= 0.3)));
}
console.log(`\n${dat}/${ds.length} mẫu đạt`);
process.exitCode = dat === ds.length ? 0 : 1;
