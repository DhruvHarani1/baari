-- Baari schema, part 1: schemas, enums, shared helpers.
-- Design: docs/PLAN.md §9. Every table gets RLS (see 20261206120500_security.sql).

-- Internal helpers live in `private`, which PostgREST does not expose.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;

create type public.org_type as enum ('clinic', 'hospital', 'lab');
create type public.org_status as enum ('pending_verification', 'active', 'suspended');
create type public.member_role as enum ('owner', 'doctor', 'receptionist');
create type public.membership_status as enum ('invited', 'active', 'removed');
create type public.relation_type as enum ('self', 'parent', 'child', 'spouse', 'sibling', 'other');
create type public.calling_mode as enum ('arrived_only', 'strict');
create type public.exception_type as enum ('closed', 'custom_hours');
create type public.queue_status as enum ('open', 'paused', 'closed');
create type public.token_status as enum (
  'booked', 'arrived', 'called', 'done', 'skipped', 'cancelled', 'no_show'
);
create type public.token_source as enum ('app', 'web', 'walkin');
create type public.token_event_type as enum (
  'booked', 'arrived', 'called', 'done', 'skipped', 'recalled', 'prioritized', 'cancelled',
  'no_show', 'undo'
);
create type public.notification_channel as enum ('push', 'sms', 'whatsapp');
create type public.notification_status as enum ('pending', 'sent', 'failed');
create type public.subscription_status as enum (
  'trialing', 'active', 'past_due', 'halted', 'cancelled'
);
create type public.payment_status as enum ('created', 'captured', 'failed', 'refunded');

-- Raise an error whose message is a stable code the apps translate (e.g. 'queue_full').
create function private.fail(code text) returns void
language plpgsql as $$
begin
  raise exception using message = code, errcode = 'P0001';
end;
$$;

create function private.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Random code from an alphabet without look-alike characters (no 0/O, 1/I/L).
create function private.random_code(len int) returns text
language plpgsql volatile as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  bytes bytea := extensions.gen_random_bytes(len);
  result text := '';
begin
  for i in 0 .. len - 1 loop
    result := result || substr(alphabet, (get_byte(bytes, i) % length(alphabet)) + 1, 1);
  end loop;
  return result;
end;
$$;

-- "+919876543210" → "+91 ••••••3210". Phones are never shown or logged in full (CLAUDE.md).
create function private.mask_phone(phone text) returns text
language sql immutable as $$
  select case when phone is null then null else '+91 ••••••' || right(phone, 4) end;
$$;

-- Same moving average as packages/core/src/wait.ts (updateAverageConsult). Keep them in sync.
create function private.ewma_consult(current_avg numeric, observed numeric) returns numeric
language plpgsql immutable as $$
declare
  capped numeric;
  nxt numeric;
begin
  if observed is null or observed <= 0 then
    return current_avg;
  end if;
  capped := least(greatest(observed, 1), least(60, current_avg * 4));
  nxt := 0.2 * capped + 0.8 * current_avg;
  return round(least(greatest(nxt, 1), 60), 2);
end;
$$;
