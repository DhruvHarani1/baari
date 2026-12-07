-- Hospital analytics for owners, admins and accountants: footfall, admissions, occupancy, length of stay,
-- doctor workload, revenue by category, lab volume. Diagnoses (counts only, no patients) for clinical roles
-- and owners/admins.

create function public.get_hospital_analytics(p_clinic uuid, p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := private.clinic_org(p_clinic);
  tz text := coalesce((select timezone from clinics where id = p_clinic), 'Asia/Kolkata');
  t0 timestamptz;
  t1 timestamptz;
  days int;
  bed_count int;
  bed_hours numeric;
begin
  if v_org is null or not (private.can(v_org, 'reports') or private.can(v_org, 'setup')) then
    perform private.fail('not_allowed');
  end if;
  if p_to < p_from or p_to - p_from > 366 then
    perform private.fail('invalid_input');
  end if;
  t0 := (p_from::timestamp at time zone tz);
  t1 := ((p_to + 1)::timestamp at time zone tz);
  days := p_to - p_from + 1;
  select count(*) into bed_count from beds b join wards w on w.id = b.ward_id
  where w.clinic_id = p_clinic and b.is_active and w.is_active;
  select coalesce(sum(extract(epoch from (least(coalesce(s.to_at, now()), t1) - greatest(s.from_at, t0))) / 3600), 0)
  into bed_hours
  from bed_stays s join admissions a on a.id = s.admission_id
  where a.clinic_id = p_clinic and s.from_at < t1 and coalesce(s.to_at, now()) > t0;

  return jsonb_build_object(
    'from', p_from, 'to', p_to,
    'daily', (select coalesce(jsonb_agg(jsonb_build_object(
                'date', d::date,
                'consultations', (select count(*) from encounters e where e.clinic_id = p_clinic
                                  and (e.started_at at time zone tz)::date = d::date and e.status <> 'cancelled'),
                'new_patients', (select count(*) from patients p where p.organization_id = v_org
                                 and (p.created_at at time zone tz)::date = d::date),
                'admissions', (select count(*) from admissions a where a.clinic_id = p_clinic
                               and a.status <> 'cancelled' and (a.admitted_at at time zone tz)::date = d::date),
                'revenue_paise', (select coalesce(sum(bp.amount_paise), 0) from bill_payments bp
                                  where bp.clinic_id = p_clinic
                                    and (bp.received_at at time zone tz)::date = d::date))
                order by d), '[]'::jsonb)
              from generate_series(p_from, p_to, interval '1 day') d),
    'totals', jsonb_build_object(
      'consultations', (select count(*) from encounters e where e.clinic_id = p_clinic and e.status <> 'cancelled'
                        and e.started_at >= t0 and e.started_at < t1),
      'new_patients', (select count(*) from patients p where p.organization_id = v_org
                       and p.created_at >= t0 and p.created_at < t1),
      'appointments', (select count(*) from appointments ap where ap.clinic_id = p_clinic
                       and ap.starts_at >= t0 and ap.starts_at < t1 and ap.status <> 'cancelled'),
      'no_shows', (select count(*) from appointments ap where ap.clinic_id = p_clinic
                   and ap.starts_at >= t0 and ap.starts_at < t1 and ap.status = 'no_show'),
      'admissions', (select count(*) from admissions a where a.clinic_id = p_clinic and a.status <> 'cancelled'
                     and a.admitted_at >= t0 and a.admitted_at < t1),
      'discharges', (select count(*) from admissions a where a.clinic_id = p_clinic and a.status = 'discharged'
                     and a.discharged_at >= t0 and a.discharged_at < t1),
      'avg_stay_days', (select round(avg(extract(epoch from (a.discharged_at - a.admitted_at)) / 86400)::numeric, 1)
                        from admissions a where a.clinic_id = p_clinic and a.status = 'discharged'
                          and a.discharged_at >= t0 and a.discharged_at < t1),
      'surgeries', (select count(*) from surgeries s where s.clinic_id = p_clinic and s.status = 'completed'
                    and s.scheduled_at >= t0 and s.scheduled_at < t1),
      'lab_tests', (select count(*) from lab_order_items i join lab_orders o on o.id = i.order_id
                    where o.clinic_id = p_clinic and o.status <> 'cancelled'
                      and o.ordered_at >= t0 and o.ordered_at < t1),
      'beds', bed_count,
      'occupancy_pct', case when bed_count > 0
                            then round(100 * bed_hours / (bed_count * 24 * days), 1) else null end,
      'revenue_paise', (select coalesce(sum(bp.amount_paise), 0) from bill_payments bp
                        where bp.clinic_id = p_clinic and bp.received_at >= t0 and bp.received_at < t1)),
    'by_doctor', (select coalesce(jsonb_agg(x order by x.consultations desc), '[]'::jsonb) from (
                    select d.display_name as name, count(*) as consultations
                    from encounters e join doctors d on d.id = e.doctor_id
                    where e.clinic_id = p_clinic and e.status <> 'cancelled'
                      and e.started_at >= t0 and e.started_at < t1
                    group by d.display_name limit 20) x),
    'revenue_by_category', (select coalesce(jsonb_object_agg(category, amount), '{}'::jsonb) from (
                              select i.category, sum(i.amount_paise + i.tax_paise) as amount
                              from bill_items i join bills b on b.id = i.bill_id
                              where b.clinic_id = p_clinic and b.status = 'final'
                                and b.created_at >= t0 and b.created_at < t1
                              group by i.category) x),
    'top_tests', (select coalesce(jsonb_agg(x order by x.count desc), '[]'::jsonb) from (
                    select i.name, count(*) as count
                    from lab_order_items i join lab_orders o on o.id = i.order_id
                    where o.clinic_id = p_clinic and o.status <> 'cancelled'
                      and o.ordered_at >= t0 and o.ordered_at < t1
                    group by i.name order by count(*) desc limit 10) x),
    'top_diagnoses', case when private.can(v_org, 'clinical.read') or private.can(v_org, 'setup') then
                     (select coalesce(jsonb_agg(x order by x.count desc), '[]'::jsonb) from (
                        select initcap(lower(btrim(e.diagnosis))) as name, count(*) as count
                        from encounters e
                        where e.clinic_id = p_clinic and nullif(btrim(e.diagnosis), '') is not null
                          and e.started_at >= t0 and e.started_at < t1
                        group by 1 order by count(*) desc limit 10) x)
                     else null end
  );
end;
$$;

revoke execute on function public.get_hospital_analytics(uuid, date, date) from public, anon;
grant execute on function public.get_hospital_analytics(uuid, date, date) to authenticated;
