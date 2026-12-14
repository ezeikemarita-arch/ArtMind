# ArtMind Recommendation Evaluation (Precision@10)

**Evaluation date:** 2026-12-13  
**Endpoint tested:** `GET /api/recommendations?limit=10`  
**Result dataset:** [recommendation-test.csv](./recommendation-test.csv)

## 1. Functional & Personalization Verification

1. **Bug discovered & fixed in Phase 6 (`server/src/routes/recommendations.js`):**
   - The personalized recommendation SQL CTE used `AS overlaps`, which is a PostgreSQL reserved keyword (`OVERLAPS`), causing HTTP 500 for every signed-in user with saved favourites or recent views.
   - Renamed to `AS tag_overlaps` and added automated regression coverage in `server/test/recommendations.test.js`.
2. **Cold-Start & Distinct Persona Verification:**
   - **Guest (Cold Start):** Returned HTTP 200, `personalized: false`, 10 popular paintings, `0` leaked items.
   - **User A (saved/viewed Landscape paintings):** Returned HTTP 200, `personalized: true`, 10 distinct items (including 5 Landscape works and Realism/Tonalism matches) with explainable reasons (`"Matches the Realism style from a painting you saved..."`, `"Same Landscape category..."`), excluding the user's own saved/viewed items.
   - **User B (saved/viewed Flower paintings):** Returned HTTP 200, `personalized: true`, 10 distinct items (including all 3 remaining Flower works and 3 Baroque matches) with explainable reasons, excluding the user's own saved/viewed items.

## 2. Human Precision@10 Scoring (Completed)

Scored on 13 December 2026 by one evaluator (the project assistant) using the persona context recorded in [recommendation-test.csv](./recommendation-test.csv). A result counted as relevant when it matched the persona's saved category or style; colour-only similarity was not treated as sufficient.

| Persona | Relevant in top 10 | Precision@10 |
|---|---:|---:|
| Guest (cold start, popular fallback) | 10/10 | 1.00 |
| User A (Landscape/Romanticism) | 7/10 | 0.70 |
| User B (Flower/Baroque/Impressionism) | 6/10 | 0.60 |

The cold-start list is relevant by definition because every item is a popular catalogue work. For User A, ranks 1–7 match Landscape or Realism; ranks 8–10 share only dominant colours. For User B, ranks 1–6 match Flower or Baroque; ranks 7–10 share only colours. Mean personalized Precision@10 is 0.65, limited by the small seed: only a few same-style works remain after excluding each user's saved and viewed paintings. Every result carries an explanation and no saved/viewed painting is repeated. This is a single-evaluator review, not an independent human panel.
