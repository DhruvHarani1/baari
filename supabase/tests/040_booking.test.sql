begin;
select plan(17);

select tests.set('owner', tests.create_user('+919811111111')::text);
select tests.set('p1', tests.create_user('+919861111111')::text);
select tests.set('p2', tests.create_user('+919862222222')::text);
select tests.setup_clinic('c1', tests.uuid('owner'));

select tests.login_as(tests.uuid('p1'));
select tests.set('p1_self', tests.add_person('Ravi')::text);
select tests.set('p1_mother', tests.add_person('Kamla')::text);
select tests.login_as(tests.uuid('p2'));
select tests.set('p2_self', tests.add_person('Sita')::text);

-- Booking assigns numbers in order
select tests.login_as(tests.uuid('p1'));
select tests.set('t1', public.book_token(tests.uuid('c1_session'), tests.uuid('p1_self')) ->> 'token_id');
select tests.login_as(tests.uuid('p2'));
select tests.set('r2', public.book_token(tests.uuid('c1_session'), tests.uuid('p2_self'),
                                         '00000000-0000-0000-0000-000000000002')::text);
select is((tests.get('r2')::jsonb ->> 'token_no')::int, 2, 'tokens are numbered in booking order');
select is((tests.get('r2')::jsonb ->> 'ahead')::int, 1, 'the second patient has one person ahead');
select is((tests.get('r2')::jsonb ->> 'status'), 'booked', 'a new token is booked (not yet arrived)');
select ok(not (tests.get('r2')::jsonb ? 'patient_name'), 'status responses carry no patient name');

-- Idempotency: a retry with the same request id returns the same token
select is((public.book_token(tests.uuid('c1_session'), tests.uuid('p2_self'),
                             '00000000-0000-0000-0000-000000000002') ->> 'token_id'),
          tests.get('r2')::jsonb ->> 'token_id', 'retrying a booking does not create a second token');

-- Rules
select throws_ok(format($$ select public.book_token(%L, %L) $$, tests.get('c1_session'), tests.get('p2_self')),
                 'P0001', 'already_booked', 'one active token per person per queue');
select throws_ok(format($$ select public.book_token(%L, %L) $$, tests.get('c1_session'), tests.get('p1_mother')),
                 'P0001', 'person_not_found', 'you cannot book for someone else''s family member');

select tests.login_as(tests.uuid('p1'));
select is((public.book_token(tests.uuid('c1_session'), tests.uuid('p1_mother')) ->> 'token_no')::int, 3,
          'a patient can book for a family member too');

select tests.logout();
update public.doctor_sessions set max_tokens = 3 where id = tests.uuid('c1_session');
select tests.set('p3', tests.create_user('+919863333333')::text);
select tests.login_as(tests.uuid('p3'));
select tests.set('p3_self', tests.add_person('Mohan')::text);
select throws_ok(format($$ select public.book_token(%L, %L) $$, tests.get('c1_session'), tests.get('p3_self')),
                 'P0001', 'queue_full', 'bookings stop at the session''s token limit');

select tests.logout();
update public.doctor_sessions set max_tokens = 50, allow_remote_booking = false where id = tests.uuid('c1_session');
select tests.login_as(tests.uuid('p3'));
select throws_ok(format($$ select public.book_token(%L, %L) $$, tests.get('c1_session'), tests.get('p3_self')),
                 'P0001', 'remote_booking_disabled', 'clinics can turn off remote booking');

select tests.logout();
update public.doctor_sessions set allow_remote_booking = true where id = tests.uuid('c1_session');
insert into public.schedule_exceptions (doctor_id, date, type)
values (tests.uuid('c1_doctor'), (now() at time zone 'Asia/Kolkata')::date, 'closed');
select tests.login_as(tests.uuid('p3'));
select throws_ok(format($$ select public.book_token(%L, %L) $$, tests.get('c1_session'), tests.get('p3_self')),
                 'P0001', 'doctor_unavailable', 'no bookings on the doctor''s leave days');

select tests.logout();
delete from public.schedule_exceptions where doctor_id = tests.uuid('c1_doctor');
update public.subscriptions set status = 'halted', trial_ends_at = now() - interval '1 day'
where organization_id = tests.uuid('c1_org');
select tests.login_as(tests.uuid('p3'));
select throws_ok(format($$ select public.book_token(%L, %L) $$, tests.get('c1_session'), tests.get('p3_self')),
                 'P0001', 'clinic_not_accepting_bookings', 'no bookings when the clinic''s subscription has lapsed');

-- Privacy of tokens
select tests.login_as(tests.uuid('p2'));
select is((select count(*)::int from public.tokens), 1, 'patients see only their own tokens');
select is(jsonb_array_length(public.get_my_tokens()), 1, 'get_my_tokens lists only the caller''s tokens');

select tests.login_anon();
select throws_ok($$ select public_code from public.tokens $$, '42501', null,
                 'anon cannot read token codes from the table');
select tests.logout();
select tests.set('code1', (select public_code from public.tokens where id = tests.uuid('t1')));
select tests.login_anon();
select is((public.get_public_token_status(lower(tests.get('code1'))) ->> 'token_no')::int, 1,
          'the public tracking link works without login (code is case-insensitive)');
select is(public.get_public_token_status('NOSUCHCODE'), null, 'unknown codes return nothing');

select * from finish();
rollback;
