-- Technical reports, slice 5: save_technical_report writes a whole draft in one call (.specs/features/technical-reports/plan.md).
-- Run after fixture.sql (npm run test:db technical_report_save). Needs migrations 20261212100000, 20261212110000 and 20261212120000.
-- Fixture: org A has the module; uT is a technician of org A; uB owns org B (no module).

reset role;
grant execute on all functions in schema tests to anon, authenticated;
insert into auth.users (id, email, aud, role) values (tests.id('uT'), 'uT@example.test', 'authenticated', 'authenticated');
insert into public.memberships (org_id, user_id, role) values (tests.id('orgA'), tests.id('uT'), 'technician');
insert into public.org_modules (org_id, module, granted_by) values (tests.id('orgA'), 'technical_reports', 'test');

create function tests.one_unit() returns jsonb language sql as $$
  select jsonb_build_array(jsonb_build_object('tag', 'RTU-3', 'type', 'Rooftop unit', 'items', jsonb_build_array(jsonb_build_object('description', 'Replace filters', 'result', 'done'))))
$$;

create function tests.payload(p_desc text, p_units jsonb) returns jsonb language sql as $$
  select jsonb_build_object('kind', 'preventive_maintenance', 'workDate', '2026-12-11', 'clientName', 'Tidewater Hotel', 'siteAddress', '1200 Harbour Rd',
    'clientEmail', 'dana@tidewater.example', 'summary', 'Serviced.', 'description', p_desc, 'recommendedWork', jsonb_build_array('Replace belt'),
    'authorName', 'Marcus Lee', 'units', p_units)
$$;

-- V1: a technician creates a report with two units and a checklist in one call; they are its author; it stands alone.
do $$
declare
  id1 uuid;
begin
  perform tests.act_as('uT');
  id1 := public.save_technical_report(null, tests.payload('Replaced filters.', jsonb_build_array(
    jsonb_build_object('tag', 'RTU-3', 'type', 'Rooftop unit', 'model', 'Carrier', 'items', jsonb_build_array(jsonb_build_object('description', 'Replace filters', 'result', 'done'), jsonb_build_object('description', 'Inspect belt', 'result', ''))),
    jsonb_build_object('tag', 'RTU-4', 'type', 'Rooftop unit', 'items', '[]'::jsonb))));
  perform tests.ok('V1 author', (select author_id = tests.id('uT') and author_name = 'Marcus Lee' and status = 'draft' from public.technical_reports where id = id1), 'author or status wrong');
  perform tests.ok('V1 units in order', (select array_agg(tag order by position) from public.technical_report_units where report_id = id1) = array['RTU-3', 'RTU-4'], 'units not in order');
  perform tests.ok('V1 items', (select count(*) from public.technical_report_items where report_id = id1) = 2
    and (select result from public.technical_report_items where report_id = id1 and description = 'Inspect belt') is null, 'items wrong (an empty result must be unanswered)');
  perform tests.ok('V1 recommended', (select recommended_work from public.technical_reports where id = id1) = array['Replace belt'], 'recommended work lost');
  perform set_config('t.id1', id1::text, true);
  reset role;
end $$;

-- V2: saving again updates in place: a unit with an id keeps its id, a missing one goes, a new one is added, order follows the payload.
do $$
declare
  id1 uuid := current_setting('t.id1')::uuid;
  u3 uuid;
  u4 uuid;
begin
  select id into u3 from public.technical_report_units where report_id = id1 and tag = 'RTU-3';
  select id into u4 from public.technical_report_units where report_id = id1 and tag = 'RTU-4';
  perform tests.act_as('uT');
  perform public.save_technical_report(id1, tests.payload('Replaced filters, belt cracked.', jsonb_build_array(
    jsonb_build_object('type', 'Air handler', 'tag', 'AHU-1', 'items', '[]'::jsonb),
    jsonb_build_object('id', u3, 'tag', 'RTU-3', 'type', 'Rooftop unit', 'items', jsonb_build_array(jsonb_build_object('description', 'Replace filters', 'result', 'done'))))));
  perform tests.ok('V2 same report', (select count(*) from public.technical_reports where org_id = tests.id('orgA') and author_id = tests.id('uT')) = 1, 'a second report appeared');
  perform tests.ok('V2 kept id', exists (select 1 from public.technical_report_units where id = u3 and report_id = id1 and position = 1), 'the unit lost its id or order');
  perform tests.ok('V2 removed', not exists (select 1 from public.technical_report_units where id = u4), 'the dropped unit remains');
  perform tests.ok('V2 added first', (select array_agg(tag order by position) from public.technical_report_units where report_id = id1) = array['AHU-1', 'RTU-3'], 'order wrong');
  perform tests.ok('V2 items replaced', (select count(*) from public.technical_report_items where unit_id = u3) = 1, 'items not replaced');
  perform tests.ok('V2 description', (select description from public.technical_reports where id = id1) = 'Replaced filters, belt cracked.', 'description not saved');
  reset role;
end $$;

-- V3: refusals. A sent report cannot be saved; someone else's draft and another org's are not found; no module, no save; bad values raise.
do $$
declare
  id1 uuid := current_setting('t.id1')::uuid;
begin
  perform tests.act_as('uT');
  perform tests.expect_error('V3 bad kind', format($q$select public.save_technical_report(null, tests.payload('x', '[]'::jsonb) || '{"kind":"visit"}')$q$), '23514');
  perform tests.expect_error('V3 bad date', format($q$select public.save_technical_report(null, tests.payload('x', '[]'::jsonb) || '{"workDate":"2026-13-40"}')$q$), '22008');
  perform tests.expect_error('V3 payload not an object', $q$select public.save_technical_report(null, '[]'::jsonb)$q$, '22023');
  reset role;
  perform tests.act_as('uA');
  -- The owner may save a technician's draft.
  perform public.save_technical_report(id1, tests.payload('Reviewed by the owner.', tests.one_unit()));
  perform tests.ok('V3 owner saves', (select description from public.technical_reports where id = id1) = 'Reviewed by the owner.', 'the owner could not save');
  reset role;
  perform tests.act_as('uB');
  perform tests.expect_error('V3 other org', format($q$select public.save_technical_report(%L, tests.payload('x', '[]'::jsonb))$q$, id1), 'P0002');
  perform tests.expect_error('V3 no module create', $q$select public.save_technical_report(null, tests.payload('x', '[]'::jsonb))$q$, '42501');
  reset role;
  perform tests.act_as('uE');
  perform tests.expect_error('V3 estimator', $q$select public.save_technical_report(null, tests.payload('x', '[]'::jsonb))$q$, '42501');
  reset role;
  perform tests.act_as('uT');
  perform public.send_report(id1, 'none');
  perform tests.expect_hint('V3 sent is locked', format($q$select public.save_technical_report(%L, tests.payload('changed', tests.one_unit()))$q$, id1), '55000', 'report_locked');
  reset role;
end $$;

reset role;
rollback;
select 'technical_report_save: pass' as result;
