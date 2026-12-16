# ArtMind submission checklist

This is an evidence checklist, not a claim that every external submission item is complete.

## In the repository

- [x] React client, Express API, Flask AI service, migrations, and seed importer.
- [x] Safe `.env.example`; actual `.env` and model/dependency caches are excluded.
- [x] User-flow and data-flow diagrams.
- [x] Project report, assumptions, ER diagram, and backup/restore guide.
- [x] Word-format ReadMe with the recorded assumptions (`docs/ReadMe.doc`, with an editable `.docx` copy).
- [x] 30-case structured natural-language search dataset and saved evaluation.
- [x] Recognition evaluator and saved case-level results/confusion matrices.
- [x] README installation and service-start instructions.
- [x] Persisted AI-curated collections and a dashboard section that renders them.
- [x] All 30 seeded paintings tagged with local CLIP AI tags.
- [x] Silent screenshot walkthrough video assembled from the live site and stored in `docs/demo`.
- [x] Final source-only ZIP rebuilt as `ArtMind_Submission.zip` on 14 March 2026 (39.9 MB, 242 entries, forward-slash paths) and checked for secret, dependency, build, upload, cache, and database-dump exclusions.
- [x] Client production build passed on 12 December 2026.
- [x] Express test suite passed: 29/29 tests on 14 March 2026 (includes export route tests).
- [x] Flask unittest suite passed: 9/9 tests on 13 December 2026.
- [x] Live frontend, Express, and Flask health endpoints returned HTTP 200 on 12 December 2026 and again on 13 December 2026.
- [x] Browser smoke check confirmed responsive search/sort controls, URL-based category filtering, reset behavior, and no horizontal overflow at desktop/mobile widths.
- [x] Live walkthrough on 13 December 2026 covered gallery, detail page, AI summary, recognition, chat, dashboard collections, and administrator analytics.
- [ ] Continuous screen-recorded demo video with narration, if required by the evaluator. The supplied video is a screenshot walkthrough.
- [x] Full live-data database dump and verified restore into a temporary database; 16/16 tables matched row counts, then the temporary database and dump were removed (`evaluation/backup/restore-verification.md`). No dump or restored personal data is included in the package.
- [x] Cross-browser and responsive matrix: 57/57 checks passed in Chromium, Firefox, and WebKit at desktop, tablet, and mobile viewports (`evaluation/responsive/matrix.md`).
- [x] Clean-extraction install test (13 December 2026, previous ZIP build): fresh ZIP extraction, dependency install from lockfiles, client build, 18/18 server tests, 9/9 AI tests, and healthy Flask/Express instances with live data (`evaluation/clean-install/clean-install-report.md`). The ZIP was rebuilt on 14 March 2026 for export hardening/docs/evidence updates; contents/exclusions were re-verified and the clean-extracted server test suite was re-run from the rebuilt ZIP.
- [x] Automated painting export evidence: route tests pass and a live local API matrix exported all 30 seeded paintings as both PDF and Word (60/60 HTTP 200, valid signatures, safe Unicode filenames) (`evaluation/exports/export-matrix.md`, `server/test/painting-exports.test.js`).
- [ ] Installation on a different physical machine and two-person sign-off.

## Required team/course work still needed

- [ ] Fill and submit Status Report 1 and Status Report 2 using actual dates, team roles, progress, and challenges.
- [ ] Create demo accounts and deliver credentials privately; do not commit them or include Neon secrets in a public archive.
- [ ] Confirm the Batch/Group naming, ZIP size limit, video format, submission location, and AI-assistance rules.
- [x] OWASP ZAP 2.17.1 spider and active scans on the production client preview and live API; no actionable API findings, one accepted inline-style CSP warning, no XSS/SQL-injection/auth-bypass alerts (`evaluation/security/zap/`).
- [ ] Build an independent, human-verified image test set. Current style top-1 is below target on the small catalogue evaluation set.
- [x] Lighthouse production-build report: 97 performance, 96 accessibility, 1.7 s LCP, 0.05 CLS.
- [x] API/AI latency measurements and a 50-user load test: 50/50 HTTP 200 after pool tuning.
- [x] Security/failure-injection run: 14/14 checks and 0 dependency vulnerabilities.
- [x] Human-rated 30-query search relevance, recommendation Precision@10, and chatbot 1–5 scores, recorded as a documented single-evaluator review (`evaluation/search-evaluation/`, `evaluation/recommendations/`, `evaluation/chatbot/`).
- [ ] Review the Figma prototype connections in Figma (requires authenticated editor access). Local evidence prepared: `design/figma-link.txt`, `design/figma-review.md`, `design/theme.css`, and exported UI surface screenshots in `design/figma/`. Figma-native frame exports still needed if the course requires them.
- [ ] Obtain two team-member sign-offs.
- [ ] Rename the final ZIP if the course requires `Batch_Group_ProjectTitle`, open it, inspect contents, and test installation on a clean machine.
