begin;
select plan(23);

select tests.set('owner', tests.create_user('+919800000401')::text);
select tests.set('doc', tests.create_user('+919800000402')::text);
select tests.set('recep', tests.create_user('+919800000403')::text);
select tests.set('pharm', tests.create_user('+919800000404')::text);
select tests.set('outsider', tests.create_user('+919800000405')::text);
select tests.setup_clinic('s', tests.uuid('owner'));
insert into public.memberships (organization_id, profile_id, role) values
  (tests.uuid('s_org'), tests.uuid('doc'), 'doctor'),
  (tests.uuid('s_org'), tests.uuid('recep'), 'receptionist'),
  (tests.uuid('s_org'), tests.uuid('pharm'), 'pharmacist');
update public.doctors set profile_id = tests.uuid('doc') where id = tests.uuid('s_doctor');

select tests.login_as(tests.uuid('recep'));
select tests.set('pt', (public.save_patient(tests.uuid('s_org'), '{"full_name": "Meena Joshi"}') ->> 'id'));

-- Appointments
select tests.set('ap', (public.save_appointment(tests.uuid('s_clinic'), jsonb_build_object(
  'patient_id', tests.get('pt'), 'doctor_id', tests.get('s_doctor'),
  'starts_at', (date_trunc('day', now()) + interval '1 day 10 hours')::text, 'duration_minutes', 15,
  'reason', 'Knee pain')) ->> 'id'));
select is((select appointment_no from public.appointments where id = tests.uuid('ap')), 'AP-000001',
          'reception books an appointment with a number');
select throws_ok(format($$select public.save_appointment(%L, jsonb_build_object('patient_id', %L, 'doctor_id', %L,
  'starts_at', (date_trunc('day', now()) + interval '1 day 10 hours 5 minutes')::text))$$,
  tests.get('s_clinic'), tests.get('pt'), tests.get('s_doctor')), 'P0001', 'slot_taken',
  'overlapping slot for the same doctor is refused');
select lives_ok(format($$select public.save_appointment(%L, jsonb_build_object('patient_id', %L, 'doctor_id', %L,
  'starts_at', (date_trunc('day', now()) + interval '1 day 10 hours 15 minutes')::text))$$,
  tests.get('s_clinic'), tests.get('pt'), tests.get('s_doctor')), 'the next slot is free');
select throws_ok(format($$select public.save_appointment(%L, jsonb_build_object('patient_id', %L,
  'starts_at', (date_trunc('day', now()) + interval '1 day 10 hours')::text))$$,
  tests.get('s_clinic'), tests.get('pt')), 'P0001', 'slot_taken', 'the same patient cannot be booked twice at once');
select is(jsonb_array_length(public.list_appointments(tests.uuid('s_clinic'), (current_date + 1))), 2,
          'list shows the day''s appointments');
select is(public.list_appointments(tests.uuid('s_clinic'), (current_date + 1)) -> 0 -> 'patient' ->> 'full_name',
          'Meena Joshi', 'with the patient');
select is(public.set_appointment_status(tests.uuid('ap'), 'arrived') ->> 'status', 'arrived', 'mark arrived');
select throws_ok(format('select public.begin_appointment(%L)', tests.get('ap')), 'P0001', 'not_allowed',
                 'reception cannot open the consultation');

select tests.login_as(tests.uuid('doc'));
select ok((public.begin_appointment(tests.uuid('ap')) ->> 'encounter_id') is not null, 'doctor starts the consultation');
select is((public.begin_appointment(tests.uuid('ap')) ->> 'encounter_id'),
          (select encounter_id::text from public.appointments where id = tests.uuid('ap')), 'starting again reuses it');
select lives_ok(format('select public.save_encounter(%L, ''{"diagnosis": "OA knee"}'', true)',
                (select encounter_id from public.appointments where id = tests.uuid('ap'))), 'consultation completed');
select is(public.list_appointments(tests.uuid('s_clinic'), current_date + 1, null, null, null) -> 0 ->> 'status',
          'completed', 'appointment shows completed');
select throws_ok(format('select public.set_appointment_status(%L, ''cancelled'')', tests.get('ap')), 'P0001',
                 'invalid_state', 'a finished appointment cannot be cancelled');

select tests.login_as(tests.uuid('outsider'));
select throws_ok(format('select public.list_appointments(%L, current_date)', tests.get('s_clinic')), 'P0001',
                 'not_allowed', 'outsiders cannot list appointments');
select is((select count(*) from public.appointments)::int, 0, 'and RLS hides them');

-- Operation theatre
select tests.login_as(tests.uuid('recep'));
select throws_ok(format('select public.save_theatre(%L, ''{"name": "OT 1"}'')', tests.get('s_clinic')), 'P0001',
                 'not_allowed', 'only owners set up theatres');
select tests.login_as(tests.uuid('owner'));
select tests.set('ot', (public.save_theatre(tests.uuid('s_clinic'), '{"name": "OT 1"}') ->> 'id'));
select tests.login_as(tests.uuid('recep'));
select tests.set('sx', (public.save_surgery(tests.uuid('s_clinic'), jsonb_build_object(
  'theatre_id', tests.get('ot'), 'patient_id', tests.get('pt'), 'surgeon_id', tests.get('s_doctor'),
  'procedure', 'Knee arthroscopy', 'scheduled_at', (date_trunc('day', now()) + interval '2 days 9 hours')::text,
  'duration_minutes', 90, 'pre_op_notes', 'secret')) ->> 'id'));
select tests.login_as(tests.uuid('owner'));
select is((select surgery_no from public.surgeries where id = tests.uuid('sx')), 'OT-000001', 'surgery booked');
select is((select pre_op_notes from public.surgeries where id = tests.uuid('sx')), null,
          'reception cannot write clinical notes');
select tests.login_as(tests.uuid('recep'));
select throws_ok(format($$select public.save_surgery(%L, jsonb_build_object('theatre_id', %L, 'patient_id', %L,
  'procedure', 'Other', 'scheduled_at', (date_trunc('day', now()) + interval '2 days 10 hours')::text))$$,
  tests.get('s_clinic'), tests.get('ot'), tests.get('pt')), 'P0001', 'slot_taken', 'theatre double-booking refused');
select is(public.set_surgery_status(tests.uuid('sx'), 'in_progress') ->> 'status', 'in_progress', 'surgery started');
select throws_ok(format('select public.set_surgery_status(%L, ''completed'', ''notes'')', tests.get('sx')), 'P0001',
                 'not_allowed', 'only doctors write operative notes');
select tests.login_as(tests.uuid('doc'));
select is(public.set_surgery_status(tests.uuid('sx'), 'completed', 'Uneventful') ->> 'operative_notes', 'Uneventful',
          'surgeon completes with notes');
select tests.login_as(tests.uuid('pharm'));
select throws_ok(format('select public.list_surgeries(%L, current_date)', tests.get('s_clinic')), 'P0001',
                 'not_allowed', 'pharmacists do not see the OT list');

select * from finish();
rollback;
