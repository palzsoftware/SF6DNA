# Claude C 最終引き継ぎ V75（2026-11-28）
状態: ローカルcommitのみ・未Push。branch cand/v58-official-order。基準SHA=5559b37(V70)、HEAD=V75 commit。DB変更/Production/Player公開/公開ガード変更なし。aiCoach=false, training=false, publicStrategyContent=false 維持。

## 適用順序（5559b37 から。bundle: sf6dna-c-v75-full.bundle = 5559b37..HEAD 一括。個別 v72/v73/v74 bundleは不要）
1. 8c09e4a Player prod-draft39承認リスト(PENDING)
2. 35f15cb 正式技名補完 official-move-names-v71.json
3. f17d20e 説明文へ正式技名28箇所
4. 0baa603 Terry SA2 断定修正
5. f78a1fe PG17.6 ACL検証スクリプト+handoff（未実行）
6. ade5899 非SFL照合CSV(78)+Top8 SQL候補(25, 未適用)
7. e7a206c 公式movelist照合(29キャラ)
8. bb31baf ケン・舞 技順override(+テスト5)
9. 9376044 説明文32キャラ精読修正(候補完成。以後は具体的問題報告時のみ修正)
10. 3e3f087 V74 Player根拠・SQL出典区分
11. V75 本コミット docs/v75 のみ（コード変更なし）

## テスト
node --test tests/*.test.mjs = 1355 pass / 0 fail（9376044時点）。V75はdocsのみ。PG17.6・実HTTP QAはPC版でNOT_RUN。

## V75 確認結果
- 技順: ケン・舞維持。特殊技/通常投げ/共通システム/通常技の個別順序とコマンド表記: movelistページ再取得が必要で今回は未実施→局所HOLD(各29キャラ)。ID/GIF/frame/commandは未変更。
- P9/P11原本をDriveで取得（P9 31行, P11 30行）。
 - 公開済み20名: P9/P11にTop8行があるのは tachikawa のみ（Evo France 2026 準優勝・saiganak単一媒体）→PENDING。残り19名はP9/P11に行なし＝根拠なし継続（ryusei CEO 2026 49位HOLD維持）。
 - SQL25行: P9で順位が一致した6行、slug差で本人同定HOLD 2行(zhen-bison/hope-aki)、残17行はP9/P11に行なく照合不能。公式出典は4行のみ。開催日は全行未確認。順位の不一致は0。
 - 公式結果ページ(Capcom)は取得不可のまま。全行PENDING、DB書込なし。
## 未完（PC版/承認待ち）
PG17.6 ACL検証、実HTTP QA、Top8公式出典確認、movelist個別順序。
