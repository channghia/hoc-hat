# Bộ cài trình trợ giúp tải bài (Windows). Không cần quyền quản trị, không cần Python.
# Cài vào %LOCALAPPDATA%\HocHat: deno (chạy trình trợ giúp) và yt-dlp (tải bài), rồi cho tự chạy khi mở máy.
function Cai([string]$Base) {
  $ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
  [Console]::OutputEncoding = [Text.Encoding]::UTF8
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  $dir = Join-Path $env:LOCALAPPDATA 'HocHat'
  $out = Join-Path $env:USERPROFILE 'Downloads\HocHat'
  Write-Host ''
  Write-Host 'CÀI TRÌNH TRỢ GIÚP TẢI BÀI TỪ YOUTUBE' -ForegroundColor Cyan
  Write-Host 'Sẽ tải về khoảng 70 MB: yt-dlp (tải bài) và deno (chạy trình trợ giúp), cài vào' $dir
  Write-Host 'Trình trợ giúp tự chạy ngầm mỗi khi mở máy, chỉ nhận lệnh từ trang Tách bài trên chính máy này.'
  Write-Host ''
  Write-Host 'LƯU Ý: tải video hay âm thanh từ YouTube có thể trái điều khoản của YouTube, bài hát thường có bản quyền.' -ForegroundColor Yellow
  Write-Host 'Bạn tự chịu trách nhiệm với việc tải và dùng file. Chỉ nên dùng để tập hát cá nhân.' -ForegroundColor Yellow
  Write-Host ''
  $a = Read-Host 'Gõ c rồi Enter để đồng ý và cài (phím khác để thôi)'
  if ($a -notmatch '^\s*(c|có|co|y)\s*$') { Write-Host 'Đã huỷ, chưa cài gì.'; return }
  try {
    New-Item -ItemType Directory -Force -Path $dir, $out | Out-Null
    # tắt bản đang chạy (nếu cài lại)
    try { Invoke-RestMethod -Method Post -Uri 'http://127.0.0.1:17890/tat' -TimeoutSec 2 | Out-Null; Start-Sleep 1 } catch {}
    $arch = if ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64') { 'aarch64' } else { 'x86_64' }
    Write-Host '1/3 Đang tải deno...'
    $zip = Join-Path $dir 'deno.zip'
    try { Invoke-WebRequest "https://github.com/denoland/deno/releases/latest/download/deno-${arch}-pc-windows-msvc.zip" -OutFile $zip -UseBasicParsing }
    catch { Invoke-WebRequest 'https://github.com/denoland/deno/releases/latest/download/deno-x86_64-pc-windows-msvc.zip' -OutFile $zip -UseBasicParsing }
    Expand-Archive $zip -DestinationPath $dir -Force; Remove-Item $zip
    Write-Host '2/3 Đang tải yt-dlp...'
    Invoke-WebRequest 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe' -OutFile (Join-Path $dir 'yt-dlp.exe') -UseBasicParsing
    Write-Host '3/3 Đang cài trình trợ giúp...'
    Invoke-WebRequest ($Base + 'tro-giup/helper.js') -OutFile (Join-Path $dir 'helper.js') -UseBasicParsing
    $deno = Join-Path $dir 'deno.exe'; $yt = Join-Path $dir 'yt-dlp.exe'; $js = Join-Path $dir 'helper.js'
    $cmd = '"' + $deno + '" run --allow-net=127.0.0.1:17890 --allow-run="' + $yt + '" --allow-read="' + $out + '" --allow-write="' + $out + '" "' + $js + '" "' + $yt + '" "' + $deno + '" "' + $out + '"'
    # chạy ẩn, không hiện cửa sổ
    $vbs = 'CreateObject("WScript.Shell").Run "' + $cmd.Replace('"', '""') + '", 0, False'
    $run = Join-Path $dir 'chay.vbs'
    Set-Content -Path $run -Value $vbs -Encoding Unicode
    $startup = Join-Path ([Environment]::GetFolderPath('Startup')) 'HocHat-tai-bai.vbs'
    Copy-Item $run $startup -Force
    $go = "@echo off`r`ncurl.exe -s -X POST http://127.0.0.1:17890/tat >nul 2>nul`r`ntimeout /t 2 >nul`r`ndel `"$startup`"`r`nrmdir /s /q `"$dir`"`r`necho Da go trinh tro giup tai bai.`r`npause`r`n"
    Set-Content -Path (Join-Path $out 'go-trinh-tro-giup.bat') -Value $go -Encoding ASCII
    Start-Process wscript.exe -ArgumentList ('"' + $run + '"')
    Start-Sleep 3
    try { Invoke-RestMethod 'http://127.0.0.1:17890/ping' -TimeoutSec 5 | Out-Null; Write-Host ''; Write-Host 'XONG. Quay lại trang Tách bài, trang sẽ tự nhận.' -ForegroundColor Green }
    catch { Write-Host 'Đã cài, nhưng trình trợ giúp chưa trả lời. Thử khởi động lại máy.' -ForegroundColor Yellow }
    Write-Host ('Bài tải về được lưu ở ' + $out + '. Muốn gỡ: bấm đúp go-trinh-tro-giup.bat trong thư mục đó.')
  } catch {
    Write-Host ('Cài không được: ' + $_.Exception.Message) -ForegroundColor Red
  }
}
