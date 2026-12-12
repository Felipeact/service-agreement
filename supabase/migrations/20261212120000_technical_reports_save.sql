-- Technical reports, slice 5 (.specs/features/technical-reports/plan.md): save a draft in one transaction.
--
-- The phone saves the whole report (client, description, units, checklist) at once. Doing that as several calls could leave a half
-- saved report, so one function writes it all. It creates the report when p_report is null (the caller becomes the author), else
-- updates the caller's draft. Units that carry an id are updated, units missing from the payload are removed, new units are
-- inserted; checklist items are replaced. Photos (slice 4) hang from the unit id, which is why units are updated, not recreated.
-- NOT APPLIED until the owner applies it. Reversible: drop the function.
create function public.save_technical_report(p_report uuid, p_payload jsonb)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_org uuid;
  v_report uuid := p_report;
  r public.technical_reports;
  u jsonb;
  i jsonb;
  v_unit uuid;
  v_pos integer := 0;
  v_ipos integer;
  v_keep uuid[] := '{}';
begin
  if jsonb_typeof(p_payload) is distinct from 'object' then
    raise exception 'payload must be an object' using errcode = '22023', hint = 'bad_payload';
  end if;

  if v_report is null then
    v_org := private.report_builder();
    insert into public.technical_reports (org_id, kind, work_date, client_name, site_address, client_email, summary, description,
                                          recommended_work, author_name, customer_id, site_id, agreement_id)
    values (v_org, p_payload ->> 'kind', (p_payload ->> 'workDate')::date, p_payload ->> 'clientName', nullif(p_payload ->> 'siteAddress', ''),
            nullif(p_payload ->> 'clientEmail', ''), coalesce(p_payload ->> 'summary', ''), coalesce(p_payload ->> 'description', ''),
            coalesce(array(select jsonb_array_elements_text(p_payload -> 'recommendedWork')), '{}'), p_payload ->> 'authorName',
            nullif(p_payload ->> 'customerId', '')::uuid, nullif(p_payload ->> 'siteId', '')::uuid, nullif(p_payload ->> 'agreementId', '')::uuid)
    returning id into v_report;
  else
    select * into r from public.technical_reports where id = v_report for update;
    if not found or not (select private.report_access(r.org_id, r.author_id)) then
      raise exception 'report not found' using errcode = 'P0002';
    end if;
    if r.status <> 'draft' then
      raise exception 'a sent report cannot be edited; create a new version' using errcode = '55000', hint = 'report_locked';
    end if;
    v_org := r.org_id;
    update public.technical_reports
    set kind = p_payload ->> 'kind', work_date = (p_payload ->> 'workDate')::date, client_name = p_payload ->> 'clientName',
        site_address = nullif(p_payload ->> 'siteAddress', ''), client_email = nullif(p_payload ->> 'clientEmail', ''),
        summary = coalesce(p_payload ->> 'summary', ''), description = coalesce(p_payload ->> 'description', ''),
        recommended_work = coalesce(array(select jsonb_array_elements_text(p_payload -> 'recommendedWork')), '{}'),
        customer_id = nullif(p_payload ->> 'customerId', '')::uuid, site_id = nullif(p_payload ->> 'siteId', '')::uuid,
        agreement_id = nullif(p_payload ->> 'agreementId', '')::uuid
    where id = v_report;
  end if;

  -- Units: keep, update or insert in payload order; remove the rest. Existing positions move out of the way first, because
  -- (report_id, position) is unique and not deferrable.
  update public.technical_report_units set position = position + 1000000 where report_id = v_report;
  for u in select * from jsonb_array_elements(coalesce(p_payload -> 'units', '[]'::jsonb)) loop
    v_unit := nullif(u ->> 'id', '')::uuid;
    if v_unit is not null and exists (select 1 from public.technical_report_units x where x.id = v_unit and x.report_id = v_report) then
      update public.technical_report_units
      set position = v_pos, tag = nullif(u ->> 'tag', ''), type = u ->> 'type', model = nullif(u ->> 'model', ''),
          serial = nullif(u ->> 'serial', ''), asset_id = nullif(u ->> 'assetId', '')::uuid
      where id = v_unit;
    else
      insert into public.technical_report_units (org_id, report_id, position, tag, type, model, serial, asset_id)
      values (v_org, v_report, v_pos, nullif(u ->> 'tag', ''), u ->> 'type', nullif(u ->> 'model', ''), nullif(u ->> 'serial', ''),
              nullif(u ->> 'assetId', '')::uuid)
      returning id into v_unit;
    end if;
    v_keep := v_keep || v_unit;
    delete from public.technical_report_items where unit_id = v_unit;
    v_ipos := 0;
    for i in select * from jsonb_array_elements(coalesce(u -> 'items', '[]'::jsonb)) loop
      insert into public.technical_report_items (org_id, report_id, unit_id, position, description, result, note)
      values (v_org, v_report, v_unit, v_ipos, i ->> 'description', nullif(i ->> 'result', ''), nullif(i ->> 'note', ''));
      v_ipos := v_ipos + 1;
    end loop;
    v_pos := v_pos + 1;
  end loop;
  delete from public.technical_report_units where report_id = v_report and id <> all (v_keep);
  return v_report;
end $$;
revoke execute on function public.save_technical_report(uuid, jsonb) from public, anon;
grant execute on function public.save_technical_report(uuid, jsonb) to authenticated;
