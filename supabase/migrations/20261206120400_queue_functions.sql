-- Baari schema, part 5: queue operations (docs/PLAN.md §5, §8.2–8.4).
--
-- Every change to queues/tokens happens here, in one transaction per call:
--   check permission → lock the queue row → change state → log events → enqueue notifications
--   → bump queue.version → broadcast. Errors are raised as stable codes (private.fail).

------------------------------------------------------------------------------------------------
-- Internal helpers
------------------------------------------------------------------------------------------------

-- The clinic's local wall-clock time (sessions are defined in local time).
create function private.clinic_local_now(p_clinic uuid) returns timestamp
language sql stable security definer set search_path = public, pg_temp as $$
  select now() at time zone c.timezone from clinics c where c.id = p_clinic;
$$;

-- Get (or create) the queue for a session on a date. Returns it locked FOR UPDATE.
create function private.ensure_queue(p_session uuid, p_date date) returns public.queues
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  q public.queues;
begin
  insert into queues (doctor_session_id, doctor_id, clinic_id, date)
  select s.id, s.doctor_id, d.clinic_id, p_date
  from doctor_sessions s join doctors d on d.id = s.doctor_id
  where s.id = p_session
  on conflict (doctor_session_id, date) do nothing;

  select * into q from queues where doctor_session_id = p_session and date = p_date for update;
  if not found then
    perform private.fail('session_not_found');
  end if;
  return q;
end;
$$;

-- Lock a queue and check the caller is staff (doctor, receptionist or owner) of its clinic.
create function private.lock_queue_for_staff(p_queue uuid) returns public.queues
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  q public.queues;
begin
  select * into q from queues where id = p_queue for update;
  if not found or not private.is_clinic_staff(q.clinic_id) then
    perform private.fail('not_allowed');
  end if;
  return q;
end;
$$;

-- Lock a token's queue (staff only) and the token itself.
create function private.lock_token_for_staff(p_token uuid, out q public.queues, out t public.tokens)
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_queue uuid;
begin
  select queue_id into v_queue from tokens where id = p_token;
  if v_queue is null then
    perform private.fail('not_allowed');
  end if;
  q := private.lock_queue_for_staff(v_queue);
  select * into t from tokens where id = p_token for update;
end;
$$;

create function private.log_event(
  p_token uuid, p_queue uuid, p_action uuid, p_type public.token_event_type,
  p_from public.token_status, p_to public.token_status, p_undoable boolean,
  p_metadata jsonb default '{}'::jsonb
) returns void
language sql security definer set search_path = public, pg_temp as $$
  insert into token_events
    (token_id, queue_id, action_id, type, from_status, to_status, actor_profile_id, undoable, metadata)
  values (p_token, p_queue, p_action, p_type, p_from, p_to, auth.uid(), p_undoable, p_metadata);
$$;

-- Small, name-free queue state. This is what realtime broadcasts and RPCs return.
create function private.queue_state(p_queue uuid) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'queue_id', q.id,
    'date', q.date,
    'status', q.status,
    'paused_message', q.paused_message,
    'bookings_closed', q.bookings_closed,
    'current_token_no', q.current_token_no,
    'version', q.version,
    'waiting_count', (select count(*) from tokens t
                      where t.queue_id = q.id and t.status in ('booked', 'arrived'))
  )
  from queues q where q.id = p_queue;
$$;

-- Bump the version and tell every open screen watching this queue (channel "queue:<id>").
-- realtime.send exists on Supabase projects; skipped where Realtime is not installed (some tests).
create function private.touch_queue(p_queue uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  state jsonb;
begin
  update queues set version = version + 1 where id = p_queue;
  state := private.queue_state(p_queue);
  if to_regprocedure('realtime.send(jsonb, text, text, boolean)') is not null then
    execute 'select realtime.send($1, $2, $3, $4)'
      using state, 'queue_changed', 'queue:' || p_queue::text, false;
  end if;
  return state;
end;
$$;

-- Queue a notification once (dedupe_key is unique).
create function private.enqueue_notification(
  p_profile uuid, p_phone text, p_channel public.notification_channel, p_template text,
  p_payload jsonb, p_dedupe text
) returns void
language sql security definer set search_path = public, pg_temp as $$
  insert into notification_outbox (profile_id, phone, channel, template, payload, dedupe_key)
  values (p_profile, p_phone, p_channel, p_template, p_payload, p_dedupe)
  on conflict (dedupe_key) do nothing;
$$;

-- After the queue moves: notify app users who have reached one of their thresholds
-- ("5 / 3 / 1 away"). Each threshold fires at most once per token. Others just see their screen update.
create function private.notify_thresholds(p_queue uuid) returns void
language sql security definer set search_path = public, pg_temp as $$
  with waiting as (
    select t.id, t.token_no, t.booked_by_profile_id, t.notify_thresholds,
           (row_number() over (order by t.sort_key) - 1)::int as ahead
    from tokens t
    where t.queue_id = p_queue and t.status in ('booked', 'arrived')
  )
  insert into notification_outbox (profile_id, channel, template, payload, dedupe_key)
  select w.booked_by_profile_id, 'push', 'n_away',
         jsonb_build_object('queue_id', p_queue, 'token_id', w.id, 'token_no', w.token_no,
                            'ahead', w.ahead, 'threshold', th.t),
         'token:' || w.id || ':away:' || th.t
  from waiting w
  cross join lateral (select min(x) as t from unnest(w.notify_thresholds) as x where x >= w.ahead) th
  where w.booked_by_profile_id is not null and th.t is not null
  on conflict (dedupe_key) do nothing;
$$;

create function private.notify_your_turn(p_token public.tokens) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  key text := 'token:' || p_token.id || ':turn:' || extract(epoch from p_token.called_at)::bigint;
  payload jsonb := jsonb_build_object('queue_id', p_token.queue_id, 'token_id', p_token.id,
                                      'token_no', p_token.token_no);
begin
  if p_token.booked_by_profile_id is not null then
    perform private.enqueue_notification(p_token.booked_by_profile_id, null, 'push', 'your_turn',
                                         payload, key);
  elsif p_token.walkin_phone is not null then
    perform private.enqueue_notification(null, p_token.walkin_phone, 'whatsapp', 'your_turn',
                                         payload, key);
  end if;
end;
$$;

-- Sort key that puts a token at the front of the waiting line (priority / recall).
create function private.front_sort_key(p_queue uuid) returns numeric
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(min(t.sort_key), 1) - 1
  from tokens t where t.queue_id = p_queue and t.status in ('booked', 'arrived');
$$;

-- Status of one token for the patient's live screen / public tracking page. No patient names.
create function private.token_status_json(p_token uuid) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'token_id', t.id,
    'token_no', t.token_no,
    'status', t.status,
    'public_code', t.public_code,
    'arrived', t.arrived_at is not null,
    'ahead', case when t.status in ('booked', 'arrived') then (
      select count(*) from tokens o
      where o.queue_id = t.queue_id and o.status in ('booked', 'arrived') and o.sort_key < t.sort_key
    ) end,
    'avg_consult_minutes', d.avg_consult_minutes,
    'clinic_name', c.name,
    'doctor_name', d.display_name,
    'session_name', s.name,
    'session_start', s.start_time,
    'session_end', s.end_time
  ) || jsonb_build_object('queue', private.queue_state(t.queue_id))
  from tokens t
  join queues q on q.id = t.queue_id
  join doctor_sessions s on s.id = q.doctor_session_id
  join doctors d on d.id = q.doctor_id
  join clinics c on c.id = q.clinic_id
  where t.id = p_token;
$$;

create function private.saved_result(p_request uuid) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select r.result from queue_action_requests r where r.request_id = p_request;
$$;

create function private.save_result(p_request uuid, p_queue uuid, p_result jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_request is not null then
    insert into queue_action_requests (request_id, queue_id, actor_profile_id, result)
    values (p_request, p_queue, auth.uid(), p_result)
    on conflict (request_id) do nothing;
  end if;
  return p_result;
end;
$$;

------------------------------------------------------------------------------------------------
-- Patient functions
------------------------------------------------------------------------------------------------

-- Book a token for today's session for the caller or a family member.
create function public.book_token(p_session_id uuid, p_person_id uuid, p_request_id uuid default null)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  v_existing uuid;
  v_session doctor_sessions;
  v_clinic clinics;
  v_org uuid;
  v_local timestamp;
  v_date date;
  v_start time;
  v_end time;
  v_exception schedule_exceptions;
  q queues;
  v_no int;
  v_token uuid;
begin
  if uid is null then
    perform private.fail('not_authenticated');
  end if;

  if p_request_id is not null then
    select t.id into v_existing from tokens t
    where t.request_id = p_request_id and t.booked_by_profile_id = uid;
    if found then
      return private.token_status_json(v_existing);
    end if;
  end if;

  if not exists (select 1 from patient_people pp
                 where pp.id = p_person_id and pp.owner_profile_id = uid and pp.deleted_at is null) then
    perform private.fail('person_not_found');
  end if;

  select s.* into v_session from doctor_sessions s
  join doctors d on d.id = s.doctor_id
  where s.id = p_session_id and s.is_active and d.is_active;
  if not found then
    perform private.fail('session_not_found');
  end if;

  select c.* into v_clinic from clinics c
  join doctors d on d.clinic_id = c.id where d.id = v_session.doctor_id;
  v_org := v_clinic.organization_id;
  if not private.clinic_is_public(v_clinic.id) or not private.subscription_ok(v_org) then
    perform private.fail('clinic_not_accepting_bookings');
  end if;
  if not v_session.allow_remote_booking then
    perform private.fail('remote_booking_disabled');
  end if;

  -- Same-day booking only (docs/PLAN.md §15).
  v_local := private.clinic_local_now(v_clinic.id);
  v_date := v_local::date;
  if extract(dow from v_date) <> v_session.weekday then
    perform private.fail('session_not_today');
  end if;

  select e.* into v_exception from schedule_exceptions e
  where e.doctor_id = v_session.doctor_id and e.date = v_date
    and (e.session_id is null or e.session_id = v_session.id)
  order by e.type = 'closed' desc
  limit 1;
  if found and v_exception.type = 'closed' then
    perform private.fail('doctor_unavailable');
  end if;
  v_start := coalesce(v_exception.start_time, v_session.start_time);
  v_end := coalesce(v_exception.end_time, v_session.end_time);

  if v_local < v_date + v_start - make_interval(mins => v_session.booking_opens_minutes_before) then
    perform private.fail('booking_not_open_yet');
  end if;
  if v_local >= v_date + v_end then
    perform private.fail('session_ended');
  end if;

  q := private.ensure_queue(v_session.id, v_date);
  if q.status = 'closed' or q.bookings_closed then
    perform private.fail('bookings_closed');
  end if;
  if (select count(*) from tokens t where t.queue_id = q.id and t.status <> 'cancelled')
     >= v_session.max_tokens then
    perform private.fail('queue_full');
  end if;
  if exists (select 1 from tokens t where t.queue_id = q.id and t.patient_person_id = p_person_id
             and t.status in ('booked', 'arrived', 'called')) then
    perform private.fail('already_booked');
  end if;
  -- Abuse limit: at most 5 active tokens per account per day (covers family bookings).
  if (select count(*) from tokens t join queues tq on tq.id = t.queue_id
      where t.booked_by_profile_id = uid and tq.date = v_date
        and t.status in ('booked', 'arrived', 'called')) >= 5 then
    perform private.fail('daily_booking_limit');
  end if;

  v_no := q.last_token_no + 1;
  update queues set last_token_no = v_no where id = q.id;

  insert into tokens (queue_id, token_no, patient_person_id, booked_by_profile_id, source, status,
                      sort_key, request_id, notify_thresholds)
  values (q.id, v_no, p_person_id, uid, 'app', 'booked', v_no, p_request_id,
          coalesce((select np.default_thresholds from notification_preferences np
                    where np.profile_id = uid), '{5,3,1}'))
  returning id into v_token;

  perform private.log_event(v_token, q.id, gen_random_uuid(), 'booked', null, 'booked', false);
  perform private.touch_queue(q.id);
  return private.token_status_json(v_token);
end;
$$;

-- Patient marks "I've arrived" (or staff, via mark_arrived).
create function public.check_in(p_token_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  t tokens;
  q queues;
begin
  select * into t from tokens where id = p_token_id and booked_by_profile_id = auth.uid();
  if not found then
    perform private.fail('token_not_found');
  end if;
  select * into q from queues where id = t.queue_id for update;
  select * into t from tokens where id = p_token_id for update;
  if q.date <> private.clinic_local_now(q.clinic_id)::date then
    perform private.fail('token_not_today');
  end if;
  if t.status = 'booked' then
    update tokens set status = 'arrived', arrived_at = now() where id = t.id;
    perform private.log_event(t.id, q.id, gen_random_uuid(), 'arrived', 'booked', 'arrived', false);
    perform private.touch_queue(q.id);
  end if;
  return private.token_status_json(t.id);
end;
$$;

-- Patient scans the desk QR code: checks in all of their booked tokens at that clinic today.
create function public.check_in_at_clinic(p_desk_code text) returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_clinic uuid;
  t record;
  n int := 0;
begin
  select cs.clinic_id into v_clinic from clinic_secrets cs where cs.desk_qr_code = upper(p_desk_code);
  if v_clinic is null then
    perform private.fail('invalid_code');
  end if;
  for t in
    select tk.id from tokens tk join queues q on q.id = tk.queue_id
    where q.clinic_id = v_clinic and q.date = private.clinic_local_now(v_clinic)::date
      and tk.booked_by_profile_id = auth.uid() and tk.status = 'booked'
  loop
    perform public.check_in(t.id);
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- Patient cancels their own token, or staff cancels any token of their clinic.
create function public.cancel_token(p_token_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  t tokens;
  q queues;
begin
  select * into t from tokens where id = p_token_id;
  if not found then
    perform private.fail('token_not_found');
  end if;
  select * into q from queues where id = t.queue_id for update;
  if t.booked_by_profile_id is distinct from auth.uid() and not private.is_clinic_staff(q.clinic_id) then
    perform private.fail('token_not_found');
  end if;
  select * into t from tokens where id = p_token_id for update;
  if t.status not in ('booked', 'arrived') then
    perform private.fail('token_not_cancellable');
  end if;
  update tokens set status = 'cancelled', cancelled_at = now() where id = t.id;
  perform private.log_event(t.id, q.id, gen_random_uuid(), 'cancelled', t.status, 'cancelled', false);
  perform private.touch_queue(q.id);
  return private.token_status_json(t.id);
end;
$$;

-- The caller's tokens for today and yesterday (for the patient home screen).
create function public.get_my_tokens() returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(private.token_status_json(t.id) order by q.date desc, t.created_at desc), '[]')
  from tokens t join queues q on q.id = t.queue_id
  where t.booked_by_profile_id = auth.uid() and q.date >= current_date - 1;
$$;

-- Public tracking link /t/{code}: anyone with the code; no login, no patient names.
-- Works until the queue closes.
create function public.get_public_token_status(p_code text) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select private.token_status_json(t.id) - 'public_code'
  from tokens t join queues q on q.id = t.queue_id
  where t.public_code = upper(p_code) and q.status <> 'closed' and q.date >= current_date - 1;
$$;

------------------------------------------------------------------------------------------------
-- Staff functions
------------------------------------------------------------------------------------------------

-- Open (or fetch) today's queue for a session; used by the receptionist screen.
create function public.open_today_queue(p_session_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_clinic uuid;
  q queues;
begin
  select d.clinic_id into v_clinic from doctor_sessions s join doctors d on d.id = s.doctor_id
  where s.id = p_session_id;
  if v_clinic is null or not private.is_clinic_staff(v_clinic) then
    perform private.fail('not_allowed');
  end if;
  q := private.ensure_queue(p_session_id, private.clinic_local_now(v_clinic)::date);
  return private.queue_state(q.id);
end;
$$;

-- Full list for the receptionist screen. Names visible to staff; phones masked.
create function public.get_queue_snapshot(p_queue_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_clinic uuid;
begin
  select clinic_id into v_clinic from queues where id = p_queue_id;
  if v_clinic is null or not private.is_clinic_staff(v_clinic) then
    perform private.fail('not_allowed');
  end if;
  return private.queue_state(p_queue_id) || jsonb_build_object(
    'tokens', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', t.id,
        'token_no', t.token_no,
        'status', t.status,
        'source', t.source,
        'is_priority', t.is_priority,
        'name', coalesce(pp.full_name, t.walkin_name),
        'phone', private.mask_phone(coalesce(t.walkin_phone, pr.phone)),
        'arrived_at', t.arrived_at,
        'called_at', t.called_at
      ) order by t.sort_key)
      from tokens t
      left join patient_people pp on pp.id = t.patient_person_id
      left join profiles pr on pr.id = t.booked_by_profile_id
      where t.queue_id = p_queue_id
    ), '[]'::jsonb)
  );
end;
$$;

-- Walk-in at the desk: token is created already "arrived". Phone optional (gets the tracking link).
create function public.add_walkin(
  p_session_id uuid, p_name text, p_phone text default null, p_priority boolean default false,
  p_request_id uuid default null
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_clinic uuid;
  v_org uuid;
  q queues;
  v_no int;
  t tokens;
  saved jsonb;
begin
  saved := private.saved_result(p_request_id);
  if saved is not null then
    return saved;
  end if;

  select d.clinic_id, c.organization_id into v_clinic, v_org
  from doctor_sessions s join doctors d on d.id = s.doctor_id join clinics c on c.id = d.clinic_id
  where s.id = p_session_id;
  if v_clinic is null or not private.is_clinic_staff(v_clinic) then
    perform private.fail('not_allowed');
  end if;
  if not private.subscription_ok(v_org) then
    perform private.fail('subscription_inactive');
  end if;
  if exists (select 1 from organizations o where o.id = v_org and o.status = 'suspended') then
    perform private.fail('organization_suspended');
  end if;

  q := private.ensure_queue(p_session_id, private.clinic_local_now(v_clinic)::date);
  if q.status = 'closed' then
    perform private.fail('queue_closed');
  end if;

  v_no := q.last_token_no + 1;
  update queues set last_token_no = v_no where id = q.id;
  insert into tokens (queue_id, token_no, walkin_name, walkin_phone, source, status, arrived_at,
                      is_priority, sort_key)
  values (q.id, v_no, btrim(p_name), nullif(p_phone, ''), 'walkin', 'arrived', now(), p_priority,
          case when p_priority then private.front_sort_key(q.id) else v_no end)
  returning * into t;

  perform private.log_event(t.id, q.id, gen_random_uuid(), 'booked', null, 'arrived', false,
                            jsonb_build_object('walkin', true, 'priority', p_priority));
  if t.walkin_phone is not null then
    perform private.enqueue_notification(null, t.walkin_phone, 'whatsapp', 'walkin_link',
      jsonb_build_object('token_id', t.id, 'token_no', t.token_no, 'public_code', t.public_code),
      'token:' || t.id || ':walkin_link');
  end if;
  perform private.touch_queue(q.id);
  return private.save_result(p_request_id, q.id,
    jsonb_build_object('token_id', t.id, 'token_no', t.token_no, 'public_code', t.public_code)
    || jsonb_build_object('queue', private.queue_state(q.id)));
end;
$$;

-- The NEXT button. Finishes the current patient and calls the next eligible one.
-- p_expected_version: the version the receptionist's screen showed; a mismatch means someone else
-- already moved the queue, and the call fails with 'version_conflict' instead of skipping a patient.
create function public.call_next(
  p_queue_id uuid, p_expected_version bigint default null, p_request_id uuid default null
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  q queues;
  v_mode calling_mode;
  v_action uuid := gen_random_uuid();
  prev tokens;
  nxt tokens;
  v_old_status token_status;
  v_prev_avg numeric;
  saved jsonb;
begin
  saved := private.saved_result(p_request_id);
  if saved is not null then
    return saved;
  end if;

  q := private.lock_queue_for_staff(p_queue_id);
  if q.status = 'closed' then
    perform private.fail('queue_closed');
  end if;
  if p_expected_version is not null and p_expected_version <> q.version then
    perform private.fail('version_conflict');
  end if;
  select s.calling_mode into v_mode from doctor_sessions s where s.id = q.doctor_session_id;

  -- 1. Finish whoever is with the doctor now; learn the consult duration.
  for prev in
    select * from tokens where queue_id = q.id and status = 'called' for update
  loop
    update tokens set status = 'done', done_at = now() where id = prev.id;
    select avg_consult_minutes into v_prev_avg from doctors where id = q.doctor_id for update;
    update doctors
    set avg_consult_minutes = private.ewma_consult(v_prev_avg, extract(epoch from now() - prev.called_at) / 60.0)
    where id = q.doctor_id;
    perform private.log_event(prev.id, q.id, v_action, 'done', 'called', 'done', true,
                              jsonb_build_object('prev_avg', v_prev_avg));
  end loop;

  -- 2. Call the next eligible patient.
  select * into nxt from tokens
  where queue_id = q.id
    and (status = 'arrived' or (v_mode = 'strict' and status = 'booked'))
  order by sort_key
  limit 1
  for update;

  if found then
    v_old_status := nxt.status;
    update tokens set status = 'called', called_at = now(),
                      arrived_at = coalesce(arrived_at, now())
    where id = nxt.id returning * into nxt;
    perform private.log_event(nxt.id, q.id, v_action, 'called', v_old_status, 'called', true);
    update queues
    set current_token_id = nxt.id, current_token_no = nxt.token_no,
        status = case when status = 'paused' then 'open'::queue_status else status end,
        paused_message = case when status = 'paused' then null else paused_message end
    where id = q.id;
    perform private.notify_your_turn(nxt);
  else
    update queues set current_token_id = null, current_token_no = null where id = q.id;
  end if;

  perform private.notify_thresholds(q.id);
  perform private.touch_queue(q.id);
  return private.save_result(p_request_id, q.id,
    private.queue_state(q.id) || jsonb_build_object('action_id', v_action,
                                                    'called_token_id', nxt.id,
                                                    'called_token_no', nxt.token_no));
end;
$$;

-- Undo the most recent staff action on this queue (NEXT, skip, recall, priority, arrived),
-- within 60 seconds. Restores token statuses, order, and the doctor's average.
create function public.undo_last(p_queue_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  q queues;
  v_action uuid;
  v_at timestamptz;
  e record;
  cur tokens;
begin
  q := private.lock_queue_for_staff(p_queue_id);
  select te.action_id, te.created_at into v_action, v_at from token_events te
  where te.queue_id = q.id and te.undoable and te.undone_at is null
  order by te.id desc limit 1;
  if v_action is null then
    perform private.fail('nothing_to_undo');
  end if;
  if v_at < now() - interval '60 seconds' then
    perform private.fail('undo_expired');
  end if;

  for e in
    select * from token_events where action_id = v_action order by id desc
  loop
    update tokens t set
      status = e.from_status,
      called_at = case when e.type = 'called' then null else t.called_at end,
      done_at = case when e.type = 'done' then null else t.done_at end,
      arrived_at = case when e.type = 'arrived' then null else t.arrived_at end,
      sort_key = coalesce((e.metadata ->> 'prev_sort_key')::numeric, t.sort_key),
      is_priority = coalesce((e.metadata ->> 'prev_priority')::boolean, t.is_priority)
    where t.id = e.token_id;
    if e.metadata ? 'prev_avg' then
      update doctors set avg_consult_minutes = (e.metadata ->> 'prev_avg')::numeric
      where id = q.doctor_id;
    end if;
    perform private.log_event(e.token_id, q.id, gen_random_uuid(), 'undo', e.to_status, e.from_status,
                              false, jsonb_build_object('undone_action_id', v_action));
  end loop;
  update token_events set undone_at = now() where action_id = v_action;

  select * into cur from tokens where queue_id = q.id and status = 'called'
  order by called_at desc limit 1;
  update queues set current_token_id = cur.id, current_token_no = cur.token_no where id = q.id;
  return private.touch_queue(q.id);
end;
$$;

create function public.skip_token(p_token_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  r record;
begin
  r := private.lock_token_for_staff(p_token_id);
  if (r.t).status not in ('booked', 'arrived', 'called') then
    perform private.fail('invalid_token_state');
  end if;
  update tokens set status = 'skipped' where id = (r.t).id;
  perform private.log_event((r.t).id, (r.q).id, gen_random_uuid(), 'skipped', (r.t).status, 'skipped', true);
  if (r.t).status = 'called' then
    update queues set current_token_id = null, current_token_no = null where id = (r.q).id;
  end if;
  if (r.t).booked_by_profile_id is not null then
    perform private.enqueue_notification((r.t).booked_by_profile_id, null, 'push', 'skipped',
      jsonb_build_object('queue_id', (r.q).id, 'token_id', (r.t).id, 'token_no', (r.t).token_no),
      'token:' || (r.t).id || ':skipped:' || extract(epoch from now())::bigint);
  end if;
  return private.touch_queue((r.q).id);
end;
$$;

-- Bring a skipped patient back; they go to the front of the waiting line.
create function public.recall_token(p_token_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  r record;
begin
  r := private.lock_token_for_staff(p_token_id);
  if (r.t).status not in ('skipped', 'no_show') then
    perform private.fail('invalid_token_state');
  end if;
  update tokens
  set status = 'arrived', arrived_at = coalesce(arrived_at, now()),
      sort_key = private.front_sort_key((r.q).id)
  where id = (r.t).id;
  perform private.log_event((r.t).id, (r.q).id, gen_random_uuid(), 'recalled', (r.t).status, 'arrived',
                            true, jsonb_build_object('prev_sort_key', (r.t).sort_key));
  return private.touch_queue((r.q).id);
end;
$$;

-- Emergency / priority: move a waiting token to the front.
create function public.prioritize_token(p_token_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  r record;
begin
  r := private.lock_token_for_staff(p_token_id);
  if (r.t).status not in ('booked', 'arrived') then
    perform private.fail('invalid_token_state');
  end if;
  update tokens set is_priority = true, sort_key = private.front_sort_key((r.q).id)
  where id = (r.t).id;
  perform private.log_event((r.t).id, (r.q).id, gen_random_uuid(), 'prioritized', (r.t).status,
                            (r.t).status, true,
                            jsonb_build_object('prev_sort_key', (r.t).sort_key,
                                               'prev_priority', (r.t).is_priority));
  return private.touch_queue((r.q).id);
end;
$$;

create function public.mark_arrived(p_token_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  r record;
begin
  r := private.lock_token_for_staff(p_token_id);
  if (r.t).status <> 'booked' then
    perform private.fail('invalid_token_state');
  end if;
  update tokens set status = 'arrived', arrived_at = now() where id = (r.t).id;
  perform private.log_event((r.t).id, (r.q).id, gen_random_uuid(), 'arrived', 'booked', 'arrived', true);
  return private.touch_queue((r.q).id);
end;
$$;

create function public.pause_queue(p_queue_id uuid, p_message text default null) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  q queues;
begin
  q := private.lock_queue_for_staff(p_queue_id);
  if q.status = 'closed' then
    perform private.fail('queue_closed');
  end if;
  update queues set status = 'paused', paused_message = nullif(btrim(p_message), '') where id = q.id;
  return private.touch_queue(q.id);
end;
$$;

create function public.resume_queue(p_queue_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  q queues;
begin
  q := private.lock_queue_for_staff(p_queue_id);
  if q.status = 'closed' then
    perform private.fail('queue_closed');
  end if;
  update queues set status = 'open', paused_message = null where id = q.id;
  return private.touch_queue(q.id);
end;
$$;

create function public.set_bookings_closed(p_queue_id uuid, p_closed boolean) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  q queues;
begin
  q := private.lock_queue_for_staff(p_queue_id);
  update queues set bookings_closed = p_closed where id = q.id;
  return private.touch_queue(q.id);
end;
$$;

-- End of session: current patient done, everyone still waiting becomes no-show.
create function public.close_queue(p_queue_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  q queues;
  v_action uuid := gen_random_uuid();
  t record;
begin
  q := private.lock_queue_for_staff(p_queue_id);
  if q.status = 'closed' then
    return private.queue_state(q.id);
  end if;
  for t in
    update tokens set status = case when status = 'called' then 'done'::token_status else 'no_show'::token_status end,
                      done_at = case when status = 'called' then now() else done_at end
    where queue_id = q.id and status in ('booked', 'arrived', 'called')
    returning id, status
  loop
    perform private.log_event(t.id, q.id, v_action, case when t.status = 'done' then 'done'::token_event_type
                              else 'no_show'::token_event_type end, null, t.status, false);
  end loop;
  update queues set status = 'closed', closed_at = now(), current_token_id = null,
                    current_token_no = null
  where id = q.id;
  return private.touch_queue(q.id);
end;
$$;
