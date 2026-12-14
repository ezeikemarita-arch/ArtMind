# Database backup and restore

## Current safe recovery path

The repository includes versioned migrations in `db/migrations/` and a repeatable CC0 catalogue importer in `db/seed.js`. For a fresh development database:

1. Create a new Neon database and configure the local root `.env` using `.env.example`.
2. Run `npm.cmd run migrate:up` from `server`.
3. Run `npm.cmd run seed` from `server` to import the 30 selected CC0 works and their image bytes.
4. Start the services using the [README](../README.md), then verify the health endpoints.

This reconstructs the schema and public seed catalogue; it does not reproduce users, favourites, chat history, analytics events, or other live activity.

## Full Neon backup

A full dump is not included in this repository. Exporting live rows was intentionally avoided because the database may contain user emails, password hashes, chat messages, favourites, views, and analytics events. Obtain project-owner approval before creating or distributing a full dump.

After approval, use PostgreSQL client tools and the **direct** migration/owner connection URL from a private secret store. Do not paste the URL into source control, this document, a screenshot, or a public ZIP. In PowerShell, set the connection string only in the current process environment, then run:

```powershell
pg_dump --dbname="$env:MIGRATION_DATABASE_URL" --format=custom --no-owner --no-acl --file=".\artmind-backup.dump"
```

For a schema-only backup with no table rows, add `--schema-only`. A schema-only dump is safer to share, but it does not replace a full backup or the migration/seed recovery path.

## Restore

Restore into a new or intentionally emptied database. Do not restore over a live project database without a verified backup and owner approval.

```powershell
pg_restore --dbname="$env:RESTORE_DATABASE_URL" --no-owner --no-acl --exit-on-error ".\artmind-backup.dump"
```

For the migration/seed recovery path, run the migration and seed commands above instead of `pg_restore`. Verify that `GET /health` reports the API and database healthy, `GET /api/paintings?limit=50` returns the expected seed catalogue, and an image URL under `/api/paintings/:id/image` returns an image.

## Validation status

A full `pg_dump` and a restore into a separate clean database were run on 13 December 2026 with project-owner approval:

- **Client:** PostgreSQL 18.7 `pg_dump`/`pg_restore` (the server also runs 18.7; the bundled 17.x client was rejected for a version mismatch).
- **Procedure:** plain SQL dump of the live Neon database, restore into a temporary database on the same Neon server, row-count comparison for all 16 tables, then drop of the temporary database.
- **Result:** 16/16 table row counts matched, 0 mismatches; the dump and temporary database were deleted afterwards so no personal data is retained or distributed.
- **Artifacts:** [`evaluation/backup/restore-verification.md`](../evaluation/backup/restore-verification.md) and [`restore-results.json`](../evaluation/backup/restore-results.json) record the timings, table counts, and environment details without exposing the connection URL.

This test was on the same Neon server, not a different physical host. Re-run it before a production migration and record the date, client version, source/target environment (never its URL), row counts, and health-check results.
