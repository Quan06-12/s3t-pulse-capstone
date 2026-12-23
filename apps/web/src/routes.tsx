import type { ComponentType } from 'react';
import { createBrowserRouter } from 'react-router';
import { AppShell } from './components/layout/AppShell';
import { RouteError } from './components/layout/RouteError';
import HomePage from './pages/HomePage';

// React Router v7 data router. Home loads with the shell; the other pages are code-split
// (`lazy`), so the first visit downloads only what the landing page needs.
const page = (load: () => Promise<{ default: ComponentType }>) => async () => ({ Component: (await load()).default });

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    // Last resort if the shell itself fails; page errors are caught one level down, inside the shell.
    errorElement: <RouteError />,
    children: [
      {
        errorElement: <RouteError />,
        children: [
          { index: true, element: <HomePage /> },
          { path: 'reels', lazy: page(() => import('./pages/ReelsPage')) },
          { path: 'dossier/:id', lazy: page(() => import('./pages/DossierPage')) },
          { path: 'tracker', lazy: page(() => import('./pages/TrackerPage')) },
          { path: 'agent', lazy: page(() => import('./pages/AgentPage')) },
          { path: '*', lazy: page(() => import('./pages/NotFoundPage')) },
        ],
      },
    ],
  },
]);
