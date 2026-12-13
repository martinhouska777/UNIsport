-- Winter points: the full week's hard workout is the erg Hard workout or a
-- water session logged with the zone Hard, so the standings read each log's
-- zone. Same function as before, with intensity added (owner, 2026-12-13).
create or replace function public.varsity_winter_points_logs(p_team uuid, p_from date, p_to date)
 returns table(athlete_id uuid, logs jsonb)
 language sql
 stable security definer
 set search_path to 'public'
as $function$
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
           'intensity',     l.intensity,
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
$function$;
