-- Phase 4: Razorpay subscriptions (docs/PLAN.md §12.1) and the platform admin panel (§3.5).
-- Edge Functions talk to Razorpay; every database change they cause goes through these functions.

------------------------------------------------------------------------------------------------
-- Schema
------------------------------------------------------------------------------------------------

alter table public.subscriptions
  add column billing_interval text not null default 'monthly'
    check (billing_interval in ('monthly', 'yearly')),
  add column pending_plan_id uuid references public.plans (id),
  add column pending_interval text check (pending_interval in ('monthly', 'yearly')),
  add column cancel_at_period_end boolean not null default false,
  add column override_note text check (char_length(override_note) <= 300);

-- Every Razorpay webhook we processed (Razorpay retries; each event is applied once).
create table public.billing_events (
  id text primary key,
  event text not null,
  razorpay_subscription_id text,
  received_at timestamptz not null default now()
);
alter table public.billing_events enable row level security;
revoke all on public.billing_events from anon, authenticated;

-- GST invoices need gap-free numbers per financial year: BAARI/2026-27/000001.
create table public.invoice_counters (
  financial_year text primary key,
  last_no int not null default 0
);
alter table public.invoice_counters enable row level security;
revoke all on public.invoice_counters from anon, authenticated;

create function private.next_invoice_number(p_at timestamptz) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  local_date date := (p_at at time zone 'Asia/Kolkata')::date;
  fy_start int := extract(year from local_date)::int - case when extract(month from local_date) < 4 then 1 else 0 end;
  fy text := fy_start || '-' || lpad(((fy_start + 1) % 100)::text, 2, '0');
  n int;
begin
  insert into invoice_counters (financial_year, last_no) values (fy, 1)
  on conflict (financial_year) do update set last_no = invoice_counters.last_no + 1
  returning last_no into n;
  return 'BAARI/' || fy || '/' || lpad(n::text, 6, '0');
end;
$$;

------------------------------------------------------------------------------------------------
-- Owner-facing billing
------------------------------------------------------------------------------------------------

-- Plan, status and payments for the owner's billing screen.
create function public.get_billing(p_org uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  s subscriptions;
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
                from payments pay where pay.subscription_id = s.id), '[]'::jsonb)
  );
end;
$$;

-- Called by the "billing" Edge Function with the owner's own login: checks ownership and remembers
-- which plan they are buying. Returns what the function needs to create or reuse a Razorpay
-- subscription.
create function public.billing_prepare(p_org uuid, p_plan_code text, p_interval text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_plan plans;
  s subscriptions;
begin
  if not private.has_org_role(p_org, '{}') or not exists (
    select 1 from memberships m where m.organization_id = p_org and m.profile_id = auth.uid()
      and m.role = 'owner' and m.status = 'active'
  ) then
    perform private.fail('not_allowed');
  end if;
  if p_interval not in ('monthly', 'yearly') then
    perform private.fail('invalid_input');
  end if;
  select * into v_plan from plans where code = p_plan_code and is_active and code <> 'hospital';
  if not found then
    perform private.fail('invalid_input');
  end if;
  update subscriptions set pending_plan_id = v_plan.id, pending_interval = p_interval
  where organization_id = p_org
  returning * into s;
  return jsonb_build_object(
    'organization_id', p_org,
    'plan_code', v_plan.code,
    'interval', p_interval,
    'status', s.status,
    'razorpay_subscription_id', s.razorpay_subscription_id,
    'same_plan', s.plan_id = v_plan.id and s.billing_interval = p_interval
  );
end;
$$;

------------------------------------------------------------------------------------------------
-- Service role only (Edge Functions)
------------------------------------------------------------------------------------------------

create function public.billing_attach_subscription(p_org uuid, p_razorpay_subscription_id text)
returns void
language sql security definer set search_path = public, pg_temp as $$
  update subscriptions set razorpay_subscription_id = p_razorpay_subscription_id,
                           cancel_at_period_end = false
  where organization_id = p_org;
$$;

-- Apply one Razorpay webhook. p_subscription is payload.subscription.entity, p_payment is
-- payload.payment.entity (only on subscription.charged). Returns false if already processed.
create function public.billing_apply_event(
  p_event_id text, p_event text, p_subscription jsonb, p_payment jsonb default null
) returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  s subscriptions;
  v_rzp_id text := p_subscription ->> 'id';
  v_amount int;
  v_paid_at timestamptz;
  before_status subscription_status;
begin
  insert into billing_events (id, event, razorpay_subscription_id)
  values (p_event_id, p_event, v_rzp_id)
  on conflict (id) do nothing;
  if not found then
    return false;
  end if;

  select * into s from subscriptions where razorpay_subscription_id = v_rzp_id for update;
  if not found then
    -- Fall back to the organisation id we put in the subscription's notes.
    select * into s from subscriptions
    where organization_id = nullif(p_subscription -> 'notes' ->> 'organization_id', '')::uuid
    for update;
    if not found then
      return true; -- not ours (or deleted); recorded so Razorpay stops retrying
    end if;
    update subscriptions set razorpay_subscription_id = v_rzp_id where id = s.id;
  end if;
  before_status := s.status;

  if p_event in ('subscription.activated', 'subscription.charged', 'subscription.resumed') then
    update subscriptions set
      status = 'active',
      plan_id = coalesce(pending_plan_id, plan_id),
      billing_interval = coalesce(pending_interval, billing_interval),
      pending_plan_id = null,
      pending_interval = null,
      current_period_start = coalesce(to_timestamp((p_subscription ->> 'current_start')::bigint),
                                      current_period_start),
      current_period_end = coalesce(to_timestamp((p_subscription ->> 'current_end')::bigint),
                                    current_period_end)
    where id = s.id;
  elsif p_event = 'subscription.pending' then
    update subscriptions set status = 'past_due' where id = s.id;
  elsif p_event = 'subscription.halted' then
    update subscriptions set status = 'halted' where id = s.id;
  elsif p_event in ('subscription.cancelled', 'subscription.completed') then
    update subscriptions set status = 'cancelled', cancel_at_period_end = false where id = s.id;
  end if;

  if p_event = 'subscription.charged' and p_payment is not null
     and p_payment ->> 'status' = 'captured' then
    v_amount := (p_payment ->> 'amount')::int;
    v_paid_at := coalesce(to_timestamp((p_payment ->> 'created_at')::bigint), now());
    insert into payments (subscription_id, razorpay_payment_id, amount_paise, gst_paise, status,
                          invoice_number, paid_at)
    values (s.id, p_payment ->> 'id', v_amount,
            v_amount - round(v_amount / 1.18)::int, -- prices are charged GST-inclusive (18%)
            'captured', private.next_invoice_number(v_paid_at), v_paid_at)
    on conflict (razorpay_payment_id) do nothing;
  end if;

  insert into audit_logs (organization_id, action, entity, entity_id, before, after)
  values (s.organization_id, 'billing.' || p_event, 'subscriptions', s.id,
          jsonb_build_object('status', before_status),
          jsonb_build_object('status', (select status from subscriptions where id = s.id)));
  return true;
end;
$$;

create function public.billing_mark_cancelling(p_org uuid) returns void
language sql security definer set search_path = public, pg_temp as $$
  update subscriptions set cancel_at_period_end = true where organization_id = p_org;
$$;

------------------------------------------------------------------------------------------------
-- Platform admin (you): verification, overrides, support view, metrics
------------------------------------------------------------------------------------------------

create function private.require_admin() returns void
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not private.is_platform_admin() then
    perform private.fail('not_allowed');
  end if;
end;
$$;

create function public.admin_list_organizations(p_status public.org_status default null,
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

-- Free months, offline payment or a plan change by hand. p_until null = remove the override.
create function public.admin_override_subscription(p_org uuid, p_plan_code text,
                                                   p_until timestamptz, p_note text)
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  before_row jsonb;
  v_plan plans;
begin
  perform private.require_admin();
  select * into v_plan from plans where code = p_plan_code;
  if not found or coalesce(char_length(btrim(p_note)), 0) < 3 then
    perform private.fail('invalid_input');
  end if;
  select to_jsonb(s) into before_row from subscriptions s where organization_id = p_org for update;
  if before_row is null then
    perform private.fail('organization_not_found');
  end if;
  update subscriptions set plan_id = v_plan.id, override_until = p_until, override_note = p_note
  where organization_id = p_org;
  insert into audit_logs (actor_profile_id, organization_id, action, entity, entity_id, before, after)
  values (auth.uid(), p_org, 'subscription.override', 'subscriptions', (before_row ->> 'id')::uuid,
          before_row - 'razorpay_subscription_id',
          jsonb_build_object('plan', p_plan_code, 'override_until', p_until, 'note', p_note));
end;
$$;

-- Support view: what a clinic's queues look like today. Token numbers and states only, no names.
create function public.admin_clinic_overview(p_clinic uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform private.require_admin();
  return (
    select jsonb_build_object(
      'clinic_id', c.id, 'name', c.name, 'slug', c.slug, 'city', c.city,
      'local_time', private.clinic_local_now(c.id),
      'queues', coalesce((
        select jsonb_agg(jsonb_build_object(
          'doctor', d.display_name,
          'session', s.name,
          'state', private.queue_state(q.id),
          'counts', (select jsonb_object_agg(x.status, x.n) from (
                       select t.status, count(*) as n from tokens t where t.queue_id = q.id
                       group by t.status) x),
          'last_events', (select coalesce(jsonb_agg(jsonb_build_object(
                            'type', e.type, 'at', e.created_at, 'token_no', t.token_no)
                            order by e.created_at desc), '[]')
                          from (select * from token_events e2 where e2.queue_id = q.id
                                order by e2.created_at desc limit 10) e
                          join tokens t on t.id = e.token_id)
        ) order by s.start_time)
        from queues q join doctor_sessions s on s.id = q.doctor_session_id
        join doctors d on d.id = q.doctor_id
        where q.clinic_id = c.id and q.date = private.clinic_local_now(c.id)::date
      ), '[]'::jsonb),
      'notifications_24h', (
        select jsonb_object_agg(x.status, x.n) from (
          select o.status, count(*) as n from notification_outbox o
          where o.created_at > now() - interval '24 hours'
            and (o.payload ->> 'queue_id')::uuid in (select id from queues where clinic_id = c.id)
          group by o.status) x)
    )
    from clinics c where c.id = p_clinic
  );
end;
$$;

create function public.admin_metrics() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform private.require_admin();
  return jsonb_build_object(
    'organizations', (select jsonb_object_agg(status, n) from (
                        select status, count(*) as n from organizations where deleted_at is null
                        group by status) x),
    'subscriptions', (select jsonb_object_agg(status, n) from (
                        select status, count(*) as n from subscriptions group by status) x),
    'paying', (select count(*) from subscriptions where status in ('active', 'past_due')),
    'mrr_paise', (select coalesce(sum(case when s.billing_interval = 'yearly'
                                            then p.price_paise_yearly / 12
                                            else p.price_paise_monthly end), 0)
                  from subscriptions s join plans p on p.id = s.plan_id
                  where s.status in ('active', 'past_due')),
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

revoke all on function private.next_invoice_number(timestamptz), private.require_admin()
  from public, anon, authenticated;
revoke all on function
  public.get_billing(uuid), public.billing_prepare(uuid, text, text),
  public.billing_attach_subscription(uuid, text), public.billing_apply_event(text, text, jsonb, jsonb),
  public.billing_mark_cancelling(uuid),
  public.admin_list_organizations(public.org_status, text),
  public.admin_override_subscription(uuid, text, timestamptz, text),
  public.admin_clinic_overview(uuid), public.admin_metrics()
  from public, anon, authenticated;

grant execute on function
  public.get_billing(uuid), public.billing_prepare(uuid, text, text),
  public.admin_list_organizations(public.org_status, text),
  public.admin_override_subscription(uuid, text, timestamptz, text),
  public.admin_clinic_overview(uuid), public.admin_metrics()
  to authenticated;
grant execute on function
  public.billing_attach_subscription(uuid, text), public.billing_apply_event(text, text, jsonb, jsonb),
  public.billing_mark_cancelling(uuid)
  to service_role;
