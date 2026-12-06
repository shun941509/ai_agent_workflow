param(
    [Parameter(Mandatory)][string]$ResultZip,
    [string]$SampleFolder = 'examples/image-lossless-optimize/samples',
    [string]$OutputPath = 'public/project-previews/image-lossless-optimize.png'
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.IO.Compression.FileSystem

function Fill-Block($Color, [int]$X, [int]$Y, [int]$Width, [int]$Height) {
    $brush = [Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml($Color))
    try { $graphics.FillRectangle($brush, $X, $Y, $Width, $Height) }
    finally { $brush.Dispose() }
}

function Write-Label($Text, [int]$X, [int]$Y, [int]$Size, $Color, [switch]$Bold) {
    $style = if ($Bold) { [Drawing.FontStyle]::Bold } else { [Drawing.FontStyle]::Regular }
    $font = [Drawing.Font]::new('Malgun Gothic', $Size, $style, [Drawing.GraphicsUnit]::Pixel)
    $brush = [Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml($Color))
    try { $graphics.DrawString($Text, $font, $brush, $X, $Y) }
    finally { $brush.Dispose(); $font.Dispose() }
}

function Write-ImagePanel($Label, $Filename, $Bytes, $Image, [int]$X) {
    Fill-Block '#b8c8bf' $X 122 668 502
    Fill-Block '#ffffff' ($X + 1) 123 666 500
    Fill-Block '#174b39' ($X + 1) 123 666 45
    Write-Label $Label ($X + 17) 129 27 '#ffffff' -Bold

    $scale = [Math]::Min(644 / $Image.Width, 363 / $Image.Height)
    $imageWidth = [int][Math]::Floor($Image.Width * $scale)
    $imageHeight = [int][Math]::Floor($Image.Height * $scale)
    $graphics.DrawImage($Image, ($X + 12 + [int]((644 - $imageWidth) / 2)), 179, $imageWidth, $imageHeight)

    Write-Label $Filename ($X + 15) 550 24 '#15251f' -Bold
    $dimensions = '{0} × {1}  ·  {2:N0} B' -f $Image.Width, $Image.Height, $Bytes
    Write-Label $dimensions ($X + 15) 585 21 '#31493d'
}

$archive = [IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $ResultZip).Path)
$original = $optimized = $imageStream = $canvas = $graphics = $null
try {
    $sampleEntry = $archive.GetEntry('sample.png')
    $reportEntry = $archive.GetEntry('report.csv')
    if (-not ($sampleEntry -and $reportEntry)) { throw '검수한 sample.png와 report.csv가 있는 결과 ZIP을 지정하세요.' }

    $reader = [IO.StreamReader]::new($reportEntry.Open(), [Text.Encoding]::UTF8, $true)
    try { $rows = @($reader.ReadToEnd() | ConvertFrom-Csv) }
    finally { $reader.Dispose() }

    $sample = $rows | Where-Object filename -eq 'sample.png' | Select-Object -First 1
    $photo = $rows | Where-Object filename -eq 'photo.jpg' | Select-Object -First 1
    $source = Get-Item -LiteralPath (Join-Path $SampleFolder 'sample.png')
    if ($sample.decision -ne '최적화' -or [long]$sample.before_bytes -ne $source.Length -or
        [long]$sample.after_bytes -ne $sampleEntry.Length -or $sampleEntry.Length -ge $source.Length -or -not $photo) {
        throw '실제 샘플과 보고서의 파일 크기·판정이 일치해야 합니다.'
    }

    $original = [Drawing.Image]::FromFile($source.FullName)
    $imageStream = [IO.MemoryStream]::new()
    $entryStream = $sampleEntry.Open()
    try { $entryStream.CopyTo($imageStream) }
    finally { $entryStream.Dispose() }
    $imageStream.Position = 0
    $optimized = [Drawing.Image]::FromStream($imageStream)
    if ($optimized.Width -ne $original.Width -or $optimized.Height -ne $original.Height -or
        $sample.width -ne $original.Width -or $sample.height -ne $original.Height) {
        throw '샘플의 실제 해상도와 검증 기록이 일치해야 합니다.'
    }

    $savings = 100.0 * ($source.Length - $sampleEntry.Length) / $source.Length
    $canvas = [Drawing.Bitmap]::new(1440, 900)
    $graphics = [Drawing.Graphics]::FromImage($canvas)
    $graphics.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $graphics.TextRenderingHint = [Drawing.Text.TextRenderingHint]::AntiAliasGridFit

    Fill-Block '#edf7f1' 0 0 1440 900
    Fill-Block '#103b2b' 36 24 1368 76
    Write-Label '이미지 무손실 최적화' 60 32 43 '#ffffff' -Bold
    Write-Label '완성 결과 예시' 1206 48 24 '#d9eee4'

    Write-ImagePanel '원본 이미지' 'sample.png' $source.Length $original 36
    Write-ImagePanel '최적화 사본' 'sample.png · 결과 ZIP' $sampleEntry.Length $optimized 736

    Fill-Block '#dcefe4' 36 646 1368 82
    Write-Label '형식 유지' 125 670 26 '#133e2b' -Bold
    Write-Label '해상도 유지' 420 670 26 '#133e2b' -Bold
    Write-Label '픽셀값 일치' 730 670 26 '#133e2b' -Bold
    Write-Label ('{0:N1}% 절감' -f $savings) 1100 659 39 '#0c5838' -Bold

    Fill-Block '#20342c' 36 750 1368 112
    Write-Label 'Agent 실행 결과' 58 758 24 '#ffffff' -Bold
    Write-Label '저장  output/optimized-images.zip' 58 796 20 '#f1f6f3'
    Write-Label ('{0}  photo.jpg' -f $photo.decision) 58 825 19 '#f1f6f3'
    Write-Label '동봉 샘플 실제 처리 결과' 36 872 16 '#31493d'

    $canvas.Save([IO.Path]::GetFullPath($OutputPath), [Drawing.Imaging.ImageFormat]::Png)
} finally {
    foreach ($resource in @($graphics, $canvas, $optimized, $original, $imageStream, $archive)) {
        if ($null -ne $resource) { $resource.Dispose() }
    }
}
