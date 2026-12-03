# Generates placeholder PWA icons in public/icons/: a bold "NOD" on the game background colour.
# Windows only (uses the built-in System.Drawing). Run from the project root:
#   powershell -ExecutionPolicy Bypass -File scripts/generate-icons.ps1
# Replace the PNGs with real art whenever you like; keep the same file names and sizes.

Add-Type -AssemblyName System.Drawing

$background = [System.Drawing.ColorTranslator]::FromHtml('#1b1b2f')
$textColor = [System.Drawing.ColorTranslator]::FromHtml('#ffd166')
$outDir = Join-Path $PSScriptRoot '..\public\icons'
New-Item -ItemType Directory -Force $outDir | Out-Null

# textWidthRatio: how much of the icon's width "NOD" fills.
# Maskable icons keep it inside the central 80% safe zone so Android's mask can't crop it.
function New-Icon([int]$size, [double]$textWidthRatio, [string]$fileName) {
    $bitmap = New-Object System.Drawing.Bitmap $size, $size
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $graphics.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
    $graphics.Clear($background)

    $format = New-Object System.Drawing.StringFormat
    $format.Alignment = [System.Drawing.StringAlignment]::Center
    $format.LineAlignment = [System.Drawing.StringAlignment]::Center

    # Find the font size that makes "NOD" the target width.
    $probe = New-Object System.Drawing.Font 'Arial Black', 100, ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
    $probeWidth = $graphics.MeasureString('NOD', $probe).Width
    $fontSize = 100 * ($size * $textWidthRatio) / $probeWidth
    $font = New-Object System.Drawing.Font 'Arial Black', $fontSize, ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)

    $brush = New-Object System.Drawing.SolidBrush $textColor
    $rect = New-Object System.Drawing.RectangleF 0, 0, $size, $size
    $graphics.DrawString('NOD', $font, $brush, $rect, $format)

    $path = Join-Path $outDir $fileName
    $bitmap.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
    $graphics.Dispose(); $bitmap.Dispose(); $font.Dispose(); $probe.Dispose(); $brush.Dispose()
    Write-Output "wrote $fileName ($size x $size)"
}

New-Icon 192 0.82 'icon-192.png'
New-Icon 512 0.82 'icon-512.png'
New-Icon 512 0.62 'icon-512-maskable.png'
New-Icon 180 0.82 'apple-touch-icon-180.png'
