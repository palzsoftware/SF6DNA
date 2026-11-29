-- SF6DNA V70 大会登録候補SQL（作成のみ・未適用）
-- 適用禁止: dev/prod いずれにも未適用。適用は明示承認後、dev→確認→prod の順。
-- 対象: tournaments への「SFL JAPAN 2026」1行のみ。tournament_results は個人順位の根拠データが
--       現リポジトリに無いため作成しない（SFLはチーム戦で、個人placementの出典未確認）。
-- 列は dev の information_schema（tournaments: slug,name,series_name,start_date,end_date,region,venue,
--       event_type,scale,official_url,notes,status）に準拠。不明な値は NULL（推測で埋めない）。
-- status は 'draft'（公開しない）。slug の一意制約は未確認のため WHERE NOT EXISTS で重複を防ぐ。
INSERT INTO public.tournaments (slug, name, series_name, region, official_url, notes, status)
SELECT 'sfl-japan-2026', 'ストリートファイターリーグ: Pro-JP 2026', 'ストリートファイターリーグ', 'JP',
       'https://sf.esports.capcom.com/sfl2026/',
       '開催期間・会場・順位は出典未確認のため未設定。公開前に公式で確認すること。',
       'draft'
WHERE NOT EXISTS (SELECT 1 FROM public.tournaments WHERE slug = 'sfl-japan-2026');
-- 要確認: name の正式表記（公式表記と照合）、event_type/scale の許容値、status の許容値（CHECK制約）。
