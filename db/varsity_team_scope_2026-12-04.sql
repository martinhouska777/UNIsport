-- ============================================================================
-- UNIsport Varsity: every team keeps its own plan (2026-12-04)
-- ----------------------------------------------------------------------------
-- Until now the plan, the lineups, the race results, the workout results, the
-- crew videos and the telemetry were ONE shared set for the whole app: keyed by
-- the day ('2026-11-3-AM'), readable by anybody on any team and writable by any
-- coach of any team. Fine with HUBC alone; a second team would have written over
-- Harvard's plan. Owner, 2026-12-04: "Yes, fix it".
--
-- After this:
--   * those tables carry team_id, filled in by the database itself from the
--     signed-in person's team (varsity_my_team()), so the app sends nothing new;
--   * the day keys are unique per team, not across the app;
--   * you read only your own team's rows, and only your own team's coach writes;
--   * days out go with the team too, and a coach note is read by the athlete
--     and their own coach, not by every coach;
--   * a boat's work on a lineup only reaches rowers of that lineup's team.
-- Every row already there is Harvard's (the only team with members).
--
-- Applied by Claude on the live database, 2026-12-04. Re-runnable.
-- ============================================================================

begin;

-- ── Helpers ─────────────────────────────────────────────────────────────────

-- The team you are an approved member of (the first, if ever more than one).
create or replace function public.varsity_my_team()
returns uuid language sql stable security definer set search_path = public as $$
  select m.team_id from public.varsity_members m
   where m.user_id = auth.uid() and m.status = 'approved'
   order by m.created_at
   limit 1;
$$;

-- Are you this team's coach?
create or replace function public.varsity_is_team_coach(p_team uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.varsity_my_role(p_team) = 'coach', false);
$$;

grant execute on function public.varsity_my_team() to authenticated;
grant execute on function public.varsity_is_team_coach(uuid) to authenticated;

-- ── The column, filled for what is there ────────────────────────────────────

do $$
declare
  harvard uuid := '32cd25d3-7906-43ad-8311-51a88ac0b75a';
  t text;
begin
  foreach t in array array['varsity_plan_blocks','varsity_plan_sessions','varsity_lineups',
                           'varsity_race_results','varsity_results','varsity_telemetry','varsity_videos',
                           'varsity_availability']
  loop
    execute format('alter table public.%I add column if not exists team_id uuid
                      references public.varsity_teams(id) on delete cascade', t);
    execute format('update public.%I set team_id = %L where team_id is null', t, harvard);
    execute format('alter table public.%I alter column team_id set default public.varsity_my_team()', t);
    execute format('alter table public.%I alter column team_id set not null', t);
  end loop;
end $$;

-- ── Keys: unique per team ───────────────────────────────────────────────────

alter table public.varsity_results   drop constraint if exists varsity_results_day_key_fkey;
alter table public.varsity_telemetry drop constraint if exists varsity_telemetry_day_key_fkey;

alter table public.varsity_plan_blocks   drop constraint if exists varsity_plan_blocks_pkey;
alter table public.varsity_plan_blocks   add  constraint varsity_plan_blocks_pkey   primary key (team_id, id);
alter table public.varsity_plan_sessions drop constraint if exists varsity_plan_sessions_pkey;
alter table public.varsity_plan_sessions add  constraint varsity_plan_sessions_pkey primary key (team_id, day_key);
alter table public.varsity_lineups       drop constraint if exists varsity_lineups_pkey;
alter table public.varsity_lineups       add  constraint varsity_lineups_pkey       primary key (team_id, day_key);
alter table public.varsity_race_results  drop constraint if exists varsity_race_results_pkey;
alter table public.varsity_race_results  add  constraint varsity_race_results_pkey  primary key (team_id, day_key);

alter table public.varsity_results drop constraint if exists varsity_results_session_fkey;
alter table public.varsity_results add constraint varsity_results_session_fkey
  foreign key (team_id, day_key) references public.varsity_plan_sessions (team_id, day_key) on delete cascade;
alter table public.varsity_telemetry drop constraint if exists varsity_telemetry_session_fkey;
alter table public.varsity_telemetry add constraint varsity_telemetry_session_fkey
  foreign key (team_id, day_key) references public.varsity_plan_sessions (team_id, day_key) on delete cascade;

create index if not exists varsity_videos_team_day_idx on public.varsity_videos (team_id, day_key);

-- ── Who reads and writes ────────────────────────────────────────────────────

-- What the coach builds: plan blocks, plan sessions, lineups, race results, and
-- days out (one row per spell, by roster id).
do $$
declare
  t text; label text;
begin
  foreach t in array array['varsity_plan_blocks','varsity_plan_sessions','varsity_lineups','varsity_race_results',
                           'varsity_availability']
  loop
    label := case t when 'varsity_plan_blocks' then 'Plan blocks' when 'varsity_plan_sessions' then 'Plan sessions'
                    when 'varsity_lineups' then 'Lineups' when 'varsity_race_results' then 'Race results'
                    else 'Availability' end;
    execute format('drop policy if exists %I on public.%I', label || ' readable by the squad', t);
    execute format('drop policy if exists %I on public.%I', label || ' written by the coach', t);
    execute format('drop policy if exists %I on public.%I', label || ' updated by the coach', t);
    execute format('drop policy if exists %I on public.%I', label || ' deleted by the coach', t);
    execute format('drop policy if exists %I on public.%I', label || ' readable by the team', t);
    execute format('drop policy if exists %I on public.%I', label || ' written by the team coach', t);
    execute format('drop policy if exists %I on public.%I', label || ' updated by the team coach', t);
    execute format('drop policy if exists %I on public.%I', label || ' deleted by the team coach', t);
    execute format('create policy %I on public.%I for select to authenticated
                      using (public.varsity_my_role(team_id) is not null)', label || ' readable by the team', t);
    execute format('create policy %I on public.%I for insert to authenticated
                      with check (public.varsity_is_team_coach(team_id))', label || ' written by the team coach', t);
    execute format('create policy %I on public.%I for update to authenticated
                      using (public.varsity_is_team_coach(team_id)) with check (public.varsity_is_team_coach(team_id))',
                   label || ' updated by the team coach', t);
    execute format('create policy %I on public.%I for delete to authenticated
                      using (public.varsity_is_team_coach(team_id))', label || ' deleted by the team coach', t);
  end loop;
end $$;

-- Workout results: your own to write, your team's to read.
drop policy if exists "Results readable by the squad" on public.varsity_results;
drop policy if exists "Results readable by the team"  on public.varsity_results;
create policy "Results readable by the team" on public.varsity_results for select to authenticated
  using (public.varsity_my_role(team_id) is not null);
drop policy if exists "Own result insertable" on public.varsity_results;
create policy "Own result insertable" on public.varsity_results for insert to authenticated
  with check (auth.uid() = athlete_id and public.varsity_my_role(team_id) is not null);
drop policy if exists "Own result updatable" on public.varsity_results;
create policy "Own result updatable" on public.varsity_results for update to authenticated
  using (auth.uid() = athlete_id) with check (auth.uid() = athlete_id and public.varsity_my_role(team_id) is not null);

-- Crew videos: your team adds and watches them; you change your own.
drop policy if exists "Crew videos addable by the squad"  on public.varsity_videos;
drop policy if exists "Crew videos readable by the squad" on public.varsity_videos;
drop policy if exists "Crew videos addable by the team"   on public.varsity_videos;
drop policy if exists "Crew videos readable by the team"  on public.varsity_videos;
create policy "Crew videos addable by the team" on public.varsity_videos for insert to authenticated
  with check (public.varsity_my_role(team_id) is not null);
create policy "Crew videos readable by the team" on public.varsity_videos for select to authenticated
  using (public.varsity_my_role(team_id) is not null);

-- Telemetry: was readable by anybody signed in.
drop policy if exists "Telemetry readable by signed-in users" on public.varsity_telemetry;
drop policy if exists "Telemetry readable by the team"        on public.varsity_telemetry;
create policy "Telemetry readable by the team" on public.varsity_telemetry for select to authenticated
  using (public.varsity_my_role(team_id) is not null);
drop policy if exists "Own telemetry insertable" on public.varsity_telemetry;
create policy "Own telemetry insertable" on public.varsity_telemetry for insert to authenticated
  with check (imported_by = auth.uid() and public.varsity_my_role(team_id) is not null);

-- Coach notes: your own, or your own coach's view of their athletes.
drop policy if exists "Your own note, or the coach's view of everyone" on public.varsity_coach_notes;
drop policy if exists "Notes written by the coach" on public.varsity_coach_notes;
drop policy if exists "Notes updated by the coach" on public.varsity_coach_notes;
drop policy if exists "Notes deleted by the coach" on public.varsity_coach_notes;
drop policy if exists "Your own note, or your coach's" on public.varsity_coach_notes;
drop policy if exists "Notes written by their coach" on public.varsity_coach_notes;
drop policy if exists "Notes updated by their coach" on public.varsity_coach_notes;
drop policy if exists "Notes deleted by their coach" on public.varsity_coach_notes;
create policy "Your own note, or your coach's" on public.varsity_coach_notes for select to authenticated
  using (athlete_id = auth.uid() or public.varsity_is_my_athlete(athlete_id));
create policy "Notes written by their coach" on public.varsity_coach_notes for insert to authenticated
  with check (public.varsity_is_my_athlete(athlete_id));
create policy "Notes updated by their coach" on public.varsity_coach_notes for update to authenticated
  using (public.varsity_is_my_athlete(athlete_id)) with check (public.varsity_is_my_athlete(athlete_id));
create policy "Notes deleted by their coach" on public.varsity_coach_notes for delete to authenticated
  using (public.varsity_is_my_athlete(athlete_id));

-- ── Boats write logs only for their own team ────────────────────────────────

-- The seats name rowers by roster id ('marco-gandola'), which two teams can
-- share; only rowers on the lineup's team count.
create or replace function public.varsity_boat_crews(p_team uuid, p_boats jsonb)
returns table(athlete uuid, boat_id text, metres integer, minutes integer)
language sql stable set search_path = public as $function$
  with work as (
    select e.value as boat,
           e.ordinality as ord,
           nullif(e.value->>'metres', '')::numeric::int as metres,
           nullif(e.value->>'minutes', '')::numeric::int as minutes
      from jsonb_array_elements(coalesce(p_boats, '[]'::jsonb)) with ordinality e
  ),
  seated as (
    select w.ord, w.boat->>'id' as boat_id, w.metres, w.minutes, s.value->>'athleteId' as rid
      from work w, jsonb_array_elements(coalesce(w.boat->'seats', '[]'::jsonb)) s
     where w.metres is not null or w.minutes is not null
    union all
    select w.ord, w.boat->>'id', w.metres, w.minutes, w.boat->>'coxId'
      from work w
     where (w.metres is not null or w.minutes is not null)
       and (w.boat->>'hasCox')::boolean is true
  )
  select distinct on (p.id) p.id, s.boat_id, s.metres, s.minutes
    from seated s
    join public.profiles p on p.data->'varsity'->>'rosterId' = s.rid
    join public.varsity_members m on m.user_id = p.id and m.team_id = p_team and m.status = 'approved'
   where nullif(s.rid, '') is not null
   order by p.id, s.ord;
$function$;

CREATE OR REPLACE FUNCTION public.varsity_log_boats(p_team uuid, p_day_key text, p_boats jsonb, p_old jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  m         text[];
  d         date;
  per       text;
  the_title text;
  n         record;
  o         record;
  cur       public.varsity_logs%rowtype;
begin
  -- '2026-8-21-PM' → 2026-09-21, 'PM' (the key's month is zero-based)
  m := regexp_match(p_day_key, '^(\d{4})-(\d{1,2})-(\d{1,2})-(AM|PM)$');
  if m is null then return; end if;
  d := make_date(m[1]::int, m[2]::int + 1, m[3]::int);
  per := m[4];

  -- The plan's words for the session, or plain "Water".
  select coalesce(nullif(trim(s.description), ''), 'Water')
    into the_title
    from public.varsity_plan_sessions s
   where s.team_id = p_team and s.day_key = p_day_key;
  if the_title is null then the_title := 'Water'; end if;

  -- 1. TAKE BACK: everyone the old boats carried and the new ones do not.
  for o in
    select oc.*
      from public.varsity_boat_crews(p_team, p_old) oc
      left join public.varsity_boat_crews(p_team, p_boats) nc on nc.athlete = oc.athlete
     where nc.athlete is null
  loop
    select * into cur from public.varsity_logs l
     where l.athlete_id = o.athlete and l.day_key = p_day_key;
    if not found then continue; end if;
    -- Not this boat's row (the rower's own, or another boat's): not ours to touch.
    if cur.boat_id is distinct from o.boat_id then continue; end if;
    -- The rower changed it since the boat wrote it: it is theirs now.
    if cur.minutes is distinct from o.minutes
       or cur.metres is distinct from o.metres
       or cur.category is distinct from 'water' then
      update public.varsity_logs set boat_id = null, boat_prev = null where id = cur.id;
      continue;
    end if;
    if cur.boat_prev is not null then
      update public.varsity_logs
         set minutes   = (cur.boat_prev->>'minutes')::int,
             metres    = (cur.boat_prev->>'metres')::int,
             category  = cur.boat_prev->>'category',
             title     = coalesce(cur.boat_prev->>'title', cur.title),
             boat_id   = null,
             boat_prev = null
       where id = cur.id;
    elsif coalesce(cur.note, '') = '' and cur.effort is null and nullif(cur.split, '') is null then
      delete from public.varsity_logs where id = cur.id;
    else
      update public.varsity_logs
         set minutes = null, metres = null, boat_id = null
       where id = cur.id;
    end if;
  end loop;

  -- 2. WRITE: everyone whose boat figures are new or different.
  for n in
    select nc.*
      from public.varsity_boat_crews(p_team, p_boats) nc
      left join public.varsity_boat_crews(p_team, p_old) oc on oc.athlete = nc.athlete
     where oc.athlete is null
        or oc.boat_id is distinct from nc.boat_id
        or oc.metres  is distinct from nc.metres
        or oc.minutes is distinct from nc.minutes
  loop
    select * into cur from public.varsity_logs l
     where l.athlete_id = n.athlete and l.day_key = p_day_key;
    if not found then
      insert into public.varsity_logs
        (athlete_id, log_date, period, day_key, source, title, category, minutes, metres, note, boat_id)
      values
        (n.athlete, d, per, p_day_key, 'plan', the_title, 'water', n.minutes, n.metres, '', n.boat_id)
      on conflict (athlete_id, day_key) do update
        set minutes  = excluded.minutes,
            metres   = excluded.metres,
            category = 'water',
            title    = excluded.title,
            boat_id  = excluded.boat_id;
    else
      update public.varsity_logs
         set minutes   = n.minutes,
             metres    = n.metres,
             category  = 'water',
             title     = the_title,
             log_date  = d,
             period    = per,
             boat_id   = n.boat_id,
             -- Remember the rower's own figures the first time a boat writes over them.
             boat_prev = case
                           when cur.boat_id is null then jsonb_build_object(
                             'minutes', cur.minutes, 'metres', cur.metres,
                             'category', cur.category, 'title', cur.title)
                           else cur.boat_prev
                         end
       where id = cur.id;
    end if;
  end loop;
end;
$function$;


create or replace function public.varsity_lineups_log_boats()
returns trigger language plpgsql security definer set search_path = public as $function$
begin
  if tg_op = 'DELETE' then
    perform public.varsity_log_boats(old.team_id, old.day_key, '[]'::jsonb, old.boats);
    return old;
  elsif tg_op = 'UPDATE' then
    perform public.varsity_log_boats(new.team_id, new.day_key, new.boats, old.boats);
  else
    perform public.varsity_log_boats(new.team_id, new.day_key, new.boats, null);
  end if;
  return new;
end;
$function$;

drop function if exists public.varsity_log_boats(text, jsonb, jsonb);
drop function if exists public.varsity_boat_crews(jsonb);

-- A rower saving their boat's metres: only on their own team's lineup.
create or replace function public.varsity_save_boat_work(p_day_key text, p_boat_id text, p_metres integer, p_minutes integer)
returns void language plpgsql security definer set search_path = public as $function$
declare
  my_team   uuid := public.varsity_my_team();
  the_boats jsonb;
  the_boat  jsonb;
  my_seat   text;
  allowed   boolean;
begin
  if auth.uid() is null or my_team is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  select l.boats into the_boats
    from public.varsity_lineups l
   where l.team_id = my_team and l.day_key = p_day_key
   for update;
  if not found then
    raise exception 'no such practice' using errcode = 'P0002';
  end if;

  select b.value into the_boat
    from jsonb_array_elements(coalesce(the_boats, '[]'::jsonb)) b
   where b.value->>'id' = p_boat_id;
  if the_boat is null then
    raise exception 'no such boat' using errcode = 'P0002';
  end if;

  allowed := public.varsity_is_team_coach(my_team);
  if not allowed then
    select p.data->'varsity'->>'rosterId' into my_seat
      from public.profiles p
     where p.id = auth.uid();
    allowed := nullif(my_seat, '') is not null and (
      exists (
        select 1 from jsonb_array_elements(coalesce(the_boat->'seats', '[]'::jsonb)) s
         where s.value->>'athleteId' = my_seat
      )
      or ((the_boat->>'hasCox')::boolean is true and the_boat->>'coxId' = my_seat)
    );
  end if;
  if not allowed then
    raise exception 'not in this boat' using errcode = '42501';
  end if;

  update public.varsity_lineups l
     set boats = (
           select jsonb_agg(
                    case when b.value->>'id' = p_boat_id
                         then b.value || jsonb_build_object('metres', p_metres, 'minutes', p_minutes)
                         else b.value
                    end
                    order by b.ordinality)
             from jsonb_array_elements(the_boats) with ordinality b
         ),
         updated_at = now()
   where l.team_id = my_team and l.day_key = p_day_key;
end;
$function$;

commit;
