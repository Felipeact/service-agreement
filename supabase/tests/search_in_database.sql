-- Search in the database (migration 20261215120000_search_in_database.sql): search_customers, search_agreements,
-- search_technical_reports and find_customer_by_name. Run after fixture.sql (npm run test:db search_in_database).
-- Fixture: org A owner uA, estimator uE, viewer uV; org B owner uB; uX belongs to no org. Org A holds custA (contact
-- "Contact A", siteA, agrA: draft, version 2 has one line 4 x 35700) and cust2A. Expected values are written out, never
-- read back from the functions.

reset role;
select set_config('request.jwt.claims', '', true);
grant execute on all functions in schema tests to anon, authenticated;

-- Records of org A, written as the table owner so the status and line triggers stand aside.
insert into public.customers (id, org_id, name, created_at) values
  (tests.id('sd:harbour'), tests.id('orgA'), 'Harbourview Strata', '2026-01-01'),
  (tests.id('sd:gone'), tests.id('orgA'), 'Harbour Gone', '2026-01-01'),
  (tests.id('sd:twin1'), tests.id('orgA'), 'Twin Co', '2026-01-01'),
  (tests.id('sd:twin2'), tests.id('orgA'), ' twin co ', '2026-02-01');
update public.customers set deactivated_at = now(), deactivated_by = tests.id('uA') where id = tests.id('sd:gone');
insert into public.contacts (id, org_id, customer_id, name, email, phone, created_at) values
  (tests.id('sd:pat'), tests.id('orgA'), tests.id('sd:harbour'), 'Pat Quill', 'pat@harbour.ca', '555-0100', '2026-01-01'),
  (tests.id('sd:zed'), tests.id('orgA'), tests.id('sd:harbour'), 'Zed Later', null, null, '2026-03-01');
insert into public.sites (id, org_id, customer_id, name, address) values
  (tests.id('sd:tower'), tests.id('orgA'), tests.id('sd:harbour'), 'North Tower', '12 Main St'),
  (tests.id('sd:annex'), tests.id('orgA'), tests.id('sd:harbour'), 'Annex', null),
  (tests.id('sd:closed'), tests.id('orgA'), tests.id('sd:harbour'), 'Closed Wing', null),
  (tests.id('sd:yard'), tests.id('orgA'), tests.id('sd:harbour'), 'Yard', null);
update public.sites set deactivated_at = now(), deactivated_by = tests.id('uA') where id = tests.id('sd:closed');

-- Agreements: accepted (signed contract, two lines, term ends 2027-01-31), accepted with a declined contract, sent,
-- and an accepted one on the inactive site (left out of the customer's counts).
insert into public.agreements (id, org_id, site_id, number, status, updated_at) values
  (tests.id('sd:acc'), tests.id('orgA'), tests.id('sd:tower'), 'AG-7001', 'accepted', '2026-12-10'),
  (tests.id('sd:dec'), tests.id('orgA'), tests.id('sd:annex'), 'AG-7002', 'accepted', '2026-12-09'),
  (tests.id('sd:sent'), tests.id('orgA'), tests.id('sd:yard'), 'AG-7003', 'sent', '2026-12-08'),
  (tests.id('sd:old'), tests.id('orgA'), tests.id('sd:closed'), 'AG-7004', 'accepted', '2026-12-07');
insert into public.agreement_versions (id, org_id, agreement_id, version_no, term_start, term_months) values
  (tests.id('sd:acc1'), tests.id('orgA'), tests.id('sd:acc'), 1, '2025-01-01', 12),
  (tests.id('sd:acc2'), tests.id('orgA'), tests.id('sd:acc'), 2, '2026-02-01', 12),
  (tests.id('sd:dec1'), tests.id('orgA'), tests.id('sd:dec'), 1, '2026-02-01', 12),
  (tests.id('sd:sent1'), tests.id('orgA'), tests.id('sd:sent'), 1, '2026-02-01', 12),
  (tests.id('sd:old1'), tests.id('orgA'), tests.id('sd:old'), 1, '2026-02-01', 12);
insert into public.contracts (org_id, agreement_version_id, status) values
  (tests.id('orgA'), tests.id('sd:acc1'), 'declined'),
  (tests.id('orgA'), tests.id('sd:acc2'), 'completed'),
  (tests.id('orgA'), tests.id('sd:dec1'), 'declined');
insert into public.service_lines (org_id, agreement_version_id, description, visit_months, visits_per_year, cost_per_visit_cents) values
  (tests.id('orgA'), tests.id('sd:acc1'), 'Old line', '{6}', 1, 99999),
  (tests.id('orgA'), tests.id('sd:acc2'), 'Quarterly PM', '{3,6,9,12}', 4, 25000),
  (tests.id('orgA'), tests.id('sd:acc2'), 'Annual check', '{6}', 1, 19999),
  (tests.id('orgA'), tests.id('sd:dec1'), 'Declined line', '{6,12}', 2, 50000),
  (tests.id('orgA'), tests.id('sd:old1'), 'Closed line', '{6,12}', 2, 70000);

-- S1: customers. The query matches the name, the first contact (not a later one) and an agreement number on an active site.
do $$
declare r record;
begin
  perform tests.act_as('uV');
  perform tests.ok('S1 name', (select string_agg(name, '|' order by n) from public.search_customers('HARBOUR', 50, 0) with ordinality as x(id, name, pc, pe, pp, sc, ac, an, n)) = 'Harbourview Strata', 'inactive customer listed or name missed');
  perform tests.ok('S1 first contact', tests.count($q$select count(*) from public.search_customers('quill', 50, 0)$q$) = 1, 'first contact not matched');
  perform tests.ok('S1 later contact', tests.count($q$select count(*) from public.search_customers('zed', 50, 0)$q$) = 0, 'a later contact matched');
  perform tests.ok('S1 number', tests.count($q$select count(*) from public.search_customers('ag-7003', 50, 0)$q$) = 1, 'agreement number not matched');
  perform tests.ok('S1 number on inactive site', tests.count($q$select count(*) from public.search_customers('ag-7004', 50, 0)$q$) = 0, 'inactive site number matched');
  perform tests.ok('S1 wildcard is text', tests.count($q$select count(*) from public.search_customers('%', 50, 0)$q$) = 0, '% matched as a wildcard');
  select * into r from public.search_customers('harbourview', 5, 0);
  -- Active sites: tower, annex, yard. Agreements on them: acc, dec, sent. Signed value: acc's latest version (completed) only.
  perform tests.ok('S1 row', r.primary_contact = 'Pat Quill' and r.primary_email = 'pat@harbour.ca' and r.primary_phone = '555-0100'
    and r.site_count = 3 and r.agreement_count = 3 and r.annual_cents = 119999, format('row was %s', r));
  -- Blank query: every active customer of org A by name, case ignored: Customer 2 A, Customer A, Harbourview Strata, twin co, Twin Co.
  perform tests.ok('S1 blank', tests.count($q$select count(*) from public.search_customers('  ', 50, 0)$q$) = 5, 'blank query count');
  perform tests.ok('S1 page 1', (select string_agg(id::text, ',' order by n) from public.search_customers('', 2, 0) with ordinality as x(id, name, pc, pe, pp, sc, ac, an, n))
    = tests.id('cust2A') || ',' || tests.id('custA'), 'first page order');
  perform tests.ok('S1 page 2', (select string_agg(name, '|' order by n) from public.search_customers('', 2, 2) with ordinality as x(id, name, pc, pe, pp, sc, ac, an, n))
    like 'Harbourview Strata|%', 'second page order');
  perform tests.ok('S1 limit clamp', tests.count($q$select count(*) from public.search_customers('', 0, -5)$q$) = 1, 'limit 0 not clamped to 1');
  reset role;
  perform tests.act_as('uB');
  perform tests.ok('S1 isolation', tests.count($q$select count(*) from public.search_customers('harbour', 50, 0)$q$) = 0, 'org B saw org A');
  perform tests.ok('S1 org B blank', tests.count($q$select count(*) from public.search_customers('', 50, 0)$q$) = 2, 'org B count');
  reset role;
end $$;

-- S2: find_customer_by_name ignores case and surrounding spaces, skips inactive customers and returns the oldest.
do $$
begin
  perform tests.act_as('uE');
  perform tests.ok('S2 oldest twin', (select id from public.find_customer_by_name('  TWIN co')) = tests.id('sd:twin1'), 'not the oldest twin');
  perform tests.ok('S2 inactive', tests.count($q$select count(*) from public.find_customer_by_name('Harbour Gone')$q$) = 0, 'inactive customer found');
  perform tests.ok('S2 no partial', tests.count($q$select count(*) from public.find_customer_by_name('Twin')$q$) = 0, 'partial name found');
  reset role;
  perform tests.act_as('uB');
  perform tests.ok('S2 isolation', tests.count($q$select count(*) from public.find_customer_by_name('Twin Co')$q$) = 0, 'org B found org A');
  reset role;
end $$;

-- S3: agreements. Stages from status and the latest contract; the expiring window; the site; the text; the order.
do $$
declare r record;
begin
  perform tests.act_as('uV');
  perform tests.ok('S3 all', tests.count($q$select count(*) from public.search_agreements('', null, null, null, null, 50, 0)$q$) = 5, 'org A has 5 agreements');
  perform tests.ok('S3 order', (select string_agg(number, ',' order by n) from public.search_agreements('ag-70', null, null, null, null, 50, 0) with ordinality as x(id, number, st, cs, si, cu, v, an, up, te, n))
    = 'AG-7001,AG-7002,AG-7003,AG-7004', 'newest change first');
  perform tests.ok('S3 completed', (select string_agg(number, ',') from public.search_agreements('', 'completed', null, null, null, 50, 0)) = 'AG-7001', 'completed stage');
  perform tests.ok('S3 refused', (select string_agg(number, ',') from public.search_agreements('', 'refused', null, null, null, 50, 0)) = 'AG-7002', 'declined contract is refused');
  perform tests.ok('S3 accepted', (select string_agg(number, ',') from public.search_agreements('', 'accepted', null, null, null, 50, 0)) = 'AG-7004', 'accepted stage');
  perform tests.ok('S3 in progress', (select string_agg(id::text, ',') from public.search_agreements('', 'in_progress', null, null, null, 50, 0)) = tests.id('agrA')::text, 'draft is in progress');
  perform tests.ok('S3 withdrawn', tests.count($q$select count(*) from public.search_agreements('', 'withdrawn', null, null, null, 50, 0)$q$) = 0, 'no withdrawn');
  perform tests.ok('S3 site', (select string_agg(number, ',') from public.search_agreements('', null, tests.id('sd:yard'), null, null, 50, 0)) = 'AG-7003', 'site filter');
  perform tests.ok('S3 customer text', tests.count($q$select count(*) from public.search_agreements('harbourview', null, null, null, null, 50, 0)$q$) = 4, 'customer name text');
  perform tests.ok('S3 site text', (select string_agg(number, ',') from public.search_agreements('north tow', null, null, null, null, 50, 0)) = 'AG-7001', 'site name text');
  -- Terms: acc ends 2027-01-31, dec, old (accepted) and sent end 2027-01-31 too; only accepted ones count.
  perform tests.ok('S3 expiring', (select string_agg(number, ',' order by number) from public.search_agreements('', null, null, '2026-12-15', '2027-03-15', 50, 0)) = 'AG-7001,AG-7002,AG-7004', 'expiring window');
  perform tests.ok('S3 outside window', tests.count($q$select count(*) from public.search_agreements('', null, null, '2026-12-15', '2027-01-30', 50, 0)$q$) = 0, 'outside window');
  select * into r from public.search_agreements('ag-7001', null, null, null, null, 1, 0);
  perform tests.ok('S3 row', r.status = 'accepted' and r.contract_status = 'completed' and r.site = 'North Tower' and r.customer = 'Harbourview Strata'
    and r.version_no = 2 and r.annual_cents = 119999 and r.term_end = '2027-01-31', format('row was %s', r));
  perform tests.ok('S3 page', (select string_agg(number, ',') from public.search_agreements('ag-70', null, null, null, null, 1, 1)) = 'AG-7002', 'offset');
  perform tests.ok('S3 no lines', (select annual_cents is null from public.search_agreements('', null, tests.id('sd:yard'), null, null, 1, 0)), 'a version without lines has a value');
  reset role;
  perform tests.act_as('uB');
  perform tests.ok('S3 isolation', tests.count($q$select count(*) from public.search_agreements('ag-70', null, null, null, null, 50, 0)$q$) = 0, 'org B saw org A');
  reset role;
end $$;

-- S4: field reports. The shown number (TR-0007), client and address match; status filters; a technician sees only their own.
insert into public.org_modules (org_id, module, granted_by) values (tests.id('orgA'), 'technical_reports', 'test');
insert into auth.users (id, email, aud, role) values (tests.id('uT'), 'uT@example.test', 'authenticated', 'authenticated');
insert into public.memberships (org_id, user_id, role) values (tests.id('orgA'), tests.id('uT'), 'technician');
-- The numbers come from the org's counter: set it so the reports take 7 and 12345.
insert into private.report_counters (org_id, last_number) values (tests.id('orgA'), 6);
insert into public.technical_reports (id, org_id, kind, work_date, client_name, site_address, author_id, author_name) values
  (tests.id('sd:r7'), tests.id('orgA'), 'diagnostic', '2026-12-11', 'Tidewater Hotel', '1 Harbour Rd', tests.id('uA'), 'Elena');
update private.report_counters set last_number = 12344 where org_id = tests.id('orgA');
insert into public.technical_reports (id, org_id, kind, work_date, client_name, site_address, author_id, author_name) values
  (tests.id('sd:r12'), tests.id('orgA'), 'diagnostic', '2026-12-12', 'Bayview Dental', null, tests.id('uT'), 'Tom'),
  (tests.id('sd:rB'), tests.id('orgB'), 'diagnostic', '2026-12-12', 'Tidewater Hotel', null, tests.id('uB'), 'Bea');
insert into public.technical_report_units (report_id, org_id, position, type) values
  (tests.id('sd:r7'), tests.id('orgA'), 1, 'RTU'), (tests.id('sd:r7'), tests.id('orgA'), 2, 'MAU');

do $$
declare r record;
begin
  perform tests.act_as('uA');
  perform tests.ok('S4 number', (select string_agg(client_name, ',') from public.search_technical_reports('tr-0007', null, 50, 0)) = 'Tidewater Hotel', 'padded number');
  perform tests.ok('S4 long number', (select string_agg(client_name, ',') from public.search_technical_reports('TR-12345', null, 50, 0)) = 'Bayview Dental', 'long number');
  perform tests.ok('S4 address', tests.count($q$select count(*) from public.search_technical_reports('harbour rd', null, 50, 0)$q$) = 1, 'address');
  perform tests.ok('S4 order', (select string_agg(number::text, ',' order by n) from public.search_technical_reports('', null, 50, 0) with ordinality as x(id, number, v, st, k, c, a, w, au, u, n)) = '12345,7', 'newest work first');
  perform tests.ok('S4 status', tests.count($q$select count(*) from public.search_technical_reports('', 'confirmed', 50, 0)$q$) = 0, 'status filter');
  select * into r from public.search_technical_reports('tidewater', 'draft', 1, 0);
  perform tests.ok('S4 row', r.unit_count = 2 and r.version = 1 and r.author_name = 'Elena', format('row was %s', r));
  reset role;
  perform tests.act_as('uT');
  perform tests.ok('S4 technician', (select string_agg(number::text, ',') from public.search_technical_reports('', null, 50, 0)) = '12345', 'technician saw another''s report');
  reset role;
  perform tests.act_as('uB');
  perform tests.ok('S4 no module', tests.count($q$select count(*) from public.search_technical_reports('', null, 50, 0)$q$) = 0, 'org B without the module saw reports');
  reset role;
end $$;

-- S5: the functions run as the caller and only signed-in members may execute them.
do $$
declare f text;
begin
  foreach f in array array['public.search_customers(text, integer, integer)', 'public.search_agreements(text, text, uuid, date, date, integer, integer)',
                           'public.search_technical_reports(text, text, integer, integer)', 'public.find_customer_by_name(text)'] loop
    perform tests.ok('S5 invoker ' || f, not (select prosecdef from pg_proc where oid = f::regprocedure), 'security definer');
    perform tests.ok('S5 anon ' || f, not has_function_privilege('anon', f, 'execute'), 'anon may execute');
    perform tests.ok('S5 authenticated ' || f, has_function_privilege('authenticated', f, 'execute'), 'authenticated may not execute');
  end loop;
end $$;

rollback;
select 'search_in_database: pass' as result;
