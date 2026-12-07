-- Hospital admin: insurance / TPA claims on bills, an audit log viewer for owners, and a staff duty roster.

------------------------------------------------------------------------------------------------
-- Insurance / TPA claims
------------------------------------------------------------------------------------------------
create type public.claim_status as enum ('pre_auth_pending', 'pre_auth_approved', 'submitted', 'query',
                                         'settled', 'rejected');

alter table public.bills
  add column insurer text,
  add column tpa text,
  add column policy_no text,
  add column claim_no text,
  add column claim_status public.claim_status,
  add column claim_amount_paise bigint check (claim_amount_paise >= 0),
  add column approved_paise bigint check (approved_paise >= 0),
  add column claim_notes text,
  add column claim_updated_at timestamptz;

-- data: insurer, tpa, policy_no, claim_no, claim_status, claim_amount_paise, approved_paise, claim_notes.
-- An empty insurer removes the insurance details.
create function public.set_bill_insurance(p_bill uuid, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  b public.bills;
  v_insurer text := private.clean_text(p_data ->> 'insurer', 120);
begin
  select * into b from bills where id = p_bill for update;
  if not found or not private.can(b.organization_id, 'billing') then
    perform private.fail('not_allowed');
  end if;
  if b.status = 'cancelled' then
    perform private.fail('bill_not_editable');
  end if;
  update bills set
    insurer = v_insurer,
    tpa = case when v_insurer is null then null else private.clean_text(p_data ->> 'tpa', 120) end,
    policy_no = case when v_insurer is null then null else private.clean_text(p_data ->> 'policy_no', 60) end,
    claim_no = case when v_insurer is null then null else private.clean_text(p_data ->> 'claim_no', 60) end,
    claim_status = case when v_insurer is null then null
                        else nullif(p_data ->> 'claim_status', '')::public.claim_status end,
    claim_amount_paise = case when v_insurer is null then null
                              else nullif(p_data ->> 'claim_amount_paise', '')::bigint end,
    approved_paise = case when v_insurer is null then null else nullif(p_data ->> 'approved_paise', '')::bigint end,
    claim_notes = case when v_insurer is null then null else private.clean_text(p_data ->> 'claim_notes', 1000) end,
    claim_updated_at = now(), updated_at = now()
  where id = p_bill;
  perform private.audit(b.organization_id, 'bill.insurance', 'bills', p_bill,
                        jsonb_build_object('claim_status', p_data ->> 'claim_status'));
  return private.bill_json(p_bill);
exception
  when invalid_text_representation or check_violation or numeric_value_out_of_range then
    perform private.fail('invalid_input');
end;
$$;

create function public.list_claims(p_clinic uuid, p_status public.claim_status default null) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := private.clinic_org(p_clinic);
begin
  if v_org is null or not (private.can(v_org, 'billing') or private.can(v_org, 'reports')) then
    perform private.fail('not_allowed');
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', b.id, 'bill_no', b.bill_no, 'created_at', b.created_at, 'status', b.status,
      'total_paise', b.total_paise, 'paid_paise', b.paid_paise, 'insurer', b.insurer, 'tpa', b.tpa,
      'policy_no', b.policy_no, 'claim_no', b.claim_no, 'claim_status', b.claim_status,
      'claim_amount_paise', b.claim_amount_paise, 'approved_paise', b.approved_paise,
      'claim_updated_at', b.claim_updated_at,
      'patient_name', coalesce(p.full_name, b.customer_name), 'uhid', p.uhid)
      order by b.claim_updated_at desc nulls last)
    from bills b left join patients p on p.id = b.patient_id
    where b.clinic_id = p_clinic and b.insurer is not null and b.status <> 'cancelled'
      and (p_status is null or b.claim_status = p_status)
  ), '[]'::jsonb);
end;
$$;

------------------------------------------------------------------------------------------------
-- Audit log viewer (owners and admins)
------------------------------------------------------------------------------------------------
create function public.list_audit_logs(p_org uuid, p_before bigint default null, p_limit int default 100)
returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not private.can(p_org, 'setup') then
    perform private.fail('not_allowed');
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', l.id, 'created_at', l.created_at, 'action', l.action,
                                        'entity', l.entity, 'entity_id', l.entity_id,
                                        'actor', coalesce(pr.full_name, (select u.email from auth.users u where u.id = pr.id)::text,
                                                          'System'))
                     order by l.id desc)
    from (select * from audit_logs
          where organization_id = p_org and (p_before is null or id < p_before)
          order by id desc limit least(greatest(coalesce(p_limit, 100), 1), 500)) l
    left join profiles pr on pr.id = l.actor_profile_id
  ), '[]'::jsonb);
end;
$$;

------------------------------------------------------------------------------------------------
-- Duty roster
------------------------------------------------------------------------------------------------
create type public.shift_kind as enum ('morning', 'evening', 'night', 'general', 'on_call');

create table public.staff_shifts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  clinic_id uuid not null references public.clinics (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  shift_date date not null,
  shift public.shift_kind not null,
  ward_id uuid references public.wards (id) on delete set null,
  note text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (clinic_id, profile_id, shift_date, shift)
);
create index staff_shifts_clinic_date_idx on public.staff_shifts (clinic_id, shift_date);

-- data: profile_id, shift_date, shift, ward_id, note. Same person, day and shift updates the note/ward.
create function public.save_shift(p_clinic uuid, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := private.clinic_org(p_clinic);
  v_profile uuid := (p_data ->> 'profile_id')::uuid;
  v_ward uuid := nullif(p_data ->> 'ward_id', '')::uuid;
  row public.staff_shifts;
begin
  if v_org is null or not private.can(v_org, 'setup') then
    perform private.fail('not_allowed');
  end if;
  if not exists (select 1 from memberships where organization_id = v_org and profile_id = v_profile
                 and status = 'active')
     or (v_ward is not null and not exists (select 1 from wards where id = v_ward and clinic_id = p_clinic)) then
    perform private.fail('invalid_input');
  end if;
  insert into staff_shifts (organization_id, clinic_id, profile_id, shift_date, shift, ward_id, note, created_by)
  values (v_org, p_clinic, v_profile, (p_data ->> 'shift_date')::date, (p_data ->> 'shift')::public.shift_kind,
          v_ward, private.clean_text(p_data ->> 'note', 200), auth.uid())
  on conflict (clinic_id, profile_id, shift_date, shift) do update
    set ward_id = excluded.ward_id, note = excluded.note
  returning * into row;
  return to_jsonb(row) - 'organization_id';
exception
  when invalid_text_representation or not_null_violation or invalid_datetime_format
       or datetime_field_overflow then
    perform private.fail('invalid_input');
end;
$$;

create function public.delete_shift(p_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := (select organization_id from staff_shifts where id = p_id);
begin
  if v_org is null or not private.can(v_org, 'setup') then
    perform private.fail('not_allowed');
  end if;
  delete from staff_shifts where id = p_id;
end;
$$;

-- Everyone in the hospital sees the roster (who is on duty), with names and roles.
create function public.list_shifts(p_clinic uuid, p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := private.clinic_org(p_clinic);
begin
  if v_org is null or not private.is_org_member(v_org) or p_to < p_from or p_to - p_from > 62 then
    perform private.fail(case when p_to < p_from or p_to - p_from > 62 then 'invalid_input' else 'not_allowed' end);
  end if;
  return jsonb_build_object(
    'staff', coalesce((select jsonb_agg(jsonb_build_object('profile_id', m.profile_id, 'role', m.role,
                                                           'name', coalesce(p.full_name, (select u.email from auth.users u where u.id = p.id)::text,
                                                                           p.phone))
                                        order by m.role, p.full_name)
                       from memberships m join profiles p on p.id = m.profile_id
                       where m.organization_id = v_org and m.status = 'active'), '[]'::jsonb),
    'shifts', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'profile_id', s.profile_id,
                                                            'shift_date', s.shift_date, 'shift', s.shift,
                                                            'ward_id', s.ward_id, 'ward', w.name, 'note', s.note)
                                         order by s.shift_date, s.shift)
                        from staff_shifts s left join wards w on w.id = s.ward_id
                        where s.clinic_id = p_clinic and s.shift_date between p_from and p_to), '[]'::jsonb));
end;
$$;

alter table public.staff_shifts enable row level security;
create policy staff_shifts_select on public.staff_shifts for select to authenticated
  using (private.is_org_member(organization_id));
grant select on public.staff_shifts to authenticated;

revoke execute on function
  public.set_bill_insurance(uuid, jsonb), public.list_claims(uuid, public.claim_status),
  public.list_audit_logs(uuid, bigint, int),
  public.save_shift(uuid, jsonb), public.delete_shift(uuid), public.list_shifts(uuid, date, date)
  from public, anon;
grant execute on function
  public.set_bill_insurance(uuid, jsonb), public.list_claims(uuid, public.claim_status),
  public.list_audit_logs(uuid, bigint, int),
  public.save_shift(uuid, jsonb), public.delete_shift(uuid), public.list_shifts(uuid, date, date)
  to authenticated;
