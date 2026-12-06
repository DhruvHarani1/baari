begin;
select plan(10);

select tests.set('owner', tests.create_user('+919819999991')::text);
select tests.set('recep', tests.create_user('+919819999992')::text);
select tests.set('p1', tests.create_user('+919869999991')::text);
select tests.setup_clinic('cd', tests.uuid('owner'));
insert into public.memberships (organization_id, profile_id, role, status)
values (tests.uuid('cd_org'), tests.uuid('recep'), 'receptionist', 'active');
insert into public.display_screens (clinic_id, secret_code)
values (tests.uuid('cd_clinic'), 'TVTESTCODE01');

-- A patient books and is called, so the display has something to show
select tests.login_as(tests.uuid('p1'));
select tests.set('p1_self', tests.add_person('Asha')::text);
select tests.set('t1', public.book_token(tests.uuid('cd_session'), tests.uuid('p1_self')) ->> 'token_id');
select public.check_in(tests.uuid('t1'));
select tests.login_as(tests.uuid('recep'));
select tests.set('q', (select queue_id::text from public.tokens where id = tests.uuid('t1')));
select public.add_walkin(tests.uuid('cd_session'), 'Mohan', null);
select public.call_next(tests.uuid('q'), (select version from public.queues where id = tests.uuid('q')));

-- TV display: public by secret code, numbers only
select tests.login_anon();
select tests.set('d', public.get_display('tvtestcode01')::text);
select is(tests.get('d')::jsonb ->> 'locked', 'false', 'the Clinic plan includes the TV display');
select is((tests.get('d')::jsonb -> 'panels' -> 0 ->> 'current_token_no')::int, 1,
          'the display shows the number being served');
select is(tests.get('d')::jsonb -> 'panels' -> 0 -> 'next', '[2]'::jsonb, 'and who is next');
select ok(tests.get('d') not like '%Asha%' and tests.get('d') not like '%Mohan%',
          'the display never shows patient names');
select is(public.get_display('WRONGCODE000'), null, 'a wrong code shows nothing');
select tests.logout();
update public.subscriptions set plan_id = (select id from public.plans where code = 'starter')
where organization_id = tests.uuid('cd_org');
select is(public.get_display('TVTESTCODE01') ->> 'locked', 'true',
          'the Starter plan does not include the TV display');

-- Reports
select tests.login_as(tests.uuid('owner'));
select throws_ok(format('select public.get_clinic_report(%L, current_date, current_date)', tests.get('cd_clinic')),
                 'P0001', 'plan_feature_unavailable', 'reports need the Clinic plan');
select tests.logout();
update public.subscriptions set plan_id = (select id from public.plans where code = 'clinic')
where organization_id = tests.uuid('cd_org');
select tests.login_as(tests.uuid('owner'));
select tests.set('r', public.get_clinic_report(tests.uuid('cd_clinic'), current_date - 1, current_date + 1)::text);
select is((tests.get('r')::jsonb -> 0 ->> 'tokens')::int, 2, 'the report counts the day''s tokens');
select is((tests.get('r')::jsonb -> 0 ->> 'walkins')::int, 1, 'and how many were walk-ins');
select tests.login_as(tests.uuid('recep'));
select throws_ok(format('select public.get_clinic_report(%L, current_date, current_date)', tests.get('cd_clinic')),
                 'P0001', 'not_allowed', 'receptionists do not see reports');

select * from finish();
rollback;
