# Security P0 — PostgreSQL 17.6 isolated verification result (V60, 2026-11-29)

Evidence folder (not in git, local): `C:\Users\user\Desktop\SF6DNA-V50-HANDOFF-20261127\pg176\evidence\`
Re-run: start the cluster (`pg_ctl -D <pg176>\data -l <pg176>\pg.log start`), then `bash evidence/run-security-verification.sh` in Git Bash. Stop with `pg_ctl -D <pg176>\data stop`.

## Environment and constraints (recorded as required)
| Item | Value |
|---|---|
| Server | PostgreSQL 17.6 (`postgres --version` = 17.6; `show server_version` = 17.6) |
| Source | EnterpriseDB official portable ZIP `postgresql-17.6-1-windows-x64-binaries.zip`, HTTPS from get.enterprisedb.com, 329,891,687 bytes (matches Content-Length), SHA256 `d378882abd001a186735acd6f6ba716bca6ccd192e800412d4fd15ed25376b3e` |
| **Limitation 1** | No official hash was obtained to compare against (EDB publishes none for the ZIP). Integrity is supported only by host/HTTPS, size match and version string. |
| **Limitation 2** | Authenticode: postgres.exe / psql.exe / initdb.exe / pg_ctl.exe are **NotSigned**. |
| Isolation | `listen_addresses=127.0.0.1`, port 55432, trust auth, own data dir, no Windows service, no connection to production/development Supabase |
| Roles / schema | anon, authenticated, service_role created locally; `auth` stubs; pgcrypto + pg_trgm in `extensions`; DB search_path `"$user", public, extensions`; default privileges grant ALL to the three roles (reproduces prod relacl `arwdDxtm`) |
| Prerequisite chain | Git migrations before 115000: 142 clean, 54 errors. All 54 are strategy-content seed migrations that need characters/capture tables seeded outside Git (null `character_id`, missing `capture_backlog`/`pNN_combo` CTE tables) — none touch the source boundary. pg_cron is not in the portable build (stub schema only). |
| Prod-equivalent precondition | `get_public_entity_sources(text[],uuid[])` production body (Prod migration 20260916060806, absent from Git, carried in 120000) was installed first; the 4 preflight MD5s then equal the production values in 116000 (3 matched natively, 1 after the precondition). |

## Result list
| # | Check | Result |
|---|---|---|
| 1 | Server is 17.6 | PASS |
| 2 | Precondition relacl on sources/entity_sources = `arwdDxtm` for postgres/anon/authenticated/service_role, grantor postgres (incl. MAINTAIN `m`) | PASS |
| 3 | Order 115000 → 116000 → 117000 → 120000 applies without error (preflights pass) | PASS |
| 4 | After 120000: anon has no privilege on sources/entity_sources (relacl has no `anon=`) | PASS |
| 5 | After 120000: authenticated = `arwdm` (keeps MAINTAIN `m`, loses TRUNCATE/REFERENCES/TRIGGER), service_role unchanged `arwdDxtm`, grantor postgres everywhere | PASS (observed) |
| 6 | Real anon role: SELECT on sources / entity_sources → `permission denied`; public RPCs `list_public_sources()` / `get_public_entity_sources()` callable (0 rows) | PASS |
| 7 | Restore SQL → relacl **text** identical to before (C's script, exit 6) | **FAIL** — only the *order* of ACL entries differs (anon re-added last) |
| 8 | Restore SQL → relacl identical after sorting entries (grantor and `m` included) | PASS (normalized) |
| 9 | Public boundary with real data: only publicly allowed source rows returned | NOT_RUN — the isolated DB holds no source rows |
| 10 | Migration rebuild from Git alone (116000 preflight) | **Finding** — 116000 aborts (`preview_rpc_definitions_differ_from_production_live`) on a Git-only chain because the production body of `get_public_entity_sources` only exists in 120000, which sorts later. Production is unaffected; a fresh rebuild is not self-contained. |
| 11 | Observation | `anon`/`authenticated` have USAGE on schema `private` in this rebuilt DB; `private.is_public_source_target()` is callable and returned `f` for a random id. Needs a check against the real production grants before drawing a conclusion. |

Overall Security P0: **not a clean PASS.** Items 1–6, 8 pass; item 7 fails under C's strict text comparison (ordering only); item 9 not run; items 10–11 are findings for a decision. Nothing was applied to production or development databases.
