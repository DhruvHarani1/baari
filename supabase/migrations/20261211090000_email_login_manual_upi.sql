-- Launch without GST / DLT paperwork:
--   1. Email OTP login. Phone OTP stays supported (SMS needs DLT registration, added later), so staff
--      can now be invited by email as well as by phone.
--   2. Manual UPI payments. Clinic owners pay to the founder's UPI ID and submit the payment
--      reference; a platform admin confirms it, which extends the subscription. Razorpay stays in
--      place for later (platform_settings.payment_mode = 'razorpay').

------------------------------------------------------------------------------------------------
-- Email identity
------------------------------------------------------------------------------------------------

-- The caller's confirmed sign-in email (auth.users is the source of truth; not copied to profiles).
create function private.my_email() returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select lower(u.email) from auth.users u
  where u.id = auth.uid() and u.email is not null and u.email_confirmed_at is not null;
$$;

create function private.mask_email(p_email text) returns text
language sql immutable set search_path = public, pg_temp as $$
  select case when p_email is null then null
              else left(p_email, 1) || '•••@' || split_part(p_email, '@', 2) end;
$$;

create function private.profile_email(p_profile uuid) returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select lower(u.email) from auth.users u where u.id = p_profile;
$$;

------------------------------------------------------------------------------------------------
-- Invites by email
------------------------------------------------------------------------------------------------

alter table public.invites
  alter column phone drop not null,
  add column email text check (
    email = lower(email) and char_length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  add constraint invites_one_contact check (num_nonnulls(phone, email) = 1);
create unique index invites_open_email_unique on public.invites (organization_id, email)
  where accepted_at is null and email is not null;

-- Owner invites a doctor or receptionist by email. Accepted when they next sign in with that email.
create function public.invite_member_by_email(p_org uuid, p_email text, p_role public.member_role)
returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_email text := lower(btrim(p_email));
  invite_id uuid;
begin
  if not private.has_org_role(p_org, array[]::public.member_role[]) then
    perform private.fail('not_allowed');
  end if;
  if p_role = 'owner' then
    perform private.fail('invalid_role');
  end if;
  if v_email is null or char_length(v_email) > 254 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    perform private.fail('invalid_input');
  end if;
  insert into invites (organization_id, email, role, invited_by)
  values (p_org, v_email, p_role, auth.uid())
  on conflict (organization_id, email) where accepted_at is null and email is not null
  do update set role = excluded.role, invited_by = excluded.invited_by,
                expires_at = now() + interval '7 days'
  returning id into invite_id;

  insert into audit_logs (actor_profile_id, organization_id, action, entity, entity_id, after)
  values (auth.uid(), p_org, 'member.invite', 'invites', invite_id,
          jsonb_build_object('email', private.mask_email(v_email), 'role', p_role));
  return invite_id;
end;
$$;

-- Same as before, but matches open invites by the caller's phone or confirmed email.
create or replace function public.accept_my_invites() returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  my_phone text;
  my_email text := private.my_email();
  inv record;
  accepted int := 0;
begin
  select p.phone into my_phone from profiles p where p.id = uid;
  if my_phone is null and my_email is null then
    return 0;
  end if;
  for inv in
    select * from invites i
    where ((my_phone is not null and i.phone = my_phone) or (my_email is not null and i.email = my_email))
      and i.accepted_at is null and i.expires_at > now()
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

-- Staff list: adds the (masked) email next to the (masked) phone.
create or replace function public.get_org_members(p_org uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not private.has_org_role(p_org, array[]::public.member_role[]) then
    perform private.fail('not_allowed');
  end if;
  return jsonb_build_object(
    'members', coalesce((
      select jsonb_agg(jsonb_build_object(
        'membership_id', m.id, 'profile_id', m.profile_id, 'role', m.role, 'status', m.status,
        'name', p.full_name, 'phone', private.mask_phone(p.phone),
        'email', private.mask_email(private.profile_email(p.id))
      ) order by m.role, p.full_name)
      from memberships m join profiles p on p.id = m.profile_id
      where m.organization_id = p_org and m.status = 'active'
    ), '[]'::jsonb),
    'invites', coalesce((
      select jsonb_agg(jsonb_build_object(
        'invite_id', i.id, 'role', i.role, 'phone', private.mask_phone(i.phone),
        'email', private.mask_email(i.email), 'expires_at', i.expires_at
      ) order by i.created_at desc)
      from invites i
      where i.organization_id = p_org and i.accepted_at is null and i.expires_at > now()
    ), '[]'::jsonb)
  );
end;
$$;

------------------------------------------------------------------------------------------------
-- Platform settings (payment mode, UPI details)
------------------------------------------------------------------------------------------------

create table public.platform_settings (
  key text primary key check (key in ('payment_mode', 'upi')),
  value jsonb not null,
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);
comment on table public.platform_settings is
  'payment_mode: "manual" (UPI, confirmed by an admin) or "razorpay". upi: {vpa, payee}.';
alter table public.platform_settings enable row level security;
revoke all on public.platform_settings from anon, authenticated;
create trigger platform_settings_updated_at before update on public.platform_settings
  for each row execute function private.set_updated_at();

insert into public.platform_settings (key, value) values
  ('payment_mode', '"manual"'),
  ('upi', '{"vpa": null, "payee": "Baari"}');

create function private.setting(p_key text) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select value from platform_settings where key = p_key;
$$;

-- Admin: the UPI ID (VPA) clinics pay to, and the name their UPI app shows.
create function public.admin_set_upi(p_vpa text, p_payee text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_vpa text := lower(btrim(p_vpa));
  v_payee text := btrim(p_payee);
begin
  perform private.require_admin();
  if v_vpa is null or v_vpa !~ '^[a-z0-9._-]{2,64}@[a-z0-9]{2,64}$'
     or v_payee is null or char_length(v_payee) not between 2 and 50 then
    perform private.fail('invalid_input');
  end if;
  update platform_settings set value = jsonb_build_object('vpa', v_vpa, 'payee', v_payee),
                               updated_by = auth.uid()
  where key = 'upi';
  insert into audit_logs (actor_profile_id, action, entity, after)
  values (auth.uid(), 'platform.upi', 'platform_settings',
          jsonb_build_object('vpa', v_vpa, 'payee', v_payee));
end;
$$;

create function public.admin_get_settings() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform private.require_admin();
  return (select jsonb_object_agg(key, value) from platform_settings);
end;
$$;

------------------------------------------------------------------------------------------------
-- Manual (UPI) payments
------------------------------------------------------------------------------------------------

create type public.manual_payment_status as enum ('pending', 'approved', 'rejected');

create table public.manual_payments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  plan_id uuid not null references public.plans (id),
  billing_interval text not null check (billing_interval in ('monthly', 'yearly')),
  amount_paise int not null check (amount_paise > 0),
  -- UPI transaction reference (UTR, 12 digits) or the app's transaction ID.
  reference text not null check (reference ~ '^[A-Z0-9]{6,35}$'),
  status public.manual_payment_status not null default 'pending',
  submitted_by uuid not null references public.profiles (id),
  reviewed_by uuid references public.profiles (id),
  reviewed_at timestamptz,
  review_note text check (char_length(review_note) <= 200),
  payment_id uuid references public.payments (id),
  paid_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.manual_payments is
  'UPI payments reported by clinic owners; an admin approves (extends the plan) or rejects them.';
-- A UPI reference can be used for one claim only (unless that claim was rejected).
create unique index manual_payments_reference_unique on public.manual_payments (reference)
  where status <> 'rejected';
create index manual_payments_org_idx on public.manual_payments (organization_id, created_at desc);
create index manual_payments_pending_idx on public.manual_payments (created_at) where status = 'pending';
alter table public.manual_payments enable row level security;
revoke all on public.manual_payments from anon, authenticated;
create trigger manual_payments_updated_at before update on public.manual_payments
  for each row execute function private.set_updated_at();

-- Owner reports a UPI payment for a plan. The plan changes only when an admin approves it.
create function public.billing_claim_upi(p_org uuid, p_plan_code text, p_interval text, p_reference text)
returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_plan plans;
  v_ref text := upper(regexp_replace(coalesce(p_reference, ''), '[\s-]', '', 'g'));
  v_id uuid;
begin
  if not exists (
    select 1 from memberships m where m.organization_id = p_org and m.profile_id = auth.uid()
      and m.role = 'owner' and m.status = 'active'
  ) then
    perform private.fail('not_allowed');
  end if;
  if private.setting('payment_mode') #>> '{}' <> 'manual'
     or private.setting('upi') ->> 'vpa' is null then
    perform private.fail('payments_not_configured');
  end if;
  if p_interval not in ('monthly', 'yearly') or v_ref !~ '^[A-Z0-9]{6,35}$' then
    perform private.fail('invalid_input');
  end if;
  select * into v_plan from plans where code = p_plan_code and is_active and code <> 'hospital';
  if not found then
    perform private.fail('invalid_input');
  end if;
  if (select count(*) from manual_payments
      where organization_id = p_org and status = 'pending') >= 3 then
    perform private.fail('too_many_pending_payments');
  end if;
  if exists (select 1 from manual_payments where reference = v_ref and status <> 'rejected') then
    perform private.fail('payment_reference_used');
  end if;

  insert into manual_payments (organization_id, plan_id, billing_interval, amount_paise, reference,
                               submitted_by)
  values (p_org, v_plan.id, p_interval,
          case p_interval when 'yearly' then v_plan.price_paise_yearly else v_plan.price_paise_monthly end,
          v_ref, auth.uid())
  returning id into v_id;

  insert into audit_logs (actor_profile_id, organization_id, action, entity, entity_id, after)
  values (auth.uid(), p_org, 'billing.upi_claim', 'manual_payments', v_id,
          jsonb_build_object('plan', v_plan.code, 'interval', p_interval, 'reference', v_ref));
  return v_id;
end;
$$;

-- Admin: payments waiting for confirmation (or the recent history).
create function public.admin_list_manual_payments(p_status public.manual_payment_status default 'pending')
returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform private.require_admin();
  return coalesce((
    select jsonb_agg(row order by row ->> 'created_at' desc)
    from (
      select jsonb_build_object(
        'id', mp.id,
        'organization_id', mp.organization_id,
        'organization_name', o.name,
        'plan_code', p.code,
        'plan_name', p.name,
        'billing_interval', mp.billing_interval,
        'amount_paise', mp.amount_paise,
        'reference', mp.reference,
        'status', mp.status,
        'submitted_by_name', sp.full_name,
        'submitted_by_email', private.mask_email(private.profile_email(mp.submitted_by)),
        'created_at', mp.created_at,
        'reviewed_at', mp.reviewed_at,
        'review_note', mp.review_note,
        'paid_until', mp.paid_until
      ) as row
      from manual_payments mp
      join organizations o on o.id = mp.organization_id
      join plans p on p.id = mp.plan_id
      left join profiles sp on sp.id = mp.submitted_by
      where mp.status = p_status
      order by mp.created_at desc
      limit 100
    ) x
  ), '[]'::jsonb);
end;
$$;

-- Admin: approve (records the payment and extends the plan) or reject (with a reason).
-- A payment made during the trial or a paid period starts after it, so no days are lost.
create function public.admin_review_manual_payment(p_id uuid, p_approve boolean, p_note text default null)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  mp manual_payments;
  s subscriptions;
  v_start timestamptz;
  v_until timestamptz;
  v_payment uuid;
begin
  perform private.require_admin();
  select * into mp from manual_payments where id = p_id for update;
  if not found or mp.status <> 'pending' then
    perform private.fail('invalid_input');
  end if;
  if not p_approve then
    if coalesce(char_length(btrim(p_note)), 0) < 3 then
      perform private.fail('invalid_input');
    end if;
    update manual_payments set status = 'rejected', reviewed_by = auth.uid(), reviewed_at = now(),
                               review_note = btrim(p_note)
    where id = p_id;
    insert into audit_logs (actor_profile_id, organization_id, action, entity, entity_id, after)
    values (auth.uid(), mp.organization_id, 'billing.upi_reject', 'manual_payments', p_id,
            jsonb_build_object('note', btrim(p_note)));
    return jsonb_build_object('status', 'rejected');
  end if;

  select * into s from subscriptions where organization_id = mp.organization_id for update;
  if not found then
    perform private.fail('organization_not_found');
  end if;
  v_start := greatest(
    now(),
    coalesce(s.override_until, now()),
    case when s.status = 'trialing' then coalesce(s.trial_ends_at, now()) else now() end,
    case when s.status in ('active', 'past_due') then coalesce(s.current_period_end, now()) else now() end
  );
  v_until := v_start + case mp.billing_interval when 'yearly' then interval '1 year'
                                                 else interval '1 month' end;

  insert into payments (subscription_id, amount_paise, gst_paise, status, paid_at)
  values (s.id, mp.amount_paise, 0, 'captured', now())
  returning id into v_payment;

  update subscriptions
  set plan_id = mp.plan_id, billing_interval = mp.billing_interval, override_until = v_until,
      override_note = 'UPI ' || mp.reference
  where id = s.id;

  update manual_payments set status = 'approved', reviewed_by = auth.uid(), reviewed_at = now(),
                             review_note = nullif(btrim(p_note), ''), payment_id = v_payment,
                             paid_until = v_until
  where id = p_id;

  insert into audit_logs (actor_profile_id, organization_id, action, entity, entity_id, after)
  values (auth.uid(), mp.organization_id, 'billing.upi_approve', 'manual_payments', p_id,
          jsonb_build_object('paid_until', v_until, 'reference', mp.reference));
  return jsonb_build_object('status', 'approved', 'paid_until', v_until);
end;
$$;

-- Owner billing screen: adds the payment mode, UPI details and the owner's UPI claims.
create or replace function public.get_billing(p_org uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  s subscriptions;
  v_upi jsonb := private.setting('upi');
begin
  if not private.has_org_role(p_org, '{}') then
    perform private.fail('not_allowed');
  end if;
  select * into s from subscriptions where organization_id = p_org;
  return jsonb_build_object(
    'status', s.status,
    'ok', private.subscription_ok(p_org),
    'plan_code', (select code from plans where id = s.plan_id),
    'billing_interval', s.billing_interval,
    'trial_ends_at', s.trial_ends_at,
    'current_period_end', s.current_period_end,
    'override_until', s.override_until,
    'cancel_at_period_end', s.cancel_at_period_end,
    'has_razorpay', s.razorpay_subscription_id is not null,
    'pending_plan_code', (select code from plans where id = s.pending_plan_id),
    'payment_mode', coalesce(private.setting('payment_mode') #>> '{}', 'manual'),
    'upi', case when v_upi ->> 'vpa' is null then null
                else jsonb_build_object('vpa', v_upi ->> 'vpa', 'payee', v_upi ->> 'payee') end,
    'plans', (select jsonb_agg(jsonb_build_object(
                'code', p.code, 'name', p.name,
                'price_paise_monthly', p.price_paise_monthly,
                'price_paise_yearly', p.price_paise_yearly,
                'max_doctors', p.max_doctors, 'max_staff', p.max_staff,
                'included_messages', p.included_messages, 'features', p.features
              ) order by p.price_paise_monthly)
              from plans p where p.is_active and p.code <> 'hospital'),
    'payments', coalesce((select jsonb_agg(jsonb_build_object(
                  'amount_paise', pay.amount_paise, 'gst_paise', pay.gst_paise,
                  'status', pay.status, 'invoice_number', pay.invoice_number, 'paid_at', pay.paid_at
                ) order by pay.created_at desc)
                from payments pay where pay.subscription_id = s.id), '[]'::jsonb),
    'upi_claims', coalesce((select jsonb_agg(jsonb_build_object(
                    'id', mp.id, 'plan_code', p.code, 'billing_interval', mp.billing_interval,
                    'amount_paise', mp.amount_paise, 'reference', mp.reference, 'status', mp.status,
                    'review_note', mp.review_note, 'created_at', mp.created_at,
                    'paid_until', mp.paid_until
                  ) order by mp.created_at desc)
                  from (select * from manual_payments where organization_id = p_org
                        order by created_at desc limit 10) mp
                  join plans p on p.id = mp.plan_id), '[]'::jsonb)
  );
end;
$$;

------------------------------------------------------------------------------------------------
-- Admin organisation list: adds the owner's masked email (owners may have no phone now).
------------------------------------------------------------------------------------------------

create or replace function public.admin_list_organizations(p_status public.org_status default null,
                                                           p_search text default null) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform private.require_admin();
  return coalesce((
    select jsonb_agg(row order by row ->> 'created_at' desc)
    from (
      select jsonb_build_object(
        'organization_id', o.id,
        'name', o.name,
        'type', o.type,
        'status', o.status,
        'created_at', o.created_at,
        'verified_at', o.verified_at,
        'owner_name', (select p.full_name from memberships m join profiles p on p.id = m.profile_id
                       where m.organization_id = o.id and m.role = 'owner' limit 1),
        'owner_phone', (select private.mask_phone(p.phone) from memberships m
                        join profiles p on p.id = m.profile_id
                        where m.organization_id = o.id and m.role = 'owner' limit 1),
        'owner_email', (select private.mask_email(private.profile_email(m.profile_id))
                        from memberships m
                        where m.organization_id = o.id and m.role = 'owner' limit 1),
        'clinics', (select coalesce(jsonb_agg(jsonb_build_object(
                      'clinic_id', c.id, 'name', c.name, 'city', c.city, 'slug', c.slug)), '[]')
                    from clinics c where c.organization_id = o.id and c.deleted_at is null),
        'doctors', (select coalesce(jsonb_agg(jsonb_build_object(
                      'name', d.display_name, 'registration_number', d.registration_number,
                      'registration_council', d.registration_council)), '[]')
                    from doctors d join clinics c on c.id = d.clinic_id
                    where c.organization_id = o.id and d.is_active),
        'plan_code', (select p.code from subscriptions s join plans p on p.id = s.plan_id
                      where s.organization_id = o.id),
        'subscription_status', (select s.status from subscriptions s where s.organization_id = o.id),
        'trial_ends_at', (select s.trial_ends_at from subscriptions s where s.organization_id = o.id),
        'override_until', (select s.override_until from subscriptions s where s.organization_id = o.id),
        'tokens_7d', (select count(*) from tokens t join queues q on q.id = t.queue_id
                      join clinics c on c.id = q.clinic_id
                      where c.organization_id = o.id and q.date >= current_date - 7)
      ) as row
      from organizations o
      where o.deleted_at is null
        and (p_status is null or o.status = p_status)
        and (p_search is null or o.name ilike '%' || p_search || '%'
             or exists (select 1 from clinics c where c.organization_id = o.id
                        and (c.name ilike '%' || p_search || '%' or c.city ilike '%' || p_search || '%')))
      limit 200
    ) x
  ), '[]'::jsonb);
end;
$$;

------------------------------------------------------------------------------------------------
-- Admin metrics: clinics paid by UPI (confirmed, still covered) count as paying.
------------------------------------------------------------------------------------------------

create or replace function public.admin_metrics() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform private.require_admin();
  return jsonb_build_object(
    'organizations', (select jsonb_object_agg(status, n) from (
                        select status, count(*) as n from organizations where deleted_at is null
                        group by status) x),
    'subscriptions', (select jsonb_object_agg(status, n) from (
                        select status, count(*) as n from subscriptions group by status) x),
    'paying', (select count(*) from subscriptions s
               where s.status in ('active', 'past_due')
                  or (s.override_until > now() and exists (
                        select 1 from manual_payments mp
                        where mp.organization_id = s.organization_id and mp.status = 'approved'))),
    'mrr_paise', (select coalesce(sum(case when s.billing_interval = 'yearly'
                                            then p.price_paise_yearly / 12
                                            else p.price_paise_monthly end), 0)
                  from subscriptions s join plans p on p.id = s.plan_id
                  where s.status in ('active', 'past_due')
                     or (s.override_until > now() and exists (
                           select 1 from manual_payments mp
                           where mp.organization_id = s.organization_id and mp.status = 'approved'))),
    'pending_upi_payments', (select count(*) from manual_payments where status = 'pending'),
    'tokens_today', (select count(*) from tokens t join queues q on q.id = t.queue_id
                     where q.date = current_date),
    'tokens_7d', (select count(*) from tokens t join queues q on q.id = t.queue_id
                  where q.date >= current_date - 7),
    'active_clinics_7d', (select count(distinct q.clinic_id) from queues q
                          where q.date >= current_date - 7 and q.last_token_no > 0),
    'notifications_24h', (select jsonb_object_agg(status, n) from (
                            select status, count(*) as n from notification_outbox
                            where created_at > now() - interval '24 hours' group by status) x)
  );
end;
$$;

------------------------------------------------------------------------------------------------
-- Grants
------------------------------------------------------------------------------------------------

revoke all on function private.my_email(), private.mask_email(text), private.profile_email(uuid),
  private.setting(text)
  from public, anon, authenticated;
revoke all on function
  public.invite_member_by_email(uuid, text, public.member_role),
  public.admin_set_upi(text, text), public.admin_get_settings(),
  public.billing_claim_upi(uuid, text, text, text),
  public.admin_list_manual_payments(public.manual_payment_status),
  public.admin_review_manual_payment(uuid, boolean, text)
  from public, anon, authenticated;
grant execute on function
  public.invite_member_by_email(uuid, text, public.member_role),
  public.admin_set_upi(text, text), public.admin_get_settings(),
  public.billing_claim_upi(uuid, text, text, text),
  public.admin_list_manual_payments(public.manual_payment_status),
  public.admin_review_manual_payment(uuid, boolean, text)
  to authenticated;
