# 適用手順（PC版Claude Code向け・すべて承認後）
前提: 本ZIPはデータ・審査表のみ。製品コード/DB/Push/Productionは未変更。
1. sfl39_integrated_review_v78.csv を確認し、公開する選手・掲載文(DB bio空欄32名)・SNS(是正3項目)を承認する。画像は全員プレースホルダー。
2. tournament_results_dedup_v78.csv は50行(重複1行を統合)。publishDecision=RECOMMEND_AFTER_APPROVAL(16行)のみ候補。start.gg依存5行はPCブラウザで順位を目視してから。
3. 既存SQL25行(V73)との突合: sqlTournamentSlug列で対応。hope-aki EVO Japan 2026 が唯一の重複(統合済み)。zhen-bisonはEVO 2024(5位)とEVO 2026(7位)の別2行。
4. 公開ゲート・実画面の確認はPC側。既存公開41名は変更しない。
5. 技順: movelist-order-diff-candidate-v78.json は相対移動のみ(alex 2・luke 1)。V74のken/mai overrideと衝突しない。適用はPCのUI判断。
6. ロールバック: 本ZIPは追加のみ。適用前コミットへgit reset(未pushの場合)または差分revert。
