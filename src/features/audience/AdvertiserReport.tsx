import { useState, type FormEvent } from 'react';
import { Download } from 'lucide-react';
import { supabase } from '@/lib/supabaseClient';
import type { AudienceReport } from './advertiserPdf';

const koreanDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' });
const dayMs = 86400000;

export default function AdvertiserReport() {
  const today = koreanDate.format(new Date());
  const [from, setFrom] = useState(() => koreanDate.format(new Date(Date.now() - 6 * dayMs)));
  const [through, setThrough] = useState(today);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const valid = Boolean(from && through && through <= today && from <= through
    && Date.parse(through) - Date.parse(from) < 90 * dayMs);

  async function download(event: FormEvent) {
    event.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    setMessage('');
    try {
      const { data, error } = await supabase.rpc('admin_audience_report', { p_from: from, p_through: through });
      if (error || !data) throw new Error('Report unavailable');
      const report: AudienceReport = data;
      const { saveAdvertiserPdf } = await import('./advertiserPdf');
      await saveAdvertiserPdf(report, from, through);
      setMessage(report.visitors ? '리포트를 다운로드했습니다.' : '수집된 방문 기록이 없는 기간의 리포트를 다운로드했습니다.');
    } catch {
      setMessage('리포트를 다운로드하지 못했습니다. 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  }

  return <section className="card mt-4 space-y-3 p-5" aria-labelledby="report-title">
    <h2 id="report-title" className="font-display text-lg font-bold">광고주용 방문 리포트</h2>
    <p className="text-sm text-zinc-600">기간 내 고유 방문 회원 수, 성별·학교별 비중, 회원당 누적 체류시간을 PDF 한 장으로 받으세요.</p>
    <form onSubmit={download} onChange={() => setMessage('')}>
      <fieldset disabled={busy} className="flex flex-wrap items-end gap-3">
        <label className="text-sm">시작일<input className="input mt-1 block" required type="date" value={from} max={through || today} onChange={e => setFrom(e.target.value)} /></label>
        <label className="text-sm">종료일<input className="input mt-1 block" required type="date" value={through} min={from} max={today} onChange={e => setThrough(e.target.value)} /></label>
        <button className="btn-primary gap-2" disabled={!valid || busy} type="submit"><Download size={16} aria-hidden="true" />{busy ? '생성 중…' : 'PDF 다운로드'}</button>
      </fieldset>
    </form>
    <p className="text-xs text-zinc-500">{valid ? '한국 시간 기준 최대 90일 · 방문 측정 시작 2026.12.05.' : '오늘까지의 날짜 중 시작일과 종료일을 포함해 최대 90일을 선택해 주세요.'}</p>
    {message && <p role="status" className="text-sm">{message}</p>}
  </section>;
}
