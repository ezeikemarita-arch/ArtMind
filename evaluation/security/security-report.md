# ArtMind Security, Reliability & Failure-Injection Report

**Evaluation date:** 2026-12-13  
**Detailed test log:** [security-and-failure-tests.csv](./security-and-failure-tests.csv)  
**Dependency audits:** [server-npm-audit.json](./server-npm-audit.json), [client-npm-audit.json](./client-npm-audit.json)

## 1. Security & Failure-Injection Results (`14/14` Automated Checks Passed)

| ID | Category | Check | Result |
|---|---|---|---|
| S01 | Headers | `helmet` sets `X-Content-Type-Options: nosniff` | PASS |
| S02 | Headers | `helmet` sets `X-Frame-Options: SAMEORIGIN` | PASS |
| S03 | AuthZ | Unauthenticated `GET /api/dashboard` blocked (`401`) | PASS |
| S04 | AuthZ | Non-admin user blocked from `GET /api/analytics/admin` (`403`) | PASS |
| S05 | AuthZ | Non-admin user blocked from `POST /api/admin/paintings` (`403`) | PASS |
| S06 | SQLi | Parameterized gallery query neutralizes `' OR 1=1 --` (`200`, 0 rows) | PASS |
| S07 | XSS | Search parser strips `<script>` HTML tags cleanly (fixed in Phase 6) | PASS |
| S08 | Auth Security | Account locks on 6th attempt after 5 failed passwords (`429`) | PASS |
| F01 | Upload Security | Disguised `.jpg` with `MZ` header rejected (`400`) | PASS |
| F02 | Upload Security | Empty 0-byte image upload rejected (`400`) | PASS |
| F03 | Upload Security | Oversized >5 MB image upload rejected (`413`) | PASS |
| F04 | AI Failure | `/health` reports `503 degraded` when Flask AI service is down | PASS |
| F05 | AI Failure | `/api/chat` falls back to Express catalogue search when Flask is down (`200`) | PASS |
| F06 | AI Failure | `/api/recognition` returns clean `503` without crashing when Flask is down | PASS |

## 2. Dependency Vulnerability Audit (`npm audit --omit=dev`)

- **Express server:** `0` vulnerabilities (`critical: 0, high: 0, moderate: 0, low: 0`)
- **React client:** `0` vulnerabilities (`critical: 0, high: 0, moderate: 0, low: 0`)

## 3. OWASP ZAP Spider and Active Scan (ZAP 2.17.1)

The ZAP daemon ran in headless mode against the production preview of the React client (`http://127.0.0.1:5173/`) and the live Express catalogue endpoint (`http://127.0.0.1:3000/api/paintings?limit=10`). The spider and active scan both reached 100% on each target.

- **Artifacts:** [zap-report.html](./zap/zap-report.html), [zap-report.json](./zap/zap-report.json), [scan-summary.json](./zap/scan-summary.json)
- **API target:** no actionable findings; the only alert is the informational User-Agent fuzzer check, which reports response variation rather than a vulnerability.
- **Client target:** Medium `CSP: style-src unsafe-inline` (CWE-693), Low `Timestamp Disclosure - Unix` (CWE-497), and the informational Modern Web Application alert.
- **Accepted risk, inline styles:** React sets a small number of inline `style` attributes (for example the zoom cursor and progress widths), which require `style-src 'unsafe-inline'`. `script-src` remains `'self'` without `unsafe-inline` in the production build, so the more dangerous script injection case is closed. `img-src` additionally allows the Unsplash CDN used by the Explore page; no external script or connect origin is allowed.
- **False positive:** the Unix-timestamp alert matches a numeric constant inside the minified JavaScript bundle, not a server-generated timestamp.
- **CSP hardening applied after the first scan:** the Vite preview now serves `X-Content-Type-Options`, `X-Frame-Options`, and a CSP with `script-src 'self'`; the Express app returns a JSON `404` with helmet's default CSP for unknown routes. The rescan above reflects those changes.

The final scans found no XSS, SQL injection, path traversal, authentication bypass, or remote-code-execution alerts. The ZAP scan complements, but does not replace, the 14 targeted checks above.

