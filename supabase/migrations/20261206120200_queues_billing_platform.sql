-- Baari schema, part 3: queues and tokens, notifications, billing, platform.

------------------------------------------------------------------------------------------------
-- Queues and tokens (docs/PLAN.md §8.3). Changed ONLY through the functions in
-- 20261206120400_queue_functions.sql; clients have no write access.
------------------------------------------------------------------------------------------------
create table public.queues (
  id uuid primary key default gen_random_uuid(),
  doctor_session_id uuid not null references public.doctor_sessions (id) on delete cascade,
  doctor_id uuid not null references public.doctors (id) on delete cascade,
  clinic_id uuid not null references public.clinics (id) on delete cascade,
  date date not null,
  status public.queue_status not null default 'open',
  paused_message text check (char_length(paused_message) <= 200),
  last_token_no int not null default 0 check (last_token_no >= 0),
  current_token_id uuid,
  current_token_no int,
  version bigint not null default 0,
  bookings_closed boolean not null default false,
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (doctor_session_id, date)
);
create index queues_clinic_date_idx on public.queues (clinic_id, date);

create table public.tokens (
  id uuid primary key default gen_random_uuid(),
  queue_id uuid not null references public.queues (id) on delete cascade,
  token_no int not null check (token_no > 0),
  patient_person_id uuid references public.patient_people (id) on delete set null,
  booked_by_profile_id uuid references public.profiles (id) on delete set null,
  walkin_name text check (char_length(btrim(walkin_name)) between 1 and 100),
  walkin_phone text check (walkin_phone ~ '^\+91[6-9][0-9]{9}$'),
  source public.token_source not null,
  status public.token_status not null default 'booked',
  is_priority boolean not null default false,
  sort_key numeric not null,
  public_code text not null unique default private.random_code(8),
  notify_thresholds int[] not null default '{5,3,1}',
  request_id uuid unique,
  arrived_at timestamptz,
  called_at timestamptz,
  done_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (queue_id, token_no),
  check (patient_person_id is not null or walkin_name is not null or source <> 'walkin')
);
-- One active token per person per queue.
create unique index tokens_one_active_per_person on public.tokens (queue_id, patient_person_id)
  where status in ('booked', 'arrived', 'called') and patient_person_id is not null;
create index tokens_queue_order_idx on public.tokens (queue_id, status, sort_key);
create index tokens_booked_by_idx on public.tokens (booked_by_profile_id, created_at desc);

alter table public.queues
  add constraint queues_current_token_fk
  foreign key (current_token_id) references public.tokens (id) on delete set null;

-- Every state change, with who did it. Used for undo, audit and reports.
create table public.token_events (
  id bigint generated always as identity primary key,
  token_id uuid not null references public.tokens (id) on delete cascade,
  queue_id uuid not null references public.queues (id) on delete cascade,
  action_id uuid not null,
  type public.token_event_type not null,
  from_status public.token_status,
  to_status public.token_status,
  actor_profile_id uuid references public.profiles (id) on delete set null,
  undoable boolean not null default false,
  undone_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index token_events_queue_idx on public.token_events (queue_id, id desc);
create index token_events_token_idx on public.token_events (token_id);

-- Idempotency: a retried request (same request_id) returns the first result instead of acting twice.
create table public.queue_action_requests (
  request_id uuid primary key,
  queue_id uuid references public.queues (id) on delete cascade,
  actor_profile_id uuid references public.profiles (id) on delete set null,
  result jsonb not null,
  created_at timestamptz not null default now()
);

------------------------------------------------------------------------------------------------
-- Notifications (outbox pattern, docs/PLAN.md §8.2)
------------------------------------------------------------------------------------------------
create table public.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles (id) on delete cascade,
  phone text check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  channel public.notification_channel not null,
  template text not null check (
    template in ('n_away', 'your_turn', 'skipped', 'walkin_link', 'session_cancelled')
  ),
  payload jsonb not null default '{}'::jsonb,
  dedupe_key text not null unique,
  status public.notification_status not null default 'pending',
  attempts int not null default 0,
  next_attempt_at timestamptz not null default now(),
  sent_at timestamptz,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (profile_id is not null or phone is not null)
);
create index notification_outbox_pending_idx on public.notification_outbox (next_attempt_at)
  where status = 'pending';

------------------------------------------------------------------------------------------------
-- Billing (docs/PLAN.md §12.1). Money is integer paise.
------------------------------------------------------------------------------------------------
create table public.plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  price_paise_monthly int not null check (price_paise_monthly >= 0),
  price_paise_yearly int not null check (price_paise_yearly >= 0),
  max_doctors int not null check (max_doctors > 0),
  max_staff int not null check (max_staff >= 0),
  included_messages int not null default 0 check (included_messages >= 0),
  features jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.plans
  (code, name, price_paise_monthly, price_paise_yearly, max_doctors, max_staff, included_messages, features)
values
  ('starter', 'Starter', 49900, 499900, 1, 2, 100, '{"tv_display": false, "reports": false}'),
  ('clinic', 'Clinic', 99900, 999900, 3, 5, 500, '{"tv_display": true, "reports": true}'),
  ('hospital', 'Hospital', 299900, 2999900, 50, 100, 5000,
   '{"tv_display": true, "reports": true, "branding": true}');

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null unique references public.organizations (id) on delete cascade,
  plan_id uuid not null references public.plans (id),
  status public.subscription_status not null default 'trialing',
  trial_ends_at timestamptz,
  current_period_start timestamptz,
  current_period_end timestamptz,
  razorpay_subscription_id text unique,
  override_until timestamptz, -- manual free months / offline payment
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.subscriptions (id) on delete cascade,
  razorpay_payment_id text unique,
  amount_paise int not null check (amount_paise >= 0),
  gst_paise int not null default 0 check (gst_paise >= 0),
  status public.payment_status not null,
  invoice_number text unique,
  invoice_url text,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.message_usage (
  organization_id uuid not null references public.organizations (id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  sms_count int not null default 0,
  whatsapp_count int not null default 0,
  primary key (organization_id, month)
);

------------------------------------------------------------------------------------------------
-- Platform
------------------------------------------------------------------------------------------------
create table public.display_screens (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics (id) on delete cascade,
  name text not null default 'Waiting room' check (char_length(name) <= 60),
  secret_code text not null unique default private.random_code(12),
  doctor_ids uuid[] not null default '{}',
  voice_enabled boolean not null default false,
  language text not null default 'en' check (language in ('en', 'hi')),
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_profile_id uuid references public.profiles (id) on delete set null,
  organization_id uuid references public.organizations (id) on delete set null,
  action text not null,
  entity text not null,
  entity_id uuid,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_org_idx on public.audit_logs (organization_id, created_at desc);

create table public.daily_doctor_stats (
  doctor_id uuid not null references public.doctors (id) on delete cascade,
  date date not null,
  tokens_total int not null default 0,
  seen int not null default 0,
  no_shows int not null default 0,
  cancelled int not null default 0,
  avg_wait_minutes numeric(6, 2),
  avg_consult_minutes numeric(6, 2),
  primary key (doctor_id, date)
);

------------------------------------------------------------------------------------------------
-- updated_at triggers
------------------------------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles', 'patient_people', 'devices', 'notification_preferences', 'organizations', 'clinics',
    'clinic_secrets', 'memberships', 'doctors', 'doctor_sessions', 'schedule_exceptions', 'queues',
    'tokens', 'notification_outbox', 'plans', 'subscriptions', 'payments', 'display_screens'
  ] loop
    execute format(
      'create trigger set_updated_at before update on public.%I
         for each row execute function private.set_updated_at()', t);
  end loop;
end;
$$;
