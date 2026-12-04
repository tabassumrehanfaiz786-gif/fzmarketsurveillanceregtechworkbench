ALTER TABLE public.surveillance_incidents ADD COLUMN metrics jsonb NOT NULL DEFAULT '{}'::jsonb;
