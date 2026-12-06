begin;
select plan(23);

select tests.set('owner', tests.create_user('+919817777777')::text);
select tests.set('p1', tests.create_user('+919867777771')::text);
select tests.set('p2', tests.create_user('+919867777772')::text);
select tests.setup_clinic('c7', tests.uuid('owner'));
select tests.set('slug', (select slug from public.clinics where id = tests.uuid('c7_clinic')));
select tests.setup_clinic('c8', tests.uuid('owner'), false);
select tests.set('slug_pending', (select slug from public.clinics where id = tests.uuid('c8_clinic')));

-- Clinic page: public, before login
select tests.login_anon();
select tests.set('page', public.get_clinic_page(upper(tests.get('slug')))::text);
select is(tests.get('page')::jsonb ->> 'clinic_id', tests.get('c7_clinic'),
          'anyone can open a clinic page by its slug (case-insensitive)');
select is(tests.get('page')::jsonb -> 'doctors' -> 0 -> 'sessions' -> 0 ->> 'status', 'open',
          'today''s session shows as open for booking');
select is((tests.get('page')::jsonb -> 'doctors' -> 0 -> 'sessions' -> 0 ->> 'waiting_count')::int, 0,
          'an empty session shows nobody waiting');
select is(public.get_clinic_page(tests.get('slug_pending')), null,
          'a clinic that is not yet verified has no public page');
select is(public.get_clinic_page('no-such-clinic'), null, 'an unknown slug returns nothing');
select throws_ok($$ select public.get_my_visits() $$, '42501', null,
                 'anonymous visitors cannot list visits');

-- Booking shows up on the page and in "my tokens" with the person's name
select tests.login_as(tests.uuid('p1'));
select tests.set('p1_self', tests.add_person('Ravi')::text);
select tests.set('p1_mother', tests.add_person('Kamla')::text);
select tests.set('t1', public.book_token(tests.uuid('c7_session'), tests.uuid('p1_mother')) ->> 'token_id');
select is((public.get_clinic_page(tests.get('slug')) -> 'doctors' -> 0 -> 'sessions' -> 0
           ->> 'waiting_count')::int, 1, 'the clinic page counts waiting patients');
select is(public.get_my_tokens() -> 0 ->> 'person_name', 'Kamla',
          'my tokens say who each token is for');
select is(public.get_my_token(tests.uuid('t1')) ->> 'clinic_slug', tests.get('slug'),
          'a token links back to its clinic page');
select is(jsonb_array_length(public.get_my_visits()), 1, 'visits list the caller''s tokens');
select ok(not (public.get_public_token_status(
             (select public_code from public.tokens where id = tests.uuid('t1'))) ? 'person_name'),
          'the public tracking link never shows the patient''s name');

-- Notification thresholds
select is(public.set_token_thresholds(tests.uuid('t1'), '{1,10,3,3}') -> 'notify_thresholds',
          '[10, 3, 1]'::jsonb, 'thresholds are de-duplicated and sorted');
select throws_ok(format('select public.set_token_thresholds(%L, ''{0}'')', tests.get('t1')),
                 'P0001', 'invalid_input', 'thresholds must be between 1 and 50');

-- Other people cannot see or change my token
select tests.login_as(tests.uuid('p2'));
select is(public.get_my_token(tests.uuid('t1')), null, 'another account cannot read my token');
select throws_ok(format('select public.set_token_thresholds(%L, ''{2}'')', tests.get('t1')),
                 'P0001', 'token_not_found', 'another account cannot change my thresholds');

-- Devices: a push token moves to whoever signed in last
select public.register_device('android', 'ExponentPushToken[test-device-1]');
select tests.login_as(tests.uuid('p1'));
select public.register_device('android', 'ExponentPushToken[test-device-1]');
select tests.logout();
select is((select profile_id from public.devices where push_token = 'ExponentPushToken[test-device-1]'),
          tests.uuid('p1'), 'a shared phone belongs to the last account that signed in');
select throws_ok($$ select public.register_device('desktop', 'ExponentPushToken[x-long-enough]') $$,
                 'P0001', 'not_authenticated', 'devices need a signed-in user');

-- Notification worker queue: service role only
select tests.login_as(tests.uuid('p1'));
select throws_ok($$ select public.claim_notifications(10) $$, '42501', null,
                 'patients cannot claim notifications');
select tests.logout();
insert into public.notification_outbox (profile_id, channel, template, payload, dedupe_key)
values (tests.uuid('p1'), 'push', 'your_turn',
        jsonb_build_object('token_id', tests.uuid('t1'), 'token_no', 1), 'test:070:turn');
select tests.set('claimed', (select x::text from jsonb_array_elements(public.claim_notifications(500)) x
                             where x ->> 'template' = 'your_turn'
                               and x -> 'payload' ->> 'token_id' = tests.get('t1')));
select is(tests.get('claimed')::jsonb -> 'push_tokens', '["ExponentPushToken[test-device-1]"]'::jsonb,
          'a claimed notification carries the patient''s push tokens');
select is(tests.get('claimed')::jsonb -> 'payload' ->> 'clinic_name',
          (select name from public.clinics where id = tests.uuid('c7_clinic')),
          'and the clinic name for the message text');
select public.complete_notification((tests.get('claimed')::jsonb ->> 'id')::uuid, true);
select is((select status::text from public.notification_outbox where dedupe_key = 'test:070:turn'), 'sent',
          'completed notifications are marked sent');

-- Account deletion: clinic owners must hand over first; patients are removed
select tests.login_as(tests.uuid('owner'));
select throws_ok($$ select public.delete_my_account() $$, 'P0001', 'owner_must_transfer',
                 'a clinic owner cannot delete their account');
select tests.login_as(tests.uuid('p1'));
select public.delete_my_account();
select tests.logout();
select ok(not exists (select 1 from public.profiles where id = tests.uuid('p1'))
          and (select status::text from public.tokens where id = tests.uuid('t1')) = 'cancelled',
          'deleting an account removes the profile and cancels waiting tokens');

select * from finish();
rollback;
