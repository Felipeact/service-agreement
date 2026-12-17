-- Field Reports: archive a finished report (SP-19, Felipe's choice of 2026-12-17: "delete drafts, archive the rest").
--
-- A draft is deleted for real through the existing `technical_reports_delete` policy and guard, so it needs nothing here.
-- A finished report stays locked and is never deleted: archiving only hides it from the main list. The archive is a separate table,
-- so the locked report row, its guard trigger and its audit trail are not touched.
--
-- Who may archive or restore: the same rule as reading the report (`private.report_access`): owners and admins any report in their
-- company, a technician only their own. Only a report that is no longer a draft can be archived.
--
-- Reversible by hand: drop table public.technical_report_archives. No existing row is changed.

create table public.technical_report_archives (
  report_id uuid primary key,
  org_id uuid not null references public.orgs (id) on delete cascade,
  archived_by uuid not null default auth.uid(),
  archived_at timestamptz not null default now(),
  foreign key (report_id, org_id) references public.technical_reports (id, org_id) on delete cascade
);

-- The list reads every archived id of the caller's company at once.
create index technical_report_archives_org_idx on public.technical_report_archives (org_id);

alter table public.technical_report_archives enable row level security;

create policy technical_report_archives_select on public.technical_report_archives for select to authenticated
  using (exists (
    select 1 from public.technical_reports r
    where r.id = technical_report_archives.report_id and r.org_id = technical_report_archives.org_id
      and (select private.report_access(r.org_id, r.author_id))
  ));

create policy technical_report_archives_insert on public.technical_report_archives for insert to authenticated
  with check (
    archived_by = (select auth.uid())
    and exists (
      select 1 from public.technical_reports r
      where r.id = technical_report_archives.report_id and r.org_id = technical_report_archives.org_id
        and r.status <> 'draft'
        and (select private.report_access(r.org_id, r.author_id))
    )
  );

create policy technical_report_archives_delete on public.technical_report_archives for delete to authenticated
  using (exists (
    select 1 from public.technical_reports r
    where r.id = technical_report_archives.report_id and r.org_id = technical_report_archives.org_id
      and (select private.report_access(r.org_id, r.author_id))
  ));

-- No update: an archive is added or removed, never changed.
revoke all on public.technical_report_archives from anon;
grant select, insert, delete on public.technical_report_archives to authenticated;
