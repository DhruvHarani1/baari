begin;
select plan(48);

select tests.set('owner', tests.create_user('+919800000201')::text);
select tests.set('doc', tests.create_user('+919800000202')::text);
select tests.set('nurse', tests.create_user('+919800000203')::text);
select tests.set('recep', tests.create_user('+919800000204')::text);
select tests.set('pharm', tests.create_user('+919800000205')::text);
select tests.set('lab', tests.create_user('+919800000206')::text);
select tests.set('acct', tests.create_user('+919800000207')::text);
select tests.setup_clinic('m', tests.uuid('owner'));
insert into public.memberships (organization_id, profile_id, role) values
  (tests.uuid('m_org'), tests.uuid('doc'), 'doctor'),
  (tests.uuid('m_org'), tests.uuid('nurse'), 'nurse'),
  (tests.uuid('m_org'), tests.uuid('recep'), 'receptionist'),
  (tests.uuid('m_org'), tests.uuid('pharm'), 'pharmacist'),
  (tests.uuid('m_org'), tests.uuid('lab'), 'lab_technician'),
  (tests.uuid('m_org'), tests.uuid('acct'), 'accountant');
update public.doctors set profile_id = tests.uuid('doc') where id = tests.uuid('m_doctor');

select tests.login_as(tests.uuid('recep'));
select tests.set('pt', (public.save_patient(tests.uuid('m_org'), '{"full_name": "Asha Patel", "age_years": 30}') ->> 'id'));

------------------------------------------------------------------------------------------------
-- Billing
------------------------------------------------------------------------------------------------
select throws_ok(format('select public.save_service(%L, ''{"name": "OPD", "price_paise": 50000}'')', tests.get('m_org')),
                 'P0001', 'not_allowed', 'receptionists cannot change the price list');
select tests.login_as(tests.uuid('owner'));
select tests.set('svc', (public.save_service(tests.uuid('m_org'),
  '{"name": "OPD consultation", "category": "consultation", "price_paise": 50000}') ->> 'id'));
select tests.set('svc2', (public.save_service(tests.uuid('m_org'),
  '{"name": "Dressing", "category": "procedure", "price_paise": 20000, "tax_rate": 18}') ->> 'id'));
select throws_ok(format('select public.save_service(%L, ''{"name": "opd CONSULTATION", "price_paise": 1}'')', tests.get('m_org')),
                 'P0001', 'duplicate_name', 'service names are unique');

select tests.login_as(tests.uuid('recep'));
select tests.set('b1', (public.create_bill(tests.uuid('m_clinic'), jsonb_build_object(
  'patient_id', tests.get('pt'),
  'items', jsonb_build_array(jsonb_build_object('service_id', tests.get('svc')),
                             jsonb_build_object('service_id', tests.get('svc2'), 'quantity', 2)),
  'discount_paise', 10000,
  'payment', jsonb_build_object('amount_paise', 50000, 'method', 'upi', 'reference', 'UTR1'))) ->> 'id'));
select is((select bill_no from public.bills where id = tests.uuid('b1')), 'INV-000001', 'bills are numbered');
select is((select total_paise from public.bills where id = tests.uuid('b1')), 87200::bigint,
          'total = items + 18% tax on the dressing − discount');
select is((select paid_paise from public.bills where id = tests.uuid('b1')), 50000::bigint, 'payment recorded');
select is((select status::text from public.bills where id = tests.uuid('b1')), 'final', 'bill is final');
select throws_ok(format('select public.add_bill_item(%L, %L)', tests.get('b1'),
                        jsonb_build_object('service_id', tests.get('svc'))),
                 'P0001', 'bill_not_editable', 'final bills cannot change');
select throws_ok(format('select public.add_bill_payment(%L, 90000, ''cash'')', tests.get('b1')),
                 'P0001', 'payment_exceeds_due', 'cannot take more than is due');
select is((public.add_bill_payment(tests.uuid('b1'), 37200, 'cash') ->> 'due_paise')::int, 0, 'paid in full');
select throws_ok(format('select public.add_bill_payment(%L, -1000, ''cash'')', tests.get('b1')),
                 'P0001', 'not_allowed', 'receptionists cannot refund');
select throws_ok(format('select public.cancel_bill(%L, ''mistake'')', tests.get('b1')),
                 'P0001', 'not_allowed', 'receptionists cannot cancel bills');
select is((public.get_collection_report(tests.uuid('m_clinic')) ->> 'received_paise')::int, 87200,
          'collection report totals the day');
select is((public.get_collection_report(tests.uuid('m_clinic')) -> 'by_method' ->> 'upi')::int, 50000,
          'collection report by payment method');

select tests.login_as(tests.uuid('nurse'));
select throws_ok(format('select public.get_bill(%L)', tests.get('b1')), 'P0001', 'not_allowed',
                 'nurses cannot see bills');
select tests.login_as(tests.uuid('acct'));
select is(jsonb_array_length(public.list_bills(tests.uuid('m_clinic'))), 1, 'accountants see bills');

------------------------------------------------------------------------------------------------
-- Pharmacy
------------------------------------------------------------------------------------------------
select tests.login_as(tests.uuid('pharm'));
select tests.set('med', (public.save_medicine(tests.uuid('m_org'),
  '{"name": "Paracetamol", "strength": "650 mg", "mrp_paise": 200, "reorder_level": 5}') ->> 'id'));
select isnt(public.receive_stock(tests.uuid('med'), jsonb_build_object(
  'batch_no', 'late1', 'expiry_date', (current_date + 400)::text, 'quantity', 10, 'mrp_paise', 250)), null,
  'stock received');
select isnt(public.receive_stock(tests.uuid('med'), jsonb_build_object(
  'batch_no', 'EARLY', 'expiry_date', (current_date + 30)::text, 'quantity', 4, 'mrp_paise', 200)), null,
  'second batch received');
select throws_ok(format('select public.receive_stock(%L, %L)', tests.get('med'),
  jsonb_build_object('batch_no', 'OLD', 'expiry_date', (current_date - 1)::text, 'quantity', 4)),
  'P0001', 'invalid_input', 'expired stock cannot be received');
select is((public.search_medicines(tests.uuid('m_org'), 'para') -> 0 ->> 'stock')::int, 14, 'stock is summed');

select tests.set('disp', public.dispense_medicines(tests.uuid('m_clinic'), jsonb_build_object(
  'patient_id', tests.get('pt'), 'items', jsonb_build_array(jsonb_build_object('medicine_id', tests.get('med'), 'quantity', 6)),
  'payment', jsonb_build_object('amount_paise', 99999, 'method', 'cash')))::text);
select is((select quantity from public.stock_batches where batch_no = 'EARLY'), 0,
          'the earliest-expiring batch is used first');
select is((select quantity from public.stock_batches where batch_no = 'LATE1'), 8, 'then the next batch');
select is((tests.get('disp')::jsonb -> 'bill' ->> 'total_paise')::int, 4 * 200 + 2 * 250,
          'the bill charges each batch at its MRP');
select is((tests.get('disp')::jsonb -> 'bill' ->> 'paid_paise')::int, 1300, 'payment is capped at the total');
select throws_ok(format('select public.dispense_medicines(%L, %L)', tests.get('m_clinic'), jsonb_build_object(
  'customer_name', 'Walk-in', 'items', jsonb_build_array(jsonb_build_object('medicine_id', tests.get('med'), 'quantity', 99)))),
  'P0001', 'insufficient_stock', 'cannot dispense more than in stock');
select is((select quantity from public.stock_batches where batch_no = 'LATE1'), 8,
          'a failed dispense changes nothing');
select is(jsonb_array_length(public.get_pharmacy_overview(tests.uuid('m_clinic')) -> 'expiring'), 0,
          'empty batches are not listed as expiring');

select tests.login_as(tests.uuid('doc'));
select is(jsonb_array_length(public.search_medicines(tests.uuid('m_org'))), 1,
          'doctors can look up medicines for prescriptions');
select tests.login_as(tests.uuid('recep'));
select throws_ok(format('select public.search_medicines(%L)', tests.get('m_org')), 'P0001', 'not_allowed',
                 'receptionists cannot see the pharmacy');

------------------------------------------------------------------------------------------------
-- Laboratory
------------------------------------------------------------------------------------------------
select tests.login_as(tests.uuid('lab'));
select tests.set('cbc', (public.save_lab_test(tests.uuid('m_org'), '{"name": "Haemoglobin", "price_paise": 15000,
  "parameters": [{"name": "Hb", "unit": "g/dL", "low": 12, "high": 16}]}') ->> 'id'));
select tests.set('sugar', (public.save_lab_test(tests.uuid('m_org'), '{"name": "Blood sugar (F)", "price_paise": 8000,
  "parameters": [{"name": "Glucose", "unit": "mg/dL", "low": 70, "high": 100}]}') ->> 'id'));

select tests.login_as(tests.uuid('doc'));
select tests.set('ordj', public.create_lab_order(tests.uuid('m_clinic'), tests.uuid('pt'),
  array[tests.uuid('cbc'), tests.uuid('sugar')])::text);
select tests.set('ord', tests.get('ordj')::jsonb ->> 'id');
select is((select order_no from public.lab_orders where id = tests.uuid('ord')), 'LAB-000001', 'lab orders are numbered');
select is((tests.get('ordj')::jsonb -> 'bill' ->> 'total_paise')::int, 23000, 'the order is billed');

select tests.login_as(tests.uuid('lab'));
select is(public.collect_lab_sample(tests.uuid('ord')) ->> 'status', 'collected', 'sample collected');
select is((public.save_lab_results((select id from public.lab_order_items where order_id = tests.uuid('ord') and name = 'Haemoglobin'),
          '[{"name": "Hb", "value": "10.5"}]') -> 'items' -> 1 -> 'results' -> 0 ->> 'flag'), 'L',
          'low values are flagged');
select is(public.save_lab_results((select id from public.lab_order_items where order_id = tests.uuid('ord') and name like 'Blood%'),
          '[{"name": "Glucose", "value": "92"}]') ->> 'status', 'completed', 'the order completes with the last result');

select tests.login_as(tests.uuid('recep'));
select is(public.get_lab_order(tests.uuid('ord')) -> 'items' -> 0 -> 'results', null,
          'the desk sees the order but not the results');

------------------------------------------------------------------------------------------------
-- In-patients
------------------------------------------------------------------------------------------------
select tests.login_as(tests.uuid('owner'));
select tests.set('ward', (public.save_ward(tests.uuid('m_clinic'),
  '{"name": "General ward", "daily_rate_paise": 100000, "add_beds": 3, "bed_prefix": "G"}') ->> 'id'));
select is((select count(*)::int from public.beds where ward_id = tests.uuid('ward')), 3, 'beds added with the ward');

select tests.login_as(tests.uuid('recep'));
select tests.set('adm', (public.admit_patient(tests.uuid('m_clinic'), tests.uuid('pt'),
  (select id from public.beds where label = 'G1'),
  jsonb_build_object('doctor_id', tests.get('m_doctor'), 'reason', 'Fever',
                     'advance', jsonb_build_object('amount_paise', 200000, 'method', 'cash'))) ->> 'id'));
select is((select status::text from public.beds where label = 'G1'), 'occupied', 'the bed is occupied');
select is((select paid_paise from public.bills b join public.admissions a on a.bill_id = b.id
           where a.id = tests.uuid('adm')), 200000::bigint, 'the advance is on the stay''s bill');
select throws_ok(format('select public.admit_patient(%L, %L, %L)', tests.get('m_clinic'), tests.get('pt'),
                        (select id from public.beds where label = 'G2')),
                 'P0001', 'already_admitted', 'a patient cannot be admitted twice');

select tests.login_as(tests.uuid('nurse'));
select isnt(public.add_nursing_note(tests.uuid('adm'), 'Temp 101F, paracetamol given', 'medication'), null,
            'nurses add notes');
select isnt(public.record_admission_vitals(tests.uuid('adm'), '{"temperature_c": 38.3}'), null,
            'nurses record ward vitals');
select is(public.transfer_bed(tests.uuid('adm'), (select id from public.beds where label = 'G2')) -> 'bed' ->> 'label',
          'G2', 'transfer to another bed');
select is((select status::text from public.beds where label = 'G1'), 'cleaning', 'the old bed goes for cleaning');

-- Pretend the stay started 2.5 days ago.
select tests.logout();
update public.bed_stays set from_at = from_at - interval '60 hours', to_at = to_at - interval '12 hours'
where admission_id = tests.uuid('adm') and to_at is not null;
update public.bed_stays set from_at = from_at - interval '12 hours'
where admission_id = tests.uuid('adm') and to_at is null;
select tests.login_as(tests.uuid('doc'));
select is(public.discharge_patient(tests.uuid('adm'), '{"final_diagnosis": "Viral fever", "advice": "Rest"}') ->> 'status',
          'discharged', 'the doctor discharges');
select tests.logout();
select is((select sum(quantity)::int from public.bill_items i join public.admissions a on a.bill_id = i.bill_id
           where a.id = tests.uuid('adm') and i.source_type = 'room'), 3,
          'room charges: 2 started days in G1 + 1 in G2');
select is((select b.status::text from public.bills b join public.admissions a on a.bill_id = b.id
           where a.id = tests.uuid('adm')), 'final', 'the stay''s bill is final');
select tests.login_as(tests.uuid('doc'));
select is((public.get_hospital_dashboard(tests.uuid('m_clinic')) ->> 'discharges_today')::int, 1,
          'the dashboard counts discharges');
select is(public.get_hospital_dashboard(tests.uuid('m_clinic')) -> 'collected_today_paise', null,
          'doctors do not see money on the dashboard');
select tests.login_as(tests.uuid('acct'));
select ok((public.get_hospital_dashboard(tests.uuid('m_clinic')) ->> 'collected_today_paise')::int > 0,
          'accountants see collections');

select * from finish();
rollback;
