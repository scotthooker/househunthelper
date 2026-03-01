alter table public.properties replica identity full;
alter table public.comments  replica identity full;
alter table public.ratings   replica identity full;
alter table public.photos    replica identity full;

alter publication supabase_realtime add table public.properties;
alter publication supabase_realtime add table public.comments;
alter publication supabase_realtime add table public.ratings;
alter publication supabase_realtime add table public.photos;
