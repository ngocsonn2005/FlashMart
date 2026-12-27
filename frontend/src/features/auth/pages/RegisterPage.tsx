import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowRight,
  Clock,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  Store,
  User,
  Zap,
} from 'lucide-react';
import { authApi } from '@/features/auth/api/authApi';
import { useAuthStore } from '@/features/auth/store/authStore';
import { extractApiErrorMessage } from '@/shared/utils/format';

interface DemoAccountOption {
  id: 'customer' | 'admin';
  title: string;
  roleBadge: string;
  roleTone: string;
  email: string;
  password: string;
}

const DEMO_ACCOUNTS: readonly DemoAccountOption[] = [
  {
    id: 'customer',
    title: 'Customer Storefront',
    roleBadge: 'Customer',
    roleTone: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    email: 'customer@flashmart.dev',
    password: 'Customer@123456',
  },
  {
    id: 'admin',
    title: 'Admin Console',
    roleBadge: 'Admin',
    roleTone: 'border-red-200 bg-red-50 text-[#D70018]',
    email: 'admin@flashmart.dev',
    password: 'Admin@123456',
  },
];

export function RegisterPage() {
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const registerMutation = useMutation({
    mutationFn: authApi.register,
    onSuccess: (data) => {
      setAuth(data);
      navigate('/', { replace: true });
    },
  });

  const demoLoginMutation = useMutation({
    mutationFn: authApi.login,
    onSuccess: (data) => {
      setAuth(data);
      navigate('/', { replace: true });
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    registerMutation.mutate({
      fullName: fullName.trim(),
      email: email.trim(),
      phone: phone.trim() || undefined,
      password,
    });
  };

  const activeError = registerMutation.error ?? demoLoginMutation.error;
  const hasError = registerMutation.isError || demoLoginMutation.isError;

  return (
    <div data-enter className="mx-auto max-w-6xl py-4 sm:py-8">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
        {/* Registration Form Card */}
        <section className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-xs sm:p-8 lg:col-span-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-bold text-[#D70018]">
            <Zap className="h-3.5 w-3.5 fill-current" />
            <span>FlashMart Membership</span>
          </div>

          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-[#1D1D1F] sm:text-3xl">
            Tạo tài khoản mua sắm
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-neutral-600">
            Mặc định phân quyền Customer, kích hoạt ngay cơ chế bảo vệ JWT &amp; Refresh Token
            Rotation.
          </p>

          {hasError && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#D70018]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span className="font-medium">{extractApiErrorMessage(activeError)}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="reg-name"
                  className="block text-xs font-bold uppercase tracking-wider text-[#1D1D1F]"
                >
                  Họ và tên
                </label>
                <div className="relative mt-1.5">
                  <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                  <input
                    id="reg-name"
                    type="text"
                    autoComplete="name"
                    required
                    minLength={2}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Nguyễn Minh Quân"
                    className="h-11 w-full rounded-xl border border-neutral-300 bg-white pr-4 pl-10 text-sm text-[#1D1D1F] placeholder:text-neutral-400 outline-none transition focus:border-[#1D1D1F] focus:ring-2 focus:ring-[#1D1D1F]/15"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-phone"
                  className="block text-xs font-bold uppercase tracking-wider text-[#1D1D1F]"
                >
                  Số điện thoại (tùy chọn)
                </label>
                <div className="relative mt-1.5">
                  <Phone className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                  <input
                    id="reg-phone"
                    type="tel"
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Số điện thoại nhận hàng"
                    className="h-11 w-full rounded-xl border border-neutral-300 bg-white pr-4 pl-10 text-sm text-[#1D1D1F] placeholder:text-neutral-400 outline-none transition focus:border-[#1D1D1F] focus:ring-2 focus:ring-[#1D1D1F]/15"
                  />
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="reg-email"
                className="block text-xs font-bold uppercase tracking-wider text-[#1D1D1F]"
              >
                Địa chỉ Email
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                <input
                  id="reg-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="khachhang@flashmart.dev"
                  className="h-11 w-full rounded-xl border border-neutral-300 bg-white pr-4 pl-10 text-sm text-[#1D1D1F] placeholder:text-neutral-400 outline-none transition focus:border-[#1D1D1F] focus:ring-2 focus:ring-[#1D1D1F]/15"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="reg-password"
                className="block text-xs font-bold uppercase tracking-wider text-[#1D1D1F]"
              >
                Mật khẩu (tối thiểu 8 ký tự)
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                <input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Tối thiểu 8 ký tự bảo mật"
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
              disabled={registerMutation.isPending || demoLoginMutation.isPending}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#D70018] px-5 text-sm font-bold text-white transition hover:bg-[#b80014] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F] disabled:opacity-50"
            >
              {registerMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Đang khởi tạo tài khoản...</span>
                </>
              ) : (
                <>
                  <span>Tạo tài khoản ngay</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          {/* 1-Click Demo Account Cards */}
          <div className="mt-7 border-t border-neutral-200 pt-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-600">
                Hoặc vào thẳng tài khoản Demo (1-Click)
              </h2>
              <span className="text-[11px] font-medium text-neutral-500">Đăng nhập tức thì</span>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  disabled={demoLoginMutation.isPending || registerMutation.isPending}
                  onClick={() =>
                    demoLoginMutation.mutate({ email: acc.email, password: acc.password })
                  }
                  className="group flex min-h-[76px] flex-col justify-between rounded-xl border border-neutral-200 bg-[#F5F5F7]/70 p-3.5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-neutral-400 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F] disabled:opacity-50"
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
                  <p className="mt-2 truncate font-mono text-xs font-semibold text-neutral-700">
                    {acc.email}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-1 border-t border-neutral-100 pt-4 text-sm text-neutral-600">
            <span>Đã có tài khoản FlashMart?</span>
            <Link
              to="/login"
              className="inline-flex min-h-11 items-center px-2 font-bold text-[#1D1D1F] underline decoration-neutral-400 underline-offset-4 transition hover:decoration-[#1D1D1F]"
            >
              Đăng nhập ngay
            </Link>
          </div>
        </section>

        {/* Editorial Membership & Trust Column */}
        <aside className="flex flex-col justify-between rounded-2xl border border-neutral-200 bg-[#1D1D1F] p-6 text-white sm:p-8 lg:col-span-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#EE4D2D]">
              Verified Buyer Protection
            </p>
            <h2 className="mt-2 text-xl font-extrabold tracking-tight text-white sm:text-2xl">
              Đặc quyền tài khoản mua sắm chính hãng
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-neutral-300">
              Tài khoản FlashMart lưu trữ lịch sử giữ kho, hóa đơn snapshot giá tại thời điểm đặt
              và quyền tham gia các khung giờ Flash Sale giới hạn.
            </p>

            <ul className="mt-6 space-y-4">
              <li className="flex items-start gap-3.5 rounded-xl border border-white/10 bg-white/5 p-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#D70018] text-white">
                  <Zap className="h-4 w-4 fill-current" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-white">Quyền săn suất Flash Sale</h3>
                  <p className="mt-1 text-xs leading-relaxed text-neutral-300">
                    Mỗi tài khoản được định danh chống bot và cấp hạn mức công bằng trực tiếp trên
                    bộ nhớ Redis.
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-3.5 rounded-xl border border-white/10 bg-white/5 p-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EE4D2D] text-white">
                  <Clock className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-white">Khóa giá &amp; giữ tồn kho 15 phút</h3>
                  <p className="mt-1 text-xs leading-relaxed text-neutral-300">
                    Ngay khi đặt đơn, mức giá khuyến mãi và tồn kho vật lý được đóng băng riêng cho
                    bạn trong suốt 15 phút thanh toán.
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-3.5 rounded-xl border border-white/10 bg-white/5 p-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
                  <ShieldCheck className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-white">Bảo hành chính hãng 12 tháng</h3>
                  <p className="mt-1 text-xs leading-relaxed text-neutral-300">
                    Miễn phí giao nhanh 2H toàn quốc và đối soát trạng thái thanh toán minh bạch
                    theo thời gian thực.
                  </p>
                </div>
              </li>
            </ul>
          </div>

          <div className="mt-8 rounded-xl border border-white/10 bg-white/5 p-4">
            <p className="text-xs font-bold text-white">Cam kết quyền riêng tư</p>
            <p className="mt-1 text-xs leading-relaxed text-neutral-400">
              Mật khẩu được băm một chiều an toàn; phiên đăng nhập có thể thu hồi tức thì từ mọi
              thiết bị.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
