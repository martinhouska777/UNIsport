-- UNIsport, VARSITY: a workout that isn't rowing can be logged 1:1 in winter
-- points (owner, 2026-12-09: "make each workout except rowing an option to be
-- logged as 1:1 aswell like the bike or run there will be option to log 1:1 and
-- people will see how many from the 200 points per week they have left", then
-- "build c but put the 155 on right next to the 1:1").
--
-- A run, a bike, a cross country ski or miscellaneous cardio logged 1:1 takes
-- its minutes from the week's 200 cross-training minutes, 1 a minute while they
-- last; past them the rest counts at the activity's own points
-- (lib/varsity/winterPoints.ts). This keeps the choice on the log and hands it
-- to the standings' read.
--
-- UNDO: alter table public.varsity_logs drop column if exists wp_one_to_one;
--       and run section 3 of db/varsity_winter_points.sql again.
-- Safe to run twice.

alter table public.varsity_logs add column if not exists wp_one_to_one boolean;

create or replace function public.varsity_winter_points_logs(p_team uuid, p_from date, p_to date)
returns table (athlete_id uuid, logs jsonb)
language sql stable security definer set search_path = public as $$
  select l.athlete_id,
         jsonb_agg(jsonb_build_object(
           'id',            l.id,
           'log_date',      l.log_date,
           'category',      l.category,
           'minutes',       l.minutes,
           'metres',        l.metres,
           'wp_activity',   l.wp_activity,
           'heart_rate',    l.heart_rate,
           'wp_one_to_one', l.wp_one_to_one,
           'created_at',    l.created_at
         ) order by l.log_date, l.created_at, l.id)
  from public.varsity_logs l
  join public.varsity_members m
    on m.user_id = l.athlete_id
   and m.team_id = p_team
   and m.status  = 'approved'
  where public.varsity_my_role(p_team) is not null
    and l.log_date between p_from and least(p_to, p_from + 120)
  group by l.athlete_id;
$$;

grant execute on function public.varsity_winter_points_logs(uuid, date, date) to authenticated;
