-- ---------------------------------------------------------------------------
-- VARSITY: A TEAMMATE'S PHOTO AND BIO (owner, 2026-12-06: "can you make it so a
-- person can set up profile picture and short bio i think it would be fun").
--
-- 1. varsity_team_cards carries the bio (profiles.data.bio, the same field the
--    student side writes), so a teammate's card shows it under their name.
-- 2. varsity_teammate_photo(user): one teammate's photo, read when their card
--    opens. Kept out of the cards on purpose: every card loads with the roster,
--    and thirty photos on every roster read would be megabytes.
--    Only an approved member of a team the person is also approved on gets it.
--
-- UNDO
--   drop function if exists public.varsity_teammate_photo(uuid);
--   (and re-run db/varsity_team_cards_2026-09-27.sql for the cards without bio)
--
-- IDEMPOTENT, safe to re-run.
-- ---------------------------------------------------------------------------

create or replace function public.varsity_team_cards(p_team uuid)
returns table(user_id uuid, name text, class_year text, roster_id text, card jsonb)
language sql stable security definer set search_path = public as $$
  select
    m.user_id,
    coalesce(p.data ->> 'name', ''),
    coalesce(p.data ->> 'classYear', ''),
    nullif(p.data -> 'varsity' ->> 'rosterId', ''),
    jsonb_strip_nulls(jsonb_build_object(
      'teamYear',     p.data -> 'varsity' -> 'teamYear',
      'boatRole',     p.data -> 'varsity' -> 'boatRole',
      'side',         p.data -> 'varsity' -> 'side',
      'heightCm',     p.data -> 'varsity' -> 'heightCm',
      'weightKg',     p.data -> 'varsity' -> 'weightKg',
      'status',       p.data -> 'varsity' -> 'status',
      'prs',          p.data -> 'varsity' -> 'prs',
      'showCalendar', p.data -> 'varsity' -> 'showCalendar',
      'bio',          nullif(trim(p.data ->> 'bio'), '')
    ))
  from public.varsity_members m
  join public.profiles p on p.id = m.user_id
  where m.team_id = p_team
    and m.status = 'approved'
    and exists (
      select 1 from public.varsity_members me
      where me.team_id = p_team
        and me.user_id = auth.uid()
        and me.status  = 'approved'
    );
$$;

create or replace function public.varsity_teammate_photo(p_user uuid)
returns text
language sql stable security definer set search_path = public as $$
  select nullif(p.data ->> 'photo', '')
  from public.profiles p
  where p.id = p_user
    and exists (
      select 1
      from public.varsity_members them
      join public.varsity_members me on me.team_id = them.team_id
      where them.user_id = p_user and them.status = 'approved'
        and me.user_id = auth.uid() and me.status = 'approved'
    );
$$;

revoke all on function public.varsity_teammate_photo(uuid) from public, anon;
grant execute on function public.varsity_teammate_photo(uuid) to authenticated;
