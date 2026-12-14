# Cross-browser and responsive smoke matrix

This folder records real browser checks for the supplied non-functional requirements: modern browsers plus desktop, tablet, and mobile layouts.

## What runs

`run-matrix.mjs` launches Chromium, Firefox, and WebKit at:

- desktop 1440×900
- tablet 834×1112
- mobile 390×844

It visits the home/gallery, explore, painting detail, image finder, dashboard, favourites, and (desktop only) administrator analytics pages. For each visit it records:

- HTTP status
- whether key page content rendered
- horizontal overflow in pixels
- uncaught page errors and console errors
- a screenshot

Authenticated pages are included only when `ARTMIND_EVAL_EMAIL` and `ARTMIND_EVAL_PASSWORD` are supplied; credentials are never committed.

## Run

```powershell
cd evaluation\responsive
npm.cmd install
npx.cmd playwright install chromium firefox webkit
$env:ARTMIND_EVAL_EMAIL = "evaluation-account@example.com"
$env:ARTMIND_EVAL_PASSWORD = "use-a-private-password"
npm.cmd run matrix
```

Results are written to `results.json` and `matrix.md`; JPEG screenshots go to `screenshots/`.

## Latest result (13 December 2026)

**57/57 checks passed:** 19 page/viewport combinations in each of Chromium, Firefox, and WebKit at desktop 1440×900, tablet 834×1112, and mobile 390×844. Every page returned HTTP 200, rendered its key content, logged no uncaught page or console errors, and had no horizontal overflow.

The first run found a 12 px horizontal overflow on the painting detail page in all three engines. The row used a 48 px gutter inside a container with 12 px padding. The detail row now uses the standard 24 px gutter; the rerun above is clean. The generated table is in [matrix.md](./matrix.md); raw per-visit data is in [results.json](./results.json).

The matrix supplements, but does not replace, manual exploratory testing on physical devices.
