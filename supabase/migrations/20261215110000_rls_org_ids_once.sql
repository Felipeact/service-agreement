-- RLS performance: test the caller's orgs once per statement, not once per row, on every select policy.
--
-- Why: the select policies read `(select private.is_org_member(org_id))` (office roles) and, for technicians,
-- `(select private.has_org_role(org_id, array['technician']))`. The `select` wrapper only caches a call whose arguments are
-- constant; `org_id` is a column, so Postgres ran a security definer function, and its lookup in `memberships`, for every row
-- it scanned, in every org, and could not use an org_id index. Policies are OR'd, so one per-row policy on a table is enough
-- to force the full scan.
--
-- Fix: the pattern 20261215100000_agreement_list_indexes.sql used for agreements, applied to the rest. Each policy compares
-- the row's org with an array computed once: `org_id = any ((select private.member_org_ids())::uuid[])` for office roles, and
-- `private.member_org_ids_with_role(array['technician'])` for the technician policies. The planner can use the array as an
-- index condition on `<table>_org_id_idx`.
--
-- Meaning is unchanged: same policies, same readers, a null org_id still matches nothing, the technician policies still need
-- the Technical reports module. `is_org_member` now reads `member_org_ids`, so "office member" is defined once; it still
-- serves the definer functions and every check that tests one known org. Write policies are not touched.
--
-- Reversible: alter each policy below back to its previous `using` (20261019174738_init.sql and the migrations that added
-- each table, 20261212110000_technician_role.sql for the technician policies), restore is_org_member from
-- 20261212110000_technician_role.sql, then drop function private.member_org_ids_with_role(text[]).

-- One definition of "office member". coalesce keeps the result true or false, never null, for `if not ...` callers.
create or replace function private.is_org_member(p_org uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce(p_org = any (private.member_org_ids()), false)
$$;

-- The orgs where the signed-in person holds one of the roles, as one array (has_org_role as a set).
create function private.member_org_ids_with_role(p_roles text[])
returns uuid[]
language sql stable security definer
set search_path = ''
as $$
  select coalesce(array_agg(m.org_id), '{}')
  from public.memberships m
  where m.user_id = (select auth.uid()) and m.role = any (p_roles)
$$;
revoke execute on function private.member_org_ids_with_role(text[]) from public, anon;
grant execute on function private.member_org_ids_with_role(text[]) to authenticated;

do $$
declare
  t text;
begin
  -- Office roles: `<table>_select` on org_id. agreements was done in 20261215100000_agreement_list_indexes.sql.
  foreach t in array array['agreement_scope_exclusions', 'agreement_versions', 'asset_type_tasks', 'asset_types', 'assets',
                           'contacts', 'contract_signature_requests', 'contract_signed_documents', 'contract_signers', 'contracts',
                           'customers', 'events', 'import_jobs', 'import_rows', 'memberships', 'notifications', 'org_settings',
                           'portal_links', 'service_line_asset_types', 'service_lines', 'sites'] loop
    execute format('alter policy %I on public.%I using (org_id = any ((select private.member_org_ids())::uuid[]))',
                   t || '_select', t);
  end loop;

  -- Technicians: the price-free tables, only while the org has Technical reports on.
  foreach t in array array['customers', 'contacts', 'sites', 'assets', 'asset_types', 'asset_type_tasks'] loop
    execute format('alter policy %I on public.%I using (org_id = any ((select private.member_org_ids_with_role(array[''technician'']))::uuid[]) and (select private.has_module(org_id, ''technical_reports'')))',
                   t || '_select_technician', t);
  end loop;
end $$;

alter policy orgs_select on public.orgs
  using (id = any ((select private.member_org_ids())::uuid[]));
alter policy orgs_select_technician on public.orgs
  using (id = any ((select private.member_org_ids_with_role(array['technician']))::uuid[]));

-- Templates: system templates (org_id null) stay readable by everyone signed in.
alter policy document_templates_select on public.document_templates
  using (org_id is null or org_id = any ((select private.member_org_ids())::uuid[]));
alter policy document_template_versions_select on public.document_template_versions
  using (org_id is null or org_id = any ((select private.member_org_ids())::uuid[]));

-- Import files: the first folder of the object name is the org id.
alter policy imports_select on storage.objects
  using (bucket_id = 'imports'
         and private.uuid_or_null((storage.foldername(name))[1]) = any ((select private.member_org_ids())::uuid[]));
