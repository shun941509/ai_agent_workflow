param(
    [Parameter(Mandatory)][string]$SnapshotZip,
    [Parameter(Mandatory)][string]$ReplayZip,
    [string]$OutputPath = 'public/project-previews/report-snapshot.png'
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.IO.Compression.FileSystem

function Read-Entry($Zip, [string]$Name) {
    $entry = $Zip.GetEntry($Name)
    if (-not $entry) { throw "결과 ZIP에서 $Name 파일을 찾을 수 없습니다." }
    $reader = [IO.StreamReader]::new($entry.Open(), [Text.Encoding]::UTF8, $true)
    try { return $reader.ReadToEnd() }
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
    try { $graphics.DrawString([string]$Text, $font, $brush, $X, $Y) }
    finally { $brush.Dispose(); $font.Dispose() }
}

$snapshot = [IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $SnapshotZip).Path)
$replay = $canvas = $graphics = $null
try {
    $replay = [IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $ReplayZip).Path)
    $report = Read-Entry $snapshot 'report.csv'
    $recomputed = Read-Entry $replay 'recomputed.csv'
    $checks = @(Read-Entry $replay 'comparison.csv' | ConvertFrom-Csv)
    $hashes = @($checks | Where-Object { $_.항목 -in @('input.csv', 'rules.json', 'report.csv') -and $_.판정 -eq '일치' })
    $checkedReport = @($checks | Where-Object { $_.항목 -eq '재계산 결과' -and $_.판정 -eq '일치' })
    $rules = Read-Entry $snapshot 'rules.json' | ConvertFrom-Json
    $sites = @($report | ConvertFrom-Csv)
    $total = ($sites | Measure-Object -Property 수량합계 -Sum).Sum
    if ($report -cne $recomputed -or $hashes.Count -ne 3 -or @($hashes.항목 | Sort-Object -Unique).Count -ne 3 -or $checkedReport.Count -ne 1 -or
        $sites.Count -ne 2 -or $total -ne 240 -or $rules.start_date -ne '2026-11-30' -or $rules.end_date -ne '2026-12-06') {
        throw '동봉 샘플 판본과 해시 및 재계산이 일치한 결과 ZIP을 지정하세요.'
    }

    $canvas = [Drawing.Bitmap]::new(1440, 900)
    $graphics = [Drawing.Graphics]::FromImage($canvas)
    $graphics.TextRenderingHint = [Drawing.Text.TextRenderingHint]::AntiAliasGridFit
    Fill-Block '#f0f3f1' 0 0 1440 900
    Fill-Block '#223b33' 0 0 1440 167
    Write-Label 'DVC 방식으로 주간 보고서에 쓴 데이터 판본 보관하고 집계 재현하기' 61 33 40 '#ffffff' -Bold
    Write-Label ("동봉 샘플  ·  $($rules.start_date) ~ $($rules.end_date)  ·  지점별 건수·수량 합계") 65 111 25 '#dbeee3'

    Fill-Block '#dcece3' 60 196 1320 120
    Write-Label '재현 성공' 87 215 46 '#194b35' -Bold
    Write-Label ("파일 SHA-256 $($hashes.Count)개 일치  ·  재계산 결과 일치") 90 273 25 '#264b3b'

    $positions = @(87, 449, 744, 1030)
    $headers = @('지점', '건수', '당시 수량', '재계산 수량')
    Fill-Block '#e4ebe7' 60 344 1320 58
    for ($column = 0; $column -lt $headers.Count; $column++) {
        Write-Label $headers[$column] $positions[$column] 357 26 '#223b33' -Bold
    }
    for ($index = 0; $index -lt $sites.Count; $index++) {
        $site = $sites[$index]
        $y = 402 + 77 * $index
        Fill-Block '#ffffff' 60 $y 1320 76
        $cells = @($site.지점, "$($site.건수)건", "$($site.수량합계)개", "$($site.수량합계)개")
        for ($column = 0; $column -lt $cells.Count; $column++) {
            Write-Label $cells[$column] $positions[$column] ($y + 20) 29 '#223b33' -Bold:($column -eq 0)
        }
    }

    Fill-Block '#ffffff' 60 556 1320 83
    Write-Label '수량 합계' 87 573 32 '#223b33' -Bold
    Write-Label ("${total}개") 744 573 32 '#194b35' -Bold
    Write-Label ("${total}개") 1030 573 32 '#194b35' -Bold

    Fill-Block '#ffffff' 60 668 1320 159
    Fill-Block '#56816a' 60 668 7 159
    Write-Label '보관 판본' 88 684 26 '#223b33' -Bold
    Write-Label '원본 CSV · 집계 규칙 · 당시 집계표 · 파일별 해시' 88 725 28 '#223b33'
    Write-Label '비교표  comparison.csv   ·   다시 계산한 집계표  recomputed.csv' 88 777 23 '#3b554b'
    Write-Label '저장된 판본에서 다시 계산한 결과' 61 861 19 '#3d5c4f'

    $canvas.Save([IO.Path]::GetFullPath($OutputPath), [Drawing.Imaging.ImageFormat]::Png)
} finally {
    foreach ($resource in @($graphics, $canvas, $replay, $snapshot)) {
        if ($null -ne $resource) { $resource.Dispose() }
    }
}
