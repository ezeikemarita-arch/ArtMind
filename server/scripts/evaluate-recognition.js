import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const apiBaseUrl = (process.env.ARTMIND_API_BASE_URL || "http://127.0.0.1:3000")
  .replace(/\/+$/, "");
const aiServiceUrl = (process.env.ARTMIND_AI_BASE_URL || "http://127.0.0.1:5000")
  .replace(/\/+$/, "");
const outputPath = fileURLToPath(
  new URL("../../docs/evaluation/recognition-evaluation.json", import.meta.url),
);
const supportedCategories = new Set([
  "Abstract",
  "Landscape",
  "Flower",
  "Nature",
  "Figurative",
  "Religious",
]);
const supportedStyles = new Set([
  "Impressionism",
  "Abstract",
  "Realism",
  "Expressionism",
  "Folk Art",
  "Cubism",
  "Surrealism",
  "Baroque",
  "Renaissance",
  "Romanticism",
  "Post-Impressionism",
  "Pop Art",
]);

const catalogueResponse = await fetch(`${apiBaseUrl}/api/paintings?page=1&limit=50`);
if (!catalogueResponse.ok) {
  throw new Error(`Catalogue request failed with HTTP ${catalogueResponse.status}.`);
}
const catalogue = await catalogueResponse.json();
const paintings = catalogue.items.filter(
  (painting) => supportedCategories.has(painting.category),
);
const results = [];

for (const [index, painting] of paintings.entries()) {
  const imageResponse = await fetch(
    `${apiBaseUrl}/api/paintings/${encodeURIComponent(painting.id)}/image`,
  );
  if (!imageResponse.ok) {
    throw new Error(`Could not load catalogue image for evaluation case ${index + 1}.`);
  }
  const imageBytes = await imageResponse.arrayBuffer();
  const recognitionResponse = await fetch(`${aiServiceUrl}/recognize`, {
    method: "POST",
    headers: { "Content-Type": imageResponse.headers.get("content-type") },
    body: imageBytes,
    signal: AbortSignal.timeout(180000),
  });
  const recognition = await recognitionResponse.json();
  if (!recognitionResponse.ok) {
    throw new Error(
      `Recognition failed for evaluation case ${index + 1}: ${recognition.error || recognitionResponse.status}.`,
    );
  }
  if (
    !Array.isArray(recognition.topCategories)
    || !recognition.topCategories.length
    || !Array.isArray(recognition.topStyles)
  ) {
    throw new Error(`Recognition response for evaluation case ${index + 1} is incomplete.`);
  }

  const styleEvaluated = supportedStyles.has(painting.style);
  results.push({
    case: index + 1,
    paintingId: painting.id,
    title: painting.title,
    expectedCategory: painting.category,
    predictedCategory: recognition.category,
    topCategories: recognition.topCategories.map((candidate) => candidate.category),
    categoryTop1Match: recognition.category === painting.category,
    categoryTop3Match: recognition.topCategories.some(
      (candidate) => candidate.category === painting.category,
    ),
    styleEvaluated,
    ...(styleEvaluated
      ? {
        expectedStyle: painting.style,
        topStyles: recognition.topStyles.map((candidate) => candidate.style),
        styleTop1Match: recognition.topStyles[0]?.style === painting.style,
        styleTop3Match: recognition.topStyles.some(
          (candidate) => candidate.style === painting.style,
        ),
      }
      : {}),
  });
  console.error(`Evaluated catalogue image ${index + 1} of ${paintings.length}.`);
}

const categoryTop1Matches = results.filter((result) => result.categoryTop1Match).length;
const categoryTop3Matches = results.filter((result) => result.categoryTop3Match).length;
const styleResults = results.filter((result) => result.styleEvaluated);
const styleTop1Matches = styleResults.filter((result) => result.styleTop1Match).length;
const styleTop3Matches = styleResults.filter((result) => result.styleTop3Match).length;
const categoryTop1Rate = results.length ? categoryTop1Matches / results.length : 0;
const categoryTop3Rate = results.length ? categoryTop3Matches / results.length : 0;
const styleTop1Rate = styleResults.length ? styleTop1Matches / styleResults.length : 0;
const styleTop3Rate = styleResults.length ? styleTop3Matches / styleResults.length : 0;
const categoryLabels = [...supportedCategories];
const styleLabels = [...supportedStyles].sort();
const categoryConfusionMatrix = Object.fromEntries(
  categoryLabels.map((label) => [
    label,
    Object.fromEntries(categoryLabels.map((predicted) => [predicted, 0])),
  ]),
);
const styleConfusionMatrix = Object.fromEntries(
  styleLabels.map((label) => [
    label,
    Object.fromEntries([...styleLabels, "Other"].map((predicted) => [predicted, 0])),
  ]),
);
for (const result of results) {
  categoryConfusionMatrix[result.expectedCategory][result.predictedCategory] += 1;
}
for (const result of styleResults) {
  const predictedStyle = result.topStyles[0];
  styleConfusionMatrix[result.expectedStyle][
    styleLabels.includes(predictedStyle) ? predictedStyle : "Other"
  ] += 1;
}
const report = {
  runAt: new Date().toISOString(),
  dataset: "Current seeded ArtMind catalogue; labels are the application's stored category/style metadata.",
  categorySamples: results.length,
  categoryTop1Matches,
  categoryTop1Accuracy: Number(categoryTop1Rate.toFixed(4)),
  categoryTop1Target70PercentMet: categoryTop1Rate >= 0.7,
  categoryTop3Matches,
  categoryTop3Accuracy: Number(categoryTop3Rate.toFixed(4)),
  categoryTop3Target85PercentMet: categoryTop3Rate >= 0.85,
  categoryConfusionMatrix,
  supportedStyleSamples: styleResults.length,
  styleTop1Matches,
  styleTop1Accuracy: styleResults.length
    ? Number(styleTop1Rate.toFixed(4))
    : null,
  styleTop1Target70PercentMet: styleTop1Rate >= 0.7,
  styleTop3Matches,
  styleTop3Accuracy: styleResults.length
    ? Number(styleTop3Rate.toFixed(4))
    : null,
  styleTop3Target85PercentMet: styleTop3Rate >= 0.85,
  styleConfusionMatrix,
  results,
  limitations: [
    "This small catalogue sample is not an independent held-out dataset.",
    "Category and style labels are the application's stored metadata, not an external adjudicated benchmark.",
    "Relative CLIP match scores are not calibrated probabilities.",
  ],
};

await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
console.log(JSON.stringify(report, null, 2));
if (!results.length) process.exitCode = 1;
