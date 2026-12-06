begin;
select plan(32);

select tests.set('owner', tests.create_user('+919811111111')::text);
select tests.set('recep', tests.create_user('+919822222222')::text);
select tests.set('other_owner', tests.create_user('+919899999999')::text);
select tests.set('p1', tests.create_user('+919861111111')::text);
select tests.set('p2', tests.create_user('+919862222222')::text);
select tests.setup_clinic('c1', tests.uuid('owner'));
select tests.setup_clinic('c2', tests.uuid('other_owner'));
insert into public.memberships (organization_id, profile_id, role)
values (tests.uuid('c1_org'), tests.uuid('recep'), 'receptionist');

-- p1 books #1 (stays at home), p2 books #2
select tests.login_as(tests.uuid('p1'));
select tests.set('p1_self', tests.add_person('Ravi')::text);
select tests.set('t1', public.book_token(tests.uuid('c1_session'), tests.uuid('p1_self')) ->> 'token_id');
select tests.login_as(tests.uuid('p2'));
select tests.set('p2_self', tests.add_person('Sita')::text);
select tests.set('t2', public.book_token(tests.uuid('c1_session'), tests.uuid('p2_self')) ->> 'token_id');

-- Receptionist adds walk-ins #3..#8
select tests.login_as(tests.uuid('recep'));
select tests.set('w3', public.add_walkin(tests.uuid('c1_session'), 'Mohan', '+919870000003') ->> 'token_id');
select is((select status::text from public.tokens where id = tests.uuid('w3')), 'arrived',
          'walk-ins are created already arrived');
select throws_ok($$ select count(*) from public.notification_outbox $$, '42501', null,
                 'staff cannot read the notification outbox');
select tests.logout();
select is((select count(*)::int from public.notification_outbox
                where dedupe_key = 'token:' || tests.uuid('w3') || ':walkin_link'), 1,
          'a walk-in with a phone gets the tracking link');
select tests.login_as(tests.uuid('recep'));
select public.add_walkin(tests.uuid('c1_session'), 'Walk-in ' || i) from generate_series(4, 8) i;
select tests.set('queue', (select queue_id::text from public.tokens where id = tests.uuid('w3')));

-- Permissions
select tests.login_as(tests.uuid('p1'));
select throws_ok(format($$ select public.call_next(%L) $$, tests.get('queue')),
                 'P0001', 'not_allowed', 'patients cannot press NEXT');
select tests.login_as(tests.uuid('other_owner'));
select throws_ok(format($$ select public.call_next(%L) $$, tests.get('queue')),
                 'P0001', 'not_allowed', 'staff of another clinic cannot press NEXT');
select is((select count(*)::int from public.tokens where queue_id = tests.uuid('queue')), 0,
          'staff of another clinic cannot see this clinic''s tokens');

-- NEXT in arrived-only mode skips #1 and #2 (still at home)
select tests.login_as(tests.uuid('recep'));
select tests.set('s1', public.call_next(tests.uuid('queue'))::text);
select is((tests.get('s1')::jsonb ->> 'current_token_no')::int, 3,
          'arrived-only: NEXT calls the first patient who has arrived');
select is((tests.get('s1')::jsonb ->> 'waiting_count')::int, 7, 'waiting count excludes the called patient');

-- Patient #2 arrives; next NEXT calls #2 (lower number than #4), #3 becomes done
select tests.login_as(tests.uuid('p2'));
select is((public.check_in(tests.uuid('t2')) ->> 'arrived')::boolean, true, 'patients can check in');
select tests.login_as(tests.uuid('recep'));
select tests.set('s2', public.call_next(tests.uuid('queue'))::text);
select is((tests.get('s2')::jsonb ->> 'current_token_no')::int, 2,
          'NEXT follows token order among arrived patients');
select is((select status::text from public.tokens where id = tests.uuid('w3')), 'done',
          'NEXT finishes the previous patient');

-- Version conflict: a stale screen cannot move the queue again
select throws_ok(format($$ select public.call_next(%L, %s) $$, tests.get('queue'),
                        (tests.get('s1')::jsonb ->> 'version')),
                 'P0001', 'version_conflict', 'a stale screen gets a version conflict instead of skipping someone');

-- Idempotent NEXT
select tests.set('s3', public.call_next(tests.uuid('queue'), (tests.get('s2')::jsonb ->> 'version')::bigint,
                                        '00000000-0000-0000-0000-0000000000aa')::text);
select is((public.call_next(tests.uuid('queue'), null, '00000000-0000-0000-0000-0000000000aa') ->> 'current_token_no')::int,
          (tests.get('s3')::jsonb ->> 'current_token_no')::int, 'a retried NEXT does not advance twice');
select is((tests.get('s3')::jsonb ->> 'current_token_no')::int, 4, 'third NEXT calls #4');

-- Undo
select is((public.undo_last(tests.uuid('queue')) ->> 'current_token_no')::int, 2, 'undo brings back the previous patient');
select is((select status::text from public.tokens where id = tests.uuid('t2')), 'called', 'who is with the doctor again');
select is((select t.status::text from public.tokens t join public.queues q on q.id = t.queue_id
           where q.id = tests.uuid('queue') and t.token_no = 4), 'arrived', 'and the undone patient is waiting again');

-- Skip and recall
select tests.set('t5', (select id::text from public.tokens where queue_id = tests.uuid('queue') and token_no = 5));
select lives_ok(format($$ select public.skip_token(%L) $$, tests.get('t5')), 'staff can skip a patient');
select is((public.call_next(tests.uuid('queue')) ->> 'current_token_no')::int, 4, 'skipped patients are not called');
select lives_ok(format($$ select public.recall_token(%L) $$, tests.get('t5')), 'staff can recall a skipped patient');
select is((public.call_next(tests.uuid('queue')) ->> 'current_token_no')::int, 5, 'a recalled patient goes next');

-- Priority
select tests.set('t8', (select id::text from public.tokens where queue_id = tests.uuid('queue') and token_no = 8));
select lives_ok(format($$ select public.prioritize_token(%L) $$, tests.get('t8')), 'staff can prioritise an emergency');
select is((public.call_next(tests.uuid('queue')) ->> 'current_token_no')::int, 8, 'a priority patient goes next');

-- Pause / resume
select is((public.pause_queue(tests.uuid('queue'), 'Back at 6:30') ->> 'status'), 'paused', 'staff can pause the queue');
select tests.logout();
select is((public.get_public_token_status((select public_code from public.tokens where id = tests.uuid('t1')))
            -> 'queue' ->> 'paused_message'), 'Back at 6:30', 'patients see the pause message');
select tests.login_as(tests.uuid('recep'));
select is((public.resume_queue(tests.uuid('queue')) ->> 'status'), 'open', 'and resume it');

-- Snapshot for the receptionist: names visible, phones masked
select is((select t ->> 'phone' from jsonb_array_elements(public.get_queue_snapshot(tests.uuid('queue')) -> 'tokens') t
           where (t ->> 'token_no')::int = 3), '+91 ••••••0003', 'staff see phone numbers masked');

-- Notifications: patient #1 (at home, booked) has reached the "1 away" threshold by now
select tests.logout();
select ok(exists (select 1 from public.notification_outbox
                  where profile_id = tests.uuid('p1') and template = 'n_away'),
          'waiting patients get "N away" notifications');
select is((select count(*)::int from public.notification_outbox
           where profile_id = tests.uuid('p2') and template = 'your_turn'), 1,
          'the called patient gets "your turn" once');
select ok((select avg_consult_minutes from public.doctors where id = tests.uuid('c1_doctor')) between 1 and 7,
          'the doctor''s average consult time is learnt from real consults');

-- Close the session
select tests.login_as(tests.uuid('recep'));
select is((public.close_queue(tests.uuid('queue')) ->> 'status'), 'closed', 'staff can close the session');
select tests.logout();
select is((select status::text from public.tokens where id = tests.uuid('t1')), 'no_show',
          'patients who never came become no-shows');

select * from finish();
rollback;
