create table public.hunts (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  invite_code text unique default encode(gen_random_bytes(6), 'hex'),
  created_by  uuid not null references public.profiles (id) on delete restrict,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table public.hunts enable row level security;

create or replace function public.is_hunt_member(p_hunt_id uuid)
returns boolean
language sql
security definer set search_path = ''
stable
as $$
  select exists (
    select 1
    from public.hunt_members
    where hunt_id = p_hunt_id
      and user_id = (select auth.uid())
  );
$$;

create policy "Hunt members can view hunts"
  on public.hunts for select
  to authenticated
  using (public.is_hunt_member(id));

create policy "Authenticated users can create hunts"
  on public.hunts for insert
  to authenticated
  with check ((select auth.uid()) = created_by);

create policy "Hunt members can update hunts"
  on public.hunts for update
  to authenticated
  using (public.is_hunt_member(id));
