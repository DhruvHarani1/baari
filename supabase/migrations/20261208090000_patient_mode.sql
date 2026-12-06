-- Phase 3: patient mode (docs/PLAN.md §5.2, §6.3) and the notification worker's queue (§8.5).

------------------------------------------------------------------------------------------------
-- Public clinic page (opened from the clinic QR or a shared link, also before login)
------------------------------------------------------------------------------------------------

-- Today's state of one session, as patients see it.
create function private.session_today(p_session public.doctor_sessions, p_clinic uuid)
returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_local timestamp := private.clinic_local_now(p_clinic);
  v_date date := v_local::date;
  v_ex schedule_exceptions;
  v_start time;
  v_end time;
  q queues;
  v_taken int := 0;
  v_status text;
begin
  select e.* into v_ex from schedule_exceptions e
  where e.doctor_id = p_session.doctor_id and e.date = v_date
    and (e.session_id is null or e.session_id = p_session.id)
  order by e.type = 'closed' desc
  limit 1;
  v_start := coalesce(v_ex.start_time, p_session.start_time);
  v_end := coalesce(v_ex.end_time, p_session.end_time);

  select * into q from queues where doctor_session_id = p_session.id and date = v_date;
  if q.id is not null then
    select count(*) into v_taken from tokens t where t.queue_id = q.id and t.status <> 'cancelled';
  end if;

  v_status := case
    when v_ex.type = 'closed' then 'doctor_away'
    when q.status = 'closed' then 'closed'
    when v_local >= v_date + v_end then 'ended'
    when v_local < v_date + v_start - make_interval(mins => p_session.booking_opens_minutes_before)
      then 'not_open_yet'
    when not p_session.allow_remote_booking then 'walkin_only'
    when q.bookings_closed then 'bookings_closed'
    when v_taken >= p_session.max_tokens then 'full'
    else 'open'
  end;

  return jsonb_build_object(
    'session_id', p_session.id,
    'name', p_session.name,
    'start_time', v_start,
    'end_time', v_end,
    'opens_at', (v_start - make_interval(mins => p_session.booking_opens_minutes_before))::time,
    'status', v_status,
    'paused', coalesce(q.status = 'paused', false),
    'queue_id', q.id,
    'current_token_no', q.current_token_no,
    'waiting_count', case when q.id is null then 0 else (
      select count(*) from tokens t where t.queue_id = q.id and t.status in ('booked', 'arrived')
    ) end
  );
end;
$$;

create function public.get_clinic_page(p_slug text) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  c clinics;
  v_dow int;
begin
  select * into c from clinics where slug = lower(btrim(p_slug));
  if not found or not private.clinic_is_public(c.id) then
    return null;
  end if;
  v_dow := extract(dow from private.clinic_local_now(c.id))::int;

  return jsonb_build_object(
    'clinic_id', c.id,
    'slug', c.slug,
    'name', c.name,
    'address_line', c.address_line,
    'city', c.city,
    'pincode', c.pincode,
    'phone', c.phone,
    'lat', c.lat,
    'lng', c.lng,
    'accepting', private.subscription_ok(c.organization_id),
    'doctors', coalesce((
      select jsonb_agg(jsonb_build_object(
        'doctor_id', d.id,
        'name', d.display_name,
        'speciality', d.speciality,
        'qualification', d.qualification,
        'sessions', coalesce((
          select jsonb_agg(private.session_today(s, c.id) order by s.start_time)
          from doctor_sessions s
          where s.doctor_id = d.id and s.is_active and s.weekday = v_dow
        ), '[]'::jsonb)
      ) order by d.display_name)
      from doctors d where d.clinic_id = c.id and d.is_active
    ), '[]'::jsonb)
  );
end;
$$;

------------------------------------------------------------------------------------------------
-- Patient tokens
------------------------------------------------------------------------------------------------

-- Token details for its owner: adds who it is for and the clinic link (never on the public link).
create function private.my_token_json(p_token uuid) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select private.token_status_json(t.id) || jsonb_build_object(
    'person_name', pp.full_name,
    'clinic_slug', c.slug,
    'notify_thresholds', to_jsonb(t.notify_thresholds),
    'date', q.date
  )
  from tokens t
  join queues q on q.id = t.queue_id
  join clinics c on c.id = q.clinic_id
  left join patient_people pp on pp.id = t.patient_person_id
  where t.id = p_token;
$$;

-- Replaces Phase 1's version: same rows, now with person name and clinic slug.
create or replace function public.get_my_tokens() returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(private.my_token_json(t.id) order by q.date desc, t.created_at desc), '[]')
  from tokens t join queues q on q.id = t.queue_id
  where t.booked_by_profile_id = auth.uid() and q.date >= current_date - 1;
$$;

create function public.get_my_token(p_token_id uuid) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select private.my_token_json(t.id) from tokens t
  where t.id = p_token_id and t.booked_by_profile_id = auth.uid();
$$;

-- Past visits (last 90 days, newest first).
create function public.get_my_visits(p_limit int default 30) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(v order by v ->> 'date' desc), '[]')
  from (
    select private.my_token_json(t.id) as v
    from tokens t join queues q on q.id = t.queue_id
    where t.booked_by_profile_id = auth.uid() and q.date >= current_date - 90
    order by q.date desc, t.created_at desc
    limit least(greatest(p_limit, 1), 100)
  ) x;
$$;

-- "Notify me at 5 · 3 · 1 away" for one token.
create function public.set_token_thresholds(p_token_id uuid, p_thresholds int[]) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_thresholds is null or cardinality(p_thresholds) > 5
     or exists (select 1 from unnest(p_thresholds) x where x < 1 or x > 50) then
    perform private.fail('invalid_input');
  end if;
  update tokens set notify_thresholds = (select coalesce(array_agg(distinct x order by x desc), '{}')
                                         from unnest(p_thresholds) x)
  where id = p_token_id and booked_by_profile_id = auth.uid()
    and status in ('booked', 'arrived');
  if not found then
    perform private.fail('token_not_found');
  end if;
  return private.my_token_json(p_token_id);
end;
$$;

------------------------------------------------------------------------------------------------
-- Devices and account
------------------------------------------------------------------------------------------------

-- Register this phone's push token for the caller. A token moves to whoever signed in last.
create function public.register_device(p_platform text, p_push_token text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then
    perform private.fail('not_authenticated');
  end if;
  if p_platform not in ('android', 'ios', 'web') or coalesce(char_length(p_push_token), 0)
     not between 10 and 4096 then
    perform private.fail('invalid_input');
  end if;
  insert into devices (profile_id, platform, push_token)
  values (auth.uid(), p_platform, p_push_token)
  on conflict (push_token) do update
    set profile_id = excluded.profile_id, platform = excluded.platform, last_seen_at = now();
end;
$$;

create function public.unregister_device(p_push_token text) returns void
language sql security definer set search_path = public, pg_temp as $$
  delete from devices where push_token = p_push_token and profile_id = auth.uid();
$$;

-- Delete my account (DPDP right to erasure). Clinic owners must hand over or close the clinic first.
-- Visit rows stay for the clinic's records but no longer point to the person (FKs set null).
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    perform private.fail('not_authenticated');
  end if;
  if exists (select 1 from memberships m where m.profile_id = uid and m.role = 'owner'
             and m.status = 'active') then
    perform private.fail('owner_must_transfer');
  end if;
  update tokens set status = 'cancelled', cancelled_at = now()
  where booked_by_profile_id = uid and status in ('booked', 'arrived');
  delete from auth.users where id = uid; -- cascades to profiles, people, devices, memberships
end;
$$;

------------------------------------------------------------------------------------------------
-- Notification worker (Edge Function "notify", runs with the service-role key)
------------------------------------------------------------------------------------------------

-- Claim due notifications. Each claim pushes next_attempt_at forward, so a crashed worker's rows
-- are retried later; after 5 attempts a row is marked failed.
create function public.claim_notifications(p_limit int default 50) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  result jsonb;
begin
  update notification_outbox set status = 'failed', error = coalesce(error, 'too_many_attempts')
  where status = 'pending' and attempts >= 5;

  with due as (
    select o.id from notification_outbox o
    where o.status = 'pending' and o.next_attempt_at <= now()
    order by o.next_attempt_at
    limit least(greatest(p_limit, 1), 500)
    for update skip locked
  ), claimed as (
    update notification_outbox o
    set attempts = o.attempts + 1,
        next_attempt_at = now() + make_interval(secs => 30 * power(2, o.attempts))
    from due where o.id = due.id
    returning o.*
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id,
    'channel', c.channel,
    'template', c.template,
    'phone', coalesce(c.phone, p.phone),
    'language', coalesce(p.preferred_language, 'hi'),
    'push_tokens', coalesce((select jsonb_agg(d.push_token) from devices d
                             where d.profile_id = c.profile_id), '[]'::jsonb),
    'payload', c.payload || coalesce((
      select jsonb_build_object('clinic_name', cl.name, 'doctor_name', d.display_name,
                                'public_code', t.public_code)
      from tokens t join queues q on q.id = t.queue_id
      join clinics cl on cl.id = q.clinic_id join doctors d on d.id = q.doctor_id
      where t.id = (c.payload ->> 'token_id')::uuid
    ), '{}'::jsonb)
  )), '[]'::jsonb) into result
  from claimed c left join profiles p on p.id = c.profile_id;
  return result;
end;
$$;

create function public.complete_notification(p_id uuid, p_ok boolean, p_error text default null)
returns void
language sql security definer set search_path = public, pg_temp as $$
  update notification_outbox
  set status = case when p_ok then 'sent'::notification_status
                    when p_error like 'permanent:%' then 'failed'::notification_status
                    else status end,
      sent_at = case when p_ok then now() end,
      error = left(p_error, 500)
  where id = p_id;
$$;

-- Push tokens the push service says are dead.
create function public.remove_push_tokens(p_tokens text[]) returns void
language sql security definer set search_path = public, pg_temp as $$
  delete from devices where push_token = any (p_tokens);
$$;

------------------------------------------------------------------------------------------------
-- Grants
------------------------------------------------------------------------------------------------

revoke all on function private.session_today(public.doctor_sessions, uuid), private.my_token_json(uuid)
  from public, anon, authenticated;
revoke all on function
  public.get_clinic_page(text), public.get_my_token(uuid), public.get_my_visits(int),
  public.set_token_thresholds(uuid, int[]), public.register_device(text, text),
  public.unregister_device(text), public.delete_my_account(), public.claim_notifications(int),
  public.complete_notification(uuid, boolean, text), public.remove_push_tokens(text[])
  from public, anon, authenticated;

grant execute on function public.get_clinic_page(text) to anon, authenticated;
grant execute on function
  public.get_my_token(uuid), public.get_my_visits(int), public.set_token_thresholds(uuid, int[]),
  public.register_device(text, text), public.unregister_device(text), public.delete_my_account()
  to authenticated;
grant execute on function
  public.claim_notifications(int), public.complete_notification(uuid, boolean, text),
  public.remove_push_tokens(text[])
  to service_role;
