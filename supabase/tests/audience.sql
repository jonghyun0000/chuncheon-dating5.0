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

-- TEST AU03 PASS Advertiser period report deduplicates people and uses latest demographics, boundaries and member totals
WITH sample(offset_days, suffix, gender, school, seconds) AS (VALUES
 (1,2,'female','한림대',40),(0,2,'male','강원대',80),(2,3,'female','한림대',30),
 (0,4,'female','한림대',0),(3,3,'female','한림대',600))
INSERT INTO audience.member_days
SELECT (now() AT TIME ZONE 'Asia/Seoul')::date-offset_days,
 ('00000000-0000-4000-8000-'||lpad(suffix::text,12,'0'))::uuid,gender,school,seconds,900 FROM sample;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
SET LOCAL ROLE authenticated;
WITH k AS (SELECT (now() AT TIME ZONE 'Asia/Seoul')::date AS d),
 result AS (SELECT public.admin_audience_report(d-2,d) AS r FROM k)
SELECT test_support.assert((SELECT r @> '{"visitors":3,"mean_seconds":50,"median_seconds":30,
 "segments":[{"category":"gender","label":"male","visitors":1},{"category":"gender","label":"female","visitors":2},
 {"category":"school","label":"강원대","visitors":1},{"category":"school","label":"한림대","visitors":2}]}'
 AND jsonb_array_length(r->'segments')=4 AND jsonb_array_length(r->'daily')=3
 AND (r->'daily'->2) @> '{"visitors":2,"mean_seconds":40,"median_seconds":40}' FROM result),'returning member and zero seconds');
WITH k AS (SELECT (now() AT TIME ZONE 'Asia/Seoul')::date AS d)
SELECT test_support.assert(public.admin_audience_report(d-8,d-8) @>
 '{"visitors":0,"mean_seconds":null,"median_seconds":null,"segments":[],"daily":[]}', 'empty period') FROM k;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
SELECT test_support.expect_denied('SELECT public.admin_audience_report(current_date-1,current_date)');
RESET ROLE;
SET LOCAL ROLE anon;
SELECT test_support.expect_denied('SELECT public.admin_audience_report(current_date-1,current_date)');

-- TEST AU04 PASS Report date range includes up to ninety Korean calendar days
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
  today date := (now() AT TIME ZONE 'Asia/Seoul')::date;
  r record;
BEGIN
  PERFORM public.admin_audience_report(today-89,today);
  FOR r IN SELECT * FROM (VALUES (today-90,today),(today,today-1),(today,today+1),(NULL::date,today)) AS ranges(first_day,last_day) LOOP
    BEGIN
      PERFORM public.admin_audience_report(r.first_day,r.last_day);
      RAISE EXCEPTION 'invalid range accepted';
    EXCEPTION WHEN invalid_parameter_value THEN NULL;
    END;
  END LOOP;
END $$;
