-- Technical reports: one webhook per company that is told when a client confirms a report.
-- Delivery goes through n8n, like the other automation, but as its own lane: this migration touches no existing outbox,
-- dispatcher or claim function. A confirmation queues one delivery (trigger), a cron job hands queued deliveries to n8n
-- (pg_net, signed with the shared automation secret), n8n calls the app, and the app claims the delivery, sends the signed
-- message to the company's address, and records the result. The company's secret is stored sealed by the app; the database
-- only keeps and returns it to the signed automation call, never to a member.

create table public.report_webhooks (
  org_id uuid primary key references public.orgs (id) on delete cascade,
  url text not null check (length(url) <= 500 and url ~ '^https://[^/?#@[:space:]]+([/?#][^[:space:]]*)?$'),
  secret_sealed text not null check (length(secret_sealed) between 1 and 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.report_webhooks enable row level security;
revoke all on public.report_webhooks from public, anon, authenticated;

create table public.report_webhook_deliveries (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs (id) on delete cascade,
  report_id uuid not null,
  event text not null default 'report.confirmed' check (event = 'report.confirmed'),
  -- The hand-off to n8n.
  status text not null default 'pending' check (status in ('pending', 'sending', 'sent', 'failed')),
  attempts integer not null default 0 check (attempts >= 0),
  available_at timestamptz not null default now(),
  dispatched_at timestamptz,
  request_id bigint,
  last_error text,
  -- What happened at the company's address: queued until delivered, or failed after the last try.
  outcome text not null default 'queued' check (outcome in ('queued', 'delivered', 'failed')),
  delivery_attempts integer not null default 0 check (delivery_attempts >= 0),
  http_status integer,
  result_error text check (result_error is null or length(result_error) <= 300),
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (report_id, org_id) references public.technical_reports (id, org_id) on delete cascade,
  unique (report_id, event)
);
create index report_webhook_deliveries_org_idx on public.report_webhook_deliveries (org_id, created_at desc);
create index report_webhook_deliveries_due_idx on public.report_webhook_deliveries (available_at) where status = 'pending';
alter table public.report_webhook_deliveries enable row level security;
revoke all on public.report_webhook_deliveries from public, anon, authenticated;

-- Exactly one delivery per confirmation, and only for a company that has set an address.
create function private.enqueue_report_webhook()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.report_webhooks w where w.org_id = new.org_id) then
    insert into public.report_webhook_deliveries (org_id, report_id) values (new.org_id, new.report_id)
    on conflict (report_id, event) do nothing;
  end if;
  return new;
end $$;
revoke execute on function private.enqueue_report_webhook() from public, anon, authenticated;
create trigger technical_report_events_webhook
after insert on public.technical_report_events
for each row when (new.kind = 'confirmed')
execute function private.enqueue_report_webhook();

-- Owner and admin set, replace or remove the address. The secret is made and sealed by the app, which shows it once.
create function public.set_report_webhook(p_url text, p_secret_sealed text)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_org uuid;
begin
  select m.org_id into v_org from public.memberships m where m.user_id = (select auth.uid()) limit 1;
  if v_org is null or not (select private.has_module(v_org, 'technical_reports'))
     or not (select private.has_org_role(v_org, array['owner', 'admin'])) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  insert into public.report_webhooks as w (org_id, url, secret_sealed) values (v_org, p_url, p_secret_sealed)
  on conflict (org_id) do update set url = excluded.url, secret_sealed = excluded.secret_sealed, updated_at = now();
end $$;

create function public.clear_report_webhook()
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_org uuid;
begin
  select m.org_id into v_org from public.memberships m where m.user_id = (select auth.uid()) limit 1;
  if v_org is null or not (select private.has_module(v_org, 'technical_reports'))
     or not (select private.has_org_role(v_org, array['owner', 'admin'])) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  delete from public.report_webhooks where org_id = v_org;
end $$;

-- What the settings page shows: the address and the latest deliveries. The secret is never returned.
create function public.report_webhook_state()
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_org uuid;
begin
  select m.org_id into v_org from public.memberships m where m.user_id = (select auth.uid()) limit 1;
  if v_org is null or not (select private.has_module(v_org, 'technical_reports'))
     or not (select private.has_org_role(v_org, array['owner', 'admin'])) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'url', (select w.url from public.report_webhooks w where w.org_id = v_org),
    'deliveries', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', d.id, 'reportId', d.report_id, 'number', r.number, 'version', r.version, 'outcome', d.outcome,
        'attempts', d.delivery_attempts, 'httpStatus', d.http_status, 'error', d.result_error,
        'createdAt', d.created_at, 'finishedAt', d.finished_at) order by d.created_at desc)
      from (select * from public.report_webhook_deliveries x where x.org_id = v_org order by x.created_at desc limit 20) d
      join public.technical_reports r on r.id = d.report_id and r.org_id = d.org_id), '[]'::jsonb));
end $$;

revoke execute on function public.set_report_webhook(text, text), public.clear_report_webhook(), public.report_webhook_state() from public, anon;
grant execute on function public.set_report_webhook(text, text), public.clear_report_webhook(), public.report_webhook_state() to authenticated;

-- Hands queued deliveries to n8n, the same way private.dispatch_outbox does for agreement events: pending, sending while the
-- request is in flight, sent when n8n answers 2xx, back to pending with a longer wait otherwise, failed after 8 tries.
-- Does nothing while either Vault secret is missing.
create function private.dispatch_report_webhooks()
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
  v_backoff constant integer[] := array[1, 5, 15, 60, 240, 720, 1440];
  v_ts text;
  v_body jsonb;
  v_request bigint;
  v_error text;
  r record;
begin
  select s.decrypted_secret into v_url from vault.decrypted_secrets s where s.name = 'n8n_events_url';
  select s.decrypted_secret into v_secret from vault.decrypted_secrets s where s.name = 'automation_hmac_secret';
  if v_url is null or v_secret is null then
    return;
  end if;
  if not pg_try_advisory_xact_lock(hashtext('report-webhook-dispatch')) then
    return;
  end if;

  for r in
    select d.id, d.dispatched_at, x.status_code, x.timed_out, x.error_msg, x.answered
    from public.report_webhook_deliveries d
    left join lateral (
      select h.status_code, h.timed_out, h.error_msg, true as answered
      from net._http_response h where h.id = d.request_id order by h.created desc limit 1) x on true
    where d.status = 'sending'
    for update of d skip locked
  loop
    if r.answered and r.status_code between 200 and 299 then
      update public.report_webhook_deliveries set status = 'sent' where id = r.id;
    elsif r.answered or r.dispatched_at < now() - interval '10 minutes' then
      v_error := case
        when r.answered is null then 'no response within 10 minutes'
        when r.timed_out then 'timed out'
        when r.status_code is null then coalesce(nullif(r.error_msg, ''), 'no status')
        else 'HTTP ' || r.status_code end;
      update public.report_webhook_deliveries
      set attempts = attempts + 1,
          last_error = v_error,
          status = case when attempts + 1 >= 8 then 'failed' else 'pending' end,
          outcome = case when attempts + 1 >= 8 then 'failed' else outcome end,
          result_error = case when attempts + 1 >= 8 then 'The delivery service could not be reached.' else result_error end,
          finished_at = case when attempts + 1 >= 8 then now() else finished_at end,
          available_at = case when attempts + 1 >= 8 then available_at
                              else now() + make_interval(mins => v_backoff[attempts + 1]) end
      where id = r.id;
    end if;
  end loop;

  for r in
    select d.id, d.org_id, d.report_id, d.created_at from public.report_webhook_deliveries d
    where d.status = 'pending' and d.outcome = 'queued' and d.available_at <= now()
    order by d.available_at, d.id
    limit 50
    for update skip locked
  loop
    -- The envelope n8n's events workflow routes on: the type picks the workflow.
    v_body := jsonb_build_object('deliveryId', r.id, 'type', 'report.confirmed', 'entityType', 'technical_report',
                                 'entityId', r.report_id, 'orgId', r.org_id, 'payload', '{}'::jsonb, 'occurredAt', r.created_at);
    v_ts := floor(extract(epoch from now()))::bigint::text;
    v_request := net.http_post(
      url := v_url,
      body := v_body,
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'X-SA-Timestamp', v_ts,
        'X-SA-Signature', 'sha256=' || encode(extensions.hmac(v_ts || '.' || v_body::text, v_secret, 'sha256'), 'hex')));
    update public.report_webhook_deliveries set status = 'sending', request_id = v_request, dispatched_at = now() where id = r.id;
  end loop;
end $$;
revoke execute on function private.dispatch_report_webhooks() from public, anon, authenticated;

select cron.schedule('report-webhook-dispatch', '* * * * *', 'select private.dispatch_report_webhooks()');

-- n8n's signed calls: the database checks the signature itself (the app holds no secret), like private.automation_request.
create function private.report_webhook_call(p_body text, p_timestamp text, p_signature text)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_secret text;
  v jsonb;
begin
  select s.decrypted_secret into v_secret from vault.decrypted_secrets s where s.name = 'automation_hmac_secret';
  if v_secret is null or p_body is null or p_signature is null or p_timestamp is null or p_timestamp !~ '^[0-9]{1,12}$'
     or abs(floor(extract(epoch from now()))::bigint - p_timestamp::bigint) > 300
     or p_signature is distinct from 'sha256=' || encode(extensions.hmac(p_timestamp || '.' || p_body, v_secret, 'sha256'), 'hex') then
    raise exception 'bad or stale signature' using errcode = '42501';
  end if;
  begin
    v := p_body::jsonb;
  exception when others then
    raise exception 'the body is not JSON' using errcode = '22023';
  end;
  if jsonb_typeof(v) is distinct from 'object' or jsonb_typeof(v -> 'deliveryId') is distinct from 'string'
     or (v ->> 'deliveryId') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    raise exception 'deliveryId is required' using errcode = '22023';
  end if;
  return v;
end $$;
revoke execute on function private.report_webhook_call(text, text, text) from public, anon, authenticated;

-- The app asks what to send. Answers `send` with the address, the sealed secret and the identifiers, `done` when the
-- delivery already has its final result (n8n repeating itself), or `removed` when the company took its address away.
create function public.report_webhook_claim(p_body text, p_timestamp text, p_signature text)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v jsonb := private.report_webhook_call(p_body, p_timestamp, p_signature);
  d public.report_webhook_deliveries;
  w public.report_webhooks;
  r public.technical_reports;
begin
  select * into d from public.report_webhook_deliveries where id = (v ->> 'deliveryId')::uuid for update;
  if not found then
    raise exception 'unknown delivery' using errcode = 'P0002';
  end if;
  if d.outcome <> 'queued' then
    return jsonb_build_object('state', 'done', 'outcome', d.outcome);
  end if;
  select * into w from public.report_webhooks where org_id = d.org_id;
  if not found then
    update public.report_webhook_deliveries
    set outcome = 'failed', result_error = 'The address was removed before this was sent.', finished_at = now()
    where id = d.id;
    return jsonb_build_object('state', 'removed');
  end if;
  select * into r from public.technical_reports where id = d.report_id and org_id = d.org_id;
  -- Identifiers only: no client name, address, contact or text. The receiver reads the report through the API.
  return jsonb_build_object('state', 'send', 'url', w.url, 'secretSealed', w.secret_sealed, 'deliveryId', d.id,
    'attempt', d.delivery_attempts + 1,
    'report', jsonb_build_object('id', r.id, 'number', r.number, 'version', r.version, 'status', r.status, 'confirmedAt', r.signoff_at));
end $$;

-- The app reports how the send went. Six tries in all: a failure before the sixth stays queued for n8n's next try.
create function public.report_webhook_complete(p_body text, p_timestamp text, p_signature text, p_result jsonb)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v jsonb := private.report_webhook_call(p_body, p_timestamp, p_signature);
  d public.report_webhook_deliveries;
  v_ok boolean;
  v_status integer;
  v_error text;
begin
  if jsonb_typeof(p_result) is distinct from 'object' or jsonb_typeof(p_result -> 'ok') is distinct from 'boolean' then
    raise exception 'result.ok is required' using errcode = '22023';
  end if;
  v_ok := (p_result ->> 'ok')::boolean;
  v_status := case when (p_result ->> 'httpStatus') ~ '^[0-9]{3}$' then (p_result ->> 'httpStatus')::integer end;
  v_error := left(nullif(btrim(coalesce(p_result ->> 'error', '')), ''), 300);
  select * into d from public.report_webhook_deliveries where id = (v ->> 'deliveryId')::uuid for update;
  if not found then
    raise exception 'unknown delivery' using errcode = 'P0002';
  end if;
  if d.outcome <> 'queued' then
    return jsonb_build_object('outcome', d.outcome, 'attempts', d.delivery_attempts);
  end if;
  update public.report_webhook_deliveries
  set delivery_attempts = delivery_attempts + 1,
      http_status = v_status,
      result_error = case when v_ok then null else coalesce(v_error, 'The receiver did not accept it.') end,
      outcome = case when v_ok then 'delivered' when delivery_attempts + 1 >= 6 then 'failed' else 'queued' end,
      finished_at = case when v_ok or delivery_attempts + 1 >= 6 then now() end
  where id = d.id
  returning * into d;
  return jsonb_build_object('outcome', d.outcome, 'attempts', d.delivery_attempts);
end $$;

revoke execute on function public.report_webhook_claim(text, text, text), public.report_webhook_complete(text, text, text, jsonb) from public;
grant execute on function public.report_webhook_claim(text, text, text), public.report_webhook_complete(text, text, text, jsonb) to anon, authenticated;
