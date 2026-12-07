-- Hospital edition, part 1: more staff roles (ADR 0006).
-- New enum values must be committed before they can be used, so this file stands alone.
alter type public.member_role add value if not exists 'nurse';
alter type public.member_role add value if not exists 'pharmacist';
alter type public.member_role add value if not exists 'lab_technician';
alter type public.member_role add value if not exists 'accountant';
alter type public.member_role add value if not exists 'admin';
