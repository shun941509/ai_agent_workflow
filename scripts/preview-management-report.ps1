# Export the sample using the installed Windows PowerPoint renderer.
$ErrorActionPreference = 'Stop'
$folder = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '../public/report-examples/management')).Path
$existing = @(Get-Process -Name POWERPNT -ErrorAction SilentlyContinue)
$office = New-Object -ComObject PowerPoint.Application
$deck = $null
try {
    $deck = $office.Presentations.Open((Join-Path $folder 'sample.pptx'), -1, 0, 0)
    if ($deck.Slides.Count -ne 26) { throw 'Expected 26 report slides.' }
    $deck.SaveAs((Join-Path $folder 'preview.pdf'), 32)
    $deck.Slides.Item(1).Export((Join-Path $folder 'cover.png'), 'PNG', 1440, 810)
} finally {
    if ($deck) { $deck.Close() }
    if (!$existing.Count -and !$office.Presentations.Count) { $office.Quit() }
}
$files = 'sample.pptx', 'blank.pptx', 'source.xlsx', 'presenter.html', 'preview.pdf' |
  ForEach-Object { Join-Path $folder $_ }
Compress-Archive -LiteralPath $files -DestinationPath (Join-Path $folder 'management-report.zip') -Force
