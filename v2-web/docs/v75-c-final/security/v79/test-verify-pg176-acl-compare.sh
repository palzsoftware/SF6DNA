#!/usr/bin/env bash
# 回帰テスト: verify-pg176-acl.sh の正規化比較(canon_sql)。使い捨てローカルクラスタ(隔離)のみ使用。本番/開発DBへは接続しない。
# 使い方: bash test-verify-pg176-acl-compare.sh   (PostgreSQL の bin に initdb/pg_ctl/psql が必要。PG16でも実行可、MAINTAINケースはPG17のみ)
set -uo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$HERE/../script/verify-pg176-acl.sh"
BIN="${PGBIN:-$(dirname "$(ls /usr/lib/postgresql/*/bin/initdb 2>/dev/null | sort -V | tail -1)")}"
[[ -x "$BIN/initdb" ]] || BIN="$(dirname "$(command -v initdb)")"
D=$(mktemp -d); PORT="${TEST_PGPORT:-55439}"; export PGHOST="$D" PGPORT="$PORT" PGUSER=testsuper PGDATABASE=postgres
trap '"$BIN/pg_ctl" -D "$D/data" -m immediate stop >/dev/null 2>&1; rm -rf "$D"' EXIT
"$BIN/initdb" -D "$D/data" -U testsuper -A trust >/dev/null && "$BIN/pg_ctl" -D "$D/data" -o "-k $D -c listen_addresses=''  -p $PORT" -w start >/dev/null || { echo "NOT_RUN: cannot start temp cluster"; exit 99; }
PV=$(psql -Atqc "show server_version"); echo "temp cluster server_version=$PV"
q(){ psql -v ON_ERROR_STOP=1 -Atqc "$1"; }
q "create role alice; create role bob; create role carol; create role anon; create role authenticated; create role service_role; create role postgres2 superuser;" >/dev/null
q "create table t_a(i int); create table t_b(i int);" >/dev/null
PASS=0; FAIL=0
ok(){ echo "PASS  $1"; PASS=$((PASS+1)); }
ng(){ echo "FAIL  $1"; FAIL=$((FAIL+1)); }
# 合成ACLを正規化: 引数 relname owner 'aclitem配列リテラル'(空='NULL')
canon(){ local acl="$3"; [[ "$acl" == NULL ]] && acl="null::aclitem[]" || acl="'$acl'::aclitem[]"; q "$(canon_sql "select '$1'::text as relname, '$2'::regrole::oid as relowner, $acl as relacl")"; }
same(){ [[ "$(canon "$@")" == "$(canon "${@:4}" )" ]]; }
eq(){ local n="$1"; shift; local a b; a=$(canon "$1" "$2" "$3"); b=$(canon "$4" "$5" "$6"); [[ "$a" == "$b" ]] && ok "$n (一致と判定)" || { ng "$n (一致のはずが差分)"; diff <(echo "$a") <(echo "$b"); }; }
ne(){ local n="$1"; shift; local a b; a=$(canon "$1" "$2" "$3"); b=$(canon "$4" "$5" "$6"); [[ "$a" != "$b" ]] && ok "$n (差分と判定)" || ng "$n (差分のはずが一致)"; }
# --- 並び順のみの違い → 一致
eq "T1 並び順のみ違う(grantee順)" t alice '{alice=arwd/alice,bob=r/alice,carol=w/alice}' t alice '{carol=w/alice,alice=arwd/alice,bob=r/alice}'
eq "T2 権限文字の並び順のみ違う" t alice '{bob=rw/alice}' t alice '{bob=wr/alice}'
# --- 権限差 → 差分
ne "T3 権限が1つ足りない" t alice '{bob=rw/alice}' t alice '{bob=r/alice}'
ne "T4 grantorだけ違う" t alice '{bob=r/alice}' t alice '{bob=r/carol}'
ne "T5 grant optionだけ違う" t alice '{bob=r*/alice}' t alice '{bob=r/alice}'
ne "T6 granteeが違う" t alice '{bob=r/alice}' t alice '{carol=r/alice}'
ne "T7 PUBLIC付与の有無" t alice '{bob=r/alice}' t alice '{bob=r/alice,=r/alice}'
ne "T8 所有者が違う(同じACL文字列)" t alice '{bob=r/alice}' t carol '{bob=r/alice}'
# --- NULL ACL / 既定権限 / 重複
ne "T9 NULL ACL と 明示ACL(=所有者既定と同内容)は区別する" t alice NULL t alice '{alice=arwdDxt/alice}'
ne "T10 NULL ACL と 空配列は区別する(所有者既定権限の有無)" t alice NULL t alice '{}'
ne "T11 重複aclitemを無視しない" t alice '{bob=r/alice}' t alice '{bob=r/alice,bob=r/alice}'
eq "T12 NULL ACLどうしは一致" t alice NULL t alice NULL
# --- 実運用フロー: 実表で REVOKE→GRANT 順を変えると relacl 文字列は変わるが内容は同じ
q "grant select,insert on t_a to anon; grant all on t_a to authenticated; grant all on t_a to service_role;" >/dev/null
SRCR="select c.relname, c.relowner, c.relacl from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname='t_a'"
B_RAW=$(q "select relacl::text from pg_class where relname='t_a'"); B_CAN=$(q "$(canon_sql "$SRCR")")
q "revoke all on t_a from anon; revoke all on t_a from authenticated; grant all on t_a to authenticated; grant select,insert on t_a to anon;" >/dev/null
A_RAW=$(q "select relacl::text from pg_class where relname='t_a'"); A_CAN=$(q "$(canon_sql "$SRCR")")
[[ "$B_RAW" != "$A_RAW" ]] && ok "T13a 実表: 再付与で relacl 生テキストは順序が変わる(旧比較はFAILする状況の再現)" || ng "T13a relacl 順序が変わらなかった(再現できず)"
[[ "$B_CAN" == "$A_CAN" ]] && ok "T13b 実表: 順序が違っても正規化比較は一致(exit 6が出なくなる)" || { ng "T13b 実表: 内容同一のはずが差分"; diff <(echo "$B_CAN") <(echo "$A_CAN"); }
q "revoke insert on t_a from anon;" >/dev/null; C_CAN=$(q "$(canon_sql "$SRCR")")
[[ "$B_CAN" != "$C_CAN" ]] && ok "T13c 実表: 権限が1つ減れば差分(FAIL)" || ng "T13c 権限差を検出できない"
# --- 旧比較(生テキストdiff)が順序違いでFAILすることの明示
[[ "$B_RAW" != "$A_RAW" ]] && ok "T14 旧方式(relacl::text 比較)は内容同一でも不一致=exit 6の原因" || ng "T14 再現できず"
# --- MAINTAIN(PG17のみ)
if [[ "$PV" == 17* ]]; then
  eq "T15 MAINTAIN含む並び替えは一致" t alice '{anon=arwdDxtm/alice,authenticated=arwdDxtm/alice}' t alice '{authenticated=arwdDxtm/alice,anon=arwdDxtm/alice}'
  ne "T16 MAINTAIN(m)だけ欠ける→差分" t alice '{anon=arwdDxtm/alice}' t alice '{anon=arwdDxt/alice}'
  [[ "$(canon t alice '{anon=m/alice}')" == *"|MAINTAIN|"* ]] && ok "T17 正規化出力にMAINTAINを明記" || ng "T17 MAINTAIN未出力"
else
  echo "NOT_RUN T15-T17 (MAINTAIN): PG17が必要。現在 $PV。PC側のPG17.6で実行すること"
fi
echo "RESULT pass=$PASS fail=$FAIL (server $PV)"; [[ $FAIL -eq 0 ]]
