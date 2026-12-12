-- Technical reports, slice 4 (photo storage) and retention. Run after fixture.sql (npm run test:db report_photos_retention).
-- Needs migrations 20261212100000 to 20261212150000. Org A has the module; uT is its technician, uT2 a second technician.
-- Storage's own size and type refusal is a Storage service behaviour a SQL recipe cannot drive: P0 asserts the bucket configuration.

reset role;
grant execute on all functions in schema tests to anon, authenticated;
select set_config('storage.allow_delete_query', 'true', true);
insert into auth.users (id, email, aud, role) values (tests.id('uT'), 'uT@example.test', 'authenticated', 'authenticated'), (tests.id('uT2'), 'uT2@example.test', 'authenticated', 'authenticated');
insert into public.memberships (org_id, user_id, role) values (tests.id('orgA'), tests.id('uT'), 'technician'), (tests.id('orgA'), tests.id('uT2'), 'technician');
insert into public.org_modules (org_id, module, granted_by) values (tests.id('orgA'), 'technical_reports', 'test');

create function tests.pk(p_org text, p_report text, p_name text) returns text language sql immutable as $$
  select tests.id(p_org)::text || '/' || p_report || '/' || tests.id(p_name)::text || '.jpg' $$;
create function tests.put_sql(p_key text) returns text language sql immutable as $$
  select format('insert into storage.objects (bucket_id, name, owner) values (''report-photos'', %L, null)', p_key) $$;
create function tests.draft(p_author text, p_email text) returns uuid language plpgsql as $$
declare rid uuid;
begin
  perform tests.act_as(p_author);
  rid := public.save_technical_report(null, jsonb_build_object('kind', 'diagnostic', 'workDate', '2026-12-11', 'clientName', 'Tidewater Hotel',
    'clientEmail', p_email, 'summary', '', 'description', 'Replaced the contactor.', 'authorName', 'Marcus Lee',
    'units', jsonb_build_array(jsonb_build_object('tag', 'RTU-3', 'type', 'Rooftop unit'))));
  reset role;
  return rid;
end $$;
grant execute on all functions in schema tests to anon, authenticated;

-- P0: the bucket is private, 10 MB, images only.
do $$
declare b storage.buckets;
begin
  select * into b from storage.buckets where id = 'report-photos';
  perform tests.ok('P0 bucket', b.public = false and b.file_size_limit = 10485760 and b.allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'], 'bucket configuration wrong');
end $$;

do $$
declare
  rid uuid := tests.draft('uT', 'dana@tidewater.example');
  other uuid := tests.draft('uT2', null);
  k text;
  n integer;
begin
  perform set_config('t.rid', rid::text, true);
  perform set_config('t.other', other::text, true);
  k := tests.pk('orgA', rid::text, 'p1');

  -- P1: the author of a draft stores and reads a photo under their own report; no one else does.
  perform tests.act_as('uT');
  execute tests.put_sql(k);
  perform tests.ok('P1 author reads', (select count(*) from storage.objects where bucket_id = 'report-photos' and name = k) = 1, 'author cannot read own photo');
  perform tests.expect_error('P1 other technician report', tests.put_sql(tests.pk('orgA', other::text, 'p2')), '42501');
  perform tests.expect_error('P1 no such report', tests.put_sql(tests.pk('orgA', tests.id('ghost')::text, 'p3')), '42501');
  perform tests.expect_error('P1 other org prefix', tests.put_sql(tests.pk('orgB', rid::text, 'p4')), '42501');
  perform tests.expect_error('P1 too few segments', tests.put_sql(tests.id('orgA')::text || '/' || tests.id('p5')::text || '.jpg'), '42501');
  reset role;
  perform tests.act_as('uT2');
  perform tests.ok('P1 other technician cannot read', (select count(*) from storage.objects where bucket_id = 'report-photos' and name = k) = 0, 'another technician read a photo');
  reset role;
  perform tests.act_as('uA');
  perform tests.ok('P1 owner reads', (select count(*) from storage.objects where bucket_id = 'report-photos' and name = k) = 1, 'owner cannot read a technician photo');
  reset role;
  perform tests.act_as('uB');
  perform tests.ok('P1 other org cannot read', (select count(*) from storage.objects where bucket_id = 'report-photos' and name = k) = 0, 'another org read a photo');
  reset role;
  perform tests.act_as_anon();
  perform tests.expect_error('P1 anon cannot read', $q$select count(*) from storage.objects where bucket_id = 'report-photos'$q$, '42501');
  reset role;

  -- P2: once the report is sent, no photo is added or removed.
  perform tests.act_as('uT');
  perform public.send_report(rid, 'none');
  perform tests.expect_error('P2 no insert after send', tests.put_sql(tests.pk('orgA', rid::text, 'p6')), '42501');
  delete from storage.objects where bucket_id = 'report-photos' and name = k;
  get diagnostics n = row_count;
  perform tests.ok('P2 no delete after send', n = 0, 'a photo of a sent report was deleted');
  reset role;
  perform tests.ok('P2 still there', (select count(*) from storage.objects where bucket_id = 'report-photos' and name = k) = 1, 'the photo is gone');
end $$;

-- P3: the photo row keeps to the key shape and the limit of 20 per unit.
do $$
declare
  rid uuid := tests.draft('uT', null);
  uid uuid;
  org uuid := tests.id('orgA');
  i integer;
begin
  select id into uid from public.technical_report_units where report_id = rid;
  perform tests.act_as('uT');
  perform tests.expect_error('P3 bad path', format($q$insert into public.technical_report_photos (org_id, report_id, unit_id, position, storage_path, content_type, bytes) values (%L, %L, %L, 0, 'x/y.jpg', 'image/jpeg', 100)$q$, org, rid, uid), '23514');
  for i in 1..20 loop
    insert into public.technical_report_photos (org_id, report_id, unit_id, position, storage_path, content_type, bytes)
    values (org, rid, uid, i, org::text || '/' || rid::text || '/' || tests.id('ph' || i)::text || '.jpg', 'image/jpeg', 100);
  end loop;
  perform tests.expect_hint('P3 the 21st', format($q$insert into public.technical_report_photos (org_id, report_id, unit_id, position, storage_path, content_type, bytes) values (%L, %L, %L, 21, %L, 'image/jpeg', 100)$q$,
    org, rid, uid, org::text || '/' || rid::text || '/' || tests.id('ph21')::text || '.jpg'), '23514', 'photos_limit');
  reset role;
end $$;

-- R1: redaction. A confirmed report loses the contact's email and sign-off name; nothing else moves; it is audited once.
do $$
declare
  rid uuid := tests.draft('uT', 'dana@tidewater.example');
  before_row public.technical_reports;
  after_row public.technical_reports;
  n integer;
begin
  perform tests.act_as('uT');
  perform public.send_report(rid, 'on_site', 'Dana Kerr', 'Facilities');
  reset role;
  select * into before_row from public.technical_reports where id = rid;
  perform tests.ok('R1 signed', before_row.signoff_name = 'Dana Kerr', 'the sign-off was not stored');

  perform tests.act_as('uT');
  perform tests.expect_error('R1 technician refused', format($q$select public.redact_report_personal_data(%L, 'Client asked')$q$, rid), 'P0002');
  reset role;
  perform tests.act_as('uB');
  perform tests.expect_error('R1 other org', format($q$select public.redact_report_personal_data(%L, 'Client asked')$q$, rid), 'P0002');
  reset role;
  perform tests.act_as('uA');
  perform tests.expect_hint('R1 reason needed', format($q$select public.redact_report_personal_data(%L, 'x')$q$, rid), '22023', 'reason_required');
  update public.technical_reports set client_email = null where id = rid;
  get diagnostics n = row_count;
  perform tests.ok('R1 no direct edit', n = 0, 'a sent report was updated directly');
  perform public.redact_report_personal_data(rid, 'Client asked for removal');
  perform tests.expect_hint('R1 once', format($q$select public.redact_report_personal_data(%L, 'Client asked again')$q$, rid), '55000', 'already_redacted');
  reset role;

  select * into after_row from public.technical_reports where id = rid;
  perform tests.ok('R1 personal data gone', after_row.client_email is null and after_row.signoff_name = '[removed]' and after_row.signoff_role is null, 'personal fields remain');
  perform tests.ok('R1 note', after_row.redacted_at is not null and after_row.redaction_reason = 'Client asked for removal', 'the redaction is not recorded');
  perform tests.ok('R1 content unchanged', (after_row.description, after_row.client_name, after_row.status, after_row.sent_at, after_row.signoff_at, after_row.signoff_mode)
    is not distinct from (before_row.description, before_row.client_name, before_row.status, before_row.sent_at, before_row.signoff_at, before_row.signoff_mode), 'the technical content changed');
  perform tests.ok('R1 audited', (select count(*) from public.technical_report_events where report_id = rid and kind = 'redacted') = 1, 'no single redacted event');

  perform tests.act_as('uA');
  perform tests.expect_hint('R1 a draft', format($q$select public.redact_report_personal_data(%L, 'Client asked')$q$, tests.draft('uA', null)), '55000', 'still_draft');
  reset role;
end $$;

-- R2: the reports past the retention period are listed for owners and admins only, and a redacted one drops out.
do $$
declare
  rid uuid := tests.draft('uT', 'old@tidewater.example');
begin
  perform tests.act_as('uT');
  perform public.send_report(rid, 'none');
  reset role;
  perform tests.ok('R2 default is 7', (select report_retention_years from public.org_settings where org_id = tests.id('orgA')) = 7, 'default retention is not 7 years');
  perform tests.expect_error('R2 range', format($q$update public.org_settings set report_retention_years = 0 where org_id = %L$q$, tests.id('orgA')), '23514');

  perform tests.act_as('uA');
  perform tests.ok('R2 new report is not due', not exists (select 1 from public.reports_past_retention() where report_id = rid), 'a fresh report is listed');
  reset role;
  -- Age the sent report by 8 years, bypassing the lock the way only the database owner can.
  set session_replication_role = replica;
  update public.technical_reports set sent_at = now() - interval '8 years', created_at = now() - interval '8 years' where id = rid;
  set session_replication_role = origin;

  perform tests.act_as('uA');
  perform tests.ok('R2 due for owner', exists (select 1 from public.reports_past_retention() where report_id = rid), 'an old report is not listed');
  reset role;
  perform tests.act_as('uT');
  perform tests.ok('R2 hidden from technician', not exists (select 1 from public.reports_past_retention()), 'a technician sees the list');
  reset role;
  perform tests.act_as('uB');
  perform tests.ok('R2 hidden from other org', not exists (select 1 from public.reports_past_retention() where report_id = rid), 'another org sees the list');
  reset role;
  perform tests.act_as_anon();
  perform tests.expect_error('R2 anon', 'select * from public.reports_past_retention()', '42501');
  reset role;
  perform tests.act_as('uA');
  perform public.redact_report_personal_data(rid, 'Past retention period');
  perform tests.ok('R2 redacted drops out', not exists (select 1 from public.reports_past_retention() where report_id = rid), 'a redacted report is still listed');
  reset role;
end $$;

reset role;
rollback;
select 'report_photos_retention: pass' as result;
