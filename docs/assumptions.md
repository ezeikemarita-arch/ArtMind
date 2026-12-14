# ArtMind project assumptions

This document records implementation choices that affect evaluation and submission.

## Product scope

- ArtMind is a discovery gallery, not a marketplace. It has no checkout, payment processing, or seller onboarding.
- Guests may browse. Accounts are used for favourites, recent-view history, and personal insights.
- Admin actions are restricted to administrator accounts.

## Catalogue and rights

- The current seed contains 30 selected Cleveland Museum of Art paintings, not the PRD's assumed 150–300.
- The seed imports only items that the Open Access API marks `CC0`; category and style assignments are application seed labels and should not be treated as independently adjudicated ground truth.
- The seed requires network access and uses the museum's Open Access API and CDN. Artwork descriptions retain source links.
- Expanding the catalogue is contingent on checking Neon storage limits because artwork image bytes are stored in PostgreSQL.

## AI and search

- Image category/style results use local CLIP zero-shot prompts, not a fine-tuned CNN. Scores are relative text-image matches, not calibrated probabilities.
- Palette similarity is a separate ranking signal; it is not model classification accuracy.
- The recorded image evaluation reuses current catalogue labels and is small, so it is an internal smoke/evaluation set, not a held-out benchmark.
- Natural-language search uses the Express keyword/synonym parser and catalogue filters. The saved 30-case evaluation verifies structured expectations; a documented single-evaluator relevance and Precision@10 review was added on 13 December 2026, but it is not an independent multi-rater panel.
- The assistant uses a local catalogue-grounded rule-based Flask service with an Express catalogue-search fallback; it does not depend on a paid external LLM.
- AI-curated collections are generated from catalogue popularity, favourites, views, and 30-day events and stored in `collections`/`collection_paintings`; they are not hand-curated editorial lists.
- The seeded catalogue was tagged with local CLIP suggestions (`source = 'ai'`). Tags are relative model matches, not human-verified subject labels, and administrators can review or replace them.
- Local AI model weights are downloaded on first use. Check model-card licensing before redistributing weights.

## Privacy and data

- Image-finder uploads are processed in memory and are not retained as files. The database stores result metadata with a 24-hour expiry.
- Persistent catalogue images are different: they are CC0 seed/admin artwork bytes stored in `painting_images`.
- Analytics is consent-gated and stores validated coarse event data; raw search text and images are not analytics payloads. Signed-in view history is stored separately.
- Chat session messages are persisted to support conversation history. A full database dump can therefore contain personal or sensitive demo data and should not be shared publicly.
- No production credentials, real-user records, or secrets are part of the source package. Demo credentials must be created for the evaluator and delivered privately.

## Runtime and evaluation

- The local development stack uses React/Vite, Node.js 22+, Python 3.11, Flask, and Neon PostgreSQL.
- Express uses the application DB role; Flask uses a separate read-only DB role.
- Chrome is the primary target per the PRD. The final pass ran Lighthouse in Chromium (97 performance, 96 accessibility, 1.7 s LCP), a 50-user API load test, a 57/57 Chromium/Firefox/WebKit matrix at desktop, tablet, and mobile viewports (emulated), OWASP ZAP 2.17.1 scans, a full dump/restore, and a clean-extraction install; physical-device and independent multi-rater checks remain external. Raw evidence is in `evaluation/`.
- The supplied demo video is a silent walkthrough assembled from live-page screenshots, not a continuous screen recording. Replace it if the evaluator requires live interaction or narration.
- Course dates, Batch/Group identifiers, team membership, ZIP/video portal limits, and status-report contents are not known here and must be confirmed by the project team.
