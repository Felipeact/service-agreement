-- Technical reports, slice 6: the client's confirmation link. Run after fixture.sql (npm run test:db report_confirm).
-- Needs migrations 20261212100000 to 20261212130000. Org A has the module; uT is its technician.

reset role;
grant execute on all functions in schema tests to anon, authenticated;
insert into auth.users (id, email, aud, role) values (tests.id('uT'), 'uT@example.test', 'authenticated', 'authenticated');
insert into public.memberships (org_id, user_id, role) values (tests.id('orgA'), tests.id('uT'), 'technician');
insert into public.org_modules (org_id, module, granted_by) values (tests.id('orgA'), 'technical_reports', 'test');

create function tests.h(p text) returns text language sql as $$ select encode(sha256(convert_to(p, 'utf8')), 'hex') $$;

-- A sent-for-confirmation report written by the technician.
do $$
declare
  rid uuid;
begin
  perform tests.act_as('uT');
  rid := public.save_technical_report(null, jsonb_build_object('kind', 'preventive_maintenance', 'workDate', '2026-12-11', 'clientName', 'Tidewater Hotel',
    'siteAddress', '1200 Harbour Rd', 'clientEmail', 'dana@tidewater.example', 'summary', 'Serviced.', 'description', 'Replaced filters.',
    'recommendedWork', jsonb_build_array('Replace belt'), 'authorName', 'Marcus Lee',
    'units', jsonb_build_array(jsonb_build_object('tag', 'RTU-3', 'type', 'Rooftop unit', 'items', jsonb_build_array(jsonb_build_object('description', 'Replace filters', 'result', 'done'))))));
  perform tests.expect_hint('K1 a draft has no link', format($q$select public.create_report_link(%L, tests.h('t1'))$q$, rid), '55000', 'not_awaiting');
  perform tests.ok('K1 sent for link', public.send_report(rid, 'link') = 'awaiting_confirmation', 'status');
  perform tests.ok('K1 link made', public.create_report_link(rid, tests.h('t1')) > now() + interval '13 days', 'expiry');
  perform tests.expect_error('K1 bad hash', format($q$select public.create_report_link(%L, 'abc')$q$, rid), '22023');
  perform set_config('t.rid', rid::text, true);
  reset role;
end $$;

-- K2: another org, and another technician's report, cannot make a link.
do $$
begin
  perform tests.act_as('uB');
  perform tests.expect_error('K2 other org', format($q$select public.create_report_link(%L, tests.h('t2'))$q$, current_setting('t.rid')), 'P0002');
  reset role;
end $$;

-- K3: anon reads through the view only; the tables stay closed to it.
do $$
declare
  v jsonb;
begin
  perform tests.act_as_anon();
  v := public.report_confirm_view(tests.h('t1'));
  perform tests.ok('K3 ok', v ->> 'state' = 'ok' and v ->> 'report' = 'TR-0001' and v ->> 'clientName' = 'Tidewater Hotel', 'view wrong: ' || v::text);
  perform tests.ok('K3 units', jsonb_array_length(v -> 'units') = 1 and v #>> '{units,0,items,0,result}' = 'done', 'units wrong');
  perform tests.ok('K3 no private fields', not (v::text ~* '(dana@|uT@|author_id|org_id|"id")'), 'the view leaks: ' || v::text);
  perform tests.ok('K3 wrong token', public.report_confirm_view(tests.h('nope')) ->> 'state' = 'invalid', 'a wrong token must read invalid');
  perform tests.expect_error('K3 links closed', 'select count(*) from public.technical_report_links', '42501');
  perform tests.expect_error('K3 reports closed', 'select count(*) from public.technical_reports', '42501');
  reset role;
  perform tests.ok('K3 one viewed event', (select count(*) from public.technical_report_events where kind = 'viewed') = 1, 'the view must be logged once');
end $$;

-- K4: confirm needs a name, a real token, and works once; the report is then confirmed with who and when.
do $$
declare
  v_status text;
begin
  perform tests.act_as_anon();
  perform tests.expect_hint('K4 name', $q$select public.confirm_report(tests.h('t1'), '  ')$q$, '22023', 'name_missing');
  perform tests.ok('K4 wrong token', public.confirm_report(tests.h('nope'), 'Dana') = 'invalid', 'wrong token');
  perform tests.ok('K4 confirm', public.confirm_report(tests.h('t1'), 'Dana Whitfield', 'Facilities manager') = 'ok', 'confirm failed');
  perform tests.ok('K4 once', public.confirm_report(tests.h('t1'), 'Someone else') = 'used', 'a link must work once');
  perform tests.ok('K4 view after', public.report_confirm_view(tests.h('t1')) ->> 'state' = 'used', 'view after use');
  reset role;
  select status into v_status from public.technical_reports where id = current_setting('t.rid')::uuid;
  perform tests.ok('K4 status', v_status = 'confirmed', 'status ' || v_status);
  perform tests.ok('K4 who', (select signoff_name = 'Dana Whitfield' and signoff_role = 'Facilities manager' and signoff_at is not null and signoff_mode = 'link'
                              from public.technical_reports where id = current_setting('t.rid')::uuid), 'sign-off not stored');
  perform tests.ok('K4 event', (select count(*) from public.technical_report_events where kind = 'confirmed') = 1, 'confirmed event');
  perform tests.expect_hint('K4 still locked', format($q$update public.technical_reports set summary = 'x' where id = %L$q$, current_setting('t.rid')), '55000', 'report_locked');
end $$;

-- K5: an expired link, and a re-made link that retires the old one.
do $$
declare
  rid uuid;
begin
  perform tests.act_as('uT');
  rid := public.save_technical_report(null, jsonb_build_object('kind', 'diagnostic', 'workDate', '2026-12-11', 'clientName', 'Harbour Cafe', 'clientEmail', 'ops@harbour.example',
    'summary', '', 'description', 'Found a tripped breaker.', 'authorName', 'Marcus Lee', 'units', '[]'::jsonb));
  perform public.send_report(rid, 'link');
  perform public.create_report_link(rid, tests.h('old'));
  perform public.create_report_link(rid, tests.h('new'));
  reset role;
  perform tests.act_as_anon();
  perform tests.ok('K5 old link retired', public.report_confirm_view(tests.h('old')) ->> 'state' = 'invalid', 'old link must stop working');
  reset role;
  update public.technical_report_links set expires_at = now() - interval '1 minute' where token_hash = tests.h('new');
  perform tests.act_as_anon();
  perform tests.ok('K5 expired view', public.report_confirm_view(tests.h('new')) ->> 'state' = 'expired', 'expired view');
  perform tests.ok('K5 expired confirm', public.confirm_report(tests.h('new'), 'Dana') = 'expired', 'expired confirm');
  reset role;
  perform tests.ok('K5 still awaiting', (select status from public.technical_reports where id = rid) = 'awaiting_confirmation', 'an expired link must not confirm');
end $$;

reset role;
rollback;
select 'report_confirm: pass' as result;
