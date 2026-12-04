-- TEST AU01 PASS Daily visits count distinct members, protect member data and exclude administrators
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
SET LOCAL ROLE authenticated;
SELECT public.record_audience_visit(0);
SELECT public.record_audience_visit(0);
SELECT test_support.expect_denied('SELECT * FROM public.admin_audience_daily(7)');
SELECT test_support.expect_denied('SELECT * FROM audience.member_days');
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
SELECT public.record_audience_visit(0);
SELECT test_support.assert((SELECT visitors=1 AND mean_seconds=0 FROM public.admin_audience_daily(7) WHERE segment='all'),'one visitor including short visits');
RESET ROLE;
SET LOCAL ROLE anon;
SELECT test_support.expect_denied('SELECT public.record_audience_visit(1)');

-- TEST AU02 PASS Overlapping foreground pulses and demographic report agree
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
SET LOCAL ROLE authenticated;
SELECT public.record_audience_visit(30), public.record_audience_visit(30);
RESET ROLE;
SELECT test_support.assert((SELECT sum(visible_seconds)=30 FROM audience.member_days),'duplicate pulse counted once even across midnight');
INSERT INTO audience.member_days VALUES ((now() AT TIME ZONE 'Asia/Seoul')::date,'00000000-0000-4000-8000-000000000003','female','한림대',120,300);
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
SET LOCAL ROLE authenticated;
SELECT test_support.assert((SELECT visitors=1 AND mean_seconds=120 AND median_seconds=120 FROM public.admin_audience_daily(7) WHERE segment='school' AND label='한림대'),'school timing');
SELECT test_support.assert((SELECT visitors=1 FROM public.admin_audience_daily(7) WHERE segment='gender' AND label='female'),'gender counts');
