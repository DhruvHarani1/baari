-- Emergency / casualty: fast registration (name can be unknown), triage colour, arrival mode,
-- medico-legal flag and the outcome of the visit. ER visits are encounters of type 'emergency'.

create type public.er_triage as enum ('red', 'yellow', 'green');
create type public.er_arrival as enum ('walk_in', 'ambulance', 'referred', 'police');
create type public.er_disposition as enum ('discharged', 'admitted', 'referred', 'lama', 'expired');

alter table public.encounters
  add column triage public.er_triage,
  add column arrival_mode public.er_arrival,
  add column is_mlc boolean not null default false,
  add column disposition public.er_disposition,
  add column disposition_note text check (char_length(disposition_note) <= 1000);

create index encounters_emergency_idx on public.encounters (clinic_id, started_at desc)
  where type = 'emergency';

create function private.er_row(e public.encounters, p_clinical boolean) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'id', e.id, 'encounter_no', e.encounter_no, 'status', e.status, 'triage', e.triage,
    'arrival_mode', e.arrival_mode, 'is_mlc', e.is_mlc, 'disposition', e.disposition,
    'disposition_note', case when p_clinical then e.disposition_note end,
    'chief_complaint', case when p_clinical then e.chief_complaint end,
    'started_at', e.started_at, 'completed_at', e.completed_at,
    'doctor_name', (select d.display_name from doctors d where d.id = e.doctor_id),
    'patient', (select jsonb_build_object('id', p.id, 'uhid', p.uhid, 'full_name', p.full_name,
                                          'sex', p.sex, 'phone', p.phone, 'age_years',
                                          extract(year from age(current_date, p.date_of_birth))::int)
                from patients p where p.id = e.patient_id));
$$;

-- Front desk, nurses and doctors register a casualty in one step. An unknown patient is saved
-- as "Unknown" and can be renamed later from the patient record.
create function public.register_emergency(p_clinic uuid, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := private.clinic_org(p_clinic);
  v_patient uuid := nullif(p_data ->> 'patient_id', '')::uuid;
  v_doctor uuid := nullif(p_data ->> 'doctor_id', '')::uuid;
  row public.encounters;
begin
  if v_org is null or not private.can(v_org, 'patients.write') then
    perform private.fail('not_allowed');
  end if;
  if nullif(p_data ->> 'triage', '') is null then
    perform private.fail('invalid_input');
  end if;
  if v_doctor is not null and private.doctor_clinic(v_doctor) is distinct from p_clinic then
    perform private.fail('not_found');
  end if;
  if v_patient is null then
    v_patient := (public.save_patient(v_org, jsonb_build_object(
      'full_name', coalesce(private.clean_text(p_data ->> 'full_name', 100), 'Unknown'),
      'sex', p_data ->> 'sex', 'age_years', p_data ->> 'age_years', 'phone', p_data ->> 'phone',
      'registered_clinic_id', p_clinic)) ->> 'id')::uuid;
  elsif not exists (select 1 from patients where id = v_patient and organization_id = v_org
                    and deleted_at is null) then
    perform private.fail('not_found');
  end if;
  insert into encounters (organization_id, clinic_id, patient_id, doctor_id, encounter_no, type,
                          triage, arrival_mode, is_mlc, chief_complaint, created_by, updated_by)
  values (v_org, p_clinic, v_patient, v_doctor, private.next_number(v_org, 'encounter', 'ER'),
          'emergency', (p_data ->> 'triage')::public.er_triage,
          coalesce(nullif(p_data ->> 'arrival_mode', '')::public.er_arrival, 'walk_in'),
          coalesce((p_data ->> 'is_mlc')::boolean, false),
          private.clean_text(p_data ->> 'chief_complaint', 1000), auth.uid(), auth.uid())
  returning * into row;
  perform private.audit(v_org, 'emergency.register', 'encounters', row.id);
  return private.er_row(row, private.can(v_org, 'clinical.read'));
end;
$$;

-- Open casualty cases (sickest first) and those closed in the last 24 hours.
create function public.list_emergency(p_clinic uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := private.clinic_org(p_clinic);
  v_clinical boolean;
begin
  if v_org is null or not private.can(v_org, 'patients.read') then
    perform private.fail('not_allowed');
  end if;
  v_clinical := private.can(v_org, 'clinical.read');
  return coalesce((
    select jsonb_agg(private.er_row(e, v_clinical)
                     order by (e.status = 'open') desc,
                              case e.triage when 'red' then 0 when 'yellow' then 1 else 2 end,
                              e.started_at)
    from encounters e
    where e.clinic_id = p_clinic and e.type = 'emergency' and e.status <> 'cancelled'
      and (e.status = 'open' or e.completed_at > now() - interval '24 hours')), '[]'::jsonb);
end;
$$;

create function public.set_emergency_triage(p_id uuid, p_triage public.er_triage,
                                            p_doctor uuid default null) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  row public.encounters;
begin
  select * into row from encounters where id = p_id and type = 'emergency';
  if not found or not private.can(row.organization_id, 'vitals.write') then
    perform private.fail('not_found');
  end if;
  if row.status <> 'open' then
    perform private.fail('invalid_state');
  end if;
  if p_doctor is not null and private.doctor_clinic(p_doctor) is distinct from row.clinic_id then
    perform private.fail('not_found');
  end if;
  update encounters set triage = p_triage, doctor_id = coalesce(p_doctor, doctor_id),
                        updated_by = auth.uid(), updated_at = now()
  where id = p_id returning * into row;
  perform private.audit(row.organization_id, 'emergency.triage', 'encounters', row.id,
                        jsonb_build_object('triage', p_triage));
  return private.er_row(row, true);
end;
$$;

-- The doctor closes the casualty visit with its outcome. 'admitted' is followed by an IPD admission.
create function public.close_emergency(p_id uuid, p_disposition public.er_disposition,
                                       p_note text default null) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  row public.encounters;
begin
  select * into row from encounters where id = p_id and type = 'emergency';
  if not found or not private.can(row.organization_id, 'clinical.write') then
    perform private.fail('not_found');
  end if;
  if row.status <> 'open' then
    perform private.fail('invalid_state');
  end if;
  update encounters set status = 'completed', completed_at = now(), disposition = p_disposition,
                        disposition_note = private.clean_text(p_note, 1000),
                        updated_by = auth.uid(), updated_at = now()
  where id = p_id returning * into row;
  perform private.audit(row.organization_id, 'emergency.close', 'encounters', row.id,
                        jsonb_build_object('disposition', p_disposition));
  return private.er_row(row, true);
end;
$$;

revoke execute on function private.er_row(public.encounters, boolean) from public, anon;
revoke execute on function public.register_emergency(uuid, jsonb) from public, anon;
revoke execute on function public.list_emergency(uuid) from public, anon;
revoke execute on function public.set_emergency_triage(uuid, public.er_triage, uuid) from public, anon;
revoke execute on function public.close_emergency(uuid, public.er_disposition, text) from public, anon;
grant execute on function public.register_emergency(uuid, jsonb) to authenticated;
grant execute on function public.list_emergency(uuid) to authenticated;
grant execute on function public.set_emergency_triage(uuid, public.er_triage, uuid) to authenticated;
grant execute on function public.close_emergency(uuid, public.er_disposition, text) to authenticated;
