#!/bin/bash
# Bộ cài trình trợ giúp tải bài (Mac). Không cần quyền quản trị, không cần Python.
# Cài vào ~/Library/Application Support/HocHat: deno (chạy trình trợ giúp) và yt-dlp (tải bài), rồi cho tự chạy khi đăng nhập.
# Cách chạy: curl -fsSL <BASE>tro-giup/cai-mac.sh | bash -s <BASE>
set -e
BASE="$1"
DIR="$HOME/Library/Application Support/HocHat"
OUT="$HOME/Downloads/HocHat"
PLIST="$HOME/Library/LaunchAgents/vn.hochat.taibai.plist"
echo
echo "CÀI TRÌNH TRỢ GIÚP TẢI BÀI TỪ YOUTUBE"
echo "Sẽ tải về khoảng 80 MB: yt-dlp (tải bài) và deno (chạy trình trợ giúp), cài vào $DIR"
echo "Trình trợ giúp tự chạy ngầm mỗi khi đăng nhập, chỉ nhận lệnh từ trang Tách bài trên chính máy này."
echo
echo "LƯU Ý: tải video hay âm thanh từ YouTube có thể trái điều khoản của YouTube, bài hát thường có bản quyền."
echo "Bạn tự chịu trách nhiệm với việc tải và dùng file. Chỉ nên dùng để tập hát cá nhân."
echo
read -r -p "Gõ c rồi Enter để đồng ý và cài (phím khác để thôi): " a < /dev/tty
case "$a" in c|C|có|co|y|Y) ;; *) echo "Đã huỷ, chưa cài gì."; exit 0;; esac
mkdir -p "$DIR" "$OUT" "$HOME/Library/LaunchAgents"
launchctl bootout "gui/$(id -u)" "$PLIST" 2>/dev/null || true
curl -s -X POST http://127.0.0.1:17890/tat >/dev/null 2>&1 || true
ARCH=$([ "$(uname -m)" = "arm64" ] && echo aarch64 || echo x86_64)
echo "1/3 Đang tải deno..."
curl -fL --progress-bar -o "$DIR/deno.zip" "https://github.com/denoland/deno/releases/latest/download/deno-$ARCH-apple-darwin.zip"
unzip -o -q "$DIR/deno.zip" -d "$DIR" && rm "$DIR/deno.zip" && chmod +x "$DIR/deno"
echo "2/3 Đang tải yt-dlp..."
curl -fL --progress-bar -o "$DIR/yt-dlp" "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_macos"
chmod +x "$DIR/yt-dlp"
echo "3/3 Đang cài trình trợ giúp..."
curl -fsSL -o "$DIR/helper.js" "${BASE}tro-giup/helper.js"
x() { printf '%s' "$1" | sed -e 's/&/\&amp;/g' -e 's/</\&lt;/g' -e 's/>/\&gt;/g'; }
cat > "$PLIST" <<PL
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key><string>vn.hochat.taibai</string>
<key>ProgramArguments</key><array>
<string>$(x "$DIR/deno")</string><string>run</string>
<string>--allow-net=127.0.0.1:17890</string>
<string>--allow-run=$(x "$DIR/yt-dlp")</string>
<string>--allow-read=$(x "$OUT")</string>
<string>--allow-write=$(x "$OUT")</string>
<string>$(x "$DIR/helper.js")</string>
<string>$(x "$DIR/yt-dlp")</string><string>$(x "$DIR/deno")</string><string>$(x "$OUT")</string>
</array>
<key>RunAtLoad</key><true/>
<key>KeepAlive</key><true/>
<key>StandardOutPath</key><string>$(x "$DIR/log.txt")</string>
<key>StandardErrorPath</key><string>$(x "$DIR/log.txt")</string>
</dict></plist>
PL
cat > "$OUT/go-trinh-tro-giup.command" <<GO
#!/bin/bash
launchctl bootout "gui/\$(id -u)" "$PLIST" 2>/dev/null
rm -f "$PLIST"; rm -rf "$DIR"
echo "Đã gỡ trình trợ giúp tải bài."
GO
chmod +x "$OUT/go-trinh-tro-giup.command"
launchctl bootstrap "gui/$(id -u)" "$PLIST" 2>/dev/null || launchctl load -w "$PLIST"
sleep 3
if curl -s http://127.0.0.1:17890/ping >/dev/null; then echo; echo "XONG. Quay lại trang Tách bài, trang sẽ tự nhận."; else echo "Đã cài, nhưng trình trợ giúp chưa trả lời. Xem $DIR/log.txt"; fi
echo "Bài tải về được lưu ở $OUT. Muốn gỡ: bấm đúp go-trinh-tro-giup.command trong thư mục đó."
