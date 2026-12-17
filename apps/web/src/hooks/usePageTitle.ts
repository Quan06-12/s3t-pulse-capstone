import { useEffect } from 'react';
import { useUiDispatch } from '../state/uiContext';

// Sets the tab title and announces the new page to screen readers (an SPA route change is
// otherwise silent). Each page calls it once with its own title.
export function usePageTitle(title: string): void {
  const dispatch = useUiDispatch();
  useEffect(() => {
    document.title = `${title} · S3T Pulse`;
    dispatch({ type: 'announce', message: `${title} page` });
  }, [title, dispatch]);
}
