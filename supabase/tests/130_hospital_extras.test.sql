begin;
select plan(8);

select tests.set('owner', tests.create_user('+919800000301')::text);
select tests.set('recep', tests.create_user('+919800000302')::text);
select tests.setup_clinic('x', tests.uuid('owner'));
insert into public.memberships (organization_id, profile_id, role)
values (tests.uuid('x_org'), tests.uuid('recep'), 'receptionist');

select tests.login_as(tests.uuid('recep'));
select throws_ok(format('select public.load_hospital_starter(%L)', tests.get('x_clinic')), 'P0001', 'not_allowed',
                 'only owners and admins load starter data');
select tests.set('pt', (public.save_patient(tests.uuid('x_org'), '{"full_name": "Ravi"}') ->> 'id'));

select tests.login_as(tests.uuid('owner'));
select is((public.load_hospital_starter(tests.uuid('x_clinic')) ->> 'beds')::int, 15, 'starter wards and beds');
select is((public.load_hospital_starter(tests.uuid('x_clinic')) ->> 'services')::int, 17,
          'loading twice adds nothing new');
select is((public.load_hospital_starter(tests.uuid('x_clinic')) ->> 'stock_batches')::int, 10,
          'starter medicines get one opening batch each, only once');
select is((public.search_medicines(tests.uuid('x_org'), 'Paracetamol') -> 0 ->> 'stock')::int, 100,
          'opening stock can be sold');
select tests.set('enc', (public.start_encounter(tests.uuid('x_clinic'), tests.uuid('pt'), tests.uuid('x_doctor')) ->> 'id'));
select is(public.get_encounter(tests.uuid('enc')) -> 'patient' ->> 'full_name', 'Ravi', 'encounter comes with the patient');
select is(public.get_encounter(tests.uuid('enc')) -> 'doctor' ->> 'display_name', 'Dr. x', 'and the doctor');

select tests.login_as(tests.uuid('recep'));
select throws_ok(format('select public.get_encounter(%L)', tests.get('enc')), 'P0001', 'not_allowed',
                 'receptionists cannot open consultations');

select * from finish();
rollback;
