-- Phase 5: waiting-room TV display (docs/PLAN.md §6.5) and clinic reports.

------------------------------------------------------------------------------------------------
-- TV display: opened on a TV/PC browser with the screen's secret code, no login.
-- Shows token numbers only, never names.
------------------------------------------------------------------------------------------------

create function public.get_display(p_code text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  d display_screens;
  c clinics;
  v_date date;
begin
  select * into d from display_screens where secret_code = upper(btrim(p_code));
  if not found then
    return null;
  end if;
  select * into c from clinics where id = d.clinic_id;
  if not private.clinic_is_public(c.id) or not private.subscription_ok(c.organization_id)
     or not coalesce((private.org_plan(c.organization_id)).features ->> 'tv_display', 'false')::boolean then
    return jsonb_build_object('clinic_name', c.name, 'locked', true);
  end if;

  -- Heartbeat so the owner can see the screen is on (at most once a minute).
  update display_screens set last_seen_at = now()
  where id = d.id and (last_seen_at is null or last_seen_at < now() - interval '1 minute');

  v_date := private.clinic_local_now(c.id)::date;
  return jsonb_build_object(
    'clinic_name', c.name,
    'screen_name', d.name,
    'language', d.language,
    'voice_enabled', d.voice_enabled,
    'locked', false,
    'panels', coalesce((
      select jsonb_agg(jsonb_build_object(
        'queue_id', q.id,
        'doctor_name', doc.display_name,
        'session_name', s.name,
        'status', q.status,
        'paused_message', q.paused_message,
        'current_token_no', q.current_token_no,
        'version', q.version,
        'next', (select coalesce(jsonb_agg(x.token_no), '[]'::jsonb) from (
                   select t.token_no from tokens t
                   where t.queue_id = q.id and t.status in ('booked', 'arrived')
                   order by (t.status = 'arrived') desc, t.sort_key
                   limit 4) x)
      ) order by doc.display_name, s.start_time)
      from queues q
      join doctors doc on doc.id = q.doctor_id
      join doctor_sessions s on s.id = q.doctor_session_id
      where q.clinic_id = c.id and q.date = v_date and q.status <> 'closed'
        and (cardinality(d.doctor_ids) = 0 or q.doctor_id = any (d.doctor_ids))
    ), '[]'::jsonb)
  );
end;
$$;

------------------------------------------------------------------------------------------------
-- Reports: per doctor per day, for owners and doctors (Clinic plan and up).
------------------------------------------------------------------------------------------------

create function public.get_clinic_report(p_clinic uuid, p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_org uuid;
begin
  if not private.has_clinic_role(p_clinic, '{doctor}') then
    perform private.fail('not_allowed');
  end if;
  select organization_id into v_org from clinics where id = p_clinic;
  if not coalesce((private.org_plan(v_org)).features ->> 'reports', 'false')::boolean then
    perform private.fail('plan_feature_unavailable');
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 92 then
    perform private.fail('invalid_input');
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'date', r.date,
      'doctor_id', r.doctor_id,
      'doctor_name', r.doctor_name,
      'tokens', r.tokens,
      'seen', r.seen,
      'no_shows', r.no_shows,
      'cancelled', r.cancelled,
      'walkins', r.walkins,
      'from_app', r.from_app,
      'avg_wait_minutes', r.avg_wait,
      'avg_consult_minutes', r.avg_consult
    ) order by r.date desc, r.doctor_name)
    from (
      select q.date, d.id as doctor_id, d.display_name as doctor_name,
             count(*) as tokens,
             count(*) filter (where t.status = 'done') as seen,
             count(*) filter (where t.status in ('skipped', 'no_show')) as no_shows,
             count(*) filter (where t.status = 'cancelled') as cancelled,
             count(*) filter (where t.source = 'walkin') as walkins,
             count(*) filter (where t.source = 'app') as from_app,
             round(avg(extract(epoch from t.called_at - coalesce(t.arrived_at, t.created_at)) / 60)
                   filter (where t.called_at is not null), 1) as avg_wait,
             round(avg(extract(epoch from t.done_at - t.called_at) / 60)
                   filter (where t.done_at is not null and t.called_at is not null), 1) as avg_consult
      from tokens t
      join queues q on q.id = t.queue_id
      join doctors d on d.id = q.doctor_id
      where q.clinic_id = p_clinic and q.date between p_from and p_to
      group by q.date, d.id, d.display_name
    ) r
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.get_display(text), public.get_clinic_report(uuid, date, date)
  from public, anon, authenticated;
grant execute on function public.get_display(text) to anon, authenticated;
grant execute on function public.get_clinic_report(uuid, date, date) to authenticated;
