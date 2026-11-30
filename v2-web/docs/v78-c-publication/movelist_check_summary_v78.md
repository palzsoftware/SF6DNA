# 公式movelist 追加確認（V78 / 2026-11-30 Chrome読取）
対象: V73で必殺技・SAのみ照合済みの29キャラ。今回は 特殊技・通常投げ・共通システム。
- 取得: streetfighter.com/6/ja-jp/character/<slug>/movelist 29/29（akuma=gouki_akuma, m-bison=vega_mbison, c-viper=cviper, chun-li=chunli, e-honda=ehonda）。カテゴリ順は全キャラ 必殺技→SA→特殊技→通常投げ→共通システム。
- 公式の技名: 特殊技+通常投げ 計298名 → 製品のframe表順(official-move-order-20261127)と突合: 名称一致295、公式のみ3(chun-li/rashid=三角跳び, marisa=マリーザスタイル。frame表に別名/なし)。
- 共通システム: 29キャラ全て同一5項目・同順、製品側の並びとも矛盾なし。
- 順序差異: alex 2件・luke 1件(低優先)。他26キャラは公式と一致。→ official_move_order_diff_v78.csv / movelist-order-diff-candidate-v78.json
- 未実施: 通常技(欄なし)・コマンド表記照合・必殺技/SAの再照合(V73済み)。ケン・舞のV74修正は維持。製品コード変更なし。
- 注意: 突合は技名一致の自動判定。段別行(alex スラッシュエルボー弱中強、luke 段別等)は最初のkey位置で比較。
