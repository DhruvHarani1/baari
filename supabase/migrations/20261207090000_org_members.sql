-- Staff list for the owner's settings screen. Profiles of other users are not readable through RLS,
-- so owners get names and masked phones of their own organisation's members through this function.
create function public.get_org_members(p_org uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not private.has_org_role(p_org, array[]::public.member_role[]) then
    perform private.fail('not_allowed');
  end if;
  return jsonb_build_object(
    'members', coalesce((
      select jsonb_agg(jsonb_build_object(
        'membership_id', m.id, 'profile_id', m.profile_id, 'role', m.role, 'status', m.status,
        'name', p.full_name, 'phone', private.mask_phone(p.phone)
      ) order by m.role, p.full_name)
      from memberships m join profiles p on p.id = m.profile_id
      where m.organization_id = p_org and m.status = 'active'
    ), '[]'::jsonb),
    'invites', coalesce((
      select jsonb_agg(jsonb_build_object(
        'invite_id', i.id, 'role', i.role, 'phone', private.mask_phone(i.phone), 'expires_at', i.expires_at
      ) order by i.created_at desc)
      from invites i
      where i.organization_id = p_org and i.accepted_at is null and i.expires_at > now()
    ), '[]'::jsonb)
  );
end;
$$;

revoke execute on function public.get_org_members(uuid) from public, anon;
grant execute on function public.get_org_members(uuid) to authenticated;
