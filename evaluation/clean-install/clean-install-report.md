# Clean-extraction installation test

**Run:** 2026-12-13 14:57:09  
**Duration:** 4.2 minutes  
**Source:** fresh extraction of `ArtMind_Submission.zip` into a temporary folder, with the local untracked `.env` copied in for database access.  
**Result:** PASS  

| Step | Result |
|---|---|
| Extract submission ZIP | 238 files |
| Client `npm ci` | Completed from lockfile |
| Client production build | Passed |
| Server `npm ci` and tests | Passed (18/18) |
| AI-service venv and `pip install -r requirements.txt` | Completed |
| AI-service unittest suite | Passed (9/9) |
| Clean Flask health | HTTP 200 |
| Clean Express health (database + AI) | HTTP 200 |
| Clean API paintings sample | 3 rows (catalogue total 30) |
| Clean API collections | 6 collections |

The clean Express instance ran on port 3100 against the clean Flask instance on port 5100, so the existing development services were not reused. Both temporary processes were stopped after the check. This is a clean extraction and dependency-install test on the same Windows machine, not a different physical machine.
