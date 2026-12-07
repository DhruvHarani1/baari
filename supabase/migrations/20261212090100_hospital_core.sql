-- Hospital edition, part 2: permissions, departments, patient register, OPD consultations,
-- vitals and prescriptions (ADR 0006).
--
-- Clinical records are visible only to the organisation's clinical staff (never to platform
-- admins), are written only through the functions below, and every write is audited.

------------------------------------------------------------------------------------------------
-- Roles and permissions
------------------------------------------------------------------------------------------------
-- Any active member of the organisation, whatever the role.
create function private.is_org_member(p_org uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from memberships m
    where m.organization_id = p_org and m.profile_id = auth.uid() and m.status = 'active'
  );
$$;

-- What each role may do. Owners and hospital admins may do everything.
-- Keep in step with packages/core/src/permissions.ts.
create function private.can(p_org uuid, p_perm text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from memberships m
    where m.organization_id = p_org and m.profile_id = auth.uid() and m.status = 'active'
      and (
        m.role in ('owner', 'admin')
        or m.role::text = any (case p_perm
          when 'patients.read' then
            array['doctor', 'receptionist', 'nurse', 'pharmacist', 'lab_technician', 'accountant']
          when 'patients.write' then array['doctor', 'receptionist', 'nurse']
          when 'clinical.read' then array['doctor', 'nurse']
          when 'clinical.write' then array['doctor']
          when 'vitals.write' then array['doctor', 'nurse']
          when 'billing' then array['receptionist', 'accountant']
          when 'pharmacy' then array['pharmacist']
          when 'lab' then array['lab_technician']
          when 'ipd' then array['doctor', 'nurse', 'receptionist']
          when 'reports' then array['accountant']
          else array[]::text[]
        end)
      )
  );
$$;

create function private.clinic_org(p_clinic uuid) returns uuid
language sql stable security definer set search_path = public, pg_temp as $$
  select c.organization_id from clinics c where c.id = p_clinic;
$$;

-- Every member counts as clinic staff (sees the clinic, its doctors and queues).
create or replace function private.is_clinic_staff(p_clinic uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select private.is_org_member(private.clinic_org(p_clinic));
$$;

drop policy organizations_select on public.organizations;
create policy organizations_select on public.organizations for select to authenticated
  using (private.is_org_member(id) or private.is_platform_admin());

drop policy clinics_select on public.clinics;
create policy clinics_select on public.clinics for select to anon, authenticated
  using (private.clinic_is_public(id) or private.is_org_member(organization_id)
         or private.is_platform_admin());

-- Any role except owner can be invited.
alter table public.invites drop constraint invites_role_check;
alter table public.invites add constraint invites_role_check check (role <> 'owner');

-- Plan staff limit counts every non-doctor staff role.
create or replace function private.enforce_staff_limit() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  plan public.plans;
  used int;
begin
  if new.status <> 'active' or new.role in ('owner', 'doctor') then
    return new;
  end if;
  plan := private.org_plan(new.organization_id);
  select count(*) into used from memberships m
  where m.organization_id = new.organization_id and m.role not in ('owner', 'doctor')
    and m.status = 'active' and m.id <> new.id;
  if plan.id is not null and used >= plan.max_staff then
    perform private.fail('staff_limit_reached');
  end if;
  return new;
end;
$$;

-- Owners may change a member's role (e.g. receptionist → nurse).
create function public.set_member_role(p_org uuid, p_profile uuid, p_role public.member_role)
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  old_role public.member_role;
begin
  if not private.has_org_role(p_org, '{}') then
    perform private.fail('not_allowed');
  end if;
  if p_role = 'owner' then
    perform private.fail('invalid_role');
  end if;
  select role into old_role from memberships
  where organization_id = p_org and profile_id = p_profile and status = 'active' for update;
  if not found then
    perform private.fail('not_found');
  end if;
  if old_role = 'owner' then
    perform private.fail('invalid_role');
  end if;
  update memberships set role = p_role, updated_at = now()
  where organization_id = p_org and profile_id = p_profile;
  insert into audit_logs (actor_profile_id, organization_id, action, entity, entity_id, before, after)
  values (auth.uid(), p_org, 'member.role', 'memberships', p_profile,
          jsonb_build_object('role', old_role), jsonb_build_object('role', p_role));
end;
$$;

------------------------------------------------------------------------------------------------
-- Running numbers (patient UHID, OPD, bills, admissions, lab orders) per organisation.
------------------------------------------------------------------------------------------------
create table public.org_counters (
  organization_id uuid not null references public.organizations (id) on delete cascade,
  kind text not null check (kind ~ '^[a-z_]{2,20}$'),
  value bigint not null default 0,
  primary key (organization_id, kind)
);

create function private.next_number(p_org uuid, p_kind text, p_prefix text) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v bigint;
begin
  insert into org_counters (organization_id, kind, value) values (p_org, p_kind, 1)
  on conflict (organization_id, kind) do update set value = org_counters.value + 1
  returning value into v;
  return p_prefix || '-' || lpad(v::text, 6, '0');
end;
$$;

create function private.audit(p_org uuid, p_action text, p_entity text, p_id uuid,
                              p_after jsonb default null) returns void
language sql security definer set search_path = public, pg_temp as $$
  insert into audit_logs (actor_profile_id, organization_id, action, entity, entity_id, after)
  values (auth.uid(), p_org, p_action, p_entity, p_id, p_after);
$$;

-- Trimmed text or null; fails with invalid_input when longer than p_max.
create function private.clean_text(p_value text, p_max int) returns text
language plpgsql immutable set search_path = public, pg_temp as $$
declare
  v text := nullif(btrim(p_value), '');
begin
  if v is not null and char_length(v) > p_max then
    perform private.fail('invalid_input');
  end if;
  return v;
end;
$$;

------------------------------------------------------------------------------------------------
-- Departments
------------------------------------------------------------------------------------------------
create table public.departments (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 80),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index departments_name_unique on public.departments (clinic_id, lower(name));

alter table public.doctors add column department_id uuid references public.departments (id) on delete set null;

------------------------------------------------------------------------------------------------
-- Patient register (one record per person per organisation, identified by a UHID)
------------------------------------------------------------------------------------------------
create type public.sex as enum ('male', 'female', 'other');

create table public.patients (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  registered_clinic_id uuid references public.clinics (id) on delete set null,
  uhid text not null,
  full_name text not null check (char_length(full_name) between 1 and 100),
  sex public.sex,
  date_of_birth date check (date_of_birth between '1900-01-01' and '2100-01-01'),
  dob_is_estimate boolean not null default false,
  phone text check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  email text check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  guardian_name text check (char_length(guardian_name) <= 100),
  address text check (char_length(address) <= 300),
  city text check (char_length(city) <= 80),
  blood_group text check (blood_group in ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
  allergies text check (char_length(allergies) <= 500),
  chronic_conditions text check (char_length(chronic_conditions) <= 500),
  emergency_contact_name text check (char_length(emergency_contact_name) <= 100),
  emergency_contact_phone text check (emergency_contact_phone ~ '^\+[1-9][0-9]{7,14}$'),
  notes text check (char_length(notes) <= 500),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (organization_id, uhid)
);
create index patients_org_phone_idx on public.patients (organization_id, phone);
create index patients_org_name_idx on public.patients (organization_id, lower(full_name));
create index patients_org_created_idx on public.patients (organization_id, created_at desc);

create function private.patient_json(p public.patients) returns jsonb
language sql stable set search_path = public, pg_temp as $$
  select to_jsonb(p) - 'deleted_at' || jsonb_build_object(
    'age_years', case when p.date_of_birth is null then null
                      else extract(year from age(current_date, p.date_of_birth))::int end);
$$;

-- Register a new patient (no id) or update one. p_data keys as in the patients table, plus
-- age_years when the date of birth is unknown.
create function public.save_patient(p_org uuid, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_id uuid := nullif(p_data ->> 'id', '')::uuid;
  v_dob date := nullif(p_data ->> 'date_of_birth', '')::date;
  v_est boolean := false;
  v_age int := nullif(p_data ->> 'age_years', '')::int;
  v_clinic uuid := nullif(p_data ->> 'registered_clinic_id', '')::uuid;
  v_name text := private.clean_text(p_data ->> 'full_name', 100);
  row public.patients;
begin
  if not private.can(p_org, 'patients.write') then
    perform private.fail('not_allowed');
  end if;
  if v_name is null then
    perform private.fail('invalid_input');
  end if;
  if v_dob is null and v_age is not null then
    if v_age not between 0 and 120 then
      perform private.fail('invalid_input');
    end if;
    v_dob := make_date(extract(year from current_date)::int - v_age, 7, 1);
    v_est := true;
  end if;
  if v_clinic is not null and private.clinic_org(v_clinic) is distinct from p_org then
    perform private.fail('not_allowed');
  end if;

  if v_id is null then
    insert into patients (organization_id, registered_clinic_id, uhid, full_name, sex, date_of_birth,
                          dob_is_estimate, phone, email, guardian_name, address, city, blood_group,
                          allergies, chronic_conditions, emergency_contact_name,
                          emergency_contact_phone, notes, created_by)
    values (p_org, v_clinic, private.next_number(p_org, 'patient', 'P'), v_name,
            nullif(p_data ->> 'sex', '')::public.sex, v_dob, v_est,
            private.clean_text(p_data ->> 'phone', 16),
            lower(private.clean_text(p_data ->> 'email', 254)),
            private.clean_text(p_data ->> 'guardian_name', 100),
            private.clean_text(p_data ->> 'address', 300),
            private.clean_text(p_data ->> 'city', 80),
            private.clean_text(p_data ->> 'blood_group', 3),
            private.clean_text(p_data ->> 'allergies', 500),
            private.clean_text(p_data ->> 'chronic_conditions', 500),
            private.clean_text(p_data ->> 'emergency_contact_name', 100),
            private.clean_text(p_data ->> 'emergency_contact_phone', 16),
            private.clean_text(p_data ->> 'notes', 500), auth.uid())
    returning * into row;
    perform private.audit(p_org, 'patient.register', 'patients', row.id,
                          jsonb_build_object('uhid', row.uhid));
  else
    update patients set
      full_name = v_name,
      sex = nullif(p_data ->> 'sex', '')::public.sex,
      date_of_birth = v_dob,
      dob_is_estimate = case when p_data ? 'dob_is_estimate' and v_age is null
                             then coalesce((p_data ->> 'dob_is_estimate')::boolean, false)
                             else v_est end,
      phone = private.clean_text(p_data ->> 'phone', 16),
      email = lower(private.clean_text(p_data ->> 'email', 254)),
      guardian_name = private.clean_text(p_data ->> 'guardian_name', 100),
      address = private.clean_text(p_data ->> 'address', 300),
      city = private.clean_text(p_data ->> 'city', 80),
      blood_group = private.clean_text(p_data ->> 'blood_group', 3),
      allergies = private.clean_text(p_data ->> 'allergies', 500),
      chronic_conditions = private.clean_text(p_data ->> 'chronic_conditions', 500),
      emergency_contact_name = private.clean_text(p_data ->> 'emergency_contact_name', 100),
      emergency_contact_phone = private.clean_text(p_data ->> 'emergency_contact_phone', 16),
      notes = private.clean_text(p_data ->> 'notes', 500),
      updated_at = now()
    where id = v_id and organization_id = p_org and deleted_at is null
    returning * into row;
    if not found then
      perform private.fail('not_found');
    end if;
    perform private.audit(p_org, 'patient.update', 'patients', row.id);
  end if;
  return private.patient_json(row);
exception
  when invalid_text_representation or datetime_field_overflow or invalid_datetime_format
       or check_violation then
    perform private.fail('invalid_input');
end;
$$;

-- Find patients by UHID, phone digits or name.
create function public.search_patients(p_org uuid, p_query text, p_limit int default 20)
returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  q text := btrim(coalesce(p_query, ''));
  digits text := regexp_replace(q, '[^0-9]', '', 'g');
begin
  if not private.can(p_org, 'patients.read') then
    perform private.fail('not_allowed');
  end if;
  return coalesce((
    select jsonb_agg(private.patient_json(p.rec) order by p.rank, (p.rec).updated_at desc)
    from (
      select pt as rec, case when upper(pt.uhid) = upper(q) then 0
                        when char_length(digits) >= 4 and pt.phone like '%' || digits || '%' then 1
                        else 2 end as rank
      from patients pt
      where pt.organization_id = p_org and pt.deleted_at is null
        and (q = ''
             or upper(pt.uhid) = upper(q)
             or upper(pt.uhid) like '%' || upper(q)
             or (char_length(digits) >= 4 and pt.phone like '%' || digits || '%')
             or pt.full_name ilike '%' || replace(replace(q, '%', ''), '_', '') || '%')
      order by rank, pt.updated_at desc
      limit least(greatest(coalesce(p_limit, 20), 1), 100)
    ) p
  ), '[]'::jsonb);
end;
$$;

------------------------------------------------------------------------------------------------
-- Encounters (OPD consultations, emergency visits; IPD rounds later), vitals, prescriptions
------------------------------------------------------------------------------------------------
create type public.encounter_type as enum ('opd', 'emergency', 'ipd', 'teleconsult');
create type public.encounter_status as enum ('open', 'completed', 'cancelled');

create table public.encounters (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  clinic_id uuid not null references public.clinics (id) on delete cascade,
  patient_id uuid not null references public.patients (id) on delete cascade,
  doctor_id uuid references public.doctors (id) on delete set null,
  token_id uuid unique references public.tokens (id) on delete set null,
  encounter_no text not null,
  type public.encounter_type not null default 'opd',
  status public.encounter_status not null default 'open',
  chief_complaint text check (char_length(chief_complaint) <= 1000),
  history text check (char_length(history) <= 4000),
  examination text check (char_length(examination) <= 4000),
  diagnosis text check (char_length(diagnosis) <= 1000),
  notes text check (char_length(notes) <= 4000),
  advice text check (char_length(advice) <= 2000),
  follow_up_date date,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, encounter_no)
);
create index encounters_patient_idx on public.encounters (patient_id, started_at desc);
create index encounters_clinic_day_idx on public.encounters (clinic_id, started_at desc);
create index encounters_doctor_idx on public.encounters (doctor_id, started_at desc);

create table public.prescription_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  encounter_id uuid not null references public.encounters (id) on delete cascade,
  medicine_id uuid,
  name text not null check (char_length(btrim(name)) between 1 and 200),
  dose text check (char_length(dose) <= 50),
  frequency text check (char_length(frequency) <= 30),
  timing text check (char_length(timing) <= 50),
  duration_days smallint check (duration_days between 1 and 365),
  quantity numeric(8, 2) check (quantity > 0),
  instructions text check (char_length(instructions) <= 300),
  sort smallint not null default 0,
  created_at timestamptz not null default now()
);
create index prescription_items_encounter_idx on public.prescription_items (encounter_id, sort);

create table public.vitals (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  patient_id uuid not null references public.patients (id) on delete cascade,
  encounter_id uuid references public.encounters (id) on delete set null,
  recorded_by uuid references public.profiles (id) on delete set null,
  recorded_at timestamptz not null default now(),
  temperature_c numeric(4, 1) check (temperature_c between 30 and 45),
  pulse smallint check (pulse between 20 and 250),
  respiratory_rate smallint check (respiratory_rate between 4 and 80),
  bp_systolic smallint check (bp_systolic between 40 and 300),
  bp_diastolic smallint check (bp_diastolic between 20 and 200),
  spo2 smallint check (spo2 between 30 and 100),
  weight_kg numeric(5, 1) check (weight_kg between 0.3 and 400),
  height_cm numeric(5, 1) check (height_cm between 20 and 260),
  blood_sugar_mg_dl smallint check (blood_sugar_mg_dl between 10 and 1500),
  pain_score smallint check (pain_score between 0 and 10),
  note text check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  check (num_nonnulls(temperature_c, pulse, respiratory_rate, bp_systolic, bp_diastolic, spo2,
                      weight_kg, height_cm, blood_sugar_mg_dl, pain_score) > 0)
);
create index vitals_patient_idx on public.vitals (patient_id, recorded_at desc);

create function private.encounter_json(e public.encounters) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select to_jsonb(e) || jsonb_build_object(
    'doctor_name', (select d.display_name from doctors d where d.id = e.doctor_id),
    'prescription', coalesce((
      select jsonb_agg(to_jsonb(i) - 'organization_id' - 'encounter_id' order by i.sort, i.created_at)
      from prescription_items i where i.encounter_id = e.id), '[]'::jsonb),
    'vitals', (
      select to_jsonb(v) from vitals v where v.encounter_id = e.id
      order by v.recorded_at desc limit 1));
$$;

-- Open a consultation for a patient (optionally from a queue token). Re-opening the same token
-- returns the existing consultation.
create function public.start_encounter(p_clinic uuid, p_patient uuid, p_doctor uuid default null,
                                       p_token uuid default null,
                                       p_type public.encounter_type default 'opd')
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := private.clinic_org(p_clinic);
  row public.encounters;
begin
  if v_org is null or not private.can(v_org, 'vitals.write') then
    perform private.fail('not_allowed');
  end if;
  if not exists (select 1 from patients where id = p_patient and organization_id = v_org
                 and deleted_at is null) then
    perform private.fail('not_found');
  end if;
  if p_doctor is not null and private.doctor_clinic(p_doctor) is distinct from p_clinic then
    perform private.fail('not_found');
  end if;
  if p_token is not null then
    if private.queue_clinic((select queue_id from tokens where id = p_token)) is distinct from p_clinic then
      perform private.fail('not_found');
    end if;
    select * into row from encounters where token_id = p_token;
    if found then
      return private.encounter_json(row);
    end if;
    if p_doctor is null then
      select q.doctor_id into p_doctor from tokens t join queues q on q.id = t.queue_id
      where t.id = p_token;
    end if;
  end if;
  if p_doctor is null then
    select d.id into p_doctor from doctors d
    where d.clinic_id = p_clinic and d.profile_id = auth.uid() and d.is_active limit 1;
  end if;
  insert into encounters (organization_id, clinic_id, patient_id, doctor_id, token_id, encounter_no,
                          type, created_by, updated_by)
  values (v_org, p_clinic, p_patient, p_doctor, p_token,
          private.next_number(v_org, 'encounter', case p_type when 'emergency' then 'ER' else 'OP' end),
          p_type, auth.uid(), auth.uid())
  returning * into row;
  perform private.audit(v_org, 'encounter.start', 'encounters', row.id);
  return private.encounter_json(row);
end;
$$;

-- Save the doctor's notes and the prescription (replaces all items). Optionally completes it.
create function public.save_encounter(p_id uuid, p_data jsonb, p_complete boolean default false)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  row public.encounters;
  item jsonb;
  n int := 0;
begin
  select * into row from encounters where id = p_id for update;
  if not found or not private.can(row.organization_id, 'clinical.write') then
    perform private.fail('not_allowed');
  end if;
  if row.status <> 'open' then
    perform private.fail('encounter_closed');
  end if;
  if jsonb_typeof(coalesce(p_data -> 'prescription', '[]')) <> 'array'
     or jsonb_array_length(coalesce(p_data -> 'prescription', '[]')) > 40 then
    perform private.fail('invalid_input');
  end if;

  update encounters set
    chief_complaint = private.clean_text(p_data ->> 'chief_complaint', 1000),
    history = private.clean_text(p_data ->> 'history', 4000),
    examination = private.clean_text(p_data ->> 'examination', 4000),
    diagnosis = private.clean_text(p_data ->> 'diagnosis', 1000),
    notes = private.clean_text(p_data ->> 'notes', 4000),
    advice = private.clean_text(p_data ->> 'advice', 2000),
    follow_up_date = nullif(p_data ->> 'follow_up_date', '')::date,
    doctor_id = coalesce(row.doctor_id, (select d.id from doctors d where d.clinic_id = row.clinic_id
                                         and d.profile_id = auth.uid() limit 1)),
    status = case when p_complete then 'completed'::public.encounter_status else status end,
    completed_at = case when p_complete then now() else completed_at end,
    updated_by = auth.uid(),
    updated_at = now()
  where id = p_id
  returning * into row;

  if p_data ? 'prescription' then
    delete from prescription_items where encounter_id = p_id;
    for item in select * from jsonb_array_elements(p_data -> 'prescription') loop
      n := n + 1;
      insert into prescription_items (organization_id, encounter_id, medicine_id, name, dose, frequency,
                                      timing, duration_days, quantity, instructions, sort)
      values (row.organization_id, p_id, nullif(item ->> 'medicine_id', '')::uuid,
              private.clean_text(item ->> 'name', 200),
              private.clean_text(item ->> 'dose', 50), private.clean_text(item ->> 'frequency', 30),
              private.clean_text(item ->> 'timing', 50),
              nullif(item ->> 'duration_days', '')::smallint,
              nullif(item ->> 'quantity', '')::numeric,
              private.clean_text(item ->> 'instructions', 300), n);
    end loop;
  end if;

  perform private.audit(row.organization_id,
                        case when p_complete then 'encounter.complete' else 'encounter.save' end,
                        'encounters', row.id);
  return private.encounter_json(row);
exception
  when invalid_text_representation or datetime_field_overflow or invalid_datetime_format
       or check_violation or not_null_violation or numeric_value_out_of_range then
    perform private.fail('invalid_input');
end;
$$;

-- Doctors can reopen a completed consultation (e.g. to correct a prescription) or cancel one.
create function public.set_encounter_status(p_id uuid, p_status public.encounter_status)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  row public.encounters;
begin
  select * into row from encounters where id = p_id for update;
  if not found or not private.can(row.organization_id, 'clinical.write') then
    perform private.fail('not_allowed');
  end if;
  update encounters set status = p_status,
    completed_at = case when p_status = 'completed' then coalesce(completed_at, now()) else null end,
    updated_by = auth.uid(), updated_at = now()
  where id = p_id returning * into row;
  perform private.audit(row.organization_id, 'encounter.' || p_status, 'encounters', row.id);
  return private.encounter_json(row);
end;
$$;

create function public.record_vitals(p_patient uuid, p_data jsonb, p_encounter uuid default null)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_org uuid;
  row public.vitals;
begin
  select organization_id into v_org from patients where id = p_patient and deleted_at is null;
  if v_org is null or not private.can(v_org, 'vitals.write') then
    perform private.fail('not_allowed');
  end if;
  if p_encounter is not null and not exists (
    select 1 from encounters where id = p_encounter and patient_id = p_patient) then
    perform private.fail('not_found');
  end if;
  insert into vitals (organization_id, patient_id, encounter_id, recorded_by, temperature_c, pulse,
                      respiratory_rate, bp_systolic, bp_diastolic, spo2, weight_kg, height_cm,
                      blood_sugar_mg_dl, pain_score, note)
  values (v_org, p_patient, p_encounter, auth.uid(),
          nullif(p_data ->> 'temperature_c', '')::numeric, nullif(p_data ->> 'pulse', '')::smallint,
          nullif(p_data ->> 'respiratory_rate', '')::smallint,
          nullif(p_data ->> 'bp_systolic', '')::smallint, nullif(p_data ->> 'bp_diastolic', '')::smallint,
          nullif(p_data ->> 'spo2', '')::smallint, nullif(p_data ->> 'weight_kg', '')::numeric,
          nullif(p_data ->> 'height_cm', '')::numeric,
          nullif(p_data ->> 'blood_sugar_mg_dl', '')::smallint,
          nullif(p_data ->> 'pain_score', '')::smallint, private.clean_text(p_data ->> 'note', 300))
  returning * into row;
  return to_jsonb(row);
exception
  when invalid_text_representation or check_violation or numeric_value_out_of_range then
    perform private.fail('invalid_input');
end;
$$;

-- One patient's record: details, consultations with prescriptions, vitals. Staff who may not
-- read clinical data get only the details.
create function public.get_patient_chart(p_patient uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  p public.patients;
  clinical boolean;
begin
  select * into p from patients where id = p_patient and deleted_at is null;
  if not found or not private.can(p.organization_id, 'patients.read') then
    perform private.fail('not_allowed');
  end if;
  clinical := private.can(p.organization_id, 'clinical.read');
  return jsonb_build_object(
    'patient', private.patient_json(p),
    'clinical_access', clinical,
    'encounters', case when clinical then coalesce((
      select jsonb_agg(private.encounter_json(e) order by e.started_at desc)
      from (select * from encounters where patient_id = p.id order by started_at desc limit 50) e
    ), '[]'::jsonb) else '[]'::jsonb end,
    'vitals', case when clinical then coalesce((
      select jsonb_agg(to_jsonb(v) order by v.recorded_at desc)
      from (select * from vitals where patient_id = p.id order by recorded_at desc limit 30) v
    ), '[]'::jsonb) else '[]'::jsonb end);
end;
$$;

-- Consultations of a clinic on one day (doctor's worklist), newest first.
create function public.list_encounters(p_clinic uuid, p_date date default null,
                                       p_doctor uuid default null)
returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := private.clinic_org(p_clinic);
  tz text := (select timezone from clinics where id = p_clinic);
  d date := coalesce(p_date, (now() at time zone coalesce(tz, 'Asia/Kolkata'))::date);
begin
  if v_org is null or not private.can(v_org, 'clinical.read') then
    perform private.fail('not_allowed');
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', e.id, 'encounter_no', e.encounter_no, 'type', e.type, 'status', e.status,
      'started_at', e.started_at, 'completed_at', e.completed_at, 'diagnosis', e.diagnosis,
      'doctor_id', e.doctor_id, 'doctor_name', dr.display_name,
      'patient', jsonb_build_object('id', p.id, 'uhid', p.uhid, 'full_name', p.full_name,
                                    'sex', p.sex, 'age_years',
                                    extract(year from age(current_date, p.date_of_birth))::int),
      'token_no', t.token_no) order by e.started_at desc)
    from encounters e
    join patients p on p.id = e.patient_id
    left join doctors dr on dr.id = e.doctor_id
    left join tokens t on t.id = e.token_id
    where e.clinic_id = p_clinic
      and (e.started_at at time zone coalesce(tz, 'Asia/Kolkata'))::date = d
      and (p_doctor is null or e.doctor_id = p_doctor)
  ), '[]'::jsonb);
end;
$$;

-- Find or create the patient record for a queue token (name + phone from the booking).
create function public.patient_for_token(p_token uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  t public.tokens;
  v_clinic uuid;
  v_org uuid;
  v_name text;
  v_phone text;
  v_yob smallint;
  existing public.patients;
begin
  select * into t from tokens where id = p_token;
  v_clinic := private.queue_clinic(t.queue_id);
  v_org := private.clinic_org(v_clinic);
  if v_org is null or not private.can(v_org, 'patients.write') then
    perform private.fail('not_allowed');
  end if;
  -- Already linked through an earlier consultation?
  select p.* into existing from encounters e join patients p on p.id = e.patient_id
  where e.token_id = p_token;
  if found then
    return private.patient_json(existing);
  end if;
  if t.patient_person_id is not null then
    select pp.full_name, pp.year_of_birth, pr.phone into v_name, v_yob, v_phone
    from patient_people pp join profiles pr on pr.id = pp.owner_profile_id
    where pp.id = t.patient_person_id;
  else
    v_name := t.walkin_name;
    v_phone := t.walkin_phone;
  end if;
  v_name := coalesce(v_name, 'Token ' || t.token_no);
  select * into existing from patients
  where organization_id = v_org and deleted_at is null
    and lower(full_name) = lower(v_name)
    and (phone = v_phone or (v_phone is null and phone is null))
  order by created_at limit 1;
  if found then
    return private.patient_json(existing);
  end if;
  return public.save_patient(v_org, jsonb_build_object(
    'full_name', v_name, 'phone', v_phone, 'registered_clinic_id', v_clinic,
    'age_years', case when v_yob is null then null
                      else extract(year from current_date)::int - v_yob end));
end;
$$;

------------------------------------------------------------------------------------------------
-- Row-level security and privileges
------------------------------------------------------------------------------------------------
alter table public.org_counters enable row level security;
alter table public.departments enable row level security;
alter table public.patients enable row level security;
alter table public.encounters enable row level security;
alter table public.prescription_items enable row level security;
alter table public.vitals enable row level security;

create policy departments_select on public.departments for select to anon, authenticated
  using (private.clinic_is_public(clinic_id) or private.is_clinic_staff(clinic_id));
create policy departments_write on public.departments for all to authenticated
  using (private.can(private.clinic_org(clinic_id), 'setup'))
  with check (private.can(private.clinic_org(clinic_id), 'setup'));
grant select on public.departments to anon, authenticated;
grant insert (clinic_id, name, is_active), update (name, is_active) on public.departments to authenticated;

grant insert (department_id), update (department_id) on public.doctors to authenticated;

create policy patients_select on public.patients for select to authenticated
  using (deleted_at is null and private.can(organization_id, 'patients.read'));
grant select on public.patients to authenticated;

create policy encounters_select on public.encounters for select to authenticated
  using (private.can(organization_id, 'clinical.read'));
grant select on public.encounters to authenticated;

create policy prescription_items_select on public.prescription_items for select to authenticated
  using (private.can(organization_id, 'clinical.read') or private.can(organization_id, 'pharmacy'));
grant select on public.prescription_items to authenticated;

create policy vitals_select on public.vitals for select to authenticated
  using (private.can(organization_id, 'clinical.read'));
grant select on public.vitals to authenticated;

grant execute on function private.is_org_member(uuid), private.can(uuid, text),
  private.clinic_org(uuid) to anon, authenticated;

revoke execute on function
  public.set_member_role(uuid, uuid, public.member_role),
  public.save_patient(uuid, jsonb), public.search_patients(uuid, text, int),
  public.start_encounter(uuid, uuid, uuid, uuid, public.encounter_type),
  public.save_encounter(uuid, jsonb, boolean),
  public.set_encounter_status(uuid, public.encounter_status),
  public.record_vitals(uuid, jsonb, uuid), public.get_patient_chart(uuid),
  public.list_encounters(uuid, date, uuid), public.patient_for_token(uuid)
  from public, anon;
grant execute on function
  public.set_member_role(uuid, uuid, public.member_role),
  public.save_patient(uuid, jsonb), public.search_patients(uuid, text, int),
  public.start_encounter(uuid, uuid, uuid, uuid, public.encounter_type),
  public.save_encounter(uuid, jsonb, boolean),
  public.set_encounter_status(uuid, public.encounter_status),
  public.record_vitals(uuid, jsonb, uuid), public.get_patient_chart(uuid),
  public.list_encounters(uuid, date, uuid), public.patient_for_token(uuid)
  to authenticated;
