import { RouterProvider } from 'react-router';
import { router } from './routes';
import { UiProvider } from './state/UiProvider';
import './styles/global.css';
import './styles/shell.css';

// Providers wrap the router so every route (and the shell) can read UI state.
export default function App() {
  return (
    <UiProvider>
      <RouterProvider router={router} />
    </UiProvider>
  );
}
