# Build a silent walkthrough video from live-site screenshots.
# Requires Microsoft PowerPoint. Run from the repository root:
#   powershell -ExecutionPolicy Bypass -File docs/demo/build-walkthrough-video.ps1

$ErrorActionPreference = "Stop"

function Get-Rgb([int]$r, [int]$g, [int]$b) {
  return $r + ($g * 256) + ($b * 65536)
}

$dark = Get-Rgb 20 18 16
$cream = Get-Rgb 245 240 232
$gold = Get-Rgb 201 162 39
$white = Get-Rgb 255 255 255
$muted = Get-Rgb 196 188 178

$root = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$frames = Join-Path $PSScriptRoot "frames"
$outDir = $PSScriptRoot
$pptxPath = Join-Path $outDir "ArtMind_Demo_Walkthrough.pptx"
$videoPath = Join-Path $outDir "ArtMind_Demo_Walkthrough.mp4"

if (-not (Test-Path $frames)) {
  throw "Frame folder not found: $frames. Run the screenshot preparation step first."
}
if (Test-Path $videoPath) {
  Remove-Item -LiteralPath $videoPath -Force
}

$ppt = New-Object -ComObject PowerPoint.Application
$ppt.Visible = -1
$presentation = $ppt.Presentations.Add()
$presentation.PageSetup.SlideWidth = 960
$presentation.PageSetup.SlideHeight = 540

function Set-SlideBackground($slide, [int]$color) {
  $slide.FollowMasterBackground = 0
  $slide.Background.Fill.Solid()
  $slide.Background.Fill.ForeColor.RGB = $color
}

function Add-Textbox($slide, [double]$left, [double]$top, [double]$width, [double]$height, [string]$text, [int]$size, [int]$color, [bool]$bold = $false) {
  $box = $slide.Shapes.AddTextbox(1, $left, $top, $width, $height)
  $box.TextFrame.WordWrap = -1
  $box.TextFrame.MarginLeft = 0
  $box.TextFrame.MarginRight = 0
  $box.TextFrame.MarginTop = 0
  $box.TextFrame.MarginBottom = 0
  $range = $box.TextFrame.TextRange
  $range.Text = $text
  $range.Font.Name = "Segoe UI"
  $range.Font.Size = $size
  $range.Font.Color.RGB = $color
  $range.Font.Bold = if ($bold) { -1 } else { 0 }
  return $box
}

function Add-ContentSlide([int]$index, [string]$title, [string]$subtitle, [string]$imageName) {
  $slide = $presentation.Slides.Add($index, 12)
  $imagePath = Join-Path $frames $imageName
  if (-not (Test-Path $imagePath)) { throw "Missing frame: $imagePath" }

  $picture = $slide.Shapes.AddPicture($imagePath, 0, -1, 0, 0, 960, 540)
  $bar = $slide.Shapes.AddShape(1, 0, 462, 960, 78)
  $bar.Fill.Solid()
  $bar.Fill.ForeColor.RGB = $dark
  $bar.Fill.Transparency = 0.18
  $bar.Line.Visible = 0

  $rule = $slide.Shapes.AddShape(1, 0, 462, 960, 3)
  $rule.Fill.Solid()
  $rule.Fill.ForeColor.RGB = $gold
  $rule.Line.Visible = 0

  [void](Add-Textbox $slide 34 474 880 30 $title 22 $white $true)
  [void](Add-Textbox $slide 34 506 880 24 $subtitle 12 $muted)

  $slide.SlideShowTransition.EntryEffect = 1793
  $slide.SlideShowTransition.AdvanceOnTime = -1
  $slide.SlideShowTransition.AdvanceTime = 13
  return $slide
}

function Add-TextSlide([int]$index, [string]$eyebrow, [string]$title, [string[]]$lines, [int]$seconds) {
  $slide = $presentation.Slides.Add($index, 12)
  Set-SlideBackground $slide $dark

  $accent = $slide.Shapes.AddShape(1, 0, 0, 14, 540)
  $accent.Fill.Solid()
  $accent.Fill.ForeColor.RGB = $gold
  $accent.Line.Visible = 0

  [void](Add-Textbox $slide 78 84 800 26 $eyebrow 14 $gold $true)
  [void](Add-Textbox $slide 78 120 800 70 $title 40 $cream $true)

  $body = ($lines -join "`n")
  [void](Add-Textbox $slide 78 220 790 270 $body 20 $muted)

  $slide.SlideShowTransition.EntryEffect = 1793
  $slide.SlideShowTransition.AdvanceOnTime = -1
  $slide.SlideShowTransition.AdvanceTime = $seconds
  return $slide
}

# 1. Title
$titleSlide = $presentation.Slides.Add(1, 12)
Set-SlideBackground $titleSlide $dark
$accent = $titleSlide.Shapes.AddShape(1, 84, 150, 110, 6)
$accent.Fill.Solid()
$accent.Fill.ForeColor.RGB = $gold
$accent.Line.Visible = 0
[void](Add-Textbox $titleSlide 84 176 800 92 "ArtMind" 64 $cream $true)
[void](Add-Textbox $titleSlide 84 268 800 40 "AI-powered art discovery" 24 $gold $false)
[void](Add-Textbox $titleSlide 84 330 800 62 "Full-stack walkthrough: React, Express, Flask, CLIP, Flan-T5, and PostgreSQL" 18 $muted)
[void](Add-Textbox $titleSlide 84 420 800 28 "Captured from the running local site - 13 December 2026" 14 $muted)
$titleSlide.SlideShowTransition.EntryEffect = 1793
$titleSlide.SlideShowTransition.AdvanceOnTime = -1
$titleSlide.SlideShowTransition.AdvanceTime = 8

$scene = 2
[void](Add-ContentSlide $scene "Explore the collection" "A responsive gallery for discovering paintings by subject, style, colour, and mood." "01_home.png"); $scene++
[void](Add-ContentSlide $scene "Smart gallery and shareable filters" "Category, surface, medium, style, popularity, and colour facets stay encoded in the URL." "02_gallery.png"); $scene++
[void](Add-ContentSlide $scene "Painting detail" "Metadata, artist context, tags, palette, favourites, and PDF/Word export in one view." "03_detail.png"); $scene++
[void](Add-ContentSlide $scene "AI-generated summary and tags" "Flan-T5 summarizes catalogue facts while local CLIP tags describe visual subject matter." "04_summary.png"); $scene++
[void](Add-ContentSlide $scene "Similar works" "Related paintings are ranked through catalogue similarity and dominant-colour palettes." "05_similar.png"); $scene++
[void](Add-ContentSlide $scene "Image recognition" "Upload an image; local CLIP estimates category and style and finds palette-similar works." "06_recognition.png"); $scene++
[void](Add-ContentSlide $scene "Catalogue assistant" "Grounded answers about artists, styles, techniques, and paintings, with safe refusals." "07_chat.png"); $scene++
[void](Add-ContentSlide $scene "Personal dashboard" "Recently viewed works, favourite categories, and personal insight for signed-in users." "08_dashboard.png"); $scene++
[void](Add-ContentSlide $scene "AI-curated collections" "Collections are generated from engagement, popularity, and affinity, then persisted in PostgreSQL." "09_collections.png"); $scene++
[void](Add-ContentSlide $scene "Explainable recommendations" "Suggestions combine favourites, views, style, category, medium, tags, colours, and embeddings." "10_recommendations.png"); $scene++
[void](Add-ContentSlide $scene "Administrator analytics" "Consent-gated events power trends, top paintings, assistant topics, recognition stats, and page timing." "11_analytics.png"); $scene++

# Architecture summary
$architecture = @(
  "Browser: React + Vite single-page client",
  "Express API: auth, catalogue, favourites, exports, recommendations, analytics",
  "Flask AI service: CLIP recognition and tagging, Flan-T5 summaries, catalogue chat",
  "PostgreSQL/Neon: pgvector, catalogue images, activity, collections, feedback",
  "Security: HTTP-only JWT cookies, bcrypt, rate limits, scoped AI database role"
)
[void](Add-TextSlide $scene "ARCHITECTURE" "One catalogue, three services" $architecture 12); $scene++

# Evaluation summary
$evaluation = @(
  "Functional modules: recommendations, assistant, categorization, recognition,",
  "NLP search, detail pages, dashboard, smart gallery, and analytics",
  "Search: 30/30 structured parser cases pass",
  "Recognition: style top-3 94.7% on the small internal evaluation set",
  "Tests: 18 Express tests and 9 Flask tests pass",
  "Catalogue: 30 CC0 paintings, 30 AI-tagged works, 6 curated collections",
  "Remaining: full browser/device, load, security, and clean-machine verification"
)
[void](Add-TextSlide $scene "EVIDENCE" "What was verified locally" $evaluation 14); $scene++

# Outro
$outro = $presentation.Slides.Add($scene, 12)
Set-SlideBackground $outro $dark
$accent = $outro.Shapes.AddShape(1, 84, 150, 110, 6)
$accent.Fill.Solid()
$accent.Fill.ForeColor.RGB = $gold
$accent.Line.Visible = 0
[void](Add-Textbox $outro 84 176 800 64 "ArtMind" 48 $cream $true)
[void](Add-Textbox $outro 84 252 800 34 "Discover art through AI, data, and stories." 22 $gold)
[void](Add-Textbox $outro 84 330 800 92 "Demo accounts and credentials are delivered privately.`nSource, documentation, and this walkthrough are in the submission package." 16 $muted)
$outro.SlideShowTransition.EntryEffect = 1793
$outro.SlideShowTransition.AdvanceOnTime = -1
$outro.SlideShowTransition.AdvanceTime = 12

$presentation.SaveAs($pptxPath)
Write-Host "Saved $pptxPath"

Write-Host "Rendering MP4 (this may take several minutes)..."
$presentation.CreateVideo($videoPath, $true, 5, 720, 30, 85)

$deadline = (Get-Date).AddMinutes(15)
$lastStatus = -1
while ((Get-Date) -lt $deadline) {
  $status = $presentation.CreateVideoStatus
  if ($status -ne $lastStatus) {
    Write-Host "Video status: $status"
    $lastStatus = $status
  }
  if ($status -eq 3) { break }
  if ($status -eq 4) { throw "PowerPoint reported that video creation failed." }
  Start-Sleep -Seconds 5
}

if (-not (Test-Path $videoPath)) {
  throw "Video was not created before the timeout."
}
$video = Get-Item -LiteralPath $videoPath
if ($video.Length -lt 100000) {
  throw "Video file looks too small: $($video.Length) bytes."
}
Write-Host "Created $videoPath ($($video.Length) bytes)"

$presentation.Close()
$ppt.Quit()
[System.Runtime.Interopservices.Marshal]::ReleaseComObject($presentation) | Out-Null
[System.Runtime.Interopservices.Marshal]::ReleaseComObject($ppt) | Out-Null
