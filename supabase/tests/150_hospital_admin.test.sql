begin;
select plan(13);

select tests.set('owner', tests.create_user('+919800000501')::text);
select tests.set('recep', tests.create_user('+919800000502')::text);
select tests.set('nurse', tests.create_user('+919800000503')::text);
select tests.setup_clinic('a', tests.uuid('owner'));
insert into public.memberships (organization_id, profile_id, role) values
  (tests.uuid('a_org'), tests.uuid('recep'), 'receptionist'),
  (tests.uuid('a_org'), tests.uuid('nurse'), 'nurse');

-- Insurance
select tests.login_as(tests.uuid('recep'));
select tests.set('pt', (public.save_patient(tests.uuid('a_org'), '{"full_name": "Kiran Rao"}') ->> 'id'));
select tests.set('bill', (public.create_bill(tests.uuid('a_clinic'), jsonb_build_object('patient_id', tests.get('pt'),
  'items', jsonb_build_array(jsonb_build_object('description', 'Surgery package', 'category', 'procedure',
                                                'quantity', 1, 'unit_price_paise', 5000000)))) ->> 'id'));
select is(public.set_bill_insurance(tests.uuid('bill'), '{"insurer": "Star Health", "tpa": "Medi Assist",
  "policy_no": "P123", "claim_status": "pre_auth_pending", "claim_amount_paise": 5000000}') ->> 'claim_status',
  'pre_auth_pending', 'billing staff record insurance and pre-auth');
select is(jsonb_array_length(public.list_claims(tests.uuid('a_clinic'))), 1, 'claim appears in the claims list');
select is(jsonb_array_length(public.list_claims(tests.uuid('a_clinic'), 'settled')), 0, 'filter by status');
select throws_ok(format('select public.set_bill_insurance(%L, ''{"insurer": "X", "claim_status": "bogus"}'')',
                 tests.get('bill')), 'P0001', 'invalid_input', 'unknown claim status refused');
select is(public.set_bill_insurance(tests.uuid('bill'), '{"insurer": ""}') ->> 'insurer', null,
          'empty insurer removes the details');
select tests.login_as(tests.uuid('nurse'));
select throws_ok(format('select public.set_bill_insurance(%L, ''{"insurer": "X"}'')', tests.get('bill')),
                 'P0001', 'not_allowed', 'nurses cannot change bills');

-- Audit
select throws_ok(format('select public.list_audit_logs(%L)', tests.get('a_org')), 'P0001', 'not_allowed',
                 'only owners read the audit log');
select tests.login_as(tests.uuid('owner'));
select ok(jsonb_array_length(public.list_audit_logs(tests.uuid('a_org'))) >= 3, 'owner sees recent actions');
select ok(public.list_audit_logs(tests.uuid('a_org')) @> '[{"action": "bill.insurance"}]', 'including insurance changes');

-- Roster
select tests.set('sh', (public.save_shift(tests.uuid('a_clinic'), jsonb_build_object('profile_id', tests.get('nurse'),
  'shift_date', current_date::text, 'shift', 'night')) ->> 'id'));
select is((public.save_shift(tests.uuid('a_clinic'), jsonb_build_object('profile_id', tests.get('nurse'),
  'shift_date', current_date::text, 'shift', 'night', 'note', 'ICU')) ->> 'id'), tests.get('sh'),
  'same person, day and shift updates instead of duplicating');
select throws_ok(format('select public.save_shift(%L, %L)', tests.get('a_clinic'),
  jsonb_build_object('profile_id', tests.get('a_org'), 'shift_date', current_date::text, 'shift', 'night')),
  'P0001', 'invalid_input', 'only members can be on the roster');
select tests.login_as(tests.uuid('nurse'));
select is(jsonb_array_length(public.list_shifts(tests.uuid('a_clinic'), current_date, current_date + 6) -> 'shifts'), 1,
          'staff see the roster');
select throws_ok(format('select public.delete_shift(%L)', tests.get('sh')), 'P0001', 'not_allowed',
                 'staff cannot change the roster');

select * from finish();
rollback;
