-- Add tags array to journal entries
ALTER TABLE public.journal_entries
  ADD COLUMN IF NOT EXISTS tags text[] NOT NULL DEFAULT '{}';

-- Add onboarding/preferences fields to profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS onboarded boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS goals text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS support_style text,
  ADD COLUMN IF NOT EXISTS mood_history text;

-- Breathing session history
CREATE TABLE IF NOT EXISTS public.breath_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  pattern text NOT NULL,
  duration_seconds integer NOT NULL DEFAULT 0,
  cycles integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.breath_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "View own breath sessions"
  ON public.breath_sessions FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Insert own breath sessions"
  ON public.breath_sessions FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Delete own breath sessions"
  ON public.breath_sessions FOR DELETE
  USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_breath_sessions_user_created
  ON public.breath_sessions (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_mood_entries_user_created
  ON public.mood_entries (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_journal_entries_user_created
  ON public.journal_entries (user_id, created_at DESC);