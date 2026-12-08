-- A LOG KEEPS THE SHEET'S OWN KEY for its winter points activity (owner,
-- 2026-12-07: "when you log core and stretching on calendar it will show as
-- core and stretching in calendar and don't mix core and stretching into
-- weights it's separate").
--
-- An activity the captain added by hand carries a random id ("amx885ztr" is
-- Stretching in the HUBC event), and a log saved with it could only be told
-- apart from Weights by reading the event. Now every log is saved with the
-- sheet's key instead ("stretch", "ut1"), found by the activity's name in the
-- athlete's team event, so the calendar, the Workouts list and the statistics
-- read Core and Stretching off the log alone. The scoring finds a sheet key in
-- the event by its name (lib/varsity/winterPoints.ts, activityFor). An activity
-- that is not on the sheet keeps its own id.

create or replace function public.varsity_logs_wp_key()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  nm text;
begin
  if new.wp_activity is null or new.wp_activity in (
    'erg', 'ut1', 'hard', 'big', 'small', 'berg', 'watt', 'road', 'run',
    'ski', 'other', 'cross', 'weights', 'core', 'stretch', 'pt'
  ) then
    return new;
  end if;
  select lower(trim(a ->> 'name')) into nm
  from public.varsity_winter_points w
  join public.varsity_members m on m.team_id = w.team_id and m.user_id = new.athlete_id
  cross join lateral jsonb_array_elements(
    coalesce(w.config -> 'acts', '[]'::jsonb) || coalesce(w.draft -> 'acts', '[]'::jsonb)
  ) a
  where a ->> 'id' = new.wp_activity
  limit 1;
  new.wp_activity := case nm
    when 'erg ut2' then 'erg'
    when 'erg ut1' then 'ut1'
    when 'hard workout' then 'hard'
    when 'big boat' then 'big'
    when 'small boats' then 'small'
    when 'bikeerg' then 'berg'
    when 'watt bike' then 'watt'
    when 'road / other bike' then 'road'
    when 'run' then 'run'
    when 'cross country ski' then 'ski'
    when 'miscellaneous cardio' then 'other'
    when 'cross training' then 'cross'
    when 'weights' then 'weights'
    when 'core' then 'core'
    when 'stretching' then 'stretch'
    when 'physical therapy' then 'pt'
    else new.wp_activity
  end;
  return new;
end;
$$;

drop trigger if exists varsity_logs_wp_key on public.varsity_logs;
create trigger varsity_logs_wp_key
  before insert or update of wp_activity on public.varsity_logs
  for each row execute function public.varsity_logs_wp_key();

-- The logs already saved with a hand-added id get the key too.
update public.varsity_logs
   set wp_activity = wp_activity
 where wp_activity is not null
   and wp_activity not in (
     'erg', 'ut1', 'hard', 'big', 'small', 'berg', 'watt', 'road', 'run',
     'ski', 'other', 'cross', 'weights', 'core', 'stretch', 'pt'
   );
