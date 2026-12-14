import { chromium, firefox, webkit } from "playwright";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.ARTMIND_BASE_URL || "http://127.0.0.1:5173";
const API = process.env.ARTMIND_API_URL || "http://127.0.0.1:3000";
const EMAIL = process.env.ARTMIND_EVAL_EMAIL || "";
const PASSWORD = process.env.ARTMIND_EVAL_PASSWORD || "";
const DETAIL_ID =
  process.env.ARTMIND_DETAIL_ID || "7e4af676-4d0c-40b4-853e-1a87f3c025dd";

const engines = { chromium, firefox, webkit };
const viewports = {
  desktop: { width: 1440, height: 900 },
  tablet: { width: 834, height: 1112 },
  mobile: { width: 390, height: 844 },
};

const pages = [
  { name: "home", path: "/", waitFor: 'a[href^="/paintings/"]' },
  { name: "explore", path: "/explore", waitFor: "main" },
  { name: "detail", path: `/paintings/${DETAIL_ID}`, waitFor: "h1" },
  { name: "recognize", path: "/recognize", waitFor: "main" },
  { name: "dashboard", path: "/dashboard", waitFor: "main", auth: true },
  { name: "favorites", path: "/favorites", waitFor: "main", auth: true },
  { name: "admin-analytics", path: "/admin/analytics", waitFor: "main", auth: true, desktopOnly: true },
];

function parseSessionCookie(setCookie) {
  if (!setCookie) return null;
  const match = /artmind_session=([^;]+)/.exec(setCookie);
  return match ? match[1] : null;
}

async function authenticate() {
  if (!EMAIL || !PASSWORD) return null;
  const response = await fetch(`${API}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  if (!response.ok) {
    throw new Error(`Evaluation login failed with HTTP ${response.status}`);
  }
  const raw = response.headers.getSetCookie?.().join("; ") || response.headers.get("set-cookie");
  const token = parseSessionCookie(raw);
  if (!token) throw new Error("Evaluation login returned no session cookie");
  return token;
}

async function runVisit(browser, engine, viewportName, viewport, target, token, results) {
  const context = await browser.newContext({
    viewport,
    ignoreHTTPSErrors: true,
    locale: "en-GB",
  });
  if (token) {
    await context.addCookies([
      { name: "artmind_session", value: token, domain: "127.0.0.1", path: "/", httpOnly: true, sameSite: "Lax" },
    ]);
  }
  const page = await context.newPage();
  const pageErrors = [];
  const consoleErrors = [];
  page.on("pageerror", (error) => pageErrors.push(String(error)));
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    const text = message.text();
    if (/favicon|ResizeObserver loop|net::ERR_ABORTED/.test(text)) return;
    consoleErrors.push(text);
  });

  const started = Date.now();
  let status = 0;
  let waitOk = false;
  let overflow = 0;
  let title = "";
  const key = `${engine}-${viewportName}-${target.name}`;
  try {
    const response = await page.goto(`${BASE}${target.path}`, {
      waitUntil: "domcontentloaded",
      timeout: 60000,
    });
    status = response?.status() ?? 0;
    await page.waitForTimeout(5000);
    waitOk = await page
      .locator(target.waitFor)
      .first()
      .isVisible({ timeout: 15000 })
      .catch(() => false);
    overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    title = await page.title();
    await fs.mkdir(path.join(HERE, "screenshots"), { recursive: true });
    await page.screenshot({
      path: path.join(HERE, "screenshots", `${key}.jpg`),
      type: "jpeg",
      quality: 82,
      fullPage: false,
    });
  } catch (error) {
    pageErrors.push(`visit failed: ${String(error)}`);
  }

  results.push({
    engine,
    viewport: viewportName,
    page: target.name,
    status,
    waitOk,
    overflowPx: overflow,
    title,
    durationMs: Date.now() - started,
    pageErrors,
    consoleErrors,
  });
  await context.close();
}

const results = [];
const token = await authenticate().catch((error) => {
  console.error(`Authentication skipped: ${error.message}`);
  return null;
});

for (const [engineName, engine] of Object.entries(engines)) {
  const browser = await engine.launch({ headless: true });
  try {
    for (const [viewportName, viewport] of Object.entries(viewports)) {
      for (const target of pages) {
        if (target.desktopOnly && viewportName !== "desktop") continue;
        if (target.auth && !token) continue;
        console.log(`${engineName} ${viewportName} ${target.name}`);
        await runVisit(browser, engineName, viewportName, viewport, target, token, results);
      }
    }
  } finally {
    await browser.close();
  }
}

const failures = results.filter(
  (row) =>
    row.status !== 200 ||
    !row.waitOk ||
    row.overflowPx > 2 ||
    row.pageErrors.length > 0 ||
    row.consoleErrors.length > 0,
);

await fs.writeFile(path.join(HERE, "results.json"), JSON.stringify({ generatedAt: new Date().toISOString(), base: BASE, results, failures }, null, 2));

const lines = [
  "# Cross-browser and responsive smoke matrix",
  "",
  `Generated: ${new Date().toISOString()}`,
  `Base URL: ${BASE}`,
  "",
  "| Engine | Viewport | Page | HTTP | Key content | Overflow (px) | Page errors | Console errors |",
  "|---|---|---|---:|---|---:|---:|---:|",
  ...results.map(
    (row) =>
      `| ${row.engine} | ${row.viewport} | ${row.page} | ${row.status} | ${row.waitOk ? "yes" : "no"} | ${row.overflowPx} | ${row.pageErrors.length} | ${row.consoleErrors.length} |`,
  ),
  "",
  `Checks: ${results.length}; failures: ${failures.length}.`,
  "",
  failures.length
    ? "## Failures\n\n" +
      failures
        .map(
          (row) =>
            `- ${row.engine}/${row.viewport}/${row.page}: status ${row.status}, key content ${row.waitOk}, overflow ${row.overflowPx}px, errors ${row.pageErrors.concat(row.consoleErrors).join(" | ") || "none"}`,
        )
        .join("\n")
    : "All combinations returned HTTP 200, rendered key content, had no page/console errors, and had no horizontal overflow above 2px.",
];
await fs.writeFile(path.join(HERE, "matrix.md"), lines.join("\n"));

console.log(`Checks: ${results.length}; failures: ${failures.length}`);
if (failures.length) process.exitCode = 1;
