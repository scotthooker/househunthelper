create type public.hunt_member_role as enum ('owner', 'member');

create type public.property_status as enum (
  'interested',
  'toured',
  'shortlisted',
  'offer',
  'rejected'
);
