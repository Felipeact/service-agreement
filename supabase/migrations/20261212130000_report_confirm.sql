-- Technical reports, slice 6: the client's confirmation link (.specs/features/technical-reports/plan.md, flow step 6).
-- The app makes a random token and sends only its SHA-256 here; the database never sees the token. A link works once, for
-- 14 days. The client reads and confirms through two functions that anon may run; nothing else is open to anon.

create table public.technical_report_links (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs (id) on delete cascade,
  report_id uuid not null,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (report_id, org_id) references public.technical_reports (id, org_id) on delete cascade
);
create index technical_report_links_report_idx on public.technical_report_links (report_id);
alter table public.technical_report_links enable row level security;
-- No policy and no privilege: only the definer functions below touch this table.
revoke all on public.technical_report_links from anon, authenticated;

-- Makes (or re-makes) the link of a report awaiting confirmation. Older unused links stop working. Returns when it expires.
create function public.create_report_link(p_report uuid, p_token_hash text)
returns timestamptz
language plpgsql security definer
set search_path = ''
as $$
declare
  r public.technical_reports;
  v_expires timestamptz := now() + interval '14 days';
begin
  select * into r from public.technical_reports where id = p_report for update;
  if not found or not (select private.report_access(r.org_id, r.author_id)) then
    raise exception 'report not found' using errcode = 'P0002';
  end if;
  if r.status <> 'awaiting_confirmation' then
    raise exception 'only a report awaiting confirmation has a link' using errcode = '55000', hint = 'not_awaiting';
  end if;
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'bad token hash' using errcode = '22023', hint = 'bad_token';
  end if;
  delete from public.technical_report_links where report_id = r.id and used_at is null;
  insert into public.technical_report_links (org_id, report_id, token_hash, expires_at) values (r.org_id, r.id, p_token_hash, v_expires);
  return v_expires;
end $$;
revoke execute on function public.create_report_link(uuid, text) from public, anon;
grant execute on function public.create_report_link(uuid, text) to authenticated;

-- What the client sees. `state` is one of ok, invalid, expired, used. Only content the client already knows from the work: no
-- ids, no emails, no author account. A view is logged at most once every ten minutes.
create function public.report_confirm_view(p_token_hash text)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  l public.technical_report_links;
  r public.technical_reports;
  v_org text;
begin
  select * into l from public.technical_report_links where token_hash = p_token_hash;
  if not found then
    return jsonb_build_object('state', 'invalid');
  end if;
  select * into r from public.technical_reports where id = l.report_id;
  if l.used_at is not null or r.status = 'confirmed' then
    return jsonb_build_object('state', 'used', 'report', 'TR-' || lpad(r.number::text, 4, '0'));
  end if;
  if l.expires_at <= now() then
    return jsonb_build_object('state', 'expired');
  end if;
  select o.name into v_org from public.orgs o where o.id = r.org_id;
  if not exists (select 1 from public.technical_report_events e where e.report_id = r.id and e.kind = 'viewed' and e.at > now() - interval '10 minutes') then
    insert into public.technical_report_events (org_id, report_id, kind, actor_id) values (r.org_id, r.id, 'viewed', null);
  end if;
  return jsonb_build_object(
    'state', 'ok',
    'company', v_org,
    'report', 'TR-' || lpad(r.number::text, 4, '0'),
    'version', r.version,
    'kind', r.kind,
    'workDate', r.work_date,
    'clientName', r.client_name,
    'siteAddress', r.site_address,
    'summary', r.summary,
    'description', r.description,
    'recommendedWork', to_jsonb(r.recommended_work),
    'technician', r.author_name,
    'expiresAt', l.expires_at,
    'units', coalesce((
      select jsonb_agg(jsonb_build_object(
        'tag', u.tag, 'type', u.type, 'model', u.model, 'serial', u.serial,
        'items', coalesce((select jsonb_agg(jsonb_build_object('description', i.description, 'result', i.result, 'note', i.note) order by i.position)
                           from public.technical_report_items i where i.unit_id = u.id), '[]'::jsonb)
      ) order by u.position)
      from public.technical_report_units u where u.report_id = r.id), '[]'::jsonb));
end $$;
revoke execute on function public.report_confirm_view(text) from public;
grant execute on function public.report_confirm_view(text) to anon, authenticated;

-- The client confirms, once. Returns ok, invalid, expired or used. A confirmed report keeps who confirmed and when.
create function public.confirm_report(p_token_hash text, p_name text, p_role text default null)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  l public.technical_report_links;
  r public.technical_reports;
begin
  if coalesce(btrim(p_name), '') = '' or length(btrim(p_name)) > 200 then
    raise exception 'enter your name' using errcode = '22023', hint = 'name_missing';
  end if;
  select * into l from public.technical_report_links where token_hash = p_token_hash for update;
  if not found then
    return 'invalid';
  end if;
  select * into r from public.technical_reports where id = l.report_id for update;
  if l.used_at is not null or r.status = 'confirmed' then
    return 'used';
  end if;
  if l.expires_at <= now() then
    return 'expired';
  end if;
  if r.status <> 'awaiting_confirmation' then
    return 'invalid';
  end if;
  perform set_config('app.report_send', 'on', true);
  update public.technical_reports
  set status = 'confirmed', signoff_name = btrim(p_name), signoff_role = nullif(left(btrim(coalesce(p_role, '')), 200), ''), signoff_at = now()
  where id = r.id;
  perform set_config('app.report_send', 'off', true);
  update public.technical_report_links set used_at = now() where id = l.id;
  insert into public.technical_report_events (org_id, report_id, kind, actor_id) values (r.org_id, r.id, 'confirmed', null);
  return 'ok';
end $$;
revoke execute on function public.confirm_report(text, text, text) from public;
grant execute on function public.confirm_report(text, text, text) to anon, authenticated;
