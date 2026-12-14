import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const apiBaseUrl = (process.env.ARTMIND_API_BASE_URL || "http://127.0.0.1:3000")
  .replace(/\/+$/, "");
const datasetPath = fileURLToPath(
  new URL("../../docs/test-data/search-queries.json", import.meta.url),
);
const outputPath = fileURLToPath(
  new URL("../../docs/evaluation/search-evaluation.json", import.meta.url),
);
const dataset = JSON.parse(await readFile(datasetPath, "utf8"));
const results = [];

for (const testCase of dataset.cases) {
  const parseResponse = await fetch(`${apiBaseUrl}/api/search/parse`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query: testCase.query }),
  });
  const parsed = await parseResponse.json();
  const actualFilters = Object.fromEntries(
    Object.entries(parsed.filters || {})
      .filter(([, values]) => values.length)
      .map(([key, values]) => [key, [...values].sort()]),
  );
  const expectedFilters = Object.fromEntries(
    Object.entries(testCase.expectedFilters)
      .map(([key, values]) => [key, [...values].sort()]),
  );
  const parserMatch = parseResponse.ok
    && JSON.stringify(actualFilters) === JSON.stringify(expectedFilters);
  const correctionMatch = testCase.expectedCorrection
    ? JSON.stringify(parsed.corrections) === JSON.stringify([testCase.expectedCorrection])
    : true;

  let firstResult = null;
  let firstSuggestion = null;
  let firstResultMatch = false;
  let suggestionMatch = false;
  let noResultMatch = false;
  if (parserMatch && correctionMatch) {
    const parameters = new URLSearchParams({ page: "1", limit: "1" });
    if (parsed.text) parameters.set("q", parsed.text);
    for (const [field, values] of Object.entries(parsed.filters)) {
      for (const value of values) parameters.append(field, value);
    }

    const searchResponse = await fetch(`${apiBaseUrl}/api/paintings?${parameters}`);
    const searchResult = await searchResponse.json();
    firstResult = searchResult.items?.[0] || null;
    firstSuggestion = searchResult.suggestions?.[0] || null;
    noResultMatch = testCase.expectedNoResults
      ? searchResponse.ok && searchResult.items.length === 0
      : false;
    firstResultMatch = Boolean(
      firstResult
      && Object.entries(testCase.expectedFirstResult || {}).every(
        ([field, value]) => firstResult[field] === value,
      ),
    );
    suggestionMatch = Boolean(
      firstSuggestion
      && Object.entries(testCase.expectedSuggestion || {}).every(
        ([field, value]) => firstSuggestion[field] === value,
      ),
    );
  }

  results.push({
    id: testCase.id,
    parserMatch,
    correctionMatch,
    firstResultMatch,
    suggestionMatch,
    noResultMatch,
    title: firstResult?.title || null,
    suggestionTitle: firstSuggestion?.title || null,
  });
}

const relevantCases = dataset.cases.filter((testCase) => testCase.expectedFirstResult);
const relevantCount = results.filter((result) => result.firstResultMatch).length;
const suggestionCases = dataset.cases.filter((testCase) => testCase.expectedSuggestion);
const suggestionCount = results.filter((result) => result.suggestionMatch).length;
const parserCount = results.filter((result) => result.parserMatch && result.correctionMatch).length;
const noResultCases = dataset.cases.filter((testCase) => testCase.expectedNoResults);
const noResultCount = results.filter((result) => result.noResultMatch).length;
const relevanceRate = relevantCases.length ? relevantCount / relevantCases.length : 0;
const report = {
  runAt: new Date().toISOString(),
  cases: dataset.cases.length,
  parserPasses: parserCount,
  firstResultCases: relevantCases.length,
  firstResultMatches: relevantCount,
  structuredFirstResultRate: Number(relevanceRate.toFixed(4)),
  suggestionCases: suggestionCases.length,
  suggestionMatches: suggestionCount,
  structuredCaseCoverageRate: Number(
    ((relevantCount + suggestionCount) / dataset.cases.length).toFixed(4),
  ),
  noResultCases: noResultCases.length,
  expectedNoResultPasses: noResultCount,
  results,
  note: "Structured filter consistency and relaxed-filter suggestion coverage; not a human-rated semantic relevance study.",
};

await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
console.log(JSON.stringify(report, null, 2));
if (
  parserCount !== dataset.cases.length
  || relevantCount / relevantCases.length < 0.8
  || suggestionCount !== suggestionCases.length
  || noResultCount !== noResultCases.length
) {
  process.exitCode = 1;
}
