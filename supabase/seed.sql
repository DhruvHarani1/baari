-- Local development data (never runs in production). Sign in with OTP 123456:
--   +91 99999 00001  Dr. Sharma: clinic owner + doctor
--   +91 99999 00002  Receptionist
--   +91 99999 00003  Patient (with a family member)
--   +91 99999 00009  Baari platform admin (web: /admin)

insert into auth.users (id, instance_id, aud, role, phone, phone_confirmed_at, email, email_confirmed_at,
  created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change, phone_change,
  phone_change_token, email_change_token_current, reauthentication_token,
  raw_app_meta_data, raw_user_meta_data)
select id::uuid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', phone, now(),
  email, now(), now(), now(),
  '', '', '', '', '', '', '', '', '{"provider":"phone","providers":["phone","email"]}', '{}'
from (values
  -- Local logins: phone OTP 123456 (config.jsonc test_otp) or email code from Mailpit (:54324).
  ('11111111-1111-1111-1111-111111111111', '919999900001', 'doctor@demo.baari.test'),
  ('22222222-2222-2222-2222-222222222222', '919999900002', 'reception@demo.baari.test'),
  ('33333333-3333-3333-3333-333333333333', '919999900003', 'patient@demo.baari.test'),
  ('66666666-6666-6666-6666-666666666666', '919999900006', 'neha@demo.baari.test'),
  ('99999999-9999-9999-9999-999999999999', '919999900009', 'admin@demo.baari.test')
) as u(id, phone, email);

update public.profiles set full_name = 'Dr. Anil Sharma' where id = '11111111-1111-1111-1111-111111111111';
update public.profiles set full_name = 'Pooja (Reception)' where id = '22222222-2222-2222-2222-222222222222';
update public.profiles set full_name = 'Ravi Kumar' where id = '33333333-3333-3333-3333-333333333333';
update public.profiles set full_name = 'Dr. Neha Gupta' where id = '66666666-6666-6666-6666-666666666666';
update public.profiles set full_name = 'Baari Admin', is_platform_admin = true
where id = '99999999-9999-9999-9999-999999999999';

insert into public.organizations (id, name, type, status, created_by, verified_at)
values ('aaaaaaaa-0000-0000-0000-000000000001', 'Sharma Clinic (Demo)', 'clinic', 'active',
        '11111111-1111-1111-1111-111111111111', now());
insert into public.subscriptions (organization_id, plan_id, status, trial_ends_at)
select 'aaaaaaaa-0000-0000-0000-000000000001', id, 'trialing', now() + interval '30 days'
from public.plans where code = 'clinic';
insert into public.clinics (id, organization_id, name, address_line, city, state, pincode, phone, slug)
values ('cccccccc-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001',
        'Sharma Clinic (Demo)', '12 MG Road', 'Pune', 'Maharashtra', '411001', '+919999900001', 'sharma-demo');
insert into public.clinic_secrets (clinic_id, desk_qr_code)
values ('cccccccc-0000-0000-0000-000000000001', 'DEMODESK01');
insert into public.memberships (organization_id, profile_id, role) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'owner'),
  ('aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'receptionist');
insert into public.doctors (id, clinic_id, profile_id, display_name, speciality, qualification,
                            registration_number, registration_council, verified_at)
values ('dddddddd-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000001',
        '11111111-1111-1111-1111-111111111111', 'Dr. Anil Sharma', 'General Physician', 'MBBS, MD',
        'MMC-123456', 'Maharashtra Medical Council', now());

-- Morning and evening OPD every day, plus an all-day session so local testing works at any hour.
insert into public.doctor_sessions (doctor_id, weekday, name, start_time, end_time, max_tokens)
select 'dddddddd-0000-0000-0000-000000000001', d, s.name, s.st::time, s.et::time, s.mx
from generate_series(0, 6) d
cross join (values ('Morning OPD', '09:00', '13:00', 40),
                   ('Evening OPD', '17:00', '21:00', 40),
                   ('Local test (all day)', '00:00', '23:59:59', 200)) as s(name, st, et, mx);

insert into public.patient_people (owner_profile_id, full_name, relation, year_of_birth) values
  ('33333333-3333-3333-3333-333333333333', 'Ravi Kumar', 'self', 1990),
  ('33333333-3333-3333-3333-333333333333', 'Kamla Devi', 'parent', 1958);

insert into public.display_screens (clinic_id, name, secret_code)
values ('cccccccc-0000-0000-0000-000000000001', 'Waiting room TV', 'DEMOTV000001');

-- A second clinic waiting for verification, for the admin panel.
insert into public.organizations (id, name, type, status, created_by)
values ('aaaaaaaa-0000-0000-0000-000000000002', 'Gupta Eye Care (Demo)', 'clinic', 'pending_verification',
        '66666666-6666-6666-6666-666666666666');
insert into public.subscriptions (organization_id, plan_id, status, trial_ends_at)
select 'aaaaaaaa-0000-0000-0000-000000000002', id, 'trialing', now() + interval '30 days'
from public.plans where code = 'clinic';
insert into public.clinics (id, organization_id, name, city, pincode, slug)
values ('cccccccc-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000002',
        'Gupta Eye Care (Demo)', 'Nagpur', '440001', 'gupta-demo');
insert into public.memberships (organization_id, profile_id, role)
values ('aaaaaaaa-0000-0000-0000-000000000002', '66666666-6666-6666-6666-666666666666', 'owner');
insert into public.doctors (clinic_id, display_name, speciality, registration_number, registration_council)
values ('cccccccc-0000-0000-0000-000000000002', 'Dr. Neha Gupta', 'Ophthalmologist', 'MMC-654321',
        'Maharashtra Medical Council');
