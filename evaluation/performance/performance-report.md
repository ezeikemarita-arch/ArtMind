# ArtMind Performance & Load Testing Report

**Evaluation date:** 2026-12-13  
**Artifacts:**
- Lighthouse production build reports: [gallery-prod.report.json](./lighthouse/gallery-prod.report.json), [gallery-prod.report.html](./lighthouse/gallery-prod.report.html)
- API/AI latency measurements: [latency-report.csv](./api-latency/latency-report.csv)
- 50-user load test summary: [load-test-results.json](./load-testing/load-test-results.json)

## 1. Google Lighthouse (Production Build `vite preview`, Simulated Mobile 4G)

| Metric / Category | Measured Score | PRD Target | Status |
|---|---:|---:|---|
| Performance | **97 / 100** | ≥ 85 | Met |
| Accessibility | **96 / 100** | ≥ 90 | Met |
| Best Practices | **96 / 100** | — | Met |
| SEO | **91 / 100** | — | Met |
| First Contentful Paint (FCP) | **1.7 s** | — | Met |
| Largest Contentful Paint (4G LCP) | **1.7 s** | < 3.0 s | Met |
| Total Blocking Time (TBT) | **130 ms** | — | Met |
| Cumulative Layout Shift (CLS) | **0.05** | — | Met |
| Speed Index | **2.8 s** | — | Met |

## 2. API & AI Endpoint Latency

Measured after Phase 6 pool and connection optimizations:

| Endpoint | Type | Samples | Avg (ms) | P50 (ms) | P95 (ms) | Error Rate |
|---|---|---:|---:|---:|---:|---:|
| `GET /api/paintings` | API | 8 | 622.4 | 599.2 | 716.0 | 0.0% |
| `GET /api/paintings/facets` | API | 8 | 675.8 | 305.5 | 3263.0 | 0.0% |
| `POST /api/search/parse` | API | 8 | 275.9 | 268.2 | 310.0 | 0.0% |
| `GET /api/recommendations` | API | 8 | 325.2 | 308.6 | 497.0 | 0.0% |
| `POST /api/paintings/:id/summary` (cached) | AI | 3 | 327.1 | 309.7 | 416.2 | 0.0% |
| `POST /api/recognition` (CLIP + palette) | AI | 3 | 4703.2 | 4620.8 | 5113.8 | 0.0% |
| `POST /api/chat` | AI | 5 | 4922.8 | 4921.2 | 5176.0 | 0.0% |

*Note:* Cold-start uncached `POST /api/paintings/:id/summary` on first Flan-T5-small load took >30 s on CPU; subsequent cached requests respond in ~327 ms. Remote TLS round-trips to cloud Neon PostgreSQL add ~250–300 ms per DB query from this local machine.

## 3. 50-User Concurrent Load Test

- **Before Phase 6 (`max: 5, connectionTimeoutMillis: 5000`):** `25` HTTP 200 / `25` HTTP 500 (50% pool timeout failures).
- **After Phase 6 (`max: 15, connectionTimeoutMillis: 15000, keepAlive: true`):**
  - **Concurrent users:** `50`
  - **Total requests:** `50` (`GET /api/paintings`, `/api/paintings/facets`, `/api/recommendations`)
  - **Success rate:** **`50 / 50 (100% HTTP 200, 0% errors)`**
  - **Wall time:** `6.347 s` (`7.88 req/s`)
  - **Latency:** `avg = 4003.3 ms`, `p50 = 4042.3 ms`, `p95 = 5298.3 ms`, `max = 6294.7 ms`
  - *Note:* Express configures a global rate limit of `100 requests/minute/IP` (`server/src/app.js`), so sustained tests above 100 req/min from a single local IP will intentionally trigger HTTP `429`.
