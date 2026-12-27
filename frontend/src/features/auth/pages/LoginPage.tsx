import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  Store,
  Zap,
} from 'lucide-react';
import { authApi } from '@/features/auth/api/authApi';
import { useAuthStore } from '@/features/auth/store/authStore';
import { extractApiErrorMessage } from '@/shared/utils/format';

interface LocationState {
  from?: string;
}

interface DemoAccountOption {
  id: 'customer' | 'admin';
  title: string;
  roleBadge: string;
  roleTone: string;
  email: string;
  password: string;
  summary: string;
}

const DEMO_ACCOUNTS: readonly DemoAccountOption[] = [
  {
    id: 'customer',
    title: 'Customer Storefront',
    roleBadge: 'Customer',
    roleTone: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    email: 'customer@flashmart.dev',
    password: 'Customer@123456',
    summary: 'Mua sắm, săn suất Flash Sale & thanh toán Mock Pay',
  },
  {
    id: 'admin',
    title: 'Admin Console',
    roleBadge: 'Admin',
    roleTone: 'border-red-200 bg-red-50 text-[#D70018]',
    email: 'admin@flashmart.dev',
    password: 'Admin@123456',
    summary: 'Quản trị SKU, tạo chiến dịch & Warmup Redis Lua',
  },
];

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const setAuth = useAuthStore((s) => s.setAuth);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const from = (location.state as LocationState | null)?.from ?? '/';

  const loginMutation = useMutation({
    mutationFn: authApi.login,
    onSuccess: (data) => {
      setAuth(data);
      navigate(from, { replace: true });
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    loginMutation.mutate({ email: email.trim(), password });
  };

  const applyDemoAccount = (account: DemoAccountOption) => {
    setEmail(account.email);
    setPassword(account.password);
  };

  return (
    <div data-enter className="mx-auto max-w-6xl py-4 sm:py-8">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
        {/* Form Card — First in DOM for natural mobile flow & h1 -> h2 hierarchy */}
        <section className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-xs sm:p-8 lg:col-span-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-bold text-[#D70018]">
            <Zap className="h-3.5 w-3.5 fill-current" />
            <span>FlashMart Identity</span>
          </div>

          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-[#1D1D1F] sm:text-3xl">
            Đăng nhập tài khoản
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-neutral-600">
            Quản lý đơn hàng giữ kho thời gian thực và tham gia săn suất Flash Sale tốc độ cao.
          </p>

          {loginMutation.isError && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#D70018]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span className="font-medium">{extractApiErrorMessage(loginMutation.error)}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-bold uppercase tracking-wider text-[#1D1D1F]"
              >
                Địa chỉ Email
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="customer@flashmart.dev"
                  className="h-11 w-full rounded-xl border border-neutral-300 bg-white pr-4 pl-10 text-sm text-[#1D1D1F] placeholder:text-neutral-400 outline-none transition focus:border-[#1D1D1F] focus:ring-2 focus:ring-[#1D1D1F]/15"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-bold uppercase tracking-wider text-[#1D1D1F]"
              >
                Mật khẩu
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Nhập mật khẩu của bạn"
                  className="h-11 w-full rounded-xl border border-neutral-300 bg-white pr-12 pl-10 text-sm text-[#1D1D1F] placeholder:text-neutral-400 outline-none transition focus:border-[#1D1D1F] focus:ring-2 focus:ring-[#1D1D1F]/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  aria-pressed={showPassword}
                  className="absolute top-0 right-0 flex h-11 w-11 items-center justify-center rounded-r-xl text-neutral-500 transition hover:text-[#1D1D1F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loginMutation.isPending}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#1D1D1F] px-5 text-sm font-bold text-white transition hover:bg-neutral-800 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F] disabled:opacity-50"
            >
              {loginMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Đang xác thực phiên...</span>
                </>
              ) : (
                <>
                  <span>Đăng nhập tài khoản</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          {/* 1-Click Demo Account Cards */}
          <div className="mt-7 border-t border-neutral-200 pt-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-600">
                Tài khoản trải nghiệm nhanh (1-Click Demo)
              </h2>
              <span className="text-[11px] font-medium text-neutral-500">Điền tự động</span>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {DEMO_ACCOUNTS.map((acc) => {
                const isSelected = email.trim().toLowerCase() === acc.email.toLowerCase();
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => applyDemoAccount(acc)}
                    aria-pressed={isSelected}
                    className={`group flex min-h-[88px] flex-col justify-between rounded-xl border p-3.5 text-left transition-all duration-200 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F] ${
                      isSelected
                        ? 'border-[#D70018] bg-red-50/40 ring-1 ring-[#D70018]'
                        : 'border-neutral-200 bg-[#F5F5F7]/70 hover:border-neutral-400 hover:bg-white'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1D1D1F]">
                        {acc.id === 'admin' ? (
                          <ShieldCheck className="h-3.5 w-3.5 text-[#D70018]" />
                        ) : (
                          <Store className="h-3.5 w-3.5 text-[#1D1D1F]" />
                        )}
                        {acc.title}
                      </span>
                      <span
                        className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${acc.roleTone}`}
                      >
                        {acc.roleBadge}
                      </span>
                    </div>

                    <div className="mt-2">
                      <p className="flex items-center justify-between gap-1 font-mono text-xs font-semibold text-neutral-800">
                        <span className="truncate">{acc.email}</span>
                        {isSelected && (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#D70018]" />
                        )}
                      </p>
                      <p className="mt-0.5 text-[11px] leading-snug text-neutral-500">
                        {acc.summary}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-1 border-t border-neutral-100 pt-4 text-sm text-neutral-600">
            <span>Chưa có tài khoản mua sắm?</span>
            <Link
              to="/register"
              className="inline-flex min-h-11 items-center px-2 font-bold text-[#D70018] underline decoration-[#D70018]/40 underline-offset-4 transition hover:decoration-[#D70018]"
            >
              Đăng ký tài khoản mới
            </Link>
          </div>
        </section>

        {/* Editorial Architecture & Trust Highlights */}
        <aside className="flex flex-col justify-between rounded-2xl border border-neutral-200 bg-[#1D1D1F] p-6 text-white sm:p-8 lg:col-span-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#EE4D2D]">
              High-Concurrency Architecture
            </p>
            <h2 className="mt-2 text-xl font-extrabold tracking-tight text-white sm:text-2xl">
              Bảo mật phiên &amp; giữ kho nguyên tử dưới tải cao
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-neutral-300">
              Mọi phiên đăng nhập trên FlashMart được đồng bộ xuyên suốt giữa cổng Flash Sale Redis
              Lua, giỏ hàng giữ chỗ 15 phút và bộ xử lý thanh toán đối soát chữ ký số.
            </p>

            <ul className="mt-6 space-y-4">
              <li className="flex items-start gap-3.5 rounded-xl border border-white/10 bg-white/5 p-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#D70018] text-white">
                  <KeyRound className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-white">JWT &amp; Refresh Token Rotation</h3>
                  <p className="mt-1 text-xs leading-relaxed text-neutral-300">
                    Access Token ngắn hạn kết hợp xoay vòng Refresh Token tự động thu hồi chuỗi phiên
                    khi phát hiện truy cập bất thường.
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-3.5 rounded-xl border border-white/10 bg-white/5 p-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EE4D2D] text-white">
                  <Zap className="h-4 w-4 fill-current" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-white">Giữ suất Flash Sale &lt; 5ms</h3>
                  <p className="mt-1 text-xs leading-relaxed text-neutral-300">
                    Kiểm tra hạn mức mỗi tài khoản và trừ kho nguyên tử trực tiếp trên Redis Lua,
                    chống bán vượt tồn kho tuyệt đối.
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-3.5 rounded-xl border border-white/10 bg-white/5 p-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
                  <ShieldCheck className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-white">Đặt đơn chống trùng Idempotent</h3>
                  <p className="mt-1 text-xs leading-relaxed text-neutral-300">
                    Khóa Idempotency-Key bảo vệ giỏ hàng khi mạng chập chờn và tự động hoàn kho nếu
                    quá hạn thanh toán 15 phút.
                  </p>
                </div>
              </li>
            </ul>
          </div>

          <div className="mt-8 grid grid-cols-3 gap-3 border-t border-white/10 pt-5">
            <div>
              <p className="font-mono text-lg font-extrabold text-white tabular-nums">&lt; 5ms</p>
              <p className="text-[11px] text-neutral-400">Redis Lua Lock</p>
            </div>
            <div>
              <p className="font-mono text-lg font-extrabold text-white tabular-nums">15 phút</p>
              <p className="text-[11px] text-neutral-400">Giữ kho đơn hàng</p>
            </div>
            <div>
              <p className="font-mono text-lg font-extrabold text-[#FF6B4A] tabular-nums">SHA-256</p>
              <p className="text-[11px] text-neutral-400">Webhook HMAC</p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
