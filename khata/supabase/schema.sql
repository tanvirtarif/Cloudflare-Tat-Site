-- Khata (খাতা) money tracker: Supabase schema. Every table is private to its owner by row level security.
-- Profiles are created only by the kh-admin edge function (service role), so a stray self sign-up gets no access.

create table if not exists public.kh_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,30}$'),
  display_name text not null default '' check (char_length(display_name) <= 60),
  is_admin boolean not null default false,
  active boolean not null default true,
  settings jsonb not null default '{}'::jsonb check (jsonb_typeof(settings) = 'object' and pg_column_size(settings) <= 20000),
  created_at timestamptz not null default now(),
  last_login timestamptz
);

create table if not exists public.kh_categories (
  user_id uuid not null default auth.uid() references public.kh_profiles(id) on delete cascade,
  id text not null check (id ~ '^[A-Za-z0-9_-]{1,64}$'),
  name text not null default '' check (char_length(name) <= 60),
  type text not null default 'expense' check (type in ('expense', 'income')),
  icon text not null default '' check (char_length(icon) <= 16),
  color text not null default '#8a8172' check (color ~ '^#[0-9a-fA-F]{3,8}$'),
  ord numeric not null default 0,
  archived boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.kh_accounts (
  user_id uuid not null default auth.uid() references public.kh_profiles(id) on delete cascade,
  id text not null check (id ~ '^[A-Za-z0-9_-]{1,64}$'),
  name text not null default '' check (char_length(name) <= 60),
  icon text not null default '' check (char_length(icon) <= 16),
  currency text not null default 'BDT' check (currency ~ '^[A-Z]{3}$'),
  initial_balance numeric(15,2) not null default 0 check (abs(initial_balance) < 1e13),
  include_in_total boolean not null default true,
  ord numeric not null default 0,
  archived boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.kh_entries (
  user_id uuid not null default auth.uid() references public.kh_profiles(id) on delete cascade,
  id text not null check (id ~ '^[A-Za-z0-9_-]{1,64}$'),
  date date not null,
  type text not null check (type in ('expense', 'income', 'transfer')),
  amount numeric(15,2) not null default 0 check (amount >= 0 and amount < 1e13),
  category text not null default '' check (category ~ '^[A-Za-z0-9_-]{0,64}$'),
  account text not null default '' check (account ~ '^[A-Za-z0-9_-]{0,64}$'),
  to_account text not null default '' check (to_account ~ '^[A-Za-z0-9_-]{0,64}$'),
  note text not null default '' check (char_length(note) <= 500),
  recurring text not null default 'none' check (recurring in ('none', 'daily', 'weekly', 'monthly', 'yearly')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
create index if not exists kh_entries_user_date on public.kh_entries (user_id, date);

create table if not exists public.kh_site (
  key text primary key check (key in ('SiteName', 'Announcement', 'DefaultCurrency', 'DefaultCategories', 'DefaultAccounts')),
  value jsonb not null default '""'::jsonb check (pg_column_size(value) <= 20000)
);
insert into public.kh_site (key, value) values ('SiteName', '"খাতা"'), ('Announcement', '""'), ('DefaultCurrency', '"BDT"')
on conflict (key) do nothing;

create table if not exists public.kh_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  user_id uuid,
  username text not null default '',
  action text not null check (char_length(action) <= 40),
  details text not null default '' check (char_length(details) <= 300)
);
create index if not exists kh_log_at on public.kh_log (at desc);

-- updated_at
create or replace function public.kh_touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists kh_touch on public.kh_categories;
create trigger kh_touch before insert or update on public.kh_categories for each row execute function public.kh_touch();
drop trigger if exists kh_touch on public.kh_accounts;
create trigger kh_touch before insert or update on public.kh_accounts for each row execute function public.kh_touch();
drop trigger if exists kh_touch on public.kh_entries;
create trigger kh_touch before insert or update on public.kh_entries for each row execute function public.kh_touch();

-- membership helpers (security definer so policies don't recurse through kh_profiles RLS)
create or replace function public.kh_is_member() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.kh_profiles p where p.id = (select auth.uid()) and p.active)
$$;
create or replace function public.kh_is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.kh_profiles p where p.id = (select auth.uid()) and p.active and p.is_admin)
$$;

alter table public.kh_profiles enable row level security;
alter table public.kh_categories enable row level security;
alter table public.kh_accounts enable row level security;
alter table public.kh_entries enable row level security;
alter table public.kh_site enable row level security;
alter table public.kh_log enable row level security;

-- profiles: read own row; admin reads all. No direct writes (RPCs + edge function only).
drop policy if exists kh_profiles_read on public.kh_profiles;
create policy kh_profiles_read on public.kh_profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.kh_is_admin()));

-- data tables: owner (active member) or admin
do $$
declare t text;
begin
  foreach t in array array['kh_categories', 'kh_accounts', 'kh_entries'] loop
    execute format('drop policy if exists %I on public.%I', t || '_rw', t);
    execute format($p$create policy %I on public.%I for all to authenticated
      using ((user_id = (select auth.uid()) and (select public.kh_is_member())) or (select public.kh_is_admin()))
      with check ((user_id = (select auth.uid()) and (select public.kh_is_member())) or (select public.kh_is_admin()))$p$, t || '_rw', t);
  end loop;
end $$;

drop policy if exists kh_site_read on public.kh_site;
create policy kh_site_read on public.kh_site for select to authenticated using ((select public.kh_is_member()));
drop policy if exists kh_site_write on public.kh_site;
create policy kh_site_write on public.kh_site for all to authenticated using ((select public.kh_is_admin())) with check ((select public.kh_is_admin()));

drop policy if exists kh_log_read on public.kh_log;
create policy kh_log_read on public.kh_log for select to authenticated using ((select public.kh_is_admin()));

-- table grants: nothing for anon
revoke all on public.kh_profiles, public.kh_categories, public.kh_accounts, public.kh_entries, public.kh_site, public.kh_log from anon;
revoke insert, update, delete on public.kh_profiles, public.kh_log from authenticated;

-- RPCs
create or replace function public.kh_after_login() returns jsonb language plpgsql security definer set search_path = '' as $$
declare p public.kh_profiles;
begin
  update public.kh_profiles set last_login = now() where id = (select auth.uid()) and active returning * into p;
  if p.id is null then raise exception 'NOT_MEMBER' using errcode = '42501'; end if;
  insert into public.kh_log (user_id, username, action) values (p.id, p.username, 'login');
  delete from public.kh_log where at < now() - interval '180 days';
  return jsonb_build_object('username', p.username, 'displayName', p.display_name, 'isAdmin', p.is_admin, 'active', p.active,
    'settings', p.settings, 'createdAt', p.created_at, 'lastLogin', p.last_login);
end $$;

create or replace function public.kh_save_settings(s jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if jsonb_typeof(s) <> 'object' then raise exception 'সেটিংস ঠিক নেই'; end if;
  update public.kh_profiles set settings = s where id = (select auth.uid()) and active;
  if not found then raise exception 'NOT_MEMBER' using errcode = '42501'; end if;
  return s;
end $$;

create or replace function public.kh_log_action(p_action text, p_details text default '') returns void language plpgsql security definer set search_path = '' as $$
declare u text;
begin
  select username into u from public.kh_profiles where id = (select auth.uid()) and active;
  if u is null then raise exception 'NOT_MEMBER' using errcode = '42501'; end if;
  insert into public.kh_log (user_id, username, action, details) values ((select auth.uid()), u, left(p_action, 40), left(coalesce(p_details, ''), 300));
end $$;

create or replace function public.kh_admin_stats() returns table (username text, display_name text, is_admin boolean, active boolean,
  created_at timestamptz, last_login timestamptz, entries bigint, income numeric, expense numeric)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.kh_is_admin() then raise exception 'শুধু অ্যাডমিনের জন্য' using errcode = '42501'; end if;
  return query
    select p.username, p.display_name, p.is_admin, p.active, p.created_at, p.last_login,
      count(e.id), coalesce(sum(e.amount) filter (where e.type = 'income'), 0), coalesce(sum(e.amount) filter (where e.type = 'expense'), 0)
    from public.kh_profiles p left join public.kh_entries e on e.user_id = p.id
    group by p.id order by p.is_admin desc, p.created_at;
end $$;

-- service role only: seed a new user's categories/accounts, end a user's sessions
create or replace function public.kh_seed_user(p_user uuid) returns void language plpgsql security definer set search_path = '' as $$
declare cats jsonb; accs jsonb; cur text; c jsonb; i int := 0;
begin
  select value into cats from public.kh_site where key = 'DefaultCategories';
  select value into accs from public.kh_site where key = 'DefaultAccounts';
  select coalesce(value #>> '{}', 'BDT') into cur from public.kh_site where key = 'DefaultCurrency';
  if cur is null or cur !~ '^[A-Z]{3}$' then cur := 'BDT'; end if;
  if cats is null or jsonb_typeof(cats) <> 'array' or jsonb_array_length(cats) = 0 then
    cats := '[["Bills","expense","🧾","#7c8591"],["Food","expense","🛒","#3fb67a"],["Eating out","expense","🍽️","#f2844b"],["Transport","expense","🚌","#3d8bfd"],["Taxi","expense","🚕","#f0a93b"],["House","expense","🏠","#5b6cf0"],["Communications","expense","📞","#2aa5c9"],["Health","expense","💊","#ef5a5a"],["Education","expense","📚","#8a63e8"],["Clothes","expense","👕","#e0559b"],["Entertainment","expense","🎮","#b45cd6"],["Gifts","expense","🎁","#d4b72c"],["Family","expense","👪","#22a699"],["Toiletry","expense","🧴","#4f9a8a"],["Sports","expense","⚽","#8fbf3f"],["Salary","income","💼","#3fb67a"],["Business","income","📈","#22a699"],["Deposits","income","🏦","#3d8bfd"],["Savings","income","💰","#8fbf3f"],["Gift","income","🎁","#f0a93b"]]'::jsonb;
    for c in select * from jsonb_array_elements(cats) loop
      insert into public.kh_categories (user_id, id, name, type, icon, color, ord) values
        (p_user, 'c' || i || substr(md5(random()::text), 1, 8), c->>0, c->>1, c->>2, c->>3, i) on conflict do nothing;
      i := i + 1;
    end loop;
  else
    for c in select * from jsonb_array_elements(cats) loop
      begin
        insert into public.kh_categories (user_id, id, name, type, icon, color, ord) values
          (p_user, 'c' || i || substr(md5(random()::text), 1, 8), left(coalesce(c->>'name', 'Category'), 60),
           case when c->>'type' = 'income' then 'income' else 'expense' end, left(coalesce(c->>'icon', '🏷️'), 16),
           case when coalesce(c->>'color', '') ~ '^#[0-9a-fA-F]{3,8}$' then c->>'color' else '#8a8172' end, i);
      exception when others then null; end;
      i := i + 1;
    end loop;
  end if;
  i := 0;
  if accs is null or jsonb_typeof(accs) <> 'array' or jsonb_array_length(accs) = 0 then
    accs := '[{"name":"Cash","icon":"💵"},{"name":"Bank","icon":"🏦"},{"name":"bKash","icon":"📱"}]'::jsonb;
  end if;
  for c in select * from jsonb_array_elements(accs) loop
    begin
      insert into public.kh_accounts (user_id, id, name, icon, currency, initial_balance, ord) values
        (p_user, 'a' || i || substr(md5(random()::text), 1, 8), left(coalesce(c->>'name', 'Account'), 60), left(coalesce(c->>'icon', '💳'), 16),
         case when coalesce(c->>'currency', '') ~ '^[A-Z]{3}$' then c->>'currency' else cur end,
         case when coalesce(c->>'initialBalance', '') ~ '^-?[0-9]+(\.[0-9]+)?$' then (c->>'initialBalance')::numeric else 0 end, i);
    exception when others then null; end;
    i := i + 1;
  end loop;
end $$;

create or replace function public.kh_end_sessions(p_user uuid) returns void language sql security definer set search_path = '' as $$
  delete from auth.sessions where user_id = p_user;
$$;

-- keep-alive ping (anon), tiny and read-only
create or replace function public.kh_ping() returns text language sql stable set search_path = '' as $$ select 'ok'::text $$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.kh_is_member(), public.kh_is_admin(), public.kh_after_login(), public.kh_save_settings(jsonb),
  public.kh_log_action(text, text), public.kh_admin_stats() to authenticated;
grant execute on function public.kh_ping() to anon, authenticated;
grant execute on function public.kh_seed_user(uuid), public.kh_end_sessions(uuid) to service_role;

-- added after the first run (also applied as migrations khata_grants, khata_orphan_lookup, khata_single_admin)
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on public.kh_categories, public.kh_accounts, public.kh_entries, public.kh_site to authenticated;
grant select on public.kh_profiles, public.kh_log to authenticated;
grant all on public.kh_profiles, public.kh_categories, public.kh_accounts, public.kh_entries, public.kh_site, public.kh_log to service_role;

create or replace function public.kh_orphan_user_id(p_email text) returns uuid language sql stable security definer set search_path = '' as $$
  select u.id from auth.users u where lower(u.email) = lower(p_email)
    and not exists (select 1 from public.kh_profiles p where p.id = u.id) limit 1
$$;
revoke execute on function public.kh_orphan_user_id(text) from public, anon, authenticated;
grant execute on function public.kh_orphan_user_id(text) to service_role;

-- exactly one admin, ever
create unique index if not exists kh_profiles_one_admin on public.kh_profiles (is_admin) where is_admin;
