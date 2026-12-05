-- Erase the old fall season from Varsity (2026-12-05).
-- Owner: "i still see 8x5000 meteres and resuts from water also i seee some water
-- workouts that should be erased".
--
-- Everything here was put in before Varsity went real on 2026-12-04 (the HUBC fall
-- sheet and the demo season): the 8x500m boards, the water race results, the 5k
-- results, the lineups and the plan block. Nothing in these tables was touched
-- after 5 Nov, so the cut-off below only removes that old data and leaves anything
-- the coach builds from now on.
--
-- Backup of every row taken first, kept on the owner's computer only (not in git):
-- db/backups/varsity_fall_season_before_erase_2026-12-05.json
-- Safe to run twice.

begin;

delete from public.varsity_race_results  where updated_at < '2026-12-04';
delete from public.varsity_results       where updated_at < '2026-12-04';
delete from public.varsity_lineups       where updated_at < '2026-12-04';
delete from public.varsity_plan_sessions where updated_at < '2026-12-04';
delete from public.varsity_plan_blocks   where updated_at < '2026-12-04';

commit;
