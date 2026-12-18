-- Field Reports: the report webhook fires again (SP-28, Felipe's choice of 2026-12-18: "Finished and emailed").
--
-- Until now the only event was `report.confirmed`, queued when a client confirmed a report through its link. SP-13 and SP-20 took
-- that link away, so the webhook never fired. Two events are added:
--   report.finished  when a report leaves draft (the `sent` audit event written by `send_report`, shown as Finished);
--   report.emailed   when the office emails the finished report to the client (a new `emailed` audit event, written by the app
--                    through `log_report_emailed` after the email provider accepts the message).
-- `report.confirmed` stays for any confirmation still written. Each report (each version is its own report) gets at most one
-- delivery per event: emailing the same report again does not send a second `report.emailed`.
--
-- The hand-off to n8n is unchanged on purpose: the envelope's `type` stays `report.confirmed`, which is the key n8n's events
-- workflow routes this lane on, so no n8n change or redeploy is needed. The app reads the real event from the claim.
--
-- Reversible by hand: restore the event check and default on report_webhook_deliveries, the kind check on
-- technical_report_events, the previous bodies of private.enqueue_report_webhook, public.report_webhook_claim and
-- public.report_webhook_state (migration 20261213110000), and drop public.log_report_emailed.

-- The audit trail learns the email.
alter table public.technical_report_events drop constraint technical_report_events_kind_check;
alter table public.technical_report_events
  add constraint technical_report_events_kind_check
  check (kind in ('created', 'edited', 'sent', 'signed', 'viewed', 'confirmed', 'exported', 'version_created', 'redacted', 'emailed'));

-- Deliveries carry which event they are for.
alter table public.report_webhook_deliveries drop constraint report_webhook_deliveries_event_check;
alter table public.report_webhook_deliveries alter column event drop default;
alter table public.report_webhook_deliveries
  add constraint report_webhook_deliveries_event_check
  check (event in ('report.finished', 'report.emailed', 'report.confirmed'));

-- One delivery for each finished, emailed or confirmed report, and only for a company that has set an address.
create or replace function private.enqueue_report_webhook()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_event text := case new.kind when 'sent' then 'report.finished' when 'emailed' then 'report.emailed' when 'confirmed' then 'report.confirmed' end;
begin
  if v_event is not null and exists (select 1 from public.report_webhooks w where w.org_id = new.org_id) then
    insert into public.report_webhook_deliveries (org_id, report_id, event) values (new.org_id, new.report_id, v_event)
    on conflict (report_id, event) do nothing;
  end if;
  return new;
end $$;
revoke execute on function private.enqueue_report_webhook() from public, anon, authenticated;

drop trigger technical_report_events_webhook on public.technical_report_events;
create trigger technical_report_events_webhook
after insert on public.technical_report_events
for each row when (new.kind in ('sent', 'emailed', 'confirmed'))
execute function private.enqueue_report_webhook();

-- The app records that the office emailed a finished report. Same rule as emailing it: an owner or admin of the report's company,
-- and never a draft. The events table takes no direct write from a member, so this function writes the row.
create function public.log_report_emailed(p_report uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  r public.technical_reports;
begin
  select * into r from public.technical_reports where id = p_report;
  if not found or not (select private.report_access(r.org_id, r.author_id)) then
    raise exception 'report not found' using errcode = 'P0002';
  end if;
  if not (select private.has_org_role(r.org_id, array['owner', 'admin'])) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if r.status = 'draft' then
    raise exception 'a draft is not emailed' using errcode = '55000', hint = 'still_draft';
  end if;
  insert into public.technical_report_events (org_id, report_id, kind) values (r.org_id, r.id, 'emailed');
end $$;
revoke execute on function public.log_report_emailed(uuid) from public, anon;
grant execute on function public.log_report_emailed(uuid) to authenticated;

-- The settings page also shows which event each message was for.
create or replace function public.report_webhook_state()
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
        'id', d.id, 'reportId', d.report_id, 'event', d.event, 'number', r.number, 'version', r.version, 'outcome', d.outcome,
        'attempts', d.delivery_attempts, 'httpStatus', d.http_status, 'error', d.result_error,
        'createdAt', d.created_at, 'finishedAt', d.finished_at) order by d.created_at desc)
      from (select * from public.report_webhook_deliveries x where x.org_id = v_org order by x.created_at desc limit 20) d
      join public.technical_reports r on r.id = d.report_id and r.org_id = d.org_id), '[]'::jsonb));
end $$;

-- The app's claim also says which event to send, when it happened, and when the report was finished.
create or replace function public.report_webhook_claim(p_body text, p_timestamp text, p_signature text)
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
    'attempt', d.delivery_attempts + 1, 'event', d.event, 'occurredAt', d.created_at,
    'report', jsonb_build_object('id', r.id, 'number', r.number, 'version', r.version, 'status', r.status,
                                 'finishedAt', r.sent_at, 'confirmedAt', r.signoff_at));
end $$;

revoke execute on function public.report_webhook_state(), public.report_webhook_claim(text, text, text) from public;
revoke execute on function public.report_webhook_state() from anon;
grant execute on function public.report_webhook_state() to authenticated;
grant execute on function public.report_webhook_claim(text, text, text) to anon, authenticated;
