-- Technical reports, slice 3 (.specs/features/technical-reports/plan.md): the technician role, and read isolation that fails closed.
--
-- Why this matters: nearly every select policy in the app is `private.is_org_member(org_id)`, and a new role is a member, so a
-- technician would read agreements, prices and contracts. The fix is to change the one helper: from now on `is_org_member` means
-- "a member with an office role", i.e. not a technician. Every existing policy and definer function that uses it then excludes
-- technicians without being touched, and what a technician may read is an explicit list below.
--
-- A technician reads: customers, contacts, sites, assets, equipment types and their checklists (none carry a price), and only
-- while the org has Technical reports on; plus their own reports (slice 2 policies). Prices and agreement scope come through the
-- price-free functions at the end. NOT APPLIED until the owner applies it.
--
-- Reversible: restore is_org_member and the three functions from the previous migrations, drop the policies and functions below,
-- and set the role checks back to the four roles (after moving any technician to another role).

alter table public.memberships drop constraint memberships_role_check;
alter table public.memberships add constraint memberships_role_check check (role in ('owner', 'admin', 'estimator', 'viewer', 'technician'));
alter table public.invitations drop constraint invitations_role_check;
alter table public.invitations add constraint invitations_role_check check (role in ('owner', 'admin', 'estimator', 'viewer', 'technician'));

-- The helper behind nearly every read policy: members with an office role. A technician is a member but is not one of these.
create or replace function private.is_org_member(p_org uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.memberships m
    where m.org_id = p_org and m.user_id = (select auth.uid()) and m.role <> 'technician'
  )
$$;

-- Inviting and changing roles accept the new role.
CREATE OR REPLACE FUNCTION public.create_invitation(p_email text, p_role text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_org uuid := private.current_org();
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_id uuid;
begin
  if v_org is null then
    raise exception 'not allowed to invite' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtext('members:' || v_org::text));
  if not (select private.has_org_role(v_org, array['owner', 'admin'])) then
    raise exception 'not allowed to invite' using errcode = '42501';
  end if;
  if char_length(v_email) not between 3 and 254 or v_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then
    raise exception 'not an email address' using errcode = '23514', hint = 'invalid_email';
  end if;
  if p_role is null or p_role not in ('owner', 'admin', 'estimator', 'viewer', 'technician') then
    raise exception 'not a role' using errcode = '23514', hint = 'invalid_role';
  end if;
  if p_role = 'owner' and not (select private.has_org_role(v_org, array['owner'])) then
    raise exception 'only an owner can invite an owner' using errcode = '55000', hint = 'owner_only';
  end if;
  if exists (
    select 1 from public.memberships m join auth.users u on u.id = m.user_id
    where m.org_id = v_org and lower(u.email) = v_email
  ) then
    raise exception '% is already a member', v_email using errcode = '23505', hint = 'already_member';
  end if;

  -- A live invitation for the address is refreshed: new role, 14 more days. That is also what Resend does.
  insert into public.invitations (org_id, email, role, invited_by, expires_at)
  values (v_org, v_email, p_role, (select auth.uid()), now() + interval '14 days')
  on conflict (org_id, email) where accepted_at is null
  do update set role = excluded.role, invited_by = excluded.invited_by, expires_at = excluded.expires_at
  returning id into v_id;
  return v_id;
end $function$;

CREATE OR REPLACE FUNCTION public.set_member_role(p_user_id uuid, p_role text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_org uuid := private.current_org();
  v_current text;
begin
  if v_org is null then
    raise exception 'not allowed to change members' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtext('members:' || v_org::text));
  if not (select private.has_org_role(v_org, array['owner', 'admin'])) then
    raise exception 'not allowed to change members' using errcode = '42501';
  end if;
  if p_role is null or p_role not in ('owner', 'admin', 'estimator', 'viewer', 'technician') then
    raise exception 'not a role' using errcode = '23514', hint = 'invalid_role';
  end if;
  v_current := private.check_member_change(v_org, p_user_id, p_role);
  if v_current <> p_role then
    update public.memberships set role = p_role where org_id = v_org and user_id = p_user_id;
  end if;
end $function$;

-- The member list names people and emails: office roles only.
CREATE OR REPLACE FUNCTION public.list_members()
 RETURNS TABLE(user_id uuid, email text, role text, joined_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select m.user_id, u.email::text, m.role, m.created_at
  from public.memberships m
  join auth.users u on u.id = m.user_id
  where m.org_id = (select private.current_org())
    and (select private.is_org_member(m.org_id))
  order by case m.role when 'owner' then 0 when 'admin' then 1 when 'estimator' then 2 else 3 end, u.email, m.user_id
  limit 500
$function$;

-- What a technician may read, and only with the module on. These tables hold no prices.
do $$
declare
  t text;
begin
  foreach t in array array['customers', 'contacts', 'sites', 'assets', 'asset_types', 'asset_type_tasks'] loop
    execute format('create policy %I on public.%I for select to authenticated using ((select private.has_org_role(org_id, array[''technician''])) and (select private.has_module(org_id, ''technical_reports'')))', t || '_select_technician', t);
  end loop;
end $$;

-- The app reads the signed-in person's own membership and the company name on every page, so a technician needs exactly those two:
-- their own membership row, and their own org.
create policy memberships_select_self on public.memberships for select to authenticated
  using (user_id = (select auth.uid()));
create policy orgs_select_technician on public.orgs for select to authenticated
  using ((select private.has_org_role(id, array['technician'])));

-- ---------------------------------------------------------------------------------------------------------------------
-- Price-free reads for building a report. Owner, admin and technician with the module on; nobody else. Never returns a price.
-- ---------------------------------------------------------------------------------------------------------------------
create function private.report_builder()
returns uuid
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_org uuid := private.current_org();
begin
  if v_org is null or not private.has_module(v_org, 'technical_reports')
     or not private.has_org_role(v_org, array['owner', 'admin', 'technician']) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return v_org;
end $$;
revoke execute on function private.report_builder() from public, anon;
grant execute on function private.report_builder() to authenticated;

-- Contracts a report can be linked to: number, customer, site and address. Newest first, at most 20.
create function public.technical_report_contract_options(p_query text default '')
returns table (agreement_id uuid, number text, customer_name text, site_name text, site_address text)
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_org uuid := private.report_builder();
  v_like text := '%' || replace(replace(replace(btrim(coalesce(p_query, '')), '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  return query
  select a.id, a.number, c.name, s.name, s.address
  from public.agreements a
  join public.sites s on s.id = a.site_id and s.org_id = a.org_id
  join public.customers c on c.id = s.customer_id and c.org_id = s.org_id
  where a.org_id = v_org and a.status = 'accepted' and s.deactivated_at is null
    and (v_like = '%%' or c.name ilike v_like or s.name ilike v_like or coalesce(a.number, '') ilike v_like or coalesce(s.address, '') ilike v_like)
  order by a.created_at desc
  limit 20;
end $$;
revoke execute on function public.technical_report_contract_options(text) from public, anon;
grant execute on function public.technical_report_contract_options(text) to authenticated;

-- Everything a report takes from a contract, with no price: the client, the site, the site contact's email, the units on the
-- agreement's site whose equipment type the latest version's service lines cover, and each type's checklist tasks.
create function public.technical_report_prefill(p_agreement uuid)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_org uuid := private.report_builder();
  a public.agreements;
  v_version uuid;
  result jsonb;
begin
  select * into a from public.agreements where id = p_agreement and org_id = v_org;
  if not found then
    raise exception 'contract not found' using errcode = 'P0002';
  end if;
  select v.id into v_version from public.agreement_versions v where v.agreement_id = a.id and v.org_id = v_org order by v.version_no desc limit 1;

  select jsonb_build_object(
    'agreementId', a.id,
    'agreementNumber', a.number,
    'customerId', c.id,
    'customerName', c.name,
    'siteId', s.id,
    'siteName', s.name,
    'siteAddress', s.address,
    'clientEmail', ct.email,
    'units', coalesce((
      select jsonb_agg(jsonb_build_object(
        'assetId', x.id, 'tag', x.unit_no, 'type', t.name, 'model', x.type_model,
        'tasks', coalesce((
          select jsonb_agg(jsonb_build_object('description', k.description, 'visitMonths', to_jsonb(k.visit_months)) order by k.position)
          from public.asset_type_tasks k where k.asset_type_id = t.id and k.org_id = v_org), '[]'::jsonb)
      ) order by t.name, x.unit_no)
      from public.assets x
      join public.asset_types t on t.id = x.asset_type_id and t.org_id = x.org_id
      where x.site_id = s.id and x.org_id = v_org and x.deactivated_at is null
        and exists (
          select 1 from public.service_lines l
          join public.service_line_asset_types lt on lt.service_line_id = l.id and lt.org_id = l.org_id
          where l.agreement_version_id = v_version and l.org_id = v_org and lt.asset_type_id = t.id)
    ), '[]'::jsonb))
  into result
  from public.sites s
  join public.customers c on c.id = s.customer_id and c.org_id = s.org_id
  left join public.contacts ct on ct.id = s.site_contact_id and ct.org_id = s.org_id
  where s.id = a.site_id and s.org_id = v_org;
  return result;
end $$;
revoke execute on function public.technical_report_prefill(uuid) from public, anon;
grant execute on function public.technical_report_prefill(uuid) to authenticated;

-- Least privilege for the slice 2 tables. Supabase's default grants give `authenticated` every privilege on a new public table, and
-- slice 2 only revoked them from anon. Row level security already refused these writes; this removes the privileges too.
revoke insert, update, delete, truncate, references, trigger on public.technical_report_events from authenticated;
revoke truncate, references, trigger on public.technical_reports, public.technical_report_units, public.technical_report_items, public.technical_report_photos from authenticated;
