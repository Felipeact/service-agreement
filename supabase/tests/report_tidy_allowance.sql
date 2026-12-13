-- Technical reports: the daily allowance for "Tidy my words". Run after fixture.sql (npm run test:db report_tidy_allowance).
-- Needs migrations 20261212100000 and 20261213100000. Org A has the module; uT and uT2 are its technicians; org B has none.

reset role;
grant execute on all functions in schema tests to anon, authenticated;
insert into auth.users (id, email, aud, role) values
  (tests.id('uT'), 'uT@example.test', 'authenticated', 'authenticated'),
  (tests.id('uT2'), 'uT2@example.test', 'authenticated', 'authenticated');
insert into public.memberships (org_id, user_id, role) values (tests.id('orgA'), tests.id('uT'), 'technician'), (tests.id('orgA'), tests.id('uT2'), 'technician');
insert into public.org_modules (org_id, module, granted_by) values (tests.id('orgA'), 'technical_reports', 'test');

do $$
declare
  r jsonb;
begin
  perform tests.act_as('uT');
  r := public.take_report_tidy_use(3);
  perform tests.ok('T1 first use', (r->>'allowed')::boolean and (r->>'used')::int = 1, 'the first use was not counted');
  perform public.take_report_tidy_use(3);
  r := public.take_report_tidy_use(3);
  perform tests.ok('T1 last use', (r->>'allowed')::boolean and (r->>'used')::int = 3, 'the third use was refused');
  r := public.take_report_tidy_use(3);
  perform tests.ok('T1 over the limit', not (r->>'allowed')::boolean, 'a fourth use was allowed');
  r := public.take_report_tidy_use(3);
  reset role;
  perform tests.ok('T1 stays at the limit', not (r->>'allowed')::boolean and (select uses from public.report_tidy_uses where user_id = tests.id('uT')) = 3, 'the count went past the limit');

  -- A use given back (the AI failed) can be taken again.
  perform tests.act_as('uT');
  perform public.give_back_report_tidy_use();
  r := public.take_report_tidy_use(3);
  perform tests.ok('T2 given back', (r->>'allowed')::boolean, 'a use given back was not available again');
  perform public.give_back_report_tidy_use();
  perform public.give_back_report_tidy_use();
  perform public.give_back_report_tidy_use();
  perform public.give_back_report_tidy_use();
  perform public.give_back_report_tidy_use();
  reset role;
  perform tests.ok('T2 never below zero', (select uses from public.report_tidy_uses where user_id = tests.id('uT')) = 0, 'the count went negative');

  -- Another member of the same company has their own count.
  perform tests.act_as('uT');
  perform public.take_report_tidy_use(1);
  r := public.take_report_tidy_use(1);
  perform tests.ok('T3 first member is out', not (r->>'allowed')::boolean, 'the limit of 1 was not enforced');
  reset role;
  perform tests.act_as('uT2');
  r := public.take_report_tidy_use(1);
  perform tests.ok('T3 second member is not', (r->>'allowed')::boolean, 'one member used up another member''s allowance');
  reset role;

  -- A new day starts at zero.
  update public.report_tidy_uses set used_on = used_on - 1;
  perform tests.act_as('uT');
  r := public.take_report_tidy_use(1);
  reset role;
  perform tests.ok('T4 next day', (r->>'allowed')::boolean and (select count(*) from public.report_tidy_uses where user_id = tests.id('uT')) = 2, 'yesterday''s count carried over');

  -- Nobody reads or writes the counter directly.
  perform tests.act_as('uT');
  perform tests.expect_error('T5 no direct read', 'select * from public.report_tidy_uses', '42501');
  perform tests.expect_error('T5 no direct write', format($q$update public.report_tidy_uses set uses = 0 where user_id = %L$q$, tests.id('uT')), '42501');
  perform tests.expect_error('T6 bad limit', 'select public.take_report_tidy_use(0)', '22023');
  perform tests.expect_error('T6 huge limit', 'select public.take_report_tidy_use(100000)', '22023');
  reset role;

  -- A company without the module, and a signed-out caller, get nothing.
  perform tests.act_as('uB');
  perform tests.expect_error('T7 module off', 'select public.take_report_tidy_use(30)', '42501');
  reset role;
  perform tests.act_as_anon();
  perform tests.expect_error('T7 anon', 'select public.take_report_tidy_use(30)', '42501');
  perform tests.expect_error('T7 anon give back', 'select public.give_back_report_tidy_use()', '42501');
  reset role;
end $$;

reset role;
rollback;
select 'report_tidy_allowance: pass' as result;
