-- Hospital edition, part 5: in-patients (wards, beds, admissions, transfers, nursing notes,
-- discharge with room charges) and the hospital dashboard.

create type public.ward_type as enum (
  'general', 'semi_private', 'private', 'icu', 'nicu', 'emergency', 'maternity', 'pediatric', 'other');
create type public.bed_status as enum ('available', 'occupied', 'cleaning', 'maintenance', 'reserved');
create type public.admission_status as enum ('admitted', 'discharged', 'cancelled');
create type public.discharge_type as enum ('recovered', 'lama', 'referred', 'death', 'absconded', 'other');
create type public.nursing_note_kind as enum ('note', 'round', 'medication', 'procedure', 'handover');

create table public.wards (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  clinic_id uuid not null references public.clinics (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  type public.ward_type not null default 'general',
  floor text check (char_length(floor) <= 20),
  daily_rate_paise int not null default 0 check (daily_rate_paise between 0 and 100000000),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index wards_name_unique on public.wards (clinic_id, lower(name));

create table public.beds (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  ward_id uuid not null references public.wards (id) on delete cascade,
  label text not null check (char_length(btrim(label)) between 1 and 20),
  status public.bed_status not null default 'available',
  daily_rate_paise int check (daily_rate_paise between 0 and 100000000),
  current_admission_id uuid,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index beds_label_unique on public.beds (ward_id, lower(label));

create table public.admissions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  clinic_id uuid not null references public.clinics (id) on delete cascade,
  patient_id uuid not null references public.patients (id) on delete cascade,
  doctor_id uuid references public.doctors (id) on delete set null,
  bed_id uuid references public.beds (id) on delete set null,
  bill_id uuid references public.bills (id) on delete set null,
  admission_no text not null,
  status public.admission_status not null default 'admitted',
  admitted_at timestamptz not null default now(),
  reason text check (char_length(reason) <= 500),
  provisional_diagnosis text check (char_length(provisional_diagnosis) <= 500),
  attendant_name text check (char_length(attendant_name) <= 100),
  attendant_phone text check (attendant_phone ~ '^\+[1-9][0-9]{7,14}$'),
  final_diagnosis text check (char_length(final_diagnosis) <= 1000),
  discharge_type public.discharge_type,
  -- {course, treatment, condition, advice, follow_up_date, medications}
  discharge_summary jsonb check (discharge_summary is null or jsonb_typeof(discharge_summary) = 'object'),
  discharged_at timestamptz,
  discharged_by uuid references public.profiles (id) on delete set null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, admission_no)
);
create index admissions_clinic_idx on public.admissions (clinic_id, status, admitted_at desc);
create index admissions_patient_idx on public.admissions (patient_id, admitted_at desc);
create unique index admissions_one_active on public.admissions (patient_id) where status = 'admitted';

alter table public.beds add constraint beds_current_admission_fk
  foreign key (current_admission_id) references public.admissions (id) on delete set null;
alter table public.bills add constraint bills_admission_fk
  foreign key (admission_id) references public.admissions (id) on delete set null;

-- Which bed, from when to when, at what rate (room charges are worked out from this).
create table public.bed_stays (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  admission_id uuid not null references public.admissions (id) on delete cascade,
  bed_id uuid not null references public.beds (id) on delete cascade,
  daily_rate_paise int not null,
  from_at timestamptz not null default now(),
  to_at timestamptz
);
create index bed_stays_admission_idx on public.bed_stays (admission_id, from_at);

create table public.nursing_notes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  admission_id uuid not null references public.admissions (id) on delete cascade,
  kind public.nursing_note_kind not null default 'note',
  note text not null check (char_length(btrim(note)) between 1 and 2000),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index nursing_notes_admission_idx on public.nursing_notes (admission_id, created_at desc);

alter table public.vitals add column admission_id uuid references public.admissions (id) on delete set null;

------------------------------------------------------------------------------------------------
-- Setup: wards and beds
------------------------------------------------------------------------------------------------
create function public.save_ward(p_clinic uuid, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := private.clinic_org(p_clinic);
  v_id uuid := nullif(p_data ->> 'id', '')::uuid;
  row public.wards;
begin
  if v_org is null or not private.can(v_org, 'setup') then
    perform private.fail('not_allowed');
  end if;
  if v_id is null then
    insert into wards (organization_id, clinic_id, name, type, floor, daily_rate_paise)
    values (v_org, p_clinic, private.clean_text(p_data ->> 'name', 60),
            coalesce(nullif(p_data ->> 'type', ''), 'general')::public.ward_type,
            private.clean_text(p_data ->> 'floor', 20), coalesce(nullif(p_data ->> 'daily_rate_paise', '')::int, 0))
    returning * into row;
  else
    update wards set name = private.clean_text(p_data ->> 'name', 60),
      type = coalesce(nullif(p_data ->> 'type', ''), 'general')::public.ward_type,
      floor = private.clean_text(p_data ->> 'floor', 20),
      daily_rate_paise = coalesce(nullif(p_data ->> 'daily_rate_paise', '')::int, 0),
      is_active = coalesce((p_data ->> 'is_active')::boolean, true), updated_at = now()
    where id = v_id and clinic_id = p_clinic returning * into row;
    if not found then
      perform private.fail('not_found');
    end if;
  end if;
  -- Optional: add beds "1".."n" (or with a prefix) in one go.
  if nullif(p_data ->> 'add_beds', '')::int > 0 then
    if (p_data ->> 'add_beds')::int > 100 then
      perform private.fail('invalid_input');
    end if;
    insert into beds (organization_id, ward_id, label)
    select v_org, row.id, coalesce(private.clean_text(p_data ->> 'bed_prefix', 10), '') || n
    from generate_series(
      (select count(*) from beds where ward_id = row.id) + 1,
      (select count(*) from beds where ward_id = row.id) + (p_data ->> 'add_beds')::int) n
    on conflict do nothing;
  end if;
  return to_jsonb(row);
exception
  when unique_violation then
    perform private.fail('duplicate_name');
  when invalid_text_representation or check_violation or not_null_violation
       or numeric_value_out_of_range then
    perform private.fail('invalid_input');
end;
$$;

create function public.save_bed(p_ward uuid, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  w public.wards;
  v_id uuid := nullif(p_data ->> 'id', '')::uuid;
  row public.beds;
begin
  select * into w from wards where id = p_ward;
  if not found or not private.can(w.organization_id, 'setup') then
    perform private.fail('not_allowed');
  end if;
  if v_id is null then
    insert into beds (organization_id, ward_id, label, daily_rate_paise)
    values (w.organization_id, p_ward, private.clean_text(p_data ->> 'label', 20),
            nullif(p_data ->> 'daily_rate_paise', '')::int)
    returning * into row;
  else
    update beds set label = private.clean_text(p_data ->> 'label', 20),
      daily_rate_paise = nullif(p_data ->> 'daily_rate_paise', '')::int,
      is_active = coalesce((p_data ->> 'is_active')::boolean, true), updated_at = now()
    where id = v_id and ward_id = p_ward returning * into row;
    if not found then
      perform private.fail('not_found');
    end if;
  end if;
  return to_jsonb(row);
exception
  when unique_violation then
    perform private.fail('duplicate_name');
  when invalid_text_representation or check_violation or not_null_violation
       or numeric_value_out_of_range then
    perform private.fail('invalid_input');
end;
$$;

-- Housekeeping: mark a free bed clean, under maintenance or reserved.
create function public.set_bed_status(p_bed uuid, p_status public.bed_status) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  row public.beds;
begin
  select * into row from beds where id = p_bed for update;
  if not found or not private.can(row.organization_id, 'ipd') then
    perform private.fail('not_allowed');
  end if;
  if row.status = 'occupied' or p_status = 'occupied' then
    perform private.fail('bed_occupied');
  end if;
  update beds set status = p_status, updated_at = now() where id = p_bed returning * into row;
  return to_jsonb(row);
end;
$$;

------------------------------------------------------------------------------------------------
-- Admissions
------------------------------------------------------------------------------------------------
create function private.take_bed(p_bed uuid, p_admission public.admissions) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  b public.beds;
  rate int;
begin
  select * into b from beds where id = p_bed for update;
  if not found or b.organization_id <> p_admission.organization_id or not b.is_active
     or (select clinic_id from wards where id = b.ward_id) <> p_admission.clinic_id then
    perform private.fail('not_found');
  end if;
  if b.status not in ('available', 'reserved') then
    perform private.fail('bed_occupied');
  end if;
  rate := coalesce(b.daily_rate_paise, (select daily_rate_paise from wards where id = b.ward_id), 0);
  update beds set status = 'occupied', current_admission_id = p_admission.id, updated_at = now() where id = p_bed;
  insert into bed_stays (organization_id, admission_id, bed_id, daily_rate_paise)
  values (p_admission.organization_id, p_admission.id, p_bed, rate);
  update admissions set bed_id = p_bed, updated_at = now() where id = p_admission.id;
end;
$$;

create function private.release_bed(p_admission uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update bed_stays set to_at = now() where admission_id = p_admission and to_at is null;
  update beds set status = 'cleaning', current_admission_id = null, updated_at = now()
  where current_admission_id = p_admission;
end;
$$;

-- Admit a patient to a bed. A draft bill is opened for the stay (advance payments go on it).
-- p_data: {doctor_id, reason, provisional_diagnosis, attendant_name, attendant_phone,
--          advance: {amount_paise, method, reference}}
create function public.admit_patient(p_clinic uuid, p_patient uuid, p_bed uuid, p_data jsonb default '{}')
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := private.clinic_org(p_clinic);
  adm public.admissions;
  bill public.bills;
begin
  if v_org is null or not private.can(v_org, 'ipd') then
    perform private.fail('not_allowed');
  end if;
  if not exists (select 1 from patients where id = p_patient and organization_id = v_org and deleted_at is null) then
    perform private.fail('not_found');
  end if;
  if exists (select 1 from admissions where patient_id = p_patient and status = 'admitted') then
    perform private.fail('already_admitted');
  end if;
  if nullif(p_data ->> 'doctor_id', '') is not null
     and private.doctor_clinic((p_data ->> 'doctor_id')::uuid) is distinct from p_clinic then
    perform private.fail('not_found');
  end if;
  insert into admissions (organization_id, clinic_id, patient_id, doctor_id, admission_no, reason,
                          provisional_diagnosis, attendant_name, attendant_phone, created_by)
  values (v_org, p_clinic, p_patient, nullif(p_data ->> 'doctor_id', '')::uuid,
          private.next_number(v_org, 'admission', 'IP'), private.clean_text(p_data ->> 'reason', 500),
          private.clean_text(p_data ->> 'provisional_diagnosis', 500),
          private.clean_text(p_data ->> 'attendant_name', 100),
          private.clean_text(p_data ->> 'attendant_phone', 16), auth.uid())
  returning * into adm;
  perform private.take_bed(p_bed, adm);
  bill := private.new_bill(p_clinic, p_patient, null, null, adm.id);
  update admissions set bill_id = bill.id where id = adm.id;
  if jsonb_typeof(p_data -> 'advance') = 'object' and (p_data -> 'advance' ->> 'amount_paise')::bigint > 0 then
    insert into bill_payments (organization_id, bill_id, clinic_id, amount_paise, method, reference, note, received_by)
    values (v_org, bill.id, p_clinic, (p_data -> 'advance' ->> 'amount_paise')::bigint,
            (p_data -> 'advance' ->> 'method')::public.payment_method,
            private.clean_text(p_data -> 'advance' ->> 'reference', 60), 'Advance', auth.uid());
    perform private.recalc_bill(bill.id);
  end if;
  perform private.audit(v_org, 'ipd.admit', 'admissions', adm.id);
  return public.get_admission(adm.id);
exception
  when invalid_text_representation or check_violation or not_null_violation
       or numeric_value_out_of_range then
    perform private.fail('invalid_input');
end;
$$;

create function public.transfer_bed(p_admission uuid, p_bed uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  adm public.admissions;
begin
  select * into adm from admissions where id = p_admission for update;
  if not found or not private.can(adm.organization_id, 'ipd') then
    perform private.fail('not_allowed');
  end if;
  if adm.status <> 'admitted' then
    perform private.fail('invalid_state');
  end if;
  if adm.bed_id = p_bed then
    return public.get_admission(p_admission);
  end if;
  perform private.release_bed(p_admission);
  perform private.take_bed(p_bed, adm);
  perform private.audit(adm.organization_id, 'ipd.transfer', 'admissions', adm.id,
                        jsonb_build_object('bed_id', p_bed));
  return public.get_admission(p_admission);
end;
$$;

create function public.add_nursing_note(p_admission uuid, p_note text,
                                        p_kind public.nursing_note_kind default 'note')
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  adm public.admissions;
  row public.nursing_notes;
begin
  select * into adm from admissions where id = p_admission;
  if not found or not private.can(adm.organization_id, 'vitals.write') then
    perform private.fail('not_allowed');
  end if;
  if private.clean_text(p_note, 2000) is null then
    perform private.fail('invalid_input');
  end if;
  insert into nursing_notes (organization_id, admission_id, kind, note, created_by)
  values (adm.organization_id, p_admission, p_kind, private.clean_text(p_note, 2000), auth.uid())
  returning * into row;
  return to_jsonb(row);
end;
$$;

create function public.record_admission_vitals(p_admission uuid, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  adm public.admissions;
  v jsonb;
begin
  select * into adm from admissions where id = p_admission;
  if not found then
    perform private.fail('not_allowed');
  end if;
  v := public.record_vitals(adm.patient_id, p_data);
  update vitals set admission_id = p_admission where id = (v ->> 'id')::uuid;
  return v || jsonb_build_object('admission_id', p_admission);
end;
$$;

-- Room charges per bed stay: started days (minimum one), at the stay's daily rate.
create function private.add_room_charges(p_admission uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  adm public.admissions;
  bill public.bills;
  s record;
begin
  select * into adm from admissions where id = p_admission;
  select * into bill from bills where id = adm.bill_id;
  delete from bill_items where bill_id = bill.id and source_type = 'room';
  for s in
    select st.*, w.name as ward_name, b.label as bed_label,
           greatest(1, ceil(extract(epoch from (coalesce(st.to_at, now()) - st.from_at)) / 86400.0))::int as days
    from bed_stays st join beds b on b.id = st.bed_id join wards w on w.id = b.ward_id
    where st.admission_id = p_admission order by st.from_at
  loop
    if s.daily_rate_paise > 0 then
      perform private.insert_bill_item(bill, jsonb_build_object(
        'category', 'room', 'quantity', s.days, 'unit_price_paise', s.daily_rate_paise,
        'description', 'Room: ' || s.ward_name || ' / bed ' || s.bed_label || ' (' || s.days || ' day'
                       || case when s.days > 1 then 's' else '' end || ')',
        'source_type', 'room', 'source_id', s.id));
    end if;
  end loop;
  perform private.recalc_bill(bill.id);
end;
$$;

-- Discharge: summary, final diagnosis, room charges added to the stay's bill (optionally
-- finalised), bed sent for cleaning.
-- p_data: {final_diagnosis, discharge_type, course, treatment, condition, advice, medications,
--          follow_up_date}
create function public.discharge_patient(p_admission uuid, p_data jsonb, p_finalize_bill boolean default true)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  adm public.admissions;
begin
  select * into adm from admissions where id = p_admission for update;
  if not found or not private.can(adm.organization_id, 'ipd') then
    perform private.fail('not_allowed');
  end if;
  if adm.status <> 'admitted' then
    perform private.fail('invalid_state');
  end if;
  perform private.release_bed(p_admission);
  update admissions set status = 'discharged', discharged_at = now(), discharged_by = auth.uid(),
    final_diagnosis = private.clean_text(p_data ->> 'final_diagnosis', 1000),
    discharge_type = coalesce(nullif(p_data ->> 'discharge_type', ''), 'recovered')::public.discharge_type,
    discharge_summary = jsonb_strip_nulls(jsonb_build_object(
      'course', private.clean_text(p_data ->> 'course', 4000),
      'treatment', private.clean_text(p_data ->> 'treatment', 4000),
      'condition', private.clean_text(p_data ->> 'condition', 1000),
      'advice', private.clean_text(p_data ->> 'advice', 2000),
      'medications', private.clean_text(p_data ->> 'medications', 2000),
      'follow_up_date', nullif(p_data ->> 'follow_up_date', ''))),
    updated_at = now()
  where id = p_admission;
  perform private.add_room_charges(p_admission);
  if p_finalize_bill and exists (select 1 from bill_items where bill_id = adm.bill_id) then
    update bills set status = 'final', finalized_at = now(), finalized_by = auth.uid()
    where id = adm.bill_id and status = 'draft';
  end if;
  perform private.audit(adm.organization_id, 'ipd.discharge', 'admissions', adm.id);
  return public.get_admission(p_admission);
exception
  when invalid_text_representation or check_violation then
    perform private.fail('invalid_input');
end;
$$;

-- Admitted by mistake: frees the bed; only before any charge or payment.
create function public.cancel_admission(p_admission uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  adm public.admissions;
begin
  select * into adm from admissions where id = p_admission for update;
  if not found or not private.can(adm.organization_id, 'setup') then
    perform private.fail('not_allowed');
  end if;
  if adm.status <> 'admitted' or exists (select 1 from bill_payments where bill_id = adm.bill_id) then
    perform private.fail('invalid_state');
  end if;
  perform private.release_bed(p_admission);
  update beds set status = 'available' where id = adm.bed_id and status = 'cleaning';
  update admissions set status = 'cancelled', updated_at = now() where id = p_admission;
  update bills set status = 'cancelled', cancelled_at = now(), cancel_reason = 'Admission cancelled'
  where id = adm.bill_id;
  perform private.audit(adm.organization_id, 'ipd.cancel', 'admissions', adm.id);
  return public.get_admission(p_admission);
end;
$$;

create function public.get_admission(p_admission uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  adm public.admissions;
  clinical boolean;
begin
  select * into adm from admissions where id = p_admission;
  if not found or not (private.can(adm.organization_id, 'ipd') or private.can(adm.organization_id, 'billing')) then
    perform private.fail('not_allowed');
  end if;
  clinical := private.can(adm.organization_id, 'clinical.read');
  return (to_jsonb(adm) - case when clinical then '' else 'discharge_summary' end) || jsonb_build_object(
    'patient', (select private.patient_json(p) from patients p where p.id = adm.patient_id),
    'clinic', (select jsonb_build_object('name', c.name, 'address_line', c.address_line, 'city', c.city,
                                         'phone', c.phone) from clinics c where c.id = adm.clinic_id),
    'doctor_name', (select display_name from doctors where id = adm.doctor_id),
    'bed', (select jsonb_build_object('id', b.id, 'label', b.label, 'ward', w.name, 'ward_type', w.type)
            from beds b join wards w on w.id = b.ward_id where b.id = adm.bed_id),
    'stays', coalesce((select jsonb_agg(jsonb_build_object('bed', b.label, 'ward', w.name, 'from_at', s.from_at,
                                                           'to_at', s.to_at, 'daily_rate_paise', s.daily_rate_paise)
                                        order by s.from_at)
                       from bed_stays s join beds b on b.id = s.bed_id join wards w on w.id = b.ward_id
                       where s.admission_id = adm.id), '[]'::jsonb),
    'notes', case when clinical then coalesce((
      select jsonb_agg(jsonb_build_object('id', n.id, 'kind', n.kind, 'note', n.note, 'created_at', n.created_at,
                                          'by', pr.full_name) order by n.created_at desc)
      from nursing_notes n left join profiles pr on pr.id = n.created_by where n.admission_id = adm.id), '[]'::jsonb)
      else '[]'::jsonb end,
    'vitals', case when clinical then coalesce((
      select jsonb_agg(to_jsonb(v) order by v.recorded_at desc)
      from (select * from vitals where admission_id = adm.id order by recorded_at desc limit 50) v), '[]'::jsonb)
      else '[]'::jsonb end,
    'bill', (select jsonb_build_object('id', b.id, 'bill_no', b.bill_no, 'status', b.status,
                                       'total_paise', b.total_paise, 'paid_paise', b.paid_paise)
             from bills b where b.id = adm.bill_id));
end;
$$;

create function public.list_admissions(p_clinic uuid, p_status public.admission_status default 'admitted')
returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := private.clinic_org(p_clinic);
begin
  if v_org is null or not (private.can(v_org, 'ipd') or private.can(v_org, 'billing')) then
    perform private.fail('not_allowed');
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', a.id, 'admission_no', a.admission_no, 'status', a.status, 'admitted_at', a.admitted_at,
      'discharged_at', a.discharged_at, 'reason', a.reason,
      'patient', jsonb_build_object('id', p.id, 'uhid', p.uhid, 'full_name', p.full_name, 'sex', p.sex,
                                    'age_years', extract(year from age(current_date, p.date_of_birth))::int),
      'doctor_name', d.display_name, 'bed', b.label, 'ward', w.name) order by a.admitted_at desc)
    from (select * from admissions where clinic_id = p_clinic and (p_status is null or status = p_status)
          order by admitted_at desc limit 300) a
    join patients p on p.id = a.patient_id
    left join doctors d on d.id = a.doctor_id
    left join beds b on b.id = a.bed_id
    left join wards w on w.id = b.ward_id
  ), '[]'::jsonb);
end;
$$;

-- Bed board: every ward with its beds and who is in them.
create function public.get_bed_board(p_clinic uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := private.clinic_org(p_clinic);
begin
  if v_org is null or not (private.can(v_org, 'ipd') or private.can(v_org, 'billing')) then
    perform private.fail('not_allowed');
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', w.id, 'name', w.name, 'type', w.type, 'floor', w.floor, 'daily_rate_paise', w.daily_rate_paise,
      'is_active', w.is_active,
      'beds', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', b.id, 'label', b.label, 'status', b.status, 'daily_rate_paise', b.daily_rate_paise,
          'is_active', b.is_active,
          'admission', (select jsonb_build_object('id', a.id, 'admission_no', a.admission_no,
                                                  'admitted_at', a.admitted_at, 'patient_name', p.full_name,
                                                  'uhid', p.uhid, 'sex', p.sex, 'doctor_name', d.display_name)
                        from admissions a join patients p on p.id = a.patient_id
                        left join doctors d on d.id = a.doctor_id
                        where a.id = b.current_admission_id))
          order by length(b.label), b.label)
        from beds b where b.ward_id = w.id), '[]'::jsonb))
      order by w.name)
    from wards w where w.clinic_id = p_clinic
  ), '[]'::jsonb);
end;
$$;

------------------------------------------------------------------------------------------------
-- Patient chart now also shows admissions, lab orders and bills.
------------------------------------------------------------------------------------------------
create or replace function public.get_patient_chart(p_patient uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  p public.patients;
  clinical boolean;
  billing boolean;
begin
  select * into p from patients where id = p_patient and deleted_at is null;
  if not found or not private.can(p.organization_id, 'patients.read') then
    perform private.fail('not_allowed');
  end if;
  clinical := private.can(p.organization_id, 'clinical.read');
  billing := private.can(p.organization_id, 'billing');
  return jsonb_build_object(
    'patient', private.patient_json(p),
    'clinical_access', clinical,
    'billing_access', billing,
    'encounters', case when clinical then coalesce((
      select jsonb_agg(private.encounter_json(e) order by e.started_at desc)
      from (select * from encounters where patient_id = p.id order by started_at desc limit 50) e
    ), '[]'::jsonb) else '[]'::jsonb end,
    'vitals', case when clinical then coalesce((
      select jsonb_agg(to_jsonb(v) order by v.recorded_at desc)
      from (select * from vitals where patient_id = p.id order by recorded_at desc limit 30) v
    ), '[]'::jsonb) else '[]'::jsonb end,
    'lab_orders', case when clinical or private.can(p.organization_id, 'lab') then coalesce((
      select jsonb_agg(jsonb_build_object('id', o.id, 'order_no', o.order_no, 'status', o.status,
                                          'ordered_at', o.ordered_at,
                                          'tests', (select jsonb_agg(i.name) from lab_order_items i where i.order_id = o.id))
                       order by o.ordered_at desc)
      from (select * from lab_orders where patient_id = p.id order by ordered_at desc limit 30) o
    ), '[]'::jsonb) else '[]'::jsonb end,
    'admissions', coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'admission_no', a.admission_no, 'status', a.status,
                                          'admitted_at', a.admitted_at, 'discharged_at', a.discharged_at,
                                          'final_diagnosis', case when clinical then a.final_diagnosis end)
                       order by a.admitted_at desc)
      from admissions a where a.patient_id = p.id
    ), '[]'::jsonb),
    'bills', case when billing then coalesce((
      select jsonb_agg(jsonb_build_object('id', b.id, 'bill_no', b.bill_no, 'status', b.status,
                                          'created_at', b.created_at, 'total_paise', b.total_paise,
                                          'paid_paise', b.paid_paise) order by b.created_at desc)
      from (select * from bills where patient_id = p.id order by created_at desc limit 50) b
    ), '[]'::jsonb) else '[]'::jsonb end);
end;
$$;

------------------------------------------------------------------------------------------------
-- Dashboard: today at a glance. Each figure only for roles allowed to see it.
------------------------------------------------------------------------------------------------
create function public.get_hospital_dashboard(p_clinic uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := private.clinic_org(p_clinic);
  tz text := coalesce((select timezone from clinics where id = p_clinic), 'Asia/Kolkata');
  today date := (now() at time zone tz)::date;
  r jsonb := jsonb_build_object('date', today);
begin
  if v_org is null or not private.is_org_member(v_org) then
    perform private.fail('not_allowed');
  end if;
  r := r || jsonb_build_object(
    'opd_tokens', (select count(*) from tokens t join queues q on q.id = t.queue_id
                   where q.clinic_id = p_clinic and q.date = today and t.status <> 'cancelled'),
    'opd_waiting', (select count(*) from tokens t join queues q on q.id = t.queue_id
                    where q.clinic_id = p_clinic and q.date = today and t.status in ('booked', 'arrived')),
    'beds_total', (select count(*) from beds b join wards w on w.id = b.ward_id
                   where w.clinic_id = p_clinic and b.is_active and w.is_active),
    'beds_occupied', (select count(*) from beds b join wards w on w.id = b.ward_id
                      where w.clinic_id = p_clinic and b.status = 'occupied'),
    'beds_cleaning', (select count(*) from beds b join wards w on w.id = b.ward_id
                      where w.clinic_id = p_clinic and b.status = 'cleaning'));
  if private.can(v_org, 'patients.read') then
    r := r || jsonb_build_object(
      'patients_total', (select count(*) from patients where organization_id = v_org and deleted_at is null),
      'patients_new_today', (select count(*) from patients where organization_id = v_org
                             and (created_at at time zone tz)::date = today));
  end if;
  if private.can(v_org, 'clinical.read') or private.can(v_org, 'ipd') then
    r := r || jsonb_build_object(
      'consultations_today', (select count(*) from encounters where clinic_id = p_clinic
                              and (started_at at time zone tz)::date = today and status <> 'cancelled'),
      'inpatients', (select count(*) from admissions where clinic_id = p_clinic and status = 'admitted'),
      'admissions_today', (select count(*) from admissions where clinic_id = p_clinic
                           and (admitted_at at time zone tz)::date = today and status <> 'cancelled'),
      'discharges_today', (select count(*) from admissions where clinic_id = p_clinic
                           and (discharged_at at time zone tz)::date = today));
  end if;
  if private.can(v_org, 'lab') or private.can(v_org, 'clinical.read') then
    r := r || jsonb_build_object(
      'lab_pending', (select count(*) from lab_orders where clinic_id = p_clinic and status in ('ordered', 'collected')),
      'lab_completed_today', (select count(*) from lab_orders where clinic_id = p_clinic
                              and (completed_at at time zone tz)::date = today));
  end if;
  if private.can(v_org, 'pharmacy') then
    r := r || jsonb_build_object(
      'low_stock', (select count(*) from medicines m where m.organization_id = v_org and m.is_active
                    and private.medicine_stock(m.id) <= m.reorder_level),
      'expiring_soon', (select count(*) from stock_batches where organization_id = v_org and quantity > 0
                        and expiry_date < current_date + 90));
  end if;
  if private.can(v_org, 'billing') or private.can(v_org, 'reports') then
    r := r || jsonb_build_object(
      'collected_today_paise', coalesce((select sum(amount_paise) from bill_payments where clinic_id = p_clinic
                                         and (received_at at time zone tz)::date = today), 0),
      'billed_today_paise', coalesce((select sum(total_paise) from bills where clinic_id = p_clinic
                                      and status = 'final' and (finalized_at at time zone tz)::date = today), 0),
      'outstanding_paise', coalesce((select sum(total_paise - paid_paise) from bills
                                     where clinic_id = p_clinic and status = 'final'), 0),
      'revenue_7d', coalesce((
        select jsonb_agg(jsonb_build_object('date', d::date, 'amount_paise', coalesce(s.total, 0)) order by d)
        from generate_series(today - 6, today, interval '1 day') g(d)
        left join (select (received_at at time zone tz)::date as day, sum(amount_paise) as total
                   from bill_payments where clinic_id = p_clinic and received_at > now() - interval '8 days'
                   group by 1) s on s.day = g.d::date), '[]'::jsonb));
  end if;
  return r;
end;
$$;

------------------------------------------------------------------------------------------------
-- Security
------------------------------------------------------------------------------------------------
alter table public.wards enable row level security;
alter table public.beds enable row level security;
alter table public.admissions enable row level security;
alter table public.bed_stays enable row level security;
alter table public.nursing_notes enable row level security;

create policy wards_select on public.wards for select to authenticated
  using (private.is_org_member(organization_id));
grant select on public.wards to authenticated;
create policy beds_select on public.beds for select to authenticated
  using (private.is_org_member(organization_id));
grant select on public.beds to authenticated;
create policy admissions_select on public.admissions for select to authenticated
  using (private.can(organization_id, 'ipd') or private.can(organization_id, 'billing'));
grant select on public.admissions to authenticated;
create policy bed_stays_select on public.bed_stays for select to authenticated
  using (private.can(organization_id, 'ipd') or private.can(organization_id, 'billing'));
grant select on public.bed_stays to authenticated;
create policy nursing_notes_select on public.nursing_notes for select to authenticated
  using (private.can(organization_id, 'clinical.read'));
grant select on public.nursing_notes to authenticated;

revoke execute on function
  public.save_ward(uuid, jsonb), public.save_bed(uuid, jsonb), public.set_bed_status(uuid, public.bed_status),
  public.admit_patient(uuid, uuid, uuid, jsonb), public.transfer_bed(uuid, uuid),
  public.add_nursing_note(uuid, text, public.nursing_note_kind), public.record_admission_vitals(uuid, jsonb),
  public.discharge_patient(uuid, jsonb, boolean), public.cancel_admission(uuid),
  public.get_admission(uuid), public.list_admissions(uuid, public.admission_status),
  public.get_bed_board(uuid), public.get_hospital_dashboard(uuid)
  from public, anon;
grant execute on function
  public.save_ward(uuid, jsonb), public.save_bed(uuid, jsonb), public.set_bed_status(uuid, public.bed_status),
  public.admit_patient(uuid, uuid, uuid, jsonb), public.transfer_bed(uuid, uuid),
  public.add_nursing_note(uuid, text, public.nursing_note_kind), public.record_admission_vitals(uuid, jsonb),
  public.discharge_patient(uuid, jsonb, boolean), public.cancel_admission(uuid),
  public.get_admission(uuid), public.list_admissions(uuid, public.admission_status),
  public.get_bed_board(uuid), public.get_hospital_dashboard(uuid)
  to authenticated;
