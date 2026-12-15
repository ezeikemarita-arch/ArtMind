# ArtMind AI Portal — Project Report

**Status:** implementation, local verification, and submission package  
**Evidence snapshot:** 13 December 2026  
**Decision:** final-submission candidate. All nine functional modules are implemented and locally exercised; external verification gaps and dataset/accuracy caveats remain in §8.

## 1. Problem and objectives

Traditional painting galleries offer limited ways to discover work by style, subject, medium, colour, or personal interest. ArtMind is a responsive single-page gallery that adds catalogue search, recommendations, a catalogue-grounded assistant, image recognition, personal activity, and consent-based analytics.

The project is intended to demonstrate an end-to-end React, Express, Flask, and Neon PostgreSQL architecture. Its practical objectives are to make the seeded art catalogue discoverable, explain artwork context, and provide image-based suggestions while keeping uploaded image bytes in memory.

## 2. Scope and implementation status

| Module | Implementation evidence | Submission status |
|---|---|---|
| Authentication, catalogue, and admin | Express routes, JWT in HTTP-only cookies, password hashing and rate limits; admin painting CRUD and image upload | Implemented; header/auth/upload/failure checks pass, ZAP scan found no high-risk findings, clean-extraction install passed |
| Smart gallery and categorisation | Facets, pagination, shareable filters, catalogue images served by Express, and CLIP AI tags applied across the seeded catalogue | Implemented; cross-browser/responsive matrix 57/57 |
| Recommendations | Content and activity-based suggestions with popular-item fallback | Implemented; single-evaluator Precision@10 1.00 guest, 0.70 user A, 0.60 user B |
| Art assistant | Catalogue-grounded chat, bounded session history, safe refusals, Express catalogue fallback | Implemented; 20-prompt single-evaluator mean 4.80/5 |
| Natural-language search | Keyword/synonym parser, removable filters, typo correction, contradiction warnings | 30 structured cases run; single-evaluator mean relevance 2.80/3 |
| Image recognition | Local CLIP zero-shot category/style candidates, dominant-colour extraction, palette similarity | Implemented and exercised in the browser; style top-1 target missed on the current small evaluation set |
| Painting details and exports | Metadata, generated/cached summary, similar works, favourites, PDF and Word export | Implemented; live PDF (`%PDF`) and Word (DOCX/ZIP) downloads return valid files; automated route test + live 30-painting PDF/Word matrix passed (60/60, safe Unicode filenames). Manual visual check across desktop Word/PDF viewers not run |
| Personal dashboard | Recent views (up to 20), favourite-category insights, clear-history action, and persisted AI-curated collections | Implemented; route tests pass and live dashboard rendered six collections |
| Analytics | Consent-gated, validated coarse events; personal insights and admin aggregates | Implemented; administrator role loading fixed and `/admin/analytics` returned live data |

## 2.1 Final implementation pass

The final pass closed two functional gaps and one access-control defect:

- **Persisted AI-curated collections.** `server/src/services/curatedCollections.js` scores styles and categories from popularity, favourites, views, and 30-day catalogue events. `GET /api/collections` stores and returns the ranked groups in the existing `collections` and `collection_paintings` tables, refreshing when older than 12 hours. The dashboard now renders these stored collections instead of grouping recommendation cards in the browser.
- **Catalogue-wide AI tagging.** `server/scripts/tag-catalogue.js` sends stored catalogue images to the local Flask CLIP endpoint and writes validated `source = 'ai'` tags. All 30 seeded paintings were tagged, so the smart gallery exposes tags without requiring an administrator to tag each work manually.
- **Administrator role loading.** `requireAuth` now selects `id, name, email, role`; previously it loaded only `id`, which caused every `requireAdmin` route to reject genuine administrators. The administrator analytics page and admin CRUD routes now work as intended.

## 3. Architecture and data handling

The React/Vite client sends browser requests to the public Express REST API. Express handles authentication, validation, catalogue and user-data operations, and calls the internal Flask service for AI work. Express uses the application Neon role; Flask uses a separate read-only Neon role for catalogue queries. The browser does not connect directly to Neon or Flask.

Catalogue image bytes are stored in the `painting_images` PostgreSQL `BYTEA` table and delivered through Express. Image-finder uploads are processed in memory; the original upload is not retained. The API stores only result metadata with a 24-hour expiry. The Cleveland Museum of Art seed process imports metadata and images only after verifying that each selected painting is marked CC0.

See the [user-flow diagram](./artmind-user-flow.svg), [data-flow diagram](./artmind-dataflow.svg), and [ER diagram](./er-diagram.svg).

## 4. Search evaluation

The synthetic set in [search-queries.json](./test-data/search-queries.json) contains 30 cases based on the current seeded catalogue. The run in [search-evaluation.json](./evaluation/search-evaluation.json) passed parser expectations for all 30 cases. All 29 positive-result cases returned a first result matching the expected structured attributes; the deliberately negative Watercolour query returned no exact match and returned a Landscape suggestion after relaxing the medium filter (1/1).

This is a structured filter-consistency check plus a documented single-evaluator relevance review, not an independent human panel. The same 30 queries were rated 0–3 for relevance by one evaluator reviewing the recorded results: mean 2.80/3, all 30 at least 2, and 28/28 queries with results had a relevant first item. Mean Precision@10 was 0.379. The set remains small and self-selected, so it does not establish the PRD's human-rated target as an independent benchmark. The no-result case verifies that the current catalogue has no exact Watercolour landscape match and that the API returns close results with the relaxed filter explained.

## 5. Image-recognition evaluation

The repeatable evaluator uses the current catalogue images and the category/style labels already stored by the application. It runs CLIP zero-shot recognition through the local Flask service and saves its case-level predictions and confusion matrices in [recognition-evaluation.json](./evaluation/recognition-evaluation.json).

| Measure | Result | PRD threshold | Status |
|---|---:|---:|---|
| Style top-1 | 12/19 (63.16%) | ≥70% | Not met |
| Style top-3 | 18/19 (94.74%) | ≥85% | Met on this sample |
| Category top-1 | 15/30 (50.00%) | — | Informational |
| Category top-3 | 26/30 (86.67%) | — | Informational |

The evaluation is small and not an independent held-out benchmark: expected labels are the application's own catalogue metadata, and only 19 of 30 stored styles are represented in the model's supported style list. These results must not be presented as a general accuracy guarantee. CLIP zero-shot classification is the implemented approach; it is not the fine-tuned CNN described in the sprint plan. The UI shows three candidate categories and styles, labels scores as relative matches, and warns below the 40% category-score threshold.

## 6. Dataset and licensing

The seed imports 30 selected paintings from the Cleveland Museum of Art Open Access API. The importer accepts only records marked `CC0` and retrieves images from the museum's Open Access CDN. The image descriptions retain the artwork source URL. The current count is below the PRD assumption of 150–300 catalogue items.

Before bundling any model weights, verify the current license and redistribution terms for the Hugging Face model. The project currently downloads model weights on first use rather than including them in the source package. See [README.md](../README.md) and [assumptions.md](./assumptions.md).

## 7. Verification evidence

Latest code verification on 13 December 2026:

- Express test suite: 18/18 passed on 13 December 2026, including new role-loading and admin-rejection tests.
- AI-service `unittest` suite: 9/9 passed on 13 December 2026.
- Vite production build: passed.
- Live Express, Flask, and Vite health endpoints: HTTP 200.
- Search evaluation: 30 parser cases passed; 29 positive cases matched first-result attributes and the no-result case returned a matching suggestion.
- Recognition evaluation: 30 catalogue images processed; detailed result and confusion matrices are saved in the evaluation JSON.
- Live browser walkthrough: gallery, filtered gallery, painting detail with generated AI summary and similar works, image recognition, assistant conversation, dashboard, and administrator analytics all rendered without a page-level failure.
- PDF and Word export endpoints returned HTTP 200 with `application/pdf` (`%PDF` signature) and DOCX (`PK` ZIP signature) payloads and sanitised download filenames. On 14 March 2026 export routes were hardened (cached-summary-only export, safe Unicode `Content-Disposition`, PDF text sanitisation) and verified by automated test (2/2) plus a live 30-painting PDF/Word matrix (60/60).
- Persisted collections: six collections generated and returned by `GET /api/collections`; the dashboard displayed them with item counts.
- Catalogue tagging: 30/30 seeded paintings tagged through the local CLIP service.
- Administrator access: `/api/analytics/admin` returned HTTP 200 after the role-loading fix, and the page rendered event, view, trend, assistant, recognition, and page-duration summaries.
- Cross-browser/responsive matrix: 57/57 checks passed in Chromium, Firefox, and WebKit at desktop 1440×900, tablet 834×1112, and mobile 390×844, with no page errors, console errors, or horizontal overflow.
- Single-evaluator human ratings: search mean relevance 2.80/3 (30/30 at least 2, 28/28 relevant first item, mean Precision@10 0.379); recommendation Precision@10 1.00 guest, 0.70 user A, 0.60 user B; chatbot mean 4.80/5 with no score below 4.
- Database dump/restore: a full dump was restored into a temporary Neon database; 16/16 table row counts matched, then the temporary database and dump were deleted.
- Clean extraction: a fresh extraction of the submission ZIP installed client, server, and AI dependencies, built the client, passed 18/18 server tests and 9/9 AI tests, and served healthy Flask/Express instances with live catalogue and collection data.

### Performance, load, and security evidence

Measured against the local stack on 13 December 2026; raw artifacts are in [`evaluation/performance`](../evaluation/performance/performance-report.md) and [`evaluation/security`](../evaluation/security/security-report.md).

- **Lighthouse (production build, simulated mobile 4G):** Performance 97, Accessibility 96, Best Practices 96, SEO 91; FCP 1.7 s, LCP 1.7 s, TBT 130 ms, CLS 0.05. Performance, accessibility, and 4G LCP targets are met.
- **API latency:** `GET /api/paintings` p95 716 ms, search parse p95 310 ms, recommendations p95 497 ms, cached summary p95 416 ms. Remote Neon round-trips dominate the remaining latency.
- **AI latency:** recognition p95 5.1 s and chat p95 5.2 s on CPU. These are recorded, not hidden; cold uncached Flan-T5 summary generation took over 30 s on first load.
- **50-user load:** 50/50 requests returned HTTP 200 after increasing the pool size and keep-alive settings; the earlier 5-connection configuration produced 50% pool-timeout failures.
- **Security and failure injection:** 14/14 checks passed, covering security headers, authentication/authorization, parameterized SQL, XSS handling, account lockout, upload magic-byte/size rejection, dependency audit (0 vulnerabilities), and graceful degradation when Flask is stopped.
- **OWASP ZAP 2.17.1:** spider and active scans reached 100% on the production client preview and the live Express catalogue endpoint. No actionable API findings; the client retained one accepted Medium CSP `style-src 'unsafe-inline'` warning and one false-positive timestamp-disclosure alert. No XSS, SQL injection, or authentication-bypass alerts were raised. Raw HTML/JSON reports are in [`evaluation/security/zap`](../evaluation/security/zap/zap-report.html).
- **Not covered:** independent multi-evaluator human panels, a held-out human-verified image-recognition test set, physical-device tablet testing (the matrix is emulated viewports), and user-task testing with representative participants.

## 8. Remaining gaps and submission blockers

1. Improve or formally accept the measured style top-1 result (12/19, 63.16%, below the 70% target) and collect a separate held-out, human-verified image test set; the current labels come from the application's own catalogue metadata.
2. Expand the catalogue only after confirming the Neon storage budget; the current 30 works do not meet the 150–300 assumption.
3. Replace the single-evaluator search, recommendation, and chatbot ratings with an independent multi-rater panel if the evaluator requires it, and add user-task testing with representative participants.
4. Run a manual visual PDF/Word export check across desktop viewers/browsers (and Unicode edge cases beyond the current seeded titles). Automated coverage now exists: route tests plus a live 30-painting PDF/Word matrix (60/60) confirm valid signatures, headers, and safe Unicode filenames (`evaluation/exports/export-matrix.md`).
5. Replace the silent screenshot walkthrough with a continuous screen recording if the evaluator requires narration or live interaction. The two course status reports and private demo-credentials handoff still depend on team/course details.
6. Re-run the dump/restore test on a different physical host before a production migration; the completed run restored into a temporary database on the same Neon server. The dump is deliberately not distributed because it contains user and activity data. The [backup and restore guide](./backup-restore.md) documents the procedure.
7. The clean-extraction installation passed on this Windows machine (13 December 2026 ZIP build). The ZIP was rebuilt on 14 March 2026 for export hardening/docs/evidence updates; rebuilt contents/exclusions were re-verified and the clean-extracted server test suite was re-run. Physical tablet/device testing (the matrix uses emulated viewports), a different physical machine, two-person sign-off, portal size/video rules, and any course-required `Batch_Group_ProjectTitle` rename remain external tasks.

## 9. Installation and operations

Use the [README setup and service-start instructions](../README.md). Keep all Neon URLs and SMTP/JWT secrets in a local, untracked `.env`. The [backup and restore guide](./backup-restore.md) explains the safe migration/seed path and the separate full-dump procedure.

## 10. Final source package

The final source package is [`ArtMind_Submission.zip`](../ArtMind_Submission.zip). It includes the source, migrations, public seed importer, documentation, walkthrough video, screenshots, evaluation evidence, and `.env.example`; it excludes `.env`, dependency folders, build output, uploads, model caches, database rows, the database dump, and the previous draft ZIP. The package was rebuilt from the working tree on 14 March 2026 as a 39.9 MB archive with 242 forward-slash entries and inspected before delivery (no secrets/deps/builds/uploads/caches/dumps; forward-slash paths). A clean-extraction install was previously executed on the 13 December 2026 ZIP build; for this rebuild, clean-extracted server tests were re-run and ZIP contents/exclusions were re-verified. Installation on a different physical machine and any course-required `Batch_Group_ProjectTitle` rename remain external tasks.
