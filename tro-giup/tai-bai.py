#!/usr/bin/env python3
# Trình trợ giúp tải bài từ YouTube cho trang Tách bài của app học hát.
# Chạy trên máy của bạn, chỉ nghe ở 127.0.0.1 (máy khác không gọi vào được).
# Dùng yt-dlp để lấy phần âm thanh, lưu một bản vào thư mục Tải về, rồi gửi cho trang.
# Tải nội dung từ YouTube có thể trái điều khoản của YouTube: bạn tự chịu trách nhiệm.
import json, os, re, subprocess, sys, tempfile, shutil, urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = 17890
VERSION = 1
# Chỉ trang của app được gọi tới trình trợ giúp này
ORIGINS = re.compile(r'^(https://channghia\.github\.io|https://raw\.githack\.com|https://rawcdn\.githack\.com|http://(localhost|127\.0\.0\.1)(:\d+)?)$')
LINK = re.compile(r'^https?://((www|m|music)\.)?(youtube\.com|youtu\.be)/', re.I)
OUT_DIR = os.path.join(os.path.expanduser('~'), 'Downloads', 'HocHat')


def thoat(msg):
    print(msg)
    input('Nhấn Enter để đóng.')
    sys.exit(1)


VENV = os.path.join(os.path.expanduser('~'), '.hochat', 'venv')


def thieu():
    need = []
    try:
        import yt_dlp  # noqa: F401
        import yt_dlp_ejs  # noqa: F401
    except ImportError:
        need.append('yt-dlp[default]')
    try:
        import deno  # noqa: F401
    except ImportError:
        if not (shutil.which('deno') or shutil.which('node') or shutil.which('bun')):
            need.append('deno')
    return need


def chay_lai(py):
    # Chạy lại chính file này bằng Python của môi trường riêng
    if os.name == 'nt':
        sys.exit(subprocess.call([py, os.path.abspath(__file__)]))
    os.execv(py, [py, os.path.abspath(__file__)])


def can_cai():
    # Cài vào một môi trường riêng (~/.hochat/venv) để không đụng tới Python của máy
    need = thieu()
    if not need:
        return
    vpy = os.path.join(VENV, 'Scripts', 'python.exe') if os.name == 'nt' else os.path.join(VENV, 'bin', 'python')
    if os.path.abspath(sys.executable) != os.path.abspath(vpy):
        if os.path.exists(vpy):
            chay_lai(vpy)
    print('Cần cài thêm: yt-dlp và deno (khoảng 60 MB), vào thư mục ' + VENV)
    if input('Cài ngay bây giờ? (c/k): ').strip().lower() not in ('c', 'co', 'có', 'y', 'yes'):
        thoat('Chưa cài nên không chạy được.')
    if not os.path.exists(vpy):
        import venv
        venv.EnvBuilder(with_pip=True).create(VENV)
    subprocess.check_call([vpy, '-m', 'pip', 'install', '-q', '-U', 'yt-dlp[default]', 'deno'])
    print('Đã cài xong.\n')
    chay_lai(vpy)


def js_runtimes():
    rt = {}
    try:
        import deno
        rt['deno'] = {'path': deno.find_deno_bin()}
    except Exception:
        if shutil.which('deno'):
            rt['deno'] = {}
    for n in ('node', 'bun'):
        if shutil.which(n):
            rt[n] = {}
    return rt


def tai(url, log):
    import yt_dlp
    tmp = tempfile.mkdtemp(prefix='hochat-')
    opts = {
        'format': 'bestaudio[ext=m4a]/bestaudio/best',
        'outtmpl': os.path.join(tmp, '%(title).120B.%(ext)s'),
        'noplaylist': True, 'quiet': True, 'no_warnings': True,
        'max_filesize': 300 * 1024 * 1024,
        'js_runtimes': js_runtimes(),
        'progress_hooks': [lambda d: d.get('status') == 'downloading' and log(d.get('_percent_str', '').strip())],
    }
    with yt_dlp.YoutubeDL(opts) as y:
        info = y.extract_info(url, download=True)
        if info.get('duration') and info['duration'] > 20 * 60:
            raise ValueError('Bài dài quá 20 phút.')
    files = [os.path.join(tmp, f) for f in os.listdir(tmp)]
    if not files:
        raise ValueError('yt-dlp không tải được file nào.')
    src = max(files, key=os.path.getsize)
    os.makedirs(OUT_DIR, exist_ok=True)
    dst = os.path.join(OUT_DIR, os.path.basename(src))
    shutil.move(src, dst)
    shutil.rmtree(tmp, ignore_errors=True)
    return dst, info.get('title') or os.path.splitext(os.path.basename(dst))[0]


class H(BaseHTTPRequestHandler):
    def cors(self):
        o = self.headers.get('Origin', '')
        if ORIGINS.match(o):
            self.send_header('Access-Control-Allow-Origin', o)
            self.send_header('Vary', 'Origin')
            self.send_header('Access-Control-Allow-Headers', 'Content-Type')
            self.send_header('Access-Control-Allow-Private-Network', 'true')
            self.send_header('Access-Control-Expose-Headers', 'X-Title, X-File')
        return bool(ORIGINS.match(o))

    def reply(self, code, obj):
        b = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code); self.cors()
        self.send_header('Content-Type', 'application/json; charset=utf-8'); self.send_header('Content-Length', str(len(b))); self.end_headers()
        self.wfile.write(b)

    def do_OPTIONS(self):
        self.send_response(204); self.cors()
        self.send_header('Access-Control-Allow-Methods', 'GET, POST'); self.end_headers()

    def do_GET(self):
        if self.path == '/ping':
            return self.reply(200, {'ok': True, 'app': 'hochat-tai-bai', 'version': VERSION})
        self.reply(404, {'error': 'Không có'})

    def do_POST(self):
        if self.path != '/tai':
            return self.reply(404, {'error': 'Không có'})
        if not ORIGINS.match(self.headers.get('Origin', '')):
            return self.reply(403, {'error': 'Trang này không được dùng trình trợ giúp.'})
        try:
            n = int(self.headers.get('Content-Length') or 0)
            url = json.loads(self.rfile.read(min(n, 4096)) or b'{}').get('url', '').strip()
        except Exception:
            return self.reply(400, {'error': 'Yêu cầu không hợp lệ.'})
        if not LINK.match(url):
            return self.reply(400, {'error': 'Chỉ nhận link YouTube.'})
        print('Đang tải: ' + url)
        try:
            path, title = tai(url, lambda p: print('  ' + p, end='\r'))
        except Exception as e:
            print('Lỗi: %s' % e)
            return self.reply(500, {'error': 'Không tải được: %s' % e})
        print('\nĐã lưu: ' + path)
        size = os.path.getsize(path)
        self.send_response(200); self.cors()
        self.send_header('Content-Type', 'application/octet-stream')
        self.send_header('Content-Length', str(size))
        self.send_header('X-Title', urllib.parse.quote(title))
        self.send_header('X-File', urllib.parse.quote(os.path.basename(path)))
        self.end_headers()
        with open(path, 'rb') as f:
            shutil.copyfileobj(f, self.wfile)

    def log_message(self, *a):
        pass


if __name__ == '__main__':
    try:
        can_cai()
    except SystemExit:
        raise
    except Exception as e:
        thoat('Cài không được: %s' % e)
    print('Trình trợ giúp tải bài đang chạy. Để cửa sổ này mở trong lúc dùng trang Tách bài.')
    print('File tải về được lưu ở: ' + OUT_DIR)
    print('Tải nội dung từ YouTube có thể trái điều khoản của YouTube: bạn tự chịu trách nhiệm.\n')
    try:
        ThreadingHTTPServer(('127.0.0.1', PORT), H).serve_forever()
    except OSError:
        thoat('Cổng %d đang bận: có thể trình trợ giúp đã chạy ở cửa sổ khác.' % PORT)
    except KeyboardInterrupt:
        pass
