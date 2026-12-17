import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';

// React 19 root (no legacy ReactDOM.render).
const container = document.getElementById('root');
if (!container) throw new Error('Root container #root is missing in index.html');

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
