import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabaseClient';

type Row = { day: string; segment: 'all' | 'gender' | 'school'; label: string; visitors: number; mean_seconds: number; median_seconds: number };
function duration(seconds: number) { return Math.floor(seconds / 60) + '분 ' + seconds % 60 + '초'; }

export default function AdminAudience() {
  const [days, setDays] = useState(7);
  const [segment, setSegment] = useState<Row['segment']>('all');
  const [attempt, setAttempt] = useState(0);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    setRows(null);
    setFailed(false);
    async function load() {
      try {
        const {data,error} = await supabase.rpc('admin_audience_daily', { p_days: days });
        if (error) throw error;
        if (active) setRows(data ?? []);
      } catch { if (active) setFailed(true); }
    }
    void load();
    return () => { active = false; };
  }, [days, attempt]);
  return <section className="card mt-6 space-y-3 p-5" aria-labelledby="audience-title">
    <h2 className="font-display text-lg font-bold" id="audience-title">방문 회원과 체류시간</h2>
    <p className="text-sm text-zinc-600">한국 시간 기준 로그인한 일반 회원을 하루 한 번 셉니다. 체류시간은 화면이 보인 시간을 회원별로 하루 동안 합산한 추정치입니다.</p>
    <div className="flex flex-wrap gap-3">
      <label>기간 <select value={days} onChange={e => setDays(Number(e.target.value))}>{[7,30,90].map(n => <option key={n} value={n}>최근 {n}일</option>)}</select></label>
      <label>분류 <select value={segment} onChange={e => setSegment(e.target.value as Row['segment'])}><option value="all">전체</option><option value="gender">성별</option><option value="school">학교별</option></select></label>
      <button type="button" onClick={() => setAttempt(n => n+1)}>새로고침</button>
    </div>
    {failed ? <p role="status">방문 통계를 불러오지 못했습니다.</p> : rows === null ? <p>집계 조회 중…</p> : !rows.length ? <p>이 기간에는 수집된 방문 기록이 없습니다.</p> :
    <div className="overflow-x-auto"><table className="w-full whitespace-nowrap text-left text-sm">
      <caption className="sr-only">날짜별 방문 인원과 회원당 체류시간</caption>
      <thead><tr>{['날짜','구분','방문 회원','평균 체류','중앙값'].map(h => <th key={h} className="p-2">{h}</th>)}</tr></thead>
      <tbody>{rows.filter(r => r.segment === segment).map(r => <tr className="border-t" key={r.day+r.label}>
        <td className="p-2">{r.day}</td><td>{r.label === 'male' ? '남성' : r.label === 'female' ? '여성' : r.label}</td>
        <td>{r.visitors}명</td><td>{duration(r.mean_seconds)}</td><td>{duration(r.median_seconds)}</td>
      </tr>)}</tbody></table></div>}
    <p className="text-xs text-zinc-500">방문 기록이 있는 날짜만 표시합니다. 오늘은 집계 중이며, 앱 강제 종료나 통신 실패 시 일부 시간이 빠질 수 있습니다. 광고 노출·클릭은 광고 성과에서 확인하세요.</p>
  </section>;
}
