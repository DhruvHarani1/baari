begin;
select plan(11);

select tests.set('owner', tests.create_user('+919800000801')::text);
select tests.set('pharm', tests.create_user('+919800000802')::text);
select tests.set('nurse', tests.create_user('+919800000803')::text);
select tests.setup_clinic('pu', tests.uuid('owner'));
insert into public.memberships (organization_id, profile_id, role) values
  (tests.uuid('pu_org'), tests.uuid('pharm'), 'pharmacist'),
  (tests.uuid('pu_org'), tests.uuid('nurse'), 'nurse');

select tests.login_as(tests.uuid('pharm'));
select tests.set('med', public.save_medicine(tests.uuid('pu_org'),
  '{"name": "Paracetamol", "strength": "500 mg", "mrp_paise": 200}') ->> 'id');
select tests.set('sup', public.save_supplier(tests.uuid('pu_org'),
  '{"name": "Shree Pharma Distributors", "gstin": "27abcde1234f1z5"}') ->> 'id');
select is((select gstin from public.suppliers where id = tests.uuid('sup')), '27ABCDE1234F1Z5', 'GSTIN upper-cased');
select throws_ok(format('select public.save_supplier(%L, %L)', tests.get('pu_org'), '{"name": "shree pharma distributors"}'),
                 'P0001', 'duplicate_name', 'supplier names are unique');

select tests.set('pur', public.create_purchase(tests.uuid('pu_org'), jsonb_build_object(
  'supplier_id', tests.get('sup'), 'invoice_no', 'SP/123', 'paid_paise', 5000,
  'items', jsonb_build_array(
    jsonb_build_object('medicine_id', tests.get('med'), 'batch_no', 'b1', 'expiry_date', current_date + 365,
                       'quantity', 100, 'cost_paise', 120),
    jsonb_build_object('medicine_id', tests.get('med'), 'batch_no', 'B2', 'expiry_date', current_date + 500,
                       'quantity', 50, 'cost_paise', 100)))) ->> 'id');
select is((select total_paise from public.purchases where id = tests.uuid('pur')), 17000::bigint, 'total = sum of lines');
select is((select sum(quantity)::int from public.stock_batches where medicine_id = tests.uuid('med')), 150,
          'stock added as batches');
select ok((select purchase_no like 'GRN-%' from public.purchases where id = tests.uuid('pur')), 'GRN number');
select is((public.list_suppliers(tests.uuid('pu_org')) -> 0 ->> 'due_paise')::bigint, 12000::bigint,
          'supplier due = total - paid');
select is((public.pay_purchase(tests.uuid('pur'), 12000) ->> 'paid_paise')::bigint, 17000::bigint, 'paid in full');
select throws_ok(format('select public.pay_purchase(%L, 1)', tests.get('pur')),
                 'P0001', 'invalid_input', 'cannot overpay');
select throws_ok(format('select public.create_purchase(%L, %L)', tests.get('pu_org'),
                 jsonb_build_object('supplier_id', tests.get('sup'), 'items', '[]'::jsonb)),
                 'P0001', 'invalid_input', 'a purchase needs lines');

select tests.login_as(tests.uuid('nurse'));
select throws_ok(format('select public.list_suppliers(%L)', tests.get('pu_org')),
                 'P0001', 'not_allowed', 'nurses do not see purchasing');
select is((select count(*)::int from public.purchases), 0, 'RLS hides purchases from nurses');

select * from finish();
rollback;
