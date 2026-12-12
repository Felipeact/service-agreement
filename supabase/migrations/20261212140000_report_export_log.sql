-- Technical reports, slice 7: the audit trail records an export. The events table accepts no direct write from a member, so a
-- function that checks the same access as everything else writes the row. Only a report that was sent can be exported.
create function public.log_report_export(p_report uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  r public.technical_reports;
begin
  select * into r from public.technical_reports where id = p_report;
  if not found or not (select private.report_access(r.org_id, r.author_id)) then
    raise exception 'report not found' using errcode = 'P0002';
  end if;
  if r.status = 'draft' then
    raise exception 'a draft is not exported' using errcode = '55000', hint = 'still_draft';
  end if;
  insert into public.technical_report_events (org_id, report_id, kind) values (r.org_id, r.id, 'exported');
end $$;
revoke execute on function public.log_report_export(uuid) from public, anon;
grant execute on function public.log_report_export(uuid) to authenticated;
