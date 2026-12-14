# ArtMind demo walkthrough

**Video:** `docs/demo/ArtMind_Demo_Walkthrough.mp4`  
**Editing source:** `docs/demo/ArtMind_Demo_Walkthrough.pptx`  
**Captured:** 13 December 2026 from the running local stack (Vite + Express + Flask + Neon).

## What this video is

This is a **silent screenshot walkthrough**, not a continuous screen recording. Every frame was captured from the live site after exercising the feature, then assembled in PowerPoint with captions and slide timings. It demonstrates the implemented UI and the verified behaviour without claiming narration, live cursor movement, or an unbroken recording.

Use a continuous screen recording with narration instead if the evaluator requires it. The [recording plan](#recording-plan) below lists the same scenes in a live-demo order.

## Scene list

| # | Scene | What it shows | Source screenshot |
|---|---|---|---|
| 1 | Title | Stack, date, and walkthrough scope | — |
| 2 | Explore the collection | Responsive home and gallery entry points | `screenshots/home.png` |
| 3 | Smart gallery | Category/style filter applied through the URL | `screenshots/gallery_filtered.png` |
| 4 | Painting detail | Metadata, artist, palette, tags, favourites, exports | `screenshots/detail_top.png` |
| 5 | AI summary and tags | Flan-T5 summary plus CLIP subject tags | `screenshots/detail_summary.png` |
| 6 | Similar works | Palette and catalogue similarity | `screenshots/detail_similar.png` |
| 7 | Image recognition | CLIP category/style candidates and similar paintings | `screenshots/recognition.png` |
| 8 | Catalogue assistant | Grounded answer with three matching paintings | `screenshots/chat.png` |
| 9 | Personal dashboard | Welcome, favourite categories, insights | `screenshots/dashboard_top.png` |
| 10 | AI-curated collections | Six persisted collections with item counts | `screenshots/dashboard_collections.png` |
| 11 | Recommendations | Explainable recommendation cards | `screenshots/dashboard_recommendations.png` |
| 12 | Administrator analytics | Events, top paintings, trends, assistant/recognition stats | `screenshots/admin_analytics.png` |
| 13 | Architecture | React → Express → PostgreSQL/Flask | — |
| 14 | Evaluation evidence | Tests, search, recognition, catalogue, remaining gaps | — |
| 15 | Outro | Submission and credential handoff note | — |

## Rebuild

1. Capture replacement screenshots into `docs/demo/screenshots` using the same names.
2. Crop them to 16:9 and write 1280×720 frames into `docs/demo/frames` (the current frames were produced with Pillow).
3. Run from the repository root:

```powershell
powershell -ExecutionPolicy Bypass -File docs\demo\build-walkthrough-video.ps1
```

PowerPoint must be installed. The script writes both the `.pptx` editing source and the `.mp4`.

## Recording plan for a live version

1. Open the gallery as a guest and show search, sort, and a category/colour filter.
2. Open a painting, favourite it, show the AI summary, tags, palette, similar works, and PDF/Word export.
3. Sign in as the demo user and open the dashboard: recent views, favourite categories, collections, and recommendations.
4. Open the assistant and ask: “Find me a landscape painting with mountains.”
5. Open Image finder and upload a public painting image; show category, colours, styles, and similar works.
6. Sign in as the administrator and show `/admin/analytics`.
7. Show the README setup steps and the test/evaluation evidence.
8. Keep the recording between 3 and 5 minutes, narrate each scene, and avoid showing `.env`, Neon credentials, or personal data.
