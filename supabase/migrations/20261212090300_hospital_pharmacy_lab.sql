-- Hospital edition, part 4: pharmacy (medicines, batches with expiry, dispensing with FEFO)
-- and laboratory (test catalogue, orders, sample collection, results, reports).

------------------------------------------------------------------------------------------------
-- Pharmacy
------------------------------------------------------------------------------------------------
create type public.medicine_form as enum (
  'tablet', 'capsule', 'syrup', 'injection', 'ointment', 'drops', 'inhaler', 'powder', 'device', 'other');
create type public.stock_movement_type as enum ('receive', 'dispense', 'adjust', 'return', 'expire');

create table public.medicines (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 120),
  generic_name text check (char_length(generic_name) <= 120),
  form public.medicine_form not null default 'tablet',
  strength text check (char_length(strength) <= 40),
  manufacturer text check (char_length(manufacturer) <= 80),
  hsn text check (hsn ~ '^[0-9]{4,8}$'),
  tax_rate numeric(4, 2) not null default 12 check (tax_rate between 0 and 28),
  mrp_paise int check (mrp_paise between 0 and 10000000),
  reorder_level int not null default 10 check (reorder_level between 0 and 100000),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index medicines_name_unique
  on public.medicines (organization_id, lower(name), lower(coalesce(strength, '')));

alter table public.prescription_items
  add constraint prescription_items_medicine_fk
  foreign key (medicine_id) references public.medicines (id) on delete set null;

create table public.stock_batches (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  medicine_id uuid not null references public.medicines (id) on delete cascade,
  batch_no text not null check (char_length(btrim(batch_no)) between 1 and 40),
  expiry_date date not null,
  quantity int not null check (quantity >= 0),
  cost_paise int check (cost_paise between 0 and 10000000),
  mrp_paise int not null check (mrp_paise between 0 and 10000000),
  supplier text check (char_length(supplier) <= 100),
  received_at timestamptz not null default now(),
  received_by uuid references public.profiles (id) on delete set null,
  unique (medicine_id, batch_no)
);
create index stock_batches_fefo_idx on public.stock_batches (medicine_id, expiry_date) where quantity > 0;

create table public.stock_movements (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  medicine_id uuid not null references public.medicines (id) on delete cascade,
  batch_id uuid references public.stock_batches (id) on delete set null,
  type public.stock_movement_type not null,
  quantity int not null check (quantity <> 0),
  reference_id uuid,
  note text check (char_length(note) <= 200),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index stock_movements_medicine_idx on public.stock_movements (medicine_id, created_at desc);

create table public.dispenses (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  clinic_id uuid not null references public.clinics (id) on delete cascade,
  patient_id uuid references public.patients (id) on delete set null,
  encounter_id uuid references public.encounters (id) on delete set null,
  bill_id uuid references public.bills (id) on delete set null,
  dispense_no text not null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index dispenses_clinic_idx on public.dispenses (clinic_id, created_at desc);
create index dispenses_encounter_idx on public.dispenses (encounter_id);

create function private.medicine_stock(p_medicine uuid) returns int
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(sum(quantity), 0)::int from stock_batches
  where medicine_id = p_medicine and expiry_date >= current_date;
$$;

create function public.save_medicine(p_org uuid, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_id uuid := nullif(p_data ->> 'id', '')::uuid;
  row public.medicines;
begin
  if not private.can(p_org, 'pharmacy') then
    perform private.fail('not_allowed');
  end if;
  if v_id is null then
    insert into medicines (organization_id, name, generic_name, form, strength, manufacturer, hsn, tax_rate,
                           mrp_paise, reorder_level)
    values (p_org, private.clean_text(p_data ->> 'name', 120), private.clean_text(p_data ->> 'generic_name', 120),
            coalesce(nullif(p_data ->> 'form', ''), 'tablet')::public.medicine_form,
            private.clean_text(p_data ->> 'strength', 40), private.clean_text(p_data ->> 'manufacturer', 80),
            private.clean_text(p_data ->> 'hsn', 8), coalesce(nullif(p_data ->> 'tax_rate', '')::numeric, 12),
            nullif(p_data ->> 'mrp_paise', '')::int, coalesce(nullif(p_data ->> 'reorder_level', '')::int, 10))
    returning * into row;
  else
    update medicines set
      name = private.clean_text(p_data ->> 'name', 120),
      generic_name = private.clean_text(p_data ->> 'generic_name', 120),
      form = coalesce(nullif(p_data ->> 'form', ''), 'tablet')::public.medicine_form,
      strength = private.clean_text(p_data ->> 'strength', 40),
      manufacturer = private.clean_text(p_data ->> 'manufacturer', 80),
      hsn = private.clean_text(p_data ->> 'hsn', 8),
      tax_rate = coalesce(nullif(p_data ->> 'tax_rate', '')::numeric, 12),
      mrp_paise = nullif(p_data ->> 'mrp_paise', '')::int,
      reorder_level = coalesce(nullif(p_data ->> 'reorder_level', '')::int, 10),
      is_active = coalesce((p_data ->> 'is_active')::boolean, true),
      updated_at = now()
    where id = v_id and organization_id = p_org
    returning * into row;
    if not found then
      perform private.fail('not_found');
    end if;
  end if;
  return to_jsonb(row) || jsonb_build_object('stock', private.medicine_stock(row.id));
exception
  when unique_violation then
    perform private.fail('duplicate_name');
  when invalid_text_representation or check_violation or not_null_violation
       or numeric_value_out_of_range then
    perform private.fail('invalid_input');
end;
$$;

-- Medicines with current (unexpired) stock. Doctors use it to pick medicines for prescriptions.
create function public.search_medicines(p_org uuid, p_query text default '', p_limit int default 50)
returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  q text := replace(replace(btrim(coalesce(p_query, '')), '%', ''), '_', '');
begin
  if not (private.can(p_org, 'pharmacy') or private.can(p_org, 'clinical.write')) then
    perform private.fail('not_allowed');
  end if;
  return coalesce((
    select jsonb_agg(to_jsonb(m) || jsonb_build_object(
      'stock', private.medicine_stock(m.id),
      'next_expiry', (select min(expiry_date) from stock_batches b
                      where b.medicine_id = m.id and b.quantity > 0 and b.expiry_date >= current_date),
      'batch_mrp_paise', (select b.mrp_paise from stock_batches b
                          where b.medicine_id = m.id and b.quantity > 0 and b.expiry_date >= current_date
                          order by b.expiry_date limit 1))
      order by m.name)
    from (select * from medicines
          where organization_id = p_org and is_active
            and (q = '' or name ilike '%' || q || '%' or generic_name ilike '%' || q || '%')
          order by name limit least(greatest(coalesce(p_limit, 50), 1), 500)) m
  ), '[]'::jsonb);
end;
$$;

create function public.receive_stock(p_medicine uuid, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  med public.medicines;
  qty int := (p_data ->> 'quantity')::int;
  row public.stock_batches;
begin
  select * into med from medicines where id = p_medicine;
  if not found or not private.can(med.organization_id, 'pharmacy') then
    perform private.fail('not_allowed');
  end if;
  if qty is null or qty <= 0 or (p_data ->> 'expiry_date')::date < current_date then
    perform private.fail('invalid_input');
  end if;
  insert into stock_batches (organization_id, medicine_id, batch_no, expiry_date, quantity, cost_paise,
                             mrp_paise, supplier, received_by)
  values (med.organization_id, p_medicine, upper(private.clean_text(p_data ->> 'batch_no', 40)),
          (p_data ->> 'expiry_date')::date, qty, nullif(p_data ->> 'cost_paise', '')::int,
          coalesce(nullif(p_data ->> 'mrp_paise', '')::int, med.mrp_paise),
          private.clean_text(p_data ->> 'supplier', 100), auth.uid())
  on conflict (medicine_id, batch_no) do update
    set quantity = stock_batches.quantity + excluded.quantity
  returning * into row;
  insert into stock_movements (organization_id, medicine_id, batch_id, type, quantity, note, created_by)
  values (med.organization_id, p_medicine, row.id, 'receive', qty,
          private.clean_text(p_data ->> 'supplier', 100), auth.uid());
  return to_jsonb(row);
exception
  when invalid_text_representation or check_violation or not_null_violation
       or numeric_value_out_of_range or invalid_datetime_format or datetime_field_overflow then
    perform private.fail('invalid_input');
end;
$$;

-- Correct a batch's count (breakage, count mismatch, expired stock written off).
create function public.adjust_stock(p_batch uuid, p_delta int, p_reason text,
                                    p_type public.stock_movement_type default 'adjust')
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  row public.stock_batches;
begin
  select * into row from stock_batches where id = p_batch for update;
  if not found or not private.can(row.organization_id, 'pharmacy') then
    perform private.fail('not_allowed');
  end if;
  if coalesce(p_delta, 0) = 0 or row.quantity + p_delta < 0 or private.clean_text(p_reason, 200) is null
     or p_type not in ('adjust', 'expire', 'return') then
    perform private.fail('invalid_input');
  end if;
  update stock_batches set quantity = quantity + p_delta where id = p_batch returning * into row;
  insert into stock_movements (organization_id, medicine_id, batch_id, type, quantity, note, created_by)
  values (row.organization_id, row.medicine_id, p_batch, p_type, p_delta, private.clean_text(p_reason, 200),
          auth.uid());
  return to_jsonb(row);
end;
$$;

-- Sell/issue medicines: takes stock from the earliest-expiring batches first, writes a final
-- bill (pharmacy items at batch MRP) and optionally records the payment.
-- p_data: {patient_id | customer_name, encounter_id, items: [{medicine_id, quantity}],
--          discount_paise, payment: {amount_paise, method, reference}}
create function public.dispense_medicines(p_clinic uuid, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := private.clinic_org(p_clinic);
  bill public.bills;
  disp public.dispenses;
  item jsonb;
  med public.medicines;
  need int;
  take int;
  b record;
begin
  if v_org is null or not private.can(v_org, 'pharmacy') then
    perform private.fail('not_allowed');
  end if;
  if jsonb_typeof(p_data -> 'items') <> 'array' or jsonb_array_length(p_data -> 'items') = 0
     or jsonb_array_length(p_data -> 'items') > 50
     or (nullif(p_data ->> 'patient_id', '') is null and private.clean_text(p_data ->> 'customer_name', 100) is null) then
    perform private.fail('invalid_input');
  end if;
  bill := private.new_bill(p_clinic, nullif(p_data ->> 'patient_id', '')::uuid, p_data ->> 'customer_name',
                           nullif(p_data ->> 'encounter_id', '')::uuid, null);
  insert into dispenses (organization_id, clinic_id, patient_id, encounter_id, bill_id, dispense_no, created_by)
  values (v_org, p_clinic, bill.patient_id, bill.encounter_id, bill.id,
          private.next_number(v_org, 'dispense', 'RX'), auth.uid())
  returning * into disp;

  for item in select * from jsonb_array_elements(p_data -> 'items') loop
    select * into med from medicines where id = (item ->> 'medicine_id')::uuid and organization_id = v_org;
    need := (item ->> 'quantity')::int;
    if med.id is null or need is null or need <= 0 then
      perform private.fail('invalid_input');
    end if;
    for b in select * from stock_batches
             where medicine_id = med.id and quantity > 0 and expiry_date >= current_date
             order by expiry_date, received_at for update loop
      exit when need = 0;
      take := least(need, b.quantity);
      update stock_batches set quantity = quantity - take where id = b.id;
      insert into stock_movements (organization_id, medicine_id, batch_id, type, quantity, reference_id, created_by)
      values (v_org, med.id, b.id, 'dispense', -take, disp.id, auth.uid());
      perform private.insert_bill_item(bill, jsonb_build_object(
        'category', 'pharmacy', 'quantity', take, 'unit_price_paise', b.mrp_paise,
        'tax_rate', 0, -- MRP already includes GST
        'description', med.name || coalesce(' ' || med.strength, '') || ' (batch ' || b.batch_no
                       || ', exp ' || to_char(b.expiry_date, 'MM/YY') || ')',
        'source_type', 'dispense', 'source_id', disp.id));
      need := need - take;
    end loop;
    if need > 0 then
      perform private.fail('insufficient_stock');
    end if;
  end loop;

  update bills set discount_paise = coalesce(nullif(p_data ->> 'discount_paise', '')::bigint, 0) where id = bill.id;
  bill := private.recalc_bill(bill.id);
  if bill.discount_paise > bill.subtotal_paise then
    perform private.fail('invalid_input');
  end if;
  update bills set status = 'final', finalized_at = now(), finalized_by = auth.uid() where id = bill.id;
  if jsonb_typeof(p_data -> 'payment') = 'object' then
    insert into bill_payments (organization_id, bill_id, clinic_id, amount_paise, method, reference, received_by)
    values (v_org, bill.id, p_clinic,
            least((p_data -> 'payment' ->> 'amount_paise')::bigint, bill.total_paise),
            (p_data -> 'payment' ->> 'method')::public.payment_method,
            private.clean_text(p_data -> 'payment' ->> 'reference', 60), auth.uid());
    perform private.recalc_bill(bill.id);
  end if;
  perform private.audit(v_org, 'pharmacy.dispense', 'dispenses', disp.id);
  return jsonb_build_object('dispense', to_jsonb(disp), 'bill', private.bill_json(bill.id));
exception
  when invalid_text_representation or check_violation or not_null_violation
       or numeric_value_out_of_range then
    perform private.fail('invalid_input');
end;
$$;

-- Pharmacy home: low stock, expiring soon, stock value, recent consultations with prescriptions
-- not yet dispensed.
create function public.get_pharmacy_overview(p_clinic uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := private.clinic_org(p_clinic);
begin
  if v_org is null or not private.can(v_org, 'pharmacy') then
    perform private.fail('not_allowed');
  end if;
  return jsonb_build_object(
    'medicines_count', (select count(*) from medicines where organization_id = v_org and is_active),
    'stock_value_paise', coalesce((select sum(quantity::bigint * coalesce(cost_paise, mrp_paise)) from stock_batches
                                   where organization_id = v_org and expiry_date >= current_date), 0),
    'low_stock', coalesce((
      select jsonb_agg(x order by (x ->> 'stock')::int) from (
        select jsonb_build_object('id', m.id, 'name', m.name, 'strength', m.strength,
                                  'stock', private.medicine_stock(m.id), 'reorder_level', m.reorder_level) as x
        from medicines m where m.organization_id = v_org and m.is_active
          and private.medicine_stock(m.id) <= m.reorder_level
        limit 100) s), '[]'::jsonb),
    'expiring', coalesce((
      select jsonb_agg(jsonb_build_object('batch_id', b.id, 'medicine', m.name, 'strength', m.strength,
                                          'batch_no', b.batch_no, 'expiry_date', b.expiry_date,
                                          'quantity', b.quantity) order by b.expiry_date)
      from stock_batches b join medicines m on m.id = b.medicine_id
      where b.organization_id = v_org and b.quantity > 0 and b.expiry_date < current_date + 90), '[]'::jsonb),
    'pending_prescriptions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'encounter_id', e.id, 'encounter_no', e.encounter_no, 'completed_at', e.completed_at,
        'doctor_name', d.display_name,
        'patient', jsonb_build_object('id', p.id, 'uhid', p.uhid, 'full_name', p.full_name),
        'items', (select jsonb_agg(jsonb_build_object('name', i.name, 'medicine_id', i.medicine_id,
                                                       'quantity', i.quantity, 'frequency', i.frequency,
                                                       'duration_days', i.duration_days) order by i.sort)
                  from prescription_items i where i.encounter_id = e.id))
        order by e.completed_at desc)
      from encounters e join patients p on p.id = e.patient_id left join doctors d on d.id = e.doctor_id
      where e.clinic_id = p_clinic and e.status = 'completed' and e.completed_at > now() - interval '3 days'
        and exists (select 1 from prescription_items i where i.encounter_id = e.id)
        and not exists (select 1 from dispenses x where x.encounter_id = e.id)), '[]'::jsonb));
end;
$$;

create function public.get_medicine_detail(p_medicine uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  med public.medicines;
begin
  select * into med from medicines where id = p_medicine;
  if not found or not private.can(med.organization_id, 'pharmacy') then
    perform private.fail('not_allowed');
  end if;
  return to_jsonb(med) || jsonb_build_object(
    'stock', private.medicine_stock(med.id),
    'batches', coalesce((select jsonb_agg(to_jsonb(b) - 'organization_id' order by b.expiry_date)
                         from stock_batches b where b.medicine_id = med.id and b.quantity > 0), '[]'::jsonb),
    'movements', coalesce((select jsonb_agg(jsonb_build_object('type', s.type, 'quantity', s.quantity,
                                                               'note', s.note, 'created_at', s.created_at,
                                                               'batch_no', b.batch_no)
                                            order by s.created_at desc)
                           from (select * from stock_movements where medicine_id = med.id
                                 order by created_at desc limit 50) s
                           left join stock_batches b on b.id = s.batch_id), '[]'::jsonb));
end;
$$;

------------------------------------------------------------------------------------------------
-- Laboratory
------------------------------------------------------------------------------------------------
create type public.lab_order_status as enum ('ordered', 'collected', 'completed', 'cancelled');

create table public.lab_tests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 120),
  code text check (char_length(code) <= 20),
  sample_type text check (char_length(sample_type) <= 40),
  price_paise int not null default 0 check (price_paise between 0 and 100000000),
  turnaround_hours int check (turnaround_hours between 0 and 720),
  -- [{name, unit, low, high, ref_text}]
  parameters jsonb not null default '[]'::jsonb check (jsonb_typeof(parameters) = 'array'
                                                        and jsonb_array_length(parameters) <= 60),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index lab_tests_name_unique on public.lab_tests (organization_id, lower(name));

create table public.lab_orders (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  clinic_id uuid not null references public.clinics (id) on delete cascade,
  patient_id uuid not null references public.patients (id) on delete cascade,
  encounter_id uuid references public.encounters (id) on delete set null,
  bill_id uuid references public.bills (id) on delete set null,
  order_no text not null,
  status public.lab_order_status not null default 'ordered',
  is_urgent boolean not null default false,
  notes text check (char_length(notes) <= 300),
  ordered_by uuid references public.profiles (id) on delete set null,
  ordered_at timestamptz not null default now(),
  collected_by uuid references public.profiles (id) on delete set null,
  collected_at timestamptz,
  completed_at timestamptz,
  unique (organization_id, order_no)
);
create index lab_orders_clinic_idx on public.lab_orders (clinic_id, ordered_at desc);
create index lab_orders_patient_idx on public.lab_orders (patient_id, ordered_at desc);

create table public.lab_order_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  order_id uuid not null references public.lab_orders (id) on delete cascade,
  test_id uuid references public.lab_tests (id) on delete set null,
  name text not null,
  price_paise int not null default 0,
  parameters jsonb not null default '[]'::jsonb,
  -- [{name, value, unit, ref, flag}] flag: L, H or null
  results jsonb,
  result_note text check (char_length(result_note) <= 1000),
  is_done boolean not null default false,
  completed_by uuid references public.profiles (id) on delete set null,
  completed_at timestamptz
);
create index lab_order_items_order_idx on public.lab_order_items (order_id);

create function public.save_lab_test(p_org uuid, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_id uuid := nullif(p_data ->> 'id', '')::uuid;
  row public.lab_tests;
begin
  if not private.can(p_org, 'lab') then
    perform private.fail('not_allowed');
  end if;
  if v_id is null then
    insert into lab_tests (organization_id, name, code, sample_type, price_paise, turnaround_hours, parameters)
    values (p_org, private.clean_text(p_data ->> 'name', 120), private.clean_text(p_data ->> 'code', 20),
            private.clean_text(p_data ->> 'sample_type', 40), coalesce(nullif(p_data ->> 'price_paise', '')::int, 0),
            nullif(p_data ->> 'turnaround_hours', '')::int, coalesce(p_data -> 'parameters', '[]'))
    returning * into row;
  else
    update lab_tests set
      name = private.clean_text(p_data ->> 'name', 120), code = private.clean_text(p_data ->> 'code', 20),
      sample_type = private.clean_text(p_data ->> 'sample_type', 40),
      price_paise = coalesce(nullif(p_data ->> 'price_paise', '')::int, 0),
      turnaround_hours = nullif(p_data ->> 'turnaround_hours', '')::int,
      parameters = coalesce(p_data -> 'parameters', '[]'),
      is_active = coalesce((p_data ->> 'is_active')::boolean, true), updated_at = now()
    where id = v_id and organization_id = p_org returning * into row;
    if not found then
      perform private.fail('not_found');
    end if;
  end if;
  return to_jsonb(row);
exception
  when unique_violation then
    perform private.fail('duplicate_name');
  when invalid_text_representation or check_violation or not_null_violation
       or numeric_value_out_of_range then
    perform private.fail('invalid_input');
end;
$$;

-- Order tests for a patient (doctor from a consultation, or the lab/reception desk). With
-- p_bill a final bill for the tests is created, to be paid at the desk.
create function public.create_lab_order(p_clinic uuid, p_patient uuid, p_tests uuid[],
                                        p_encounter uuid default null, p_urgent boolean default false,
                                        p_notes text default null, p_bill boolean default true)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := private.clinic_org(p_clinic);
  ord public.lab_orders;
  bill public.bills;
  t public.lab_tests;
begin
  if v_org is null or not (private.can(v_org, 'clinical.write') or private.can(v_org, 'lab')
                           or private.can(v_org, 'billing')) then
    perform private.fail('not_allowed');
  end if;
  if coalesce(cardinality(p_tests), 0) = 0 or cardinality(p_tests) > 40
     or not exists (select 1 from patients where id = p_patient and organization_id = v_org) then
    perform private.fail('invalid_input');
  end if;
  insert into lab_orders (organization_id, clinic_id, patient_id, encounter_id, order_no, is_urgent, notes, ordered_by)
  values (v_org, p_clinic, p_patient, p_encounter, private.next_number(v_org, 'lab', 'LAB'),
          coalesce(p_urgent, false), private.clean_text(p_notes, 300), auth.uid())
  returning * into ord;
  for t in select * from lab_tests where id = any (p_tests) and organization_id = v_org and is_active loop
    insert into lab_order_items (organization_id, order_id, test_id, name, price_paise, parameters)
    values (v_org, ord.id, t.id, t.name, t.price_paise, t.parameters);
  end loop;
  if (select count(*) from lab_order_items where order_id = ord.id) <> cardinality(p_tests) then
    perform private.fail('not_found');
  end if;
  if p_bill and exists (select 1 from lab_order_items where order_id = ord.id and price_paise > 0) then
    bill := private.new_bill(p_clinic, p_patient, null, p_encounter, null);
    perform private.insert_bill_item(bill, jsonb_build_object(
      'category', 'lab', 'description', i.name, 'unit_price_paise', i.price_paise,
      'source_type', 'lab_order', 'source_id', ord.id))
    from lab_order_items i where i.order_id = ord.id;
    perform private.recalc_bill(bill.id);
    update bills set status = 'final', finalized_at = now(), finalized_by = auth.uid() where id = bill.id;
    update lab_orders set bill_id = bill.id where id = ord.id;
  end if;
  perform private.audit(v_org, 'lab.order', 'lab_orders', ord.id);
  return public.get_lab_order(ord.id);
end;
$$;

create function public.get_lab_order(p_order uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  o public.lab_orders;
begin
  select * into o from lab_orders where id = p_order;
  if not found or not (private.can(o.organization_id, 'lab') or private.can(o.organization_id, 'clinical.read')
                       or private.can(o.organization_id, 'billing')) then
    perform private.fail('not_allowed');
  end if;
  return to_jsonb(o) || jsonb_build_object(
    'patient', (select private.patient_json(p) from patients p where p.id = o.patient_id),
    'clinic', (select jsonb_build_object('name', c.name, 'address_line', c.address_line, 'city', c.city,
                                         'phone', c.phone) from clinics c where c.id = o.clinic_id),
    'doctor_name', (select d.display_name from encounters e join doctors d on d.id = e.doctor_id
                    where e.id = o.encounter_id),
    'ordered_by_name', (select full_name from profiles where id = o.ordered_by),
    'bill', (select jsonb_build_object('id', b.id, 'bill_no', b.bill_no, 'total_paise', b.total_paise,
                                       'paid_paise', b.paid_paise) from bills b where b.id = o.bill_id),
    -- Results are shown only to the lab and clinical staff.
    'items', coalesce((select jsonb_agg(
      case when private.can(o.organization_id, 'lab') or private.can(o.organization_id, 'clinical.read')
           then to_jsonb(i) - 'organization_id'
           else jsonb_build_object('id', i.id, 'name', i.name, 'is_done', i.is_done, 'price_paise', i.price_paise)
      end order by i.name) from lab_order_items i where i.order_id = o.id), '[]'::jsonb));
end;
$$;

create function public.list_lab_orders(p_clinic uuid, p_status public.lab_order_status default null,
                                       p_date date default null, p_patient uuid default null)
returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := private.clinic_org(p_clinic);
  tz text := coalesce((select timezone from clinics where id = p_clinic), 'Asia/Kolkata');
begin
  if v_org is null or not (private.can(v_org, 'lab') or private.can(v_org, 'clinical.read')
                           or private.can(v_org, 'billing')) then
    perform private.fail('not_allowed');
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', o.id, 'order_no', o.order_no, 'status', o.status, 'is_urgent', o.is_urgent,
      'ordered_at', o.ordered_at, 'completed_at', o.completed_at,
      'patient', jsonb_build_object('id', p.id, 'uhid', p.uhid, 'full_name', p.full_name, 'sex', p.sex,
                                    'age_years', extract(year from age(current_date, p.date_of_birth))::int),
      'tests', (select jsonb_agg(i.name order by i.name) from lab_order_items i where i.order_id = o.id),
      'done', (select count(*) filter (where i.is_done) from lab_order_items i where i.order_id = o.id),
      'total', (select count(*) from lab_order_items i where i.order_id = o.id),
      'paid', (select b.paid_paise >= b.total_paise from bills b where b.id = o.bill_id))
      order by o.is_urgent desc, o.ordered_at desc)
    from (select * from lab_orders
          where clinic_id = p_clinic
            and (p_patient is null or patient_id = p_patient)
            and (p_status is null or status = p_status)
            and (p_date is null or (ordered_at at time zone tz)::date = p_date)
            and (p_status is not null or p_date is not null or p_patient is not null
                 or status in ('ordered', 'collected') or ordered_at > now() - interval '2 days')
          order by ordered_at desc limit 300) o
    join patients p on p.id = o.patient_id
  ), '[]'::jsonb);
end;
$$;

create function public.collect_lab_sample(p_order uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  o public.lab_orders;
begin
  select * into o from lab_orders where id = p_order for update;
  if not found or not (private.can(o.organization_id, 'lab') or private.can(o.organization_id, 'vitals.write')) then
    perform private.fail('not_allowed');
  end if;
  if o.status <> 'ordered' then
    perform private.fail('invalid_state');
  end if;
  update lab_orders set status = 'collected', collected_at = now(), collected_by = auth.uid() where id = p_order;
  return public.get_lab_order(p_order);
end;
$$;

-- Enter results for one test. Flags L/H are worked out from each parameter's range.
-- p_results: [{name, value}]
create function public.save_lab_results(p_item uuid, p_results jsonb, p_note text default null,
                                        p_done boolean default true)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  it public.lab_order_items;
  o public.lab_orders;
  res jsonb := '[]'::jsonb;
  r jsonb;
  par jsonb;
  val text;
  num numeric;
  flag text;
begin
  select * into it from lab_order_items where id = p_item for update;
  if not found or not private.can(it.organization_id, 'lab') then
    perform private.fail('not_allowed');
  end if;
  select * into o from lab_orders where id = it.order_id for update;
  if o.status = 'cancelled' then
    perform private.fail('invalid_state');
  end if;
  if jsonb_typeof(p_results) <> 'array' or jsonb_array_length(p_results) > 60 then
    perform private.fail('invalid_input');
  end if;
  for r in select * from jsonb_array_elements(p_results) loop
    val := private.clean_text(r ->> 'value', 100);
    select x into par from jsonb_array_elements(it.parameters) x where x ->> 'name' = r ->> 'name' limit 1;
    flag := null;
    if val ~ '^-?[0-9]+(\.[0-9]+)?$' then
      num := val::numeric;
      if par ->> 'low' ~ '^-?[0-9]+(\.[0-9]+)?$' and num < (par ->> 'low')::numeric then
        flag := 'L';
      elsif par ->> 'high' ~ '^-?[0-9]+(\.[0-9]+)?$' and num > (par ->> 'high')::numeric then
        flag := 'H';
      end if;
    end if;
    res := res || jsonb_build_array(jsonb_build_object(
      'name', private.clean_text(r ->> 'name', 80), 'value', val, 'unit', par ->> 'unit',
      'ref', coalesce(par ->> 'ref_text',
                      case when par ? 'low' or par ? 'high'
                           then concat_ws(' – ', par ->> 'low', par ->> 'high') end),
      'flag', flag));
  end loop;
  update lab_order_items set results = res, result_note = private.clean_text(p_note, 1000),
    is_done = coalesce(p_done, true),
    completed_by = case when p_done then auth.uid() end, completed_at = case when p_done then now() end
  where id = p_item;
  if not exists (select 1 from lab_order_items where order_id = o.id and not is_done) then
    update lab_orders set status = 'completed', completed_at = now(),
      collected_at = coalesce(collected_at, now()) where id = o.id;
  elsif o.status = 'ordered' then
    update lab_orders set status = 'collected', collected_at = now(), collected_by = auth.uid() where id = o.id;
  end if;
  perform private.audit(o.organization_id, 'lab.result', 'lab_orders', o.id);
  return public.get_lab_order(o.id);
end;
$$;

create function public.cancel_lab_order(p_order uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  o public.lab_orders;
begin
  select * into o from lab_orders where id = p_order for update;
  if not found or not (private.can(o.organization_id, 'lab') or private.can(o.organization_id, 'clinical.write')) then
    perform private.fail('not_allowed');
  end if;
  if o.status = 'completed' then
    perform private.fail('invalid_state');
  end if;
  update lab_orders set status = 'cancelled' where id = p_order;
  perform private.audit(o.organization_id, 'lab.cancel', 'lab_orders', o.id);
  return public.get_lab_order(p_order);
end;
$$;

------------------------------------------------------------------------------------------------
-- Security
------------------------------------------------------------------------------------------------
alter table public.medicines enable row level security;
alter table public.stock_batches enable row level security;
alter table public.stock_movements enable row level security;
alter table public.dispenses enable row level security;
alter table public.lab_tests enable row level security;
alter table public.lab_orders enable row level security;
alter table public.lab_order_items enable row level security;

create policy medicines_select on public.medicines for select to authenticated
  using (private.can(organization_id, 'pharmacy') or private.can(organization_id, 'clinical.write'));
grant select on public.medicines to authenticated;
create policy stock_batches_select on public.stock_batches for select to authenticated
  using (private.can(organization_id, 'pharmacy'));
grant select on public.stock_batches to authenticated;
create policy stock_movements_select on public.stock_movements for select to authenticated
  using (private.can(organization_id, 'pharmacy'));
grant select on public.stock_movements to authenticated;
create policy dispenses_select on public.dispenses for select to authenticated
  using (private.can(organization_id, 'pharmacy') or private.can(organization_id, 'clinical.read'));
grant select on public.dispenses to authenticated;
create policy lab_tests_select on public.lab_tests for select to authenticated
  using (private.is_org_member(organization_id));
grant select on public.lab_tests to authenticated;
create policy lab_orders_select on public.lab_orders for select to authenticated
  using (private.can(organization_id, 'lab') or private.can(organization_id, 'clinical.read'));
grant select on public.lab_orders to authenticated;
create policy lab_order_items_select on public.lab_order_items for select to authenticated
  using (private.can(organization_id, 'lab') or private.can(organization_id, 'clinical.read'));
grant select on public.lab_order_items to authenticated;

revoke execute on function
  public.save_medicine(uuid, jsonb), public.search_medicines(uuid, text, int),
  public.receive_stock(uuid, jsonb), public.adjust_stock(uuid, int, text, public.stock_movement_type),
  public.dispense_medicines(uuid, jsonb), public.get_pharmacy_overview(uuid), public.get_medicine_detail(uuid),
  public.save_lab_test(uuid, jsonb),
  public.create_lab_order(uuid, uuid, uuid[], uuid, boolean, text, boolean),
  public.get_lab_order(uuid), public.list_lab_orders(uuid, public.lab_order_status, date, uuid),
  public.collect_lab_sample(uuid), public.save_lab_results(uuid, jsonb, text, boolean),
  public.cancel_lab_order(uuid)
  from public, anon;
grant execute on function
  public.save_medicine(uuid, jsonb), public.search_medicines(uuid, text, int),
  public.receive_stock(uuid, jsonb), public.adjust_stock(uuid, int, text, public.stock_movement_type),
  public.dispense_medicines(uuid, jsonb), public.get_pharmacy_overview(uuid), public.get_medicine_detail(uuid),
  public.save_lab_test(uuid, jsonb),
  public.create_lab_order(uuid, uuid, uuid[], uuid, boolean, text, boolean),
  public.get_lab_order(uuid), public.list_lab_orders(uuid, public.lab_order_status, date, uuid),
  public.collect_lab_sample(uuid), public.save_lab_results(uuid, jsonb, text, boolean),
  public.cancel_lab_order(uuid)
  to authenticated;
