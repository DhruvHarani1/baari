-- Baari schema, part 4: access-check helpers, plan limits, organisation functions.

------------------------------------------------------------------------------------------------
-- Access helpers (used by RLS policies and functions). SECURITY DEFINER so policies can read
-- memberships without recursive RLS; they only ever answer about the calling user.
------------------------------------------------------------------------------------------------
create function private.is_platform_admin() returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false);
$$;

-- Does the caller have one of `roles` in the organisation? Owners pass every check.
create function private.has_org_role(p_org uuid, p_roles public.member_role[]) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from memberships m
    where m.organization_id = p_org
      and m.profile_id = auth.uid()
      and m.status = 'active'
      and (m.role = 'owner' or m.role = any (p_roles))
  );
$$;

create function private.has_clinic_role(p_clinic uuid, p_roles public.member_role[]) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from clinics c
    where c.id = p_clinic and private.has_org_role(c.organization_id, p_roles)
  );
$$;

create function private.is_clinic_staff(p_clinic uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select private.has_clinic_role(p_clinic, array['doctor', 'receptionist']::public.member_role[]);
$$;

create function private.is_clinic_owner(p_clinic uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select private.has_clinic_role(p_clinic, array[]::public.member_role[]);
$$;

create function private.doctor_clinic(p_doctor uuid) returns uuid
language sql stable security definer set search_path = public, pg_temp as $$
  select d.clinic_id from doctors d where d.id = p_doctor;
$$;

-- Clinics anyone may see (for booking): active clinic of a verified, active organisation.
create function private.clinic_is_public(p_clinic uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from clinics c join organizations o on o.id = c.organization_id
    where c.id = p_clinic and c.is_active and c.deleted_at is null
      and o.status = 'active' and o.deleted_at is null
  );
$$;

-- Is the organisation's subscription usable right now (trial, paid, grace, or manual override)?
create function private.subscription_ok(p_org uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from subscriptions s
    where s.organization_id = p_org
      and (
        (s.status = 'trialing' and s.trial_ends_at > now())
        or s.status in ('active', 'past_due')
        or s.override_until > now()
      )
  );
$$;

create function private.org_plan(p_org uuid) returns public.plans
language sql stable security definer set search_path = public, pg_temp as $$
  select p.* from subscriptions s join plans p on p.id = s.plan_id where s.organization_id = p_org;
$$;

------------------------------------------------------------------------------------------------
-- Plan limits, enforced in the database (not only in the UI).
------------------------------------------------------------------------------------------------
create function private.enforce_staff_limit() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  plan public.plans;
  used int;
begin
  if new.status <> 'active' or new.role <> 'receptionist' then
    return new;
  end if;
  plan := private.org_plan(new.organization_id);
  select count(*) into used from memberships m
  where m.organization_id = new.organization_id and m.role = 'receptionist'
    and m.status = 'active' and m.id <> new.id;
  if plan.id is not null and used >= plan.max_staff then
    perform private.fail('staff_limit_reached');
  end if;
  return new;
end;
$$;
create trigger enforce_staff_limit
  before insert or update of status, role on public.memberships
  for each row execute function private.enforce_staff_limit();

create function private.enforce_doctor_limit() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  org uuid;
  plan public.plans;
  used int;
begin
  if not new.is_active then
    return new;
  end if;
  select c.organization_id into org from clinics c where c.id = new.clinic_id;
  plan := private.org_plan(org);
  select count(*) into used from doctors d join clinics c on c.id = d.clinic_id
  where c.organization_id = org and d.is_active and d.id <> new.id;
  if plan.id is not null and used >= plan.max_doctors then
    perform private.fail('doctor_limit_reached');
  end if;
  return new;
end;
$$;
create trigger enforce_doctor_limit
  before insert or update of is_active, clinic_id on public.doctors
  for each row execute function private.enforce_doctor_limit();

------------------------------------------------------------------------------------------------
-- Organisation functions (RPC)
------------------------------------------------------------------------------------------------

-- Register a clinic: organisation + first clinic + owner membership + 30-day trial.
-- p_clinic: {name?, address_line?, city?, state?, pincode?, lat?, lng?, phone?}
create function public.create_organization(
  p_name text,
  p_type public.org_type default 'clinic',
  p_clinic jsonb default '{}'::jsonb
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  v_org uuid;
  v_clinic uuid;
begin
  if uid is null then
    perform private.fail('not_authenticated');
  end if;
  if (select count(*) from organizations o where o.created_by = uid and o.deleted_at is null) >= 3 then
    perform private.fail('organization_limit_reached');
  end if;

  insert into organizations (name, type, created_by)
  values (btrim(p_name), p_type, uid)
  returning id into v_org;

  insert into subscriptions (organization_id, plan_id, status, trial_ends_at)
  select v_org, p.id, 'trialing', now() + interval '30 days' from plans p where p.code = 'clinic';

  insert into memberships (organization_id, profile_id, role) values (v_org, uid, 'owner');

  insert into clinics (organization_id, name, address_line, city, state, pincode, lat, lng, phone)
  values (
    v_org,
    coalesce(nullif(btrim(p_clinic ->> 'name'), ''), btrim(p_name)),
    p_clinic ->> 'address_line', p_clinic ->> 'city', p_clinic ->> 'state', p_clinic ->> 'pincode',
    (p_clinic ->> 'lat')::numeric, (p_clinic ->> 'lng')::numeric, p_clinic ->> 'phone'
  )
  returning id into v_clinic;

  insert into clinic_secrets (clinic_id) values (v_clinic);

  insert into audit_logs (actor_profile_id, organization_id, action, entity, entity_id)
  values (uid, v_org, 'organization.create', 'organizations', v_org);

  return jsonb_build_object('organization_id', v_org, 'clinic_id', v_clinic);
end;
$$;

-- Owner invites a doctor or receptionist by phone (E.164, +91…). Accepted on their next sign-in.
create function public.invite_member(p_org uuid, p_phone text, p_role public.member_role)
returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  invite_id uuid;
begin
  if not private.has_org_role(p_org, array[]::public.member_role[]) then
    perform private.fail('not_allowed');
  end if;
  if p_role = 'owner' then
    perform private.fail('invalid_role');
  end if;
  insert into invites (organization_id, phone, role, invited_by)
  values (p_org, p_phone, p_role, auth.uid())
  on conflict (organization_id, phone) where accepted_at is null
  do update set role = excluded.role, invited_by = excluded.invited_by,
                expires_at = now() + interval '7 days'
  returning id into invite_id;

  insert into audit_logs (actor_profile_id, organization_id, action, entity, entity_id, after)
  values (auth.uid(), p_org, 'member.invite', 'invites', invite_id,
          jsonb_build_object('phone', private.mask_phone(p_phone), 'role', p_role));
  return invite_id;
end;
$$;

-- Called by the app after sign-in: turns open invites for the caller's phone into memberships.
create function public.accept_my_invites() returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  my_phone text;
  inv record;
  accepted int := 0;
begin
  select p.phone into my_phone from profiles p where p.id = uid;
  if my_phone is null then
    return 0;
  end if;
  for inv in
    select * from invites i
    where i.phone = my_phone and i.accepted_at is null and i.expires_at > now()
    for update
  loop
    insert into memberships (organization_id, profile_id, role, status)
    values (inv.organization_id, uid, inv.role, 'active')
    on conflict (organization_id, profile_id) do update
      set role = case when memberships.role = 'owner' then memberships.role else excluded.role end,
          status = 'active';
    update invites set accepted_at = now() where id = inv.id;
    accepted := accepted + 1;
  end loop;
  return accepted;
end;
$$;

create function public.remove_member(p_membership_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  m memberships;
begin
  select * into m from memberships where id = p_membership_id for update;
  if not found or not private.has_org_role(m.organization_id, array[]::public.member_role[]) then
    perform private.fail('not_allowed');
  end if;
  if m.role = 'owner' then
    perform private.fail('cannot_remove_owner');
  end if;
  update memberships set status = 'removed' where id = m.id;
  insert into audit_logs (actor_profile_id, organization_id, action, entity, entity_id)
  values (auth.uid(), m.organization_id, 'member.remove', 'memberships', m.id);
end;
$$;

-- Baari team: approve or suspend a clinic organisation after checking the doctor's registration.
create function public.set_organization_status(p_org uuid, p_status public.org_status)
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  before_status public.org_status;
begin
  if not private.is_platform_admin() then
    perform private.fail('not_allowed');
  end if;
  select status into before_status from organizations where id = p_org for update;
  if not found then
    perform private.fail('organization_not_found');
  end if;
  update organizations
  set status = p_status,
      verified_at = case when p_status = 'active' then now() else verified_at end,
      verified_by = case when p_status = 'active' then auth.uid() else verified_by end
  where id = p_org;
  insert into audit_logs (actor_profile_id, organization_id, action, entity, entity_id, before, after)
  values (auth.uid(), p_org, 'organization.set_status', 'organizations', p_org,
          jsonb_build_object('status', before_status), jsonb_build_object('status', p_status));
end;
$$;
