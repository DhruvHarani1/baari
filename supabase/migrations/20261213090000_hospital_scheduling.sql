-- Hospital scheduling: appointments for future dates and operation theatre (OT) bookings.

------------------------------------------------------------------------------------------------
-- Appointments
------------------------------------------------------------------------------------------------
create type public.appointment_status as enum ('booked', 'arrived', 'in_consultation', 'completed',
                                               'cancelled', 'no_show');

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  clinic_id uuid not null references public.clinics (id) on delete cascade,
  patient_id uuid not null references public.patients (id) on delete cascade,
  doctor_id uuid references public.doctors (id) on delete set null,
  appointment_no text not null,
  starts_at timestamptz not null,
  duration_minutes int not null default 15 check (duration_minutes between 5 and 240),
  status public.appointment_status not null default 'booked',
  reason text,
  notes text,
  cancel_reason text,
  encounter_id uuid references public.encounters (id) on delete set null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index appointments_clinic_time_idx on public.appointments (clinic_id, starts_at);
create index appointments_patient_idx on public.appointments (patient_id, starts_at desc);

create function private.appointment_json(p_id uuid) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select to_jsonb(a) - 'organization_id' || jsonb_build_object(
    'status', case when a.status = 'in_consultation' and e.status = 'completed' then 'completed'
                   else a.status::text end,
    'ends_at', a.starts_at + make_interval(mins => a.duration_minutes),
    'doctor_name', d.display_name,
    'patient', jsonb_build_object('id', p.id, 'uhid', p.uhid, 'full_name', p.full_name, 'phone', p.phone,
                                  'sex', p.sex,
                                  'age_years', extract(year from age(current_date, p.date_of_birth))::int))
  from appointments a
  join patients p on p.id = a.patient_id
  left join doctors d on d.id = a.doctor_id
  left join encounters e on e.id = a.encounter_id
  where a.id = p_id;
$$;

-- Book or reschedule; refuses overlaps for the same doctor or the same patient. data: id?, patient_id, doctor_id, starts_at, duration_minutes, reason, notes.
create function public.save_appointment(p_clinic uuid, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := private.clinic_org(p_clinic);
  v_id uuid := nullif(p_data ->> 'id', '')::uuid;
  v_patient uuid := nullif(p_data ->> 'patient_id', '')::uuid;
  v_doctor uuid := nullif(p_data ->> 'doctor_id', '')::uuid;
  v_start timestamptz := (p_data ->> 'starts_at')::timestamptz;
  v_minutes int := coalesce(nullif(p_data ->> 'duration_minutes', '')::int, 15);
  existing public.appointments;
begin
  if v_org is null or not private.can(v_org, 'patients.write') then
    perform private.fail('not_allowed');
  end if;
  if v_start is null or v_start < now() - interval '1 day' then
    perform private.fail('invalid_input');
  end if;
  if v_doctor is not null and private.doctor_clinic(v_doctor) is distinct from p_clinic then
    perform private.fail('not_found');
  end if;
  if v_id is not null then
    select * into existing from appointments where id = v_id and clinic_id = p_clinic for update;
    if not found then
      perform private.fail('not_found');
    end if;
    if existing.status not in ('booked', 'arrived') then
      perform private.fail('invalid_state');
    end if;
    v_patient := existing.patient_id;
  elsif not exists (select 1 from patients where id = v_patient and organization_id = v_org
                    and deleted_at is null) then
    perform private.fail('not_found');
  end if;
  if exists (
    select 1 from appointments a
    where (a.patient_id = v_patient or (v_doctor is not null and a.doctor_id = v_doctor))
      and a.id is distinct from v_id
      and a.status in ('booked', 'arrived', 'in_consultation')
      and tstzrange(a.starts_at, a.starts_at + make_interval(mins => a.duration_minutes))
          && tstzrange(v_start, v_start + make_interval(mins => v_minutes))) then
    perform private.fail('slot_taken');
  end if;
  if v_id is null then
    insert into appointments (organization_id, clinic_id, patient_id, doctor_id, appointment_no, starts_at,
                              duration_minutes, reason, notes, created_by)
    values (v_org, p_clinic, v_patient, v_doctor, private.next_number(v_org, 'appointment', 'AP'), v_start,
            v_minutes, private.clean_text(p_data ->> 'reason', 300), private.clean_text(p_data ->> 'notes', 1000),
            auth.uid())
    returning id into v_id;
    perform private.audit(v_org, 'appointment.book', 'appointments', v_id);
  else
    update appointments set doctor_id = v_doctor, starts_at = v_start, duration_minutes = v_minutes,
      reason = private.clean_text(p_data ->> 'reason', 300), notes = private.clean_text(p_data ->> 'notes', 1000),
      updated_at = now()
    where id = v_id;
    perform private.audit(v_org, 'appointment.reschedule', 'appointments', v_id);
  end if;
  return private.appointment_json(v_id);
exception
  when invalid_text_representation or check_violation or not_null_violation
       or numeric_value_out_of_range or invalid_datetime_format or datetime_field_overflow then
    perform private.fail('invalid_input');
end;
$$;

-- Desk actions: arrived, cancelled (with reason), no_show, or back to booked.
create function public.set_appointment_status(p_id uuid, p_status public.appointment_status,
                                              p_reason text default null) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  a public.appointments;
begin
  select * into a from appointments where id = p_id for update;
  if not found or not private.can(a.organization_id, 'patients.write') then
    perform private.fail('not_allowed');
  end if;
  if p_status not in ('booked', 'arrived', 'cancelled', 'no_show')
     or a.status not in ('booked', 'arrived', 'no_show') then
    perform private.fail('invalid_state');
  end if;
  update appointments set status = p_status, updated_at = now(),
    cancel_reason = case when p_status = 'cancelled' then private.clean_text(p_reason, 300) else cancel_reason end
  where id = p_id;
  perform private.audit(a.organization_id, 'appointment.' || p_status, 'appointments', p_id);
  return private.appointment_json(p_id);
end;
$$;

-- Doctor or nurse opens the consultation for an appointment (reuses an open one).
create function public.begin_appointment(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  a public.appointments;
  enc jsonb;
begin
  select * into a from appointments where id = p_id for update;
  if not found or not private.can(a.organization_id, 'vitals.write') then
    perform private.fail('not_allowed');
  end if;
  if a.encounter_id is not null then
    return jsonb_build_object('encounter_id', a.encounter_id, 'appointment', private.appointment_json(p_id));
  end if;
  if a.status not in ('booked', 'arrived') then
    perform private.fail('invalid_state');
  end if;
  enc := public.start_encounter(a.clinic_id, a.patient_id, a.doctor_id);
  update appointments set encounter_id = (enc ->> 'id')::uuid, status = 'in_consultation', updated_at = now()
  where id = p_id;
  return jsonb_build_object('encounter_id', enc ->> 'id', 'appointment', private.appointment_json(p_id));
end;
$$;

create function public.list_appointments(p_clinic uuid, p_from date, p_to date default null,
                                         p_doctor uuid default null, p_patient uuid default null)
returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := private.clinic_org(p_clinic);
  tz text := coalesce((select timezone from clinics where id = p_clinic), 'Asia/Kolkata');
begin
  if v_org is null or not private.can(v_org, 'patients.read') then
    perform private.fail('not_allowed');
  end if;
  return coalesce((
    select jsonb_agg(private.appointment_json(a.id) order by a.starts_at)
    from appointments a
    where a.clinic_id = p_clinic
      and (p_patient is not null or (a.starts_at at time zone tz)::date
           between p_from and coalesce(p_to, p_from))
      and (p_patient is null or a.patient_id = p_patient)
      and (p_doctor is null or a.doctor_id = p_doctor)
  ), '[]'::jsonb);
end;
$$;

------------------------------------------------------------------------------------------------
-- Operation theatre
------------------------------------------------------------------------------------------------
create type public.surgery_status as enum ('scheduled', 'in_progress', 'completed', 'cancelled');

create table public.operation_theatres (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  clinic_id uuid not null references public.clinics (id) on delete cascade,
  name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (clinic_id, name)
);

create table public.surgeries (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  clinic_id uuid not null references public.clinics (id) on delete cascade,
  theatre_id uuid not null references public.operation_theatres (id) on delete restrict,
  patient_id uuid not null references public.patients (id) on delete cascade,
  admission_id uuid references public.admissions (id) on delete set null,
  surgeon_id uuid references public.doctors (id) on delete set null,
  surgery_no text not null,
  procedure text not null,
  anaesthesia text,
  anaesthetist text,
  assistants text,
  scheduled_at timestamptz not null,
  duration_minutes int not null default 60 check (duration_minutes between 10 and 1440),
  status public.surgery_status not null default 'scheduled',
  started_at timestamptz,
  ended_at timestamptz,
  pre_op_notes text,
  operative_notes text,
  cancel_reason text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index surgeries_clinic_time_idx on public.surgeries (clinic_id, scheduled_at);

create function public.save_theatre(p_clinic uuid, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := private.clinic_org(p_clinic);
  row public.operation_theatres;
begin
  if v_org is null or not private.can(v_org, 'setup') then
    perform private.fail('not_allowed');
  end if;
  if nullif(p_data ->> 'id', '') is null then
    insert into operation_theatres (organization_id, clinic_id, name)
    values (v_org, p_clinic, private.clean_text(p_data ->> 'name', 60)) returning * into row;
  else
    update operation_theatres set name = private.clean_text(p_data ->> 'name', 60),
      is_active = coalesce((p_data ->> 'is_active')::boolean, is_active)
    where id = (p_data ->> 'id')::uuid and clinic_id = p_clinic returning * into row;
    if not found then
      perform private.fail('not_found');
    end if;
  end if;
  return to_jsonb(row);
exception
  when not_null_violation or invalid_text_representation then
    perform private.fail('invalid_input');
  when unique_violation then
    perform private.fail('duplicate_name');
end;
$$;

create function private.surgery_json(p_id uuid, p_clinical boolean) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select (to_jsonb(s) - 'organization_id'
          - case when p_clinical then '' else 'operative_notes' end
          - case when p_clinical then '' else 'pre_op_notes' end) || jsonb_build_object(
    'ends_at', s.scheduled_at + make_interval(mins => s.duration_minutes),
    'theatre', t.name,
    'surgeon_name', d.display_name,
    'admission_no', ad.admission_no,
    'patient', jsonb_build_object('id', p.id, 'uhid', p.uhid, 'full_name', p.full_name, 'sex', p.sex,
                                  'age_years', extract(year from age(current_date, p.date_of_birth))::int,
                                  'allergies', p.allergies, 'blood_group', p.blood_group))
  from surgeries s
  join operation_theatres t on t.id = s.theatre_id
  join patients p on p.id = s.patient_id
  left join doctors d on d.id = s.surgeon_id
  left join admissions ad on ad.id = s.admission_id
  where s.id = p_id;
$$;

-- Schedule or change a surgery. data: id?, theatre_id, patient_id, admission_id, surgeon_id, procedure,
-- anaesthesia, anaesthetist, assistants, scheduled_at, duration_minutes, pre_op_notes.
create function public.save_surgery(p_clinic uuid, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := private.clinic_org(p_clinic);
  v_id uuid := nullif(p_data ->> 'id', '')::uuid;
  v_theatre uuid := (p_data ->> 'theatre_id')::uuid;
  v_patient uuid := nullif(p_data ->> 'patient_id', '')::uuid;
  v_admission uuid := nullif(p_data ->> 'admission_id', '')::uuid;
  v_surgeon uuid := nullif(p_data ->> 'surgeon_id', '')::uuid;
  v_start timestamptz := (p_data ->> 'scheduled_at')::timestamptz;
  v_minutes int := coalesce(nullif(p_data ->> 'duration_minutes', '')::int, 60);
  existing public.surgeries;
begin
  if v_org is null or not private.can(v_org, 'ipd') then
    perform private.fail('not_allowed');
  end if;
  if not exists (select 1 from operation_theatres where id = v_theatre and clinic_id = p_clinic and is_active)
     or (v_surgeon is not null and private.doctor_clinic(v_surgeon) is distinct from p_clinic)
     or v_start is null then
    perform private.fail('invalid_input');
  end if;
  if v_id is not null then
    select * into existing from surgeries where id = v_id and clinic_id = p_clinic for update;
    if not found then
      perform private.fail('not_found');
    end if;
    if existing.status <> 'scheduled' then
      perform private.fail('invalid_state');
    end if;
    v_patient := existing.patient_id;
  elsif not exists (select 1 from patients where id = v_patient and organization_id = v_org
                    and deleted_at is null) then
    perform private.fail('not_found');
  end if;
  if v_admission is not null and not exists (select 1 from admissions where id = v_admission
                                             and patient_id = v_patient and clinic_id = p_clinic) then
    perform private.fail('invalid_input');
  end if;
  if exists (
    select 1 from surgeries s
    where s.theatre_id = v_theatre and s.id is distinct from v_id and s.status in ('scheduled', 'in_progress')
      and tstzrange(s.scheduled_at, s.scheduled_at + make_interval(mins => s.duration_minutes))
          && tstzrange(v_start, v_start + make_interval(mins => v_minutes))) then
    perform private.fail('slot_taken');
  end if;
  if v_id is null then
    insert into surgeries (organization_id, clinic_id, theatre_id, patient_id, admission_id, surgeon_id,
                           surgery_no, procedure, anaesthesia, anaesthetist, assistants, scheduled_at,
                           duration_minutes, pre_op_notes, created_by)
    values (v_org, p_clinic, v_theatre, v_patient, v_admission, v_surgeon,
            private.next_number(v_org, 'surgery', 'OT'), private.clean_text(p_data ->> 'procedure', 200),
            private.clean_text(p_data ->> 'anaesthesia', 60), private.clean_text(p_data ->> 'anaesthetist', 100),
            private.clean_text(p_data ->> 'assistants', 200), v_start, v_minutes,
            case when private.can(v_org, 'clinical.read') then private.clean_text(p_data ->> 'pre_op_notes', 2000) end,
            auth.uid())
    returning id into v_id;
    perform private.audit(v_org, 'surgery.schedule', 'surgeries', v_id);
  else
    update surgeries set theatre_id = v_theatre, admission_id = v_admission, surgeon_id = v_surgeon,
      procedure = private.clean_text(p_data ->> 'procedure', 200),
      anaesthesia = private.clean_text(p_data ->> 'anaesthesia', 60),
      anaesthetist = private.clean_text(p_data ->> 'anaesthetist', 100),
      assistants = private.clean_text(p_data ->> 'assistants', 200),
      scheduled_at = v_start, duration_minutes = v_minutes,
      pre_op_notes = case when private.can(v_org, 'clinical.read')
                          then private.clean_text(p_data ->> 'pre_op_notes', 2000) else pre_op_notes end,
      updated_at = now()
    where id = v_id;
    perform private.audit(v_org, 'surgery.update', 'surgeries', v_id);
  end if;
  return private.surgery_json(v_id, private.can(v_org, 'clinical.read'));
exception
  when invalid_text_representation or check_violation or not_null_violation
       or numeric_value_out_of_range or invalid_datetime_format or datetime_field_overflow then
    perform private.fail('invalid_input');
end;
$$;

-- Start, complete (with operative notes, doctors only) or cancel.
create function public.set_surgery_status(p_id uuid, p_status public.surgery_status, p_notes text default null)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  s public.surgeries;
begin
  select * into s from surgeries where id = p_id for update;
  if not found or not private.can(s.organization_id, 'ipd') then
    perform private.fail('not_allowed');
  end if;
  if not ((s.status = 'scheduled' and p_status in ('in_progress', 'cancelled'))
          or (s.status = 'in_progress' and p_status in ('completed', 'cancelled'))
          or (s.status = 'completed' and p_status = 'completed')) then
    perform private.fail('invalid_state');
  end if;
  if p_status = 'completed' and p_notes is not null and not private.can(s.organization_id, 'clinical.write') then
    perform private.fail('not_allowed');
  end if;
  update surgeries set status = p_status, updated_at = now(),
    started_at = case when p_status = 'in_progress' then now() else started_at end,
    ended_at = case when p_status = 'completed' and ended_at is null then now() else ended_at end,
    operative_notes = case when p_status = 'completed' and p_notes is not null
                           then private.clean_text(p_notes, 5000) else operative_notes end,
    cancel_reason = case when p_status = 'cancelled' then private.clean_text(p_notes, 300) else cancel_reason end
  where id = p_id;
  perform private.audit(s.organization_id, 'surgery.' || p_status, 'surgeries', p_id);
  return private.surgery_json(p_id, private.can(s.organization_id, 'clinical.read'));
end;
$$;

create function public.get_surgery(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := (select organization_id from surgeries where id = p_id);
begin
  if v_org is null or not private.can(v_org, 'ipd') then
    perform private.fail('not_allowed');
  end if;
  return private.surgery_json(p_id, private.can(v_org, 'clinical.read'));
end;
$$;

create function public.list_surgeries(p_clinic uuid, p_from date, p_to date default null) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := private.clinic_org(p_clinic);
  tz text := coalesce((select timezone from clinics where id = p_clinic), 'Asia/Kolkata');
begin
  if v_org is null or not private.can(v_org, 'ipd') then
    perform private.fail('not_allowed');
  end if;
  return jsonb_build_object(
    'theatres', coalesce((select jsonb_agg(to_jsonb(t) - 'organization_id' order by t.name)
                          from operation_theatres t where t.clinic_id = p_clinic), '[]'::jsonb),
    'surgeries', coalesce((select jsonb_agg(private.surgery_json(s.id, false) order by s.scheduled_at)
                           from surgeries s
                           where s.clinic_id = p_clinic
                             and (s.scheduled_at at time zone tz)::date between p_from and coalesce(p_to, p_from)),
                          '[]'::jsonb));
end;
$$;

------------------------------------------------------------------------------------------------
-- Security
------------------------------------------------------------------------------------------------
alter table public.appointments enable row level security;
alter table public.operation_theatres enable row level security;
alter table public.surgeries enable row level security;

create policy appointments_select on public.appointments for select to authenticated
  using (private.can(organization_id, 'patients.read'));
create policy operation_theatres_select on public.operation_theatres for select to authenticated
  using (private.is_org_member(organization_id));
create policy surgeries_select on public.surgeries for select to authenticated
  using (private.can(organization_id, 'clinical.read'));
grant select on public.appointments, public.operation_theatres, public.surgeries to authenticated;

revoke execute on function private.appointment_json(uuid), private.surgery_json(uuid, boolean)
  from public, anon, authenticated;
revoke execute on function
  public.save_appointment(uuid, jsonb), public.set_appointment_status(uuid, public.appointment_status, text),
  public.begin_appointment(uuid), public.list_appointments(uuid, date, date, uuid, uuid),
  public.save_theatre(uuid, jsonb), public.save_surgery(uuid, jsonb),
  public.set_surgery_status(uuid, public.surgery_status, text), public.get_surgery(uuid),
  public.list_surgeries(uuid, date, date)
  from public, anon;
grant execute on function
  public.save_appointment(uuid, jsonb), public.set_appointment_status(uuid, public.appointment_status, text),
  public.begin_appointment(uuid), public.list_appointments(uuid, date, date, uuid, uuid),
  public.save_theatre(uuid, jsonb), public.save_surgery(uuid, jsonb),
  public.set_surgery_status(uuid, public.surgery_status, text), public.get_surgery(uuid),
  public.list_surgeries(uuid, date, date)
  to authenticated;
