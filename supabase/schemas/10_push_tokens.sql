-- Add push_token column to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS push_token text;
