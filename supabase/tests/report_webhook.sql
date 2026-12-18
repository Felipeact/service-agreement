-- Technical reports: the report webhook. Run after fixture.sql (npm run test:db report_webhook).
-- Needs migrations 20261212100000 to 20261218100000 (SP-28: finished and emailed events). Org A has the module (uA owner, uT technician); org B has none (uB owner).
-- pg_net starts a request only after commit, so queued requests stay in net.http_request_queue and responses are faked
-- by inserting into net._http_response.

reset role;
grant execute on all functions in schema tests to anon, authenticated;
insert into auth.users (id, email, aud, role) values (tests.id('uT'), 'uT@example.test', 'authenticated', 'authenticated');
insert into public.memberships (org_id, user_id, role) values (tests.id('orgA'), tests.id('uT'), 'technician');
insert into public.org_modules (org_id, module, granted_by) values (tests.id('orgA'), 'technical_reports', 'test');
select vault.create_secret('https://n8n.test/webhook/events', 'n8n_events_url');
select vault.create_secret('shared-secret-for-tests', 'automation_hmac_secret');

create function tests.h(p text) returns text language sql as $$ select encode(sha256(convert_to(p, 'utf8')), 'hex') $$;

-- A signed call as n8n makes it: returns the three values the functions take.
create function tests.wh_sig(p_body text, p_age integer default 0, p_secret text default 'shared-secret-for-tests')
returns text[] language sql as $$
  select array[ts, 'sha256=' || encode(extensions.hmac(ts || '.' || p_body, p_secret, 'sha256'), 'hex')]
  from (select (floor(extract(epoch from now()))::bigint - p_age)::text as ts) t $$;

create function tests.wh_claim(p_delivery uuid, p_age integer default 0, p_secret text default 'shared-secret-for-tests') returns jsonb
language plpgsql as $$
declare b text := jsonb_build_object('deliveryId', p_delivery)::text; s text[] := tests.wh_sig(b, p_age, p_secret);
begin return public.report_webhook_claim(b, s[1], s[2]); end $$;

create function tests.wh_complete(p_delivery uuid, p_result jsonb) returns jsonb
language plpgsql as $$
declare b text := jsonb_build_object('deliveryId', p_delivery)::text; s text[] := tests.wh_sig(b);
begin return public.report_webhook_complete(b, s[1], s[2], p_result); end $$;

-- A report written by the technician and confirmed by the client through its link <p_name>.
create function tests.wh_confirmed(p_name text) returns uuid
language plpgsql as $$
declare rid uuid;
begin
  perform tests.act_as('uT');
  rid := public.save_technical_report(null, jsonb_build_object('kind', 'diagnostic', 'workDate', '2026-12-11', 'clientName', 'Tidewater Hotel',
    'clientEmail', 'dana@tidewater.example', 'summary', 'Serviced.', 'description', 'Replaced filters.', 'authorName', 'Marcus Lee', 'units', '[]'::jsonb));
  perform public.send_report(rid, 'link');
  perform public.create_report_link(rid, tests.h(p_name));
  reset role;
  perform tests.act_as_anon();
  perform public.confirm_report(tests.h(p_name), 'Dana Reyes', 'Facilities');
  reset role;
  return rid;
end $$;

do $$
declare
  rid uuid;
  rid2 uuid;
  did uuid;
  v jsonb;
  q net.http_request_queue;
begin
  -- W1: only an owner or admin of a company with the module sets the address; a bad address is refused.
  perform tests.act_as('uT');
  perform tests.expect_error('W1 technician', $q$select public.set_report_webhook('https://hooks.example.com/in', 'sealed')$q$, '42501');
  perform tests.expect_error('W1 technician state', 'select public.report_webhook_state()', '42501');
  reset role;
  perform tests.act_as('uB');
  perform tests.expect_error('W1 module off', $q$select public.set_report_webhook('https://hooks.example.com/in', 'sealed')$q$, '42501');
  reset role;
  perform tests.act_as_anon();
  perform tests.expect_error('W1 anon', $q$select public.set_report_webhook('https://hooks.example.com/in', 'sealed')$q$, '42501');
  reset role;
  perform tests.act_as('uA');
  perform tests.expect_error('W1 http', $q$select public.set_report_webhook('http://hooks.example.com/in', 'sealed')$q$, '23514');
  perform tests.expect_error('W1 credentials', $q$select public.set_report_webhook('https://user:pw@hooks.example.com/in', 'sealed')$q$, '23514');
  perform tests.expect_error('W1 space', $q$select public.set_report_webhook('https://hooks.example.com/in x', 'sealed')$q$, '23514');
  perform tests.expect_error('W1 direct write', $q$insert into public.report_webhooks (org_id, url, secret_sealed) values (gen_random_uuid(), 'https://a.example', 's')$q$, '42501');
  reset role;

  -- W2: a confirmation with no address queues nothing.
  rid := tests.wh_confirmed('w-none');
  perform tests.ok('W2 no address, no delivery', (select count(*) from public.report_webhook_deliveries) = 0, 'a delivery was queued without an address');

  -- W3: with an address, a report finished and then confirmed queues exactly one delivery of each event.
  perform tests.act_as('uA');
  perform public.set_report_webhook('https://hooks.example.com/in', 'v1.sealed-secret');
  v := public.report_webhook_state();
  perform tests.ok('W3 state shows the address and no secret', v ->> 'url' = 'https://hooks.example.com/in' and v::text not like '%sealed%', 'state: ' || v::text);
  reset role;
  rid2 := tests.wh_confirmed('w-one');
  perform tests.ok('W3 one confirmed delivery', (select count(*) from public.report_webhook_deliveries where report_id = rid2 and event = 'report.confirmed') = 1, 'not exactly one confirmed delivery');
  perform tests.ok('W3 one finished delivery', (select count(*) from public.report_webhook_deliveries where report_id = rid2 and event = 'report.finished') = 1, 'not exactly one finished delivery');
  select id into did from public.report_webhook_deliveries where report_id = rid2 and event = 'report.confirmed';
  perform tests.ok('W3 not for the earlier report', (select count(*) from public.report_webhook_deliveries where report_id = rid) = 0, 'an earlier confirmation was queued');
  perform tests.expect_error('W3 confirming again changes nothing', format($q$insert into public.report_webhook_deliveries (org_id, report_id, event) values (%L, %L, 'report.confirmed')$q$, tests.id('orgA'), rid2), '23505');
  perform tests.expect_error('W3 unknown event', format($q$insert into public.report_webhook_deliveries (org_id, report_id, event) values (%L, %L, 'report.deleted')$q$, tests.id('orgA'), rid2), '23514');

  -- W4: the dispatcher hands it to n8n, signed, once.
  perform private.dispatch_report_webhooks();
  perform private.dispatch_report_webhooks();
  perform tests.ok('W4 one request each', (select count(*) from net.http_request_queue where url = 'https://n8n.test/webhook/events') = 2
    and (select count(*) from net.http_request_queue where url = 'https://n8n.test/webhook/events' and (convert_from(body, 'UTF8')::jsonb ->> 'deliveryId')::uuid = did) = 1, 'not exactly one request per delivery');
  select * into q from net.http_request_queue where url = 'https://n8n.test/webhook/events' and (convert_from(body, 'UTF8')::jsonb ->> 'deliveryId')::uuid = did;
  perform tests.ok('W4 envelope', (convert_from(q.body, 'UTF8')::jsonb ->> 'type') = 'report.confirmed' and (convert_from(q.body, 'UTF8')::jsonb ->> 'deliveryId')::uuid = did, 'envelope wrong');
  perform tests.ok('W4 signed', q.headers ->> 'X-SA-Signature' = 'sha256=' || encode(extensions.hmac((q.headers ->> 'X-SA-Timestamp') || '.' || convert_from(q.body, 'UTF8'), 'shared-secret-for-tests', 'sha256'), 'hex'), 'signature wrong');
  perform tests.ok('W4 sending', (select status from public.report_webhook_deliveries where id = did) = 'sending', 'not sending');
  insert into net._http_response (id, status_code) values ((select request_id from public.report_webhook_deliveries where id = did), 200);
  perform private.dispatch_report_webhooks();
  perform tests.ok('W4 sent', (select status from public.report_webhook_deliveries where id = did) = 'sent', 'not sent');

  -- W5: n8n's call is checked by the database.
  perform tests.expect_error('W5 wrong secret', format($q$select tests.wh_claim(%L, 0, 'other-secret')$q$, did), '42501');
  perform tests.expect_error('W5 stale', format($q$select tests.wh_claim(%L, 600)$q$, did), '42501');
  perform tests.expect_error('W5 unknown delivery', $q$select tests.wh_claim(gen_random_uuid())$q$, 'P0002');
  v := tests.wh_claim(did);
  perform tests.ok('W5 send', v ->> 'state' = 'send' and v ->> 'url' = 'https://hooks.example.com/in' and v ->> 'secretSealed' = 'v1.sealed-secret'
    and v ->> 'event' = 'report.confirmed' and v ->> 'occurredAt' is not null
    and (v -> 'report' ->> 'number')::int = 2 and v -> 'report' ->> 'status' = 'confirmed' and v -> 'report' ->> 'finishedAt' is not null, 'claim: ' || v::text);
  perform tests.ok('W5 identifiers only', v::text not like '%Tidewater%' and v::text not like '%Dana%' and v::text not like '%dana@%' and v::text not like '%filters%', 'personal data in the claim');
  reset role;
  perform tests.act_as('uT');
  perform tests.expect_error('W5 not callable without the secret by a member', format($q$select public.report_webhook_claim('{"deliveryId":"%s"}', '1', 'sha256=00')$q$, did), '42501');
  reset role;

  -- W6: the result. Five failures stay queued, the sixth is final; a success is final at once and stays.
  perform tests.ok('W6 first failure stays queued', tests.wh_complete(did, '{"ok": false, "httpStatus": 503, "error": "Service unavailable"}') ->> 'outcome' = 'queued', 'not queued');
  perform tests.wh_complete(did, '{"ok": false, "httpStatus": 503}');
  perform tests.wh_complete(did, '{"ok": false, "httpStatus": 503}');
  perform tests.wh_complete(did, '{"ok": false, "httpStatus": 503}');
  perform tests.ok('W6 fifth failure stays queued', tests.wh_complete(did, '{"ok": false, "httpStatus": 503}') ->> 'outcome' = 'queued', 'not queued');
  v := tests.wh_complete(did, '{"ok": false, "httpStatus": 503, "error": "Service unavailable"}');
  perform tests.ok('W6 sixth failure is final', v ->> 'outcome' = 'failed' and (v ->> 'attempts')::int = 6, 'not failed: ' || v::text);
  perform tests.ok('W6 a failed delivery is not sent again', tests.wh_claim(did) ->> 'state' = 'done', 'claimed again');
  perform tests.ok('W6 a late result changes nothing', tests.wh_complete(did, '{"ok": true, "httpStatus": 200}') ->> 'outcome' = 'failed', 'a failed delivery was revived');
  perform tests.expect_error('W6 bad result', format($q$select tests.wh_complete(%L, '{}')$q$, did), '22023');

  rid := tests.wh_confirmed('w-two');
  select id into did from public.report_webhook_deliveries where report_id = rid and event = 'report.confirmed';
  v := tests.wh_complete(did, '{"ok": true, "httpStatus": 204}');
  perform tests.ok('W6 success is final', v ->> 'outcome' = 'delivered' and (select finished_at is not null and http_status = 204 from public.report_webhook_deliveries where id = did), 'not delivered');
  perform tests.ok('W6 delivered is not sent again', tests.wh_claim(did) ->> 'state' = 'done', 'claimed again');

  -- W7: the hand-off to n8n backs off and gives up after 8 tries.
  rid := tests.wh_confirmed('w-three');
  select id into did from public.report_webhook_deliveries where report_id = rid and event = 'report.confirmed';
  perform private.dispatch_report_webhooks();
  insert into net._http_response (id, status_code) values ((select request_id from public.report_webhook_deliveries where id = did), 502);
  perform private.dispatch_report_webhooks();
  perform tests.ok('W7 back to pending later', (select status = 'pending' and attempts = 1 and available_at > now() and last_error = 'HTTP 502' from public.report_webhook_deliveries where id = did), 'no backoff');
  update public.report_webhook_deliveries set status = 'sending', attempts = 7, dispatched_at = now() - interval '11 minutes', request_id = -99 where id = did;
  perform private.dispatch_report_webhooks();
  perform tests.ok('W7 failed after 8', (select status = 'failed' and outcome = 'failed' and finished_at is not null from public.report_webhook_deliveries where id = did), 'not failed');

  -- W8: an address removed before the send is reported, and nothing is queued for later confirmations.
  rid := tests.wh_confirmed('w-four');
  select id into did from public.report_webhook_deliveries where report_id = rid and event = 'report.confirmed';
  perform tests.act_as('uA');
  perform public.clear_report_webhook();
  perform tests.ok('W8 state has no address', public.report_webhook_state() ->> 'url' is null, 'address still shown');
  reset role;
  perform tests.ok('W8 removed', tests.wh_claim(did) ->> 'state' = 'removed', 'not removed');
  perform tests.ok('W8 recorded as failed', (select outcome from public.report_webhook_deliveries where id = did) = 'failed', 'not failed');
  rid := tests.wh_confirmed('w-five');
  perform tests.ok('W8 nothing queued after removal', (select count(*) from public.report_webhook_deliveries where report_id = rid) = 0, 'queued with no address');

  -- W9: the history is for owner and admin of the company only, and nobody reads the tables directly.
  perform tests.act_as('uA');
  -- Four reports finished and confirmed while the address was set: a finished and a confirmed message each.
  perform tests.ok('W9 owner sees history', jsonb_array_length(public.report_webhook_state() -> 'deliveries') = 8, 'history: ' || (public.report_webhook_state() -> 'deliveries')::text);
  perform tests.ok('W9 history names the event', (select bool_and(e ->> 'event' in ('report.finished', 'report.confirmed')) from jsonb_array_elements(public.report_webhook_state() -> 'deliveries') e), 'no event in the history');
  perform tests.expect_error('W9 no direct read', 'select * from public.report_webhook_deliveries', '42501');
  perform tests.expect_error('W9 no secret read', 'select secret_sealed from public.report_webhooks', '42501');
  reset role;
  perform tests.act_as('uB');
  perform tests.expect_error('W9 other org', 'select public.report_webhook_state()', '42501');
  reset role;

  -- W10 (SP-28): finishing a report queues report.finished; the office's email queues report.emailed once.
  perform tests.act_as('uA');
  perform public.set_report_webhook('https://hooks.example.com/in', 'v1.sealed-secret');
  reset role;
  perform tests.act_as('uT');
  rid := public.save_technical_report(null, jsonb_build_object('kind', 'diagnostic', 'workDate', '2026-12-18', 'clientName', 'Harbour Inn',
    'clientEmail', 'ops@harbour.example', 'summary', 'Serviced.', 'description', 'Cleaned coils.', 'authorName', 'Marcus Lee', 'units', '[]'::jsonb));
  reset role;
  perform tests.act_as('uA');
  perform tests.expect_error('W10 a draft is not emailed', format('select public.log_report_emailed(%L)', rid), '55000');
  reset role;
  perform tests.ok('W10 a draft queues nothing', (select count(*) from public.report_webhook_deliveries where report_id = rid) = 0, 'a draft was queued');
  perform tests.act_as('uT');
  perform public.send_report(rid, 'none');
  reset role;
  perform tests.ok('W10 finished queues report.finished only', (select array_agg(event) from public.report_webhook_deliveries where report_id = rid) = array['report.finished'], 'wrong deliveries');
  perform tests.act_as('uT');
  perform tests.expect_error('W10 a technician does not log an email', format('select public.log_report_emailed(%L)', rid), '42501');
  reset role;
  perform tests.act_as('uB');
  perform tests.expect_error('W10 another company does not log an email', format('select public.log_report_emailed(%L)', rid), 'P0002');
  reset role;
  perform tests.act_as_anon();
  perform tests.expect_error('W10 anon does not log an email', format('select public.log_report_emailed(%L)', rid), '42501');
  reset role;
  perform tests.act_as('uA');
  perform public.log_report_emailed(rid);
  perform public.log_report_emailed(rid);
  reset role;
  perform tests.ok('W10 emailed twice, one report.emailed', (select count(*) from public.report_webhook_deliveries where report_id = rid and event = 'report.emailed') = 1, 'not exactly one emailed delivery');
  perform tests.ok('W10 both emails in the audit trail', (select count(*) from public.technical_report_events where report_id = rid and kind = 'emailed') = 2, 'emails not audited');
  select id into did from public.report_webhook_deliveries where report_id = rid and event = 'report.emailed';
  v := tests.wh_claim(did);
  perform tests.ok('W10 claim names the event', v ->> 'event' = 'report.emailed' and v -> 'report' ->> 'status' = 'sent' and v -> 'report' ->> 'finishedAt' is not null
    and v::text not like '%Harbour%' and v::text not like '%ops@%', 'claim: ' || v::text);
end $$;

reset role;
rollback;
select 'report_webhook: pass' as result;
