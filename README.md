# ArtMind AI Portal

ArtMind is a full-stack AI-powered painting discovery gallery. The project uses React and Vite in `client`, Express in `server`, Flask in `ai-service`, and Neon PostgreSQL with pgvector for cloud data. It includes personalised recommendations, a catalogue-grounded assistant, natural-language search, local CLIP image recognition and tagging, a responsive smart gallery, exports, and consent-based analytics.

## What to install

- **Node.js LTS** with npm (the project currently requires Node.js 22 or newer).
- **Python 3.11**.
- **Git**.
- **VS Code** and **Google Chrome**.
- Optional: **Postman** for trying API endpoints.
- VS Code extensions: Python, Pylance, ESLint, and Prettier.
- Accounts: **Neon** for the database and **Figma** for design. Figma runs in the browser; PostgreSQL does not need to be installed locally.

## Windows setup

Open the project folder in VS Code, then open **Terminal → New Terminal**. Run these commands from the project root:

```powershell
Copy-Item .env.example .env
```

Edit `.env` and replace the example values with connection strings from Neon. Use pooled URLs for `DATABASE_URL` and `AI_DATABASE_URL`; use the direct (non-pooled) URL for `MIGRATION_DATABASE_URL`. Generate a unique local JWT secret and add it as `JWT_SECRET`:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Paste the generated output into `.env`; do not share it. SMTP settings are optional during development, but are required for password-reset emails. Do not paste credentials into source files or commit `.env`.

In Neon, create a development branch/database and a separate role for the AI service. Give that role a strong password in Neon; do not share or commit it. In the Neon SQL Editor, replace `neondb` with your database name and run these grants while connected as the database owner:

```sql
GRANT CONNECT ON DATABASE neondb TO artmind_ai_reader;
GRANT USAGE ON SCHEMA public TO artmind_ai_reader;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO artmind_ai_reader;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT ON TABLES TO artmind_ai_reader;
```

The first migration enables the `vector` extension. Keep the owner's pooled connection in `DATABASE_URL`, the AI role's pooled connection in `AI_DATABASE_URL`, and the owner's direct connection in `MIGRATION_DATABASE_URL`. The API uses the pooled URL; the migration runner uses the direct URL for reliable migration locking.

Install the JavaScript dependencies separately for each app:

```powershell
cd client
npm.cmd install
cd ..\server
npm.cmd install
```

Create the AI service's isolated Python environment and install its dependencies:

```powershell
cd ..\ai-service
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install torch --index-url https://download.pytorch.org/whl/cpu
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

The AI service uses a CPU-only PyTorch build and Transformers for local CLIP image-tag suggestions, zero-shot painting category/style recognition, and Flan-T5-small artwork summaries. Model weights download from Hugging Face on first use; image uploads and summary generation are processed by your local AI service. The npm commands create lockfiles so later installs use the same dependency versions. The Python packages are isolated inside `ai-service\.venv`.

## Start the services

Use three VS Code terminals, all opened at the project root.

**Terminal 1 — AI service:**

```powershell
cd ai-service
.\.venv\Scripts\python.exe -m flask --app src.app run --host 127.0.0.1 --port 5000
```

**Terminal 2 — database migration, sample data, and API:**

```powershell
cd server
npm.cmd run migrate:up
npm.cmd run seed
npm.cmd run dev
```

**Terminal 3 — frontend:**

```powershell
cd client
npm.cmd run dev
```

Open `http://127.0.0.1:5173`. The gallery loads paintings from the Express API. Express and Flask health endpoints are listed below; Flask uses the separate read-only Neon role.

## Sprint 2 to 8 features

- Explore page: `/explore` offers time, colour, theme, collection, and topic entry points into the ArtMind gallery.
- Public gallery API: `GET /api/paintings?page=1&limit=12` with text search, category, medium, surface, and sort filters.
- Auth API: register, login, logout, current user, and password reset. Sessions are JWTs in HTTP-only cookies; accounts are rate-limited and temporarily locked after five incorrect passwords for 15 minutes.
- Admin API: `POST /api/admin/paintings`, `PUT /api/admin/paintings/:id`, and `DELETE /api/admin/paintings/:id`. Requests require an admin account.
- Admin painting uploads accept JPG, PNG, or WebP up to 5 MB. Express verifies the file signature and stores the image bytes and MIME type in Neon PostgreSQL's `painting_images` table; the painting record contains an API URL for serving the image. Existing external image URLs and legacy `/uploads/...` paths continue to work. Database storage avoids a separate bucket/card requirement, but image bytes count against Neon storage and are read through the API, so keep uploads optimized and within the database plan's limits.
- The seed command imports 30 verified CC0 paintings and their image files from the Cleveland Museum of Art Open Access API, then stores those images in Neon. It requires internet access when run and updates the original demo rows in place where possible, preserving their IDs and related favourites/views.
- The gallery supports shareable multi-select category/type, surface, medium, style, and popularity filters. Filter choices and counts come from `GET /api/paintings/facets`; selections are stored in the page URL.
- Natural-language searches such as “oil paintings with nature themes” are parsed into category, medium, surface, style, and dominant-colour filters. The parser recognizes common spelling variants, flags one-character typos, and warns when the query contains contradictory positive and negative filters. Parsed filters and removable chips are shareable through the URL. If the exact filters return no paintings, the API tries progressively relaxed filters and explains the closest-match suggestions.
- `POST /api/search/parse` accepts `{ "query": "..." }`. `GET /api/paintings` accepts repeated `category`, `medium`, `surface`, `style`, and `color` parameters; colour filters compare names against stored dominant-colour hex values.
- Painting detail pages show artist and painting metadata, description, tags, dominant colours, and similar paintings. A local Flan-T5-small model generates an AI summary on first view; the Express API caches it in the existing `ai_summary` field for detail pages and document exports.
- Authenticated users can add and remove favourites, and view them at `/favorites`. Guest users are asked to sign in before saving.
- Signed-in users can open `/dashboard` to see up to 20 recently viewed paintings and the categories represented in their favourites. Opening a painting detail while signed in records a view; repeat views of that painting are deduplicated for five minutes. Users can clear their own view history from the dashboard.
- Dashboard API: `GET /api/dashboard` (authenticated). View recording: `POST /api/paintings/:id/view` (authenticated). Clear the signed-in user's history: `DELETE /api/dashboard/history`.
- `GET /api/recommendations` returns personalized painting suggestions when a signed-in user has activity, using saved and recently viewed paintings to compare style, category, medium, tags, dominant colours, and any stored embeddings. Each item includes its reason. New users and guests receive popular paintings as a fallback.
- `GET /api/collections` returns persisted AI-curated collections. `server/src/services/curatedCollections.js` ranks styles and categories by popularity, favourites, views, and 30-day catalogue events, stores the result in the `collections` and `collection_paintings` tables, and refreshes stale collections every 12 hours. Administrators can force a refresh with `POST /api/collections/refresh`. The dashboard renders these stored collections directly.
- The dashboard includes personal insights from signed-in view and favourite activity. `GET /api/analytics/insights` is authenticated; `/admin/analytics` and `GET /api/analytics/admin` are administrator-only and show event/view summaries, seven-day category trends, coarse chat-topic counts, relative recognition-score summaries, and average time by page type. New aggregates populate only after consented events are generated.
- Optional analytics starts only after consent. It uses a random browser ID, never sends raw search text, and links events to an account only when the visitor is signed in and has accepted. Rejecting or withdrawing consent stops future events and requests deletion of events tied to that browser ID. Signed-in recent-view history is a separate dashboard feature.
- Event collection: `POST /api/analytics/events`; consent withdrawal: `DELETE /api/analytics/events`.
- Detail pages link to PDF and Word exports at `/api/paintings/:id/export/pdf` and `/api/paintings/:id/export/word`.
- The ArtMind assistant is available from the floating chat button. It answers catalogue-grounded questions about artists and styles, provides short technique guidance, and searches paintings by category, medium, surface, style, tags, and dominant colour. Off-topic and prompt-injection requests receive a safe refusal. The Flask service uses only the `AI_DATABASE_URL` read-only role; if Flask is unavailable, Express searches the catalogue directly and marks the reply as a fallback. No external LLM or extra package is required.
- Chat endpoint: `POST /api/chat` accepts `{ "message": "...", "anonymousId": "<UUID>", "sessionId": "<UUID or empty>", "history": [] }`. Express owns session validation and message persistence; Flask is called internally and is not exposed as a public service.
- Image finder: open `/recognize` or choose **Image finder** in the navbar. Upload one JPG, PNG, or WebP image up to 5 MB. `POST /api/recognition` validates the file, applies a 10-per-hour upload limit, uses local CLIP zero-shot image classification for category/style matches, and compares dominant colours with catalogue paintings. Results show the top three category and style candidates, dominant colours, and the three closest palette matches. Scores are relative matches, not calibrated probabilities; category scores below 40% are flagged as low confidence. Upload bytes are processed in memory and not retained; result metadata is associated with the signed-in user when available and expires after 24 hours. Pillow is installed from `ai-service\requirements.txt`; no database migration is needed.
- Admin AI tags: administrators can request local CLIP suggestions for an uploaded image, review the relative match scores, and choose up to 8 tags to save. These tag suggestions are not calibrated confidence scores. Tag suggestions use the existing `tags` and `painting_tags` tables; the image is sent only to the local Flask service, not an external vision API. The seeded catalogue has already been tagged with this pipeline. To tag new or untagged paintings in bulk, run `npm.cmd run tag:catalogue` from `server` while Flask is running; add `-- --dry-run` to preview, `-- --limit=5` to process a subset, or `-- --force` to replace existing AI tags.

To grant administrator access, first register your account, then run this from a terminal:

```powershell
cd server
npm.cmd run admin:promote -- your-email@example.com
```

For password-reset emails, configure the SMTP host, port, user, password, and sender in the root `.env`. Without SMTP configured, the reset-request endpoint returns a clear configuration error.

## Health endpoints

- Frontend: `http://127.0.0.1:5173`
- Express: `http://127.0.0.1:3000/health` (checks the database and Flask service)
- Flask: `http://127.0.0.1:5000/health` (checks Neon using `AI_DATABASE_URL`)

An unhealthy response includes each dependency's status. Check that the services are running and that the pooled, AI read-only, and direct migration Neon URLs are valid if a dependency is reported as unavailable.

## Database

Migrations in `db/migrations` are the source of truth. They enable pgvector and create users, artists, paintings, tags, painting tags, favorites, views, events, chat sessions, messages, uploads, collections, and collection paintings. Sprint 4 indexes recent user views; Sprint 5 indexes anonymous event IDs to support consent withdrawal. Sprint 8 uses the existing tags tables and needs no migration. Run `npm.cmd run migrate:up` from `server` after pulling schema changes. The seed command imports 30 public-domain artworks and stores the corresponding image bytes in Neon.

Neon connection strings and all other secrets belong only in the untracked root `.env` file. Use the pooled connection URL for both application roles. The Node API uses the owner/application role; Flask should use a separate read-only role.

## Sprint 1 scope

Sprint 1 provides the service skeletons, health checks, Neon schema, sample seed data, environment template, and initial theme variables. Sprint 2 adds authentication, a paginated gallery, admin painting CRUD, and local image uploads. Sprint 3 adds detail pages, faceted filters, favourites, and PDF/Word exports. Sprint 4 adds natural-language search and a personal dashboard. Sprint 5 adds explainable recommendations, personal insights, consent-based analytics, and administrator trends. Sprint 6 adds the catalogue-grounded chatbot with a rule-based Flask service and Express fallback. Sprint 7 adds safe image uploads and catalogue-colour similarity analysis. Sprint 8 adds local CLIP tag suggestions and admin review. The final pass applies CLIP tags to the seeded catalogue, persists AI-curated collections, fixes administrator role loading, and adds the walkthrough video and final source package.

## Submission documentation and evaluation

- [Project report](docs/project-report.md), [assumptions](docs/assumptions.md), [ER diagram](docs/er-diagram.svg), [data-flow diagram](docs/artmind-dataflow.svg), and [user-flow diagram](docs/artmind-user-flow.svg).
- [ReadMe.doc assumptions document](docs/ReadMe.doc), [backup and restore guide](docs/backup-restore.md), [submission checklist](docs/submission-checklist.md), and [status-report template](docs/status-report-template.md).
- [Demo walkthrough video](docs/demo/ArtMind_Demo_Walkthrough.mp4) and the [captured screenshots](docs/demo/screenshots). The video is a silent screenshot walkthrough assembled from the live site, not a continuous screen recording; see [docs/demo/README.md](docs/demo/README.md) for scene details and recording limitations.
- [Figma UI/UX frames](https://www.figma.com/design/sERU1AFmlYTVMXQxSyovu7/Untitled?node-id=0-1&p=f&t=o70YwzsVOrcXKfZP-0) (five frames; prototype connections still need review in Figma with editor access). Local design evidence: [design/figma-link.txt](design/figma-link.txt), [design/figma-review.md](design/figma-review.md), [design/theme.css](design/theme.css), and exported UI screenshots in [design/figma](design/figma/).
- Search test cases and saved evidence: `docs/test-data/search-queries.json` and `docs/evaluation/search-evaluation.json`.
- Recognition evaluation and saved predictions/confusion matrices: `docs/evaluation/recognition-evaluation.json`.

With the Express API and seeded database running, run the structured search evaluation from `server`:

```powershell
node .\scripts\evaluate-search.js
```

With the Express API, Flask AI service, and seeded catalogue running, run the recognition evaluation:

```powershell
node .\scripts\evaluate-recognition.js
```

The recognition run sends public seeded catalogue images only to the local Flask service, may take several minutes, and overwrites its saved evaluation JSON. Both reports describe their limitations; neither replaces human relevance rating or a separate held-out image test set.

## Final local verification

The final pass was checked against the running local stack on 13 December 2026:

- Express, Flask, and Vite health checks returned HTTP 200.
- The persisted collection service produced six collections (`Baroque`, `Flower`, `Impressionism`, `Landscape`, `Realism`, and `Religious`), and the signed-in dashboard rendered them.
- All 30 seeded paintings received CLIP-derived AI tags; the gallery and detail pages return and display them.
- Image recognition returned a category, five dominant colours, style candidates, and palette-similar paintings through the browser.
- The catalogue assistant answered a landscape/mountain query with three matching paintings.
- Administrator analytics loaded after fixing `requireAuth` to load the user's role, so `requireAdmin` no longer rejects valid administrators.
- Screenshots of the live pages are saved in `docs/demo/screenshots` and assembled into the walkthrough video.
- Performance: Lighthouse on the production build scored 97 performance, 96 accessibility, 96 best practices, and 91 SEO, with 1.7 s LCP and 0.05 CLS on simulated mobile 4G.
- Load: 50/50 concurrent requests returned HTTP 200 after the database pool was resized; API p95 latency is recorded in [evaluation/performance](evaluation/performance/performance-report.md), including ~5 s CPU AI responses for chat and recognition.
- Security: 14/14 header, auth, authorization, SQL-injection, XSS, lockout, upload, dependency-audit, and AI-failure checks passed; see [evaluation/security](evaluation/security/security-report.md).
- OWASP ZAP 2.17.1: spider and active scans completed on the production client preview and the live API. No actionable API findings; one accepted Medium CSP `style-src 'unsafe-inline'` warning and one false-positive timestamp alert on the client; no XSS, SQL injection, or auth-bypass alerts. Reports are in [evaluation/security/zap](evaluation/security/zap/zap-report.html).
- Cross-browser/responsive matrix: 57/57 checks passed in Chromium, Firefox, and WebKit at desktop, tablet, and mobile viewports with no page errors or horizontal overflow; see [evaluation/responsive/matrix.md](evaluation/responsive/matrix.md).
- Database dump/restore: full dump restored into a temporary Neon database; 16/16 table row counts matched, then the temporary database and dump were deleted; see [evaluation/backup/restore-verification.md](evaluation/backup/restore-verification.md).
- Clean extraction (13 December 2026, previous ZIP build): a fresh extraction of the submission ZIP installed all dependencies, built the client, passed 18/18 server and 9/9 AI tests, and served healthy Flask/Express instances with live data; see [evaluation/clean-install/clean-install-report.md](evaluation/clean-install/clean-install-report.md). The ZIP was rebuilt on 14 March 2026; rebuilt-ZIP contents were re-verified and the clean-extracted server test suite was re-run.
- Exports: automated route tests plus a live local API matrix exported all 30 seeded paintings as both PDF and Word (60/60 HTTP 200, valid signatures, safe Unicode filenames); see [evaluation/exports/export-matrix.md](evaluation/exports/export-matrix.md).
- Human ratings (documented single-evaluator review): search mean relevance 2.80/3, recommendation Precision@10 1.00 guest / 0.70 user A / 0.60 user B, chatbot mean 4.80/5. See [search](evaluation/search-evaluation/search-results-report.md), [recommendations](evaluation/recommendations/precision-at-10.md), and [chatbot](evaluation/chatbot/chatbot-evaluation.md).

Not covered by this pass: independent multi-evaluator human panels, a held-out human-verified recognition test set, physical tablet/device testing (the matrix uses emulated viewports), and user-task testing with representative participants. Remaining external items are tracked in the [submission checklist](docs/submission-checklist.md).
