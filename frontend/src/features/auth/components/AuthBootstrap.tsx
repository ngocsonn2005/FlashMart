import { useEffect, useRef } from 'react';
import { authApi } from '@/features/auth/api/authApi';
import { useAuthStore } from '@/features/auth/store/authStore';

export function AuthBootstrap() {
  const isHydrated = useAuthStore((s) => s.isHydrated);
  const accessToken = useAuthStore((s) => s.accessToken);
  const refreshToken = useAuthStore((s) => s.refreshToken);
  const setUser = useAuthStore((s) => s.setUser);
  const clearSession = useAuthStore((s) => s.clearSession);
  const didRun = useRef(false);

  useEffect(() => {
    if (!isHydrated || didRun.current) {
      return;
    }
    if (!accessToken && !refreshToken) {
      return;
    }

    didRun.current = true;
    authApi
      .me()
      .then((user) => {
        setUser(user);
      })
      .catch(() => {
        clearSession();
      });
  }, [isHydrated, accessToken, refreshToken, setUser, clearSession]);

  return null;
}
