-- Technical reports, slice 4 (photos) and the retention rule (Spec 20 of docs/prd/feature-technical-reports.md).
--
-- Door 1: a private storage bucket for report photos. The key is `<org>/<report>/<uuid>.<jpg|png|webp>`; who may write or read an
--         object follows the report named in the key (the same `report_access` rule as the tables), and writes need a draft.
-- Door 2: a limit of 20 photos per unit, and the shape of `storage_path`.
-- Door 3: retention. A per-company period (default 7 years), the sent reports past it, and an audited, owner-or-admin-only
--         removal of the site contact's personal data from a locked report. Everything else on the report stays as sent.
--
-- Reversible by hand: drop the three storage policies and the bucket, the photo trigger, the two functions below, then the
-- column and constraint changes in reverse order. No existing row is rewritten.

-- ---------------------------------------------------------------------------------------------------------------------
-- Door 1: the bucket. Private: a photo is read only through a short-lived signed link the app asks for.
-- The browser re-encodes every photo to JPEG (which drops location data); PNG and WebP stay allowed for the same re-encoder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('report-photos', 'report-photos', false, 10485760, array['image/jpeg', 'image/png', 'image/webp']);

-- True when the caller may use the report named by the object key. `uuid_or_null` makes a malformed segment a refusal, not an error.
create function private.report_photo_access(p_name text, p_require_draft boolean)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select p_name ~* '^[0-9a-f-]{36}/[0-9a-f-]{36}/[^/]+$'
     and exists (
       select 1 from public.technical_reports r
       where r.org_id = private.uuid_or_null(split_part(p_name, '/', 1))
         and r.id = private.uuid_or_null(split_part(p_name, '/', 2))
         and (not p_require_draft or r.status = 'draft')
         and private.report_access(r.org_id, r.author_id)
     )
$$;
revoke execute on function private.report_photo_access(text, boolean) from public, anon;
grant execute on function private.report_photo_access(text, boolean) to authenticated;

create policy report_photos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'report-photos' and (select private.report_photo_access(name, true)));
create policy report_photos_select on storage.objects for select to authenticated
  using (bucket_id = 'report-photos' and (select private.report_photo_access(name, false)));
-- Delete needs a draft: a photo of a sent report cannot be removed. No update policy.
create policy report_photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'report-photos' and (select private.report_photo_access(name, true)));

-- ---------------------------------------------------------------------------------------------------------------------
-- Door 2: the key shape and the limit. The table is empty (nothing wrote photos before this migration).
-- The report segment is not tied to the row's own report: a correction copies the rows and keeps pointing at the same file.
alter table public.technical_report_photos
  add constraint technical_report_photos_path_shape
  check (storage_path ~ concat('^', org_id::text, '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$'));

create function private.technical_report_photo_limit()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.technical_report_photos p where p.unit_id = new.unit_id) >= 20 then
    raise exception 'a unit holds at most 20 photos' using errcode = '23514', hint = 'photos_limit';
  end if;
  return new;
end $$;
create trigger technical_report_photos_limit before insert on public.technical_report_photos
  for each row execute function private.technical_report_photo_limit();

-- ---------------------------------------------------------------------------------------------------------------------
-- Door 3: retention.
alter table public.org_settings
  add column report_retention_years integer not null default 7 check (report_retention_years between 1 and 15);

alter table public.technical_reports
  add column redacted_at timestamptz,
  add column redaction_reason text check (redaction_reason is null or length(redaction_reason) between 3 and 500),
  add constraint technical_reports_redaction_pair check ((redacted_at is null) = (redaction_reason is null));

alter table public.technical_report_events drop constraint technical_report_events_kind_check;
alter table public.technical_report_events
  add constraint technical_report_events_kind_check
  check (kind in ('created', 'edited', 'sent', 'signed', 'viewed', 'confirmed', 'exported', 'version_created', 'redacted'));

-- The lock gains one narrow exception, raised only inside `redact_report_personal_data`: the client's email and the sign-off name
-- and role may be removed (never changed to another value), together with the redaction note. Nothing else moves.
create or replace function private.technical_reports_guard()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  flexible text[] := array['status', 'signoff_mode', 'signoff_name', 'signoff_role', 'signoff_at', 'pdf_path', 'pdf_sha256', 'updated_at', 'redacted_at', 'redaction_reason', 'client_email'];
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

-- Removes the site contact's personal data from one sent report: the client's email, and the name and role of whoever signed or
-- confirmed (replaced by a plain marker so the sign-off still reads as having happened). Owners and admins only. Audited.
-- Free-text fields can name people too; those are the owner's to review, so they are left as sent.
create function public.redact_report_personal_data(p_report uuid, p_reason text)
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
         redacted_at = now(),
         redaction_reason = btrim(p_reason)
   where id = p_report;
  perform set_config('app.report_redact', 'off', true);
  -- A link that was never used could still be opened; remove them with the email.
  delete from public.technical_report_links where report_id = p_report and used_at is null;
  insert into public.technical_report_events (org_id, report_id, kind) values (r.org_id, p_report, 'redacted');
end $$;
revoke execute on function public.redact_report_personal_data(uuid, text) from public, anon;
grant execute on function public.redact_report_personal_data(uuid, text) to authenticated;

-- Sent reports older than the company's retention period that still hold personal data, newest first. Owners and admins only.
create function public.reports_past_retention()
returns table (report_id uuid, number integer, version integer, client_name text, sent_at timestamptz)
language sql stable security definer
set search_path = ''
as $$
  select r.id, r.number, r.version, r.client_name, r.sent_at
  from public.technical_reports r
  left join public.org_settings s on s.org_id = r.org_id
  where r.status <> 'draft' and r.redacted_at is null
    and r.sent_at < now() - make_interval(years => coalesce(s.report_retention_years, 7))
    and (select private.has_module(r.org_id, 'technical_reports'))
    and (select private.has_org_role(r.org_id, array['owner', 'admin']))
  order by r.sent_at desc
  limit 200
$$;
revoke execute on function public.reports_past_retention() from public, anon;
grant execute on function public.reports_past_retention() to authenticated;
