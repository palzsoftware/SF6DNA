#!/usr/bin/env bash
# PG17.6 隔離DB専用: 120000 の ACL(MAINTAIN 'm' を含む) 復元検証。本番・開発DBへ接続しないこと。
# 使い方: ISOLATED_DB_URL=postgres://...@localhost:55432/iso bash verify-pg176-acl.sh <migrations_dir>
# 前提: 隔離DBに sources / entity_sources 等の前提スキーマ(本番カタログ相当)が構築済み。未構築ならFAIL(NOT_RUN扱い)。
set -euo pipefail
: "${ISOLATED_DB_URL:?ISOLATED_DB_URL required}"
case "$ISOLATED_DB_URL" in *supabase.co*|*wnuxaxbrpudyypzdbdho*|*vvsknbmlfvvnrmgtyhbf*) echo "ABORT: remote Supabase URL"; exit 2;; esac
M="${1:?migrations dir}"
q(){ psql "$ISOLATED_DB_URL" -v ON_ERROR_STOP=1 -Atqc "$1"; }
VER=$(q "show server_version"); echo "server_version=$VER"
[[ "$VER" == 17.6* ]] || { echo "FAIL: PG17.6 required (got $VER). PG16 result must not be treated as PASS."; exit 3; }
q "select has_table_privilege(current_user,'pg_catalog.pg_class','SELECT')" >/dev/null
acl(){ q "select c.relname||'='||coalesce(c.relacl::text,'NULL') from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname in ('entity_sources','sources') order by 1"; }
EXPECT='{postgres=arwdDxtm/postgres,anon=arwdDxtm/postgres,authenticated=arwdDxtm/postgres,service_role=arwdDxtm/postgres}'
BEFORE=$(acl); echo "$BEFORE" > before.acl; echo "--- before"; echo "$BEFORE"
echo "$BEFORE" | grep -q 'anon=arwdDxtm' || { echo "FAIL: precondition (prod-equivalent ACL with 'm') not met"; exit 4; }
for f in 20261120115000 20261120116000 20261120117000 20261120120000; do   # 順序固定
  p=$(ls "$M"/${f}_*.sql); echo "apply $p"; psql "$ISOLATED_DB_URL" -v ON_ERROR_STOP=1 -q -f "$p"
done
AFTER=$(acl); echo "--- after 120000"; echo "$AFTER"
echo "$AFTER" | grep -q 'anon=' && { echo "FAIL: anon still has table privileges after 120000"; exit 5; } || true
q "grant all on table public.sources, public.entity_sources to anon; grant truncate, references, trigger on table public.sources, public.entity_sources to authenticated;"
RESTORED=$(acl); echo "$RESTORED" > restored.acl
if diff -u before.acl restored.acl; then echo "PASS(PG17.6): relacl exactly restored (incl. MAINTAIN)"; else echo "FAIL: relacl differs after restore (e.g. 'm' on authenticated/anon)"; exit 6; fi
