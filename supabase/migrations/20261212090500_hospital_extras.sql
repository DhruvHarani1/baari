-- Hospital edition, part 6: one consultation with everything needed to show and print it,
-- and a starter set of services, wards, lab tests and medicines for new hospitals.

create function public.get_encounter(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  e public.encounters;
begin
  select * into e from encounters where id = p_id;
  if not found or not private.can(e.organization_id, 'clinical.read') then
    perform private.fail('not_allowed');
  end if;
  return private.encounter_json(e) || jsonb_build_object(
    'patient', (select private.patient_json(p) from patients p where p.id = e.patient_id),
    'clinic', (select jsonb_build_object('name', c.name, 'address_line', c.address_line, 'city', c.city,
                                         'phone', c.phone) from clinics c where c.id = e.clinic_id),
    'doctor', (select jsonb_build_object('display_name', d.display_name, 'qualification', d.qualification,
                                         'speciality', d.speciality, 'registration_number', d.registration_number,
                                         'registration_council', d.registration_council)
               from doctors d where d.id = e.doctor_id),
    'can_write', private.can(e.organization_id, 'clinical.write'),
    'lab_orders', coalesce((
      select jsonb_agg(jsonb_build_object('id', o.id, 'order_no', o.order_no, 'status', o.status,
                                          'tests', (select jsonb_agg(i.name) from lab_order_items i
                                                    where i.order_id = o.id)) order by o.ordered_at)
      from lab_orders o where o.encounter_id = e.id), '[]'::jsonb),
    'previous', coalesce((
      select jsonb_agg(jsonb_build_object('id', x.id, 'started_at', x.started_at, 'diagnosis', x.diagnosis,
                                          'doctor_name', d.display_name,
                                          'prescription', (select jsonb_agg(i.name order by i.sort)
                                                           from prescription_items i where i.encounter_id = x.id))
                       order by x.started_at desc)
      from (select * from encounters where patient_id = e.patient_id and id <> e.id and status = 'completed'
            order by started_at desc limit 5) x
      left join doctors d on d.id = x.doctor_id), '[]'::jsonb));
end;
$$;

-- Starter data for a new hospital (owners/admins). Skips anything that already exists.
create function public.load_hospital_starter(p_clinic uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := private.clinic_org(p_clinic);
  w uuid;
begin
  if v_org is null or not private.can(v_org, 'setup') then
    perform private.fail('not_allowed');
  end if;

  insert into services (organization_id, name, category, price_paise, tax_rate) values
    (v_org, 'OPD consultation', 'consultation', 50000, 0),
    (v_org, 'Follow-up consultation', 'consultation', 30000, 0),
    (v_org, 'Emergency consultation', 'consultation', 100000, 0),
    (v_org, 'Specialist consultation', 'consultation', 80000, 0),
    (v_org, 'Dressing (small)', 'procedure', 20000, 0),
    (v_org, 'Dressing (large)', 'procedure', 40000, 0),
    (v_org, 'Injection charge', 'procedure', 5000, 0),
    (v_org, 'IV cannulation', 'procedure', 15000, 0),
    (v_org, 'Nebulisation', 'procedure', 15000, 0),
    (v_org, 'ECG', 'procedure', 30000, 0),
    (v_org, 'Suturing (minor)', 'procedure', 50000, 0),
    (v_org, 'Plaster / POP', 'procedure', 120000, 0),
    (v_org, 'Nursing charge (per day)', 'nursing', 30000, 0),
    (v_org, 'Doctor visit (in-patient)', 'consultation', 40000, 0),
    (v_org, 'Oxygen (per hour)', 'nursing', 10000, 0),
    (v_org, 'Ambulance (within city)', 'other', 80000, 0),
    (v_org, 'Medical certificate', 'other', 20000, 0)
  on conflict do nothing;

  insert into lab_tests (organization_id, name, code, sample_type, price_paise, turnaround_hours, parameters) values
    (v_org, 'Complete blood count (CBC)', 'CBC', 'Blood (EDTA)', 30000, 4, '[
      {"name": "Haemoglobin", "unit": "g/dL", "low": 12, "high": 17},
      {"name": "Total WBC count", "unit": "/cumm", "low": 4000, "high": 11000},
      {"name": "Neutrophils", "unit": "%", "low": 40, "high": 75},
      {"name": "Lymphocytes", "unit": "%", "low": 20, "high": 45},
      {"name": "Platelet count", "unit": "lakh/cumm", "low": 1.5, "high": 4.5},
      {"name": "RBC count", "unit": "million/cumm", "low": 4.0, "high": 5.9}]'),
    (v_org, 'Blood sugar (fasting)', 'FBS', 'Blood (fluoride)', 6000, 2,
      '[{"name": "Glucose (fasting)", "unit": "mg/dL", "low": 70, "high": 100}]'),
    (v_org, 'Blood sugar (random)', 'RBS', 'Blood (fluoride)', 6000, 1,
      '[{"name": "Glucose (random)", "unit": "mg/dL", "low": 70, "high": 140}]'),
    (v_org, 'HbA1c', 'HBA1C', 'Blood (EDTA)', 45000, 24,
      '[{"name": "HbA1c", "unit": "%", "low": 4, "high": 5.6}]'),
    (v_org, 'Lipid profile', 'LIPID', 'Blood (serum)', 50000, 24, '[
      {"name": "Total cholesterol", "unit": "mg/dL", "high": 200},
      {"name": "Triglycerides", "unit": "mg/dL", "high": 150},
      {"name": "HDL cholesterol", "unit": "mg/dL", "low": 40},
      {"name": "LDL cholesterol", "unit": "mg/dL", "high": 100}]'),
    (v_org, 'Liver function test (LFT)', 'LFT', 'Blood (serum)', 60000, 24, '[
      {"name": "Bilirubin (total)", "unit": "mg/dL", "low": 0.2, "high": 1.2},
      {"name": "SGOT (AST)", "unit": "U/L", "high": 40},
      {"name": "SGPT (ALT)", "unit": "U/L", "high": 41},
      {"name": "Alkaline phosphatase", "unit": "U/L", "low": 40, "high": 129}]'),
    (v_org, 'Kidney function test (KFT)', 'KFT', 'Blood (serum)', 60000, 24, '[
      {"name": "Urea", "unit": "mg/dL", "low": 15, "high": 45},
      {"name": "Creatinine", "unit": "mg/dL", "low": 0.6, "high": 1.3},
      {"name": "Uric acid", "unit": "mg/dL", "low": 3.5, "high": 7.2}]'),
    (v_org, 'Thyroid profile (T3, T4, TSH)', 'TFT', 'Blood (serum)', 55000, 24, '[
      {"name": "T3", "unit": "ng/dL", "low": 80, "high": 200},
      {"name": "T4", "unit": "µg/dL", "low": 5.1, "high": 14.1},
      {"name": "TSH", "unit": "µIU/mL", "low": 0.27, "high": 4.2}]'),
    (v_org, 'Urine routine', 'URINE', 'Urine', 15000, 2, '[
      {"name": "Colour", "ref_text": "Pale yellow"},
      {"name": "Protein", "ref_text": "Nil"},
      {"name": "Sugar", "ref_text": "Nil"},
      {"name": "Pus cells", "unit": "/hpf", "low": 0, "high": 5}]'),
    (v_org, 'Malaria antigen', 'MP', 'Blood', 25000, 2, '[{"name": "Malaria antigen", "ref_text": "Negative"}]'),
    (v_org, 'Dengue NS1', 'NS1', 'Blood (serum)', 60000, 4, '[{"name": "NS1 antigen", "ref_text": "Negative"}]'),
    (v_org, 'Widal test', 'WIDAL', 'Blood (serum)', 20000, 4, '[
      {"name": "S. Typhi O", "ref_text": "< 1:80"}, {"name": "S. Typhi H", "ref_text": "< 1:160"}]')
  on conflict do nothing;

  insert into medicines (organization_id, name, generic_name, form, strength, tax_rate, mrp_paise, reorder_level) values
    (v_org, 'Paracetamol', 'Paracetamol', 'tablet', '650 mg', 12, 200, 100),
    (v_org, 'Amoxicillin', 'Amoxicillin', 'capsule', '500 mg', 12, 900, 50),
    (v_org, 'Azithromycin', 'Azithromycin', 'tablet', '500 mg', 12, 2400, 30),
    (v_org, 'Pantoprazole', 'Pantoprazole', 'tablet', '40 mg', 12, 600, 50),
    (v_org, 'Cetirizine', 'Cetirizine', 'tablet', '10 mg', 12, 200, 50),
    (v_org, 'Metformin', 'Metformin', 'tablet', '500 mg', 12, 300, 100),
    (v_org, 'Amlodipine', 'Amlodipine', 'tablet', '5 mg', 12, 300, 60),
    (v_org, 'ORS', 'Oral rehydration salts', 'powder', '21 g', 12, 2200, 30),
    (v_org, 'Ondansetron', 'Ondansetron', 'tablet', '4 mg', 12, 600, 30),
    (v_org, 'Cough syrup', 'Dextromethorphan', 'syrup', '100 ml', 12, 11000, 10)
  on conflict do nothing;

  if not exists (select 1 from wards where clinic_id = p_clinic) then
    insert into wards (organization_id, clinic_id, name, type, floor, daily_rate_paise)
    values (v_org, p_clinic, 'General ward', 'general', 'Ground', 100000) returning id into w;
    insert into beds (organization_id, ward_id, label) select v_org, w, 'G' || n from generate_series(1, 8) n;
    insert into wards (organization_id, clinic_id, name, type, floor, daily_rate_paise)
    values (v_org, p_clinic, 'Private rooms', 'private', 'First', 300000) returning id into w;
    insert into beds (organization_id, ward_id, label) select v_org, w, 'P' || n from generate_series(1, 4) n;
    insert into wards (organization_id, clinic_id, name, type, floor, daily_rate_paise)
    values (v_org, p_clinic, 'ICU', 'icu', 'First', 600000) returning id into w;
    insert into beds (organization_id, ward_id, label) select v_org, w, 'ICU' || n from generate_series(1, 3) n;
  end if;

  perform private.audit(v_org, 'hospital.starter', 'clinics', p_clinic);
  return jsonb_build_object(
    'services', (select count(*) from services where organization_id = v_org),
    'lab_tests', (select count(*) from lab_tests where organization_id = v_org),
    'medicines', (select count(*) from medicines where organization_id = v_org),
    'beds', (select count(*) from beds b join wards wd on wd.id = b.ward_id where wd.clinic_id = p_clinic));
end;
$$;

revoke execute on function public.get_encounter(uuid), public.load_hospital_starter(uuid) from public, anon;
grant execute on function public.get_encounter(uuid), public.load_hospital_starter(uuid) to authenticated;
