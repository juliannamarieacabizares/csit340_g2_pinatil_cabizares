BEGIN;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS refunded_at timestamp without time zone;
COMMIT;
