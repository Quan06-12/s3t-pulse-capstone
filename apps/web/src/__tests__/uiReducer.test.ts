import { describe, expect, it } from 'vitest';
import { initialUiState, parseTheme, uiReducer } from '../state/uiReducer';

describe('uiReducer', () => {
  it('toggles and sets the theme', () => {
    const light = uiReducer(initialUiState, { type: 'theme/toggled' });
    expect(light.theme).toBe('light');
    expect(uiReducer(light, { type: 'theme/toggled' }).theme).toBe('dark');
    expect(uiReducer(light, { type: 'theme/set', theme: 'dark' }).theme).toBe('dark');
  });

  it('returns the same object when nothing changes (no needless re-render)', () => {
    expect(uiReducer(initialUiState, { type: 'theme/set', theme: 'dark' })).toBe(initialUiState);
    expect(uiReducer(initialUiState, { type: 'drawer/closed' })).toBe(initialUiState);
    const open = uiReducer(initialUiState, { type: 'drawer/opened' });
    expect(uiReducer(open, { type: 'drawer/opened' })).toBe(open);
  });

  it('opens and closes the drawer', () => {
    const open = uiReducer(initialUiState, { type: 'drawer/opened' });
    expect(open.drawerOpen).toBe(true);
    expect(uiReducer(open, { type: 'drawer/closed' }).drawerOpen).toBe(false);
  });

  it('trims announcements and never mutates the previous state', () => {
    const frozen = Object.freeze({ ...initialUiState });
    const next = uiReducer(frozen, { type: 'announce', message: '  Page loaded  ' });
    expect(next.announcement).toBe('Page loaded');
    expect(frozen.announcement).toBe('');
  });

  it('accepts only known themes from storage', () => {
    expect(parseTheme('light')).toBe('light');
    expect(parseTheme('dark')).toBe('dark');
    expect(parseTheme('neon')).toBeNull();
    expect(parseTheme(null)).toBeNull();
  });
});
