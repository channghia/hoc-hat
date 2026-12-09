# Bo cai trinh tro giup tai bai (Windows). Chu trong cua so lenh de khong dau: font cua Windows tieng Nhat, Trung khong co chu tieng Viet. Khong can quyen quan tri, khong can Python.
# Cai vao %LOCALAPPDATA%\HocHat: deno (chay trinh tro giup) va yt-dlp (tai bai), roi cho tu mo khi mo may trong mot cua so thu nho co ten ro rang (dong cua so la tat).
function Cai([string]$Base) {
  $ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
  [Console]::OutputEncoding = [Text.Encoding]::UTF8
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  $dir = Join-Path $env:LOCALAPPDATA 'HocHat'
  $out = Join-Path $env:USERPROFILE 'Downloads\HocHat'
  Write-Host ''
  Write-Host 'CAI TRINH TRO GIUP TAI BAI TU YOUTUBE' -ForegroundColor Cyan
  Write-Host 'Se tai ve khoang 70 MB: yt-dlp (tai bai) va deno (chay trinh tro giup), cai vao' $dir
  Write-Host 'Trinh tro giup chay trong mot cua so thu nho ten "HocHat - Tro giup tai bai", tu mo moi khi mo may.'
  Write-Host 'Dong cua so do la tat. No chi nhan lenh tu trang Tach bai tren chinh may nay.'
  Write-Host ''
  Write-Host 'LUU Y: tai video hay am thanh tu YouTube co the trai dieu khoan cua YouTube, bai hat thuong co ban quyen.' -ForegroundColor Yellow
  Write-Host 'Ban tu chiu trach nhiem voi viec tai va dung file. Chi nen dung de tap hat ca nhan.' -ForegroundColor Yellow
  Write-Host ''
  $a = Read-Host 'Go c roi Enter de dong y va cai (phim khac de thoi)'
  if ($a -notmatch '^\s*(c|co|co|y)\s*$') { Write-Host 'Da huy, chua cai gi.'; return }
  try {
    New-Item -ItemType Directory -Force -Path $dir, $out | Out-Null
    # tat ban dang chay (neu cai lai)
    try { Invoke-RestMethod -Method Post -Uri 'http://127.0.0.1:17890/tat' -TimeoutSec 2 | Out-Null; Start-Sleep 1 } catch {}
    $arch = if ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64') { 'aarch64' } else { 'x86_64' }
    Write-Host '1/3 Dang tai deno...'
    $zip = Join-Path $dir 'deno.zip'
    try { Invoke-WebRequest "https://github.com/denoland/deno/releases/latest/download/deno-${arch}-pc-windows-msvc.zip" -OutFile $zip -UseBasicParsing }
    catch { Invoke-WebRequest 'https://github.com/denoland/deno/releases/latest/download/deno-x86_64-pc-windows-msvc.zip' -OutFile $zip -UseBasicParsing }
    Expand-Archive $zip -DestinationPath $dir -Force; Remove-Item $zip
    Write-Host '2/3 Dang tai yt-dlp...'
    Invoke-WebRequest 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe' -OutFile (Join-Path $dir 'yt-dlp.exe') -UseBasicParsing
    Write-Host '3/3 Dang cai trinh tro giup...'
    Invoke-WebRequest ($Base + 'tro-giup/helper.js') -OutFile (Join-Path $dir 'helper.js') -UseBasicParsing
    $deno = Join-Path $dir 'deno.exe'; $yt = Join-Path $dir 'yt-dlp.exe'; $js = Join-Path $dir 'helper.js'
    $cmd = '"' + $deno + '" run --allow-net=127.0.0.1:17890 --allow-run="' + $yt + '" --allow-read="' + $out + '" --allow-write="' + $out + '" "' + $js + '" "' + $yt + '" "' + $deno + '" "' + $out + '"'
    $utf8 = New-Object Text.UTF8Encoding($false)
    # don ban cai cu (neu co)
    Remove-Item (Join-Path $dir 'chay.vbs') -ErrorAction SilentlyContinue
    Remove-Item (Join-Path ([Environment]::GetFolderPath('Startup')) 'HocHat-tai-bai.vbs') -ErrorAction SilentlyContinue
    # cua so chay trinh tro giup: hien ro, dong la tat
    $run = Join-Path $dir 'chay-tro-giup.bat'
    $bat = "@echo off`r`nchcp 65001 >nul`r`ntitle HocHat - Tro giup tai bai`r`necho Trinh tro giup tai bai cua HocHat dang chay. Dong cua so nay de tat.`r`necho Bai tai ve luu o: $out`r`n" + $cmd + "`r`n"
    [IO.File]::WriteAllText($run, $bat, $utf8)
    # tu mo khi mo may, thu nho
    $startup = Join-Path ([Environment]::GetFolderPath('Startup')) 'HocHat-tro-giup.bat'
    [IO.File]::WriteAllText($startup, "@echo off`r`nchcp 65001 >nul`r`nstart `"HocHat`" /min `"$run`"`r`n", $utf8)
    $go = "@echo off`r`nchcp 65001 >nul`r`ncurl.exe -s -X POST http://127.0.0.1:17890/tat >nul 2>nul`r`ntimeout /t 2 >nul`r`ndel `"$startup`"`r`nrmdir /s /q `"$dir`"`r`necho Da go trinh tro giup tai bai.`r`npause`r`n"
    [IO.File]::WriteAllText((Join-Path $out 'go-trinh-tro-giup.bat'), $go, $utf8)
    Start-Process -FilePath $run -WindowStyle Minimized
    $ok = $false
    for ($i = 0; $i -lt 10 -and -not $ok; $i++) { Start-Sleep 2; try { Invoke-RestMethod 'http://127.0.0.1:17890/ping' -TimeoutSec 3 | Out-Null; $ok = $true } catch {} }
    if ($ok) { Write-Host ''; Write-Host 'XONG. Quay lai trang Tach bai, trang se tu nhan. Cua so "HocHat - Tro giup tai bai" thu nho o thanh tac vu.' -ForegroundColor Green }
    else { Write-Host 'Da cai, nhung trinh tro giup chua tra loi. Mo cua so "HocHat - Tro giup tai bai" o thanh tac vu xem bao loi gi.' -ForegroundColor Yellow }
    Write-Host ('Bai tai ve duoc luu o ' + $out + '. Muon go: bam dup go-trinh-tro-giup.bat trong thu muc do.')
  } catch {
    Write-Host ('Cai khong duoc: ' + $_.Exception.Message) -ForegroundColor Red
  }
}
