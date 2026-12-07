begin;
select plan(34);

select tests.set('owner', tests.create_user('+919800000101')::text);
select tests.set('doc', tests.create_user('+919800000102')::text);
select tests.set('nurse', tests.create_user('+919800000103')::text);
select tests.set('recep', tests.create_user('+919800000104')::text);
select tests.set('pharm', tests.create_user('+919800000105')::text);
select tests.set('outsider', tests.create_user('+919800000106')::text);
select tests.set('admin', tests.create_user('+919800000107')::text);
update public.profiles set is_platform_admin = true where id = tests.uuid('admin');
select tests.setup_clinic('h', tests.uuid('owner'));
insert into public.memberships (organization_id, profile_id, role) values
  (tests.uuid('h_org'), tests.uuid('doc'), 'doctor'),
  (tests.uuid('h_org'), tests.uuid('nurse'), 'nurse'),
  (tests.uuid('h_org'), tests.uuid('recep'), 'receptionist'),
  (tests.uuid('h_org'), tests.uuid('pharm'), 'pharmacist');
update public.doctors set profile_id = tests.uuid('doc') where id = tests.uuid('h_doctor');

-- Permissions
select tests.login_as(tests.uuid('nurse'));
select ok(private.can(tests.uuid('h_org'), 'vitals.write'), 'nurses may record vitals');
select ok(not private.can(tests.uuid('h_org'), 'clinical.write'), 'nurses may not write consult notes');
select ok(not private.can(tests.uuid('h_org'), 'billing'), 'nurses may not bill');
select is((select count(*)::int from public.organizations where id = tests.uuid('h_org')), 1,
          'new roles can see their organisation');
select tests.login_as(tests.uuid('owner'));
select ok(private.can(tests.uuid('h_org'), 'pharmacy') and private.can(tests.uuid('h_org'), 'setup'),
          'owners may do everything');

-- Inviting and changing roles
select isnt(public.invite_member_by_email(tests.uuid('h_org'), 'lab@h.test', 'lab_technician'), null,
            'owners can invite a lab technician');
select lives_ok(format('select public.set_member_role(%L, %L, ''admin'')', tests.get('h_org'),
                       tests.get('recep')), 'owners can change a member''s role');
select is((select role::text from public.memberships where profile_id = tests.uuid('recep')), 'admin',
          'the role changed');
select throws_ok(format('select public.set_member_role(%L, %L, ''receptionist'')', tests.get('h_org'),
                        tests.get('owner')), 'P0001', 'invalid_role', 'the owner''s role cannot change');
select lives_ok(format('select public.set_member_role(%L, %L, ''receptionist'')', tests.get('h_org'),
                       tests.get('recep')), 'and back to receptionist');

-- Patient register
select tests.login_as(tests.uuid('recep'));
select tests.set('p1', (public.save_patient(tests.uuid('h_org'), jsonb_build_object(
  'full_name', '  Ramesh Kumar ', 'sex', 'male', 'age_years', 45, 'phone', '+919811112222',
  'blood_group', 'B+', 'allergies', 'Penicillin', 'registered_clinic_id', tests.get('h_clinic'))) ->> 'id'));
select is((select uhid from public.patients where id = tests.uuid('p1')), 'P-000001',
          'patients get a running UHID');
select is((select full_name from public.patients where id = tests.uuid('p1')), 'Ramesh Kumar',
          'names are trimmed');
select ok((select dob_is_estimate from public.patients where id = tests.uuid('p1')),
          'an age without date of birth is stored as an estimate');
select is((public.save_patient(tests.uuid('h_org'), '{"full_name": "Sita Devi", "sex": "female"}') ->> 'uhid'),
          'P-000002', 'the next patient gets the next UHID');
select is(jsonb_array_length(public.search_patients(tests.uuid('h_org'), '2222')), 1,
          'search by phone digits');
select is(public.search_patients(tests.uuid('h_org'), 'p-000002') -> 0 ->> 'full_name', 'Sita Devi',
          'search by UHID');
select is(jsonb_array_length(public.search_patients(tests.uuid('h_org'), 'devi')), 1, 'search by name');
select throws_ok(format('select public.save_patient(%L, %L)', tests.get('h_org'),
                        '{"full_name": "X", "blood_group": "Z+"}'),
                 'P0001', 'invalid_input', 'invalid values are refused');

select tests.login_as(tests.uuid('outsider'));
select throws_ok(format('select public.search_patients(%L, '''')', tests.get('h_org')),
                 'P0001', 'not_allowed', 'outsiders cannot search patients');
select is((select count(*)::int from public.patients), 0, 'outsiders see no patients');
select tests.login_as(tests.uuid('admin'));
select is((select count(*)::int from public.patients), 0, 'platform admins see no patient records');

-- Consultation
select tests.login_as(tests.uuid('nurse'));
select tests.set('e1', (public.start_encounter(tests.uuid('h_clinic'), tests.uuid('p1')) ->> 'id'));
select is((select encounter_no from public.encounters where id = tests.uuid('e1')), 'OP-000001',
          'consultations get an OPD number');
select isnt(public.record_vitals(tests.uuid('p1'), '{"bp_systolic": 140, "bp_diastolic": 90, "pulse": 88}',
                                 tests.uuid('e1')), null, 'nurses record vitals');
select throws_ok(format('select public.record_vitals(%L, ''{"spo2": 140}'')', tests.get('p1')),
                 'P0001', 'invalid_input', 'impossible vitals are refused');
select throws_ok(format('select public.save_encounter(%L, ''{"diagnosis": "x"}'')', tests.get('e1')),
                 'P0001', 'not_allowed', 'nurses cannot write the doctor''s notes');

select tests.login_as(tests.uuid('doc'));
select is(public.save_encounter(tests.uuid('e1'), jsonb_build_object(
  'chief_complaint', 'Headache 3 days', 'diagnosis', 'Hypertension', 'follow_up_date', '2027-01-10',
  'prescription', jsonb_build_array(
    jsonb_build_object('name', 'Amlodipine 5 mg', 'frequency', '1-0-0', 'duration_days', 30),
    jsonb_build_object('name', 'Paracetamol 650', 'frequency', 'SOS', 'quantity', 10))), true) ->> 'status',
  'completed', 'the doctor saves notes and completes the consultation');
select is((select count(*)::int from public.prescription_items where encounter_id = tests.uuid('e1')), 2,
          'prescription items saved');
select is((select doctor_id from public.encounters where id = tests.uuid('e1')), tests.uuid('h_doctor'),
          'the consultation is assigned to the doctor who wrote it');
select throws_ok(format('select public.save_encounter(%L, ''{}'')', tests.get('e1')),
                 'P0001', 'encounter_closed', 'completed consultations are locked');
select is(public.set_encounter_status(tests.uuid('e1'), 'open') ->> 'status', 'open',
          'the doctor can reopen it');

select is(jsonb_array_length(public.get_patient_chart(tests.uuid('p1')) -> 'encounters'), 1,
          'the chart lists consultations');
select is(jsonb_array_length(public.list_encounters(tests.uuid('h_clinic'))), 1, 'today''s worklist');

select tests.login_as(tests.uuid('pharm'));
select is(public.get_patient_chart(tests.uuid('p1')) -> 'encounters', '[]'::jsonb,
          'non-clinical staff get no clinical history');
select is((select count(*)::int from public.encounters), 0, 'pharmacists cannot read consult notes');

select * from finish();
rollback;
