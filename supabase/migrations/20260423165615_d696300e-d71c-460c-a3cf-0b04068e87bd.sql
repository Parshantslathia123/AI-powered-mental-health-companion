ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS chat_preferences jsonb NOT NULL DEFAULT '{"limit_self_harm": false, "limit_substances": false, "limit_eating": false}'::jsonb;