-- Technical reports: a daily allowance for "Tidy my words", per member, so one person cannot run up the AI bill.
-- The counter lives in a table no member can read or write; two functions take and give back one use. The day is the
-- America/Vancouver calendar day, the same clock as the other AI allowances. The limit is passed by the server action, which
-- keeps it in one place in the app (domain constant); a member who calls the function directly can only use up their own count.
create table public.report_tidy_uses (
  org_id uuid not null references public.orgs (id) on delete cascade,
  user_id uuid not null,
  used_on date not null,
  uses integer not null check (uses >= 0),
  primary key (org_id, user_id, used_on)
);
alter table public.report_tidy_uses enable row level security;
-- No policy on purpose: only the functions below, which run as their owner, touch the rows.
revoke all on public.report_tidy_uses from public, anon, authenticated;

create function public.take_report_tidy_use(p_limit integer)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_org uuid;
  v_user uuid := (select auth.uid());
  v_day date := (now() at time zone 'America/Vancouver')::date;
  v_uses integer;
begin
  if p_limit is null or p_limit < 1 or p_limit > 1000 then
    raise exception 'invalid limit' using errcode = '22023';
  end if;
  select m.org_id into v_org from public.memberships m where m.user_id = v_user limit 1;
  if v_org is null or not (select private.has_module(v_org, 'technical_reports'))
     or not (select private.has_org_role(v_org, array['owner', 'admin', 'technician'])) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  -- One statement, so two taps at once cannot both take the last use.
  insert into public.report_tidy_uses as t (org_id, user_id, used_on, uses) values (v_org, v_user, v_day, 1)
  on conflict (org_id, user_id, used_on) do update set uses = t.uses + 1 where t.uses < p_limit
  returning t.uses into v_uses;
  if v_uses is null then
    return jsonb_build_object('allowed', false, 'used', p_limit, 'limit', p_limit);
  end if;
  return jsonb_build_object('allowed', true, 'used', v_uses, 'limit', p_limit);
end $$;

-- Gives one use back when the AI could not answer, so a provider failure does not cost the member a suggestion.
create function public.give_back_report_tidy_use()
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
  update public.report_tidy_uses
     set uses = greatest(uses - 1, 0)
   where user_id = v_user and used_on = (now() at time zone 'America/Vancouver')::date;
end $$;

revoke execute on function public.take_report_tidy_use(integer), public.give_back_report_tidy_use() from public, anon;
grant execute on function public.take_report_tidy_use(integer), public.give_back_report_tidy_use() to authenticated;
