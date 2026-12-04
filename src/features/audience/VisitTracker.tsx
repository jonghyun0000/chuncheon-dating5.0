import { useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/lib/supabaseClient';

export default function VisitTracker() {
  const { profile } = useAuth();
  const member = profile?.status === 'active' && profile.role === 'user' ? profile.id : null;
  useEffect(() => {
    if (!member) return;
    let since: number | null = null;
    const send = (seconds: number) => {
      void Promise.resolve(supabase.rpc('record_audience_visit', { p_seconds: seconds })).catch(() => {});
    };
    const start = () => {
      if (document.visibilityState === 'visible' && since === null) {
        since = performance.now();
        send(0);
      }
    };
    const flush = () => {
      if (since === null) return;
      const now = performance.now();
      const seconds = Math.floor((now - since) / 1000);
      since += seconds * 1000;
      if (seconds > 0 && seconds <= 35) send(seconds);
    };
    const stop = () => { flush(); since = null; };
    const changed = () => document.visibilityState === 'visible' ? start() : stop();
    start();
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') flush(); }, 30000);
    document.addEventListener('visibilitychange', changed);
    window.addEventListener('pagehide', stop);
    window.addEventListener('pageshow', start);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', changed);
      window.removeEventListener('pagehide', stop);
      window.removeEventListener('pageshow', start);
    };
  }, [member]);
  return null;
}
