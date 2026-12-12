-- Technical reports: the client's drawn signature for an on-site sign-off (Spec 15 of docs/prd/feature-technical-reports.md).
--
-- The image is a PNG in the private `report-photos` bucket, written while the report is still a draft (the same key rule as a photo)
-- and recorded on the report once it is `signed_on_site`, by `attach_report_signature`. After that it cannot be replaced; only a
-- redaction removes the link to it (the file itself can only be deleted by the project owner, because a sent report's files are
-- locked against the API).
--
-- Reversible by hand: drop the function, restore the two functions from 20261212150000, drop the constraint and the column.

alter table public.technical_reports add column signoff_signature_path text;
alter table public.technical_reports
  add constraint technical_reports_signature_shape
  check (signoff_signature_path is null or signoff_signature_path ~ concat('^', org_id::text, '/', id::text, '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.png$'));

create or replace function private.technical_reports_guard()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  flexible text[] := array['status', 'signoff_mode', 'signoff_name', 'signoff_role', 'signoff_at', 'pdf_path', 'pdf_sha256', 'updated_at', 'redacted_at', 'redaction_reason', 'client_email', 'signoff_signature_path'];
  is_redaction boolean := coalesce(current_setting('app.report_redact', true), '') = 'on';
begin
  if tg_op = 'DELETE' then
    if old.status <> 'draft' then
      raise exception 'a sent report cannot be deleted' using errcode = '55000', hint = 'report_locked';
    end if;
    return old;
  end if;

  if new.org_id <> old.org_id or new.id <> old.id or new.number <> old.number or new.version <> old.version or new.author_id <> old.author_id then
    raise exception 'identity of a report cannot change' using errcode = '55000', hint = 'report_locked';
  end if;

  if old.status = 'draft' then
    if new.status <> 'draft' and coalesce(current_setting('app.report_send', true), '') <> 'on' then
      raise exception 'a report is sent with send_report' using errcode = '55000', hint = 'use_send_report';
    end if;
    return new;
  end if;

  -- Not a draft any more.
  if (to_jsonb(new) - flexible) is distinct from (to_jsonb(old) - flexible) then
    raise exception 'a sent report cannot be edited; create a new version' using errcode = '55000', hint = 'report_locked';
  end if;
  -- The client's email and the redaction note move only inside a redaction, and the email only to null.
  -- The signature image is set once, and afterwards only a redaction may remove it (never replace it).
  if new.signoff_signature_path is distinct from old.signoff_signature_path
     and not (old.signoff_signature_path is null and old.status = 'signed_on_site' and new.signoff_signature_path is not null)
     and not (is_redaction and new.signoff_signature_path is null) then
    raise exception 'the signature of a sent report is set once' using errcode = '55000', hint = 'report_locked';
  end if;
  if not is_redaction and (new.client_email is distinct from old.client_email or new.redacted_at is distinct from old.redacted_at or new.redaction_reason is distinct from old.redaction_reason) then
    raise exception 'a sent report cannot be edited; create a new version' using errcode = '55000', hint = 'report_locked';
  end if;
  if is_redaction and (new.client_email is not null or new.status <> old.status or new.signoff_mode is distinct from old.signoff_mode or new.signoff_at is distinct from old.signoff_at or new.pdf_path is distinct from old.pdf_path) then
    raise exception 'a redaction only removes personal data' using errcode = '55000', hint = 'report_locked';
  end if;
  if new.status <> old.status and not (old.status = 'awaiting_confirmation' and new.status = 'confirmed' and coalesce(current_setting('app.report_send', true), '') = 'on') then
    raise exception 'that status change is not allowed' using errcode = '55000', hint = 'report_locked';
  end if;
  if not is_redaction and new.status = old.status and (new.signoff_mode, new.signoff_name, new.signoff_role, new.signoff_at) is distinct from (old.signoff_mode, old.signoff_name, old.signoff_role, old.signoff_at) then
    raise exception 'the sign-off cannot change' using errcode = '55000', hint = 'report_locked';
  end if;
  if old.pdf_path is not null and (new.pdf_path is distinct from old.pdf_path or new.pdf_sha256 is distinct from old.pdf_sha256) then
    raise exception 'the PDF of a sent report is set once' using errcode = '55000', hint = 'report_locked';
  end if;
  return new;
end $$;

create or replace function public.redact_report_personal_data(p_report uuid, p_reason text)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  r public.technical_reports;
begin
  select * into r from public.technical_reports t where t.id = p_report;
  if not found or not (select private.has_module(r.org_id, 'technical_reports')) or not (select private.has_org_role(r.org_id, array['owner', 'admin'])) then
    raise exception 'report not found' using errcode = 'P0002';
  end if;
  if r.status = 'draft' then
    raise exception 'a draft is edited, not redacted' using errcode = '55000', hint = 'still_draft';
  end if;
  if r.redacted_at is not null then
    raise exception 'already redacted' using errcode = '55000', hint = 'already_redacted';
  end if;
  if p_reason is null or length(btrim(p_reason)) not between 3 and 500 then
    raise exception 'a reason of 3 to 500 characters is required' using errcode = '22023', hint = 'reason_required';
  end if;

  perform set_config('app.report_redact', 'on', true);
  update public.technical_reports
     set client_email = null,
         signoff_name = case when signoff_name is null then null else '[removed]' end,
         signoff_role = null,
         signoff_signature_path = null,
         redacted_at = now(),
         redaction_reason = btrim(p_reason)
   where id = p_report;
  perform set_config('app.report_redact', 'off', true);
  -- A link that was never used could still be opened; remove them with the email.
  delete from public.technical_report_links where report_id = p_report and used_at is null;
  insert into public.technical_report_events (org_id, report_id, kind) values (r.org_id, p_report, 'redacted');
end $$;


create function public.attach_report_signature(p_report uuid, p_path text)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  r public.technical_reports;
begin
  select * into r from public.technical_reports t where t.id = p_report;
  if not found or not (select private.report_access(r.org_id, r.author_id)) then
    raise exception 'report not found' using errcode = 'P0002';
  end if;
  if r.status <> 'signed_on_site' then
    raise exception 'only a report signed on site has a signature' using errcode = '55000', hint = 'not_signed_on_site';
  end if;
  if r.signoff_signature_path is not null then
    raise exception 'the signature is already stored' using errcode = '55000', hint = 'signature_exists';
  end if;
  if p_path is null or p_path !~ concat('^', r.org_id::text, '/', r.id::text, '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.png$') then
    raise exception 'the signature key does not belong to this report' using errcode = '22023', hint = 'bad_path';
  end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'report-photos' and o.name = p_path) then
    raise exception 'the signature file was not uploaded' using errcode = '22023', hint = 'file_missing';
  end if;
  update public.technical_reports set signoff_signature_path = p_path where id = p_report;
end $$;
revoke execute on function public.attach_report_signature(uuid, text) from public, anon;
grant execute on function public.attach_report_signature(uuid, text) to authenticated;
