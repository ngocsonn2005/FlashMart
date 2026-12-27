import { AppProviders } from '@/app/providers';
import { AppRouter } from '@/app/router';
import { AuthBootstrap } from '@/features/auth/components/AuthBootstrap';

export function App() {
  return (
    <AppProviders>
      <AuthBootstrap />
      <AppRouter />
    </AppProviders>
  );
}
