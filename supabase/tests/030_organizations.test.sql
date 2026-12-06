begin;
select plan(16);

select tests.set('owner', tests.create_user('+919811111111')::text);
select tests.set('recep', tests.create_user('+919822222222')::text);
select tests.set('stranger', tests.create_user('+919833333333')::text);
select tests.setup_clinic('c1', tests.uuid('owner'), p_activate => false);

-- Registration
select is((select role::text from public.memberships
           where organization_id = tests.uuid('c1_org') and profile_id = tests.uuid('owner')),
          'owner', 'the registering user becomes the owner');
select is((select s.status::text || ':' || p.code from public.subscriptions s join public.plans p on p.id = s.plan_id
           where s.organization_id = tests.uuid('c1_org')),
          'trialing:clinic', 'a new organisation starts a trial on the Clinic plan');
select ok((select trial_ends_at between now() + interval '29 days' and now() + interval '31 days'
           from public.subscriptions where organization_id = tests.uuid('c1_org')),
          'the trial lasts 30 days');
select is((select status::text from public.organizations where id = tests.uuid('c1_org')),
          'pending_verification', 'new organisations wait for verification');
select is((select count(*)::int from public.clinic_secrets where clinic_id = tests.uuid('c1_clinic')), 1,
          'each clinic gets a desk QR code');

-- Visibility before/after verification
select tests.login_anon();
select is((select count(*)::int from public.clinics where id = tests.uuid('c1_clinic')), 0,
          'unverified clinics are hidden from the public');
select tests.logout();
update public.organizations set status = 'active' where id = tests.uuid('c1_org');
select tests.login_anon();
select is((select count(*)::int from public.clinics where id = tests.uuid('c1_clinic')), 1,
          'verified clinics are public');
select is((select count(*)::int from public.doctor_sessions where doctor_id = tests.uuid('c1_doctor')), 1,
          'their sessions are public too');

-- Only platform admins verify
select tests.login_as(tests.uuid('owner'));
select throws_ok(format($$ select public.set_organization_status(%L, 'active') $$, tests.get('c1_org')),
                 'P0001', 'not_allowed', 'owners cannot verify their own organisation');
select throws_ok(format($$ update public.organizations set status = 'active' where id = %L $$, tests.get('c1_org')),
                 '42501', null, 'nor change the status directly');

-- Invites
select ok(public.invite_member(tests.uuid('c1_org'), '+919822222222', 'receptionist') is not null,
          'owners can invite a receptionist');
select tests.login_as(tests.uuid('stranger'));
select throws_ok(format($$ select public.invite_member(%L, '+919844444444', 'receptionist') $$, tests.get('c1_org')),
                 'P0001', 'not_allowed', 'non-owners cannot invite');
select tests.login_as(tests.uuid('recep'));
select is(public.accept_my_invites(), 1, 'the invited person accepts on sign-in');
select ok(private.is_clinic_staff(tests.uuid('c1_clinic')), 'and becomes staff of the clinic');

-- Plan limits (Clinic plan: 3 doctors, 5 staff)
select tests.logout();
insert into public.doctors (clinic_id, display_name)
select tests.uuid('c1_clinic'), 'Dr. Extra ' || i from generate_series(1, 2) i;
select throws_ok(format($$ insert into public.doctors (clinic_id, display_name) values (%L, 'Dr. Four') $$,
                        tests.get('c1_clinic')),
                 'P0001', 'doctor_limit_reached', 'the plan''s doctor limit is enforced');
-- Starter plan: 2 staff. 'recep' is the first; add a second, then a third must fail.
update public.subscriptions set plan_id = (select id from public.plans where code = 'starter')
where organization_id = tests.uuid('c1_org');
insert into public.memberships (organization_id, profile_id, role)
values (tests.uuid('c1_org'), tests.uuid('stranger'), 'receptionist');
select tests.set('third', tests.create_user('+919855555555')::text);
select throws_ok(
  format($$ insert into public.memberships (organization_id, profile_id, role) values (%L, %L, 'receptionist') $$,
         tests.get('c1_org'), tests.get('third')),
  'P0001', 'staff_limit_reached', 'the plan''s staff limit is enforced');

select * from finish();
rollback;
