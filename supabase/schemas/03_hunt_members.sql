create table public.hunt_members (
  hunt_id   uuid not null references public.hunts (id) on delete cascade,
  user_id   uuid not null references public.profiles (id) on delete cascade,
  role      public.hunt_member_role not null default 'member',
  joined_at timestamptz not null default now(),
  primary key (hunt_id, user_id)
);

create index hunt_members_user_id_idx on public.hunt_members (user_id);
create index hunt_members_hunt_id_idx on public.hunt_members (hunt_id);

alter table public.hunt_members enable row level security;

create policy "Hunt members can view membership"
  on public.hunt_members for select
  to authenticated
  using (public.is_hunt_member(hunt_id));

create policy "Hunt owner can add members"
  on public.hunt_members for insert
  to authenticated
  with check (
    exists (
      select 1 from public.hunts
      where id = hunt_id
        and created_by = (select auth.uid())
    )
    or user_id = (select auth.uid())
  );

create or replace function public.add_hunt_creator_as_owner()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.hunt_members (hunt_id, user_id, role)
  values (new.id, new.created_by, 'owner');
  return new;
end;
$$;

create trigger on_hunt_created
  after insert on public.hunts
  for each row execute function public.add_hunt_creator_as_owner();

create or replace function public.join_hunt_by_code(p_invite_code text)
returns uuid
language plpgsql
security definer set search_path = ''
as $$
declare
  v_hunt_id uuid;
begin
  select id into v_hunt_id
  from public.hunts
  where invite_code = p_invite_code;

  if v_hunt_id is null then
    raise exception 'Invalid invite code';
  end if;

  insert into public.hunt_members (hunt_id, user_id, role)
  values (v_hunt_id, (select auth.uid()), 'member')
  on conflict (hunt_id, user_id) do nothing;

  return v_hunt_id;
end;
$$;
