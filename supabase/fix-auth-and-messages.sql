-- Run in Supabase SQL Editor to fix GitHub sign-in and message username joins.

-- 1. Robust profile creation for GitHub OAuth (handles missing email/username)
create or replace function handle_new_user()
returns trigger as $$
declare
  chosen_username text;
begin
  chosen_username := coalesce(
    nullif(new.raw_user_meta_data->>'user_name', ''),
    nullif(new.raw_user_meta_data->>'preferred_username', ''),
    nullif(new.raw_user_meta_data->>'login', ''),
    nullif(split_part(new.email, '@', 1), ''),
    'user_' || substr(replace(new.id::text, '-', ''), 1, 8)
  );

  while exists (select 1 from public.profiles where username = chosen_username) loop
    chosen_username := chosen_username || '_' || substr(replace(new.id::text, '-', ''), 1, 4);
  end loop;

  insert into public.profiles (id, username)
  values (new.id, chosen_username);

  return new;
end;
$$ language plpgsql security definer set search_path = public;

-- 2. FK so PostgREST can join messages -> profiles for usernames
alter table public.messages
  drop constraint if exists messages_user_id_profiles_fkey;

alter table public.messages
  add constraint messages_user_id_profiles_fkey
  foreign key (user_id) references public.profiles(id);

-- 3. Allow authenticated users to create their own profile (fallback if trigger missed)
drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile" on public.profiles
  for insert with check (auth.uid() = id);
