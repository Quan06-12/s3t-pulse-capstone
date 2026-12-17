// Pure UI reducer (Lab 5 split-context pattern): no side effects, so every transition is
// unit-tested and React can replay it safely in StrictMode.

export type Theme = 'dark' | 'light';

export interface UiState {
  theme: Theme;
  drawerOpen: boolean;
  // Polite screen-reader message for app-level events (route change, live updates).
  announcement: string;
}

export type UiAction =
  | { type: 'theme/toggled' }
  | { type: 'theme/set'; theme: Theme }
  | { type: 'drawer/opened' }
  | { type: 'drawer/closed' }
  | { type: 'announce'; message: string };

export const initialUiState: UiState = { theme: 'dark', drawerOpen: false, announcement: '' };

export function uiReducer(state: UiState, action: UiAction): UiState {
  switch (action.type) {
    case 'theme/toggled':
      return { ...state, theme: state.theme === 'dark' ? 'light' : 'dark' };
    case 'theme/set':
      return state.theme === action.theme ? state : { ...state, theme: action.theme };
    case 'drawer/opened':
      return state.drawerOpen ? state : { ...state, drawerOpen: true };
    case 'drawer/closed':
      return state.drawerOpen ? { ...state, drawerOpen: false } : state;
    case 'announce':
      return { ...state, announcement: action.message.trim() };
  }
}

// Reads a saved theme defensively: storage can be blocked or hold anything.
export function parseTheme(value: unknown): Theme | null {
  return value === 'dark' || value === 'light' ? value : null;
}
