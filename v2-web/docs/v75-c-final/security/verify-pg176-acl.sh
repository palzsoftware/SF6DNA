#!/usr/bin/env bash
# PG17.6 隔離DB専用: 120000 の ACL(MAINTAIN 'm' を含む) 復元検証。本番・開発DBへ接続しないこと。
# 使い方: ISOLATED_DB_URL=postgres://...@localhost:55432/iso bash verify-pg176-acl.sh <migrations_dir>
# 前提: 隔離DBに sources / entity_sources 等の前提スキーマ(本番カタログ相当)が構築済み。未構築ならFAIL(NOT_RUN扱い)。
# V79: relacl のテキスト比較(配列順依存)を、aclexplode による正規化比較へ変更。
#      比較項目: relacl が NULL か / 所有者 / aclitem 件数 / 展開行数(重複検出) /
#                各行の grantor, grantee(PUBLIC含む), privilege_type(MAINTAIN含む), is_grantable。並び順のみ無視。
set -euo pipefail

# 正規化SQL。引数: 供給元サブクエリ(列: relname text, relowner oid, relacl aclitem[])
# NULL ACL は META行で区別し、権限行は acldefault('r', 所有者)(所有者の既定権限)へ展開する。空配列'{}'(全権限剥奪済み)は権限行なし。
canon_sql(){
cat <<SQL
with t as ($1),
x as (
  select t.relname, t.relowner, t.relacl, a.grantor, a.grantee, a.privilege_type, a.is_grantable
  from t, lateral aclexplode(case when t.relacl is null then acldefault('r', t.relowner) when cardinality(t.relacl)=0 then null else t.relacl end) a
),
lines as (
  select 'META|'||t.relname||'|acl_is_null='||(t.relacl is null)
         ||'|owner='||coalesce((select rolname from pg_roles where oid=t.relowner), 'oid:'||t.relowner)
         ||'|aclitems='||coalesce(cardinality(t.relacl),-1)
         ||'|exploded='||(select count(*) from x where x.relname=t.relname) as l
  from t
  union all
  select 'PRIV|'||x.relname
         ||'|'||case x.grantor when 0 then 'PUBLIC' else coalesce((select rolname from pg_roles where oid=x.grantor),'oid:'||x.grantor) end
         ||'|'||case x.grantee when 0 then 'PUBLIC' else coalesce((select rolname from pg_roles where oid=x.grantee),'oid:'||x.grantee) end
         ||'|'||x.privilege_type||'|'||x.is_grantable
  from x
)
select l from lines order by l collate "C"
SQL
}

if [[ "${BASH_SOURCE[0]}" != "$0" ]]; then return 0; fi   # source時は関数定義のみ(回帰テスト用)

: "${ISOLATED_DB_URL:?ISOLATED_DB_URL required}"
case "$ISOLATED_DB_URL" in *supabase.co*|*wnuxaxbrpudyypzdbdho*|*vvsknbmlfvvnrmgtyhbf*) echo "ABORT: remote Supabase URL"; exit 2;; esac
M="${1:?migrations dir}"
q(){ psql "$ISOLATED_DB_URL" -v ON_ERROR_STOP=1 -Atqc "$1"; }
VER=$(q "show server_version"); echo "server_version=$VER"
[[ "$VER" == 17.6* ]] || { echo "FAIL: PG17.6 required (got $VER). PG16 result must not be treated as PASS."; exit 3; }
q "select has_table_privilege(current_user,'pg_catalog.pg_class','SELECT')" >/dev/null
SRC="select c.relname, c.relowner, c.relacl from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname in ('entity_sources','sources')"
acl(){ q "$(canon_sql "$SRC")"; }
raw(){ q "select c.relname||'='||coalesce(c.relacl::text,'NULL') from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname in ('entity_sources','sources') order by 1"; }  # 証跡用(比較には使わない)
BEFORE=$(acl); echo "$BEFORE" > before.acl; raw > before.raw.acl; echo "--- before (canonical)"; echo "$BEFORE"
# 前提: 両表で anon が MAINTAIN を含む全権限(本番相当)を持つこと。表が2つ揃っていること。
[[ $(echo "$BEFORE" | grep -c '^META|') -eq 2 ]] || { echo "FAIL: precondition (sources/entity_sources not both present)"; exit 4; }
[[ $(echo "$BEFORE" | grep -c '^PRIV|[^|]*|[^|]*|anon|MAINTAIN|') -eq 2 ]] || { echo "FAIL: precondition (prod-equivalent ACL with MAINTAIN for anon not met)"; exit 4; }
for f in 20261120115000 20261120116000 20261120117000 20261120120000; do   # 順序固定
  p=$(ls "$M"/${f}_*.sql); echo "apply $p"; psql "$ISOLATED_DB_URL" -v ON_ERROR_STOP=1 -q -f "$p"
done
AFTER=$(acl); echo "--- after 120000 (canonical)"; echo "$AFTER"
echo "$AFTER" | grep -q '^PRIV|[^|]*|[^|]*|anon|' && { echo "FAIL: anon still has table privileges after 120000"; exit 5; } || true
q "grant all on table public.sources, public.entity_sources to anon; grant truncate, references, trigger on table public.sources, public.entity_sources to authenticated;"
RESTORED=$(acl); echo "$RESTORED" > restored.acl; raw > restored.raw.acl
if diff -u before.acl restored.acl; then echo "PASS(PG17.6): ACL content restored exactly (order-insensitive; grantor/grantee/privilege/grantable/NULL-ACL/owner compared; incl. MAINTAIN)"; else echo "FAIL: ACL content differs after restore (privilege/grantor/grantable/owner/NULL-ACL)"; exit 6; fi
