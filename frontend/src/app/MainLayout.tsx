import { useEffect, useState, type FormEvent } from 'react';
import { Link, NavLink, Outlet, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Flame,
  LogOut,
  Package,
  Search,
  ShieldCheck,
  ShoppingBag,
  Truck,
  User,
  Zap,
} from 'lucide-react';
import { authApi } from '@/features/auth/api/authApi';
import { useAuthStore } from '@/features/auth/store/authStore';
import { CartDrawer } from '@/features/cart/components/CartDrawer';
import { selectCartCount, useCartStore } from '@/features/cart/store/cartStore';

export function MainLayout() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const user = useAuthStore((s) => s.user);
  const refreshToken = useAuthStore((s) => s.refreshToken);
  const clearSession = useAuthStore((s) => s.clearSession);

  const items = useCartStore((s) => s.items);
  const openDrawer = useCartStore((s) => s.openDrawer);
  const cartCount = selectCartCount(items);

  const [headerQuery, setHeaderQuery] = useState<string>(searchParams.get('search') ?? '');

  useEffect(() => {
    setHeaderQuery(searchParams.get('search') ?? '');
  }, [searchParams]);

  const handleHeaderSearch = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = headerQuery.trim();
    if (trimmed) {
      navigate(`/?search=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/');
    }
  };

  const handleLogout = async () => {
    try {
      if (useAuthStore.getState().accessToken) {
        await authApi.logout(refreshToken);
      }
    } catch {
      // Clear local session regardless of network outcome
    } finally {
      clearSession();
      navigate('/login');
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F5F7] text-[#1D1D1F]">
      {/* Top reassurance strip */}
      <div className="border-b border-neutral-200 bg-[#1D1D1F] text-white">
        <div className="mx-auto flex h-8 max-w-7xl items-center justify-between px-4 text-[11px] font-medium sm:px-6">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5 text-neutral-200">
              <Truck className="h-3.5 w-3.5 text-[#EE4D2D]" />
              Giao nhanh 2H toàn quốc · Miễn phí vận chuyển
            </span>
            <span className="hidden text-neutral-400 md:inline">
              Giữ kho nguyên tử 15 phút · Bảo hành chính hãng 12 tháng
            </span>
          </div>
          <Link
            to="/flash-sale"
            className="inline-flex items-center gap-1 font-semibold text-[#FF6B4A] hover:underline"
          >
            <Flame className="h-3.5 w-3.5" />
            Săn Flash Sale hôm nay
          </Link>
        </div>
      </div>

      {/* Main sticky header */}
      <header className="sticky top-0 z-40 border-b border-neutral-200/90 bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:gap-6 sm:px-6">
          {/* Brand */}
          <Link to="/" className="flex shrink-0 items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#D70018] text-white">
              <Zap className="h-5 w-5 fill-current" />
            </span>
            <div className="leading-none">
              <span className="block text-lg font-extrabold tracking-tight text-[#1D1D1F]">
                FlashMart
              </span>
              <span className="hidden text-[10px] font-semibold uppercase tracking-widest text-neutral-500 sm:block">
                Tech Store
              </span>
            </div>
          </Link>

          {/* Wide center search bar */}
          <form onSubmit={handleHeaderSearch} className="relative flex-1 max-w-2xl">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <input
              type="search"
              value={headerQuery}
              onChange={(e) => setHeaderQuery(e.target.value)}
              placeholder="Bạn cần tìm iPhone 16 Pro Max, MacBook M4, tai nghe Sony..."
              className="h-10 w-full rounded-lg border border-neutral-300 bg-[#F5F5F7] pr-20 pl-10 text-sm text-[#1D1D1F] placeholder:text-neutral-500 outline-none transition focus:border-[#1D1D1F] focus:bg-white"
            />
            <button
              type="submit"
              className="absolute top-1 right-1 bottom-1 rounded-md bg-[#1D1D1F] px-3.5 text-xs font-semibold text-white transition hover:bg-neutral-800"
            >
              Tìm
            </button>
          </form>

          {/* Navigation & Account actions */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <NavLink
              to="/flash-sale"
              className={({ isActive }) =>
                `hidden items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition lg:inline-flex ${
                  isActive
                    ? 'bg-[#D70018] text-white'
                    : 'bg-red-50 text-[#D70018] hover:bg-red-100'
                }`
              }
            >
              <Flame className="h-3.5 w-3.5" />
              Flash Sale
            </NavLink>

            {user && (
              <NavLink
                to="/orders"
                className={({ isActive }) =>
                  `hidden items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition md:inline-flex ${
                    isActive
                      ? 'bg-neutral-100 text-[#1D1D1F]'
                      : 'text-neutral-600 hover:bg-neutral-100 hover:text-[#1D1D1F]'
                  }`
                }
              >
                <Package className="h-4 w-4" />
                Đơn hàng
              </NavLink>
            )}

            {user?.role === 'admin' && (
              <NavLink
                to="/admin"
                className={({ isActive }) =>
                  `hidden items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-bold transition md:inline-flex ${
                    isActive
                      ? 'bg-[#1D1D1F] text-white'
                      : 'border border-neutral-200 text-[#1D1D1F] hover:bg-neutral-100'
                  }`
                }
              >
                <ShieldCheck className="h-4 w-4 text-[#D70018]" />
                Admin
              </NavLink>
            )}

            {/* Cart button with red badge */}
            <button
              type="button"
              onClick={openDrawer}
              className="relative inline-flex h-10 items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3 text-xs font-semibold text-[#1D1D1F] transition hover:border-neutral-400 hover:bg-neutral-50"
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="hidden sm:inline">Giỏ hàng</span>
              {cartCount > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#D70018] px-1.5 text-[11px] font-bold text-white tabular-nums">
                  {cartCount}
                </span>
              )}
            </button>

            {/* Account section */}
            {user ? (
              <div className="flex items-center gap-1.5">
                <Link
                  to="/orders"
                  className="hidden h-10 items-center gap-2 rounded-lg border border-neutral-200 bg-[#F5F5F7] px-3 text-xs font-semibold text-[#1D1D1F] hover:bg-neutral-200/70 xl:inline-flex"
                >
                  <User className="h-3.5 w-3.5 text-neutral-600" />
                  <span className="max-w-28 truncate">{user.fullName}</span>
                  {user.role === 'admin' && (
                    <span className="rounded bg-[#D70018] px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
                      Admin
                    </span>
                  )}
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex h-10 items-center gap-1 rounded-lg border border-neutral-200 px-2.5 text-xs font-semibold text-neutral-600 hover:bg-neutral-100 hover:text-[#1D1D1F]"
                  title="Đăng xuất"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#1D1D1F] px-3.5 text-xs font-semibold text-white transition hover:bg-neutral-800"
              >
                <User className="h-3.5 w-3.5" />
                <span>Đăng nhập</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <Outlet />
      </main>

      <footer className="mt-12 border-t border-neutral-200 bg-white py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 sm:flex-row sm:items-center sm:px-6">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded bg-[#D70018] text-white">
                <Zap className="h-3.5 w-3.5 fill-current" />
              </span>
              <span className="text-sm font-extrabold tracking-tight text-[#1D1D1F]">
                FlashMart Official Store
              </span>
            </div>
            <p className="mt-1 text-xs text-neutral-500">
              High-Concurrency E-Commerce &amp; Flash Sale Platform — Chính hãng, giữ kho nguyên tử.
            </p>
          </div>
          <p className="text-xs text-neutral-500">
            ASP.NET Core 9 · PostgreSQL 17 · Redis Lua · RabbitMQ Outbox
          </p>
        </div>
      </footer>

      <CartDrawer />
    </div>
  );
}
