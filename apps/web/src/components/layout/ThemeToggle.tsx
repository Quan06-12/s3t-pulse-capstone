import { useUiDispatch, useUiState } from '../../state/uiContext';

// Toggle button with aria-pressed (state is announced), text label and a decorative icon.
export function ThemeToggle() {
  const { theme } = useUiState();
  const dispatch = useUiDispatch();
  const light = theme === 'light';
  return (
    <button type="button" className="ghost-button" aria-pressed={light} onClick={() => dispatch({ type: 'theme/toggled' })}>
      <span aria-hidden="true">{light ? '☀' : '☾'}</span> Light theme
    </button>
  );
}
