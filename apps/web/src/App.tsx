import { RouterProvider } from 'react-router';
import { router } from './routes';
import { AuthProvider } from './state/AuthProvider';
import { UiProvider } from './state/UiProvider';
import './styles/global.css';
import './styles/shell.css';

// Providers wrap the router so every route (and the shell) can read UI and auth state.
export default function App() {
  return (
    <UiProvider>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </UiProvider>
  );
}