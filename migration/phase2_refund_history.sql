BEGIN;
ALTER TABLE public.payments ADD COLUMN refunded_by bigint REFERENCES public.users(id);
COMMIT;
