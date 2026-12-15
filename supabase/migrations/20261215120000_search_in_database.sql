-- Search in the database (API performance): the customer, agreement and field-report search tools (MCP, the public API at
-- GET /api/v1/customers, /agreements and /technical-reports, and Ask AI) used to read up to 500 whole rows with every nested
-- site, agreement, version, contract and line, then filter, cut and count in the app. These three reads do the filtering,
-- ordering and paging here and return only the columns a tool answers with, one flat row per hit. A fourth answers the
-- duplicate-name check of create_customer with one indexed lookup instead of a scan of the whole customer list.
--
-- All four run as the caller (security invoker), so the select policies on every table they read still decide which org's
-- rows exist (AD-015); a technician still sees only their own field reports. The match is a plain substring of the lowered
-- text (position, not ilike), so %, _ and \ in the query are ordinary characters, as in search_records. A blank query
-- matches everything. p_limit is clamped to 1..100 and p_offset to 0 or more; the app asks for one row more than it shows
-- to know whether there is another page.

-- Active customers whose name, first contact's name, or the number of an agreement on one of their active sites contains
-- the query. By name (case and surrounding spaces ignored), then id. primary_* is the contact created first (then by name). site_count counts
-- active sites; agreement_count every agreement on them; annual_cents what the accepted and completed ones are worth a year
-- (the latest version's lines), the same sums CustomerDirectory.list makes.
create function public.search_customers(p_query text, p_limit integer, p_offset integer)
returns table (id uuid, name text, primary_contact text, primary_email text, primary_phone text,
               site_count integer, agreement_count integer, annual_cents bigint)
language sql stable security invoker
set search_path = ''
as $$
  with q as (
    select lower(btrim(coalesce(p_query, ''), E' \t\r\n')) as t,
           greatest(1, least(100, coalesce(p_limit, 10))) as n,
           greatest(0, coalesce(p_offset, 0)) as o
  )
  select cu.id, cu.name, pc.name, pc.email, pc.phone, st.sites, ag.agreements, ag.annual
  from q
  cross join public.customers cu
  left join lateral (
    select c.name, c.email, c.phone
    from public.contacts c
    where c.customer_id = cu.id
    order by c.created_at, lower(c.name), c.id
    limit 1
  ) pc on true
  cross join lateral (
    select count(*)::integer as sites
    from public.sites s
    where s.customer_id = cu.id and s.deactivated_at is null
  ) st
  cross join lateral (
    select count(*)::integer as agreements,
           coalesce(sum(lv.annual) filter (
             where a.status = 'accepted' and coalesce(lv.contract_status, '') not in ('declined', 'voided')), 0)::bigint as annual,
           coalesce(bool_or(q.t <> '' and position(q.t in lower(coalesce(a.number, ''))) > 0), false) as number_hit
    from public.sites s
    join public.agreements a on a.site_id = s.id
    left join lateral (
      select (select k.status from public.contracts k where k.agreement_version_id = v.id limit 1) as contract_status,
             (select sum(l.visits_per_year::bigint * l.cost_per_visit_cents) from public.service_lines l where l.agreement_version_id = v.id) as annual
      from public.agreement_versions v
      where v.agreement_id = a.id
      order by v.version_no desc
      limit 1
    ) lv on true
    where s.customer_id = cu.id and s.deactivated_at is null
  ) ag
  where cu.deactivated_at is null
    and (q.t = ''
         or position(q.t in lower(cu.name)) > 0
         or position(q.t in lower(coalesce(pc.name, ''))) > 0
         or ag.number_hit)
  order by lower(btrim(cu.name)), cu.id
  limit (select n from q) offset (select o from q)
$$;

-- Agreements of any status, newest change first (then id), narrowed like the Agreements page: p_site_id to one site;
-- p_status to a pipeline stage (in_progress, sent, accepted, completed, refused, from the status and the latest version's
-- contract, as domain/pipeline pipelineStage) or to the expired or withdrawn status; p_expiring_from..p_expiring_to to
-- accepted agreements whose latest term ends in that window (the app passes today and today + the window). The query
-- matches the number, the site name or the customer name. contract_status is returned so the app names the stage itself.
-- annual_cents is null when the latest version has no lines.
create function public.search_agreements(p_query text, p_status text, p_site_id uuid,
                                         p_expiring_from date, p_expiring_to date, p_limit integer, p_offset integer)
returns table (id uuid, number text, status text, contract_status text, site text, customer text,
               version_no integer, annual_cents bigint, updated_at timestamptz, term_end date)
language sql stable security invoker
set search_path = ''
as $$
  with q as (
    select lower(btrim(coalesce(p_query, ''), E' \t\r\n')) as t,
           greatest(1, least(100, coalesce(p_limit, 10))) as n,
           greatest(0, coalesce(p_offset, 0)) as o
  ),
  rows as (
    select a.id, a.number, a.status, lv.contract_status, si.name as site, cu.name as customer,
           coalesce(lv.version_no, 1) as version_no, lv.annual, a.updated_at, lv.term_end,
           case a.status
             when 'draft' then 'in_progress'
             when 'changes_requested' then 'in_progress'
             when 'sent' then 'sent'
             when 'refused' then 'refused'
             when 'expired' then 'refused'
             when 'accepted' then
               case lv.contract_status when 'completed' then 'completed' when 'declined' then 'refused' when 'voided' then null else 'accepted' end
           end as stage
    from q
    cross join public.agreements a
    join public.sites si on si.id = a.site_id
    join public.customers cu on cu.id = si.customer_id
    left join lateral (
      select v.version_no, v.term_end,
             (select k.status from public.contracts k where k.agreement_version_id = v.id limit 1) as contract_status,
             (select sum(l.visits_per_year::bigint * l.cost_per_visit_cents) from public.service_lines l where l.agreement_version_id = v.id) as annual
      from public.agreement_versions v
      where v.agreement_id = a.id
      order by v.version_no desc
      limit 1
    ) lv on true
    where (p_site_id is null or a.site_id = p_site_id)
      and (q.t = ''
           or position(q.t in lower(coalesce(a.number, ''))) > 0
           or position(q.t in lower(si.name)) > 0
           or position(q.t in lower(cu.name)) > 0)
  )
  select r.id, r.number, r.status, r.contract_status, r.site, r.customer, r.version_no, r.annual, r.updated_at, r.term_end
  from rows r
  where (p_status is null
         or (p_status in ('expired', 'withdrawn') and r.status = p_status)
         or (p_status not in ('expired', 'withdrawn') and r.stage = p_status))
    and (p_expiring_from is null
         or (r.status = 'accepted' and r.term_end >= p_expiring_from and r.term_end <= p_expiring_to))
  order by r.updated_at desc, r.id
  limit (select n from q) offset (select o from q)
$$;

-- Field reports the caller may read, newest work first (then number, version, id), optionally in one status. The query
-- matches the report number as the app shows it (TR-0007), the client name or the site address. unit_count counts the units.
create function public.search_technical_reports(p_query text, p_status text, p_limit integer, p_offset integer)
returns table (id uuid, number integer, version integer, status text, kind text, client_name text, site_address text,
               work_date date, author_name text, unit_count integer)
language sql stable security invoker
set search_path = ''
as $$
  with q as (
    select lower(btrim(coalesce(p_query, ''), E' \t\r\n')) as t,
           greatest(1, least(100, coalesce(p_limit, 10))) as n,
           greatest(0, coalesce(p_offset, 0)) as o
  )
  select r.id, r.number, r.version, r.status, r.kind, r.client_name, r.site_address, r.work_date, r.author_name,
         (select count(*)::integer from public.technical_report_units u where u.report_id = r.id)
  from q
  cross join public.technical_reports r
  where (p_status is null or r.status = p_status)
    and (q.t = ''
         or position(q.t in ('tr-' || case when length(r.number::text) >= 4 then r.number::text else lpad(r.number::text, 4, '0') end)) > 0
         or position(q.t in lower(r.client_name)) > 0
         or position(q.t in lower(coalesce(r.site_address, ''))) > 0)
  order by r.work_date desc, r.number desc, r.version desc, r.id
  limit (select n from q) offset (select o from q)
$$;

-- The active customer whose name equals p_name, ignoring case and surrounding spaces (the oldest when there are several),
-- or no row. Backs create_customer's "use the existing one" rule, which used to scan only the first 500 customers.
create function public.find_customer_by_name(p_name text)
returns table (id uuid, name text)
language sql stable security invoker
set search_path = ''
as $$
  select cu.id, cu.name
  from public.customers cu
  where cu.deactivated_at is null
    and lower(btrim(cu.name)) = lower(btrim(coalesce(p_name, '')))
  order by cu.created_at, cu.id
  limit 1
$$;

create index customers_active_name_idx on public.customers (lower(btrim(name))) where deactivated_at is null;

revoke execute on function public.search_customers(text, integer, integer) from public, anon;
revoke execute on function public.search_agreements(text, text, uuid, date, date, integer, integer) from public, anon;
revoke execute on function public.search_technical_reports(text, text, integer, integer) from public, anon;
revoke execute on function public.find_customer_by_name(text) from public, anon;
grant execute on function public.search_customers(text, integer, integer) to authenticated;
grant execute on function public.search_agreements(text, text, uuid, date, date, integer, integer) to authenticated;
grant execute on function public.search_technical_reports(text, text, integer, integer) to authenticated;
grant execute on function public.find_customer_by_name(text) to authenticated;
