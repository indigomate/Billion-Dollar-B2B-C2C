# Render HIDI three-bar mark at SERP-legible sizes (fills the circular crop Google uses).
Add-Type -AssemblyName System.Drawing

$public = Join-Path $PSScriptRoot "..\public"
$green = [System.Drawing.Color]::FromArgb(255, 0, 122, 63)
$black = [System.Drawing.Color]::FromArgb(255, 0, 0, 0)
$white = [System.Drawing.Color]::FromArgb(255, 255, 255, 255)

function Add-Pill(
  [System.Drawing.Drawing2D.GraphicsPath]$path,
  [float]$x,
  [float]$y,
  [float]$w,
  [float]$h
) {
  $radius = $h
  if ($w -lt $h) { $radius = $w }
  $path.AddArc($x, $y, $radius, $radius, 90, 180)
  $path.AddArc(($x + $w - $radius), $y, $radius, $radius, 270, 180)
  $path.CloseFigure()
}

function New-MarkBitmap([int]$size) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.Clear($white)

  # Keep the bars inside Google's circular mask (~80% diameter).
  $inset = [float]($size * 0.16)
  $barH = [Math]::Max(2.0, [float]($size * 0.14))
  $gap = [Math]::Max(1.0, [float]($size * 0.08))
  $totalH = (3 * $barH) + (2 * $gap)
  $y0 = ([float]$size - $totalH) / 2
  $maxW = [float]$size - (2 * $inset)
  $wTop = $maxW
  $wMid = [float]($maxW * 0.76)
  $wBot = [float]($maxW * 0.54)

  $greenBrush = New-Object System.Drawing.SolidBrush $green
  $blackBrush = New-Object System.Drawing.SolidBrush $black

  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  Add-Pill $path $inset $y0 $wTop $barH
  $g.FillPath($greenBrush, $path)
  $path.Dispose()

  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  Add-Pill $path $inset ($y0 + $barH + $gap) $wMid $barH
  $g.FillPath($blackBrush, $path)
  $path.Dispose()

  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  Add-Pill $path $inset ($y0 + (2 * ($barH + $gap))) $wBot $barH
  $g.FillPath($greenBrush, $path)
  $path.Dispose()

  $greenBrush.Dispose()
  $blackBrush.Dispose()
  $g.Dispose()
  return $bmp
}

function Save-Png([System.Drawing.Bitmap]$src, [int]$size, [string]$name) {
  $dest = New-Object System.Drawing.Bitmap $size, $size, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($dest)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.Clear($white)
  $g.DrawImage($src, 0, 0, $size, $size)
  $g.Dispose()
  $path = Join-Path $public $name
  $dest.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $dest.Dispose()
  Write-Output "wrote $name ${size}x${size}"
}

function Save-Ico([string[]]$pngNames, [string]$icoName) {
  $images = @()
  foreach ($name in $pngNames) {
    $bytes = [System.IO.File]::ReadAllBytes((Join-Path $public $name))
    $img = [System.Drawing.Image]::FromFile((Join-Path $public $name))
    $images += @{ Bytes = $bytes; Width = $img.Width; Height = $img.Height }
    $img.Dispose()
  }

  $count = $images.Count
  $headerSize = 6 + (16 * $count)
  $offset = $headerSize
  $ms = New-Object System.IO.MemoryStream
  $bw = New-Object System.IO.BinaryWriter $ms
  $bw.Write([uint16]0)
  $bw.Write([uint16]1)
  $bw.Write([uint16]$count)
  foreach ($image in $images) {
    $w = if ($image.Width -ge 256) { 0 } else { $image.Width }
    $h = if ($image.Height -ge 256) { 0 } else { $image.Height }
    $bw.Write([byte]$w)
    $bw.Write([byte]$h)
    $bw.Write([byte]0)
    $bw.Write([byte]0)
    $bw.Write([uint16]1)
    $bw.Write([uint16]32)
    $bw.Write([uint32]$image.Bytes.Length)
    $bw.Write([uint32]$offset)
    $offset += $image.Bytes.Length
  }
  foreach ($image in $images) {
    $bw.Write($image.Bytes)
  }
  $bw.Flush()
  [System.IO.File]::WriteAllBytes((Join-Path $public $icoName), $ms.ToArray())
  $bw.Dispose()
  $ms.Dispose()
  Write-Output "wrote $icoName"
}

$master = New-MarkBitmap 512
Save-Png $master 16 "favicon-16x16.png"
Save-Png $master 32 "favicon-32x32.png"
Save-Png $master 48 "favicon-48x48.png"
Save-Png $master 96 "favicon-96x96.png"
Save-Png $master 180 "apple-touch-icon.png"
Save-Png $master 192 "android-chrome-192x192.png"
Save-Png $master 512 "android-chrome-512x512.png"
$master.Dispose()
Save-Ico @("favicon-16x16.png", "favicon-32x32.png", "favicon-48x48.png") "favicon.ico"
Write-Output "done"
