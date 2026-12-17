import { createContext, useContext, type Dispatch } from 'react';
import type { UiAction, UiState } from './uiReducer';

// Split context: components that only dispatch (buttons) subscribe to the dispatch context,
// which never changes, so a theme or drawer change does not re-render them.
export const UiStateContext = createContext<UiState | null>(null);
export const UiDispatchContext = createContext<Dispatch<UiAction> | null>(null);

export function useUiState(): UiState {
  const state = useContext(UiStateContext);
  if (!state) throw new Error('useUiState must be used inside <UiProvider>');
  return state;
}

export function useUiDispatch(): Dispatch<UiAction> {
  const dispatch = useContext(UiDispatchContext);
  if (!dispatch) throw new Error('useUiDispatch must be used inside <UiProvider>');
  return dispatch;
}
