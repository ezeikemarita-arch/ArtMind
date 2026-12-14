# ArtMind 30-Query Intelligent Search Evaluation Report

**Evaluation date:** 2026-12-13  
**Endpoint tested:** `POST /api/search/parse` + `GET /api/paintings?limit=10`  
**Query set:** [search-queries.csv](./search-queries.csv) (30 queries across categories, styles, mediums, surfaces, colours, colour groups, subjects, typos, negation/contradiction, artist lookup, and ambiguous queries)  
**Detailed results & human rating sheet:** [human-ratings.csv](./human-ratings.csv)

## 1. Automated Baseline vs. Post-Fix Summary

During initial baseline testing, several natural-language intent gaps were discovered in `server/src/routes/search.js` and `server/src/routes/paintings.js`:

1. **Colour groups (`warm colours`, `cool colours`)** were left as literal text `q="warm"`, returning 0 matches.
2. **Plural/synonym subject nouns (`mountains`, `coastal`, `sunset`, `pictures`)** failed literal substring matching against catalogue records (e.g., `View of Schroon Mountain`, `Seascape`, `Twilight in the Wilderness`).
3. **Strict `red` colour threshold** matched dark brown/sepia tones (`27/30` paintings) instead of true red palettes.
4. **Filler/connective words (`pictures`, `or`, `but`, `wall`, `something`, `nice`, `masters`)** leaked into `q` text searches.

After fixing these in Phase 6 (`search.js` and `paintings.js`):

- **Existing 30-case structured consistency suite (`server/scripts/evaluate-search.js`):** 30/30 parser passes (`100%`), 29/29 positive first-result matches (`100%`), 1/1 no-result suggestion match (`100%`).
- **New 30-query NL relevance set (`search-queries.csv`):**
  - `Q07` (*Show paintings with warm colours*): `0` → `15` exact matches (`red`/`orange`/`yellow`/`gold` expansion).
  - `Q08` (*Find paintings of mountains*): `0` → `1` exact match (*View of Schroon Mountain, Essex County, New York, After a Storm*).
  - `Q10` (*Find paintings with sunset themes*): `0` → `1` exact match (*Twilight in the Wilderness*).
  - `Q19` (*Show me floral pictures*): `0` → `5` Flower matches.
  - `Q22` (*Find seascape or coastal paintings*): `0` → `1` exact match (*Seascape*).
  - `Q24` (*Show red paintings*): `27` (over-broad browns) → `4` true red-palette matches.
  - `Q27` (*Show abstract but not abstract paintings*): returns clean HTTP 400 contradiction guidance instead of searching `q="but"`.
  - `Q29` (*Paintings by Claude Monet or Impressionist masters*): `0` → `2` Claude Monet matches.
  - `Q30` (*Show me something nice for my wall*): returns clean HTTP 400 refinement guidance.
  - Queries with no exact seed match (`Q04` modern landscape, `Q06` watercolour flower, `Q18` modern abstract blue, `Q23` green landscape, `Q26` watercolur landscape) return `0` exact matches with relaxed-filter suggestions (`relaxed_suggestions` populated). Note: `Q04`, `Q06`, `Q23`, and `Q26` reflect the 30-item seed catalogue lacking Watercolour medium, Modernism landscapes, and green-threshold landscapes.

## 2. Human Relevance Scoring & Precision@10 (Completed)

Scoring was completed on 13 December 2026 against the recorded result lists. One evaluator (the project assistant) inspected each query, its parsed filters, exact results, and relaxed suggestions. Scale: `3` = highly relevant, `2` = relevant, `1` = partially relevant, `0` = irrelevant. A result counted as relevant when it satisfied the query's primary intent (category, style, medium, colour, or subject); relaxed suggestions count when the exact filters do not exist in the seed. This is a documented single-evaluator review, not an independent human panel.

| Measure | Result |
|---|---:|
| Queries scored ≥2 | 30/30 |
| Result-returning queries with a relevant first item | 28/28 |
| Mean query relevance | 2.80 / 3 |
| Mean Precision@10 (28 result queries) | 0.379 |
| Refusal queries correctly guided (Q27, Q30) | 2/2 |

Precision@10 is low by construction because the 30-item catalogue often contains only one to five genuine matches; the PRD's "relevant first result" target is met at 28/28. `Q28` scored 2 because exclusion queries are unsupported (the response warns) and 7 of 10 top results respected the implied non-religious intent. Row-level scores and comments are in [human-ratings.csv](./human-ratings.csv).
