begin;
select plan(36);

-- Email sign-in users (confirmed or not), like Supabase Auth creates them.
create function tests.create_email_user(p_email text, p_confirmed boolean default true) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := gen_random_uuid();
begin
  insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at)
  values (uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
          p_email, case when p_confirmed then now() end, now(), now());
  return uid;
end;
$$;

select tests.set('owner', tests.create_email_user('owner@clinic.test')::text);
select tests.set('doc', tests.create_email_user('Dr.Mehta@Clinic.test')::text);
select tests.set('unconfirmed', tests.create_email_user('late@clinic.test', false)::text);
select tests.set('admin', tests.create_email_user('founder@baari.test')::text);
update public.profiles set is_platform_admin = true where id = tests.uuid('admin');
select tests.setup_clinic('e1', tests.uuid('owner'));

select is((select phone from public.profiles where id = tests.uuid('owner')), null,
          'email users get a profile without a phone');

-- Invites by email
select tests.login_as(tests.uuid('owner'));
select isnt(public.invite_member_by_email(tests.uuid('e1_org'), '  DR.MEHTA@clinic.test ', 'doctor'), null,
            'the owner can invite a doctor by email');
select is((select email from public.invites where organization_id = tests.uuid('e1_org')),
          'dr.mehta@clinic.test', 'invite emails are stored trimmed and lower-case');
select isnt(public.invite_member_by_email(tests.uuid('e1_org'), 'late@clinic.test', 'receptionist'), null,
            'the owner can invite a receptionist by email');
select throws_ok(format('select public.invite_member_by_email(%L, ''not-an-email'', ''doctor'')',
                        tests.get('e1_org')),
                 'P0001', 'invalid_input', 'invalid emails are refused');
select throws_ok(format('select public.invite_member_by_email(%L, ''x@y.test'', ''owner'')',
                        tests.get('e1_org')),
                 'P0001', 'invalid_role', 'nobody can be invited as owner');
select ok(public.get_org_members(tests.uuid('e1_org')) -> 'invites' @> '[{"email": "l•••@clinic.test"}]',
          'the staff list shows invite emails masked');
select is(public.get_org_members(tests.uuid('e1_org')) -> 'members' -> 0 ->> 'email', 'o•••@clinic.test',
          'the staff list shows member emails masked');

select tests.login_as(tests.uuid('doc'));
select is(public.accept_my_invites(), 1, 'signing in with the invited email accepts the invite');
select is((select role::text from public.memberships
           where organization_id = tests.uuid('e1_org') and profile_id = tests.uuid('doc')),
          'doctor', 'the invited doctor becomes a member');
select throws_ok(format('select public.invite_member_by_email(%L, ''x@y.test'', ''doctor'')',
                        tests.get('e1_org')),
                 'P0001', 'not_allowed', 'only owners invite staff');

select tests.login_as(tests.uuid('unconfirmed'));
select is(public.accept_my_invites(), 0, 'an unconfirmed email does not accept invites');

-- Settings and payment claims are not readable directly
select throws_ok($$ select * from public.platform_settings $$, '42501', null,
                 'clients cannot read platform settings directly');
select throws_ok($$ select * from public.manual_payments $$, '42501', null,
                 'clients cannot read payment claims directly');

-- UPI payments: not possible before the founder sets a UPI ID
select tests.login_as(tests.uuid('owner'));
select is(public.get_billing(tests.uuid('e1_org')) ->> 'payment_mode', 'manual', 'payments start in manual UPI mode');
select is(public.get_billing(tests.uuid('e1_org')) -> 'upi', 'null'::jsonb, 'no UPI ID is shown until one is set');
select throws_ok(format('select public.billing_claim_upi(%L, ''clinic'', ''yearly'', ''123456789012'')',
                        tests.get('e1_org')),
                 'P0001', 'payments_not_configured', 'claims need a UPI ID to pay to');
select throws_ok($$ select public.admin_set_upi('baari@okicici', 'Baari') $$, 'P0001', 'not_allowed',
                 'only platform admins set the UPI ID');

select tests.login_as(tests.uuid('admin'));
select throws_ok($$ select public.admin_set_upi('not a vpa', 'Baari') $$, 'P0001', 'invalid_input',
                 'the UPI ID must look like name@bank');
select lives_ok($$ select public.admin_set_upi(' Founder.Name@OKICICI ', 'Baari Health') $$,
                'the admin sets the UPI ID');

select tests.login_as(tests.uuid('owner'));
select is(public.get_billing(tests.uuid('e1_org')) -> 'upi',
          '{"vpa": "founder.name@okicici", "payee": "Baari Health"}'::jsonb,
          'owners see the UPI ID and payee name');
select throws_ok(format('select public.billing_claim_upi(%L, ''clinic'', ''yearly'', ''abc'')',
                        tests.get('e1_org')),
                 'P0001', 'invalid_input', 'a payment reference is required');
select tests.set('claim1', public.billing_claim_upi(tests.uuid('e1_org'), 'clinic', 'yearly',
                                                    ' 4321 5678-9012 ')::text);
select tests.logout();
select is((select reference || ' ' || amount_paise from public.manual_payments where id = tests.uuid('claim1')),
          '432156789012 999900', 'the claim stores the cleaned reference and the plan price');
select tests.login_as(tests.uuid('owner'));
select throws_ok(format('select public.billing_claim_upi(%L, ''starter'', ''monthly'', ''432156789012'')',
                        tests.get('e1_org')),
                 'P0001', 'payment_reference_used', 'a UPI reference can be claimed only once');
select is(public.get_billing(tests.uuid('e1_org')) ->> 'override_until', null,
          'nothing is extended before the admin confirms');
select public.billing_claim_upi(tests.uuid('e1_org'), 'starter', 'monthly', 'T2026A');
select tests.set('claim3', public.billing_claim_upi(tests.uuid('e1_org'), 'starter', 'monthly', 'T2026B')::text);
select throws_ok(format('select public.billing_claim_upi(%L, ''starter'', ''monthly'', ''T2026C'')',
                        tests.get('e1_org')),
                 'P0001', 'too_many_pending_payments', 'at most 3 claims can wait at once');

select tests.login_as(tests.uuid('doc'));
select throws_ok(format('select public.billing_claim_upi(%L, ''starter'', ''monthly'', ''T2026D'')',
                        tests.get('e1_org')),
                 'P0001', 'not_allowed', 'only the owner reports payments');
select throws_ok(format('select public.admin_review_manual_payment(%L, true)', tests.get('claim1')),
                 'P0001', 'not_allowed', 'clinic staff cannot confirm payments');

-- The admin confirms or rejects
select tests.login_as(tests.uuid('admin'));
select is(jsonb_array_length(public.admin_list_manual_payments()), 3, 'the admin sees the claims waiting');
select is((public.admin_review_manual_payment(tests.uuid('claim1'), true) ->> 'paid_until')::timestamptz,
          (select trial_ends_at + interval '1 year' from public.subscriptions
           where organization_id = tests.uuid('e1_org')),
          'a yearly payment during the trial runs for a year after the trial ends');
select is((select p.code || ' ' || s.billing_interval from public.subscriptions s
           join public.plans p on p.id = s.plan_id where s.organization_id = tests.uuid('e1_org')),
          'clinic yearly', 'confirming switches the clinic to the paid plan');
select throws_ok(format('select public.admin_review_manual_payment(%L, true)', tests.get('claim1')),
                 'P0001', 'invalid_input', 'a claim is confirmed only once');
select ok((public.admin_metrics() ->> 'paying')::int >= 1 and (public.admin_metrics() ->> 'mrr_paise')::int >= 83325,
          'clinics paid by UPI count as paying in the metrics');
select throws_ok(format('select public.admin_review_manual_payment(%L, false, '''')', tests.get('claim3')),
                 'P0001', 'invalid_input', 'rejecting needs a reason');

select public.admin_review_manual_payment(tests.uuid('claim3'), false, 'No such payment received');
select tests.login_as(tests.uuid('owner'));
select is((select jsonb_agg(c ->> 'status' order by c ->> 'status')
           from jsonb_array_elements(public.get_billing(tests.uuid('e1_org')) -> 'upi_claims') c),
          '["approved", "pending", "rejected"]'::jsonb, 'the owner sees each claim''s status');
select is((select count(*)::int from jsonb_array_elements(public.get_billing(tests.uuid('e1_org')) -> 'payments')
           where value ->> 'status' = 'captured' and (value ->> 'amount_paise')::int = 999900),
          1, 'the confirmed payment appears in the payment history');

select * from finish();
rollback;
