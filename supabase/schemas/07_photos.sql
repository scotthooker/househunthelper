create table public.photos (
  id           uuid primary key default gen_random_uuid(),
  property_id  uuid not null references public.properties (id) on delete cascade,
  hunt_id      uuid not null references public.hunts (id) on delete cascade,
  uploaded_by  uuid not null references public.profiles (id) on delete cascade,
  storage_path text not null,
  caption      text,
  created_at   timestamptz not null default now()
);

create index photos_property_id_idx on public.photos (property_id);
create index photos_hunt_id_idx on public.photos (hunt_id);

alter table public.photos enable row level security;

create or replace function public.set_photo_hunt_id()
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

create trigger set_photo_hunt_id_on_insert
  before insert on public.photos
  for each row execute function public.set_photo_hunt_id();

create policy "Hunt members can view photos"
  on public.photos for select
  to authenticated
  using (public.is_hunt_member(hunt_id));

create policy "Hunt members can upload photos"
  on public.photos for insert
  to authenticated
  with check (
    (select auth.uid()) = uploaded_by
    and public.is_hunt_member(hunt_id)
  );

create policy "Photo uploader can delete"
  on public.photos for delete
  to authenticated
  using (uploaded_by = (select auth.uid()));
