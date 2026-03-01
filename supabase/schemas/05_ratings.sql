create table public.ratings (
  id          uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties (id) on delete cascade,
  hunt_id     uuid not null references public.hunts (id) on delete cascade,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  criterion   text not null,
  score       smallint not null check (score between 1 and 5),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (property_id, user_id, criterion)
);

create index ratings_property_id_idx on public.ratings (property_id);
create index ratings_hunt_id_idx on public.ratings (hunt_id);

alter table public.ratings enable row level security;

create or replace function public.set_rating_hunt_id()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  select p.hunt_id into new.hunt_id
  from public.properties p
  where p.id = new.property_id;
  return new;
end;
$$;

create trigger set_rating_hunt_id_on_insert
  before insert on public.ratings
  for each row execute function public.set_rating_hunt_id();

create policy "Hunt members can view ratings"
  on public.ratings for select
  to authenticated
  using (public.is_hunt_member(hunt_id));

create policy "Users can create their own ratings"
  on public.ratings for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and public.is_hunt_member(hunt_id)
  );

create policy "Users can update their own ratings"
  on public.ratings for update
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can delete their own ratings"
  on public.ratings for delete
  to authenticated
  using ((select auth.uid()) = user_id);
