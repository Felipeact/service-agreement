-- whoami: one round trip for the caller's membership, org name, freeze and plan.
-- Run after fixture.sql and the migration 20261215100000_whoami.sql, in the same transaction (the recipe replays the migration
-- until the owner applies it to the hosted project). Fixture: org A owner uA, estimator uE, viewer uV; org B owner uB, no billing
-- row; uX has no membership. Expected values come from the plan, never read back from the migration.

reset role;

insert into public.org_billing (org_id, stripe_customer_id, stripe_subscription_id, plan, seats, trades, other_trade, status)
values (tests.id('orgA'), 'cus_wh_a', 'sub_wh_a', 'team', 5, array['hvac'], false, 'active');

-- W1: a member gets their own org, name, role, plan, and not frozen.
do $$
declare r record;
begin
  perform tests.act_as('uE');
  select * into r from public.whoami();
  reset role;
  perform tests.ok('W1 org', r.org_id = tests.id('orgA'), 'org is ' || coalesce(r.org_id::text, 'null'));
  perform tests.ok('W1 name', r.org_name = (select name from public.orgs where id = tests.id('orgA')), 'name is ' || coalesce(r.org_name, 'null'));
  perform tests.ok('W1 role', r.role = 'estimator', 'role is ' || coalesce(r.role, 'null'));
  perform tests.ok('W1 plan', r.plan = 'team', 'plan is ' || coalesce(r.plan, 'null'));
  perform tests.ok('W1 frozen', r.frozen = false, 'frozen is ' || coalesce(r.frozen::text, 'null'));
end $$;

-- W2: an ended subscription reads as frozen, with the real role kept.
do $$
declare r record;
begin
  update public.org_billing set status = 'canceled' where org_id = tests.id('orgA');
  perform tests.act_as('uA');
  select * into r from public.whoami();
  reset role;
  perform tests.ok('W2 frozen', r.frozen = true, 'frozen is ' || coalesce(r.frozen::text, 'null'));
  perform tests.ok('W2 role', r.role = 'owner', 'role is ' || coalesce(r.role, 'null'));
  update public.org_billing set status = 'active' where org_id = tests.id('orgA');
end $$;

-- W3: no billing row is a null plan and not frozen; it never reads another org's plan.
do $$
declare r record;
begin
  perform tests.act_as('uB');
  select * into r from public.whoami();
  reset role;
  perform tests.ok('W3 org', r.org_id = tests.id('orgB'), 'org is ' || coalesce(r.org_id::text, 'null'));
  perform tests.ok('W3 plan', r.plan is null, 'plan is ' || coalesce(r.plan, 'null'));
  perform tests.ok('W3 frozen', r.frozen = false, 'frozen is ' || coalesce(r.frozen::text, 'null'));
end $$;

-- W4: no membership is no row; anon may not call it.
do $$
begin
  perform tests.act_as('uX');
  perform tests.ok('W4 no membership', (select count(*) from public.whoami()) = 0, 'a row came back');
  reset role;
  perform tests.act_as_anon();
  perform tests.expect_error('W4 anon', 'select * from public.whoami()', '42501');
  reset role;
end $$;

reset role;
rollback;
select 'whoami: pass' as result;
