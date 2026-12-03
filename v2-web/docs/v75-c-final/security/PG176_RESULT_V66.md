# Security P0 最終検証 / 技カード重複A群 / UI（V66 / 2026-11-30）

V65 を継承。本番・開発DBへの Migration 適用はしていない（開発DBは V64 の SELECT のみ）。検証は全て隔離PG17.6。**Security P0 全体は PARTIAL_PASS のまま（PASS に昇格しない）。**

## 1. F-1 正式 Migration 候補
- ファイル: `supabase/migrations/20261130100000_move_frame_data_public_read_current_only.sql`（最新の既存 `20261126100000` より後）。**どのDBにも未適用。**
- 範囲: `public.move_frame_data` の Policy `public read move frames` 1本のみ。表・列・権限・関数・他Policyは不変。依存なし。
- 事前検査: 現行 Policy が前像と完全一致（空白無視）・`SELECT`・`TO public` でなければ中止。事後検査あり。
- 前像の根拠: 本番の読み取り専用カタログ照合（V65）で前像と一致。
- 隔離検証（このファイルそのもの）: 適用前 `F1,F2,F4` → 適用後 `F1,F4`（旧パッチ行 F2 のみ遮断、anon・authenticated とも）／Move・Command・出典RPC は不変／再適用は前像不一致で中止／Rollback で原本と完全一致／Rollback 後の再適用も可。
- 適用順序: `115000 → 116000 → 117000 → 120000 → 20261126100000 → F-1`。F-1 は他と独立で前後どちらでも可だが各段は別承認。**115000 が 117000 より先であることは必須**（下記）。
- Rollback: ファイル冒頭コメントに前像の手動 Rollback。

## 2. private 関数（リスク受容の条件付き記録）
- 評価: 外部APIからは到達不可（本番・開発とも公開スキーマは `public`・`graphql_public` のみ、private は HTTP 406）、公開関数は判定結果を真偽値として返さない。リスクは低。
- **受容の前提条件**: (1) 公開スキーマを `public`・`graphql_public` のみに保つ、(2) 公開RPCが内部判定結果・非公開情報を返さない、(3) private スキーマの USAGE を一括 REVOKE しない（Policy 78件が直接参照）。
- **再評価が必須の契機**: Exposed schemas の変更、private への公開関数の追加、private 関数を呼ぶ公開RPCの追加。
- Security P0 全体の判定には使わない（PASS に昇格させない）。

## 3. 残存タイプの公開境界（正・負フィクスチャ、隔離PG17.6）
フィクスチャ: 5種（combo / setup / sequence / counter / training）×8バリエーション = 40行。1=公開可、2=draft、3=未検証、4=旧パッチ(valid_to)、5=出典なし、6=現行でないパッチ、7=draft キャラ／draft 対戦相手、8=プレースホルダー文。投入時のみ隔離DBでトリガーを無効化（公開前トリガーが不正行の挿入自体を拒否するため。トリガーは別途の防御として機能している）。空データの0件は合格にしていない（正のコントロールとして公開可の1件が必ず見えること）。
| 結果（prod 形式の Policy: `release-ready` ＋ 定義者関数） | |
|---|---|
| anon／authenticated(非管理者) | 5種とも**公開可の1件のみ**が見える（draft・未検証・旧パッチ・出典なし・現行でないパッチ・draft キャラ・プレースホルダーは0件） |
| 公開検索 `search_sf6dna`（invoker） | ready 5件／hidden 0件 |
| 出典表の直接読取（anon） | 拒否 |
| 非管理者の書込 | RLS で拒否 |
証拠: `evidence/100_content_types_boundary.sh`、`101_content_types_iso.txt`。

## 4. 117000 の公開Policy経路
- 前提: Development 形式（旧 `public read published <表>` ＋ 出典の直接参照）の Policy を持つDBを隔離DB上に再現して比較。
- **適用順序の実証**: 115000 より前に 117000 を適用すると、117000 の事後検査（全 public Policy に出典の直接参照が無いこと）が `move_commands` の旧Policyで失敗する。120000 も 117000 なしでは自身の検査 `public_policy_reads_source_tables` で中止する。→ **115000 → 116000 → 117000 → 120000 は必須順序。**
- 115000→116000→117000→120000 の順なら Policy 5件が定義者関数 `private.content_has_source` に書き換わり、`120000` も通る。
- 公開規則は従来の Development 形式のまま保たれる（published ＋ verified ＋ 出典あり）。この規則は本番の `release-ready` より弱く、**Development 形式のままだと旧パッチ・draft キャラ・プレースホルダーの行も公開側に見える**（v4/6/7/8）。Development のみの所見（本番は `release-ready`）。Development に 117000 を適用しても弱い規則自体は変わらない。
- 本番では 117000 は書き換え0件（no-op）だが事後検査は走るため、**本番でも 115000 の後でなければ 117000 は失敗する**（本番の `move_commands` Policy は旧形式のまま）。
証拠: `111_117000_baseline_dev_shape.txt`、`112_117000_control_without.txt`、`113_117000_after.txt`。

## 5. 配信Bundle走査（Preview 034c484 の実配信物、開発DB接続）
- 対象: 8ページのHTML／RSCと、参照される静的アセット31個（約1.3MB）。
- JWT は1つのみで、役割 `anon`・対象は開発DB。本番DBの参照は0。`service_role`、`sb_secret_`（実体は supabase-js の鍵プレフィックス判定コードで鍵ではない）、`sbp_`、`postgres://`、秘密名の文字列に該当する鍵は0件。
- 非公開動画ID 561件（未承認・HOLD・除外・保留）のうち配信物に出るのは `BDKiKN1KD0s` のみ（`/videos` のフル配信リンク、V-1。修正は c00654a にあり未Push）。

## 6. 技カード重複 A群（66組）— 採用 66／HOLD 0
- 一件ずつ、基本名・表示コマンド・種別・全6フレーム項目を照合。実質的な値の不一致は0。表記だけの差は4規則のみ許容（持続の範囲⇔枚数、着地後Nの表記差、`+`記号と空白、公式が空欄のときは既存値を保持）。
- 採用データ: `src/data/ws5-identity-adoptions-v66.mjs`（既存カードの識別子・slug・UUID・メディア・公開状態は変更しない。DB行の削除なし）。`canonical-txt-connection.mjs` が既存の `identityAdoptions` と合流して使う。
- 内訳: alex 15、ingrid 17、sagat 17、juri 7、lily 6、c-viper 2、elena 2。
- **表示上の変化（意図したもの）**: 採用されたカードは公式TXTの名称・値を表示する（例: 持続が枚数「2」から公式の範囲「4-5」へ、名称に公式の通称が付く）。値の意味は同じで、公式が空欄の項目は既存値を保持する。
- 残り75組（B群）は今回の必須作業に含めない。Preview 確認表示のみの事象で、通常の公開条件では技カードは非表示。

## 7. UI
- 共通メニュー: 文書全体の Esc キーで閉じる（フォーカスがメニュー外でも）。テスト追加。
- タップ領域（375px 実測、改善候補のみ・未変更）: メニュー・メニュー内リンク・下部ドック・主／副ボタンは全て 44px 以上。26px なのは**フッターのリンク**（高さのみ、幅は338px）だけ。候補: `.site-footer__nav a` の縦 padding を増やして44px 近くにする。Alex の技カードは詳細リンクなど補助リンクが多い（157要素が32px未満）。優先度は低い。

## 8. 残存リスク
- **PG17.6 バイナリの公式ハッシュ未確認**（EDB の Windows zip に公式SHA256なし、署名 NotSigned、`--version` で 17.6 のみ確認）。隔離・ループバック・公開データなしの用途に限定。
- 本番での F-1 適用判断、ログイン時の保存・分離QA、実機スマホ、Development 形式の弱い公開規則（Dev のみ）。
