import { useEffect, useRef } from 'react';
import { useUiDispatch, useUiState } from '../../state/uiContext';
import { NavLinks } from './NavLinks';

// Mobile navigation in a native modal <dialog>: the browser traps focus, makes the page behind it
// inert, closes it on Esc and returns focus to the menu button. State lives in the UI reducer.
export function NavDrawer() {
  const { drawerOpen } = useUiState();
  const dispatch = useUiDispatch();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (drawerOpen && !dialog.open) dialog.showModal();
    if (!drawerOpen && dialog.open) dialog.close();
  }, [drawerOpen]);

  const close = () => dispatch({ type: 'drawer/closed' });

  return (
    <dialog
      ref={ref}
      id="nav-drawer"
      className="drawer"
      aria-label="Site navigation"
      onClose={close}
      // A click on the backdrop lands on the <dialog> itself, not on its content.
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="drawer__head">
        <strong>S3T Pulse</strong>
        <button type="button" className="ghost-button" onClick={close}>
          Close
        </button>
      </div>
      <nav aria-label="Primary">
        <NavLinks onNavigate={close} />
      </nav>
    </dialog>
  );
}
