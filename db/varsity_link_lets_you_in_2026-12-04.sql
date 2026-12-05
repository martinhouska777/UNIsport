-- A team link lets you straight in (owner, 2026-12-04: "make it so whoever i send
-- the link can be a athlete in team and i dont need to verify him").
--
-- Redeeming any team link now makes you an approved athlete at once: no waiting
-- room, no captain approving you. Every link (old and new) is auto-approve, new
-- links are by default, and anyone still waiting from an older link is let in.
-- Expiry, max uses, a personal link's email and the team's email domain still apply.

alter table public.varsity_invites alter column auto_approve set default true;
update public.varsity_invites set auto_approve = true where auto_approve = false;

-- Anyone already waiting from a link is let in now.
update public.varsity_members set status = 'approved'
where status = 'pending' and role = 'athlete';

create or replace function public.varsity_redeem_invite(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  i record; t record; v_email text; v_existing record;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select lower(u.email) into v_email from auth.users u where u.id = auth.uid();

  -- Lock the row so two people redeeming the last seat at once can't both win.
  select * into i from public.varsity_invites where code = upper(trim(p_code)) for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'unknown'); end if;

  select * into t from public.varsity_teams where id = i.team_id;

  -- Already on this team? Someone left waiting by an older link is let in now.
  select * into v_existing from public.varsity_members
  where team_id = i.team_id and user_id = auth.uid();
  if found then
    if v_existing.status = 'pending' then
      update public.varsity_members set status = 'approved'
      where team_id = i.team_id and user_id = auth.uid();
      v_existing.status := 'approved';
    end if;
    return jsonb_build_object('ok', true, 'status', v_existing.status,
                              'role', v_existing.role, 'team_name', t.name, 'already', true);
  end if;

  if i.revoked_at is not null then
    return jsonb_build_object('ok', false, 'reason', 'revoked');
  elsif i.expires_at < now() then
    return jsonb_build_object('ok', false, 'reason', 'expired');
  elsif i.uses >= i.max_uses then
    return jsonb_build_object('ok', false, 'reason', 'used_up');
  end if;

  -- A personal link works for exactly one address.
  if i.email_lock is not null and i.email_lock <> v_email then
    return jsonb_build_object('ok', false, 'reason', 'wrong_email');
  end if;

  -- The university email rule: 'harvard.edu' also accepts 'college.harvard.edu'.
  if t.email_domain is not null
     and v_email not like ('%@' || t.email_domain)
     and v_email not like ('%.' || t.email_domain) then
    return jsonb_build_object('ok', false, 'reason', 'wrong_domain', 'email_domain', t.email_domain);
  end if;

  insert into public.varsity_members (team_id, user_id, role, status, invite_id)
  values (i.team_id, auth.uid(), 'athlete', 'approved', i.id);

  update public.varsity_invites set uses = uses + 1 where id = i.id;

  return jsonb_build_object('ok', true, 'status', 'approved', 'role', 'athlete',
                            'team_name', t.name, 'already', false);
end $$;
