import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';
import { isTypingTarget, matchSequence, type KeyPress } from '../lib/hotkeys';

export const GO_TO_ROUTES = { h: '/', r: '/reels', t: '/tracker' } as const;

// Registers the "g h / g r / g t" shortcuts for the whole app (listed in the footer for discoverability).
export function useGoToHotkeys(): void {
  const navigate = useNavigate();
  const last = useRef<KeyPress | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || isTypingTarget(e.target)) return;
      const press = { key: e.key, time: e.timeStamp };
      const route = matchSequence(last.current, press, GO_TO_ROUTES);
      last.current = route ? null : press;
      if (route) {
        e.preventDefault();
        void navigate(route);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate]);
}
