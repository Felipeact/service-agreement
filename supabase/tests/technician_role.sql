-- Technical reports, slice 3: the technician role and read isolation that fails closed (.specs/features/technical-reports/plan.md).
-- Run after fixture.sql (npm run test:db technician_role). Fixture: org A (owner uA, estimator uE, viewer uV), org B (owner uB). This
-- file adds uT, a technician of org A, and uT2, a technician of org A who authors a second report. Org A has the module.
-- Migrations: 20261212100000_technical_reports.sql and 20261212110000_technician_role.sql.

reset role;
grant execute on all functions in schema tests to anon, authenticated;

insert into auth.users (id, email, aud, role)
select tests.id(u), u || '@example.test', 'authenticated', 'authenticated' from unnest(array['uT', 'uT2']) as u;
insert into public.memberships (org_id, user_id, role) values
  (tests.id('orgA'), tests.id('uT'), 'technician'),
  (tests.id('orgA'), tests.id('uT2'), 'technician');
insert into public.org_modules (org_id, module, granted_by) values (tests.id('orgA'), 'technical_reports', 'test');

-- The fixture's agreement (agrA, latest version 2, line lineA) covers the fixture's equipment type.
insert into public.service_line_asset_types (org_id, service_line_id, asset_type_id) values (tests.id('orgA'), tests.id('lineA'), tests.id('typeA'));
insert into public.agreements (id, org_id, site_id, status, number) values (tests.id('agrAccepted'), tests.id('orgA'), tests.id('siteA'), 'accepted', 'AG-9001');

-- S1: the one list of tables a technician may read. Every other table in public returns zero rows or refuses.
do $$
declare
  t record;
  n bigint;
  allowed text[] := array['customers', 'contacts', 'sites', 'assets', 'asset_types', 'asset_type_tasks',
                          'technical_reports', 'technical_report_units', 'technical_report_items', 'technical_report_photos', 'technical_report_events',
                          'memberships', 'orgs',
                          -- the shared system templates (org_id null) are readable by any signed-in user; S1b proves nothing of an org leaks
                          'document_templates', 'document_template_versions'];
  leaked text[] := '{}';
begin
  perform tests.act_as('uT');
  for t in select c.relname from pg_class c join pg_namespace ns on ns.oid = c.relnamespace
           where ns.nspname = 'public' and c.relkind in ('r', 'p', 'v') and c.relname <> all (allowed) order by c.relname loop
    begin
      execute format('select count(*) from public.%I', t.relname) into n;
      if n > 0 then leaked := leaked || t.relname::text; end if;
    exception when insufficient_privilege then null;
    end;
  end loop;
  reset role;
  perform tests.ok('S1 a technician reads nothing outside the list', cardinality(leaked) = 0, 'a technician can read: ' || array_to_string(leaked, ', '));
end $$;

-- S1b: of those two, a technician reads only the system rows, never a company's own template.
do $$
begin
  perform tests.act_as('uT');
  perform tests.ok('S1b templates of the org', tests.count('select count(*) from public.document_templates where org_id is not null') = 0
    and tests.count('select count(*) from public.document_template_versions where org_id is not null') = 0, 'a technician read an org template');
  reset role;
end $$;

-- S2: what the technician may read is readable, only while the module is on, and carries no price.
do $$
begin
  perform tests.act_as('uT');
  perform tests.ok('S2 customers', tests.count('select count(*) from public.customers') >= 1, 'no customers');
  perform tests.ok('S2 sites and assets', tests.count('select count(*) from public.sites') >= 1 and tests.count('select count(*) from public.assets') >= 1, 'no sites or assets');
  perform tests.ok('S2 checklists', tests.count('select count(*) from public.asset_type_tasks') >= 1, 'no checklists');
  perform tests.ok('S2 own membership', (select role from public.memberships where user_id = tests.id('uT')) = 'technician', 'own membership not readable');
  perform tests.ok('S2 only own membership', tests.count('select count(*) from public.memberships') = 1, 'a technician read other memberships');
  perform tests.ok('S2 own org', tests.count('select count(*) from public.orgs') = 1, 'own org not readable');
  perform tests.ok('S2 no prices', tests.count('select count(*) from public.service_lines') = 0 and tests.count('select count(*) from public.agreements') = 0 and tests.count('select count(*) from public.contracts') = 0, 'a technician read agreements, lines or contracts');
  perform tests.ok('S2 no member list', tests.count('select count(*) from public.list_members()') = 0, 'a technician read the member list');
  perform tests.expect_error('S2 cannot change roles', format($q$select public.set_member_role(%L, 'owner')$q$, tests.id('uT')), '42501');
  perform tests.expect_error('S2 cannot invite', $q$select public.create_invitation('x@example.test', 'viewer')$q$, '42501');
  reset role;
  -- Switch the module off: the same technician now reads nothing of the above.
  delete from public.org_modules where org_id = tests.id('orgA');
  perform tests.act_as('uT');
  perform tests.ok('S2 module off, no customers', tests.count('select count(*) from public.customers') = 0, 'customers readable without the module');
  perform tests.expect_error('S2 module off, no options', $q$select * from public.technical_report_contract_options('')$q$, '42501');
  reset role;
  insert into public.org_modules (org_id, module, granted_by) values (tests.id('orgA'), 'technical_reports', 'test');
end $$;

-- S3: the office roles still see what they saw (the helper change fails closed for technicians only).
do $$
declare
  u text;
begin
  foreach u in array array['uA', 'uE', 'uV'] loop
    perform tests.act_as(u);
    perform tests.ok('S3 ' || u || ' agreements', tests.count('select count(*) from public.agreements') >= 1, u || ' lost agreements');
    perform tests.ok('S3 ' || u || ' customers', tests.count('select count(*) from public.customers') >= 1, u || ' lost customers');
    perform tests.ok('S3 ' || u || ' members', tests.count('select count(*) from public.list_members()') >= 4, u || ' lost the member list');
    reset role;
  end loop;
  -- An owner can now invite and promote to the new role.
  perform tests.act_as('uA');
  perform public.create_invitation('newtech@example.test', 'technician');
  perform tests.ok('S3 invite a technician', (select role from public.invitations where email = 'newtech@example.test') = 'technician', 'the invitation did not keep the role');
  perform public.set_member_role(tests.id('uV'), 'technician');
  perform tests.ok('S3 set a technician', (select role from public.memberships where user_id = tests.id('uV')) = 'technician', 'the role did not change');
  perform public.set_member_role(tests.id('uV'), 'viewer');
  perform tests.expect_hint('S3 still no other role', $q$select public.create_invitation('x@example.test', 'janitor')$q$, '23514', 'invalid_role');
  reset role;
end $$;

-- S4: a technician works only on their own reports; owner and admin on all of them.
do $$
begin
  perform tests.act_as('uT');
  insert into public.technical_reports (id, org_id, kind, work_date, client_name, author_name, description)
    values (tests.id('tRep1'), tests.id('orgA'), 'diagnostic', '2026-12-11', 'Bayview Dental', 'Tess', 'Found a failed motor.');
  reset role;
  perform tests.act_as('uT2');
  insert into public.technical_reports (id, org_id, kind, work_date, client_name, author_name, description)
    values (tests.id('tRep2'), tests.id('orgA'), 'diagnostic', '2026-12-11', 'Harbourline Foods', 'Tom', 'Cleaned the coil.');
  perform tests.ok('S4 sees only own', tests.count('select count(*) from public.technical_reports') = 1, 'a technician saw another technician report');
  perform tests.ok('S4 cannot read the other by id', tests.count(format('select count(*) from public.technical_reports where id = %L', tests.id('tRep1'))) = 0, 'read by id');
  perform tests.expect_rows('S4 cannot edit the other', format($q$update public.technical_reports set summary = 'x' where id = %L$q$, tests.id('tRep1')), 0);
  perform tests.expect_rows('S4 cannot delete the other', format($q$delete from public.technical_reports where id = %L$q$, tests.id('tRep1')), 0);
  perform tests.expect_error('S4 cannot send the other', format($q$select public.send_report(%L, 'none')$q$, tests.id('tRep1')), 'P0002');
  perform tests.expect_error('S4 cannot spoof the author', format($q$insert into public.technical_reports (org_id, kind, work_date, client_name, author_id, author_name) values (%L, 'diagnostic', '2026-12-11', 'x', %L, 'y')$q$, tests.id('orgA'), tests.id('uT')), '42501');
  perform tests.ok('S4 sends own', public.send_report(tests.id('tRep2'), 'none') = 'sent', 'a technician could not send their own');
  perform tests.ok('S4 version of own', public.create_report_version(tests.id('tRep2'), 'Tom') is not null, 'no version');
  reset role;
  perform tests.act_as('uA');
  perform tests.ok('S4 owner sees all', tests.count('select count(*) from public.technical_reports') >= 3, 'the owner did not see every report');
  perform tests.expect_rows('S4 owner may edit a technician draft', format($q$update public.technical_reports set summary = 'reviewed' where id = %L$q$, tests.id('tRep1')), 1);
  reset role;
  -- A technician of another org's module has nothing: org B has no module and no technician.
end $$;

-- S4b: the audit trail and the report tables carry no destructive privilege for the signed-in role.
do $$
begin
  perform tests.ok('S4b events are read only', not (has_table_privilege('authenticated', 'public.technical_report_events', 'insert') or has_table_privilege('authenticated', 'public.technical_report_events', 'update')
    or has_table_privilege('authenticated', 'public.technical_report_events', 'delete') or has_table_privilege('authenticated', 'public.technical_report_events', 'truncate')), 'authenticated can write events');
  perform tests.ok('S4b no truncate', not (has_table_privilege('authenticated', 'public.technical_reports', 'truncate') or has_table_privilege('authenticated', 'public.technical_report_units', 'truncate')), 'authenticated can truncate');
end $$;

-- S5: the price-free contract options and prefill.
do $$
declare
  prefill jsonb;
begin
  perform tests.act_as('uT');
  perform tests.ok('S5 options find the contract', (select count(*) from public.technical_report_contract_options('AG-9001')) = 1, 'the accepted contract was not found');
  perform tests.ok('S5 options skip a draft', (select count(*) from public.technical_report_contract_options('') where agreement_id = tests.id('agrA')) = 0, 'a draft agreement was offered');
  perform tests.ok('S5 search text is not a pattern', (select count(*) from public.technical_report_contract_options('%')) = 0, 'a percent sign matched everything');
  prefill := public.technical_report_prefill(tests.id('agrA'));
  perform tests.ok('S5 prefill client and site', prefill ->> 'customerName' = 'Customer A' and prefill ->> 'siteName' = 'Site A', 'client or site wrong');
  perform tests.ok('S5 prefill unit and task', jsonb_array_length(prefill -> 'units') = 1 and prefill -> 'units' -> 0 ->> 'tag' = 'RTU-1' and prefill -> 'units' -> 0 -> 'tasks' -> 0 ->> 'description' = 'Replace filters', 'unit or task wrong: ' || prefill::text);
  perform tests.ok('S5 prefill has no price', prefill::text !~* 'cost|price|cents|\$', 'a price field leaked: ' || prefill::text);
  perform tests.expect_error('S5 another org agreement', format($q$select public.technical_report_prefill(%L)$q$, tests.id('agrB')), 'P0002');
  reset role;
  perform tests.act_as('uE');
  perform tests.expect_error('S5 an estimator is not a report builder', format($q$select public.technical_report_prefill(%L)$q$, tests.id('agrA')), '42501');
  reset role;
  perform tests.act_as('uB');
  perform tests.expect_error('S5 another org owner, no module', format($q$select public.technical_report_prefill(%L)$q$, tests.id('agrB')), '42501');
  reset role;
  perform tests.act_as_anon();
  perform tests.expect_error('S5 anon', $q$select * from public.technical_report_contract_options('')$q$, '42501');
  reset role;
end $$;

reset role;
rollback;
select 'technician_role: pass' as result;
