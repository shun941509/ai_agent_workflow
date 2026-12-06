param(
    [Parameter(Mandatory)][string]$ResultZip,
    [string]$OutputPath = 'public/project-previews/receipt-reconcile.png'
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
    try { $graphics.DrawString([string]$Text, $font, $brush, $X, $Y) }
    finally { $brush.Dispose(); $font.Dispose() }
}

function Format-Lines([string]$Value) {
    if (-not $Value) { return '기록 없음' }
    return ($Value -split ',\s*' | ForEach-Object { "${_}행" }) -join '·'
}

$archive = [IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $ResultZip).Path)
$canvas = $graphics = $null
try {
    $orders = @(Read-ResultTable 'reconciliation.csv')
    $receipts = @(Read-ResultTable 'receipt-evidence.csv')
    $review = @(Read-ResultTable 'review.csv')
    $partial = @($orders | Where-Object { $_.발주번호 -eq 'PO-1001' -and $_.발주항목번호 -eq '01' })
    $partialReceipts = @($receipts | Where-Object { $_.발주번호 -eq 'PO-1001' -and $_.발주항목번호 -eq '01' })
    $outstanding = ($orders | Measure-Object -Property 미입고수량 -Sum).Sum
    $excess = ($orders | Measure-Object -Property 초과입고수량 -Sum).Sum
    $received = ($partialReceipts | Measure-Object -Property 입고수량 -Sum).Sum
    if ($orders.Count -ne 3 -or $receipts.Count -ne 4 -or $review.Count -ne 1 -or
        $partial.Count -ne 1 -or $partialReceipts.Count -ne 2 -or $partial[0].발주파일명 -cne 'sample-orders.csv' -or
        $partial[0].입고파일명 -cne 'sample-receipts.csv' -or $received -ne [int]$partial[0].인정입고수량 -or
        $outstanding -ne 7 -or $excess -ne 2 -or $review[0].발주번호 -cne 'PO-9999') {
        throw '동봉 샘플의 수량과 원본 행을 확인한 결과 ZIP을 지정하세요.'
    }

    $canvas = [Drawing.Bitmap]::new(1440, 900)
    $graphics = [Drawing.Graphics]::FromImage($canvas)
    $graphics.TextRenderingHint = [Drawing.Text.TextRenderingHint]::AntiAliasGridFit
    Fill-Block '#f0f3f7' 0 0 1440 900
    Fill-Block '#21334c' 0 0 1440 163
    Write-Label 'DuckDB 방식으로 발주·입고를 맞춰 미입고 수량 찾기' 61 28 46 '#ffffff' -Bold
    Write-Label ("동봉 샘플  ·  $($partial[0].발주파일명)  +  $($partial[0].입고파일명)") 65 110 24 '#d4e2f3'

    Write-Label ("미입고 ${outstanding}개") 61 188 38 '#83410a' -Bold
    Write-Label ("초과 입고 ${excess}개") 331 188 38 '#224985' -Bold
    Write-Label ("확인 필요 $($review.Count)건") 664 202 26 '#343f52'

    $headings = @('발주 항목', '발주', '입고 합계', '미입고', '초과 입고', '발주 원본', '입고 원본')
    $positions = @(86, 369, 513, 674, 813, 981, 1170)
    Fill-Block '#e1e9f4' 60 266 1320 63
    for ($column = 0; $column -lt $headings.Count; $column++) {
        Write-Label $headings[$column] $positions[$column] 282 26 '#21334c' -Bold
    }
    for ($index = 0; $index -lt $orders.Count; $index++) {
        $row = $orders[$index]
        $y = 329 + 91 * $index
        Fill-Block '#ffffff' 60 $y 1320 90
        $cells = @(
            "$($row.발주번호) / $($row.발주항목번호)", $row.발주수량, $row.인정입고수량,
            $row.미입고수량, $row.초과입고수량, (Format-Lines $row.발주원본행), (Format-Lines $row.입고원본행)
        )
        for ($column = 0; $column -lt $cells.Count; $column++) {
            $color = if ($column -eq 3 -and $row.미입고수량 -ne '0') { '#83410a' }
            elseif ($column -eq 4 -and $row.초과입고수량 -ne '0') { '#224985' }
            else { '#21334c' }
            Write-Label $cells[$column] $positions[$column] ($y + 29) 29 $color -Bold:($column -le 4)
        }
    }

    Fill-Block '#ffffff' 60 625 1320 126
    Fill-Block '#365e94' 60 625 7 126
    $quantityText = $partialReceipts.입고수량 -join ' + '
    $receiptOrigins = ($partialReceipts | ForEach-Object { "$(Format-Lines $_.입고원본행) $($_.입고수량)개" }) -join ', '
    $orderOrigin = "발주 CSV $(Format-Lines $partial[0].발주원본행) $($partial[0].발주수량)개"
    Write-Label ("같은 발주 항목 연결  ·  $($partial[0].발주번호) / $($partial[0].발주항목번호)") 86 634 25 '#21334c' -Bold
    Write-Label ("$orderOrigin  ·  입고 CSV $receiptOrigins") 86 673 22 '#37445a'
    Write-Label ("$quantityText = ${received}개 입고   →   $($partial[0].발주수량) − $received = $($partial[0].미입고수량)개 미입고") 85 707 28 '#21334c' -Bold

    Fill-Block '#fbebd5' 60 769 1320 76
    Write-Label ("확인 필요  ·  입고 $(Format-Lines $review[0].입고원본행)  ·  $($review[0].발주번호) / $($review[0].발주항목번호)의 발주 기록 없음") 86 791 26 '#68400e'
    Write-Label '연결 기준  ·  발주번호 + 발주항목번호    발주 항목별 대조표  ·  reconciliation.csv' 61 861 19 '#37445a'

    $canvas.Save([IO.Path]::GetFullPath($OutputPath), [Drawing.Imaging.ImageFormat]::Png)
} finally {
    foreach ($resource in @($graphics, $canvas, $archive)) {
        if ($null -ne $resource) { $resource.Dispose() }
    }
}
