-- Karim Mohamed Booking: Supabase SQL setup
-- Run the entire script in Supabase > SQL Editor > New query.

create extension if not exists pgcrypto;

create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null check (char_length(customer_name) between 2 and 100),
  phone text not null check (char_length(phone) between 5 and 25),
  service text not null check (service in ('استشارة','حصة أونلاين','ورشة تدريبية')),
  booking_date date not null,
  booking_time text not null check (booking_time in ('10:00 صباحًا','12:30 ظهرًا','04:00 مساءً','06:30 مساءً','08:00 مساءً')),
  notes text,
  status text not null default 'pending' check (status in ('pending','confirmed','rejected')),
  created_at timestamptz not null default now()
);

-- A slot cannot be booked twice while its booking is pending or confirmed.
create unique index if not exists bookings_one_active_slot
on public.bookings (booking_date, booking_time)
where status in ('pending','confirmed');

alter table public.admins enable row level security;
alter table public.bookings enable row level security;

-- A signed-in user can verify only their own admin membership.
drop policy if exists "Admins can read own membership" on public.admins;
create policy "Admins can read own membership"
on public.admins for select
to authenticated
using (user_id = auth.uid());

-- Public visitors may submit bookings only. They cannot read or edit them.
drop policy if exists "Anyone can create booking" on public.bookings;
create policy "Anyone can create booking"
on public.bookings for insert
to anon, authenticated
with check (status = 'pending');

-- Only registered admins can read and manage bookings.
drop policy if exists "Admins can read bookings" on public.bookings;
create policy "Admins can read bookings"
on public.bookings for select
to authenticated
using (exists (select 1 from public.admins a where a.user_id = auth.uid()));

drop policy if exists "Admins can update bookings" on public.bookings;
create policy "Admins can update bookings"
on public.bookings for update
to authenticated
using (exists (select 1 from public.admins a where a.user_id = auth.uid()))
with check (exists (select 1 from public.admins a where a.user_id = auth.uid()));

drop policy if exists "Admins can delete bookings" on public.bookings;
create policy "Admins can delete bookings"
on public.bookings for delete
to authenticated
using (exists (select 1 from public.admins a where a.user_id = auth.uid()));

-- Admins table is not readable or writable from the public website.
-- Add the admin row yourself from SQL Editor after creating the Auth user.
