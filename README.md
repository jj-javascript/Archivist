# Archivist

A communication application for the Hult Cohort Summer 2026 with AI-powered daily summaries.

## Features

- Real-time messaging with Supabase Realtime
- Daily AI-generated conversation summaries
- Archive view for browsing past discussions
- GitHub OAuth authentication

## Quick Start

1. **Clone and install**
   ```bash
   git clone <repo-url>
   cd Archivist
   npm install
   ```

2. **Set up Supabase**
   - Create a project at [supabase.com](https://supabase.com)
   - Run the SQL schema (see below)
   - Enable GitHub OAuth in Authentication settings

3. **Configure environment**
   ```bash
   cp .env.example .env.local
   # Fill in your Supabase and OpenAI keys
   ```

4. **Run development server**
   ```bash
   npm run dev
   ```

5. **Open** [http://localhost:3000](http://localhost:3000)

## Production

**Live URL:** https://archivist-blue.vercel.app

After deploying, configure Supabase Auth (Authentication → URL Configuration):

- **Site URL:** `https://archivist-blue.vercel.app`
- **Redirect URLs:** `https://archivist-blue.vercel.app/**`, `http://localhost:3000/**`, `http://localhost:3000/auth/callback`, `https://archivist-blue.vercel.app/auth/callback`

## Database Schema

Run this in Supabase SQL Editor:

```sql
-- Profiles
create table profiles (
  id uuid primary key references auth.users(id),
  username text unique not null,
  avatar_url text,
  created_at timestamptz default now()
);

-- Messages
create table messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id),
  channel_id text not null default 'general',
  content text not null,
  created_at timestamptz default now()
);

-- Daily Archives
create table daily_archives (
  id uuid primary key default gen_random_uuid(),
  channel_id text not null,
  archive_date date not null,
  summary text not null,
  key_points jsonb,
  message_count int,
  created_at timestamptz default now(),
  unique(channel_id, archive_date)
);

-- Enable realtime
alter publication supabase_realtime add table messages;

-- RLS Policies
alter table profiles enable row level security;
alter table messages enable row level security;
alter table daily_archives enable row level security;

create policy "Profiles viewable by everyone" on profiles for select using (true);
create policy "Users can update own profile" on profiles for update using (auth.uid() = id);
create policy "Messages viewable by authenticated" on messages for select using (auth.role() = 'authenticated');
create policy "Users can insert own messages" on messages for insert with check (auth.uid() = user_id);
create policy "Archives viewable by authenticated" on daily_archives for select using (auth.role() = 'authenticated');

-- Auto-create profile on signup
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

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- FK for PostgREST username joins on messages
alter table messages
  add constraint messages_user_id_profiles_fkey
  foreign key (user_id) references profiles(id);
```

## Generate Daily Summary

POST to `/api/summarize`:

```bash
curl -X POST http://localhost:3000/api/summarize \
  -H "Content-Type: application/json" \
  -d '{"channel_id": "general"}'
```

## Tech Stack

- Next.js 14 (App Router)
- TypeScript
- Tailwind CSS
- Supabase (Auth, Database, Realtime)
- OpenAI GPT-4o-mini

## License

MIT
