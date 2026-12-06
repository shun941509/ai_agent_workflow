param(
    [Parameter(Mandatory)][string]$ResultZip,
    [string]$OutputPath = 'public/project-previews/part-defect-eval.png'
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
    try { $graphics.DrawString([string]$Text, $font, $brush, $X, $Y) }
    finally { $brush.Dispose(); $font.Dispose() }
}

function Format-Accuracy([double]$Value) {
    return ($Value * 100).ToString('0.#', [Globalization.CultureInfo]::InvariantCulture) + '%'
}

$archive = [IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $ResultZip).Path)
$canvas = $graphics = $null
try {
    $summaryEntry = $archive.GetEntry('summary.json')
    if (-not $summaryEntry -or -not $archive.GetEntry('evaluation.md') -or -not $archive.GetEntry('predictions.csv')) {
        throw 'summary.json, evaluation.md, predictions.csv가 있는 결과 ZIP을 지정하세요.'
    }
    $reader = [IO.StreamReader]::new($summaryEntry.Open(), [Text.Encoding]::UTF8, $true)
    try { $summary = $reader.ReadToEnd() | ConvertFrom-Json }
    finally { $reader.Dispose() }

    if ($summary.training.rows -ne 80 -or $summary.training.lots -ne 4 -or
        $summary.evaluation.rows -ne 20 -or $summary.evaluation.lots -ne 2 -or $summary.evaluation.defective -ne 2 -or
        $summary.baseline.accuracy -ne 0.9 -or $summary.baseline.correct -ne 18 -or
        $summary.baseline.defects_found -ne 0 -or $summary.baseline.missed_defects -ne 2 -or $summary.baseline.false_positives -ne 0 -or
        $summary.tree.accuracy -ne 0.9 -or $summary.tree.correct -ne 18 -or
        $summary.tree.defects_found -ne 2 -or $summary.tree.missed_defects -ne 0 -or $summary.tree.false_positives -ne 2) {
        throw '동봉 샘플의 학습·평가 수량과 두 모델의 평가가 일치하는 결과 ZIP을 지정하세요.'
    }

    $canvas = [Drawing.Bitmap]::new(1440, 900)
    $graphics = [Drawing.Graphics]::FromImage($canvas)
    $graphics.TextRenderingHint = [Drawing.Text.TextRenderingHint]::AntiAliasGridFit
    Fill-Block '#f0f3f7' 0 0 1440 900
    Fill-Block '#1e3448' 0 0 1440 168
    Write-Label 'scikit-learn 방식으로 부품 불량 예측 모델 검증하기' 61 34 43 '#ffffff' -Bold
    Write-Label ("동봉 샘플  ·  학습 $($summary.training.rows)건 ($($summary.training.lots)개 로트)  ·  평가 $($summary.evaluation.rows)건 ($($summary.evaluation.lots)개 로트)") 65 108 25 '#d9e6ef'

    Fill-Block '#deebf2' 60 198 1320 121
    Write-Label ("두 모델 모두 정확도 $(Format-Accuracy $summary.baseline.accuracy)") 88 211 44 '#173e57' -Bold
    Write-Label ("학습에 쓰지 않은 제조 로트에서 $($summary.evaluation.rows)건을 평가했습니다. 실제 불량은 $($summary.evaluation.defective)건입니다.") 91 272 24 '#274a62'

    $positions = @(86, 430, 700, 934, 1151)
    $headers = @('모델', '정확도', '불량 발견', '놓친 불량', '정상 오탐')
    Fill-Block '#e5edf4' 60 345 1320 61
    for ($column = 0; $column -lt $headers.Count; $column++) {
        Write-Label $headers[$column] $positions[$column] 359 26 '#21394c' -Bold
    }
    $models = @($summary.baseline, $summary.tree)
    $labels = @('기준선', '결정 트리')
    for ($row = 0; $row -lt $models.Count; $row++) {
        $model = $models[$row]
        $y = 406 + 90 * $row
        Fill-Block '#ffffff' 60 $y 1320 89
        $cells = @(
            $labels[$row]
            "$(Format-Accuracy $model.accuracy) ($($model.correct)/$($summary.evaluation.rows))"
            "$($model.defects_found)/$($summary.evaluation.defective)건"
            "$($model.missed_defects)건"
            "$($model.false_positives)건"
        )
        for ($column = 0; $column -lt $cells.Count; $column++) {
            Write-Label $cells[$column] $positions[$column] ($y + 22) 30 '#21394c' -Bold:($column -eq 0)
        }
    }

    Fill-Block '#ffffff' 60 622 1320 178
    Fill-Block '#416b89' 60 622 7 178
    Write-Label '결과 ZIP에서 확인' 87 640 31 '#21394c' -Bold
    Write-Label 'evaluation.md  ·  두 모델의 정확도와 불량 판정 비교' 90 694 25 '#385367'
    Write-Label 'predictions.csv  ·  원본 행, 부품 ID, 실제 판정과 두 예측' 90 742 25 '#385367'
    Write-Label '정상 오탐은 정상 부품을 불량으로 분류한 건수입니다.' 62 841 21 '#435d72'

    $canvas.Save([IO.Path]::GetFullPath($OutputPath), [Drawing.Imaging.ImageFormat]::Png)
} finally {
    foreach ($resource in @($graphics, $canvas, $archive)) {
        if ($null -ne $resource) { $resource.Dispose() }
    }
}
