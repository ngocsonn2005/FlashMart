import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Clock,
  CreditCard,
  KeyRound,
  Loader2,
  MapPin,
  ShieldCheck,
  ShoppingBag,
  Truck,
  User,
} from 'lucide-react';
import { useAuthStore } from '@/features/auth/store/authStore';
import { selectCartCount, selectCartSubtotal, useCartStore } from '@/features/cart/store/cartStore';
import { orderApi } from '@/features/orders/api/orderApi';
import { ProductVisual } from '@/shared/components/ProductVisual';
import type { ShippingAddressDto } from '@/shared/types/api';
import { extractApiErrorMessage, formatVnd } from '@/shared/utils/format';
import { generateIdempotencyKey } from '@/shared/utils/idempotency';

const CHECKOUT_STEPS = [
  {
    step: 1,
    title: '1. Giỏ hàng',
    subtitle: 'Đã chọn biến thể SKU',
    state: 'completed' as const,
  },
  {
    step: 2,
    title: '2. Địa chỉ & Giữ kho',
    subtitle: 'Khóa tồn kho nguyên tử 15 phút',
    state: 'current' as const,
  },
  {
    step: 3,
    title: '3. Thanh toán',
    subtitle: 'Xác thực giao dịch & hoàn tất',
    state: 'upcoming' as const,
  },
];

export function CheckoutPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const items = useCartStore((s) => s.items);
  const clearCart = useCartStore((s) => s.clear);

  const [shipping, setShipping] = useState<ShippingAddressDto>({
    recipientName: user?.fullName ?? '',
    phone: user?.phone ?? '',
    street: '',
    ward: '',
    district: '',
    city: 'TP. Hồ Chí Minh',
  });

  // Stable idempotency key for current cart snapshot (prevents double-submit orders)
  const cartFingerprint = items.map((i) => `${i.skuId}:${i.quantity}`).join('|');
  const idempotencyKey = useMemo(() => generateIdempotencyKey(), [cartFingerprint]);

  const subtotal = selectCartSubtotal(items);
  const totalUnits = selectCartCount(items);
  const totalSavings = items.reduce((acc, item) => {
    if (item.originalPrice && item.originalPrice > item.unitPrice) {
      return acc + (item.originalPrice - item.unitPrice) * item.quantity;
    }
    return acc;
  }, 0);

  const createOrderMutation = useMutation({
    mutationFn: () =>
      orderApi.createOrder(
        {
          items: items.map((i) => ({ skuId: i.skuId, quantity: i.quantity })),
          shippingAddress: shipping,
          idempotencyKey,
        },
        idempotencyKey
      ),
    onSuccess: (order) => {
      clearCart();
      void queryClient.invalidateQueries({ queryKey: ['products'] });
      void queryClient.invalidateQueries({ queryKey: ['orders'] });
      navigate(`/orders/${order.id}`, { replace: true });
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return;
    createOrderMutation.mutate();
  };

  if (items.length === 0) {
    return (
      <div
        data-enter
        className="mx-auto my-8 max-w-lg rounded-2xl border border-neutral-200 bg-white p-10 text-center shadow-xs"
      >
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F5F5F7] text-[#1D1D1F]">
          <ShoppingBag className="h-7 w-7" />
        </div>
        <h1 className="mt-4 text-xl font-extrabold tracking-tight text-[#1D1D1F]">
          Giỏ hàng của bạn đang trống
        </h1>
        <p className="mt-1.5 text-sm text-neutral-600">
          Hãy chọn ít nhất một sản phẩm công nghệ chính hãng trước khi tiến hành giữ kho và đặt đơn.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#1D1D1F] px-6 text-sm font-bold text-white transition hover:bg-neutral-800 active:scale-[0.99]"
        >
          <span>Khám phá sản phẩm</span>
        </Link>
      </div>
    );
  }

  return (
    <div data-enter className="space-y-6">
      {/* Top Back Link & Page Title */}
      <div>
        <Link
          to="/"
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-neutral-600 transition hover:text-[#1D1D1F]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Tiếp tục chọn sản phẩm</span>
        </Link>

        <div className="mt-1 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#1D1D1F] sm:text-3xl">
              Đặt hàng &amp; Giữ kho nguyên tử
            </h1>
            <p className="mt-1 text-sm text-neutral-600">
              Tồn kho vật lý được khóa riêng trong 15 phút ngay khi xác nhận để bạn an tâm thanh toán.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800 sm:self-auto">
            <Clock className="h-3.5 w-3.5" />
            <span>TTL giữ chỗ: 15 phút</span>
          </span>
        </div>
      </div>

      {/* 3-Step Visual Checkout Stepper */}
      <nav
        aria-label="Tiến trình đặt hàng"
        className="rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5"
      >
        <ol className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
          {CHECKOUT_STEPS.map((s) => {
            const isCompleted = s.state === 'completed';
            const isCurrent = s.state === 'current';
            return (
              <li
                key={s.step}
                aria-current={isCurrent ? 'step' : undefined}
                className={`flex items-center gap-3 rounded-xl border p-3 transition ${
                  isCurrent
                    ? 'border-[#1D1D1F] bg-[#1D1D1F] text-white'
                    : isCompleted
                      ? 'border-emerald-200 bg-emerald-50/60 text-[#1D1D1F]'
                      : 'border-neutral-200 bg-[#F5F5F7] text-neutral-500'
                }`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold tabular-nums ${
                    isCurrent
                      ? 'bg-[#D70018] text-white'
                      : isCompleted
                        ? 'bg-emerald-600 text-white'
                        : 'border border-neutral-300 bg-white text-neutral-500'
                  }`}
                >
                  {isCompleted ? <Check className="h-4 w-4 stroke-[2.5]" /> : s.step}
                </span>
                <div className="min-w-0">
                  <p
                    className={`truncate text-xs font-extrabold sm:text-sm ${
                      isCurrent
                        ? 'text-white'
                        : isCompleted
                          ? 'text-[#1D1D1F]'
                          : 'text-neutral-600'
                    }`}
                  >
                    {s.title}
                  </p>
                  <p
                    className={`truncate text-[11px] ${
                      isCurrent ? 'text-neutral-300' : 'text-neutral-500'
                    }`}
                  >
                    {s.subtitle}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Main 2-Column Checkout Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left: Grouped Shipping Form + Idempotency Protection */}
        <form
          onSubmit={handleSubmit}
          className="space-y-6 rounded-2xl border border-neutral-200 bg-white p-6 sm:p-7 lg:col-span-7"
        >
          {createOrderMutation.isError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-[#D70018]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span className="font-medium">
                {extractApiErrorMessage(createOrderMutation.error)}
              </span>
            </div>
          )}

          {/* Group 1: Recipient Contact */}
          <div>
            <div className="flex items-center gap-2 border-b border-neutral-100 pb-3">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#F5F5F7] text-[#1D1D1F]">
                <User className="h-4 w-4" />
              </span>
              <h2 className="text-base font-extrabold text-[#1D1D1F]">Thông tin người nhận</h2>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="checkout-recipient-name"
                  className="block text-xs font-bold uppercase tracking-wider text-[#1D1D1F]"
                >
                  Họ và tên người nhận
                </label>
                <input
                  id="checkout-recipient-name"
                  type="text"
                  autoComplete="name"
                  required
                  value={shipping.recipientName}
                  onChange={(e) => setShipping({ ...shipping, recipientName: e.target.value })}
                  placeholder="Nguyễn Minh Quân"
                  className="mt-1.5 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3.5 text-sm text-[#1D1D1F] placeholder:text-neutral-400 outline-none transition focus:border-[#1D1D1F] focus:ring-2 focus:ring-[#1D1D1F]/15"
                />
              </div>

              <div>
                <label
                  htmlFor="checkout-phone"
                  className="block text-xs font-bold uppercase tracking-wider text-[#1D1D1F]"
                >
                  Số điện thoại liên hệ
                </label>
                <input
                  id="checkout-phone"
                  type="tel"
                  autoComplete="tel"
                  required
                  value={shipping.phone}
                  onChange={(e) => setShipping({ ...shipping, phone: e.target.value })}
                  placeholder="Nhập số điện thoại di động"
                  className="mt-1.5 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3.5 text-sm text-[#1D1D1F] placeholder:text-neutral-400 outline-none transition focus:border-[#1D1D1F] focus:ring-2 focus:ring-[#1D1D1F]/15"
                />
              </div>
            </div>
          </div>

          {/* Group 2: Delivery Address */}
          <div className="pt-2">
            <div className="flex items-center justify-between gap-2 border-b border-neutral-100 pb-3">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#F5F5F7] text-[#1D1D1F]">
                  <MapPin className="h-4 w-4" />
                </span>
                <h2 className="text-base font-extrabold text-[#1D1D1F]">Địa chỉ giao hàng</h2>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                <Truck className="h-3.5 w-3.5" />
                Giao nhanh 2H miễn phí
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label
                  htmlFor="checkout-street"
                  className="block text-xs font-bold uppercase tracking-wider text-[#1D1D1F]"
                >
                  Tuyến đường / Tòa nhà
                </label>
                <input
                  id="checkout-street"
                  type="text"
                  autoComplete="street-address"
                  required
                  value={shipping.street}
                  onChange={(e) => setShipping({ ...shipping, street: e.target.value })}
                  placeholder="Đường Lê Lợi"
                  className="mt-1.5 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3.5 text-sm text-[#1D1D1F] placeholder:text-neutral-400 outline-none transition focus:border-[#1D1D1F] focus:ring-2 focus:ring-[#1D1D1F]/15"
                />
              </div>

              <div>
                <label
                  htmlFor="checkout-ward"
                  className="block text-xs font-bold uppercase tracking-wider text-[#1D1D1F]"
                >
                  Phường / Xã
                </label>
                <input
                  id="checkout-ward"
                  type="text"
                  required
                  value={shipping.ward}
                  onChange={(e) => setShipping({ ...shipping, ward: e.target.value })}
                  placeholder="Phường Bến Thành"
                  className="mt-1.5 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3.5 text-sm text-[#1D1D1F] placeholder:text-neutral-400 outline-none transition focus:border-[#1D1D1F] focus:ring-2 focus:ring-[#1D1D1F]/15"
                />
              </div>

              <div>
                <label
                  htmlFor="checkout-district"
                  className="block text-xs font-bold uppercase tracking-wider text-[#1D1D1F]"
                >
                  Quận / Huyện
                </label>
                <input
                  id="checkout-district"
                  type="text"
                  required
                  value={shipping.district}
                  onChange={(e) => setShipping({ ...shipping, district: e.target.value })}
                  placeholder="Quận 1"
                  className="mt-1.5 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3.5 text-sm text-[#1D1D1F] placeholder:text-neutral-400 outline-none transition focus:border-[#1D1D1F] focus:ring-2 focus:ring-[#1D1D1F]/15"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="checkout-city"
                  className="block text-xs font-bold uppercase tracking-wider text-[#1D1D1F]"
                >
                  Tỉnh / Thành phố
                </label>
                <input
                  id="checkout-city"
                  type="text"
                  required
                  value={shipping.city}
                  onChange={(e) => setShipping({ ...shipping, city: e.target.value })}
                  placeholder="TP. Hồ Chí Minh"
                  className="mt-1.5 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3.5 text-sm text-[#1D1D1F] placeholder:text-neutral-400 outline-none transition focus:border-[#1D1D1F] focus:ring-2 focus:ring-[#1D1D1F]/15"
                />
              </div>
            </div>
          </div>

          {/* Crisp Idempotency-Key Protection Card */}
          <div className="rounded-xl border border-neutral-200 bg-[#F5F5F7] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-[#D70018]" />
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#1D1D1F]">
                  Bảo vệ chống tạo đơn trùng (Idempotency-Key)
                </span>
              </div>
              <span className="inline-flex items-center rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-800">
                Active Lock
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-neutral-600">
              Mã khóa phiên giỏ hàng cố định giúp đảm bảo nhấn đúp hoặc gửi lại khi mạng chậm chỉ
              tạo duy nhất một đơn giữ kho trên PostgreSQL.
            </p>
            <div className="mt-2.5 overflow-x-auto rounded-lg border border-neutral-200 bg-white px-3 py-2">
              <code className="font-mono text-xs font-semibold text-[#1D1D1F]">
                {idempotencyKey}
              </code>
            </div>
          </div>

          {/* Primary Confirm CTA */}
          <button
            type="submit"
            disabled={createOrderMutation.isPending}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#D70018] px-6 text-sm font-extrabold text-white transition hover:bg-[#b80014] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F] disabled:opacity-50"
          >
            {createOrderMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Đang khóa tồn kho &amp; khởi tạo đơn...</span>
              </>
            ) : (
              <>
                <ShieldCheck className="h-4 w-4" />
                <span className="tabular-nums">
                  Xác nhận đặt hàng · {formatVnd(subtotal)}
                </span>
              </>
            )}
          </button>
        </form>

        {/* Right: Sticky Order Summary Card with ProductVisual Thumbnails */}
        <aside className="rounded-2xl border border-neutral-200 bg-white p-6 lg:sticky lg:top-24 lg:col-span-5">
          <div className="flex items-center justify-between gap-2 border-b border-neutral-100 pb-4">
            <h2 className="text-base font-extrabold text-[#1D1D1F]">Tóm tắt đơn hàng</h2>
            <span className="rounded-full bg-[#F5F5F7] px-2.5 py-1 text-xs font-bold text-[#1D1D1F] tabular-nums">
              {totalUnits} sản phẩm
            </span>
          </div>

          <ul className="divide-y divide-neutral-100">
            {items.map((item) => (
              <li key={item.skuId} className="flex items-start gap-3.5 py-4">
                <ProductVisual
                  name={item.productName}
                  slug={item.productSlug}
                  category={item.productName}
                  zoomOnHover={false}
                  className="h-16 w-16 shrink-0 rounded-xl border border-neutral-200"
                />
                <div className="min-w-0 flex-1">
                  <Link
                    to={`/products/${item.productSlug}`}
                    className="line-clamp-1 text-sm font-bold text-[#1D1D1F] hover:text-[#D70018]"
                  >
                    {item.productName}
                  </Link>
                  <p className="mt-0.5 text-xs text-neutral-500">
                    {item.attributesLabel} ·{' '}
                    <span className="font-mono text-[11px]">{item.skuCode}</span>
                  </p>
                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-neutral-600 tabular-nums">
                      {formatVnd(item.unitPrice)} × {item.quantity}
                    </span>
                    <span className="text-sm font-extrabold text-[#1D1D1F] tabular-nums">
                      {formatVnd(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          <div className="space-y-2.5 border-t border-neutral-200 pt-4 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-neutral-600">Tạm tính ({items.length} mã SKU)</span>
              <span className="font-semibold text-[#1D1D1F] tabular-nums">
                {formatVnd(subtotal + totalSavings)}
              </span>
            </div>

            {totalSavings > 0 && (
              <div className="flex items-center justify-between">
                <span className="text-neutral-600">Tiết kiệm ưu đãi</span>
                <span className="font-bold text-emerald-700 tabular-nums">
                  -{formatVnd(totalSavings)}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between">
              <span className="text-neutral-600">Phí vận chuyển 2H</span>
              <span className="font-bold text-emerald-700">Miễn phí</span>
            </div>

            <div className="flex items-baseline justify-between border-t border-neutral-200 pt-3">
              <span className="text-base font-extrabold text-[#1D1D1F]">Tổng thanh toán</span>
              <span className="text-xl font-extrabold text-[#D70018] tabular-nums">
                {formatVnd(subtotal)}
              </span>
            </div>
          </div>

          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-neutral-200 bg-[#F5F5F7] p-3.5 text-xs text-neutral-600">
            <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-[#1D1D1F]" />
            <p className="leading-relaxed">
              Bước tiếp theo: khởi tạo <strong>Payment Intent</strong> và xác thực chữ ký{' '}
              <code className="font-mono text-[#1D1D1F]">HMAC-SHA256</code> tại trang chi tiết đơn.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
