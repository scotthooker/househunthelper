create table public.properties (
  id           uuid primary key default gen_random_uuid(),
  hunt_id      uuid not null references public.hunts (id) on delete cascade,
  added_by     uuid not null references public.profiles (id) on delete restrict,
  name         text not null,
  address      text,
  url          text,
  price        numeric(12, 2),
  bedrooms     smallint,
  bathrooms    numeric(3, 1),
  square_feet  int,
  notes        text,
  status       public.property_status not null default 'interested',
  gut_feeling  text,
  scraped_data jsonb,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index properties_hunt_id_idx on public.properties (hunt_id);

alter table public.properties enable row level security;

create policy "Hunt members can view properties"
  on public.properties for select
  to authenticated
  using (public.is_hunt_member(hunt_id));

create policy "Hunt members can add properties"
  on public.properties for insert
  to authenticated
  with check (
    public.is_hunt_member(hunt_id)
    and (select auth.uid()) = added_by
  );

create policy "Hunt members can update properties"
  on public.properties for update
  to authenticated
  using (public.is_hunt_member(hunt_id));

create policy "Property adder can delete"
  on public.properties for delete
  to authenticated
  using (added_by = (select auth.uid()));
