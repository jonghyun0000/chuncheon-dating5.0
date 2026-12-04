CREATE OR REPLACE FUNCTION public.admin_audience_report(p_from date, p_through date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  report jsonb;
BEGIN
  IF NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'administrator required' USING ERRCODE = '42501';
  END IF;
  IF p_from IS NULL OR p_through IS NULL OR NOT isfinite(p_from) OR NOT isfinite(p_through)
      OR p_from > p_through OR p_through > (now() AT TIME ZONE 'Asia/Seoul')::date
      OR p_from < p_through - 89 THEN
    RAISE EXCEPTION 'select 1 to 90 days through today' USING ERRCODE = '22023';
  END IF;

  WITH observed AS (
    SELECT m.day, m.member_id, m.gender, m.school, m.visible_seconds
    FROM audience.member_days m WHERE m.day BETWEEN p_from AND p_through
  ), members AS (
    SELECT DISTINCT ON (m.member_id) m.member_id, m.gender, m.school,
      sum(m.visible_seconds) OVER (PARTITION BY m.member_id) AS seconds
    FROM observed m
    ORDER BY m.member_id, m.day DESC
  ), daily AS (
    SELECT day, count(*) AS visitors, round(avg(visible_seconds)) AS mean_seconds,
      round((percentile_cont(0.5) WITHIN GROUP (ORDER BY visible_seconds))::numeric) AS median_seconds
    FROM observed GROUP BY day
  ), segments AS (
    SELECT category, label, count(*) AS n
    FROM members m
    CROSS JOIN LATERAL (VALUES ('gender', m.gender), ('school', m.school)) s(category, label)
    GROUP BY category, label
  )
  SELECT jsonb_build_object(
    'visitors', count(*), 'mean_seconds', round(avg(seconds)),
    'median_seconds', round((percentile_cont(0.5) WITHIN GROUP (ORDER BY seconds))::numeric),
    'generated_at', now(),
    'daily', (SELECT coalesce(jsonb_agg(to_jsonb(d) ORDER BY day), '[]'::jsonb) FROM daily d),
    'segments', (SELECT coalesce(jsonb_agg(jsonb_build_object('category',category,'label',label,'visitors',n)
        ORDER BY category, n DESC, label), '[]'::jsonb) FROM segments)
  ) INTO report FROM members;
  RETURN report;
END $$;
REVOKE ALL ON FUNCTION public.admin_audience_report(date, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_audience_report(date, date) TO authenticated;
NOTIFY pgrst, 'reload schema';
