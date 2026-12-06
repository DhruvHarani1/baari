begin;
select plan(4);

select tests.set('owner', tests.create_user('+919811111111')::text);
select tests.set('recep', tests.create_user('+919822222222')::text);
select tests.setup_clinic('c1', tests.uuid('owner'));
update public.profiles set full_name = 'Pooja' where id = tests.uuid('recep');
insert into public.memberships (organization_id, profile_id, role)
values (tests.uuid('c1_org'), tests.uuid('recep'), 'receptionist');

select tests.login_as(tests.uuid('owner'));
select public.invite_member(tests.uuid('c1_org'), '+919833333333', 'doctor');
select tests.set('m', public.get_org_members(tests.uuid('c1_org'))::text);
select is(jsonb_array_length(tests.get('m')::jsonb -> 'members'), 2, 'owners see all active members');
select ok(exists (select 1 from jsonb_array_elements(tests.get('m')::jsonb -> 'members') e
                  where e ->> 'name' = 'Pooja' and e ->> 'phone' = '+91 ••••••2222'),
          'with names and masked phones');
select is(tests.get('m')::jsonb -> 'invites' -> 0 ->> 'phone', '+91 ••••••3333', 'and pending invites, masked');

select tests.login_as(tests.uuid('recep'));
select throws_ok(format($$ select public.get_org_members(%L) $$, tests.get('c1_org')),
                 'P0001', 'not_allowed', 'receptionists cannot list staff');

select * from finish();
rollback;
