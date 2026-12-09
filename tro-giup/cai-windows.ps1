# Bo cai trinh tro giup tai bai (Windows). Chu trong cua so lenh de khong dau: font cua Windows tieng Nhat, Trung khong co chu tieng Viet. Khong can quyen quan tri, khong can Python.
# Cai vao %LOCALAPPDATA%\HocHat: deno (chay trinh tro giup) va yt-dlp (tai bai), roi cho tu chay khi mo may.
function Cai([string]$Base) {
  $ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
  [Console]::OutputEncoding = [Text.Encoding]::UTF8
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  $dir = Join-Path $env:LOCALAPPDATA 'HocHat'
  $out = Join-Path $env:USERPROFILE 'Downloads\HocHat'
  Write-Host ''
  Write-Host 'CAI TRINH TRO GIUP TAI BAI TU YOUTUBE' -ForegroundColor Cyan
  Write-Host 'Se tai ve khoang 70 MB: yt-dlp (tai bai) va deno (chay trinh tro giup), cai vao' $dir
  Write-Host 'Trinh tro giup tu chay ngam moi khi mo may, chi nhan lenh tu trang Tach bai tren chinh may nay.'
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
    # chay an, khong hien cua so
    $vbs = 'CreateObject("WScript.Shell").Run "' + $cmd.Replace('"', '""') + '", 0, False'
    $run = Join-Path $dir 'chay.vbs'
    Set-Content -Path $run -Value $vbs -Encoding Unicode
    $startup = Join-Path ([Environment]::GetFolderPath('Startup')) 'HocHat-tai-bai.vbs'
    Copy-Item $run $startup -Force
    $go = "@echo off`r`ncurl.exe -s -X POST http://127.0.0.1:17890/tat >nul 2>nul`r`ntimeout /t 2 >nul`r`ndel `"$startup`"`r`nrmdir /s /q `"$dir`"`r`necho Da go trinh tro giup tai bai.`r`npause`r`n"
    Set-Content -Path (Join-Path $out 'go-trinh-tro-giup.bat') -Value $go -Encoding ASCII
    Start-Process wscript.exe -ArgumentList ('"' + $run + '"')
    Start-Sleep 3
    try { Invoke-RestMethod 'http://127.0.0.1:17890/ping' -TimeoutSec 5 | Out-Null; Write-Host ''; Write-Host 'XONG. Quay lai trang Tach bai, trang se tu nhan.' -ForegroundColor Green }
    catch { Write-Host 'Da cai, nhung trinh tro giup chua tra loi. Thu khoi dong lai may.' -ForegroundColor Yellow }
    Write-Host ('Bai tai ve duoc luu o ' + $out + '. Muon go: bam dup go-trinh-tro-giup.bat trong thu muc do.')
  } catch {
    Write-Host ('Cai khong duoc: ' + $_.Exception.Message) -ForegroundColor Red
  }
}
