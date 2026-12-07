-- Hospital edition, part 3: patient billing. A price list of services, bills with items,
-- payments (cash, UPI, card...), refunds and the daily collection report.
-- Amounts are integer paise. Bills change only through these functions.

create type public.service_category as enum (
  'consultation', 'procedure', 'lab', 'pharmacy', 'room', 'nursing', 'other');
create type public.bill_status as enum ('draft', 'final', 'cancelled');
create type public.payment_method as enum ('cash', 'upi', 'card', 'bank', 'insurance', 'other');

create table public.services (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 120),
  category public.service_category not null default 'other',
  price_paise int not null check (price_paise between 0 and 100000000),
  tax_rate numeric(4, 2) not null default 0 check (tax_rate between 0 and 28),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index services_name_unique on public.services (organization_id, lower(name));

create table public.bills (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  clinic_id uuid not null references public.clinics (id) on delete cascade,
  patient_id uuid references public.patients (id) on delete set null,
  customer_name text check (char_length(customer_name) <= 100),
  encounter_id uuid references public.encounters (id) on delete set null,
  admission_id uuid,
  bill_no text not null,
  status public.bill_status not null default 'draft',
  subtotal_paise bigint not null default 0,
  discount_paise bigint not null default 0 check (discount_paise >= 0),
  tax_paise bigint not null default 0,
  total_paise bigint not null default 0,
  paid_paise bigint not null default 0,
  discount_reason text check (char_length(discount_reason) <= 200),
  notes text check (char_length(notes) <= 500),
  created_by uuid references public.profiles (id) on delete set null,
  finalized_at timestamptz,
  finalized_by uuid references public.profiles (id) on delete set null,
  cancelled_at timestamptz,
  cancel_reason text check (char_length(cancel_reason) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, bill_no),
  check (patient_id is not null or customer_name is not null)
);
create index bills_clinic_created_idx on public.bills (clinic_id, created_at desc);
create index bills_patient_idx on public.bills (patient_id, created_at desc);

create table public.bill_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  bill_id uuid not null references public.bills (id) on delete cascade,
  service_id uuid references public.services (id) on delete set null,
  category public.service_category not null default 'other',
  description text not null check (char_length(btrim(description)) between 1 and 200),
  quantity numeric(10, 2) not null default 1 check (quantity > 0 and quantity <= 10000),
  unit_price_paise bigint not null check (unit_price_paise between 0 and 100000000),
  tax_rate numeric(4, 2) not null default 0 check (tax_rate between 0 and 28),
  amount_paise bigint not null,
  tax_paise bigint not null default 0,
  source_type text check (source_type in ('lab_order', 'dispense', 'room', 'encounter')),
  source_id uuid,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index bill_items_bill_idx on public.bill_items (bill_id, created_at);

create table public.bill_payments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  bill_id uuid not null references public.bills (id) on delete cascade,
  clinic_id uuid not null references public.clinics (id) on delete cascade,
  amount_paise bigint not null check (amount_paise <> 0),
  method public.payment_method not null,
  reference text check (char_length(reference) <= 60),
  note text check (char_length(note) <= 200),
  received_by uuid references public.profiles (id) on delete set null,
  received_at timestamptz not null default now()
);
create index bill_payments_bill_idx on public.bill_payments (bill_id);
create index bill_payments_clinic_day_idx on public.bill_payments (clinic_id, received_at desc);

------------------------------------------------------------------------------------------------
-- Helpers
------------------------------------------------------------------------------------------------
create function private.recalc_bill(p_bill uuid) returns public.bills
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  row public.bills;
begin
  update bills b set
    subtotal_paise = coalesce(s.amount, 0),
    tax_paise = coalesce(s.tax, 0),
    total_paise = greatest(coalesce(s.amount, 0) + coalesce(s.tax, 0) - b.discount_paise, 0),
    paid_paise = coalesce((select sum(p.amount_paise) from bill_payments p where p.bill_id = b.id), 0),
    updated_at = now()
  from (select sum(i.amount_paise) as amount, sum(i.tax_paise) as tax
        from bill_items i where i.bill_id = p_bill) s
  where b.id = p_bill
  returning b.* into row;
  return row;
end;
$$;

-- Lock a bill the caller may work on.
create function private.lock_bill(p_bill uuid) returns public.bills
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  row public.bills;
begin
  select * into row from bills where id = p_bill for update;
  if not found or not private.can(row.organization_id, 'billing') then
    perform private.fail('not_allowed');
  end if;
  return row;
end;
$$;

-- Insert one line; the caller has checked access. Not for cancelled/final bills.
create function private.insert_bill_item(p_bill public.bills, p_item jsonb) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  svc public.services;
  qty numeric := coalesce(nullif(p_item ->> 'quantity', '')::numeric, 1);
  price bigint;
  rate numeric;
  descr text;
  cat public.service_category;
  amount bigint;
begin
  if p_bill.status <> 'draft' then
    perform private.fail('bill_not_editable');
  end if;
  if nullif(p_item ->> 'service_id', '') is not null then
    select * into svc from services
    where id = (p_item ->> 'service_id')::uuid and organization_id = p_bill.organization_id;
    if not found then
      perform private.fail('not_found');
    end if;
  end if;
  price := coalesce(nullif(p_item ->> 'unit_price_paise', '')::bigint, svc.price_paise);
  rate := coalesce(nullif(p_item ->> 'tax_rate', '')::numeric, svc.tax_rate, 0);
  descr := coalesce(private.clean_text(p_item ->> 'description', 200), svc.name);
  cat := coalesce(nullif(p_item ->> 'category', '')::public.service_category, svc.category, 'other');
  if price is null or descr is null then
    perform private.fail('invalid_input');
  end if;
  amount := round(qty * price);
  insert into bill_items (organization_id, bill_id, service_id, category, description, quantity,
                          unit_price_paise, tax_rate, amount_paise, tax_paise, source_type, source_id,
                          created_by)
  values (p_bill.organization_id, p_bill.id, svc.id, cat, descr, qty, price, rate, amount,
          round(amount * rate / 100), nullif(p_item ->> 'source_type', ''),
          nullif(p_item ->> 'source_id', '')::uuid, auth.uid());
end;
$$;

-- Create a draft bill (no access check: callers check).
create function private.new_bill(p_clinic uuid, p_patient uuid, p_customer text, p_encounter uuid,
                                 p_admission uuid) returns public.bills
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := private.clinic_org(p_clinic);
  row public.bills;
begin
  if p_patient is not null and not exists (
    select 1 from patients where id = p_patient and organization_id = v_org) then
    perform private.fail('not_found');
  end if;
  insert into bills (organization_id, clinic_id, patient_id, customer_name, encounter_id, admission_id,
                     bill_no, created_by)
  values (v_org, p_clinic, p_patient, private.clean_text(p_customer, 100), p_encounter, p_admission,
          private.next_number(v_org, 'bill', 'INV'), auth.uid())
  returning * into row;
  return row;
end;
$$;

create function private.bill_json(p_bill uuid) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select to_jsonb(b) || jsonb_build_object(
    'due_paise', case when b.status = 'cancelled' then 0 else b.total_paise - b.paid_paise end,
    'patient', (select jsonb_build_object('id', p.id, 'uhid', p.uhid, 'full_name', p.full_name,
                                          'phone', p.phone, 'sex', p.sex,
                                          'age_years', extract(year from age(current_date, p.date_of_birth))::int)
                from patients p where p.id = b.patient_id),
    'clinic', (select jsonb_build_object('name', c.name, 'address_line', c.address_line, 'city', c.city,
                                         'phone', c.phone, 'gstin', o.gstin)
               from clinics c join organizations o on o.id = c.organization_id where c.id = b.clinic_id),
    'items', coalesce((select jsonb_agg(to_jsonb(i) - 'organization_id' order by i.created_at)
                       from bill_items i where i.bill_id = b.id), '[]'::jsonb),
    'payments', coalesce((select jsonb_agg(to_jsonb(p) - 'organization_id' order by p.received_at)
                          from bill_payments p where p.bill_id = b.id), '[]'::jsonb))
  from bills b where b.id = p_bill;
$$;

------------------------------------------------------------------------------------------------
-- Price list
------------------------------------------------------------------------------------------------
create function public.save_service(p_org uuid, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_id uuid := nullif(p_data ->> 'id', '')::uuid;
  row public.services;
begin
  if not private.can(p_org, 'setup') then
    perform private.fail('not_allowed');
  end if;
  if v_id is null then
    insert into services (organization_id, name, category, price_paise, tax_rate, is_active)
    values (p_org, private.clean_text(p_data ->> 'name', 120),
            coalesce(nullif(p_data ->> 'category', ''), 'other')::public.service_category,
            (p_data ->> 'price_paise')::int, coalesce(nullif(p_data ->> 'tax_rate', '')::numeric, 0),
            coalesce((p_data ->> 'is_active')::boolean, true))
    returning * into row;
  else
    update services set
      name = private.clean_text(p_data ->> 'name', 120),
      category = coalesce(nullif(p_data ->> 'category', ''), 'other')::public.service_category,
      price_paise = (p_data ->> 'price_paise')::int,
      tax_rate = coalesce(nullif(p_data ->> 'tax_rate', '')::numeric, 0),
      is_active = coalesce((p_data ->> 'is_active')::boolean, true),
      updated_at = now()
    where id = v_id and organization_id = p_org
    returning * into row;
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

------------------------------------------------------------------------------------------------
-- Bills
------------------------------------------------------------------------------------------------
-- One call for the reception desk: bill (optionally with items and a payment), final unless
-- p_draft. p_data: {patient_id | customer_name, encounter_id, items: [...], discount_paise,
-- discount_reason, notes, payment: {amount_paise, method, reference}}.
create function public.create_bill(p_clinic uuid, p_data jsonb, p_draft boolean default false)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := private.clinic_org(p_clinic);
  row public.bills;
  item jsonb;
begin
  if v_org is null or not private.can(v_org, 'billing') then
    perform private.fail('not_allowed');
  end if;
  if jsonb_typeof(coalesce(p_data -> 'items', '[]')) <> 'array'
     or jsonb_array_length(coalesce(p_data -> 'items', '[]')) > 100 then
    perform private.fail('invalid_input');
  end if;
  if nullif(p_data ->> 'patient_id', '') is null and private.clean_text(p_data ->> 'customer_name', 100) is null then
    perform private.fail('invalid_input');
  end if;
  row := private.new_bill(p_clinic, nullif(p_data ->> 'patient_id', '')::uuid, p_data ->> 'customer_name',
                          nullif(p_data ->> 'encounter_id', '')::uuid, null);
  for item in select * from jsonb_array_elements(coalesce(p_data -> 'items', '[]')) loop
    perform private.insert_bill_item(row, item);
  end loop;
  update bills set discount_paise = coalesce(nullif(p_data ->> 'discount_paise', '')::bigint, 0),
                   discount_reason = private.clean_text(p_data ->> 'discount_reason', 200),
                   notes = private.clean_text(p_data ->> 'notes', 500)
  where id = row.id;
  row := private.recalc_bill(row.id);
  if row.discount_paise > row.subtotal_paise + row.tax_paise then
    perform private.fail('invalid_input');
  end if;
  if not p_draft then
    if not exists (select 1 from bill_items where bill_id = row.id) then
      perform private.fail('bill_empty');
    end if;
    update bills set status = 'final', finalized_at = now(), finalized_by = auth.uid() where id = row.id;
  end if;
  if p_data -> 'payment' is not null and jsonb_typeof(p_data -> 'payment') = 'object' then
    perform public.add_bill_payment(row.id, (p_data -> 'payment' ->> 'amount_paise')::bigint,
                                    (p_data -> 'payment' ->> 'method')::public.payment_method,
                                    p_data -> 'payment' ->> 'reference');
  end if;
  perform private.audit(v_org, 'bill.create', 'bills', row.id);
  return private.bill_json(row.id);
exception
  when invalid_text_representation or check_violation or not_null_violation
       or numeric_value_out_of_range then
    perform private.fail('invalid_input');
end;
$$;

create function public.add_bill_item(p_bill uuid, p_item jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  row public.bills := private.lock_bill(p_bill);
begin
  perform private.insert_bill_item(row, p_item);
  perform private.recalc_bill(p_bill);
  return private.bill_json(p_bill);
exception
  when invalid_text_representation or check_violation or numeric_value_out_of_range then
    perform private.fail('invalid_input');
end;
$$;

create function public.remove_bill_item(p_item uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_bill uuid := (select bill_id from bill_items where id = p_item);
  row public.bills;
begin
  if v_bill is null then
    perform private.fail('not_found');
  end if;
  row := private.lock_bill(v_bill);
  if row.status <> 'draft' then
    perform private.fail('bill_not_editable');
  end if;
  delete from bill_items where id = p_item;
  perform private.recalc_bill(v_bill);
  return private.bill_json(v_bill);
end;
$$;

create function public.set_bill_discount(p_bill uuid, p_discount_paise bigint, p_reason text default null)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  row public.bills := private.lock_bill(p_bill);
begin
  if row.status <> 'draft' then
    perform private.fail('bill_not_editable');
  end if;
  if p_discount_paise < 0 or p_discount_paise > row.subtotal_paise + row.tax_paise then
    perform private.fail('invalid_input');
  end if;
  update bills set discount_paise = p_discount_paise,
                   discount_reason = private.clean_text(p_reason, 200)
  where id = p_bill;
  perform private.recalc_bill(p_bill);
  return private.bill_json(p_bill);
end;
$$;

create function public.finalize_bill(p_bill uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  row public.bills := private.lock_bill(p_bill);
begin
  if row.status <> 'draft' then
    perform private.fail('bill_not_editable');
  end if;
  if not exists (select 1 from bill_items where bill_id = p_bill) then
    perform private.fail('bill_empty');
  end if;
  update bills set status = 'final', finalized_at = now(), finalized_by = auth.uid(), updated_at = now()
  where id = p_bill;
  perform private.audit(row.organization_id, 'bill.finalize', 'bills', p_bill);
  return private.bill_json(p_bill);
end;
$$;

-- Payment (positive) or refund (negative). Advances on draft bills are allowed.
create function public.add_bill_payment(p_bill uuid, p_amount_paise bigint, p_method public.payment_method,
                                        p_reference text default null, p_note text default null)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  row public.bills := private.lock_bill(p_bill);
begin
  if row.status = 'cancelled' or coalesce(p_amount_paise, 0) = 0 then
    perform private.fail('invalid_input');
  end if;
  if p_amount_paise < 0 and (-p_amount_paise > row.paid_paise or not private.can(row.organization_id, 'setup')) then
    perform private.fail('not_allowed');
  end if;
  if p_amount_paise > 0 and row.status = 'final' and p_amount_paise > row.total_paise - row.paid_paise then
    perform private.fail('payment_exceeds_due');
  end if;
  insert into bill_payments (organization_id, bill_id, clinic_id, amount_paise, method, reference, note,
                             received_by)
  values (row.organization_id, p_bill, row.clinic_id, p_amount_paise, p_method,
          private.clean_text(p_reference, 60), private.clean_text(p_note, 200), auth.uid());
  perform private.recalc_bill(p_bill);
  perform private.audit(row.organization_id, case when p_amount_paise > 0 then 'bill.payment' else 'bill.refund' end,
                        'bills', p_bill, jsonb_build_object('amount_paise', p_amount_paise, 'method', p_method));
  return private.bill_json(p_bill);
end;
$$;

-- Only owners and hospital admins cancel bills; payments must be refunded first.
create function public.cancel_bill(p_bill uuid, p_reason text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  row public.bills := private.lock_bill(p_bill);
begin
  if not private.can(row.organization_id, 'setup') then
    perform private.fail('not_allowed');
  end if;
  if row.status = 'cancelled' or private.clean_text(p_reason, 200) is null then
    perform private.fail('invalid_input');
  end if;
  if row.paid_paise <> 0 then
    perform private.fail('refund_first');
  end if;
  update bills set status = 'cancelled', cancelled_at = now(), cancel_reason = private.clean_text(p_reason, 200),
                   updated_at = now()
  where id = p_bill;
  perform private.audit(row.organization_id, 'bill.cancel', 'bills', p_bill);
  return private.bill_json(p_bill);
end;
$$;

create function public.get_bill(p_bill uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := (select organization_id from bills where id = p_bill);
begin
  if v_org is null or not (private.can(v_org, 'billing') or private.can(v_org, 'pharmacy')
                           or private.can(v_org, 'reports')) then
    perform private.fail('not_allowed');
  end if;
  return private.bill_json(p_bill);
end;
$$;

-- Bills of a clinic between two dates (clinic time), optionally of one patient or only unpaid.
create function public.list_bills(p_clinic uuid, p_from date default null, p_to date default null,
                                  p_patient uuid default null, p_unpaid_only boolean default false)
returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := private.clinic_org(p_clinic);
  tz text := coalesce((select timezone from clinics where id = p_clinic), 'Asia/Kolkata');
  today date := (now() at time zone tz)::date;
begin
  if v_org is null or not (private.can(v_org, 'billing') or private.can(v_org, 'reports')) then
    perform private.fail('not_allowed');
  end if;
  return coalesce((
    select jsonb_agg(x order by x ->> 'created_at' desc) from (
      select jsonb_build_object(
        'id', b.id, 'bill_no', b.bill_no, 'status', b.status, 'created_at', b.created_at,
        'total_paise', b.total_paise, 'paid_paise', b.paid_paise,
        'due_paise', case when b.status = 'cancelled' then 0 else b.total_paise - b.paid_paise end,
        'patient_name', coalesce(p.full_name, b.customer_name), 'uhid', p.uhid,
        'admission_id', b.admission_id) as x
      from bills b left join patients p on p.id = b.patient_id
      where b.clinic_id = p_clinic
        and (p_patient is null or b.patient_id = p_patient)
        and (p_patient is not null or p_unpaid_only
             or (b.created_at at time zone tz)::date between coalesce(p_from, today) and coalesce(p_to, today))
        and (not p_unpaid_only or (b.status <> 'cancelled' and b.total_paise > b.paid_paise))
      order by b.created_at desc
      limit 500) s
  ), '[]'::jsonb);
end;
$$;

-- Money received on one day: by method, by category of what was billed, and by staff member.
create function public.get_collection_report(p_clinic uuid, p_from date default null, p_to date default null)
returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := private.clinic_org(p_clinic);
  tz text := coalesce((select timezone from clinics where id = p_clinic), 'Asia/Kolkata');
  d1 date := coalesce(p_from, (now() at time zone tz)::date);
  d2 date := coalesce(p_to, p_from, (now() at time zone tz)::date);
begin
  if v_org is null or not (private.can(v_org, 'billing') or private.can(v_org, 'reports')) then
    perform private.fail('not_allowed');
  end if;
  return jsonb_build_object(
    'from', d1, 'to', d2,
    'received_paise', coalesce((select sum(amount_paise) filter (where amount_paise > 0) from bill_payments
                                where clinic_id = p_clinic and (received_at at time zone tz)::date between d1 and d2), 0),
    'refunded_paise', coalesce((select -sum(amount_paise) filter (where amount_paise < 0) from bill_payments
                                where clinic_id = p_clinic and (received_at at time zone tz)::date between d1 and d2), 0),
    'by_method', coalesce((
      select jsonb_object_agg(method, total) from (
        select method, sum(amount_paise) as total from bill_payments
        where clinic_id = p_clinic and (received_at at time zone tz)::date between d1 and d2
        group by method) m), '{}'::jsonb),
    'billed_by_category', coalesce((
      select jsonb_object_agg(category, total) from (
        select i.category, sum(i.amount_paise + i.tax_paise) as total
        from bill_items i join bills b on b.id = i.bill_id
        where b.clinic_id = p_clinic and b.status = 'final'
          and (b.finalized_at at time zone tz)::date between d1 and d2
        group by i.category) c), '{}'::jsonb),
    'bills_count', (select count(*) from bills where clinic_id = p_clinic and status = 'final'
                    and (finalized_at at time zone tz)::date between d1 and d2),
    'billed_paise', coalesce((select sum(total_paise) from bills where clinic_id = p_clinic and status = 'final'
                              and (finalized_at at time zone tz)::date between d1 and d2), 0),
    'outstanding_paise', coalesce((select sum(total_paise - paid_paise) from bills
                                   where clinic_id = p_clinic and status = 'final'), 0),
    'by_staff', coalesce((
      select jsonb_agg(jsonb_build_object('name', coalesce(pr.full_name, '—'), 'amount_paise', s.total)
                       order by s.total desc)
      from (select received_by, sum(amount_paise) as total from bill_payments
            where clinic_id = p_clinic and (received_at at time zone tz)::date between d1 and d2
            group by received_by) s
      left join profiles pr on pr.id = s.received_by), '[]'::jsonb));
end;
$$;

------------------------------------------------------------------------------------------------
-- Security
------------------------------------------------------------------------------------------------
alter table public.services enable row level security;
alter table public.bills enable row level security;
alter table public.bill_items enable row level security;
alter table public.bill_payments enable row level security;

create policy services_select on public.services for select to authenticated
  using (private.is_org_member(organization_id));
grant select on public.services to authenticated;

create policy bills_select on public.bills for select to authenticated
  using (private.can(organization_id, 'billing') or private.can(organization_id, 'reports'));
grant select on public.bills to authenticated;
create policy bill_items_select on public.bill_items for select to authenticated
  using (private.can(organization_id, 'billing') or private.can(organization_id, 'reports'));
grant select on public.bill_items to authenticated;
create policy bill_payments_select on public.bill_payments for select to authenticated
  using (private.can(organization_id, 'billing') or private.can(organization_id, 'reports'));
grant select on public.bill_payments to authenticated;

revoke execute on function
  public.save_service(uuid, jsonb), public.create_bill(uuid, jsonb, boolean),
  public.add_bill_item(uuid, jsonb), public.remove_bill_item(uuid),
  public.set_bill_discount(uuid, bigint, text), public.finalize_bill(uuid),
  public.add_bill_payment(uuid, bigint, public.payment_method, text, text),
  public.cancel_bill(uuid, text), public.get_bill(uuid),
  public.list_bills(uuid, date, date, uuid, boolean), public.get_collection_report(uuid, date, date)
  from public, anon;
grant execute on function
  public.save_service(uuid, jsonb), public.create_bill(uuid, jsonb, boolean),
  public.add_bill_item(uuid, jsonb), public.remove_bill_item(uuid),
  public.set_bill_discount(uuid, bigint, text), public.finalize_bill(uuid),
  public.add_bill_payment(uuid, bigint, public.payment_method, text, text),
  public.cancel_bill(uuid, text), public.get_bill(uuid),
  public.list_bills(uuid, date, date, uuid, boolean), public.get_collection_report(uuid, date, date)
  to authenticated;
