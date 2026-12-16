# ArtMind Status Report 2

## Report identity

- Report number: 2
- Course checkpoint / week: End of Week 6, after Sprint 6, as stated in the supplied project reporting plan. Centre confirmation is still required.
- Reporting period: Exact start and end dates are not yet confirmed. The team representative is unsure of the Week 6 dates; confirm the official reporting-period dates with the centre before submission.
- Team / Batch / Group: ACCPAI-Term 1 / 7228 A / Eprojects
- Members and roles: Ezeike Marita (group leader; coordinated team activities, assigned tasks, oversaw project development, monitored progress, and ensured timely completion of project deliverables); Bareeu Kehinde Salami (testing, gathering artwork information, contributing design and usability ideas).

## Progress summary

- Overall status: Not determinable for the Week 6 checkpoint from the supplied evidence. The project report describes the final implementation state and later verification, but does not provide a dated Sprint 4-6 progress log. Do not retrospectively label the Week 6 checkpoint as on track, at risk, or delayed without the sprint records.
- Completed since the prior report: The supplied final project report describes natural-language search, personal dashboard/recent views, recommendations, consent-gated analytics, a catalogue-grounded assistant, and image recognition as implemented. This establishes the final documented implementation state, not that every item was complete by the end of Week 6. See `docs/project-report.md`, Sections 2, 4, 5, and 7.
- In progress: The final project evidence records image-recognition limitations and outstanding evaluation work. The records do not establish which tasks were actively in progress at the Week 6 cutoff or identify their owners and expected dates.
- Not started / blocked: The final submission checklist records external and course tasks still outstanding at finalisation, including different-physical-machine installation and two-person sign-off, private demo-credential handoff, the two status reports, and possible replacement of the silent screenshot walkthrough if a narrated continuous recording is required. These are final submission-state items; do not claim they were already blocked at Week 6 without dated sprint evidence.

## Modules and evidence

| Module / task | Status | Evidence or test result | Owner |
|---|---|---|---|
| Natural-language search | Implemented in final project; Week 6 completion date not verified | Project report Section 4 records 30 structured parser cases and a single-evaluator relevance review: mean relevance 2.80/3, mean Precision@10 0.379. The report explicitly says this is not an independent multi-rater panel. Results are final-state evidence, not dated proof at the Week 6 cutoff. | Not recorded; confirm actual contributor |
| Personal dashboard and recent views | Implemented in final project; Week 6 completion date not verified | Project report Sections 2 and 7 record recent views, favourite-category insights, and six persisted AI-curated collections rendered on the dashboard. Final-state evidence only. | Not recorded; confirm actual contributor |
| Recommendations | Implemented in final project; Week 6 completion date not verified | Project report Section 2 records single-evaluator Precision@10: 1.00 guest, 0.70 user A, and 0.60 user B. The evaluation is single-evaluator, not an independent panel. Final-state evidence only. | Not recorded; confirm actual contributor |
| Consent-gated analytics | Implemented in final project; Week 6 completion date not verified | Project report Sections 2 and 3 describe consent-gated coarse events and administrator aggregates. The final report records the administrator analytics route returning live data. Final-state evidence only. | Not recorded; confirm actual contributor |
| Catalogue-grounded assistant/chatbot | Implemented in final project; Week 6 completion date not verified | Project report Section 2 records a local catalogue-grounded assistant with Express fallback; single-evaluator mean score 4.80/5 across 20 prompts. This is not an independent multi-rater result and is not dated to the Week 6 cutoff. | Not recorded; confirm actual contributor |
| Image recognition and palette similarity | Implemented in final project; evaluation target partly missed | Project report Section 5 records style top-1 12/19 (63.16%) against a 70% target; style top-3 18/19 (94.74%) against an 85% target. Category top-1 was 15/30 (50.00%) and category top-3 26/30 (86.67%). The sample reuses catalogue labels and is not a held-out benchmark. | Not recorded; confirm actual contributor |
| AI tagging and curated collections | Implemented in final project; Week 6 completion date not verified | Project report Section 2.1 records all 30 seeded paintings tagged with local CLIP suggestions and six persisted AI-curated collections. Tags are model suggestions, not human-verified labels. Final-state evidence only. | Not recorded; confirm actual contributor |
| Module and integration tests | Final test evidence exists; Week 6 result not supplied | Submission checklist records Express 29/29 tests on 14 March 2026 and Flask 9/9 on 13 December 2026. Project report records earlier Express 18/18 and Flask 9/9 on 13 December 2026. Because the records contain differing dates/counts, use the raw test output and Git revision to identify the correct result for each build. None is established as a Week 6 checkpoint result. | Not recorded; confirm actual contributor |
| Security, performance, browser, and backup verification | Final verification recorded; not attributable to Week 6 without dated logs | `evaluation/security/`, `evaluation/performance/performance-report.md`, `evaluation/responsive/matrix.md`, and `evaluation/backup/restore-verification.md`. Final report records 57/57 browser/viewport checks, Lighthouse performance 97/accessibility 96/LCP 1.7 s, 50/50 successful requests in a 50-user load test, and 16/16 database table row counts matching after restore. | Not recorded; confirm actual contributor |

## Challenges and decisions

- Challenge: Image-recognition style top-1 accuracy was 12/19 (63.16%), below the 70% target, on the current small catalogue evaluation set.
- Impact: The top-1 target is not met. The evaluation cannot establish general accuracy because expected labels reuse application catalogue metadata and the sample is not an independent held-out benchmark.
- Decision or mitigation: The implementation uses local CLIP zero-shot prompts. The UI presents three candidate categories/styles and relative-match scores rather than calibrated probabilities. Style top-3 was 18/19 (94.74%) on this sample, but this does not change the top-1 result.
- Help / approval needed: Build a separate human-verified held-out image set and ask the evaluator whether the current CLIP approach and documented limitation are acceptable.

- Challenge: Search, recommendation, and chatbot human ratings were performed by a single evaluator.
- Impact: The ratings do not constitute an independent multi-rater panel.
- Decision or mitigation: The results and method are documented in `evaluation/search-evaluation/`, `evaluation/recommendations/`, and `evaluation/chatbot/`.
- Help / approval needed: Confirm whether the centre requires additional independent evaluators and arrange participants if required.

- Challenge: The seeded catalogue contains 30 works rather than the PRD assumption of 150-300.
- Impact: Catalogue coverage and evaluation breadth are limited.
- Decision or mitigation: Retain CC0-only importing and check Neon storage limits before expanding the catalogue.
- Help / approval needed: Confirm whether the current catalogue size is acceptable or obtain approval for a scope adjustment.

## Supporting files

- Source-code revision: No Git commit hash was supplied for a Sprint 6 checkpoint. Current workspace ZIP present: `7228 A_Eproject_ArtMind_Submission.zip` (18.38 MB, 237 entries; file timestamp 2026-12-14 16:01:43 local). Other project docs mention different archive dates/sizes; verify the actual submitted archive timestamp and Git history before using it as a revision identifier.
- Database migrations / seed: `db/migrations/` and `db/seed.js` (repository paths). Do not include database dumps, Neon connection strings, or other secrets.
- Screenshots / diagrams / test output: `docs/artmind-user-flow.svg`, `docs/artmind-dataflow.svg`, `docs/er-diagram.svg`, `evaluation/search-evaluation/`, `evaluation/recommendations/`, `evaluation/chatbot/`, `evaluation/security/`, `evaluation/performance/performance-report.md`, `evaluation/responsive/matrix.md`, `evaluation/backup/restore-verification.md`, and `evaluation/clean-install/clean-install-report.md`. Confirm each file exists in the final ZIP and use only evidence relevant to the actual reporting period when describing Week 6.
- Demo or hosted URL (if permitted): No approved URL was supplied for this report. Local demo only unless the centre permits and the team verifies a hosted URL.

## Next-period plan

| Task | Owner | Target date | Dependency |
|---|---|---|---|
| Complete Sprint 7-9 work and reconcile final documentation with the actual repository | Actual sprint/task owners to be entered from the team plan | Use approved Sprint 7-9 schedule; dates not supplied here | Approved PRD, sprint plan, and team task assignments |
| Complete a held-out, human-verified image-recognition evaluation | Evaluation owner to be assigned by the team | Date to be agreed by team | Human-verified labels and evaluator-approved test protocol |
| Arrange independent human evaluation if required | Team representative to be named by the team | Date to be agreed with centre | Centre requirements and participant availability |
| Complete different-physical-machine installation and two-person sign-off | Installer and independent reviewer to be named by the team | Date to be agreed by team | Access to a separate physical computer and approved installation package |
| Create demo accounts and hand credentials to evaluator privately | Team representative to be named by the team | Before evaluator access; exact date to be agreed | Evaluator handoff method; never place credentials in repository or ZIP |
| Confirm ZIP naming/size rules, video format, submission location, and final upload process | Team representative to be named by the team | Before portal submission; exact date to be agreed | Centre/portal instructions |

## Sign-off

- Prepared by: Ezeike Marita / 2026-12-16
- Reviewed by: Bareeu Kehinde Salami / 2026-12-16
