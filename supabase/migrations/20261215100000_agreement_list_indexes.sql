-- Agreement lists (pipeline board, agreements page, expiring soon): indexes the reads can reach, and a select policy
-- that lets them reach them.
--
-- The board and the agreements page read the member's agreements newest first (`order by updated_at desc limit 500`);
-- the expiring read and the live-statuses check narrow them by status. None of those queries names the org: they rely
-- on the select policy. `(select private.is_org_member(org_id))` passes the row's own org_id, so it runs once per row
-- and gives the planner nothing to seek on: every read scanned the whole table, every org's rows, and called the
-- function on each. The policy below is the same rule as a set, `org_id = any(<the member's orgs>)`, evaluated once
-- per statement, so the org_id indexes serve every select on agreements without the queries changing.
--
-- renews_agreement_id needs no new index: its unique constraint (agreements_renews_agreement_id_key, renewal
-- migration) is already a btree on that column, and the renewals lookup uses it.

-- The orgs the signed-in person reads as a member: the same rows is_org_member answers true for (a technician reads
-- none of them), as one array so a policy can use it as an index condition.
create function private.member_org_ids()
returns uuid[]
language sql stable security definer
set search_path = ''
as $$
  select coalesce(array_agg(m.org_id), '{}')
  from public.memberships m
  where m.user_id = (select auth.uid()) and m.role <> 'technician'
$$;
revoke execute on function private.member_org_ids() from public, anon;
grant execute on function private.member_org_ids() to authenticated;

-- Same readers as before. The cast keeps `= any` on an array; without it Postgres reads `any (subquery)` as a join.
alter policy agreements_select on public.agreements
  using (org_id = any ((select private.member_org_ids())::uuid[]));

-- Newest first within an org. Its leading column covers every lookup agreements_org_id_idx served, including the
-- on-delete-cascade from orgs, so that index goes.
create index agreements_org_id_updated_at_idx on public.agreements (org_id, updated_at desc);
drop index public.agreements_org_id_idx;

-- An org's agreements in one status: expiring soon (accepted), the live-statuses check, the status tabs.
create index agreements_org_id_status_idx on public.agreements (org_id, status);
