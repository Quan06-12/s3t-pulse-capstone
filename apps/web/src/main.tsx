import './zodConfig'; // must stay the first import (see the file)
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { initMonitoring, reportError } from './lib/monitoring';

// React 19 root (no legacy ReactDOM.render).
const container = document.getElementById('root');
if (!container) throw new Error('Root container #root is missing in index.html');

// React 19 root error hooks: anything no error boundary caught still reaches Sentry.
createRoot(container, {
  onUncaughtError: (error, info) => {
    console.error(error); // keep React's default console output
    reportError(error, { boundary: 'root', componentStack: info.componentStack });
  },
  onRecoverableError: (error) => reportError(error, { boundary: 'recoverable' }),
}).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Sentry loads after the first paint (see lib/monitoring.ts), so it never delays LCP.
if (document.readyState === 'complete') initMonitoring();
else window.addEventListener('load', () => initMonitoring(), { once: true });
