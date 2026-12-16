# ArtMind Status Report 1

## Report identity

- Report number: 1
- Course checkpoint / week: End of Week 3, after Sprint 3, as stated in the supplied project reporting plan. Centre confirmation is still required.
- Reporting period: Exact start and end dates are not yet confirmed. The team representative is unsure of the Week 3 dates; confirm the official reporting-period dates with the centre before submission.
- Team / Batch / Group: ACCPAI-Term 1 / 7228 A / Eprojects
- Members and roles: Ezeike Marita (group leader; coordinated team activities, assigned tasks, oversaw project development, monitored progress, and ensured timely completion of project deliverables); Bareeu Kehinde Salami (testing, gathering artwork information, contributing design and usability ideas).

## Progress summary

- Overall status: Not determinable for the Week 3 checkpoint from the supplied evidence. The project report describes the final implementation state, but does not provide a dated Sprint 1-3 progress log. Do not retrospectively label the Week 3 checkpoint as on track, at risk, or delayed without the sprint records.
- Completed since the prior report: No earlier checkpoint report or dated Sprint 1-3 completion log was supplied. The project report describes the following as implemented in the final project: authentication and administration, catalogue/gallery, artwork details and exports, and smart-gallery categorisation. These are final-state claims, not proof of the exact date each feature was completed. See `docs/project-report.md`, Sections 2 and 7.
- In progress: No dated Sprint 1-3 task board or owner assignments were supplied. The team must identify any work that was active at the Week 3 cutoff and add its actual owner and expected completion date.
- Not started / blocked: The supplied records do not identify which Sprint 1-3 tasks were not started or blocked at the Week 3 cutoff. Confirm from sprint records. Do not use later submission blockers as if they were already blockers at Week 3.

## Modules and evidence

| Module / task | Status | Evidence or test result | Owner |
|---|---|---|---|
| Project foundation and application architecture | Implemented in final project; Week 3 completion date not verified | Project report Sections 2-3 describe the React/Vite client, Express API, Flask AI service, and Neon PostgreSQL architecture. This is final-state evidence, not a dated Sprint 1-3 record. | Not recorded; confirm actual contributor |
| Database schema, migrations, and seed | Present in project package; Sprint 3 status not verified | Repository contains `db/migrations/` and `db/seed.js`. Current seed contains 30 selected Cleveland Museum of Art CC0 paintings; see `docs/assumptions.md` and `docs/project-report.md` Section 6. Confirm the exact checkpoint state in the repository. | Not recorded; confirm actual contributor |
| Authentication and administrator access | Implemented in final project; Week 3 completion date not verified | Project report Section 2 records JWT in HTTP-only cookies, password hashing, rate limits, and administrator CRUD. Final verification is recorded in `evaluation/security/` and `evaluation/`; it is not dated evidence of Week 3 completion. | Not recorded; confirm actual contributor |
| Catalogue, gallery, categories, and facets | Implemented in final project; Week 3 completion date not verified | Project report Section 2 records catalogue, facets, pagination, shareable filters, and catalogue images. Final cross-browser evidence: `evaluation/responsive/matrix.md` (57/57 checks); not attributable to the Week 3 cutoff. | Not recorded; confirm actual contributor |
| Painting detail, favourites, and exports | Implemented in final project; Week 3 completion date not verified | Project report Section 2 records painting metadata, favourites, and PDF/Word export. Later export evidence is in `evaluation/exports/export-matrix.md`; do not treat this later evidence as proof of Week 3 completion. | Not recorded; confirm actual contributor |
| Diagrams and design documentation | Present in project documentation; checkpoint date not verified | `docs/artmind-user-flow.svg`, `docs/artmind-dataflow.svg`, and `docs/er-diagram.svg` are referenced by the project report. Confirm the files existed by the Week 3 cutoff before claiming them as checkpoint evidence. | Not recorded; confirm actual contributor |
| Basic automated tests | Final test evidence exists; Week 3 result not supplied | Later evidence includes Express and Flask test results in `evaluation/` and the submission checklist. No dated Sprint 1-3 test output or pass count was supplied. | Not recorded; confirm actual contributor |

## Challenges and decisions

- Challenge: The current seeded catalogue contains 30 selected Cleveland Museum of Art paintings, below the PRD assumption of 150-300.
- Impact: The implemented catalogue is smaller than the PRD assumption, which limits the breadth of gallery, search, and recommendation evaluation.
- Decision or mitigation: The seed imports only records marked CC0. Catalogue expansion is conditional on checking Neon storage capacity because artwork image bytes are stored in PostgreSQL. See `docs/assumptions.md` and `docs/project-report.md` Section 6.
- Help / approval needed: Confirm with the centre whether the 30-item catalogue is acceptable for the checkpoint or whether a documented scope change/approval is required.

- Challenge: The supplied project report does not contain a dated Sprint 1-3 activity log, named task owners, or the actual reporting-period dates.
- Impact: The exact Week 3 completion state cannot be reconstructed safely from final-state implementation evidence.
- Decision or mitigation: This report separates final implementation evidence from checkpoint proof and leaves unknown dates and owners explicitly unverified.
- Help / approval needed: The team and centre must confirm reporting dates, registered group details, member roles, and which deliverables were complete by the Sprint 3 cutoff.

## Supporting files

- Source-code revision: No Git commit hash was supplied for a Sprint 3 checkpoint. Current workspace ZIP present: `7228 A_Eproject_ArtMind_Submission.zip` (18.38 MB, 237 entries; file timestamp 2026-12-14 16:01:43 local). Other project docs mention different archive dates/sizes; verify the actual submitted archive timestamp and Git history before using it as a revision identifier.
- Database migrations / seed: `db/migrations/` and `db/seed.js` (repository paths). Do not include database dumps or connection strings.
- Screenshots / diagrams / test output: `docs/artmind-user-flow.svg`, `docs/artmind-dataflow.svg`, `docs/er-diagram.svg`, and relevant files under `evaluation/`. Use only files that existed by the Week 3 reporting cutoff as Week 3 evidence.
- Demo or hosted URL (if permitted): No approved URL was supplied for this checkpoint. Local demo only unless the centre permits and the team verifies a hosted URL.

## Next-period plan

| Task | Owner | Target date | Dependency |
|---|---|---|---|
| Confirm Week 3 report dates, group details, and member roles | Team representative to be named by the team | Date to be agreed with centre | Centre confirmation and team records |
| Verify and complete the Sprint 1-3 evidence links in this report | Actual module owners to be identified | Date to be agreed by team | Access to sprint board, commit history, and dated test outputs |
| Continue the Sprint 4-6 deliverables defined in the approved PRD | Actual sprint/task owners to be entered from the team plan | Use approved Sprint 4-6 schedule; dates not supplied here | Approved PRD and sprint plan |

## Sign-off

- Prepared by: Ezeike Marita / 2026-12-16
- Reviewed by: Bareeu Kehinde Salami / 2026-12-16
