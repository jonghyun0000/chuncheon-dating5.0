import { jsPDF } from 'jspdf';
import fontUrl from './assets/report-ko.ttf?url';

export type AudienceReport = {
  visitors: number;
  mean_seconds: number | null;
  median_seconds: number | null;
  generated_at: string;
  segments: { category: 'gender' | 'school'; label: string; visitors: number }[];
};

function duration(seconds: number | null) {
  if (seconds === null) return '—';
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds % 3600 / 60);
  return (hours ? hours + '시간 ' : '') + minutes + '분 ' + seconds % 60 + '초';
}

export async function saveAdvertiserPdf(report: AudienceReport, from: string, through: string) {
  const response = await fetch(fontUrl);
  if (!response.ok) throw new Error('Report font unavailable');
  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }

  const pdf = new jsPDF({ format: 'a4', unit: 'mm', compress: true, putOnlyUsedFonts: true });
  pdf.addFileToVFS('report-ko.ttf', btoa(binary));
  pdf.addFont('report-ko.ttf', 'Report', 'normal');
  pdf.setFont('Report');
  pdf.setProperties({ title: '춘천과팅 방문 회원 리포트', author: '춘천과팅' });

  function text(value: string, x: number, y: number, size = 11, color = '#25202A', right = false) {
    pdf.setFontSize(size).setTextColor(color).text(value, x, y, { align: right ? 'right' : 'left' });
  }
  const pink = '#B62B60';
  const muted = '#615860';
  const published = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', dateStyle: 'short', timeStyle: 'short' })
    .format(new Date(report.generated_at));

  pdf.setFillColor(pink).rect(0, 0, 210, 3, 'F');
  text('춘천과팅', 16, 20, 15, pink);
  text('광고주용 리포트', 194, 20, 10, muted, true);
  text('방문 회원 리포트', 16, 39, 27);
  text(from + '  ~  ' + through + '   ·   한국 시간', 16, 50, 12, muted);

  pdf.setFillColor('#FCF1F5').roundedRect(16, 61, 178, 42, 3, 3, 'F');
  const metrics = [
    ['방문 회원', report.visitors.toLocaleString('ko-KR') + '명'],
    ['평균 체류시간', duration(report.mean_seconds)],
    ['중앙 체류시간', duration(report.median_seconds)],
  ];
  metrics.forEach(([label, value], i) => {
    const x = 21 + 59 * i;
    text(label, x, 76, 11, muted);
    let size = 18;
    pdf.setFontSize(size);
    while (pdf.getTextWidth(value) > 51) pdf.setFontSize(--size);
    text(value, x, 90, size, pink);
  });

  function breakdown(category: 'gender' | 'school', title: string, x: number) {
    text(title, x, 124, 15);
    const groups = report.segments.filter(row => row.category === category);
    if (!groups.length) text('수집된 방문 기록 없음', x, 137, 11, muted);
    groups.forEach((group, index) => {
      const y = 137 + index * 13;
      const share = group.visitors / report.visitors;
      const label = group.label === 'male' ? '남성' : group.label === 'female' ? '여성' : group.label;
      text(label, x, y);
      text((share * 100).toFixed(1) + '%', x + 80, y, 11, muted, true);
      pdf.setFillColor('#F0EBEF').rect(x, y + 3, 80, 1.7, 'F');
      pdf.setFillColor(pink).rect(x, y + 3, 80 * share, 1.7, 'F');
    });
  }
  breakdown('gender', '성별 비중', 16);
  breakdown('school', '학교별 비중', 114);

  pdf.setDrawColor('#E6DFE3').line(16, 215, 194, 215);
  text('집계 기준', 16, 227, 13);
  const notes = [
    '기간 내 로그인한 일반 회원을 한 명씩 집계했습니다. 관리자 방문은 제외합니다.',
    '체류시간은 화면이 보인 시간의 추정치입니다. 회원별 기간 합계의 평균과 중앙값입니다.',
    '비중은 전체 방문 회원 기준이며, 성별과 학교는 기간 내 마지막 방문일의 정보입니다.',
    '방문 측정은 2026.12.05.부터 시작했습니다. 당일 수치는 발행 시점까지 집계합니다.',
  ];
  notes.forEach((line, i) => text(line, 16, 237 + i * 7, 10, muted));
  text('발행  ' + published + ' KST', 16, 283, 9, muted);
  text('춘천과팅', 194, 283, 10, pink, true);
  pdf.save('춘천과팅_방문리포트_' + from + '_' + through + '.pdf');
}
