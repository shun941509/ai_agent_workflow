param(
    [Parameter(Mandatory)][string]$ResultZip,
    [string]$OutputPath = 'public/project-previews/delivery-time-shap.png'
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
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
    try { $graphics.DrawString([string]$Text, $font, $brush, $X, $Y) }
    finally { $brush.Dispose(); $font.Dispose() }
}

function Format-Number([double]$Value) {
    return $Value.ToString('0.##', [Globalization.CultureInfo]::InvariantCulture)
}

$archive = [IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $ResultZip).Path)
$canvas = $graphics = $null
try {
    $summaryEntry = $archive.GetEntry('summary.json')
    if (-not $summaryEntry -or -not $archive.GetEntry('predictions.csv') -or -not $archive.GetEntry('contributions.csv') -or -not $archive.GetEntry('validation.md')) {
        throw 'summary.json, predictions.csv, contributions.csv, validation.md가 있는 결과 ZIP을 지정하세요.'
    }
    $reader = [IO.StreamReader]::new($summaryEntry.Open(), [Text.Encoding]::UTF8, $true)
    try { $summary = $reader.ReadToEnd() | ConvertFrom-Json }
    finally { $reader.Dispose() }

    $sample = $summary.sample
    $distance = $sample.contributions.distance_km
    $queue = $sample.contributions.queued_orders
    $tolerance = 0.000001
    if ($summary.training.rows -ne 40 -or $summary.evaluation.rows -ne 4 -or $sample.order_id -ne 'A-017' -or
        $sample.distance_km -ne 2 -or $sample.queued_orders -ne 5 -or $sample.actual_minutes -ne 43 -or
        [Math]::Abs($sample.base_minutes - 35) -gt $tolerance -or [Math]::Abs($distance + 5) -gt $tolerance -or
        [Math]::Abs($queue - 10) -gt $tolerance -or [Math]::Abs($sample.predicted_minutes - 40) -gt $tolerance -or
        [Math]::Abs($sample.absolute_error_minutes - 3) -gt $tolerance -or
        [Math]::Abs($summary.mean_absolute_error_minutes - 2.5) -gt $tolerance -or
        [Math]::Abs($summary.max_additivity_error_minutes) -gt $tolerance) {
        throw '동봉 학습·평가 샘플의 주문 A-017과 검증 결과가 일치하는 ZIP을 지정하세요.'
    }

    $baseLabel = Format-Number $sample.base_minutes
    $distanceLabel = Format-Number ([Math]::Abs($distance))
    $queueLabel = Format-Number $queue
    $predictionLabel = Format-Number $sample.predicted_minutes

    $canvas = [Drawing.Bitmap]::new(1440, 900)
    $graphics = [Drawing.Graphics]::FromImage($canvas)
    $graphics.TextRenderingHint = [Drawing.Text.TextRenderingHint]::AntiAliasGridFit
    Fill-Block '#edf3f4' 0 0 1440 900
    Fill-Block '#1b3540' 0 0 1440 167
    Write-Label 'SHAP 방식으로 예상 배송 시간을 올리고 내린 항목 확인하기' 61 34 42 '#ffffff' -Bold
    Write-Label ("동봉 샘플  ·  학습 $($summary.training.rows)건  ·  별도 평가 $($summary.evaluation.rows)건") 65 109 25 '#d4e5e9'

    Fill-Block '#ffffff' 60 196 1320 332
    Write-Label ("설명 Agent  ·  주문 $($sample.order_id)") 85 216 34 '#1b3540' -Bold
    Fill-Block '#e8f2f1' 60 276 1320 62
    Fill-Block '#d7edeb' 1050 276 330 169
    $positions = @(86, 416, 746, 1076)
    $labels = @('기준 시간', '배송 거리', '접수 시 대기 주문', '예상 배송 시간')
    $values = @("${baseLabel}분", "−${distanceLabel}분", "+${queueLabel}분", "${predictionLabel}분")
    $context = @('학습 데이터 기준', "$($sample.distance_km)km 거리", "접수 시 $($sample.queued_orders)건", '주문별 모델 예측')
    $colors = @('#29434e', '#216257', '#873a1d', '#124b49')
    for ($i = 0; $i -lt $labels.Count; $i++) {
        Write-Label $labels[$i] $positions[$i] 292 25 '#1b3540' -Bold
        Write-Label $values[$i] $positions[$i] 346 44 $colors[$i] -Bold
        Write-Label $context[$i] $positions[$i] 404 22 '#3f5661'
    }
    Write-Label ("$baseLabel − $distanceLabel + $queueLabel = ${predictionLabel}분") 86 466 31 '#1b3540' -Bold

    Fill-Block '#ffffff' 60 553 1320 218
    Fill-Block '#377871' 60 553 7 218
    Write-Label '검증 Agent' 85 571 33 '#1b3540' -Bold
    Write-Label '기준과 기여도 합계가 예측과 일치' 723 580 24 '#216257'
    $assessmentLabels = @('실제 배송 시간', 'A-017의 절대오차', "평가 $($summary.evaluation.rows)건의 평균 절대오차")
    $assessmentValues = @(
        "$(Format-Number $sample.actual_minutes)분",
        "$(Format-Number $sample.absolute_error_minutes)분",
        "$(Format-Number $summary.mean_absolute_error_minutes)분"
    )
    $assessmentPositions = @(88, 505, 910)
    for ($i = 0; $i -lt $assessmentLabels.Count; $i++) {
        Write-Label $assessmentLabels[$i] $assessmentPositions[$i] 634 23 '#405965'
        Write-Label $assessmentValues[$i] $assessmentPositions[$i] 670 39 '#1b3540' -Bold
    }

    Fill-Block '#e1ebed' 60 797 1320 62
    Write-Label '결과 ZIP  ·  predictions.csv  ·  contributions.csv  ·  validation.md' 85 813 25 '#29434e'
    $canvas.Save([IO.Path]::GetFullPath($OutputPath), [Drawing.Imaging.ImageFormat]::Png)
} finally {
    foreach ($resource in @($graphics, $canvas, $archive)) {
        if ($null -ne $resource) { $resource.Dispose() }
    }
}
