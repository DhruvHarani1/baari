-- Pharmacy purchasing: suppliers, and purchase entries (goods received against a supplier invoice)
-- that add stock batches in one go and track what is still owed to the supplier.

create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 100),
  contact_name text check (char_length(contact_name) <= 100),
  phone text check (char_length(phone) <= 16),
  email text check (char_length(email) <= 254),
  gstin text check (gstin ~ '^[0-9A-Z]{15}$'),
  drug_license_no text check (char_length(drug_license_no) <= 60),
  address text check (char_length(address) <= 300),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index suppliers_name_unique on public.suppliers (organization_id, lower(name));

create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  supplier_id uuid not null references public.suppliers (id) on delete restrict,
  purchase_no text not null,
  invoice_no text check (char_length(invoice_no) <= 60),
  invoice_date date,
  total_paise bigint not null default 0 check (total_paise >= 0),
  paid_paise bigint not null default 0 check (paid_paise >= 0),
  notes text check (char_length(notes) <= 500),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (organization_id, purchase_no)
);
create index purchases_org_idx on public.purchases (organization_id, created_at desc);
create index purchases_supplier_idx on public.purchases (supplier_id, created_at desc);

create table public.purchase_items (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references public.purchases (id) on delete cascade,
  medicine_id uuid not null references public.medicines (id) on delete restrict,
  batch_id uuid references public.stock_batches (id) on delete set null,
  name text not null,
  batch_no text not null,
  expiry_date date not null,
  quantity int not null check (quantity > 0),
  cost_paise int not null check (cost_paise between 0 and 10000000),
  mrp_paise int check (mrp_paise between 0 and 10000000),
  amount_paise bigint not null
);
create index purchase_items_purchase_idx on public.purchase_items (purchase_id);

alter table public.suppliers enable row level security;
alter table public.purchases enable row level security;
alter table public.purchase_items enable row level security;
create policy suppliers_select on public.suppliers for select to authenticated
  using (private.can(organization_id, 'pharmacy') or private.can(organization_id, 'reports'));
create policy purchases_select on public.purchases for select to authenticated
  using (private.can(organization_id, 'pharmacy') or private.can(organization_id, 'reports'));
create policy purchase_items_select on public.purchase_items for select to authenticated
  using (exists (select 1 from purchases p where p.id = purchase_id
                 and (private.can(p.organization_id, 'pharmacy')
                      or private.can(p.organization_id, 'reports'))));
revoke all on public.suppliers, public.purchases, public.purchase_items from public, anon;
grant select on public.suppliers, public.purchases, public.purchase_items to authenticated;

create function public.save_supplier(p_org uuid, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_id uuid := nullif(p_data ->> 'id', '')::uuid;
  row public.suppliers;
begin
  if not private.can(p_org, 'pharmacy') then
    perform private.fail('not_allowed');
  end if;
  if v_id is null then
    insert into suppliers (organization_id, name, contact_name, phone, email, gstin, drug_license_no, address)
    values (p_org, private.clean_text(p_data ->> 'name', 100),
            private.clean_text(p_data ->> 'contact_name', 100), private.clean_text(p_data ->> 'phone', 16),
            lower(private.clean_text(p_data ->> 'email', 254)),
            upper(private.clean_text(p_data ->> 'gstin', 15)),
            private.clean_text(p_data ->> 'drug_license_no', 60), private.clean_text(p_data ->> 'address', 300))
    returning * into row;
  else
    update suppliers set
      name = private.clean_text(p_data ->> 'name', 100),
      contact_name = private.clean_text(p_data ->> 'contact_name', 100),
      phone = private.clean_text(p_data ->> 'phone', 16),
      email = lower(private.clean_text(p_data ->> 'email', 254)),
      gstin = upper(private.clean_text(p_data ->> 'gstin', 15)),
      drug_license_no = private.clean_text(p_data ->> 'drug_license_no', 60),
      address = private.clean_text(p_data ->> 'address', 300),
      is_active = coalesce((p_data ->> 'is_active')::boolean, is_active),
      updated_at = now()
    where id = v_id and organization_id = p_org
    returning * into row;
    if not found then
      perform private.fail('not_found');
    end if;
  end if;
  perform private.audit(p_org, 'supplier.save', 'suppliers', row.id);
  return to_jsonb(row);
exception
  when unique_violation then
    perform private.fail('duplicate_name');
  when check_violation or not_null_violation then
    perform private.fail('invalid_input');
end;
$$;

-- Suppliers with what has been bought from them and what is still owed.
create function public.list_suppliers(p_org uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not (private.can(p_org, 'pharmacy') or private.can(p_org, 'reports')) then
    perform private.fail('not_allowed');
  end if;
  return coalesce((
    select jsonb_agg(to_jsonb(s) || jsonb_build_object(
             'purchased_paise', coalesce(x.total, 0), 'due_paise', coalesce(x.due, 0),
             'last_purchase_at', x.last_at)
           order by s.is_active desc, lower(s.name))
    from suppliers s
    left join lateral (
      select sum(p.total_paise) as total, sum(greatest(p.total_paise - p.paid_paise, 0)) as due,
             max(p.created_at) as last_at
      from purchases p where p.supplier_id = s.id) x on true
    where s.organization_id = p_org), '[]'::jsonb);
end;
$$;

create function private.purchase_json(p public.purchases, p_items boolean) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select to_jsonb(p) || jsonb_build_object(
    'supplier_name', (select s.name from suppliers s where s.id = p.supplier_id),
    'created_by_name', (select pr.full_name from profiles pr where pr.id = p.created_by),
    'item_count', (select count(*) from purchase_items i where i.purchase_id = p.id),
    'items', case when p_items then coalesce((
      select jsonb_agg(to_jsonb(i) - 'purchase_id' order by i.name)
      from purchase_items i where i.purchase_id = p.id), '[]'::jsonb) end);
$$;

-- Receive a supplier invoice: every line becomes (or tops up) a stock batch.
create function public.create_purchase(p_org uuid, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_supplier public.suppliers;
  row public.purchases;
  it jsonb;
  med public.medicines;
  batch jsonb;
  qty int;
  cost int;
  total bigint := 0;
begin
  if not private.can(p_org, 'pharmacy') then
    perform private.fail('not_allowed');
  end if;
  select * into v_supplier from suppliers
  where id = nullif(p_data ->> 'supplier_id', '')::uuid and organization_id = p_org;
  if not found then
    perform private.fail('not_found');
  end if;
  if jsonb_typeof(p_data -> 'items') is distinct from 'array'
     or jsonb_array_length(p_data -> 'items') not between 1 and 200 then
    perform private.fail('invalid_input');
  end if;
  insert into purchases (organization_id, supplier_id, purchase_no, invoice_no, invoice_date, notes,
                         created_by)
  values (p_org, v_supplier.id, private.next_number(p_org, 'purchase', 'GRN'),
          private.clean_text(p_data ->> 'invoice_no', 60), nullif(p_data ->> 'invoice_date', '')::date,
          private.clean_text(p_data ->> 'notes', 500), auth.uid())
  returning * into row;
  for it in select * from jsonb_array_elements(p_data -> 'items') loop
    select * into med from medicines
    where id = nullif(it ->> 'medicine_id', '')::uuid and organization_id = p_org;
    if not found then
      perform private.fail('not_found');
    end if;
    qty := (it ->> 'quantity')::int;
    cost := (it ->> 'cost_paise')::int;
    if cost is null or cost < 0 then
      perform private.fail('invalid_input');
    end if;
    batch := public.receive_stock(med.id, it || jsonb_build_object('supplier', v_supplier.name));
    insert into purchase_items (purchase_id, medicine_id, batch_id, name, batch_no, expiry_date, quantity,
                                cost_paise, mrp_paise, amount_paise)
    values (row.id, med.id, (batch ->> 'id')::uuid,
            med.name || coalesce(' ' || med.strength, ''), batch ->> 'batch_no',
            (it ->> 'expiry_date')::date, qty, cost, (batch ->> 'mrp_paise')::int, qty::bigint * cost);
    total := total + qty::bigint * cost;
  end loop;
  update purchases
  set total_paise = total,
      paid_paise = least(total, greatest(coalesce((p_data ->> 'paid_paise')::bigint, 0), 0))
  where id = row.id returning * into row;
  perform private.audit(p_org, 'purchase.create', 'purchases', row.id,
                        jsonb_build_object('total_paise', total));
  return private.purchase_json(row, true);
exception
  when invalid_text_representation or check_violation or not_null_violation
       or numeric_value_out_of_range or invalid_datetime_format or datetime_field_overflow then
    perform private.fail('invalid_input');
end;
$$;

create function public.list_purchases(p_org uuid, p_supplier uuid default null,
                                      p_unpaid_only boolean default false) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not (private.can(p_org, 'pharmacy') or private.can(p_org, 'reports')) then
    perform private.fail('not_allowed');
  end if;
  return coalesce((
    select jsonb_agg(private.purchase_json(p, false) order by p.created_at desc)
    from (select * from purchases p
          where p.organization_id = p_org and (p_supplier is null or p.supplier_id = p_supplier)
            and (not p_unpaid_only or p.paid_paise < p.total_paise)
          order by p.created_at desc limit 200) p), '[]'::jsonb);
end;
$$;

create function public.get_purchase(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  row public.purchases;
begin
  select * into row from purchases where id = p_id;
  if not found or not (private.can(row.organization_id, 'pharmacy')
                       or private.can(row.organization_id, 'reports')) then
    perform private.fail('not_found');
  end if;
  return private.purchase_json(row, true);
end;
$$;

-- Record a payment to the supplier against a purchase (cumulative, capped at the total).
create function public.pay_purchase(p_id uuid, p_amount_paise bigint) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  row public.purchases;
begin
  select * into row from purchases where id = p_id for update;
  if not found or not (private.can(row.organization_id, 'pharmacy')
                       or private.can(row.organization_id, 'billing')) then
    perform private.fail('not_found');
  end if;
  if coalesce(p_amount_paise, 0) <= 0 or row.paid_paise + p_amount_paise > row.total_paise then
    perform private.fail('invalid_input');
  end if;
  update purchases set paid_paise = paid_paise + p_amount_paise where id = p_id returning * into row;
  perform private.audit(row.organization_id, 'purchase.pay', 'purchases', row.id,
                        jsonb_build_object('amount_paise', p_amount_paise));
  return private.purchase_json(row, true);
end;
$$;

revoke execute on function private.purchase_json(public.purchases, boolean) from public, anon;
revoke execute on function public.save_supplier(uuid, jsonb) from public, anon;
revoke execute on function public.list_suppliers(uuid) from public, anon;
revoke execute on function public.create_purchase(uuid, jsonb) from public, anon;
revoke execute on function public.list_purchases(uuid, uuid, boolean) from public, anon;
revoke execute on function public.get_purchase(uuid) from public, anon;
revoke execute on function public.pay_purchase(uuid, bigint) from public, anon;
grant execute on function public.save_supplier(uuid, jsonb) to authenticated;
grant execute on function public.list_suppliers(uuid) to authenticated;
grant execute on function public.create_purchase(uuid, jsonb) to authenticated;
grant execute on function public.list_purchases(uuid, uuid, boolean) to authenticated;
grant execute on function public.get_purchase(uuid) to authenticated;
grant execute on function public.pay_purchase(uuid, bigint) to authenticated;
