-- Technical reports: the daily allowance of live assistant time. Run after fixture.sql (npm run test:db assistant_allowance).
-- Needs migrations 20261212100000 and 20261214100000. Org A has the module; uT and uT2 are its technicians; org B has none.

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
  r := public.take_assistant_seconds(1200, 600);
  perform tests.ok('A1 first session', (r->>'allowed')::boolean and (r->>'granted')::int = 600 and (r->>'remaining')::int = 600, 'the first session was not reserved in full');
  r := public.take_assistant_seconds(1200, 900);
  perform tests.ok('A1 granted only what is left', (r->>'allowed')::boolean and (r->>'granted')::int = 600 and (r->>'remaining')::int = 0, 'a session was granted more than what was left');
  r := public.take_assistant_seconds(1200, 600);
  perform tests.ok('A1 none left', not (r->>'allowed')::boolean and (r->>'granted')::int = 0, 'a session was granted with nothing left');
  reset role;
  perform tests.ok('A1 stays at the limit', (select seconds from public.assistant_seconds where user_id = tests.id('uT')) = 1200, 'the count went past the limit');

  -- The unused part of a session comes back and can be used again.
  perform tests.act_as('uT');
  perform public.give_back_assistant_seconds(400);
  r := public.take_assistant_seconds(1200, 600);
  perform tests.ok('A2 given back', (r->>'allowed')::boolean and (r->>'granted')::int = 400, 'unused time was not available again');
  perform public.give_back_assistant_seconds(10000);
  reset role;
  perform tests.ok('A2 never below zero', (select seconds from public.assistant_seconds where user_id = tests.id('uT')) = 0, 'the count went negative');

  -- Under a minute left is not offered.
  perform tests.act_as('uT');
  perform public.take_assistant_seconds(1200, 1170);
  r := public.take_assistant_seconds(1200, 600);
  perform tests.ok('A3 under a minute', not (r->>'allowed')::boolean, 'a session under one minute was granted');
  reset role;

  -- Another member of the same company has their own time.
  perform tests.act_as('uT2');
  r := public.take_assistant_seconds(1200, 600);
  perform tests.ok('A4 second member', (r->>'allowed')::boolean, 'one member used up another member''s time');
  reset role;

  -- A new day starts at zero.
  update public.assistant_seconds set used_on = used_on - 1;
  perform tests.act_as('uT');
  r := public.take_assistant_seconds(1200, 600);
  reset role;
  perform tests.ok('A5 next day', (r->>'allowed')::boolean and (r->>'granted')::int = 600, 'yesterday''s time carried over');

  -- Nobody reads or writes the counter directly; bad numbers, other companies and signed-out callers get nothing.
  perform tests.act_as('uT');
  perform tests.expect_error('A6 no direct read', 'select * from public.assistant_seconds', '42501');
  perform tests.expect_error('A6 no direct write', format($q$update public.assistant_seconds set seconds = 0 where user_id = %L$q$, tests.id('uT')), '42501');
  perform tests.expect_error('A6 tiny limit', 'select public.take_assistant_seconds(10, 600)', '22023');
  perform tests.expect_error('A6 huge grant', 'select public.take_assistant_seconds(1200, 100000)', '22023');
  perform tests.expect_error('A6 negative give back', 'select public.give_back_assistant_seconds(-5)', '22023');
  reset role;
  perform tests.act_as('uB');
  perform tests.expect_error('A7 module off', 'select public.take_assistant_seconds(1200, 600)', '42501');
  reset role;
  perform tests.act_as_anon();
  perform tests.expect_error('A7 anon', 'select public.take_assistant_seconds(1200, 600)', '42501');
  perform tests.expect_error('A7 anon give back', 'select public.give_back_assistant_seconds(10)', '42501');
  reset role;
end $$;

reset role;
rollback;
select 'assistant_allowance: pass' as result;
