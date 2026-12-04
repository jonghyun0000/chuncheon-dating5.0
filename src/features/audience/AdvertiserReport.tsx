import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { supabase } from '@/lib/supabaseClient';
import AudienceCharts from './AudienceCharts';
import type { AudienceReport } from './report';

const koreanDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' });
const dayMs = 86400000;

export default function AdvertiserReport() {
  const today = koreanDate.format(new Date());
  const [from, setFrom] = useState(() => koreanDate.format(new Date(Date.now() - 6 * dayMs)));
  const [through, setThrough] = useState(today);
  const [refresh, setRefresh] = useState(0);
  const [result, setResult] = useState<{ key: string; data: AudienceReport | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const valid = Boolean(from && through && through <= today && from <= through && Date.parse(through) - Date.parse(from) < 90 * dayMs);
  const key = [from, through, refresh].join('/');
  const current = valid && result?.key === key ? result : null;
  const report = current?.data;

  useEffect(() => {
    if (!valid) return;
    let active = true;
    async function load() {
      try {
        const { data, error } = await supabase.rpc('admin_audience_report', { p_from: from, p_through: through });
        if (error || !data) throw new Error('Report unavailable');
        if (active) setResult({ key, data });
      } catch {
        if (active) setResult({ key, data: null });
      }
    }
    void load();
    return () => { active = false; };
  }, [from, through, key, valid]);

  async function download() {
    if (!report || busy) return;
    setBusy(true);
    setMessage('');
    try {
      const { saveAdvertiserPdf } = await import('./advertiserPdf');
      await saveAdvertiserPdf(report, from, through);
      setMessage(report.visitors ? '리포트를 다운로드했습니다.' : '수집된 방문 기록이 없는 기간의 리포트를 다운로드했습니다.');
    } catch {
      setMessage('리포트를 다운로드하지 못했습니다. 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  }

  return <section aria-labelledby="report-title" className="space-y-4">
    <h1 id="report-title" className="font-display text-2xl font-bold">방문 분석</h1>
    <p className="text-sm text-zinc-600">기간 내 로그인한 일반 회원을 한 명씩 셉니다. 평균·중앙 체류시간은 각 회원이 이 기간에 화면을 본 시간의 합계로 계산합니다.</p>
    <div className="card space-y-3 p-4">
      <fieldset disabled={busy} className="flex flex-wrap items-end gap-3" onChange={() => setMessage('')}>
        <label className="text-sm">시작일<input className="input mt-1 block" required type="date" value={from} max={through || today} onChange={e => setFrom(e.target.value)} /></label>
        <label className="text-sm">종료일<input className="input mt-1 block" required type="date" value={through} min={from} max={today} onChange={e => setThrough(e.target.value)} /></label>
        <button className="btn-ghost" type="button" disabled={!valid} onClick={() => {setMessage(''); setRefresh(n => n+1);}}>새로고침</button>
        <button className="btn-primary gap-2" disabled={!report || busy} type="button" onClick={download}><Download size={16} aria-hidden="true" />{busy ? '생성 중…' : 'PDF 다운로드'}</button>
      </fieldset>
      <p className="text-xs text-zinc-500">{valid ? '한국 시간 기준 최대 90일 · 방문 측정 시작 2026.12.05.' : '오늘까지의 날짜 중 시작일과 종료일을 포함해 최대 90일을 선택해 주세요.'}</p>
      {message && <p role="status" className="text-sm">{message}</p>}
    </div>
    {valid && (report ? <AudienceCharts report={report} /> : <p role="status">{current ? '방문 분석을 불러오지 못했습니다. 새로고침해 주세요.' : '방문 분석을 불러오는 중…'}</p>)}
  </section>;
}
