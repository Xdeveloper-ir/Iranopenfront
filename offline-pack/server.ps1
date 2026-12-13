# Minesword Team - سرور محلی ساده برای اجرای آفلاین بازی (بدون نیاز به نصب چیزی)
param([int]$Port = 8123)
$root = Join-Path $PSScriptRoot "site"
$mime = @{ ".html"="text/html; charset=utf-8"; ".js"="text/javascript"; ".mjs"="text/javascript"; ".css"="text/css"; ".json"="application/json"; ".svg"="image/svg+xml"; ".png"="image/png"; ".jpg"="image/jpeg"; ".jpeg"="image/jpeg"; ".webp"="image/webp"; ".gif"="image/gif"; ".mp3"="audio/mpeg"; ".ogg"="audio/ogg"; ".wav"="audio/wav"; ".ttf"="font/ttf"; ".woff"="font/woff"; ".woff2"="font/woff2"; ".wasm"="application/wasm"; ".txt"="text/plain; charset=utf-8"; ".webmanifest"="application/manifest+json"; ".bin"="application/octet-stream"; ".xml"="application/xml" }
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://127.0.0.1:$Port/")
try { $listener.Start() } catch { Write-Host "پورت $Port مشغول است. play.bat را دوباره اجرا کنید یا پورت دیگری بدهید."; exit 1 }
Write-Host "بازی روی http://127.0.0.1:$Port/ اجرا شد. برای خروج این پنجره را ببندید."
Start-Process "http://127.0.0.1:$Port/"
while ($listener.IsListening) {
  $ctx = $listener.GetContext()
  try {
    $rel = [System.Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath).TrimStart('/')
    if ($rel -eq "") { $rel = "index.html" }
    $path = [System.IO.Path]::GetFullPath((Join-Path $root $rel))
    if (-not $path.StartsWith([System.IO.Path]::GetFullPath($root)) -or -not (Test-Path $path -PathType Leaf)) { $path = Join-Path $root "index.html" }
    $ext = [System.IO.Path]::GetExtension($path).ToLower()
    $ctx.Response.ContentType = $(if ($mime.ContainsKey($ext)) { $mime[$ext] } else { "application/octet-stream" })
    $ctx.Response.AddHeader("Accept-Ranges", "bytes")
    $fs = [System.IO.File]::Open($path, 'Open', 'Read', 'ReadWrite')
    $len = $fs.Length; $start = 0; $end = $len - 1
    $rh = $ctx.Request.Headers["Range"]
    if ($rh -and $rh -match 'bytes=(\d*)-(\d*)') {
      if ($Matches[1] -ne "") { $start = [int64]$Matches[1] }
      if ($Matches[2] -ne "") { $end = [int64]$Matches[2] }
      if ($Matches[1] -eq "" -and $Matches[2] -ne "") { $start = $len - [int64]$Matches[2]; $end = $len - 1 }
      if ($end -ge $len) { $end = $len - 1 }
      $ctx.Response.StatusCode = 206
      $ctx.Response.AddHeader("Content-Range", "bytes $start-$end/$len")
    }
    $count = $end - $start + 1
    $ctx.Response.ContentLength64 = $count
    $fs.Seek($start, 'Begin') | Out-Null
    $buf = New-Object byte[] 65536
    while ($count -gt 0) {
      $n = $fs.Read($buf, 0, [Math]::Min($buf.Length, $count))
      if ($n -le 0) { break }
      $ctx.Response.OutputStream.Write($buf, 0, $n); $count -= $n
    }
    $fs.Close()
  } catch { } finally { try { $ctx.Response.OutputStream.Close() } catch { } }
}
