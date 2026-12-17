-- One round trip for "who is calling": the first membership (by created_at, as the app reads it), the org's name, whether the
-- workspace is frozen and the plan key. Replaces three reads per API/MCP call (memberships, my_org_frozen, org_plan); those stay
-- for their other callers. Zero rows means no membership. Security definer, pinned to auth.uid(), so it reads only the caller's
-- own row and their own org's name, freeze and plan, which the caller may already read through the functions it replaces.
create function public.whoami()
returns table (org_id uuid, org_name text, role text, frozen boolean, plan text)
language sql stable security definer
set search_path = ''
as $$
  select m.org_id, o.name, m.role, private.org_is_frozen(m.org_id), b.plan
  from public.memberships m
  join public.orgs o on o.id = m.org_id
  left join public.org_billing b on b.org_id = m.org_id
  where m.user_id = (select auth.uid())
  order by m.created_at
  limit 1
$$;

revoke execute on function public.whoami() from public, anon;
grant execute on function public.whoami() to authenticated;
