BEGIN;
ALTER TABLE public.booking_cancellations ALTER COLUMN requested_by DROP NOT NULL;
ALTER TABLE public.booking_cancellations ADD COLUMN facility_reason text;
COMMIT;
