# SF6DNA Claude C 最終転送 (2026-11-28) — CLOSE
Push・DB変更・Production反映・Player一括公開なし。既存HOLD維持(立川=PENDING, ryusei CEO 2026 49位=HOLD, 公開41名不変, aiCoach/training/publicStrategyContent=false)。秘密情報・環境変数・node_modules は含まない。

## 構成
- HANDOFF_FINAL_V75.md … 適用順序・基準SHA・テスト結果・HOLD
- 01_baseline_V70/ … 5559b37 時点の説明文32キャラ(character-copy)・関連テスト・基礎データ(WS5 canonical/ALL32 fill/official-move-order)・docs/v62。sf6dna-c-v70-handoff.zip も同梱
- 02_bundle/sf6dna-c-v75-full.bundle … 5559b37..abcb142 の差分(前提コミット=5559b37)
- 03_final_state_files/ … 最終状態のファイル単体(git不要で参照・差し替え可): character-copy-final(32キャラ最終)、move_names_and_order(正式技名マッピング・公式技順データ・ケン/舞override+テスト)、player(公開審査一覧)、tournament(大会実績候補SQL・出典区分・P9/P11照合)、docs(movelist照合)
- 04_security/ … PG17.6 ACL検証スクリプトとhandoff、対象マイグレーション4本(115000→116000→117000→120000)

## PC側の統合
1. 既に 5559b37 を持つ場合: `git fetch 02_bundle/sf6dna-c-v75-full.bundle HEAD:cand/v75` → 順序は HANDOFF_FINAL_V75.md
2. 5559b37 を持たない場合: 01_baseline_V70 を基準として取り込み後、03_final_state_files の最終ファイルで上書き(コード差分は character-copy・movelist-order-override-v74.json/テスト・docs のみ)
3. 検証: `cd v2-web && node --test tests/*.test.mjs`（1355 pass/0 fail は9376044時点）。PG17.6 ACL検証・実HTTP QAはPC側で実施(未実行)
