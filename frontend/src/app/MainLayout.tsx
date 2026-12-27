import { useEffect, useState, type FormEvent } from 'react';
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';
import {
  Cpu,
  Flame,
  LayoutGrid,
  LogOut,
  Menu,
  Package,
  Search,
  ShieldCheck,
  ShoppingBag,
  Truck,
  User,
  X,
  Zap,
} from 'lucide-react';
import { authApi } from '@/features/auth/api/authApi';
import { useAuthStore } from '@/features/auth/store/authStore';
import { CartDrawer } from '@/features/cart/components/CartDrawer';
import { selectCartCount, useCartStore } from '@/features/cart/store/cartStore';

export function MainLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const user = useAuthStore((s) => s.user);
  const refreshToken = useAuthStore((s) => s.refreshToken);
  const clearSession = useAuthStore((s) => s.clearSession);

  const items = useCartStore((s) => s.items);
  const openDrawer = useCartStore((s) => s.openDrawer);
  const cartCount = selectCartCount(items);

  const [headerQuery, setHeaderQuery] = useState<string>(searchParams.get('search') ?? '');
  const [isMobileNavOpen, setIsMobileNavOpen] = useState<boolean>(false);

  useEffect(() => {
    setHeaderQuery(searchParams.get('search') ?? '');
  }, [searchParams]);

  useEffect(() => {
    setIsMobileNavOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!isMobileNavOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsMobileNavOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileNavOpen]);

  const handleHeaderSearch = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsMobileNavOpen(false);
    const trimmed = headerQuery.trim();
    if (trimmed) {
      navigate(`/?search=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/');
    }
  };

  const handleLogout = async () => {
    setIsMobileNavOpen(false);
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
      {/* Skip-to-content link for keyboard navigation */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:inline-flex focus:min-h-[44px] focus:items-center focus:rounded-xl focus:bg-[#1D1D1F] focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Chuyển đến nội dung chính
      </a>

      {/* Top operational reassurance strip */}
      <div className="border-b border-neutral-800 bg-[#1D1D1F] text-white">
        <div className="mx-auto flex min-h-9 max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-1.5 text-xs font-medium sm:px-6">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5 text-neutral-100">
              <Truck className="h-3.5 w-3.5 shrink-0 text-[#EE4D2D]" aria-hidden="true" />
              <span>Giao nhanh 2H · Miễn phí vận chuyển đơn từ 2.000.000 ₫</span>
            </span>
            <span className="hidden text-neutral-400 md:inline">
              Giữ kho nguyên tử 15 phút · Bảo hành chính hãng 12 tháng
            </span>
          </div>
          <span className="hidden items-center gap-1.5 font-mono text-[11px] text-neutral-300 lg:inline-flex">
            <Cpu className="h-3.5 w-3.5 text-[#EE4D2D]" aria-hidden="true" />
            <span>Redis Lua Lock &lt; 5ms</span>
          </span>
        </div>
      </div>

      {/* Main sticky flagship header */}
      <header className="sticky top-0 z-40 border-b border-neutral-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2.5 py-2.5 md:flex-nowrap md:gap-4 md:py-3">
            {/* Brand Mark */}
            <Link
              to="/"
              className="inline-flex min-h-[44px] shrink-0 items-center gap-2.5 rounded-xl pr-1"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#D70018] text-white shadow-xs">
                <Zap className="h-5 w-5 fill-current" aria-hidden="true" />
              </span>
              <span className="leading-none">
                <span className="block text-lg font-extrabold tracking-tight text-[#1D1D1F]">
                  FlashMart
                </span>
                <span className="mt-0.5 block text-[10px] font-semibold uppercase tracking-widest text-neutral-500">
                  Official Tech
                </span>
              </span>
            </Link>

            {/* Wide responsive search bar (Row 2 on <md, Center Row 1 on md+) */}
            <form
              role="search"
              onSubmit={handleHeaderSearch}
              className="order-3 flex w-full items-center gap-2 md:order-2 md:w-auto md:max-w-xl md:flex-1"
            >
              <div className="flex h-11 min-w-0 flex-1 items-center rounded-xl border border-neutral-300 bg-[#F5F5F7] transition-colors focus-within:border-[#1D1D1F] focus-within:bg-white">
                <label
                  htmlFor="header-search-input"
                  className="flex h-full shrink-0 cursor-pointer items-center gap-1.5 pl-3.5 pr-2 text-xs font-semibold text-neutral-600 select-none"
                >
                  <Search className="h-4 w-4 text-neutral-500" aria-hidden="true" />
                  <span>Tìm</span>
                </label>
                <span className="h-4 w-px shrink-0 bg-neutral-300" aria-hidden="true" />
                <input
                  id="header-search-input"
                  type="search"
                  value={headerQuery}
                  onChange={(e) => setHeaderQuery(e.target.value)}
                  placeholder="iPhone 16 Pro Max, MacBook M4, Sony..."
                  className="h-full min-w-0 flex-1 bg-transparent px-2.5 text-sm text-[#1D1D1F] placeholder:text-neutral-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="fm-btn inline-flex h-11 shrink-0 items-center justify-center rounded-xl bg-[#1D1D1F] px-4 text-xs font-semibold text-white hover:bg-neutral-800"
              >
                Tìm kiếm
              </button>
            </form>

            {/* Desktop Navigation + Cart + Account + Mobile Drawer Trigger */}
            <div className="order-2 flex shrink-0 items-center gap-2 md:order-3">
              <nav aria-label="Điều hướng chính" className="hidden items-center gap-1.5 lg:flex">
                <NavLink
                  to="/"
                  end
                  className={({ isActive }) =>
                    `fm-btn inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold ${
                      isActive
                        ? 'bg-[#1D1D1F] text-white'
                        : 'text-neutral-700 hover:bg-[#F5F5F7] hover:text-[#1D1D1F]'
                    }`
                  }
                >
                  <LayoutGrid className="h-4 w-4" aria-hidden="true" />
                  <span>Sản phẩm</span>
                </NavLink>

                <NavLink
                  to="/flash-sale"
                  className={({ isActive }) =>
                    `fm-btn inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold ${
                      isActive
                        ? 'bg-[#D70018] text-white shadow-xs'
                        : 'border border-[#FAD2D6] bg-[#FFF5F5] text-[#D70018] hover:bg-[#FFE8EA]'
                    }`
                  }
                >
                  <Flame className="h-4 w-4" aria-hidden="true" />
                  <span>Flash Sale</span>
                </NavLink>

                <NavLink
                  to="/orders"
                  className={({ isActive }) =>
                    `fm-btn inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold ${
                      isActive
                        ? 'bg-[#1D1D1F] text-white'
                        : 'text-neutral-700 hover:bg-[#F5F5F7] hover:text-[#1D1D1F]'
                    }`
                  }
                >
                  <Package className="h-4 w-4" aria-hidden="true" />
                  <span>Đơn hàng</span>
                </NavLink>

                {user?.role === 'admin' && (
                  <NavLink
                    to="/admin"
                    className={({ isActive }) =>
                      `fm-btn inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold ${
                        isActive
                          ? 'bg-[#1D1D1F] text-white'
                          : 'border border-neutral-300 bg-white text-[#1D1D1F] hover:bg-[#F5F5F7]'
                      }`
                    }
                  >
                    <ShieldCheck className="h-4 w-4 text-[#D70018]" aria-hidden="true" />
                    <span>Admin</span>
                  </NavLink>
                )}
              </nav>

              {/* Cart Drawer Trigger (44px+ target) */}
              <button
                type="button"
                onClick={openDrawer}
                aria-label={
                  cartCount > 0 ? `Mở giỏ hàng (${cartCount} sản phẩm)` : 'Mở giỏ hàng'
                }
                className="fm-btn relative inline-flex h-11 min-w-[44px] items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-3 text-xs font-semibold text-[#1D1D1F] hover:border-neutral-400 hover:bg-[#F5F5F7]"
              >
                <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Giỏ hàng</span>
                {cartCount > 0 && (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#D70018] px-1.5 text-[11px] font-bold text-white tabular-nums">
                    {cartCount}
                  </span>
                )}
              </button>

              {/* Desktop Account Controls */}
              {user ? (
                <div className="hidden items-center gap-2 lg:flex">
                  <Link
                    to="/orders"
                    className="fm-btn hidden h-11 items-center gap-2 rounded-xl border border-neutral-200 bg-[#F5F5F7] px-3 text-xs font-semibold text-[#1D1D1F] hover:bg-neutral-200/70 xl:inline-flex"
                  >
                    <User className="h-4 w-4 text-neutral-600" aria-hidden="true" />
                    <span className="max-w-28 truncate">{user.fullName}</span>
                    {user.role === 'admin' && (
                      <span className="rounded-md bg-[#D70018] px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
                        Admin
                      </span>
                    )}
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="fm-btn inline-flex h-11 w-11 items-center justify-center rounded-xl border border-neutral-300 bg-white text-neutral-700 hover:bg-[#F5F5F7] hover:text-[#1D1D1F]"
                    aria-label="Đăng xuất tài khoản"
                    title="Đăng xuất"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <Link
                  to="/login"
                  className="fm-btn hidden h-11 items-center gap-1.5 rounded-xl bg-[#1D1D1F] px-4 text-xs font-semibold text-white hover:bg-neutral-800 lg:inline-flex"
                >
                  <User className="h-4 w-4" aria-hidden="true" />
                  <span>Đăng nhập</span>
                </Link>
              )}

              {/* Mobile Navigation Menu Button (44x44px tap target, announces expanded state) */}
              <button
                type="button"
                onClick={() => setIsMobileNavOpen((prev) => !prev)}
                aria-expanded={isMobileNavOpen}
                aria-controls="mobile-navigation-drawer"
                aria-label={isMobileNavOpen ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
                className="fm-btn inline-flex h-11 w-11 items-center justify-center rounded-xl border border-neutral-300 bg-white text-[#1D1D1F] hover:bg-[#F5F5F7] lg:hidden"
              >
                {isMobileNavOpen ? (
                  <X className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Menu className="h-5 w-5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Navigation Drawer Panel (<lg, accessible at 390px and 320px) */}
        {isMobileNavOpen && (
          <div
            id="mobile-navigation-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Menu điều hướng di động"
            className="border-t border-neutral-200 bg-white lg:hidden"
          >
            <nav
              aria-label="Điều hướng di động"
              className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-4 sm:px-6"
            >
              <NavLink
                to="/"
                end
                onClick={() => setIsMobileNavOpen(false)}
                className={({ isActive }) =>
                  `flex min-h-[48px] items-center justify-between rounded-xl px-4 text-sm font-semibold ${
                    isActive
                      ? 'bg-[#1D1D1F] text-white'
                      : 'bg-[#F5F5F7] text-[#1D1D1F] hover:bg-neutral-200/70'
                  }`
                }
              >
                <span className="inline-flex items-center gap-3">
                  <LayoutGrid className="h-4 w-4" aria-hidden="true" />
                  <span>Sản phẩm chính hãng</span>
                </span>
              </NavLink>

              <NavLink
                to="/flash-sale"
                onClick={() => setIsMobileNavOpen(false)}
                className={({ isActive }) =>
                  `flex min-h-[48px] items-center justify-between rounded-xl px-4 text-sm font-bold ${
                    isActive
                      ? 'bg-[#D70018] text-white'
                      : 'border border-[#FAD2D6] bg-[#FFF5F5] text-[#D70018]'
                  }`
                }
              >
                <span className="inline-flex items-center gap-3">
                  <Flame className="h-4 w-4" aria-hidden="true" />
                  <span>Đấu trường Flash Sale</span>
                </span>
                <span className="rounded-full bg-[#D70018] px-2 py-0.5 text-[11px] font-bold text-white">
                  LIVE
                </span>
              </NavLink>

              <NavLink
                to="/orders"
                onClick={() => setIsMobileNavOpen(false)}
                className={({ isActive }) =>
                  `flex min-h-[48px] items-center justify-between rounded-xl px-4 text-sm font-semibold ${
                    isActive
                      ? 'bg-[#1D1D1F] text-white'
                      : 'bg-[#F5F5F7] text-[#1D1D1F] hover:bg-neutral-200/70'
                  }`
                }
              >
                <span className="inline-flex items-center gap-3">
                  <Package className="h-4 w-4" aria-hidden="true" />
                  <span>Đơn hàng của tôi</span>
                </span>
              </NavLink>

              <button
                type="button"
                onClick={() => {
                  setIsMobileNavOpen(false);
                  openDrawer();
                }}
                className="flex min-h-[48px] w-full items-center justify-between rounded-xl bg-[#F5F5F7] px-4 text-left text-sm font-semibold text-[#1D1D1F] hover:bg-neutral-200/70"
              >
                <span className="inline-flex items-center gap-3">
                  <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                  <span>Giỏ hàng</span>
                </span>
                <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-[#1D1D1F] px-2 text-xs font-bold text-white tabular-nums">
                  {cartCount}
                </span>
              </button>

              <NavLink
                to="/admin"
                onClick={() => setIsMobileNavOpen(false)}
                className={({ isActive }) =>
                  `flex min-h-[48px] items-center justify-between rounded-xl px-4 text-sm font-semibold ${
                    isActive
                      ? 'bg-[#1D1D1F] text-white'
                      : 'border border-neutral-200 bg-white text-[#1D1D1F] hover:bg-[#F5F5F7]'
                  }`
                }
              >
                <span className="inline-flex items-center gap-3">
                  <ShieldCheck className="h-4 w-4 text-[#D70018]" aria-hidden="true" />
                  <span>Bảng điều khiển Admin</span>
                </span>
                <span className="rounded-md bg-neutral-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-neutral-700">
                  Admin
                </span>
              </NavLink>

              <div className="mt-1 border-t border-neutral-200 pt-3">
                {user ? (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between rounded-xl bg-[#F5F5F7] px-4 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[#1D1D1F]">{user.fullName}</p>
                        <p className="truncate text-xs text-neutral-500">{user.email}</p>
                      </div>
                      <span className="rounded-md bg-[#1D1D1F] px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                        {user.role}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="fm-btn inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-semibold text-[#1D1D1F] hover:bg-[#F5F5F7]"
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      <span>Đăng xuất tài khoản</span>
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      to="/login"
                      onClick={() => setIsMobileNavOpen(false)}
                      className="fm-btn inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#1D1D1F] px-4 text-sm font-semibold text-white"
                    >
                      <User className="h-4 w-4" aria-hidden="true" />
                      <span>Đăng nhập</span>
                    </Link>
                    <Link
                      to="/register"
                      onClick={() => setIsMobileNavOpen(false)}
                      className="fm-btn inline-flex min-h-[48px] items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-semibold text-[#1D1D1F]"
                    >
                      <span>Tạo tài khoản</span>
                    </Link>
                  </div>
                )}
              </div>
            </nav>
          </div>
        )}
      </header>

      {/* Main Content Area */}
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 focus:outline-none sm:px-6 sm:py-8"
      >
        <Outlet />
      </main>

      {/* Multi-Column Flagship Footer */}
      <footer className="mt-16 border-t border-neutral-200 bg-white text-[#1D1D1F]">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
          <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-12 lg:gap-8">
            {/* Column 1: Flagship Brand Identity */}
            <div className="lg:col-span-4">
              <Link to="/" className="inline-flex min-h-[44px] items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#D70018] text-white">
                  <Zap className="h-4 w-4 fill-current" aria-hidden="true" />
                </span>
                <span className="text-base font-extrabold tracking-tight text-[#1D1D1F]">
                  FlashMart Official Store
                </span>
              </Link>
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-neutral-600">
                Hệ thống bán lẻ thiết bị công nghệ chính hãng và đấu trường Flash Sale chịu tải cao
                với cơ chế khóa tồn kho nguyên tử thời gian thực.
              </p>
              <p className="mt-4 text-xs font-medium text-neutral-500">
                Đường Lê Lợi, Quận 1, TP. Hồ Chí Minh
              </p>
            </div>

            {/* Column 2: Customer Support & Store Links */}
            <div className="lg:col-span-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#1D1D1F]">
                Hỗ trợ mua sắm
              </h2>
              <ul className="mt-3 flex flex-col gap-1 text-sm text-neutral-600">
                <li>
                  <Link
                    to="/"
                    className="inline-flex min-h-[44px] items-center hover:text-[#1D1D1F] hover:underline"
                  >
                    Danh mục sản phẩm
                  </Link>
                </li>
                <li>
                  <Link
                    to="/flash-sale"
                    className="inline-flex min-h-[44px] items-center font-semibold text-[#D70018] hover:underline"
                  >
                    Săn Flash Sale hôm nay
                  </Link>
                </li>
                <li>
                  <Link
                    to="/orders"
                    className="inline-flex min-h-[44px] items-center hover:text-[#1D1D1F] hover:underline"
                  >
                    Tra cứu đơn hàng
                  </Link>
                </li>
                <li>
                  <Link
                    to="/checkout"
                    className="inline-flex min-h-[44px] items-center hover:text-[#1D1D1F] hover:underline"
                  >
                    Thanh toán &amp; Giữ kho
                  </Link>
                </li>
              </ul>
            </div>

            {/* Column 3: High-Concurrency Architecture Highlights */}
            <div className="lg:col-span-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#1D1D1F]">
                Kiến trúc hệ thống
              </h2>
              <ul className="mt-4 space-y-2.5 text-xs text-neutral-600">
                <li className="flex items-start gap-2">
                  <span
                    className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D70018]"
                    aria-hidden="true"
                  />
                  <span>
                    <strong className="font-semibold text-[#1D1D1F]">Redis Lua Atomic:</strong>{' '}
                    Khóa suất Flash Sale nguyên tử dưới 5ms, chống bán vượt tồn kho.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span
                    className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#1D1D1F]"
                    aria-hidden="true"
                  />
                  <span>
                    <strong className="font-semibold text-[#1D1D1F]">RabbitMQ Outbox:</strong> Tiếp
                    nhận đơn 202 Accepted bất đồng bộ, chịu tải đột biến.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span
                    className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#1D1D1F]"
                    aria-hidden="true"
                  />
                  <span>
                    <strong className="font-semibold text-[#1D1D1F]">
                      ASP.NET Core 9 &amp; PostgreSQL 17:
                    </strong>{' '}
                    Optimistic Concurrency &amp; Idempotency-Key.
                  </span>
                </li>
              </ul>
              <Link
                to="/admin"
                className="mt-3 inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-[#1D1D1F] hover:underline"
              >
                <ShieldCheck className="h-4 w-4 text-[#D70018]" aria-hidden="true" />
                <span>Mở bảng điều khiển Admin</span>
              </Link>
            </div>

            {/* Column 4: Store Policies & Guarantees */}
            <div className="lg:col-span-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#1D1D1F]">
                Chính sách &amp; Cam kết
              </h2>
              <ul className="mt-4 space-y-2.5 text-xs text-neutral-600">
                <li className="flex items-start gap-2">
                  <span
                    className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600"
                    aria-hidden="true"
                  />
                  <span>Bảo hành phần cứng chính hãng 12 tháng toàn quốc.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span
                    className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600"
                    aria-hidden="true"
                  />
                  <span>1 đổi 1 trong 30 ngày đầu nếu phát sinh lỗi nhà sản xuất.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span
                    className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600"
                    aria-hidden="true"
                  />
                  <span>Giữ chỗ tồn kho tự động 15 phút, tự hoàn kho khi hết hạn.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span
                    className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600"
                    aria-hidden="true"
                  />
                  <span>Miễn phí vận chuyển nhanh 2H cho đơn từ 2.000.000 ₫.</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Bottom Legal & Single-Line Photo License Credit (tasteskill Rule 1) */}
          <div className="mt-10 flex flex-col items-start justify-between gap-2 border-t border-neutral-200 pt-6 text-xs text-neutral-500 sm:flex-row sm:items-center">
            <p>© 2026 FlashMart. Hệ thống thương mại điện tử &amp; Flash Sale chịu tải cao.</p>
            <p>
              Ảnh minh họa sản phẩm sử dụng theo giấy phép Unsplash License (images.unsplash.com).
            </p>
          </div>
        </div>
      </footer>

      <CartDrawer />
    </div>
  );
}
