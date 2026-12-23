import { useEffect, useRef } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { useWebMcpTools } from '../../agent/useWebMcpTools';
import { useGoToHotkeys } from '../../hooks/useGoToHotkeys';
import { ConsentDialog } from '../agent/ConsentDialog';
import { useUiDispatch, useUiState } from '../../state/uiContext';
import { NavDrawer } from './NavDrawer';
import { NavLinks } from './NavLinks';
import { ThemeToggle } from './ThemeToggle';

// Accessible application shell (Lab 1): skip link, header/nav/main/footer landmarks, one live
// region, keyboard shortcuts, and focus moved to <main> after every client-side route change.
export function AppShell() {
  const { announcement, drawerOpen } = useUiState();
  const dispatch = useUiDispatch();
  const { pathname } = useLocation();
  const main = useRef<HTMLElement>(null);
  const firstRender = useRef(true);
  useGoToHotkeys();
  useWebMcpTools();

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return; // keep the browser's normal focus on the first page load
    }
    main.current?.focus();
    window.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <div className="shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="site-header">
        <div className="site-header__inner">
          <Link className="brand" to="/">
            <span aria-hidden="true">◉</span> S3T Pulse
          </Link>
          <nav className="nav-inline" aria-label="Primary">
            <NavLinks />
          </nav>
          <ThemeToggle />
          <button
            type="button"
            className="menu-button"
            aria-haspopup="dialog"
            aria-expanded={drawerOpen}
            aria-controls="nav-drawer"
            onClick={() => dispatch({ type: 'drawer/opened' })}
          >
            Menu
          </button>
        </div>
      </header>

      <main id="main" className="main" ref={main} tabIndex={-1}>
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="site-footer__inner">
          <p>
            S3T Pulse · UIT Lab 6 capstone · <Link to="/agent" className="target">
              Agent console
            </Link>
          </p>
          <p>
            Shortcuts: <kbd>g</kbd> <kbd>h</kbd> home · <kbd>g</kbd> <kbd>r</kbd> reels · <kbd>g</kbd> <kbd>t</kbd> tracker
          </p>
        </div>
      </footer>

      <NavDrawer />
      <ConsentDialog />
      <p className="visually-hidden" role="status" aria-live="polite">
        {announcement}
      </p>
    </div>
  );
}
