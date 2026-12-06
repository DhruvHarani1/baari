begin;
select plan(8);

select tests.set('a', tests.create_user('+919800000001')::text);
select tests.set('b', tests.create_user('+919800000002')::text);

select is((select phone from public.profiles where id = tests.uuid('a')), '+919800000001',
          'a profile is created for every new user, with the phone in E.164');

select tests.login_as(tests.uuid('a'));
update public.profiles set full_name = 'Asha' where id = auth.uid();
select is((select full_name from public.profiles where id = auth.uid()), 'Asha',
          'users can update their own name');
select throws_ok($$ update public.profiles set is_platform_admin = true where id = auth.uid() $$,
                 '42501', null, 'users cannot make themselves platform admin');
select is((select count(*)::int from public.profiles), 1, 'users see only their own profile');

select tests.set('a_person', tests.add_person('Asha')::text);
select throws_ok(
  format($$ insert into public.patient_people (owner_profile_id, full_name) values (%L, 'X') $$, tests.get('b')),
  '42501', null, 'users cannot add people to someone else''s account');

select tests.login_as(tests.uuid('b'));
select is((select count(*)::int from public.patient_people), 0,
          'users cannot see other users'' family members');
select is((select count(*)::int from public.patient_people where id = tests.uuid('a_person')), 0,
          'even by id');
update public.patient_people set full_name = 'Hacked' where id = tests.uuid('a_person');
select tests.logout();
select is((select full_name from public.patient_people where id = tests.uuid('a_person')), 'Asha',
          'users cannot change other users'' family members');

select * from finish();
rollback;
