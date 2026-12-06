begin;
select plan(24);

select tests.set('owner', tests.create_user('+919818888881')::text);
select tests.set('recep', tests.create_user('+919818888882')::text);
select tests.set('admin', tests.create_user('+919818888889')::text);
update public.profiles set is_platform_admin = true where id = tests.uuid('admin');
select tests.setup_clinic('c9', tests.uuid('owner'));
insert into public.memberships (organization_id, profile_id, role, status)
values (tests.uuid('c9_org'), tests.uuid('recep'), 'receptionist', 'active');

-- Owner billing screen
select tests.login_as(tests.uuid('owner'));
select is(public.get_billing(tests.uuid('c9_org')) ->> 'status', 'trialing', 'new clinics start on trial');
select is(jsonb_array_length(public.get_billing(tests.uuid('c9_org')) -> 'plans'), 2,
          'owners can pick Starter or Clinic (Hospital is custom)');
select is(public.billing_prepare(tests.uuid('c9_org'), 'starter', 'yearly') ->> 'plan_code', 'starter',
          'the owner can start buying a plan');
select throws_ok(format('select public.billing_prepare(%L, ''hospital'', ''monthly'')', tests.get('c9_org')),
                 'P0001', 'invalid_input', 'the custom Hospital plan cannot be bought online');
select throws_ok(format('select public.billing_prepare(%L, ''starter'', ''weekly'')', tests.get('c9_org')),
                 'P0001', 'invalid_input', 'only monthly or yearly billing');

select tests.login_as(tests.uuid('recep'));
select throws_ok(format('select public.billing_prepare(%L, ''starter'', ''monthly'')', tests.get('c9_org')),
                 'P0001', 'not_allowed', 'receptionists cannot buy plans');
select throws_ok($$ select public.billing_apply_event('x', 'subscription.charged', '{}') $$, '42501', null,
                 'clients cannot fake Razorpay webhooks');
select throws_ok($$ select public.admin_metrics() $$, 'P0001', 'not_allowed',
                 'clinic staff cannot open the admin panel');
select tests.logout();

-- Razorpay webhooks (service role, via the Edge Function)
select public.billing_attach_subscription(tests.uuid('c9_org'), 'sub_TEST1');
select ok(public.billing_apply_event('evt_1', 'subscription.activated',
          '{"id": "sub_TEST1", "current_start": 1796083200, "current_end": 1827619200}'),
          'an activation webhook is applied');
select is((select status::text from public.subscriptions where organization_id = tests.uuid('c9_org')),
          'active', 'the subscription becomes active');
select is((select p.code from public.subscriptions s join public.plans p on p.id = s.plan_id
           where s.organization_id = tests.uuid('c9_org')), 'starter',
          'the plan the owner chose takes effect on activation');
select is((select billing_interval from public.subscriptions where organization_id = tests.uuid('c9_org')),
          'yearly', 'and so does the billing interval');
select ok(not public.billing_apply_event('evt_1', 'subscription.halted', '{"id": "sub_TEST1"}'),
          'a repeated webhook (same event id) is ignored');
select is((select status::text from public.subscriptions where organization_id = tests.uuid('c9_org')),
          'active', 'so the repeat changed nothing');

select public.billing_apply_event('evt_2', 'subscription.charged', '{"id": "sub_TEST1"}',
  '{"id": "pay_TEST1", "amount": 589882, "status": "captured", "created_at": 1796083300}');
select is((select gst_paise from public.payments where razorpay_payment_id = 'pay_TEST1'), 89982,
          'GST (18%) is split out of the amount charged');
select matches((select invoice_number from public.payments where razorpay_payment_id = 'pay_TEST1'),
               '^BAARI/2026-27/[0-9]{6}$', 'payments get a GST invoice number for the financial year');

select public.billing_apply_event('evt_3', 'subscription.halted', '{"id": "sub_TEST1"}');
select ok(not private.subscription_ok(tests.uuid('c9_org')),
          'a halted subscription (payments failed) stops the clinic');
select ok(public.billing_apply_event('evt_4', 'subscription.activated',
          jsonb_build_object('id', 'sub_OTHER', 'notes', jsonb_build_object('organization_id', tests.get('c9_org')))),
          'webhooks are matched by organisation if the subscription id is new');

-- Admin panel
select tests.login_as(tests.uuid('admin'));
select ok(jsonb_array_length(public.admin_list_organizations(null, 'c9')) >= 1,
          'admin can search organisations');
select is(public.admin_list_organizations(null, 'c9') -> 0 ->> 'owner_phone', '+91 ••••••8881',
          'owner phone numbers are masked in the admin list');
select public.admin_override_subscription(tests.uuid('c9_org'), 'clinic', now() + interval '60 days',
                                          'Pilot clinic: 2 free months');
select tests.logout();
select ok(private.subscription_ok(tests.uuid('c9_org')), 'an admin override keeps the clinic running');
select is((select action from public.audit_logs where organization_id = tests.uuid('c9_org')
           order by id desc limit 1), 'subscription.override', 'overrides are audit-logged');
select tests.login_as(tests.uuid('admin'));
select throws_ok(format('select public.admin_override_subscription(%L, ''clinic'', null, '''')', tests.get('c9_org')),
                 'P0001', 'invalid_input', 'an override needs a reason');
select ok((public.admin_metrics() -> 'organizations') is not null, 'admin sees platform metrics');

select * from finish();
rollback;
