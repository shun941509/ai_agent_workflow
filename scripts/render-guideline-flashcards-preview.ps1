param(
    [Parameter(Mandatory)][string]$ResultZip,
    [string]$OutputPath = 'public/project-previews/guideline-flashcards.png'
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.IO.Compression.FileSystem

function Read-ResultTable([string]$Name, [string[]]$Header) {
    $entry = $archive.GetEntry($Name)
    if (-not $entry) { throw "결과 ZIP에서 $Name 파일을 찾을 수 없습니다." }
    $reader = [IO.StreamReader]::new($entry.Open(), [Text.Encoding]::UTF8, $true)
    try {
        $content = $reader.ReadToEnd()
        if ($Header) { $content | ConvertFrom-Csv -Delimiter "`t" -Header $Header }
        else { $content | ConvertFrom-Csv -Delimiter "`t" }
    } finally { $reader.Dispose() }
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

function Source-Location($Row) {
    $lines = if ($Row.'시작 줄' -eq $Row.'끝 줄') { $Row.'시작 줄' }
    else { "$($Row.'시작 줄')–$($Row.'끝 줄')" }
    "$($Row.'원본 파일')  ·  $($Row.'절')  ·  ${lines}행"
}

$archive = [IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $ResultZip).Path)
$canvas = $graphics = $null
try {
    $cards = @(Read-ResultTable 'cards.tsv' @('질문', '답변'))
    $evidence = @(Read-ResultTable 'evidence.tsv')
    $confirmed = @($evidence | Where-Object 판정 -eq '카드 생성')
    $review = @($evidence | Where-Object 판정 -eq '확인 필요')
    if ($cards.Count -ne 1 -or $confirmed.Count -ne 1 -or $review.Count -ne 1 -or
        $cards[0].질문 -cne $confirmed[0].질문 -or $cards[0].답변 -cne $confirmed[0].원문 -or
        $confirmed[0].'원본 파일' -cne 'sample-guidelines.md' -or $review[0].'원본 파일' -cne 'sample-guidelines.md') {
        throw '동봉 샘플에서 카드 1건과 확인 필요 1건이 생성된 결과 ZIP을 지정하세요.'
    }

    $canvas = [Drawing.Bitmap]::new(1440, 900)
    $graphics = [Drawing.Graphics]::FromImage($canvas)
    $graphics.TextRenderingHint = [Drawing.Text.TextRenderingHint]::AntiAliasGridFit
    Fill-Block '#f1f3f7' 0 0 1440 900
    Fill-Block '#182449' 0 0 1440 190
    Write-Label '샘플 실행 결과' 64 36 24 '#b8c8ff'
    Write-Label '업무 지침을 Anki 복습 카드로 만들기' 61 73 54 '#ffffff' -Bold
    Write-Label ("복습 카드 {0}건  ·  확인 필요 {1}건" -f $cards.Count, $review.Count) 64 145 26 '#dce5ff'

    Fill-Block '#ffffff' 60 223 1320 273
    Fill-Block '#4967c1' 60 223 8 273
    Write-Label 'Anki로 가져올 복습 카드  /  cards.tsv' 89 244 28 '#3957a6' -Bold
    Write-Label '질문' 90 318 27 '#3957a6' -Bold
    Write-Label $cards[0].질문 235 300 40 '#162447' -Bold
    Fill-Block '#e3e8f3' 90 371 1260 2
    Write-Label '답변' 90 408 27 '#3957a6' -Bold
    Write-Label $cards[0].답변 235 401 32 '#182449'

    Fill-Block '#ffffff' 60 518 1320 324
    Write-Label '원문 근거표  /  evidence.tsv' 89 538 28 '#3957a6' -Bold
    Fill-Block '#e8f0fd' 90 600 185 54
    Write-Label $confirmed[0].판정 111 608 28 '#244aa1' -Bold
    Write-Label (Source-Location $confirmed[0]) 309 605 29 '#182449' -Bold
    Write-Label $confirmed[0].원문 309 648 25 '#35405c'
    Fill-Block '#e3e8f3' 90 698 1260 2
    Fill-Block '#fff0ce' 90 721 185 54
    Write-Label $review[0].판정 111 728 28 '#794506' -Bold
    Write-Label (Source-Location $review[0]) 309 721 29 '#182449' -Bold
    Write-Label $review[0].원문 309 764 25 '#35405c'
    Write-Label $review[0].사유 309 800 21 '#794506'

    Write-Label 'Anki에서 cards.tsv를 가져와 질문을 앞면, 답변을 뒷면에 연결합니다.' 60 849 23 '#35405c'

    $canvas.Save([IO.Path]::GetFullPath($OutputPath), [Drawing.Imaging.ImageFormat]::Png)
} finally {
    foreach ($resource in @($graphics, $canvas, $archive)) {
        if ($null -ne $resource) { $resource.Dispose() }
    }
}
