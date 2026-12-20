// Trình trợ giúp tải bài cho trang Tách bài. Chạy bằng Deno trên máy người dùng, chỉ nghe ở 127.0.0.1.
// Cách chạy: deno run --allow-net=127.0.0.1:17890 --allow-run=<yt-dlp> --allow-read=<thư mục lưu> --allow-write=<thư mục lưu> helper.js <yt-dlp> <deno> <thư mục lưu>
// Tải nội dung từ YouTube có thể trái điều khoản của YouTube: người dùng tự chịu trách nhiệm.
const [YTDLP, DENO, OUT] = Deno.args;
const PORT = 17890, VERSION = 3;   // 3: thêm /tim (tìm trên YouTube bằng từ khoá, qua yt-dlp)
const ORIGINS = /^(https:\/\/channghia\.github\.io|https:\/\/raw\.githack\.com|https:\/\/rawcdn\.githack\.com|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/;
const LINK = /^https?:\/\/((www|m|music)\.)?(youtube\.com|youtu\.be)\//i;
let busy = false;

// yt-dlp tự cập nhật mỗi lần khởi động, vì YouTube hay đổi cách chặn
new Deno.Command(YTDLP, { args: ['-U'], stdout: 'null', stderr: 'null' }).output().catch(() => {});

function cors(req) {
  const o = req.headers.get('Origin') || '', h = new Headers();
  if (ORIGINS.test(o)) {
    h.set('Access-Control-Allow-Origin', o); h.set('Vary', 'Origin');
    h.set('Access-Control-Allow-Headers', 'Content-Type'); h.set('Access-Control-Allow-Methods', 'GET, POST');
    h.set('Access-Control-Allow-Private-Network', 'true'); h.set('Access-Control-Expose-Headers', 'X-Title, X-File');
  }
  return h;
}
const json = (req, code, obj) => { const h = cors(req); h.set('Content-Type', 'application/json; charset=utf-8'); return new Response(JSON.stringify(obj), { status: code, headers: h }); };

// Tìm trên YouTube bằng từ khoá: yt-dlp "ytsearchN:từ khoá", chỉ lấy danh sách (không tải gì).
async function tim(tu) {
  const p = await new Deno.Command(YTDLP, {
    args: ['--js-runtimes', 'deno:' + DENO, '--flat-playlist', '--dump-single-json', '--no-warnings', '--', 'ytsearch12:' + tu],
    stdout: 'piped', stderr: 'piped',
  }).output();
  if (!p.success) { const err = new TextDecoder().decode(p.stderr); throw new Error((err.split(/\r?\n/).filter(l => /ERROR/.test(l)).pop() || 'không rõ lỗi').replace(/^ERROR:\s*/, '')); }
  const j = JSON.parse(new TextDecoder().decode(p.stdout));
  return (j.entries || []).filter(e => e && e.id).map(e => ({ id: e.id, title: e.title || '', kenh: e.channel || e.uploader || '', dai: e.duration || null, url: 'https://www.youtube.com/watch?v=' + e.id }));
}

async function tai(url) {
  await Deno.mkdir(OUT, { recursive: true });
  const p = await new Deno.Command(YTDLP, {
    args: ['--js-runtimes', 'deno:' + DENO, '-f', 'bestaudio[ext=m4a]/bestaudio/best', '--no-playlist',
      '--max-filesize', '300M', '--match-filter', 'duration<=?1200', '--no-progress', '--restrict-filenames',
      '-o', OUT + '/%(title).100B.%(ext)s', '--print', 'after_move:filepath', '--print', 'after_move:title', '--', url],
    stdout: 'piped', stderr: 'piped',
  }).output();
  const out = new TextDecoder().decode(p.stdout).trim().split(/\r?\n/), err = new TextDecoder().decode(p.stderr);
  if (p.success && out.length < 2) throw new Error('Bài dài quá 20 phút, hoặc link không có âm thanh.');
  if (!p.success || out.length < 2) {
    const m = err.split(/\r?\n/).filter(l => /ERROR/.test(l)).pop() || err.trim().split(/\r?\n/).pop() || 'không rõ lỗi';
    throw new Error(/does not pass filter/.test(err + out.join('')) ? 'Bài dài quá 20 phút.' : m.replace(/^ERROR:\s*/, ''));
  }
  return { path: out[out.length - 2], title: out[out.length - 1] };
}

Deno.serve({ hostname: '127.0.0.1', port: PORT, onListen: () => console.log('Trình trợ giúp tải bài đang chạy ở cổng ' + PORT) }, async req => {
  const u = new URL(req.url);
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
  if (u.pathname === '/ping') return json(req, 200, { ok: true, app: 'hochat-tai-bai', version: VERSION, busy });
  // Gỡ cài đặt gọi /tat từ máy (không có Origin) để tắt trình trợ giúp
  if (u.pathname === '/tat' && req.method === 'POST' && !req.headers.get('Origin')) { setTimeout(() => Deno.exit(0), 100); return json(req, 200, { ok: true }); }
  if (u.pathname === '/tim' && req.method === 'GET') {
    if (!ORIGINS.test(req.headers.get('Origin') || '')) return json(req, 403, { error: 'Trang này không được dùng trình trợ giúp.' });
    const tu = String(u.searchParams.get('q') || '').trim().slice(0, 120);
    if (!tu) return json(req, 400, { error: 'Nhập từ khoá.' });
    try { console.log('Tìm: ' + tu); return json(req, 200, { ketQua: await tim(tu) }); }
    catch (e) { return json(req, 500, { error: 'Không tìm được: ' + e.message }); }
  }
  if (u.pathname !== '/tai' || req.method !== 'POST') return json(req, 404, { error: 'Không có' });
  if (!ORIGINS.test(req.headers.get('Origin') || '')) return json(req, 403, { error: 'Trang này không được dùng trình trợ giúp.' });
  let url = '';
  try { url = String((await req.json()).url || '').trim(); } catch { return json(req, 400, { error: 'Yêu cầu không hợp lệ.' }); }
  if (!LINK.test(url) || url.length > 300) return json(req, 400, { error: 'Chỉ nhận link YouTube.' });
  if (busy) return json(req, 429, { error: 'Đang tải một bài khác, đợi xong rồi thử lại.' });
  busy = true;
  try {
    console.log('Đang tải: ' + url);
    const { path, title } = await tai(url);
    console.log('Đã lưu: ' + path);
    const f = await Deno.open(path, { read: true }), st = await f.stat(), h = cors(req);
    h.set('Content-Type', 'application/octet-stream'); h.set('Content-Length', String(st.size));
    h.set('X-Title', encodeURIComponent(title)); h.set('X-File', encodeURIComponent(path.split(/[\\/]/).pop()));
    return new Response(f.readable, { headers: h });
  } catch (e) {
    console.log('Lỗi: ' + e.message);
    return json(req, 500, { error: 'Không tải được: ' + e.message });
  } finally { busy = false; }
});
