-- UNIsport, WINTER POINTS: athletes pick their own team (owner, 2026-12-05:
-- "just make the teams and make it so people can join them").
--
-- The captain still sets the teams up in the Coach Console. An approved member
-- of the team joins one of them from the standings (Profile, Winter points), or
-- leaves the one they are on. Both the draft and the published config move, so
-- the next Publish keeps who joined.
--
--   wp_place(doc, uid, team): `doc` with `uid` taken out of every team and put
--   into `team` (null = out of all of them). A team's captain who leaves it
--   stops being its captain.
--
-- UNDO
--   drop function if exists public.varsity_join_winter_team(uuid, text);
--   drop function if exists public.wp_place(jsonb, text, text);
--
-- Safe to run twice.

create or replace function public.wp_place(doc jsonb, uid text, team text)
returns jsonb language sql immutable as $$
  select case
    when doc is null or jsonb_typeof(doc -> 'teams') is distinct from 'array' then doc
    else jsonb_set(doc, '{teams}', coalesce((
      select jsonb_agg(
        jsonb_set(
          jsonb_set(t, '{members}',
            coalesce((
              select jsonb_agg(m)
              from jsonb_array_elements_text(coalesce(t -> 'members', '[]'::jsonb)) m
              where m <> uid
            ), '[]'::jsonb)
            || case when t ->> 'id' = team then jsonb_build_array(uid) else '[]'::jsonb end
          ),
          '{captain}',
          case
            when t ->> 'captain' = uid and t ->> 'id' is distinct from team then '""'::jsonb
            else coalesce(t -> 'captain', '""'::jsonb)
          end
        )
        order by ord
      )
      from jsonb_array_elements(doc -> 'teams') with ordinality as x(t, ord)
    ), '[]'::jsonb))
  end
$$;

create or replace function public.varsity_join_winter_team(p_team uuid, p_wp_team text)
returns void language plpgsql security definer set search_path = public as $$
declare
  me  uuid := auth.uid();
  cfg jsonb;
begin
  if me is null then raise exception 'not authenticated'; end if;
  if not exists (
    select 1 from public.varsity_members
    where team_id = p_team and user_id = me and status = 'approved'
  ) then
    raise exception 'Not on this team';
  end if;

  select config into cfg from public.varsity_winter_points where team_id = p_team for update;
  if cfg is null then raise exception 'No winter points yet'; end if;
  if p_wp_team is not null and not exists (
    select 1 from jsonb_array_elements(cfg -> 'teams') t where t ->> 'id' = p_wp_team
  ) then
    raise exception 'No such team';
  end if;

  update public.varsity_winter_points
     set config     = public.wp_place(config, me::text, p_wp_team),
         draft      = public.wp_place(draft, me::text, p_wp_team),
         updated_at = now()
   where team_id = p_team;
end;
$$;

grant execute on function public.varsity_join_winter_team(uuid, text) to authenticated;
