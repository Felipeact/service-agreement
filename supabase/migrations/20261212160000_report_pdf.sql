-- Technical reports: the stored PDF of a sent report (Spec 14 of docs/prd/feature-technical-reports.md).
--
-- Door 1: a private bucket `report-pdfs` (PDF only, 25 MB). The key is `<org>/<report>/<name>.pdf`; reading and writing follow the
--         report named in the key, exactly like the photo bucket (`private.report_photo_access`). No update or delete policy.
-- Door 2: `attach_report_pdf` records the file's key and SHA-256 on the report, once. The lock already makes `pdf_path` and
--         `pdf_sha256` settable only from null; this function is the only way in, because a sent report has no update policy.
--
-- Reversible by hand: drop the function, the two policies and the bucket. No existing row is rewritten.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('report-pdfs', 'report-pdfs', false, 26214400, array['application/pdf']);

-- A PDF is written for a report that has been sent (not a draft) and read by whoever may read the report.
create policy report_pdfs_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'report-pdfs' and name ~ '\.pdf$' and (select private.report_photo_access(name, false))
    and not (select private.report_photo_access(name, true)));
create policy report_pdfs_select on storage.objects for select to authenticated
  using (bucket_id = 'report-pdfs' and (select private.report_photo_access(name, false)));

create function public.attach_report_pdf(p_report uuid, p_path text, p_sha256 text)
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
  if r.status = 'draft' then
    raise exception 'a draft has no PDF' using errcode = '55000', hint = 'still_draft';
  end if;
  if r.pdf_path is not null then
    raise exception 'the PDF is already stored' using errcode = '55000', hint = 'pdf_exists';
  end if;
  if p_sha256 is null or p_sha256 !~ '^[0-9a-f]{64}$' then
    raise exception 'the fingerprint is not a SHA-256' using errcode = '22023', hint = 'bad_fingerprint';
  end if;
  if p_path is null or p_path !~ concat('^', r.org_id::text, '/', r.id::text, '/[A-Za-z0-9._-]+\.pdf$') then
    raise exception 'the PDF key does not belong to this report' using errcode = '22023', hint = 'bad_path';
  end if;
  update public.technical_reports set pdf_path = p_path, pdf_sha256 = p_sha256 where id = p_report;
end $$;
revoke execute on function public.attach_report_pdf(uuid, text, text) from public, anon;
grant execute on function public.attach_report_pdf(uuid, text, text) to authenticated;
