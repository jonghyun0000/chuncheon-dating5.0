-- First revert the web release. Keep private rows and the withdrawal cleanup trigger.
BEGIN;
SET LOCAL lock_timeout = '5s';
DROP FUNCTION IF EXISTS public.record_audience_visit(integer);
DROP FUNCTION IF EXISTS public.admin_audience_daily(integer);
NOTIFY pgrst, 'reload schema';
COMMIT;
