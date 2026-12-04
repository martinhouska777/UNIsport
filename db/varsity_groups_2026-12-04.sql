-- UNIsport, Varsity for real: teammates' workouts, groups, group pushes
-- 2026-12-04. Owner: "make it so people can see other people workouts and photos
-- in calendar", "we will make teams so leaderboards for individuals and for
-- groups", "if somebody in a group with other people saves a workout other
-- people will get notification".
-- ---------------------------------------------------------------------------
-- 1. A teammate's calendar reads their REAL logged sessions (it was the policy
--    held in db/varsity_teammate_logs_2026-09-27.sql). Approved members of the
--    same team, while the athlete leaves "Teammates see my calendar" on
--    (varsity_shares_calendar, db/varsity_team_cards_2026-09-27.sql). The
--    photo on a log follows: the log-photos read policy lets anyone who can read
--    the log open its photo (db/varsity_log_photos.sql).
-- 2. varsity_groups: one row per team, its groups as a list, set up by a coach
--    or a captain in the console's Settings. A person is in one group.
-- 3. group_log_push_targets(log): the phones of the others in your group, for
--    a session you have just saved (made in the last 10 minutes, yours), and
--    only for people who left the "Workouts" switch on (notifyGroupLogs).
--
-- UNDO
--   drop policy if exists "Teammate logs readable when shared" on public.varsity_logs;
--   drop function if exists public.group_log_push_targets(uuid);
--   drop function if exists public.varsity_save_groups(uuid, jsonb);
--   drop table if exists public.varsity_groups;
--
-- IDEMPOTENT, safe to re-run. Run in the Supabase SQL editor, or:
--   node scripts/run-sql.mjs db/varsity_groups_2026-12-04.sql
-- ---------------------------------------------------------------------------

-- 1. Teammates' logs -----------------------------------------------------------
drop policy if exists "Teammate logs readable when shared" on public.varsity_logs;
create policy "Teammate logs readable when shared"
  on public.varsity_logs for select
  to authenticated
  using (public.varsity_shares_calendar(athlete_id));

-- 2. Groups --------------------------------------------------------------------
create table if not exists public.varsity_groups (
  team_id    uuid primary key references public.varsity_teams(id) on delete cascade,
  groups     jsonb not null default '[]'::jsonb, -- [{ id, name, color, members: [user id] }]
  updated_by uuid,
  updated_at timestamptz not null default now()
);

alter table public.varsity_groups enable row level security;

drop policy if exists "Groups readable by the team" on public.varsity_groups;
create policy "Groups readable by the team"
  on public.varsity_groups for select
  using (public.varsity_my_role(team_id) is not null);

-- Writing goes through here only: a coach or a captain of that team.
create or replace function public.varsity_save_groups(p_team uuid, p_groups jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.varsity_can_admin(p_team) then
    raise exception 'Only a coach or captain may set up groups';
  end if;
  if jsonb_typeof(p_groups) <> 'array' then
    raise exception 'groups must be a list';
  end if;
  insert into public.varsity_groups (team_id, groups, updated_by, updated_at)
  values (p_team, p_groups, auth.uid(), now())
  on conflict (team_id) do update
    set groups = excluded.groups, updated_by = auth.uid(), updated_at = now();
end;
$$;

grant execute on function public.varsity_save_groups(uuid, jsonb) to authenticated;

-- 3. Who hears about a saved session --------------------------------------------
create or replace function public.group_log_push_targets(p_log uuid)
returns table (endpoint text, p256dh text, auth text)
language plpgsql stable security definer set search_path = public as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not authenticated'; end if;
  if not exists (
    select 1 from public.varsity_logs l
    where l.id = p_log
      and l.athlete_id = me
      and l.created_at > now() - interval '10 minutes'
  ) then
    raise exception 'not a session you just saved';
  end if;

  return query
    select distinct s.endpoint, s.p256dh, s.auth
    from public.varsity_members mine
    join public.varsity_groups g on g.team_id = mine.team_id
    cross join lateral jsonb_array_elements(g.groups) grp
    cross join lateral jsonb_array_elements_text(grp -> 'members') other_id
    join public.varsity_members them
      on them.team_id = mine.team_id
     and them.user_id::text = other_id
     and them.status = 'approved'
    join public.push_subscriptions s on s.user_id = them.user_id
    left join public.profiles p on p.id = them.user_id
    where mine.user_id = me
      and mine.status = 'approved'
      and (grp -> 'members') ? me::text
      and them.user_id <> me
      and coalesce((p.data ->> 'notifyGroupLogs')::boolean, true);
end;
$$;

grant execute on function public.group_log_push_targets(uuid) to authenticated;
