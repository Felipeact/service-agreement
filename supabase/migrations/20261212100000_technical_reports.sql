-- Technical reports, slice 2 (.specs/features/technical-reports/plan.md): the module entitlement, the report tables, their row
-- level security, the lock that makes a sent report a record, and the audit trail.
--
-- A report stands alone: customer, site, agreement and asset links are optional (null is allowed) and the report keeps its own
-- snapshot of client, site, units and checklist. Not tied to a visit (decision 23).
--
-- NOT APPLIED. The owner applies it to the hosted project. Technician role: this migration already writes the policies for
-- 'technician', but the role itself (the memberships check, fail-closed reads on every other table) is slice 3, so no member can
-- hold it yet. Until then only owner and admin reach reports.
--
-- Reversible by hand: drop the functions, then the tables in reverse order (events, photos, items, units, reports, counters,
-- org_modules). Nothing existing is altered.

-- ---------------------------------------------------------------------------------------------------------------------
-- Module entitlement. Sold by contact sales: written by the service role only, read through my_modules() and has_module().
-- ---------------------------------------------------------------------------------------------------------------------
create table public.org_modules (
  org_id uuid not null references public.orgs (id) on delete cascade,
  module text not null check (module in ('technical_reports')),
  source text not null default 'sales' check (source in ('sales', 'stripe')),
  granted_by text check (granted_by is null or length(granted_by) <= 200),
  granted_at timestamptz not null default now(),
  expires_at timestamptz,
  primary key (org_id, module)
);
alter table public.org_modules enable row level security; -- no policy on purpose, like outbox: only the definer functions below read it
revoke all on public.org_modules from public, anon, authenticated;

create function private.has_module(p_org uuid, p_module text)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.org_modules om
    join public.memberships m on m.org_id = om.org_id and m.user_id = (select auth.uid())
    where om.org_id = p_org and om.module = p_module and (om.expires_at is null or om.expires_at > now())
  )
$$;
revoke execute on function private.has_module(uuid, text) from public, anon;
grant execute on function private.has_module(uuid, text) to authenticated;

-- The modules the caller's company has switched on, for any member whatever their role (the app shows or hides the section).
create function public.my_modules()
returns text[]
language sql stable security definer
set search_path = ''
as $$
  select coalesce(array_agg(om.module order by om.module), '{}')
  from public.memberships m
  join public.org_modules om on om.org_id = m.org_id and (om.expires_at is null or om.expires_at > now())
  where m.user_id = (select auth.uid())
$$;
revoke execute on function public.my_modules() from public, anon;
grant execute on function public.my_modules() to authenticated;

-- Who may use a report: the module is on, and the caller is an owner or admin, or a technician acting on their own report.
create function private.report_access(p_org uuid, p_author uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select private.has_module(p_org, 'technical_reports')
     and (private.has_org_role(p_org, array['owner', 'admin'])
          or (p_author = (select auth.uid()) and private.has_org_role(p_org, array['technician'])))
$$;
revoke execute on function private.report_access(uuid, uuid) from public, anon;
grant execute on function private.report_access(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------------------------------------------------
create table private.report_counters (
  org_id uuid primary key references public.orgs (id) on delete cascade,
  last_number integer not null default 0
);

create table public.technical_reports (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs (id) on delete cascade,
  number integer not null,
  version integer not null default 1 check (version >= 1),
  supersedes_id uuid,
  kind text not null check (kind in ('preventive_maintenance', 'diagnostic', 'other')),
  status text not null default 'draft' check (status in ('draft', 'sent', 'awaiting_confirmation', 'signed_on_site', 'confirmed')),
  work_date date not null check (work_date between date '2000-01-01' and date '2099-12-31'),
  client_name text not null check (length(client_name) between 1 and 200),
  site_address text check (site_address is null or length(site_address) <= 300),
  client_email text check (client_email is null or length(client_email) <= 254),
  summary text not null default '' check (length(summary) <= 2000),
  description text not null default '' check (length(description) <= 10000),
  recommended_work text[] not null default '{}' check (cardinality(recommended_work) <= 25),
  author_id uuid not null default auth.uid() references auth.users (id),
  author_name text not null check (length(author_name) between 1 and 200),
  -- Optional shortcuts. A null link is a report that stands alone.
  customer_id uuid,
  site_id uuid,
  agreement_id uuid,
  -- Sign-off and sending.
  signoff_mode text check (signoff_mode in ('on_site', 'link')),
  signoff_name text check (signoff_name is null or length(signoff_name) <= 200),
  signoff_role text check (signoff_role is null or length(signoff_role) <= 200),
  signoff_at timestamptz,
  sent_at timestamptz,
  sent_by uuid references auth.users (id),
  pdf_path text,
  pdf_sha256 text check (pdf_sha256 is null or pdf_sha256 ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, org_id),
  unique (org_id, number, version),
  foreign key (supersedes_id, org_id) references public.technical_reports (id, org_id),
  foreign key (customer_id, org_id) references public.customers (id, org_id) on delete set null (customer_id),
  foreign key (site_id, org_id) references public.sites (id, org_id) on delete set null (site_id),
  foreign key (agreement_id, org_id) references public.agreements (id, org_id) on delete set null (agreement_id),
  check ((status = 'draft') = (sent_at is null)),
  check (signoff_at is null or signoff_name is not null)
);

create table public.technical_report_units (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs (id) on delete cascade,
  report_id uuid not null,
  position integer not null check (position >= 0),
  tag text check (tag is null or length(tag) <= 60),
  type text not null check (length(type) between 1 and 200),
  model text check (model is null or length(model) <= 120),
  serial text check (serial is null or length(serial) <= 120),
  asset_id uuid,
  unique (id, org_id),
  unique (report_id, position),
  foreign key (report_id, org_id) references public.technical_reports (id, org_id) on delete cascade,
  foreign key (asset_id, org_id) references public.assets (id, org_id) on delete set null (asset_id)
);

create table public.technical_report_items (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs (id) on delete cascade,
  report_id uuid not null,
  unit_id uuid not null,
  position integer not null check (position >= 0),
  description text not null check (length(description) between 1 and 200),
  result text check (result in ('done', 'not_done', 'needs_work', 'na')),
  note text check (note is null or length(note) <= 500),
  unique (unit_id, position),
  foreign key (report_id, org_id) references public.technical_reports (id, org_id) on delete cascade,
  foreign key (unit_id, org_id) references public.technical_report_units (id, org_id) on delete cascade
);

create table public.technical_report_photos (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs (id) on delete cascade,
  report_id uuid not null,
  unit_id uuid not null,
  position integer not null check (position >= 0),
  caption text not null default '' check (length(caption) <= 200),
  storage_path text not null check (storage_path like org_id::text || '/%'), -- slice 4: private bucket, key starts with the org
  content_type text not null check (content_type in ('image/jpeg', 'image/png', 'image/webp', 'image/heic')),
  bytes integer not null check (bytes between 1 and 10485760),
  created_at timestamptz not null default now(),
  unique (unit_id, position),
  foreign key (report_id, org_id) references public.technical_reports (id, org_id) on delete cascade,
  foreign key (unit_id, org_id) references public.technical_report_units (id, org_id) on delete cascade
);

-- Append-only audit trail: who created, edited, sent, signed, viewed, confirmed and exported a report, and when.
create table public.technical_report_events (
  id bigint generated always as identity primary key,
  org_id uuid not null references public.orgs (id) on delete cascade,
  report_id uuid not null,
  kind text not null check (kind in ('created', 'edited', 'sent', 'signed', 'viewed', 'confirmed', 'exported', 'version_created')),
  actor_id uuid default auth.uid(),
  at timestamptz not null default now(),
  foreign key (report_id, org_id) references public.technical_reports (id, org_id) on delete cascade
);

create index technical_reports_org_created_idx on public.technical_reports (org_id, created_at desc);
create index technical_reports_author_idx on public.technical_reports (org_id, author_id, created_at desc);
create index technical_reports_agreement_idx on public.technical_reports (agreement_id) where agreement_id is not null;
create index technical_reports_customer_idx on public.technical_reports (customer_id) where customer_id is not null;
create index technical_reports_site_idx on public.technical_reports (site_id) where site_id is not null;
create index technical_reports_supersedes_idx on public.technical_reports (supersedes_id) where supersedes_id is not null;
create index technical_report_units_report_idx on public.technical_report_units (report_id);
create index technical_report_units_asset_idx on public.technical_report_units (asset_id) where asset_id is not null;
create index technical_report_items_report_idx on public.technical_report_items (report_id);
create index technical_report_photos_report_idx on public.technical_report_photos (report_id);
create index technical_report_events_report_idx on public.technical_report_events (report_id, at);

-- ---------------------------------------------------------------------------------------------------------------------
-- Numbering and bookkeeping
-- ---------------------------------------------------------------------------------------------------------------------
-- A new report (version 1) takes the org's next number; a later version keeps the number of the report it corrects.
create function private.technical_reports_before_insert()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.supersedes_id is null then
    insert into private.report_counters as c (org_id, last_number) values (new.org_id, 1)
    on conflict (org_id) do update set last_number = c.last_number + 1
    returning last_number into new.number;
    new.version := 1;
  end if;
  return new;
end $$;
create trigger technical_reports_number before insert on public.technical_reports
  for each row execute function private.technical_reports_before_insert();

-- The lock. A draft changes freely. Once sent, only three things may still change: the move from awaiting confirmation to
-- confirmed (with the client's sign-off), and the PDF reference, set once. Moving a draft out of draft happens only inside
-- send_report, which raises the flag below; a plain UPDATE of status is refused.
create function private.technical_reports_guard()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  flexible text[] := array['status', 'signoff_mode', 'signoff_name', 'signoff_role', 'signoff_at', 'pdf_path', 'pdf_sha256', 'updated_at'];
begin
  if tg_op = 'DELETE' then
    if old.status <> 'draft' then
      raise exception 'a sent report cannot be deleted' using errcode = '55000', hint = 'report_locked';
    end if;
    return old;
  end if;

  if new.org_id <> old.org_id or new.id <> old.id or new.number <> old.number or new.version <> old.version or new.author_id <> old.author_id then
    raise exception 'identity of a report cannot change' using errcode = '55000', hint = 'report_locked';
  end if;

  if old.status = 'draft' then
    if new.status <> 'draft' and coalesce(current_setting('app.report_send', true), '') <> 'on' then
      raise exception 'a report is sent with send_report' using errcode = '55000', hint = 'use_send_report';
    end if;
    return new;
  end if;

  -- Not a draft any more.
  if (to_jsonb(new) - flexible) is distinct from (to_jsonb(old) - flexible) then
    raise exception 'a sent report cannot be edited; create a new version' using errcode = '55000', hint = 'report_locked';
  end if;
  if new.status <> old.status and not (old.status = 'awaiting_confirmation' and new.status = 'confirmed' and coalesce(current_setting('app.report_send', true), '') = 'on') then
    raise exception 'that status change is not allowed' using errcode = '55000', hint = 'report_locked';
  end if;
  if new.status = old.status and (new.signoff_mode, new.signoff_name, new.signoff_role, new.signoff_at) is distinct from (old.signoff_mode, old.signoff_name, old.signoff_role, old.signoff_at) then
    raise exception 'the sign-off cannot change' using errcode = '55000', hint = 'report_locked';
  end if;
  if old.pdf_path is not null and (new.pdf_path is distinct from old.pdf_path or new.pdf_sha256 is distinct from old.pdf_sha256) then
    raise exception 'the PDF of a sent report is set once' using errcode = '55000', hint = 'report_locked';
  end if;
  return new;
end $$;
create trigger technical_reports_guard before update or delete on public.technical_reports
  for each row execute function private.technical_reports_guard();

create function private.technical_reports_touch()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger technical_reports_touch before update on public.technical_reports
  for each row execute function private.technical_reports_touch();

-- Units, checklist items and photos belong to a draft: no insert, update or delete once the report is sent.
create function private.technical_report_children_guard()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  parent_status text;
begin
  select r.status into parent_status from public.technical_reports r where r.id = coalesce(new.report_id, old.report_id);
  -- A parent already deleted (a cascade from deleting a draft) leaves nothing to protect.
  if parent_status is not null and parent_status <> 'draft' then
    raise exception 'a sent report cannot be edited; create a new version' using errcode = '55000', hint = 'report_locked';
  end if;
  return coalesce(new, old);
end $$;
create trigger technical_report_units_guard before insert or update or delete on public.technical_report_units
  for each row execute function private.technical_report_children_guard();
create trigger technical_report_items_guard before insert or update or delete on public.technical_report_items
  for each row execute function private.technical_report_children_guard();
create trigger technical_report_photos_guard before insert or update or delete on public.technical_report_photos
  for each row execute function private.technical_report_children_guard();

-- Audit: a report was created; and it was edited (at most one 'edited' event per actor per ten minutes, so autosave does not flood).
create function private.technical_reports_audit()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.technical_report_events (org_id, report_id, kind)
    values (new.org_id, new.id, case when new.supersedes_id is null then 'created' else 'version_created' end);
  elsif old.status = 'draft' and new.status = 'draft' and (to_jsonb(new) - 'updated_at') is distinct from (to_jsonb(old) - 'updated_at') then
    if not exists (
      select 1 from public.technical_report_events e
      where e.report_id = new.id and e.kind = 'edited' and e.actor_id is not distinct from (select auth.uid()) and e.at > now() - interval '10 minutes'
    ) then
      insert into public.technical_report_events (org_id, report_id, kind) values (new.org_id, new.id, 'edited');
    end if;
  end if;
  return null;
end $$;
create trigger technical_reports_audit after insert or update on public.technical_reports
  for each row execute function private.technical_reports_audit();

-- ---------------------------------------------------------------------------------------------------------------------
-- Row level security. Visible and writable only with the module on, to owner and admin (every report) and to a technician
-- (their own). Estimators and viewers see nothing.
-- ---------------------------------------------------------------------------------------------------------------------
alter table public.technical_reports enable row level security;
alter table public.technical_report_units enable row level security;
alter table public.technical_report_items enable row level security;
alter table public.technical_report_photos enable row level security;
alter table public.technical_report_events enable row level security;

create policy technical_reports_select on public.technical_reports for select to authenticated
  using ((select private.report_access(org_id, author_id)));
create policy technical_reports_insert on public.technical_reports for insert to authenticated
  with check (author_id = (select auth.uid()) and status = 'draft' and (select private.report_access(org_id, author_id)));
create policy technical_reports_update on public.technical_reports for update to authenticated
  using (status = 'draft' and (select private.report_access(org_id, author_id)))
  with check ((select private.report_access(org_id, author_id)));
create policy technical_reports_delete on public.technical_reports for delete to authenticated
  using (status = 'draft' and (select private.report_access(org_id, author_id)));

-- Children follow their report: the parent subquery runs under the caller's own policy above, so a report you cannot see has no
-- visible or writable children either. The guard trigger adds the draft-only rule.
do $$
declare
  t text;
begin
  foreach t in array array['technical_report_units', 'technical_report_items', 'technical_report_photos'] loop
    execute format('create policy %I on public.%I for select to authenticated using (exists (select 1 from public.technical_reports r where r.id = %I.report_id and r.org_id = %I.org_id))', t || '_select', t, t, t);
    execute format('create policy %I on public.%I for insert to authenticated with check (exists (select 1 from public.technical_reports r where r.id = %I.report_id and r.org_id = %I.org_id))', t || '_insert', t, t, t);
    execute format('create policy %I on public.%I for update to authenticated using (exists (select 1 from public.technical_reports r where r.id = %I.report_id and r.org_id = %I.org_id)) with check (exists (select 1 from public.technical_reports r where r.id = %I.report_id and r.org_id = %I.org_id))', t || '_update', t, t, t, t, t);
    execute format('create policy %I on public.%I for delete to authenticated using (exists (select 1 from public.technical_reports r where r.id = %I.report_id and r.org_id = %I.org_id))', t || '_delete', t, t, t);
  end loop;
end $$;
create policy technical_report_events_select on public.technical_report_events for select to authenticated
  using (exists (select 1 from public.technical_reports r where r.id = technical_report_events.report_id and r.org_id = technical_report_events.org_id));

revoke all on public.technical_reports, public.technical_report_units, public.technical_report_items, public.technical_report_photos, public.technical_report_events from public, anon;
revoke all on private.report_counters from public, anon, authenticated;
grant select, insert, update, delete on public.technical_reports, public.technical_report_units, public.technical_report_items, public.technical_report_photos to authenticated;
grant select on public.technical_report_events to authenticated; -- events are written by triggers and the functions below only

-- ---------------------------------------------------------------------------------------------------------------------
-- Sending and versions. These are the only paths that move a report out of draft or copy it.
-- ---------------------------------------------------------------------------------------------------------------------
-- Sends a draft. p_mode: 'on_site' (the site contact signed on the phone; name required), 'link' (the client confirms from an
-- emailed link; client email required) or 'none'. Returns the new status. The email itself is queued in a later slice.
create function public.send_report(p_report uuid, p_mode text, p_signoff_name text default null, p_signoff_role text default null)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  r public.technical_reports;
  new_status text;
  open_items integer;
begin
  if p_mode not in ('on_site', 'link', 'none') then
    raise exception 'unknown sign-off mode' using errcode = '22023', hint = 'bad_mode';
  end if;
  select * into r from public.technical_reports where id = p_report for update;
  if not found or not (select private.report_access(r.org_id, r.author_id)) then
    raise exception 'report not found' using errcode = 'P0002';
  end if;
  if r.status <> 'draft' then
    raise exception 'the report was already sent' using errcode = '55000', hint = 'report_locked';
  end if;
  if length(btrim(r.description)) = 0 then
    raise exception 'describe the work first' using errcode = '55000', hint = 'description_missing';
  end if;
  if r.kind = 'preventive_maintenance' then
    if not exists (select 1 from public.technical_report_units u where u.report_id = r.id) then
      raise exception 'choose the equipment first' using errcode = '55000', hint = 'units_missing';
    end if;
    select count(*) into open_items from public.technical_report_items i where i.report_id = r.id and i.result is null;
    if open_items > 0 then
      raise exception '% checklist items are unanswered', open_items using errcode = '55000', hint = 'unanswered_items';
    end if;
  end if;
  if p_mode = 'link' and coalesce(btrim(r.client_email), '') = '' then
    raise exception 'a confirmation link needs the client email' using errcode = '55000', hint = 'client_email_missing';
  end if;
  if p_mode = 'on_site' and coalesce(btrim(p_signoff_name), '') = '' then
    raise exception 'the person who signed needs a name' using errcode = '55000', hint = 'signoff_name_missing';
  end if;

  new_status := case p_mode when 'on_site' then 'signed_on_site' when 'link' then 'awaiting_confirmation' else 'sent' end;
  perform set_config('app.report_send', 'on', true);
  update public.technical_reports
  set status = new_status,
      sent_at = now(),
      sent_by = (select auth.uid()),
      signoff_mode = case p_mode when 'none' then null else p_mode end,
      signoff_name = case p_mode when 'on_site' then left(btrim(p_signoff_name), 200) else null end,
      signoff_role = case p_mode when 'on_site' then nullif(left(btrim(coalesce(p_signoff_role, '')), 200), '') else null end,
      signoff_at = case p_mode when 'on_site' then now() else null end
  where id = r.id;
  perform set_config('app.report_send', 'off', true);

  insert into public.technical_report_events (org_id, report_id, kind) values (r.org_id, r.id, 'sent');
  if p_mode = 'on_site' then
    insert into public.technical_report_events (org_id, report_id, kind) values (r.org_id, r.id, 'signed');
  end if;
  return new_status;
end $$;
revoke execute on function public.send_report(uuid, text, text, text) from public, anon;
grant execute on function public.send_report(uuid, text, text, text) to authenticated;

-- Copies a sent report into a new draft, version + 1, to correct it, authored by the caller (named p_author_name). The sent one
-- stays as it was.
create function public.create_report_version(p_report uuid, p_author_name text)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  r public.technical_reports;
  new_id uuid := gen_random_uuid();
  unit_row public.technical_report_units;
  new_unit uuid;
begin
  select * into r from public.technical_reports where id = p_report;
  if not found or not (select private.report_access(r.org_id, r.author_id)) then
    raise exception 'report not found' using errcode = 'P0002';
  end if;
  if r.status = 'draft' then
    raise exception 'a draft is edited, not corrected' using errcode = '55000', hint = 'already_draft';
  end if;
  if exists (select 1 from public.technical_reports n where n.org_id = r.org_id and n.number = r.number and n.version > r.version) then
    raise exception 'this report already has a newer version' using errcode = '55000', hint = 'not_latest';
  end if;

  insert into public.technical_reports (id, org_id, number, version, supersedes_id, kind, work_date, client_name, site_address, client_email,
                                        summary, description, recommended_work, author_id, author_name, customer_id, site_id, agreement_id)
  select new_id, r.org_id, r.number, r.version + 1, r.id, r.kind, r.work_date, r.client_name, r.site_address, r.client_email,
         r.summary, r.description, r.recommended_work, (select auth.uid()), left(btrim(p_author_name), 200), r.customer_id, r.site_id, r.agreement_id;

  for unit_row in select * from public.technical_report_units where report_id = r.id order by position loop
    new_unit := gen_random_uuid();
    insert into public.technical_report_units (id, org_id, report_id, position, tag, type, model, serial, asset_id)
    values (new_unit, unit_row.org_id, new_id, unit_row.position, unit_row.tag, unit_row.type, unit_row.model, unit_row.serial, unit_row.asset_id);
    insert into public.technical_report_items (org_id, report_id, unit_id, position, description, result, note)
    select i.org_id, new_id, new_unit, i.position, i.description, i.result, i.note
    from public.technical_report_items i where i.unit_id = unit_row.id;
    insert into public.technical_report_photos (org_id, report_id, unit_id, position, caption, storage_path, content_type, bytes)
    select p.org_id, new_id, new_unit, p.position, p.caption, p.storage_path, p.content_type, p.bytes
    from public.technical_report_photos p where p.unit_id = unit_row.id;
  end loop;
  return new_id;
end $$;
revoke execute on function public.create_report_version(uuid, text) from public, anon;
grant execute on function public.create_report_version(uuid, text) to authenticated;
