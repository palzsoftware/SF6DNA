# PCでの実行手順 (V79)  ※隔離PostgreSQL 17.6のみ。本番/開発Supabaseへ接続しない
1. 差し替え: docs/v72/verify-pg176-acl.sh を script/verify-pg176-acl.sh で置換（PCのコミットとして。Cは製品repoを変更していない）。
2. 回帰テスト(PG17.6のbinを指定。MAINTAINケース T15-T17 が実行される):
   PGBIN=/path/to/pg17.6/bin bash tests/test-verify-pg176-acl-compare.sh
   期待: pass=19 fail=0。T15-T17が NOT_RUN と出たらPG17ではない=不合格扱い。rootでは起動不可(非rootユーザーで)。
3. 本検証(従来どおり): ISOLATED_DB_URL=postgres://...@localhost:55432/iso bash verify-pg176-acl.sh <migrations_dir>
   出力: before.acl / restored.acl(正規化) と before.raw.acl / restored.raw.acl(生relacl・証跡のみ)。
   exit: 2=リモートURL拒否 3=PG17.6以外 4=前提ACL不一致 5=120000後にanon権限残存 6=復元後ACL内容差分 0=PASS
4. 結果の報告に含めるもの: server_version、before/after/restored の正規化ACLと生relacl、exit code、115000→116000→117000→120000の適用ログ。
5. 注意: 3のPASSは「ACL内容の復元」のみの証跡。Security P0のPASSではない（下記 RESIDUAL_CHECKS.md）。
