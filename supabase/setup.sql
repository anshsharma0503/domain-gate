-- Run in a fresh Supabase project's SQL Editor as the project owner.
-- Then enable public.before_user_created in Authentication > Hooks.
begin;

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated, supabase_auth_admin;

create or replace function private.allowed_email(address text)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(address ~* '^[^@[:space:]]+@hbplus[.]fit$', false);
$$;
revoke all on function private.allowed_email(text) from public, anon, authenticated;
grant execute on function private.allowed_email(text) to supabase_auth_admin;

create or replace function public.before_user_created(event jsonb)
returns jsonb language plpgsql set search_path = '' as $$
begin
  if event #>> '{user,app_metadata,provider}' is distinct from 'google'
     or not private.allowed_email(event #>> '{user,email}') then
    return jsonb_build_object('error', jsonb_build_object('http_code', 403,
      'message', 'Access restricted. Please login using your official domain email.'));
  end if;
  return '{}'::jsonb;
end;
$$;
revoke all on function public.before_user_created(jsonb) from public, anon, authenticated;
grant usage on schema public to supabase_auth_admin;
grant execute on function public.before_user_created(jsonb) to supabase_auth_admin;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  email text not null,
  role text not null default 'User' check (role in ('User', 'Admin')),
  created_at timestamptz not null default now()
);
create table if not exists public.admin_notices (
  id integer primary key,
  body text not null
);
insert into public.admin_notices (id, body)
values (1, 'New members join with the User role. Review admin assignments in the Supabase project.')
on conflict (id) do nothing;

-- Only provider-owned identity fields are trusted for the verified address.
-- Read the current auth rows even if the access token predates an email change.
create or replace function private.current_google_member()
returns table (email text, name text)
language sql stable security definer set search_path = '' as $$
  select lower(u.email)::text,
         coalesce(nullif(i.identity_data->>'full_name', ''), split_part(u.email, '@', 1))
  from auth.users u join auth.identities i on i.user_id = u.id
  where u.id = (select auth.uid())
    and u.email_confirmed_at is not null
    and (u.banned_until is null or u.banned_until <= now())
    and private.allowed_email(u.email)
    and i.provider = 'google'
    and i.identity_data->'email_verified' = 'true'::jsonb
    and lower(i.identity_data->>'email') = lower(u.email)
    and (select auth.jwt()->'amr') @> '[{"method":"oauth"}]'::jsonb
  limit 1;
$$;
revoke all on function private.current_google_member() from public, anon, authenticated;
grant execute on function private.current_google_member() to authenticated;

-- No caller-supplied id, email or role. Existing role and creation time survive login.
create or replace function public.open_workspace()
returns setof public.profiles
language plpgsql security definer set search_path = '' as $$
declare
  member record;
begin
  select * into member from private.current_google_member();
  if not found then
    raise exception using errcode = '42501',
      message = 'Access restricted. Please login using your official domain email.';
  end if;
  return query
    insert into public.profiles (id, name, email)
    values (auth.uid(), member.name, member.email)
    on conflict (id) do update set name = excluded.name, email = excluded.email
    returning *;
end;
$$;
revoke all on function public.open_workspace() from public, anon, authenticated;
grant execute on function public.open_workspace() to authenticated;

alter table public.profiles enable row level security;
alter table public.admin_notices enable row level security;
revoke all on public.profiles, public.admin_notices from public, anon, authenticated;
grant select on public.profiles, public.admin_notices to authenticated;

drop policy if exists "Read own verified profile" on public.profiles;
create policy "Read own verified profile" on public.profiles for select to authenticated
using (id = (select auth.uid()) and exists (select 1 from private.current_google_member()));

-- Reading profiles here also applies the verified-member policy above.
drop policy if exists "Admins read notices" on public.admin_notices;
create policy "Admins read notices" on public.admin_notices for select to authenticated
using (exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'Admin'));

commit;
