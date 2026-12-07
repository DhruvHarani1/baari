-- Starter data also stocks the pharmacy: each starter medicine without any batch gets an opening batch,
-- so a new hospital can demo dispensing straight away.

alter function public.load_hospital_starter(uuid) rename to load_hospital_starter_base;
alter function public.load_hospital_starter_base(uuid) set schema private;
revoke execute on function private.load_hospital_starter_base(uuid) from public, anon, authenticated;

create function public.load_hospital_starter(p_clinic uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := private.clinic_org(p_clinic);
  result jsonb;
  m record;
  b public.stock_batches;
begin
  result := private.load_hospital_starter_base(p_clinic); -- checks the 'setup' permission
  for m in select * from medicines md
           where md.organization_id = v_org and md.mrp_paise is not null
             and not exists (select 1 from stock_batches sb where sb.medicine_id = md.id) loop
    insert into stock_batches (organization_id, medicine_id, batch_no, expiry_date, quantity, mrp_paise,
                               supplier, received_by)
    values (v_org, m.id, 'OPENING', (current_date + interval '18 months')::date, 100, m.mrp_paise,
            'Opening stock', auth.uid())
    returning * into b;
    insert into stock_movements (organization_id, medicine_id, batch_id, type, quantity, note, created_by)
    values (v_org, m.id, b.id, 'receive', 100, 'Opening stock', auth.uid());
  end loop;
  return result || jsonb_build_object(
    'stock_batches', (select count(*) from stock_batches where organization_id = v_org));
end;
$$;

revoke execute on function public.load_hospital_starter(uuid) from public, anon;
grant execute on function public.load_hospital_starter(uuid) to authenticated;
