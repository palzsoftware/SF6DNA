# Security P0: PG17.6 隔離環境 引き継ぎ（V72, 2026-11-28）
## 状況（事実）
- C側の実行環境: PostgreSQL 16 のみ。Dockerデーモン無し（docker CLIのみ）。PG17.6 は確保できない → **PG17.6 検証は NOT_RUN（局所HOLD）**。PG16結果をPASSとして扱わない。
- 本番は PG17.6。sources/entity_sources の relacl は anon/authenticated/service_role/postgres とも arwdDxtm（MAINTAIN 'm' を含む）。
## PC側に必要な環境条件
1. PostgreSQL **17.6** のローカル/コンテナ（Supabase本番・開発DBに接続しない隔離DB）。
2. 本番カタログ相当の前提スキーマ（sources / entity_sources / 各RPC / is_admin 等）と、上記 relacl を持つ状態。
3. psql が使えること。
## 実行
`ISOLATED_DB_URL=postgres://... bash docs/v72/verify-pg176-acl.sh supabase/migrations`
- 順序固定 115000 → 116000 → 117000 → 120000。適用後 anon の権限が無いこと、復旧SQL後に relacl が適用前と**完全一致**（'m'含む）することを判定。
- 判定: 出力が `PASS(PG17.6)` のときのみPASS。バージョン不一致=exit3、前提ACL不一致=exit4、リモートURL=exit2（中止）。
## 未検証（スクリプト自体）
- 本スクリプトはC側でPG17.6に対して未実行（構文チェックとガード動作のみ確認）。前提スキーマ構築の手順は未整備。
## その他の残存QA（C側では未実行）
実HTTPのユーザー分離、通信断、重複保存、保存中離脱、ログアウト後アクセス、15分練習完了保存は、Preview/隔離環境の実アカウントが必要なため今回は未実行（過去の隔離48/48・画面QA Round18は別環境の証跡）。
