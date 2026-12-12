-- Technical reports, database side (.specs/features/technical-reports/plan.md, slice 2).
-- Run after fixture.sql (npm run test:db technical_reports). Fixture: org A owner uA, estimator uE, viewer uV; org B owner uB; uX has
-- no membership. Org A has the module, org B does not. The technician role arrives in slice 3, so its policy path is tested there.
-- Expected values come from the plan, never read back from the migration. Migration: 20261212100000_technical_reports.sql.

reset role;
grant execute on all functions in schema tests to anon, authenticated;

insert into public.org_modules (org_id, module, granted_by) values (tests.id('orgA'), 'technical_reports', 'test');

-- T1: an owner with the module creates reports that stand alone (no customer, site, agreement or asset); numbers count up per org.
do $$
begin
  perform tests.act_as('uA');
  insert into public.technical_reports (id, org_id, kind, work_date, client_name, author_name, description)
    values (tests.id('rep1'), tests.id('orgA'), 'preventive_maintenance', '2026-12-11', 'Tidewater Hotel', 'Elena Marsh', 'Replaced filters.');
  insert into public.technical_reports (id, org_id, kind, work_date, client_name, author_name)
    values (tests.id('rep2'), tests.id('orgA'), 'diagnostic', '2026-12-11', 'Bayview Dental', 'Elena Marsh');
  perform tests.ok('T1 first number', (select number from public.technical_reports where id = tests.id('rep1')) = 1, 'first report is not 1');
  perform tests.ok('T1 second number', (select number from public.technical_reports where id = tests.id('rep2')) = 2, 'second report is not 2');
  perform tests.ok('T1 version', (select version from public.technical_reports where id = tests.id('rep1')) = 1, 'version is not 1');
  perform tests.ok('T1 standalone', (select customer_id is null and site_id is null and agreement_id is null from public.technical_reports where id = tests.id('rep1')), 'a link was set');
  perform tests.ok('T1 created event', tests.count(format($q$select count(*) from public.technical_report_events where report_id = %L and kind = 'created'$q$, tests.id('rep1'))) = 1, 'no created event');
  reset role;
  -- Numbering is per org: org B (no module, so inserted as the table owner) starts at 1.
  insert into public.technical_reports (id, org_id, kind, work_date, client_name, author_id, author_name)
    values (tests.id('repB'), tests.id('orgB'), 'diagnostic', '2026-12-11', 'Harbourline Foods', tests.id('uB'), 'Bea');
  perform tests.ok('T1 org B numbering', (select number from public.technical_reports where id = tests.id('repB')) = 1, 'org B did not start at 1');
end $$;

-- T2: without the module an owner reads nothing and writes nothing, and cannot reach another org's report by id.
do $$
begin
  perform tests.act_as('uB');
  perform tests.ok('T2 no module, no rows', tests.count('select count(*) from public.technical_reports') = 0, 'org B owner saw reports');
  perform tests.expect_error('T2 no module, no insert', format($q$insert into public.technical_reports (org_id, kind, work_date, client_name, author_name) values (%L, 'diagnostic', '2026-12-11', 'x', 'y')$q$, tests.id('orgB')), '42501');
  perform tests.ok('T2 cross-tenant id', tests.count(format('select count(*) from public.technical_reports where id = %L', tests.id('rep1'))) = 0, 'org B read an org A report by id');
  perform tests.expect_rows('T2 cross-tenant update', format($q$update public.technical_reports set summary = 'x' where id = %L$q$, tests.id('rep1')), 0);
  perform tests.expect_rows('T2 cross-tenant delete', format($q$delete from public.technical_reports where id = %L$q$, tests.id('rep1')), 0);
  perform tests.expect_error('T2 cross-tenant send', format($q$select public.send_report(%L, 'none')$q$, tests.id('rep1')), 'P0002');
  perform tests.expect_error('T2 cross-tenant version', format($q$select public.create_report_version(%L, 'x')$q$, tests.id('rep1')), 'P0002');
  perform tests.ok('T2 modules', public.my_modules() = '{}', 'org B has a module');
end $$;

-- T3: an estimator and a viewer of the org that has the module still see no reports (owner and admin only until technicians).
do $$
declare
  u text;
begin
  foreach u in array array['uE', 'uV'] loop
    perform tests.act_as(u);
    perform tests.ok('T3 ' || u || ' sees none', tests.count('select count(*) from public.technical_reports') = 0, u || ' saw reports');
    perform tests.expect_error('T3 ' || u || ' cannot insert', format($q$insert into public.technical_reports (org_id, kind, work_date, client_name, author_name) values (%L, 'diagnostic', '2026-12-11', 'x', 'y')$q$, tests.id('orgA')), '42501');
    perform tests.ok('T3 ' || u || ' modules', public.my_modules() = array['technical_reports'], u || ' modules wrong');
    reset role;
  end loop;
  perform tests.act_as('uX');
  perform tests.ok('T3 non-member modules', public.my_modules() = '{}', 'a non-member has a module');
  reset role;
  perform tests.act_as_anon();
  perform tests.expect_error('T3 anon cannot read', 'select count(*) from public.technical_reports', '42501');
  perform tests.expect_error('T3 anon cannot read modules table', 'select count(*) from public.org_modules', '42501');
  reset role;
end $$;

-- T4: the author cannot be someone else, a link cannot cross orgs, and a photo path must start with the org.
do $$
begin
  perform tests.act_as('uA');
  perform tests.expect_error('T4 author spoof', format($q$insert into public.technical_reports (org_id, kind, work_date, client_name, author_id, author_name) values (%L, 'diagnostic', '2026-12-11', 'x', %L, 'y')$q$, tests.id('orgA'), tests.id('uV')), '42501');
  perform tests.expect_error('T4 customer of another org', format($q$insert into public.technical_reports (org_id, kind, work_date, client_name, author_name, customer_id) values (%L, 'diagnostic', '2026-12-11', 'x', 'y', %L)$q$, tests.id('orgA'), tests.id('custB')), '23503');
  perform tests.expect_error('T4 an unknown kind', format($q$insert into public.technical_reports (org_id, kind, work_date, client_name, author_name) values (%L, 'visit', '2026-12-11', 'x', 'y')$q$, tests.id('orgA')), '23514');
  -- A real link in the same org is fine.
  insert into public.technical_reports (id, org_id, kind, work_date, client_name, author_name, customer_id, site_id, agreement_id)
    values (tests.id('repLinked'), tests.id('orgA'), 'diagnostic', '2026-12-11', 'Customer A', 'Elena', tests.id('custA'), tests.id('siteA'), tests.id('agrA'));
  insert into public.technical_report_units (id, org_id, report_id, position, type) values (tests.id('uPhoto'), tests.id('orgA'), tests.id('repLinked'), 0, 'Rooftop unit');
  perform tests.expect_error('T4 photo outside the org folder', format($q$insert into public.technical_report_photos (org_id, report_id, unit_id, position, storage_path, content_type, bytes) values (%L, %L, %L, 0, 'other-org/a.jpg', 'image/jpeg', 100)$q$, tests.id('orgA'), tests.id('repLinked'), tests.id('uPhoto')), '23514');
  reset role;
end $$;

-- T5: sending needs a description, equipment, answered checklist items, an email for a link and a name for an on-site signature;
-- each refusal names its reason.
do $$
begin
  perform tests.act_as('uA');
  -- rep2 is a diagnostic with no description yet.
  perform tests.expect_hint('T5 description', format($q$select public.send_report(%L, 'none')$q$, tests.id('rep2')), '55000', 'description_missing');
  -- rep1 is preventive maintenance with a description but no equipment.
  perform tests.expect_hint('T5 units', format($q$select public.send_report(%L, 'none')$q$, tests.id('rep1')), '55000', 'units_missing');
  insert into public.technical_report_units (id, org_id, report_id, position, tag, type, model, serial, asset_id)
    values (tests.id('rep1u1'), tests.id('orgA'), tests.id('rep1'), 0, 'RTU-1', 'Rooftop unit', 'Carrier 48TC', '3819K', tests.id('assetA'));
  insert into public.technical_report_items (org_id, report_id, unit_id, position, description, result)
    values (tests.id('orgA'), tests.id('rep1'), tests.id('rep1u1'), 0, 'Replace filters', null);
  perform tests.expect_hint('T5 unanswered', format($q$select public.send_report(%L, 'none')$q$, tests.id('rep1')), '55000', 'unanswered_items');
  update public.technical_report_items set result = 'done' where unit_id = tests.id('rep1u1');
  perform tests.expect_hint('T5 link needs email', format($q$select public.send_report(%L, 'link')$q$, tests.id('rep1')), '55000', 'client_email_missing');
  perform tests.expect_hint('T5 signature needs name', format($q$select public.send_report(%L, 'on_site')$q$, tests.id('rep1')), '55000', 'signoff_name_missing');
  perform tests.expect_hint('T5 bad mode', format($q$select public.send_report(%L, 'carrier_pigeon')$q$, tests.id('rep1')), '22023', 'bad_mode');
  -- Changing status by hand is refused: only send_report moves a draft on.
  perform tests.expect_hint('T5 no manual status', format($q$update public.technical_reports set status = 'sent' where id = %L$q$, tests.id('rep1')), '55000', 'use_send_report');
  reset role;
end $$;

-- T6: a successful on-site send records the sign-off and its events, and the report becomes a record.
do $$
declare
  status text;
begin
  perform tests.act_as('uA');
  status := public.send_report(tests.id('rep1'), 'on_site', 'Dana Reyes', 'Facility manager');
  perform tests.ok('T6 status', status = 'signed_on_site', 'status is ' || status);
  perform tests.ok('T6 sign-off', (select signoff_name = 'Dana Reyes' and signoff_role = 'Facility manager' and signoff_mode = 'on_site' and signoff_at is not null and sent_at is not null and sent_by = tests.id('uA') from public.technical_reports where id = tests.id('rep1')), 'sign-off not stored');
  perform tests.ok('T6 events', tests.count(format($q$select count(*) from public.technical_report_events where report_id = %L and kind in ('created', 'sent', 'signed')$q$, tests.id('rep1'))) = 3, 'created, sent and signed events missing');
  perform tests.expect_hint('T6 sent twice', format($q$select public.send_report(%L, 'none')$q$, tests.id('rep1')), '55000', 'report_locked');
  -- Through the API (as the owner) an edit or a delete finds nothing to change: the policies only expose drafts.
  perform tests.expect_rows('T6 owner edit finds no draft', format($q$update public.technical_reports set description = 'changed' where id = %L$q$, tests.id('rep1')), 0);
  perform tests.expect_rows('T6 owner delete finds no draft', format($q$delete from public.technical_reports where id = %L$q$, tests.id('rep1')), 0);
  -- Rows of a sent report cannot be added to, changed or removed, even though the owner can still read them.
  perform tests.expect_hint('T6 add a unit', format($q$insert into public.technical_report_units (org_id, report_id, position, type) values (%L, %L, 5, 'x')$q$, tests.id('orgA'), tests.id('rep1')), '55000', 'report_locked');
  perform tests.expect_hint('T6 change an item', format($q$update public.technical_report_items set result = 'na' where report_id = %L$q$, tests.id('rep1')), '55000', 'report_locked');
  perform tests.expect_hint('T6 remove a unit', format($q$delete from public.technical_report_units where report_id = %L$q$, tests.id('rep1')), '55000', 'report_locked');
  reset role;
  -- Even a role that bypasses the policies (the table owner) cannot rewrite or delete it.
  perform tests.expect_hint('T6 trigger blocks an edit', format($q$update public.technical_reports set description = 'changed' where id = %L$q$, tests.id('rep1')), '55000', 'report_locked');
  perform tests.expect_hint('T6 trigger blocks a delete', format($q$delete from public.technical_reports where id = %L$q$, tests.id('rep1')), '55000', 'report_locked');
  perform tests.expect_hint('T6 trigger blocks a sign-off change', format($q$update public.technical_reports set signoff_name = 'Someone Else' where id = %L$q$, tests.id('rep1')), '55000', 'report_locked');
  perform tests.ok('T6 unchanged', (select description = 'Replaced filters.' from public.technical_reports where id = tests.id('rep1')), 'description changed');
end $$;

-- T7: a correction is a new version: same number, version 2, copied rows, the sent one untouched, one newer version at most.
do $$
declare
  v2 uuid;
begin
  perform tests.act_as('uA');
  perform tests.expect_hint('T7 a draft is edited, not corrected', format($q$select public.create_report_version(%L, 'Elena Marsh')$q$, tests.id('rep2')), '55000', 'already_draft');
  v2 := public.create_report_version(tests.id('rep1'), 'Elena Marsh');
  perform tests.ok('T7 number kept', (select number = 1 and version = 2 and status = 'draft' and supersedes_id = tests.id('rep1') and sent_at is null and signoff_at is null from public.technical_reports where id = v2), 'the new version is wrong');
  perform tests.ok('T7 rows copied', tests.count(format('select count(*) from public.technical_report_units where report_id = %L', v2)) = 1
    and tests.count(format('select count(*) from public.technical_report_items where report_id = %L', v2)) = 1, 'units or items not copied');
  perform tests.ok('T7 original intact', (select status = 'signed_on_site' and version = 1 from public.technical_reports where id = tests.id('rep1')), 'the sent report changed');
  perform tests.ok('T7 version event', tests.count(format($q$select count(*) from public.technical_report_events where report_id = %L and kind = 'version_created'$q$, v2)) = 1, 'no version_created event');
  perform tests.expect_hint('T7 one newer version', format($q$select public.create_report_version(%L, 'Elena Marsh')$q$, tests.id('rep1')), '55000', 'not_latest');
  -- The new draft is editable like any draft.
  update public.technical_reports set summary = 'Corrected summary' where id = v2;
  perform tests.ok('T7 draft editable', (select summary = 'Corrected summary' from public.technical_reports where id = v2), 'the new draft did not change');
  reset role;
end $$;

-- T8: sending for a link, the client's confirmation, and the PDF reference are the only things that move after sending.
do $$
begin
  perform tests.act_as('uA');
  update public.technical_reports set client_email = 'dana@tidewater.example', description = 'Diagnosed a failed fan motor.' where id = tests.id('rep2');
  perform tests.ok('T8 link status', public.send_report(tests.id('rep2'), 'link') = 'awaiting_confirmation', 'status is not awaiting_confirmation');
  reset role;
  -- Confirming happens only through a function that raises the flag (slice 6). Without it the move is refused.
  perform tests.expect_hint('T8 confirm without the flag', format($q$update public.technical_reports set status = 'confirmed', signoff_mode = 'link', signoff_name = 'Dana', signoff_at = now() where id = %L$q$, tests.id('rep2')), '55000', 'report_locked');
  perform set_config('app.report_send', 'on', true);
  update public.technical_reports set status = 'confirmed', signoff_mode = 'link', signoff_name = 'Dana', signoff_at = now() where id = tests.id('rep2');
  perform set_config('app.report_send', 'off', true);
  perform tests.ok('T8 confirmed', (select status = 'confirmed' and signoff_name = 'Dana' from public.technical_reports where id = tests.id('rep2')), 'not confirmed');
  perform tests.expect_hint('T8 confirmed is final', format($q$update public.technical_reports set summary = 'x' where id = %L$q$, tests.id('rep2')), '55000', 'report_locked');
  -- The PDF reference is set once.
  update public.technical_reports set pdf_path = tests.id('orgA') || '/pdf/1.pdf', pdf_sha256 = repeat('a', 64) where id = tests.id('rep2');
  perform tests.expect_hint('T8 pdf set once', format($q$update public.technical_reports set pdf_sha256 = %L where id = %L$q$, repeat('b', 64), tests.id('rep2')), '55000', 'report_locked');
  perform tests.expect_error('T8 pdf hash shape', format($q$update public.technical_reports set pdf_sha256 = 'nope' where id = %L$q$, tests.id('rep1')), '23514');
end $$;

-- T9: the audit trail is readable by the people who can read the report, and written by nobody directly.
do $$
begin
  perform tests.act_as('uA');
  perform tests.ok('T9 owner reads events', tests.count(format('select count(*) from public.technical_report_events where report_id = %L', tests.id('rep1'))) >= 3, 'owner cannot read events');
  perform tests.expect_error('T9 no direct event insert', format($q$insert into public.technical_report_events (org_id, report_id, kind) values (%L, %L, 'viewed')$q$, tests.id('orgA'), tests.id('rep1')), '42501');
  -- Events are append-only: the privilege is gone (slice 3 migration) or, before it, row level security finds no row to change.
  begin
    update public.technical_report_events set kind = 'created';
    perform tests.ok('T9 no event update', (select count(*) from public.technical_report_events where kind = 'created' and report_id = tests.id('rep1')) = 1, 'an event was rewritten');
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.technical_report_events;
    perform tests.ok('T9 no event delete', (select count(*) from public.technical_report_events) > 0, 'events were deleted');
  exception when insufficient_privilege then null;
  end;
  reset role;
  perform tests.act_as('uB');
  perform tests.ok('T9 other org reads no events', tests.count('select count(*) from public.technical_report_events') = 0, 'org B read events');
  reset role;
  -- Editing a draft logs one 'edited' event per ten minutes, not one per autosave.
  perform tests.act_as('uA');
  update public.technical_reports set summary = 'one' where id = tests.id('repLinked');
  update public.technical_reports set summary = 'two' where id = tests.id('repLinked');
  update public.technical_reports set summary = 'three' where id = tests.id('repLinked');
  perform tests.ok('T9 edits are throttled', tests.count(format($q$select count(*) from public.technical_report_events where report_id = %L and kind = 'edited'$q$, tests.id('repLinked'))) = 1, 'autosave flooded the log');
  reset role;
end $$;

-- T10: deleting a draft takes its rows with it (a draft is not a record).
do $$
begin
  perform tests.act_as('uA');
  perform tests.expect_rows('T10 delete a draft', format($q$delete from public.technical_reports where id = %L$q$, tests.id('repLinked')), 1);
  perform tests.ok('T10 children gone', tests.count(format('select count(*) from public.technical_report_units where report_id = %L', tests.id('repLinked'))) = 0, 'units remain');
  reset role;
end $$;

reset role;
rollback;
select 'technical_reports: pass' as result;
