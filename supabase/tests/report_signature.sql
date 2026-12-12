-- Technical reports: the drawn on-site signature. Run after fixture.sql (npm run test:db report_signature).
-- Needs migrations 20261212100000 to 20261212170000. Org A has the module; uT is its technician.

reset role;
grant execute on all functions in schema tests to anon, authenticated;
select set_config('storage.allow_delete_query', 'true', true);
insert into auth.users (id, email, aud, role) values (tests.id('uT'), 'uT@example.test', 'authenticated', 'authenticated');
insert into public.memberships (org_id, user_id, role) values (tests.id('orgA'), tests.id('uT'), 'technician');
insert into public.org_modules (org_id, module, granted_by) values (tests.id('orgA'), 'technical_reports', 'test');

create function tests.sig_key(p_report uuid, p_name text) returns text language sql immutable as $$
  select tests.id('orgA')::text || '/' || p_report::text || '/' || tests.id(p_name)::text || '.png' $$;
create function tests.sig_put(p_key text) returns text language sql immutable as $$
  select format('insert into storage.objects (bucket_id, name, owner) values (''report-photos'', %L, null)', p_key) $$;
create function tests.sig_draft() returns uuid language plpgsql as $$
declare rid uuid;
begin
  perform tests.act_as('uT');
  rid := public.save_technical_report(null, jsonb_build_object('kind', 'diagnostic', 'workDate', '2026-12-11', 'clientName', 'Tidewater Hotel',
    'clientEmail', 'dana@tidewater.example', 'summary', '', 'description', 'Replaced the contactor.', 'authorName', 'Marcus Lee', 'units', '[]'::jsonb));
  reset role;
  return rid;
end $$;
grant execute on all functions in schema tests to anon, authenticated;

do $$
declare
  rid uuid := tests.sig_draft();
  linked uuid := tests.sig_draft();
  k text;
  n integer;
begin
  -- S1: the image is uploaded while the report is a draft, then recorded once the report is signed on site.
  k := tests.sig_key(rid, 's1');
  perform tests.act_as('uT');
  execute tests.sig_put(k);
  perform tests.expect_hint('S1 not before it is sent', format($q$select public.attach_report_signature(%L, %L)$q$, rid, k), '55000', 'not_signed_on_site');
  perform public.send_report(rid, 'on_site', 'Dana Kerr', 'Facilities');
  perform tests.expect_hint('S1 key of another report', format($q$select public.attach_report_signature(%L, %L)$q$, rid, tests.sig_key(linked, 's1')), '22023', 'bad_path');
  perform tests.expect_hint('S1 not a png', format($q$select public.attach_report_signature(%L, %L)$q$, rid, replace(k, '.png', '.jpg')), '22023', 'bad_path');
  perform tests.expect_hint('S1 file must exist', format($q$select public.attach_report_signature(%L, %L)$q$, rid, tests.sig_key(rid, 'never')), '22023', 'file_missing');
  perform public.attach_report_signature(rid, k);
  perform tests.ok('S1 recorded', (select signoff_signature_path = k from public.technical_reports where id = rid), 'the signature was not recorded');
  perform tests.expect_hint('S1 once', format($q$select public.attach_report_signature(%L, %L)$q$, rid, k), '55000', 'signature_exists');
  reset role;

  -- S2: a link or no-confirmation report has no signature image; nobody else may add one.
  perform tests.act_as('uT');
  execute tests.sig_put(tests.sig_key(linked, 's2'));
  perform public.send_report(linked, 'link');
  perform tests.expect_error('S2 no upload after sending', tests.sig_put(tests.sig_key(linked, 's2late')), '42501');
  perform tests.expect_hint('S2 link report', format($q$select public.attach_report_signature(%L, %L)$q$, linked, tests.sig_key(linked, 's2')), '55000', 'not_signed_on_site');
  reset role;
  perform tests.act_as('uB');
  perform tests.expect_error('S2 other org', format($q$select public.attach_report_signature(%L, %L)$q$, rid, k), 'P0002');
  reset role;
  perform tests.act_as_anon();
  perform tests.expect_error('S2 anon', format($q$select public.attach_report_signature(%L, %L)$q$, rid, k), '42501');
  reset role;

  -- S3: the link cannot be replaced or removed directly; only a redaction removes it, and the rest stays as sent.
  perform tests.act_as('uA');
  update public.technical_reports set signoff_signature_path = null where id = rid;
  get diagnostics n = row_count;
  perform tests.ok('S3 no direct change', n = 0, 'a sent report was updated directly');
  reset role;
  -- The lock itself (as the table owner, past row-level security): a stored signature is neither replaced nor removed outside a redaction.
  perform tests.expect_error('S3 lock: replace', format($q$update public.technical_reports set signoff_signature_path = %L where id = %L$q$, tests.sig_key(rid, 'other'), rid), '55000');
  perform tests.expect_error('S3 lock: remove', format($q$update public.technical_reports set signoff_signature_path = null where id = %L$q$, rid), '55000');
  perform tests.act_as('uA');
  perform public.redact_report_personal_data(rid, 'Client asked for removal');
  reset role;
  perform tests.ok('S3 redaction removes the link', (select signoff_signature_path is null and signoff_name = '[removed]' and client_email is null and status = 'signed_on_site' from public.technical_reports where id = rid), 'the redaction did not remove the signature link');
end $$;

reset role;
rollback;
select 'report_signature: pass' as result;
