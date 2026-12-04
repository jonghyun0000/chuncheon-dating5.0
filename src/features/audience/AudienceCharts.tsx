import { useState } from 'react';
import { duration, type AudienceReport } from './report';

const metrics = { visitors: '방문 회원', mean_seconds: '평균 체류시간', median_seconds: '중앙 체류시간' };

export default function AudienceCharts({ report }: { report: AudienceReport }) {
  const [metric, setMetric] = useState<keyof typeof metrics>('visitors');
  const peak = Math.max(1, ...report.daily.map(row => row[metric]));
  return <div className="space-y-4">
    <dl className="grid gap-2 sm:grid-cols-3">
      {Object.entries(metrics).map(([key, label]) => <div key={key} className="rounded-xl bg-sakura-50 p-4">
        <dt className="text-sm text-zinc-600">{label}</dt>
        <dd className="mt-1 text-xl font-bold">{key === 'visitors' ? report.visitors.toLocaleString() + '명' : duration(key === 'mean_seconds' ? report.mean_seconds : report.median_seconds)}</dd>
      </div>)}
    </dl>
    <div className="grid gap-4 sm:grid-cols-2">
      {(['gender', 'school'] as const).map(category => <section className="rounded-xl border p-4" key={category}>
        <h3 className="font-semibold">{category === 'gender' ? '성별 비중' : '학교별 비중'}</h3>
        {report.visitors === 0 && <p className="mt-2 text-sm text-zinc-500">수집된 방문 기록 없음</p>}
        <ul className="mt-3 space-y-3">
          {report.segments.filter(s => s.category === category).map(s => {
            const percent = s.visitors / report.visitors * 100;
            const label = s.label === 'female' ? '여성' : s.label === 'male' ? '남성' : s.label;
            return <li key={s.label}>
              <div className="flex justify-between text-sm"><span>{label}</span><span>{s.visitors}명 · {percent.toFixed(1)}%</span></div>
              <div aria-hidden="true" className="mt-1 h-2 rounded-full bg-zinc-100"><div className="h-full rounded-full bg-sakura-500" style={{width: percent + '%'}} /></div>
            </li>;
          })}
        </ul>
      </section>)}
    </div>
    <section className="rounded-xl border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">일별 추이</h3>
        <select aria-label="일별 추이 지표" className="rounded-lg border p-1 text-sm" value={metric} onChange={e => setMetric(e.target.value as keyof typeof metrics)}>
          {Object.entries(metrics).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      <p className="my-3 text-xs text-zinc-500">방문 기록이 있는 날짜만 표시합니다. 일별 체류시간은 회원당 하루 합계 기준입니다.</p>
      {!report.daily.length ? <p className="text-sm text-zinc-500">표시할 날짜가 없습니다.</p> :
        <ol className="max-h-72 space-y-2 overflow-y-auto">
          {report.daily.map(row => <li key={row.day} className="flex items-center gap-2 text-xs tabular-nums">
            <time dateTime={row.day}>{row.day}</time>
            <div aria-hidden="true" className="h-2 flex-1 rounded-full bg-zinc-100"><div className="h-full rounded-full bg-sakura-500" style={{width: row[metric] / peak * 100 + '%'}} /></div>
            <span className="min-w-16 text-right">{metric === 'visitors' ? row.visitors + '명' : duration(row[metric])}</span>
          </li>)}
        </ol>}
    </section>
  </div>;
}
