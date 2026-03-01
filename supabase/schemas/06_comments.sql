create table public.comments (
  id          uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties (id) on delete cascade,
  hunt_id     uuid not null references public.hunts (id) on delete cascade,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  parent_id   uuid references public.comments (id) on delete cascade,
  body        text not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index comments_property_id_idx on public.comments (property_id);
create index comments_hunt_id_idx on public.comments (hunt_id);

alter table public.comments enable row level security;

create or replace function public.set_comment_hunt_id()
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

create trigger set_comment_hunt_id_on_insert
  before insert on public.comments
  for each row execute function public.set_comment_hunt_id();

create policy "Hunt members can view comments"
  on public.comments for select
  to authenticated
  using (public.is_hunt_member(hunt_id));

create policy "Hunt members can post comments"
  on public.comments for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and public.is_hunt_member(hunt_id)
  );

create policy "Users can update their own comments"
  on public.comments for update
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can delete their own comments"
  on public.comments for delete
  to authenticated
  using ((select auth.uid()) = user_id);
