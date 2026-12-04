export type AudienceReport = {
  visitors: number;
  mean_seconds: number | null;
  median_seconds: number | null;
  generated_at: string;
  daily: { day: string; visitors: number; mean_seconds: number; median_seconds: number }[];
  segments: { category: 'gender' | 'school'; label: string; visitors: number }[];
};

export function duration(seconds: number | null) {
  if (seconds === null) return '—';
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds % 3600 / 60);
  return (hours ? hours + '시간 ' : '') + minutes + '분 ' + seconds % 60 + '초';
}
