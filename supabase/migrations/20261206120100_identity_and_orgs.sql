-- Baari schema, part 2: people, organisations, clinics, doctors, schedules.

------------------------------------------------------------------------------------------------
-- Identity
------------------------------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  phone text unique check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  full_name text check (char_length(full_name) between 1 and 100),
  preferred_language text not null default 'en' check (preferred_language in ('en', 'hi')),
  is_platform_admin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
comment on table public.profiles is 'One row per signed-in user (patient, staff, or both).';

-- People a patient books for: themself and family members.
create table public.patient_people (
  id uuid primary key default gen_random_uuid(),
  owner_profile_id uuid not null references public.profiles (id) on delete cascade,
  full_name text not null check (char_length(btrim(full_name)) between 1 and 100),
  relation public.relation_type not null default 'self',
  year_of_birth smallint check (year_of_birth between 1900 and 2100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index patient_people_owner_idx on public.patient_people (owner_profile_id)
  where deleted_at is null;

create table public.devices (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  platform text not null check (platform in ('android', 'ios', 'web')),
  push_token text not null unique check (char_length(push_token) <= 4096),
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index devices_profile_idx on public.devices (profile_id);

create table public.notification_preferences (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  default_thresholds int[] not null default '{5,3,1}'
    check (cardinality(default_thresholds) <= 5 and 0 < all (default_thresholds)),
  push_enabled boolean not null default true,
  whatsapp_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Every new auth user gets a profile. Supabase stores phones without '+'.
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into public.profiles (id, phone)
  values (new.id, case when coalesce(new.phone, '') = '' then null else '+' || ltrim(new.phone, '+') end)
  on conflict (id) do nothing;
  return new;
end;
$$;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

------------------------------------------------------------------------------------------------
-- Organisations and clinics
------------------------------------------------------------------------------------------------
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  type public.org_type not null default 'clinic',
  status public.org_status not null default 'pending_verification',
  gstin text check (gstin ~ '^[0-9]{2}[A-Z0-9]{13}$'),
  billing_email text check (billing_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  verified_at timestamptz,
  verified_by uuid references public.profiles (id),
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.clinics (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 120),
  address_line text check (char_length(address_line) <= 300),
  city text check (char_length(city) <= 80),
  state text check (char_length(state) <= 80),
  pincode text check (pincode ~ '^[1-9][0-9]{5}$'),
  lat numeric(9, 6) check (lat between -90 and 90),
  lng numeric(9, 6) check (lng between -180 and 180),
  phone text check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  timezone text not null default 'Asia/Kolkata',
  slug text not null unique default lower(private.random_code(8)),
  settings jsonb not null default '{}'::jsonb check (jsonb_typeof(settings) = 'object'),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index clinics_org_idx on public.clinics (organization_id);

-- Secrets of a clinic that only its staff may see (desk QR code for patient check-in).
create table public.clinic_secrets (
  clinic_id uuid primary key references public.clinics (id) on delete cascade,
  desk_qr_code text not null unique default private.random_code(10),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  role public.member_role not null,
  status public.membership_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, profile_id)
);
create index memberships_profile_idx on public.memberships (profile_id) where status = 'active';

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  phone text not null check (phone ~ '^\+91[6-9][0-9]{9}$'),
  role public.member_role not null check (role in ('doctor', 'receptionist')),
  invited_by uuid not null references public.profiles (id),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index invites_open_unique on public.invites (organization_id, phone)
  where accepted_at is null;

create table public.doctors (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics (id) on delete cascade,
  profile_id uuid references public.profiles (id) on delete set null,
  display_name text not null check (char_length(btrim(display_name)) between 2 and 100),
  speciality text check (char_length(speciality) <= 100),
  qualification text check (char_length(qualification) <= 200),
  registration_number text check (char_length(registration_number) <= 50),
  registration_council text check (char_length(registration_council) <= 100),
  verified_at timestamptz,
  avg_consult_minutes numeric(5, 2) not null default 7 check (avg_consult_minutes between 1 and 60),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index doctors_clinic_idx on public.doctors (clinic_id);

------------------------------------------------------------------------------------------------
-- Schedules
------------------------------------------------------------------------------------------------
create table public.doctor_sessions (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null references public.doctors (id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6), -- 0 = Sunday (Postgres dow)
  name text not null default 'OPD' check (char_length(btrim(name)) between 1 and 60),
  start_time time not null,
  end_time time not null,
  max_tokens int not null default 50 check (max_tokens between 1 and 500),
  booking_opens_minutes_before int not null default 120
    check (booking_opens_minutes_before between 0 and 1440),
  allow_remote_booking boolean not null default true,
  calling_mode public.calling_mode not null default 'arrived_only',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_time > start_time)
);
create index doctor_sessions_doctor_idx on public.doctor_sessions (doctor_id, weekday);

create table public.schedule_exceptions (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null references public.doctors (id) on delete cascade,
  date date not null,
  session_id uuid references public.doctor_sessions (id) on delete cascade, -- null = whole day
  type public.exception_type not null default 'closed',
  start_time time,
  end_time time,
  note text check (char_length(note) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (type = 'closed' or (start_time is not null and end_time is not null and end_time > start_time))
);
create index schedule_exceptions_lookup_idx on public.schedule_exceptions (doctor_id, date);
