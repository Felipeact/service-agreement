-- Technical reports, slice 7: exporting leaves a mark in the audit trail. Run after fixture.sql (npm run test:db report_export).
-- Needs migrations 20261212100000 to 20261212140000. Org A has the module; uT is its technician.

reset role;
grant execute on all functions in schema tests to anon, authenticated;
insert into auth.users (id, email, aud, role) values (tests.id('uT'), 'uT@example.test', 'authenticated', 'authenticated');
insert into public.memberships (org_id, user_id, role) values (tests.id('orgA'), tests.id('uT'), 'technician');
insert into public.org_modules (org_id, module, granted_by) values (tests.id('orgA'), 'technical_reports', 'test');

do $$
declare
  rid uuid;
begin
  perform tests.act_as('uT');
  rid := public.save_technical_report(null, jsonb_build_object('kind', 'diagnostic', 'workDate', '2026-12-11', 'clientName', 'Harbour Cafe',
    'summary', '', 'description', 'Found a tripped breaker.', 'authorName', 'Marcus Lee', 'units', '[]'::jsonb));
  perform tests.expect_hint('E1 a draft is not exported', format($q$select public.log_report_export(%L)$q$, rid), '55000', 'still_draft');
  perform public.send_report(rid, 'none');
  perform public.log_report_export(rid);
  perform tests.ok('E1 logged', (select count(*) from public.technical_report_events where report_id = rid and kind = 'exported' and actor_id = tests.id('uT')) = 1, 'the export was not logged with its actor');
  perform tests.expect_error('E1 no direct write', format($q$insert into public.technical_report_events (org_id, report_id, kind) values (%L, %L, 'exported')$q$, tests.id('orgA'), rid), '42501');
  reset role;
  perform tests.act_as('uB');
  perform tests.expect_error('E2 other org', format($q$select public.log_report_export(%L)$q$, rid), 'P0002');
  reset role;
  perform tests.act_as_anon();
  perform tests.expect_error('E2 anon', format($q$select public.log_report_export(%L)$q$, rid), '42501');
  reset role;
end $$;

reset role;
rollback;
select 'report_export: pass' as result;
