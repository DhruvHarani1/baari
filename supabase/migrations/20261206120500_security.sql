-- Baari schema, part 6: Row-Level Security and privileges (docs/PLAN.md §10.1).
--
-- Model: deny by default. Every public table has RLS enabled. Clients get only the column-level
-- privileges listed here; everything that changes queues, tokens, memberships, billing or
-- organisation status goes through SECURITY DEFINER functions.

create function private.queue_clinic(p_queue uuid) returns uuid
language sql stable security definer set search_path = public, pg_temp as $$
  select q.clinic_id from queues q where q.id = p_queue;
$$;

------------------------------------------------------------------------------------------------
-- Start from zero
------------------------------------------------------------------------------------------------
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;

-- New objects created by later migrations also start with no client access.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges in schema private revoke execute on functions from public, anon, authenticated;

do $$
declare
  t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
  end loop;
end;
$$;

-- Helpers called inside RLS policies run with the caller's privileges.
grant execute on function
  private.is_platform_admin(),
  private.has_org_role(uuid, public.member_role[]),
  private.has_clinic_role(uuid, public.member_role[]),
  private.is_clinic_staff(uuid),
  private.is_clinic_owner(uuid),
  private.doctor_clinic(uuid),
  private.queue_clinic(uuid),
  private.clinic_is_public(uuid),
  private.random_code(int)
to anon, authenticated;

------------------------------------------------------------------------------------------------
-- Personal data: only the owner (and platform admins for support)
------------------------------------------------------------------------------------------------
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or private.is_platform_admin());
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
grant select on public.profiles to authenticated;
grant update (full_name, preferred_language) on public.profiles to authenticated;

create policy patient_people_select on public.patient_people for select to authenticated
  using (owner_profile_id = auth.uid());
create policy patient_people_insert on public.patient_people for insert to authenticated
  with check (owner_profile_id = auth.uid());
create policy patient_people_update on public.patient_people for update to authenticated
  using (owner_profile_id = auth.uid()) with check (owner_profile_id = auth.uid());
grant select on public.patient_people to authenticated;
grant insert (owner_profile_id, full_name, relation, year_of_birth) on public.patient_people to authenticated;
grant update (full_name, relation, year_of_birth, deleted_at) on public.patient_people to authenticated;

create policy devices_all on public.devices for all to authenticated
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());
grant select, delete on public.devices to authenticated;
grant insert (profile_id, platform, push_token) on public.devices to authenticated;
grant update (push_token, last_seen_at) on public.devices to authenticated;

create policy notification_preferences_all on public.notification_preferences for all to authenticated
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());
grant select on public.notification_preferences to authenticated;
grant insert (profile_id, default_thresholds, push_enabled, whatsapp_enabled)
  on public.notification_preferences to authenticated;
grant update (default_thresholds, push_enabled, whatsapp_enabled)
  on public.notification_preferences to authenticated;

------------------------------------------------------------------------------------------------
-- Organisations and clinics
------------------------------------------------------------------------------------------------
create policy organizations_select on public.organizations for select to authenticated
  using (private.has_org_role(id, array['doctor', 'receptionist']::public.member_role[])
         or private.is_platform_admin());
create policy organizations_update on public.organizations for update to authenticated
  using (private.has_org_role(id, array[]::public.member_role[]))
  with check (private.has_org_role(id, array[]::public.member_role[]));
grant select on public.organizations to authenticated;
grant update (name, gstin, billing_email) on public.organizations to authenticated;

-- Public clinic pages: anyone (even before login, via QR) can see verified, active clinics.
create policy clinics_select on public.clinics for select to anon, authenticated
  using (private.clinic_is_public(id)
         or private.has_org_role(organization_id, array['doctor', 'receptionist']::public.member_role[])
         or private.is_platform_admin());
create policy clinics_update on public.clinics for update to authenticated
  using (private.has_org_role(organization_id, array[]::public.member_role[]))
  with check (private.has_org_role(organization_id, array[]::public.member_role[]));
grant select on public.clinics to anon, authenticated;
grant update (name, address_line, city, state, pincode, lat, lng, phone, settings, is_active)
  on public.clinics to authenticated;

create policy clinic_secrets_select on public.clinic_secrets for select to authenticated
  using (private.is_clinic_staff(clinic_id));
grant select on public.clinic_secrets to authenticated;

create policy memberships_select on public.memberships for select to authenticated
  using (profile_id = auth.uid()
         or private.has_org_role(organization_id, array[]::public.member_role[])
         or private.is_platform_admin());
grant select on public.memberships to authenticated;

create policy invites_select on public.invites for select to authenticated
  using (private.has_org_role(organization_id, array[]::public.member_role[])
         or private.is_platform_admin());
grant select on public.invites to authenticated;

create policy doctors_select on public.doctors for select to anon, authenticated
  using ((is_active and private.clinic_is_public(clinic_id))
         or private.is_clinic_staff(clinic_id) or private.is_platform_admin());
create policy doctors_insert on public.doctors for insert to authenticated
  with check (private.is_clinic_owner(clinic_id));
create policy doctors_update on public.doctors for update to authenticated
  using (private.is_clinic_owner(clinic_id)) with check (private.is_clinic_owner(clinic_id));
grant select on public.doctors to anon, authenticated;
grant insert (clinic_id, profile_id, display_name, speciality, qualification, registration_number,
              registration_council, is_active) on public.doctors to authenticated;
grant update (profile_id, display_name, speciality, qualification, registration_number,
              registration_council, is_active) on public.doctors to authenticated;

create policy doctor_sessions_select on public.doctor_sessions for select to anon, authenticated
  using ((is_active and private.clinic_is_public(private.doctor_clinic(doctor_id)))
         or private.is_clinic_staff(private.doctor_clinic(doctor_id)) or private.is_platform_admin());
create policy doctor_sessions_write on public.doctor_sessions for all to authenticated
  using (private.is_clinic_owner(private.doctor_clinic(doctor_id)))
  with check (private.is_clinic_owner(private.doctor_clinic(doctor_id)));
grant select on public.doctor_sessions to anon, authenticated;
grant insert (doctor_id, weekday, name, start_time, end_time, max_tokens, booking_opens_minutes_before,
              allow_remote_booking, calling_mode, is_active) on public.doctor_sessions to authenticated;
grant update (weekday, name, start_time, end_time, max_tokens, booking_opens_minutes_before,
              allow_remote_booking, calling_mode, is_active) on public.doctor_sessions to authenticated;
grant delete on public.doctor_sessions to authenticated;

-- Doctors may mark their own leave; owners manage everything.
create policy schedule_exceptions_select on public.schedule_exceptions for select to anon, authenticated
  using (private.clinic_is_public(private.doctor_clinic(doctor_id))
         or private.is_clinic_staff(private.doctor_clinic(doctor_id)) or private.is_platform_admin());
create policy schedule_exceptions_write on public.schedule_exceptions for all to authenticated
  using (private.has_clinic_role(private.doctor_clinic(doctor_id), array['doctor']::public.member_role[]))
  with check (private.has_clinic_role(private.doctor_clinic(doctor_id), array['doctor']::public.member_role[]));
grant select on public.schedule_exceptions to anon, authenticated;
grant insert (doctor_id, date, session_id, type, start_time, end_time, note)
  on public.schedule_exceptions to authenticated;
grant update (date, session_id, type, start_time, end_time, note) on public.schedule_exceptions to authenticated;
grant delete on public.schedule_exceptions to authenticated;

------------------------------------------------------------------------------------------------
-- Queues and tokens: read-only for clients; changes only through functions
------------------------------------------------------------------------------------------------
create policy queues_select on public.queues for select to authenticated
  using (private.is_clinic_staff(clinic_id) or private.is_platform_admin());
grant select on public.queues to authenticated;

create policy tokens_select on public.tokens for select to authenticated
  using (booked_by_profile_id = auth.uid()
         or private.is_clinic_staff(private.queue_clinic(queue_id))
         or private.is_platform_admin());
grant select on public.tokens to authenticated;

create policy token_events_select on public.token_events for select to authenticated
  using (private.is_clinic_staff(private.queue_clinic(queue_id)) or private.is_platform_admin());
grant select on public.token_events to authenticated;

-- queue_action_requests and notification_outbox: no client access at all (RLS on, no policies).

------------------------------------------------------------------------------------------------
-- Billing
------------------------------------------------------------------------------------------------
create policy plans_select on public.plans for select to anon, authenticated using (is_active);
grant select on public.plans to anon, authenticated;

create policy subscriptions_select on public.subscriptions for select to authenticated
  using (private.has_org_role(organization_id, array[]::public.member_role[]) or private.is_platform_admin());
grant select on public.subscriptions to authenticated;

create policy payments_select on public.payments for select to authenticated
  using (private.is_platform_admin() or exists (
    select 1 from public.subscriptions s
    where s.id = subscription_id and private.has_org_role(s.organization_id, array[]::public.member_role[])
  ));
grant select on public.payments to authenticated;

create policy message_usage_select on public.message_usage for select to authenticated
  using (private.has_org_role(organization_id, array[]::public.member_role[]) or private.is_platform_admin());
grant select on public.message_usage to authenticated;

------------------------------------------------------------------------------------------------
-- Platform
------------------------------------------------------------------------------------------------
create policy display_screens_owner on public.display_screens for all to authenticated
  using (private.is_clinic_owner(clinic_id)) with check (private.is_clinic_owner(clinic_id));
grant select, delete on public.display_screens to authenticated;
grant insert (clinic_id, name, doctor_ids, voice_enabled, language) on public.display_screens to authenticated;
grant update (name, doctor_ids, voice_enabled, language) on public.display_screens to authenticated;

create policy audit_logs_select on public.audit_logs for select to authenticated
  using (private.is_platform_admin());
grant select on public.audit_logs to authenticated;

create policy daily_doctor_stats_select on public.daily_doctor_stats for select to authenticated
  using (private.is_clinic_staff(private.doctor_clinic(doctor_id)) or private.is_platform_admin());
grant select on public.daily_doctor_stats to authenticated;

------------------------------------------------------------------------------------------------
-- RPC functions clients may call
------------------------------------------------------------------------------------------------
grant execute on function public.get_public_token_status(text) to anon, authenticated;

grant execute on function
  public.create_organization(text, public.org_type, jsonb),
  public.invite_member(uuid, text, public.member_role),
  public.accept_my_invites(),
  public.remove_member(uuid),
  public.set_organization_status(uuid, public.org_status),
  public.book_token(uuid, uuid, uuid),
  public.check_in(uuid),
  public.check_in_at_clinic(text),
  public.cancel_token(uuid),
  public.get_my_tokens(),
  public.open_today_queue(uuid),
  public.get_queue_snapshot(uuid),
  public.add_walkin(uuid, text, text, boolean, uuid),
  public.call_next(uuid, bigint, uuid),
  public.undo_last(uuid),
  public.skip_token(uuid),
  public.recall_token(uuid),
  public.prioritize_token(uuid),
  public.mark_arrived(uuid),
  public.pause_queue(uuid, text),
  public.resume_queue(uuid),
  public.set_bookings_closed(uuid, boolean),
  public.close_queue(uuid)
to authenticated;
