import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import VisitTracker from './VisitTracker';

const { rpc, auth } = vi.hoisted(() => ({ rpc: vi.fn(), auth: vi.fn() }));
vi.mock('@/lib/supabaseClient', () => ({ supabase: { rpc } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: auth }));
let visibility: DocumentVisibilityState;
beforeEach(() => {
  vi.useFakeTimers();
  visibility = 'visible';
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
  auth.mockReturnValue({ profile: { id:'member', role:'user', status:'active' } });
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); vi.clearAllMocks(); });
it('records a short visible visit and excludes time while the tab is hidden', () => {
  render(<VisitTracker />);
  act(() => {
    vi.advanceTimersByTime(4000);
    visibility = 'hidden';
    document.dispatchEvent(new Event('visibilitychange'));
    vi.advanceTimersByTime(120000);
    visibility = 'visible';
    document.dispatchEvent(new Event('visibilitychange'));
    vi.advanceTimersByTime(7000);
    window.dispatchEvent(new Event('pagehide'));
  });
  expect(rpc.mock.calls.map(call => call[1].p_seconds)).toEqual([0,4,0,7]);
});
it('does not collect administrator visits', () => {
  auth.mockReturnValue({ profile: { id:'admin', role:'admin', status:'active' } });
  render(<VisitTracker />);
  act(() => { vi.advanceTimersByTime(60000); });
  expect(rpc).not.toHaveBeenCalled();
});
