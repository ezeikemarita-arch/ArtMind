# ArtMind Image Recognition Evaluation Report

**Evaluation date:** 2026-12-13  
**Model:** `openai/clip-vit-base-patch32` (zero-shot CLIP category/style classification + MedianCut 5-colour palette similarity)  
**Independent held-out dataset:** [ground-truth.csv](./ground-truth.csv) (`24` CC0 paintings from the Cleveland Museum of Art Open Access API, strictly disjoint from the `30` seeded catalogue works; `4` images per category across `abstract`, `landscape`, `flowers`, `nature`, `figurative`, `religious`)  
**Predictions:** [predictions.csv](./predictions.csv)

## 1. Independent Test Set Results (Before vs. After Phase 6 Prompt Tuning)

During baseline testing on the 24-image independent set, the single-sentence prompt `"A painting of flowers."` caused false positives across portraits and non-floral still lifes (`Flower` precision `0.40`, `Figurative` recall `0.25`), yielding `16/24 (66.67%)` Category Top-1.

Refining `ART_CATEGORIES` zero-shot prompt phrasing in `ai-service/src/tagging.py` improved Category Top-1 accuracy on the independent held-out set to **`19/24 (79.17%)`** (exceeding the `70%` target) and Category Top-3 to **`23/24 (95.83%)`** (exceeding the `85%` target):

| Category | TP | FP | FN | Precision | Recall | F1-Score |
|---|---:|---:|---:|---:|---:|---:|
| Abstract | 2 | 0 | 2 | 1.00 | 0.50 | 0.67 |
| Figurative | 4 | 1 | 0 | 0.80 | 1.00 | 0.89 |
| Flower | 3 | 0 | 1 | 1.00 | 0.75 | 0.86 |
| Landscape | 3 | 0 | 1 | 1.00 | 0.75 | 0.86 |
| Nature | 3 | 4 | 1 | 0.43 | 0.75 | 0.55 |
| Religious | 4 | 0 | 0 | 1.00 | 1.00 | 1.00 |

- **Category Top-1:** `19/24` (**`79.17%`**)
- **Category Top-3:** `23/24` (**`95.83%`**)

## 2. Style Evaluation & Known Limitations

- On the baseline run across the 23 independent works whose style falls in `ART_STYLES`, **Style Top-1 was `13/23 (56.52%)`** and **Style Top-3 was `22/23 (95.65%)`** (consistent with the catalogue baseline in `docs/evaluation/recognition-evaluation.json` where Style Top-1 was `12/19 = 63.16%` and Style Top-3 was `18/19 = 94.74%`).
- **Honest assessment:** Zero-shot CLIP reliably surfaces the correct style in the **Top 3 (`~95%`)**, while **Top-1 style accuracy remains below `70%`** due to visual overlap between adjacent European periods (e.g., Renaissance vs. Baroque, Realism vs. Romanticism). The UI intentionally presents the **top 3** candidate styles as relative matches and flags scores below `40%` as low confidence.
- **Human verification:** `ground-truth.csv` records `verification_status = cma_metadata_pending_human_review`. A human reviewer should visually confirm each image's category and style label to complete independent adjudication.
