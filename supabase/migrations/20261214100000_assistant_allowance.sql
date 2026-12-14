-- Technical reports: a daily allowance of live assistant time, per member, so one person cannot run up the voice and AI bill.
-- Same pattern as the tidy allowance: a counter no member can read or write, two functions that run as their owner. The day is the
-- America/Vancouver calendar day. Starting a session takes ("reserves") up to the session length from what is left; ending it gives
-- back the part that was not used. The limit and session length are passed by the server action, which keeps them in one place (domain
-- constants); a member calling the functions directly can only change their own count.
create table public.assistant_seconds (
  org_id uuid not null references public.orgs (id) on delete cascade,
  user_id uuid not null,
  used_on date not null,
  seconds integer not null check (seconds >= 0),
  primary key (org_id, user_id, used_on)
);
alter table public.assistant_seconds enable row level security;
-- No policy on purpose: only the functions below touch the rows.
revoke all on public.assistant_seconds from public, anon, authenticated;

-- Reserves up to p_grant seconds, never more than what is left of p_limit today. One locked row, so two phones at once cannot both
-- take the last minutes.
create function public.take_assistant_seconds(p_limit integer, p_grant integer)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_org uuid;
  v_user uuid := (select auth.uid());
  v_day date := (now() at time zone 'America/Vancouver')::date;
  v_used integer;
  v_got integer;
begin
  if p_limit is null or p_limit < 60 or p_limit > 86400 or p_grant is null or p_grant < 60 or p_grant > 10800 then
    raise exception 'invalid limit' using errcode = '22023';
  end if;
  select m.org_id into v_org from public.memberships m where m.user_id = v_user limit 1;
  if v_org is null or not (select private.has_module(v_org, 'technical_reports'))
     or not (select private.has_org_role(v_org, array['owner', 'admin', 'technician'])) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  insert into public.assistant_seconds (org_id, user_id, used_on, seconds) values (v_org, v_user, v_day, 0)
  on conflict (org_id, user_id, used_on) do nothing;
  select a.seconds into v_used from public.assistant_seconds a
   where a.org_id = v_org and a.user_id = v_user and a.used_on = v_day for update;
  v_got := least(p_grant, p_limit - v_used);
  -- Under a minute left is not a useful session.
  if v_got < 60 then
    return jsonb_build_object('allowed', false, 'granted', 0, 'remaining', greatest(p_limit - v_used, 0));
  end if;
  update public.assistant_seconds a set seconds = a.seconds + v_got
   where a.org_id = v_org and a.user_id = v_user and a.used_on = v_day;
  return jsonb_build_object('allowed', true, 'granted', v_got, 'remaining', p_limit - v_used - v_got);
end $$;

-- Gives back the seconds of a session that were not used. Never below zero, and never more than one session's worth at a time.
create function public.give_back_assistant_seconds(p_seconds integer)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
begin
  if v_user is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_seconds is null or p_seconds < 0 or p_seconds > 10800 then
    raise exception 'invalid seconds' using errcode = '22023';
  end if;
  update public.assistant_seconds
     set seconds = greatest(seconds - p_seconds, 0)
   where user_id = v_user and used_on = (now() at time zone 'America/Vancouver')::date;
end $$;

revoke execute on function public.take_assistant_seconds(integer, integer), public.give_back_assistant_seconds(integer) from public, anon;
grant execute on function public.take_assistant_seconds(integer, integer), public.give_back_assistant_seconds(integer) to authenticated;
