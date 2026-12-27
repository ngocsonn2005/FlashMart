import type { PropsWithChildren } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/features/auth/store/authStore';

export function RequireAuth({ children }: PropsWithChildren) {
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const location = useLocation();

  if (!user || !accessToken) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return <>{children}</>;
}

export function RequireAdmin({ children }: PropsWithChildren) {
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const location = useLocation();

  if (!user || !accessToken) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (user.role !== 'admin') {
    return (
      <div className="mx-auto max-w-xl py-20 text-center">
        <p className="text-xs font-semibold uppercase tracking-widest text-red-600">403 Forbidden</p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">Không có quyền truy cập</h1>
        <p className="mt-2 text-sm text-slate-600">
          Khu vực quản trị chỉ dành cho tài khoản có quyền <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">admin</code>.
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
