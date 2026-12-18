-- OrderDesk schema (Supabase). Data is not stored in this repo.
create table public.od_clients (id text primary key, name text not null, data jsonb not null default '{}'::jsonb, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table public.od_orders (id text primary key, so_no text not null unique, client_id text references public.od_clients(id), party text, order_date date, cancelled boolean not null default false, data jsonb not null default '{}'::jsonb, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index od_orders_client_idx on public.od_orders(client_id);
create table public.od_activity (id text primary key, at timestamptz not null default now(), data jsonb not null default '{}'::jsonb);
create index od_activity_at_idx on public.od_activity(at desc);
create table public.od_settings (id text primary key, data jsonb not null default '{}'::jsonb, updated_at timestamptz not null default now());
-- Staff allowed to sign in (lowercase emails). Add a row here to give someone access.
create table public.od_staff (email text primary key check (email = lower(email)), name text, added_at timestamptz not null default now());

alter table public.od_clients enable row level security;
alter table public.od_orders enable row level security;
alter table public.od_activity enable row level security;
alter table public.od_settings enable row level security;
alter table public.od_staff enable row level security;

create or replace function public.od_is_staff() returns boolean
language sql stable security invoker set search_path = public as $$
  select exists (select 1 from public.od_staff s where s.email = lower(coalesce(auth.jwt()->>'email','')));
$$;
create policy od_staff_self on public.od_staff for select to authenticated using (email = lower(coalesce(auth.jwt()->>'email','')));
create policy od_clients_staff on public.od_clients for all to authenticated using (public.od_is_staff()) with check (public.od_is_staff());
create policy od_orders_staff on public.od_orders for all to authenticated using (public.od_is_staff()) with check (public.od_is_staff());
create policy od_activity_staff on public.od_activity for all to authenticated using (public.od_is_staff()) with check (public.od_is_staff());
create policy od_settings_staff on public.od_settings for all to authenticated using (public.od_is_staff()) with check (public.od_is_staff());
alter publication supabase_realtime add table public.od_orders, public.od_clients, public.od_activity, public.od_settings;
