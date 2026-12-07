begin;
select plan(12);

select tests.set('owner', tests.create_user('+919800000701')::text);
select tests.set('desk', tests.create_user('+919800000702')::text);
select tests.set('nurse', tests.create_user('+919800000703')::text);
select tests.set('pharm', tests.create_user('+919800000704')::text);
select tests.setup_clinic('er', tests.uuid('owner'));
insert into public.memberships (organization_id, profile_id, role) values
  (tests.uuid('er_org'), tests.uuid('desk'), 'receptionist'),
  (tests.uuid('er_org'), tests.uuid('nurse'), 'nurse'),
  (tests.uuid('er_org'), tests.uuid('pharm'), 'pharmacist');

-- Reception registers an unknown casualty brought by ambulance.
select tests.login_as(tests.uuid('desk'));
select tests.set('er1', public.register_emergency(tests.uuid('er_clinic'),
  '{"triage": "yellow", "arrival_mode": "ambulance", "is_mlc": true, "sex": "male", "age_years": 40,
    "chief_complaint": "road traffic accident"}') ->> 'id');
select tests.login_as(tests.uuid('owner'));
select is((select full_name from public.patients p join public.encounters e on e.patient_id = p.id
           where e.id = tests.uuid('er1')), 'Unknown', 'unknown casualty gets a placeholder name');
select ok((select encounter_no like 'ER-%' and type = 'emergency' and is_mlc from public.encounters
           where id = tests.uuid('er1')), 'ER number, type and MLC flag saved');
select tests.login_as(tests.uuid('desk'));
select is(public.list_emergency(tests.uuid('er_clinic')) -> 0 ->> 'chief_complaint', null,
          'reception does not see the complaint on the board');
select throws_ok(format('select public.register_emergency(%L, %L)', tests.get('er_clinic'), '{"full_name": "X"}'),
                 'P0001', 'invalid_input', 'triage is required');

-- A second, critical case goes to the top of the board.
select tests.set('er2', public.register_emergency(tests.uuid('er_clinic'),
  '{"triage": "green", "full_name": "Sunita Devi"}') ->> 'id');
select tests.login_as(tests.uuid('nurse'));
select is(public.set_emergency_triage(tests.uuid('er2'), 'red') ->> 'triage', 'red', 'nurse re-triages');
select is(public.list_emergency(tests.uuid('er_clinic')) -> 0 ->> 'id', tests.get('er2'), 'red is listed first');
select is(public.list_emergency(tests.uuid('er_clinic')) -> 1 ->> 'chief_complaint', 'road traffic accident',
          'nurses see the complaint');
select throws_ok(format('select public.close_emergency(%L, %L)', tests.get('er2'), 'admitted'),
                 'P0001', 'not_found', 'nurses cannot close the visit');

select tests.login_as(tests.uuid('owner'));
select is(public.close_emergency(tests.uuid('er2'), 'admitted', 'to ICU') ->> 'disposition', 'admitted',
          'doctor/owner closes with an outcome');
select throws_ok(format('select public.close_emergency(%L, %L)', tests.get('er2'), 'discharged'),
                 'P0001', 'invalid_state', 'cannot close twice');

select tests.login_as(tests.uuid('pharm'));
select throws_ok(format('select public.register_emergency(%L, %L)', tests.get('er_clinic'), '{"triage": "red"}'),
                 'P0001', 'not_allowed', 'pharmacists cannot register casualties');
select throws_ok(format('select public.set_emergency_triage(%L, %L)', tests.get('er1'), 'red'),
                 'P0001', 'not_found', 'pharmacists cannot triage');

select * from finish();
rollback;
