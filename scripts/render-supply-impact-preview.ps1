param(
    [Parameter(Mandatory)][string]$ResultZip,
    [string]$OutputPath = 'public/project-previews/supply-impact.png'
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.IO.Compression.FileSystem

function Read-ResultTable([string]$Name) {
    $entry = $archive.GetEntry($Name)
    if (-not $entry) { throw "결과 ZIP에서 $Name 파일을 찾을 수 없습니다." }
    $reader = [IO.StreamReader]::new($entry.Open(), [Text.Encoding]::UTF8, $true)
    try { $reader.ReadToEnd() | ConvertFrom-Csv }
    finally { $reader.Dispose() }
}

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

function Write-Impact($Product, [int]$Y, $Accent, $Tint) {
    Fill-Block '#ffffff' 64 $Y 1312 218
    Fill-Block $Accent 64 $Y 8 218
    Fill-Block $Tint 95 ($Y + 31) 182 53
    Write-Label ($Product.영향구분 + ' 영향') 112 ($Y + 38) 27 $Accent -Bold
    Write-Label $Product.완제품명 314 ($Y + 22) 46 '#172d2b' -Bold
    $path = ($Product.연결경로 -split ' → ' | ForEach-Object { "● $_" }) -join ' → '
    Write-Label $path 316 ($Y + 91) 35 '#253a38'
    $rows = ($Product.원본행 -split ' → ' | ForEach-Object { "${_}행" }) -join ' → '
    Write-Label ("$($Product.단계수)단계  ·  원본 CSV  $rows") 317 ($Y + 159) 25 $Accent -Bold
}

$archive = [IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $ResultZip).Path)
$canvas = $graphics = $null
try {
    $products = @(Read-ResultTable 'impact-products.csv')
    $steps = @(Read-ResultTable 'impact-paths.csv')
    $issues = @(Read-ResultTable 'input-issues.csv')
    $direct = @($products | Where-Object 영향구분 -eq '직접')
    $indirect = @($products | Where-Object 영향구분 -eq '간접')
    if ($products.Count -ne 2 -or $direct.Count -ne 1 -or $indirect.Count -ne 1 -or
        $steps.Count -ne 3 -or $issues.Count -ne 0 -or
        $direct[0].완제품ID -cne 'LIGHT-01' -or $indirect[0].완제품ID -cne 'SENSOR-01') {
        throw '샘플에서 직접 영향 1건과 간접 영향 1건을 확인한 결과 ZIP을 지정하세요.'
    }
    foreach ($product in $products) {
        $productSteps = @($steps | Where-Object 완제품ID -CEQ $product.완제품ID)
        if ($productSteps.Count -ne [int]$product.단계수 -or ($productSteps.원본행 -join ' → ') -cne $product.원본행) {
            throw "제품별 원본 행과 경로의 단계별 원본 행이 일치하지 않습니다. $($product.완제품ID)"
        }
    }

    $canvas = [Drawing.Bitmap]::new(1440, 900)
    $graphics = [Drawing.Graphics]::FromImage($canvas)
    $graphics.TextRenderingHint = [Drawing.Text.TextRenderingHint]::AntiAliasGridFit
    Fill-Block '#eff4f2' 0 0 1440 900
    Fill-Block '#163c36' 0 0 1440 169
    Write-Label 'NetworkX 방식으로 부품 공급 중단 영향 찾기' 61 30 52 '#ffffff' -Bold
    Write-Label ("$($issues.Count)건 검토 필요") 1131 113 24 '#bce0d5'
    $target = ($steps | Where-Object 단계 -eq '1' | Select-Object -First 1)
    Write-Label ("동봉 샘플  ·  분석 대상 $($target.구성품명) ($($target.구성품ID))") 65 113 25 '#dbeee8'

    Write-Label ("완제품  {0}개   ·   직접  {1}개   ·   간접  {2}개" -f $products.Count, $direct.Count, $indirect.Count) 64 194 30 '#203c36' -Bold
    Write-Impact $direct[0] 253 '#a75223' '#ffecde'
    Write-Impact $indirect[0] 493 '#2c6259' '#dbefe9'

    Fill-Block '#dbe9e5' 64 743 1312 99
    Write-Label '● 점 하나는 품목 하나  ·  A → B는 B를 만들 때 A가 들어간다는 뜻' 90 757 25 '#193530' -Bold
    Write-Label '제품별 최단 경로  ·  impact-products.csv    단계별 원본 행  ·  impact-paths.csv' 90 799 22 '#29443e'
    Write-Label '입력  ·  sample-parts.csv' 64 861 19 '#3a554f'

    $canvas.Save([IO.Path]::GetFullPath($OutputPath), [Drawing.Imaging.ImageFormat]::Png)
} finally {
    foreach ($resource in @($graphics, $canvas, $archive)) {
        if ($null -ne $resource) { $resource.Dispose() }
    }
}
