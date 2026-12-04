SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

CREATE SCHEMA IF NOT EXISTS audience;
REVOKE ALL ON SCHEMA audience FROM PUBLIC, anon, authenticated;
CREATE TABLE IF NOT EXISTS audience.member_days (
  day date NOT NULL,
  member_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  gender text NOT NULL,
  school text NOT NULL,
  visible_seconds integer NOT NULL CHECK (visible_seconds BETWEEN 0 AND 86400),
  last_end integer NOT NULL CHECK (last_end BETWEEN 0 AND 86400),
  PRIMARY KEY (day, member_id)
);
ALTER TABLE audience.member_days ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON audience.member_days FROM PUBLIC, anon, authenticated;

-- Only the length of the most recent visible interval comes from the client.
-- Anchor it to server time. Deduct overlaps from multiple tabs/devices.
CREATE OR REPLACE FUNCTION public.record_audience_visit(p_seconds integer)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  local_end timestamp := date_trunc('second', statement_timestamp() AT TIME ZONE 'Asia/Seoul');
  local_start timestamp;
  member public.profiles%ROWTYPE;
BEGIN
  IF p_seconds IS NULL OR p_seconds NOT BETWEEN 0 AND 35 THEN
    RAISE EXCEPTION 'invalid visible duration' USING ERRCODE='22023';
  END IF;
  SELECT * INTO member FROM public.profiles WHERE id=auth.uid() AND role='user' AND status='active' FOR SHARE;
  IF NOT FOUND THEN RETURN; END IF;
  local_start := local_end - make_interval(secs => p_seconds);
  INSERT INTO audience.member_days(day,member_id,gender,school,visible_seconds,last_end)
  SELECT midnight::date, member.id, member.gender, member.school,
    extract(epoch FROM least(local_end,midnight + interval '1 day') - greatest(local_start,midnight))::int,
    extract(epoch FROM least(local_end-midnight,interval '1 day'))::int
  FROM generate_series(date_trunc('day',local_start),date_trunc('day',local_end),interval '1 day') midnight
  ON CONFLICT(day,member_id) DO UPDATE SET
    visible_seconds=audience.member_days.visible_seconds + least(excluded.visible_seconds,
      greatest(0,excluded.last_end-audience.member_days.last_end)),
    last_end=CASE WHEN excluded.visible_seconds=0 THEN audience.member_days.last_end
                  ELSE greatest(excluded.last_end,audience.member_days.last_end) END;
END $$;

CREATE OR REPLACE FUNCTION public.admin_audience_daily(p_days integer)
RETURNS TABLE(day date,segment text,label text,visitors bigint,mean_seconds numeric,median_seconds numeric)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF NOT public.is_admin(auth.uid()) THEN RAISE EXCEPTION 'administrator required' USING ERRCODE='42501'; END IF;
  IF p_days IS NULL OR p_days NOT IN (7,30,90) THEN RAISE EXCEPTION 'invalid period'; END IF;
  RETURN QUERY WITH members AS (
    SELECT m.day,m.gender,m.school,m.visible_seconds AS seconds
    FROM audience.member_days m WHERE m.day BETWEEN (now() AT TIME ZONE 'Asia/Seoul')::date-p_days+1 AND (now() AT TIME ZONE 'Asia/Seoul')::date
  )
  SELECT m.day,s.segment,s.label,count(*),round(avg(m.seconds)),round(percentile_cont(0.5) WITHIN GROUP (ORDER BY m.seconds)::numeric)
  FROM members m CROSS JOIN LATERAL (VALUES ('all','전체'),('gender',m.gender),('school',m.school)) s(segment,label)
  GROUP BY m.day,s.segment,s.label ORDER BY m.day DESC,s.segment,s.label;
END $$;
REVOKE ALL ON FUNCTION public.record_audience_visit(integer),public.admin_audience_daily(integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.record_audience_visit(integer),public.admin_audience_daily(integer) TO authenticated;

CREATE OR REPLACE FUNCTION audience.erase_on_withdrawal() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  DELETE FROM audience.member_days WHERE member_id=NEW.id;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION audience.erase_on_withdrawal() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS audience_withdrawal ON public.profiles;
CREATE TRIGGER audience_withdrawal AFTER UPDATE OF status ON public.profiles FOR EACH ROW
WHEN (NEW.status='deleted' AND OLD.status IS DISTINCT FROM NEW.status)
EXECUTE FUNCTION audience.erase_on_withdrawal();
NOTIFY pgrst,'reload schema';
