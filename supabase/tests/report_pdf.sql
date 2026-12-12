-- Technical reports: the stored PDF. Run after fixture.sql (npm run test:db report_pdf).
-- Needs migrations 20261212100000 to 20261212160000. Org A has the module; uT is its technician.
-- Storage's own type refusal is a Storage service behaviour a SQL recipe cannot drive: F0 asserts the bucket configuration.

reset role;
grant execute on all functions in schema tests to anon, authenticated;
select set_config('storage.allow_delete_query', 'true', true);
insert into auth.users (id, email, aud, role) values (tests.id('uT'), 'uT@example.test', 'authenticated', 'authenticated');
insert into public.memberships (org_id, user_id, role) values (tests.id('orgA'), tests.id('uT'), 'technician');
insert into public.org_modules (org_id, module, granted_by) values (tests.id('orgA'), 'technical_reports', 'test');

create function tests.pdf_key(p_report uuid, p_name text) returns text language sql immutable as $$
  select tests.id('orgA')::text || '/' || p_report::text || '/' || p_name || '.pdf' $$;
create function tests.pdf_put(p_key text) returns text language sql immutable as $$
  select format('insert into storage.objects (bucket_id, name, owner) values (''report-pdfs'', %L, null)', p_key) $$;
grant execute on all functions in schema tests to anon, authenticated;

do $$
declare
  b storage.buckets;
  rid uuid;
  draft uuid;
  k text;
  sha text := repeat('a', 64);
  n integer;
begin
  select * into b from storage.buckets where id = 'report-pdfs';
  perform tests.ok('F0 bucket', b.public = false and b.file_size_limit = 26214400 and b.allowed_mime_types = array['application/pdf'], 'bucket configuration wrong');

  perform tests.act_as('uA');
  rid := public.save_technical_report(null, jsonb_build_object('kind', 'diagnostic', 'workDate', '2026-12-11', 'clientName', 'Tidewater Hotel',
    'summary', '', 'description', 'Replaced the contactor.', 'authorName', 'Owner', 'units', '[]'::jsonb));
  draft := public.save_technical_report(null, jsonb_build_object('kind', 'diagnostic', 'workDate', '2026-12-11', 'clientName', 'Draft Co',
    'summary', '', 'description', 'x', 'authorName', 'Owner', 'units', '[]'::jsonb));
  reset role;

  -- F1: a draft has no PDF, in the bucket or on the row.
  k := tests.pdf_key(draft, 'f1');
  perform tests.act_as('uA');
  perform tests.expect_error('F1 no file for a draft', tests.pdf_put(k), '42501');
  perform tests.expect_hint('F1 no row for a draft', format($q$select public.attach_report_pdf(%L, %L, %L)$q$, draft, k, sha), '55000', 'still_draft');

  -- F2: once sent, the owner stores the file and records it once.
  perform public.send_report(rid, 'none');
  k := tests.pdf_key(rid, 'f2');
  execute tests.pdf_put(k);
  perform tests.expect_hint('F2 bad fingerprint', format($q$select public.attach_report_pdf(%L, %L, 'abc')$q$, rid, k), '22023', 'bad_fingerprint');
  perform tests.expect_hint('F2 other report key', format($q$select public.attach_report_pdf(%L, %L, %L)$q$, rid, tests.pdf_key(draft, 'f2'), sha), '22023', 'bad_path');
  perform tests.expect_hint('F2 not a pdf key', format($q$select public.attach_report_pdf(%L, %L, %L)$q$, rid, replace(k, '.pdf', '.exe'), sha), '22023', 'bad_path');
  perform public.attach_report_pdf(rid, k, sha);
  perform tests.expect_hint('F2 once', format($q$select public.attach_report_pdf(%L, %L, %L)$q$, rid, tests.pdf_key(rid, 'f2b'), repeat('b', 64)), '55000', 'pdf_exists');
  perform tests.ok('F2 recorded', (select pdf_path = k and pdf_sha256 = sha from public.technical_reports where id = rid), 'the PDF was not recorded');
  perform tests.ok('F2 owner reads', (select count(*) from storage.objects where bucket_id = 'report-pdfs' and name = k) = 1, 'owner cannot read');
  reset role;

  -- F3: nobody else.
  perform tests.act_as('uB');
  perform tests.expect_error('F3 other org file', tests.pdf_put(tests.pdf_key(rid, 'f3')), '42501');
  perform tests.expect_error('F3 other org row', format($q$select public.attach_report_pdf(%L, %L, %L)$q$, rid, tests.pdf_key(rid, 'f3'), sha), 'P0002');
  perform tests.ok('F3 other org cannot read', (select count(*) from storage.objects where bucket_id = 'report-pdfs' and name = k) = 0, 'another org read a PDF');
  reset role;
  perform tests.act_as('uT');
  perform tests.ok('F3 other technician cannot read', (select count(*) from storage.objects where bucket_id = 'report-pdfs' and name = k) = 0, 'a technician read an office report PDF');
  perform tests.expect_error('F3 technician row', format($q$select public.attach_report_pdf(%L, %L, %L)$q$, rid, tests.pdf_key(rid, 'f3t'), sha), 'P0002');
  reset role;
  perform tests.act_as_anon();
  perform tests.expect_error('F3 anon', format($q$select public.attach_report_pdf(%L, %L, %L)$q$, rid, k, sha), '42501');
  reset role;

  -- F4: a stored PDF is not replaced or deleted through the API.
  perform tests.act_as('uA');
  delete from storage.objects where bucket_id = 'report-pdfs' and name = k;
  get diagnostics n = row_count;
  perform tests.ok('F4 no delete', n = 0, 'a stored PDF was deleted');
  reset role;
end $$;

reset role;
rollback;
select 'report_pdf: pass' as result;
