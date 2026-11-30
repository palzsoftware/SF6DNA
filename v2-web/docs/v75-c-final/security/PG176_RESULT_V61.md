# PG17.6 隔離環境 Security P0 結果（V61 / 2026-11-30）

基準: a12f902 → 121b35e 上で実行。接続先は隔離PG17.6（127.0.0.1:55432、DB `iso` / `iso2`）のみ。本番・開発DBには接続していない。
証拠: `SF6DNA-V50-HANDOFF-20261127\pg176\evidence\`（旧結果は `evidence_v60\`）、ログ `logs\v61\`。

## 判定: **PARTIAL_PASS（Security P0 全体のPASSではない）**

| 項目 | 結果 | 根拠 |
|---|---|---|
| PG実体 | 17.6、127.0.0.1のみ待受 | `postgres --version`、`listen_addresses`。**署名 NotSigned・公式ハッシュ未照合**（ZIP SHA256 D378882A…6B3E）。出所は未検証 |
| V79 ACL正規化比較 | 適用済み（`verify-pg176-acl.sh` を V79 に差替え） | 差替え前は V79 の `before.sh` と同一であることを確認 |
| V79 回帰テスト | **19/19 PASS**（MAINTAIN の T15–T17 を実行） | `logs\v61\pg-regression-19.log`。Windows では initdb に `--locale=C -E UTF8`、Unixソケット不可のため loopback TCP:55439 に変更した**コピー**で実行（C原本は不変） |
| 115000→116000→117000→120000 | 順序どおり適用・復元後の ACL 内容 **exit 0 PASS** | `logs\v61\pg-security-run.log`。grantor / grantee / privilege / grantable / NULL-ACL / owner を比較、並び順のみ無視。MAINTAIN を含む |
| MAINTAIN・grantor | PASS | 上記（正規化出力に MAINTAIN と grantor を明記） |
| 120000 後の anon 権限 | 消失 PASS | `33_public_boundary_after120000.txt` |
| 116000 事前条件（定義MD5 4/4） | 4/4 一致。**ただし再現用SQL（40_prod_equivalent_precondition.sql）で本番の `get_public_entity_sources` 本体を補った場合のみ** | **Git履歴だけの再構築では通らない問題は未解決** |
| 公開データ付き境界（character / player） | **PASS**（正のコントロール付き） | `51_public_data_boundary_result.txt`。anon: 直接読取は拒否、RPC は公開2件（character:a1、player:b1）のみ、下書き・非操作・未知タイプ・下書きだけの出典・未紐付出典は出ない。authenticated(非管理者): 直接読取0件、書込は RLS で拒否。service_role: 3件 |
| 関数・Policy・RLS・ACL を含む Rollback 比較 | **全セクション0差分**、ロール別挙動も前像と同一 | `evidence\rb\`。前像（115000適用前）→ 4本適用（45行差で検出感度を確認）→ 前像から復元 → 比較。**復元処理は検証用であり、本番ロールバックSQLではない** |
| private スキーマ USAGE | anon / authenticated あり、service_role なし（本番の読取観測と同じ） | 78件の Policy（anon/public向け含む）が `private.*` を直接参照するため、USAGE の一律剥奪は公開読取を壊す。`63_policies_referencing_private.txt` |

## 残存（PASS にしない理由）
1. 116000: Git のみの再構築で事前条件が通らない（本番にある `get_public_entity_sources` の本体が 120000 側にしかない）。
2. 境界検証は character / player のみ。move / frame / combo / counter 等のタイプ、115000・117000 の公開ポリシー経路は公開行を入れた検証が未実施。
3. 所見: `anon` / `authenticated` が `private.is_public_source_target` 等の述語を実行できる（任意のIDが公開対象か否かを bool で判別可能）。Policy が直接呼ぶため EXECUTE / USAGE の単純な剥奪は不可。許容か別設計かは判断が必要。
4. 本番の実カタログ（実 grant・Policy・関数）との照合、実HTTPでのロール別QA、本番配信バンドル走査は未実施（本番読取は承認が必要）。
5. `20261126100000_entity_videos_public_target_boundary.sql`（120000 の後続）は今回の検証範囲外。
6. pg_default_acl（既定権限）はスナップショット対象外。
7. PostgreSQL バイナリの公式配布元・ハッシュの照合が未了。

本番・開発DBへの Migration 適用は行っていない。適用は個別承認が必要。
