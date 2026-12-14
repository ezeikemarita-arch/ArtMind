# Database dump and restore verification

**Verified:** 2026-12-13 14:27:14  
**Method:** `pg_dump` plain SQL dump restored into a temporary database on the same Neon server, row counts compared, then the temporary database dropped.  
**Dump size:** 25.3 MB  
**Dump time:** 32 s  
**Restore time:** 55.2 s  
**Result:** PASS (0 mismatches across 16 tables)  

| Table | Source rows | Restored rows | Match |
|---|---:|---:|---|
| artists | 29 | 29 | yes |
| chat_sessions | 56 | 56 | yes |
| collection_paintings | 27 | 27 | yes |
| collections | 6 | 6 | yes |
| events | 201 | 201 | yes |
| favorites | 13 | 13 | yes |
| messages | 112 | 112 | yes |
| painting_images | 30 | 30 | yes |
| painting_tags | 150 | 150 | yes |
| paintings | 30 | 30 | yes |
| password_reset_tokens | 1 | 1 | yes |
| pgmigrations | 5 | 5 | yes |
| tags | 29 | 29 | yes |
| uploads | 7 | 7 | yes |
| users | 9 | 9 | yes |
| views | 15 | 15 | yes |

The dump file contained application data and was deleted after verification; it is not part of the repository or submission package. The temporary restore target was removed.
