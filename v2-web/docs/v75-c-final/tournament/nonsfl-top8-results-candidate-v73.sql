-- V73 非SFL選手 Top8 実績補完（候補・未適用・開発DB下書きからの転記。適用は承認後）
-- 前提: 本番に tournaments(slug) が存在し、players(slug) が存在すること（どちらも無ければ0行挿入）。重複防止: NOT EXISTS。
-- 除外: ryusei(CEO 2026 49位=HOLD)、tokido(出典note要再確認)、SFL48名、Top8外。公開状態は変更しない。
begin;
insert into public.tournament_results (tournament_id, player_id, placement, note)
select t.id, p.id, 1, 'SF6部門。出典: https://kakuge-checker.com/topic/view/08157/ / 開発DB下書き(2026-10-30照合)からの転記・公開前に要再確認。'
from public.tournaments t, public.players p
where t.slug='evo-2023-sf6' and p.slug='angrybird'
 and not exists (select 1 from public.tournament_results r where r.tournament_id=t.id and r.player_id=p.id);
insert into public.tournament_results (tournament_id, player_id, placement, note)
select t.id, p.id, 2, 'SF6部門。出典: https://www.shacknews.com/article/140634/evo-2024-results-winners-top-8 / 開発DB下書き(2026-10-30照合)からの転記・公開前に要再確認。'
from public.tournaments t, public.players p
where t.slug='evo-2024-sf6' and p.slug='big-bird'
 and not exists (select 1 from public.tournament_results r where r.tournament_id=t.id and r.player_id=p.id);
insert into public.tournament_results (tournament_id, player_id, placement, note)
select t.id, p.id, 2, 'SF6部門。出典: https://esports.gg/news/street-fighter-6/sf6-capcom-cup-11-details-results/ / 開発DB下書き(2026-10-30照合)からの転記・公開前に要再確認。'
from public.tournaments t, public.players p
where t.slug='capcom-cup-11-sf6' and p.slug='blaz'
 and not exists (select 1 from public.tournament_results r where r.tournament_id=t.id and r.player_id=p.id);
insert into public.tournament_results (tournament_id, player_id, placement, note)
select t.id, p.id, 5, 'SF6部門。出典: https://ewc-web.prod.esf-systems.com/en/competitions/2026/street-fighter6 / 開発DB下書き(2026-10-30照合)からの転記・公開前に要再確認。'
from public.tournaments t, public.players p
where t.slug='ewc-2026-sf6' and p.slug='booce-lee'
 and not exists (select 1 from public.tournament_results r where r.tournament_id=t.id and r.player_id=p.id);
insert into public.tournament_results (tournament_id, player_id, placement, note)
select t.id, p.id, 2, 'SF6部門。出典: https://www.esports.net/wiki/tournaments/capcom-cup/ / 開発DB下書き(2026-10-30照合)からの転記・公開前に要再確認。'
from public.tournaments t, public.players p
where t.slug='capcom-cup-x-sf6' and p.slug='chris-wong'
 and not exists (select 1 from public.tournament_results r where r.tournament_id=t.id and r.player_id=p.id);
insert into public.tournament_results (tournament_id, player_id, placement, note)
select t.id, p.id, 1, 'SF6部門。出典: https://ewc-web.prod.esf-systems.com/en/competitions/2026/street-fighter6 / 開発DB下書き(2026-10-30照合)からの転記・公開前に要再確認。'
from public.tournaments t, public.players p
where t.slug='ewc-2026-sf6' and p.slug='craime'
 and not exists (select 1 from public.tournament_results r where r.tournament_id=t.id and r.player_id=p.id);
insert into public.tournament_results (tournament_id, player_id, placement, note)
select t.id, p.id, 7, 'SF6部門。出典: https://www.shacknews.com/article/149792/evo-2026-results-winners-top-8 / 開発DB下書き(2026-10-30照合)からの転記・公開前に要再確認。'
from public.tournaments t, public.players p
where t.slug='evo-2026-sf6' and p.slug='crossoverrd'
 and not exists (select 1 from public.tournament_results r where r.tournament_id=t.id and r.player_id=p.id);
insert into public.tournament_results (tournament_id, player_id, placement, note)
select t.id, p.id, 5, 'SF6部門。出典: https://www.esports.net/wiki/tournaments/capcom-cup/ / 開発DB下書き(2026-10-30照合)からの転記・公開前に要再確認。'
from public.tournaments t, public.players p
where t.slug='capcom-cup-x-sf6' and p.slug='dcq'
 and not exists (select 1 from public.tournament_results r where r.tournament_id=t.id and r.player_id=p.id);
insert into public.tournament_results (tournament_id, player_id, placement, note)
select t.id, p.id, 3, 'SF6部門。出典: https://www.shacknews.com/article/140634/evo-2024-results-winners-top-8 / 開発DB下書き(2026-10-30照合)からの転記・公開前に要再確認。'
from public.tournaments t, public.players p
where t.slug='evo-2024-sf6' and p.slug='endingwalker'
 and not exists (select 1 from public.tournament_results r where r.tournament_id=t.id and r.player_id=p.id);
insert into public.tournament_results (tournament_id, player_id, placement, note)
select t.id, p.id, 5, 'SF6部門。出典: https://www.4gamer.net/games/635/G063504/20250824001/ / 開発DB下書き(2026-10-30照合)からの転記・公開前に要再確認。'
from public.tournaments t, public.players p
where t.slug='ewc-2025-sf6' and p.slug='go1'
 and not exists (select 1 from public.tournament_results r where r.tournament_id=t.id and r.player_id=p.id);
insert into public.tournament_results (tournament_id, player_id, placement, note)
select t.id, p.id, 5, 'SF6部門。出典: https://kakuge-checker.com/topic/view/08157/ / 開発DB下書き(2026-10-30照合)からの転記・公開前に要再確認。'
from public.tournaments t, public.players p
where t.slug='evo-2023-sf6' and p.slug='haitani'
 and not exists (select 1 from public.tournament_results r where r.tournament_id=t.id and r.player_id=p.id);
insert into public.tournament_results (tournament_id, player_id, placement, note)
select t.id, p.id, 4, 'SF6部門。出典: https://prtimes.jp/main/html/rd/p/000000003.000181072.html / 開発DB下書き(2026-10-30照合)からの転記・公開前に要再確認。'
from public.tournaments t, public.players p
where t.slug='evo-japan-2026-sf6' and p.slug='hope-aki'
 and not exists (select 1 from public.tournament_results r where r.tournament_id=t.id and r.player_id=p.id);
insert into public.tournament_results (tournament_id, player_id, placement, note)
select t.id, p.id, 3, 'SF6部門。出典: https://www.shacknews.com/article/149792/evo-2026-results-winners-top-8 / 開発DB下書き(2026-10-30照合)からの転記・公開前に要再確認。'
from public.tournaments t, public.players p
where t.slug='evo-2026-sf6' and p.slug='kilzyou'
 and not exists (select 1 from public.tournament_results r where r.tournament_id=t.id and r.player_id=p.id);
insert into public.tournament_results (tournament_id, player_id, placement, note)
select t.id, p.id, 3, 'SF6部門。出典: https://esports.gg/news/street-fighter-6/sf6-capcom-cup-11-details-results/ / 開発DB下書き(2026-10-30照合)からの転記・公開前に要再確認。'
from public.tournaments t, public.players p
where t.slug='capcom-cup-11-sf6' and p.slug='leshar'
 and not exists (select 1 from public.tournament_results r where r.tournament_id=t.id and r.player_id=p.id);
insert into public.tournament_results (tournament_id, player_id, placement, note)
select t.id, p.id, 3, 'SF6部門。出典: https://www.4gamer.net/games/635/G063504/20240430001/ / 開発DB下書き(2026-10-30照合)からの転記・公開前に要再確認。'
from public.tournaments t, public.players p
where t.slug='evo-japan-2024-sf6' and p.slug='lexx'
 and not exists (select 1 from public.tournament_results r where r.tournament_id=t.id and r.player_id=p.id);
insert into public.tournament_results (tournament_id, player_id, placement, note)
select t.id, p.id, 3, 'SF6部門。出典: https://evo.gg/news/evo-2025-street-fighter-6-recap/ / 開発DB下書き(2026-10-30照合)からの転記・公開前に要再確認。'
from public.tournaments t, public.players p
where t.slug='evo-2025-sf6' and p.slug='micky'
 and not exists (select 1 from public.tournament_results r where r.tournament_id=t.id and r.player_id=p.id);
insert into public.tournament_results (tournament_id, player_id, placement, note)
select t.id, p.id, 5, 'SF6部門。出典: https://prtimes.jp/main/html/rd/p/000000003.000181072.html / 開発DB下書き(2026-10-30照合)からの転記・公開前に要再確認。'
from public.tournaments t, public.players p
where t.slug='evo-japan-2026-sf6' and p.slug='naooonn'
 and not exists (select 1 from public.tournament_results r where r.tournament_id=t.id and r.player_id=p.id);
insert into public.tournament_results (tournament_id, player_id, placement, note)
select t.id, p.id, 7, 'SF6部門。出典: https://kakuge-checker.com/topic/view/08157/ / 開発DB下書き(2026-10-30照合)からの転記・公開前に要再確認。'
from public.tournaments t, public.players p
where t.slug='evo-2023-sf6' and p.slug='nemo'
 and not exists (select 1 from public.tournament_results r where r.tournament_id=t.id and r.player_id=p.id);
insert into public.tournament_results (tournament_id, player_id, placement, note)
select t.id, p.id, 5, 'SF6部門。出典: https://esports.gg/news/street-fighter-6/sf6-capcom-cup-11-details-results/ / 開発DB下書き(2026-10-30照合)からの転記・公開前に要再確認。'
from public.tournaments t, public.players p
where t.slug='capcom-cup-11-sf6' and p.slug='noahtheprodigy'
 and not exists (select 1 from public.tournament_results r where r.tournament_id=t.id and r.player_id=p.id);
insert into public.tournament_results (tournament_id, player_id, placement, note)
select t.id, p.id, 4, 'SF6部門。出典: https://evo.gg/news/evo-2025-street-fighter-6-recap/ / 開発DB下書き(2026-10-30照合)からの転記・公開前に要再確認。'
from public.tournaments t, public.players p
where t.slug='evo-2025-sf6' and p.slug='phenom'
 and not exists (select 1 from public.tournament_results r where r.tournament_id=t.id and r.player_id=p.id);
insert into public.tournament_results (tournament_id, player_id, placement, note)
select t.id, p.id, 1, 'SF6部門。出典: https://www.shacknews.com/article/140634/evo-2024-results-winners-top-8 / 開発DB下書き(2026-10-30照合)からの転記・公開前に要再確認。'
from public.tournaments t, public.players p
where t.slug='evo-2024-sf6' and p.slug='punk'
 and not exists (select 1 from public.tournament_results r where r.tournament_id=t.id and r.player_id=p.id);
insert into public.tournament_results (tournament_id, player_id, placement, note)
select t.id, p.id, 2, 'SF6部門。出典: https://www.shacknews.com/article/149792/evo-2026-results-winners-top-8 / 開発DB下書き(2026-10-30照合)からの転記・公開前に要再確認。'
from public.tournaments t, public.players p
where t.slug='evo-2026-sf6' and p.slug='shigematsu'
 and not exists (select 1 from public.tournament_results r where r.tournament_id=t.id and r.player_id=p.id);
insert into public.tournament_results (tournament_id, player_id, placement, note)
select t.id, p.id, 5, 'SF6部門。出典: https://www.shacknews.com/article/149792/evo-2026-results-winners-top-8 / 開発DB下書き(2026-10-30照合)からの転記・公開前に要再確認。'
from public.tournaments t, public.players p
where t.slug='evo-2026-sf6' and p.slug='tantanmen'
 and not exists (select 1 from public.tournament_results r where r.tournament_id=t.id and r.player_id=p.id);
insert into public.tournament_results (tournament_id, player_id, placement, note)
select t.id, p.id, 5, 'SF6部門。出典: https://www.4gamer.net/games/635/G063504/20250824001/ / 開発DB下書き(2026-10-30照合)からの転記・公開前に要再確認。'
from public.tournaments t, public.players p
where t.slug='ewc-2025-sf6' and p.slug='yhc-mochi'
 and not exists (select 1 from public.tournament_results r where r.tournament_id=t.id and r.player_id=p.id);
insert into public.tournament_results (tournament_id, player_id, placement, note)
select t.id, p.id, 7, 'SF6部門。出典: https://www.shacknews.com/article/149792/evo-2026-results-winners-top-8 / 開発DB下書き(2026-10-30照合)からの転記・公開前に要再確認。'
from public.tournaments t, public.players p
where t.slug='evo-2026-sf6' and p.slug='zhen-bison'
 and not exists (select 1 from public.tournament_results r where r.tournament_id=t.id and r.player_id=p.id);
-- 確認: select count(*) from public.tournament_results; （適用前後で比較）
rollback; -- 承認後に commit へ変更
