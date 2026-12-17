import { useEffect, useReducer, type ReactNode } from 'react';
import { UiDispatchContext, UiStateContext } from './uiContext';
import { initialUiState, parseTheme, uiReducer, type UiState } from './uiReducer';

const THEME_KEY = 's3t-pulse:theme';

// Storage access can throw (privacy mode, blocked cookies), so it is guarded.
function readSavedTheme(): string | null {
  try {
    return window.localStorage.getItem(THEME_KEY);
  } catch {
    return null;
  }
}

// Saved choice first, then the OS preference.
function initState(base: UiState): UiState {
  const saved = readSavedTheme();
  const prefersLight = window.matchMedia?.('(prefers-color-scheme: light)').matches ?? false;
  return { ...base, theme: parseTheme(saved) ?? (prefersLight ? 'light' : 'dark') };
}

export function UiProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(uiReducer, initialUiState, initState);

  // Theme is applied on <html> so CSS tokens switch everywhere, and remembered per browser.
  useEffect(() => {
    document.documentElement.dataset['theme'] = state.theme;
    document.documentElement.style.colorScheme = state.theme;
    try {
      window.localStorage.setItem(THEME_KEY, state.theme);
    } catch {
      // Storage unavailable: the theme still applies for this visit.
    }
  }, [state.theme]);

  return (
    <UiDispatchContext.Provider value={dispatch}>
      <UiStateContext.Provider value={state}>{children}</UiStateContext.Provider>
    </UiDispatchContext.Provider>
  );
}
