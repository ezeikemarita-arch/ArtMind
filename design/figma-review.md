# ArtMind Figma / UI design review

## Figma source

- Figma file: https://www.figma.com/design/sERU1AFmlYTVMXQxSyovu7/Untitled?node-id=0-1&p=f&t=o70YwzsVOrcXKfZP-0
- Access note: the file link is recorded, but prototype connection review/editing requires authenticated Figma editor access. This local review covers exported artifacts and implementation screenshots only.

## What is available locally

- Design tokens / theme mapping: `design/theme.css`
- Figma link record: `design/figma-link.txt`
- Exported UI surface screenshots (captured from the implemented app): `design/figma/`

## Frame / surface mapping (for Figma review)

The Figma file is noted as containing 5 frames. Use this mapping when reviewing/connecting prototype flows:

| Suggested Figma frame | Purpose | Local exported artifact |
|---|---|---|
| 1. Home / Explore | Landing page and entry points into the gallery | `design/figma/01-home-explore.png` |
| 2. Gallery / Search & filters | Catalogue browsing, search, category/filter controls | `design/figma/02-gallery-filtered.png` |
| 3. Painting detail | Artwork metadata, summary, tags/palette, actions, similar works | `design/figma/03-painting-detail.png` |
| 4. Image recognition | Upload image and view AI match results | `design/figma/04-image-recognition.png` |
| 5. Dashboard / personal space | Signed-in user dashboard (collections/recommendations/insights) | `design/figma/06-dashboard-overview.png` |

Additional implemented surfaces (exported for reference):
- `design/figma/05-artmind-assistant.png` (chat assistant)
- `design/figma/07-dashboard-collections.png` (AI-curated collections section)
- `design/figma/08-admin-analytics.png` (admin analytics)

## Prototype connection checklist (requires Figma editor access)

Review these connections in Figma and confirm each interaction:

- [ ] Home/Explore CTA or gallery nav -> Gallery frame
- [ ] Gallery painting card -> Painting detail frame
- [ ] Gallery filter/search controls -> filtered gallery state/frame (or documented interaction)
- [ ] Painting detail "Find similar"/related item -> Painting detail (or target painting)
- [ ] Home/Gallery navigation to Image recognition -> Image recognition frame
- [ ] Home/Gallery navigation to Dashboard (signed-in) -> Dashboard frame
- [ ] Dashboard collection/recommendation card -> Painting detail frame
- [ ] Admin entry point (if represented) -> Admin analytics frame
- [ ] Back/navigation controls return to the expected frame

## Design consistency checklist (local review)

- [x] Core user surfaces are exported locally for submission evidence (`design/figma/`).
- [x] Theme tokens are documented (`design/theme.css`).
- [x] Figma source link is recorded (`design/figma-link.txt`).
- [ ] Prototype connections reviewed in Figma editor (not possible without authenticated Figma access).
- [ ] Any missing Figma frames/interactions updated by the team in Figma.

## Notes

- The exported PNGs are screenshots of the implemented application (useful as design evidence), not Figma-native frame exports.
- If the course requires native Figma exports, export the 5 frames from Figma as PNG/PDF and place them in `design/figma/` alongside these screenshots, then update this file.