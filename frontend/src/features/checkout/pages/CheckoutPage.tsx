import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, ArrowLeft, KeyRound, Loader2, ShieldCheck } from 'lucide-react';
import { useAuthStore } from '@/features/auth/store/authStore';
import { selectCartSubtotal, useCartStore } from '@/features/cart/store/cartStore';
import { orderApi } from '@/features/orders/api/orderApi';
import type { ShippingAddressDto } from '@/shared/types/api';
import { extractApiErrorMessage, formatVnd } from '@/shared/utils/format';
import { generateIdempotencyKey } from '@/shared/utils/idempotency';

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
      <div className="mx-auto max-w-lg rounded-lg border border-slate-200 bg-white p-10 text-center">
        <h1 className="text-lg font-bold text-slate-900">Giỏ hàng đang trống</h1>
        <p className="mt-1 text-sm text-slate-600">
          Hãy thêm ít nhất một sản phẩm vào giỏ trước khi đặt hàng.
        </p>
        <Link
          to="/"
          className="mt-5 inline-block rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
        >
          Tiếp tục mua sắm
        </Link>
      </div>
    );
  }

  return (
    <div>
      <Link
        to="/"
        className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-950"
      >
        <ArrowLeft className="h-4 w-4" />
        Quay lại mua sắm
      </Link>

      <h1 className="text-2xl font-extrabold tracking-tight text-slate-950">Đặt hàng &amp; Giữ kho</h1>
      <p className="mt-1 text-sm text-slate-600">
        Tồn kho sẽ được giữ nguyên tử trong 15 phút sau khi đặt hàng để bạn hoàn tất thanh toán.
      </p>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="rounded-lg border border-slate-200 bg-white p-6 lg:col-span-7"
        >
          <h2 className="text-base font-bold text-slate-900">Thông tin giao hàng</h2>

          {createOrderMutation.isError && (
            <div className="mt-4 flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{extractApiErrorMessage(createOrderMutation.error)}</span>
            </div>
          )}

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-700">
                Người nhận
              </label>
              <input
                type="text"
                required
                value={shipping.recipientName}
                onChange={(e) => setShipping({ ...shipping, recipientName: e.target.value })}
                placeholder="Nguyễn Văn A"
                className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-700">
                Số điện thoại
              </label>
              <input
                type="tel"
                required
                value={shipping.phone}
                onChange={(e) => setShipping({ ...shipping, phone: e.target.value })}
                placeholder="0909123456"
                className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-700">
                Số nhà, tên đường
              </label>
              <input
                type="text"
                required
                value={shipping.street}
                onChange={(e) => setShipping({ ...shipping, street: e.target.value })}
                placeholder="123 Lê Lợi"
                className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-700">
                Phường / Xã
              </label>
              <input
                type="text"
                required
                value={shipping.ward}
                onChange={(e) => setShipping({ ...shipping, ward: e.target.value })}
                placeholder="Bến Thành"
                className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-700">
                Quận / Huyện
              </label>
              <input
                type="text"
                required
                value={shipping.district}
                onChange={(e) => setShipping({ ...shipping, district: e.target.value })}
                placeholder="Quận 1"
                className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-700">
                Tỉnh / Thành phố
              </label>
              <input
                type="text"
                required
                value={shipping.city}
                onChange={(e) => setShipping({ ...shipping, city: e.target.value })}
                placeholder="TP. Hồ Chí Minh"
                className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
              />
            </div>
          </div>

          <div className="mt-5 flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
            <KeyRound className="h-4 w-4 shrink-0 text-slate-500" />
            <span className="truncate">
              Idempotency-Key: <code className="font-mono text-slate-800">{idempotencyKey}</code>
            </span>
          </div>

          <button
            type="submit"
            disabled={createOrderMutation.isPending}
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-md bg-slate-900 px-5 py-3 text-sm font-bold text-white transition hover:bg-slate-800 disabled:opacity-50"
          >
            {createOrderMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Đang giữ tồn kho &amp; tạo đơn...
              </>
            ) : (
              <>
                <ShieldCheck className="h-4 w-4" />
                Xác nhận đặt hàng ({formatVnd(subtotal)})
              </>
            )}
          </button>
        </form>

        <aside className="rounded-lg border border-slate-200 bg-white p-6 lg:col-span-5">
          <h2 className="text-base font-bold text-slate-900">Tóm tắt đơn hàng ({items.length})</h2>
          <ul className="mt-4 divide-y divide-slate-200">
            {items.map((item) => (
              <li key={item.skuId} className="flex items-start justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">{item.productName}</p>
                  <p className="text-xs text-slate-500">
                    {item.attributesLabel} × {item.quantity}
                  </p>
                </div>
                <span className="shrink-0 text-sm font-bold text-slate-900 tabular-nums">
                  {formatVnd(item.unitPrice * item.quantity)}
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-4 border-t border-slate-200 pt-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600">Phí vận chuyển</span>
              <span className="font-semibold text-emerald-700">Miễn phí</span>
            </div>
            <div className="mt-2 flex items-center justify-between text-base">
              <span className="font-bold text-slate-900">Tổng cộng</span>
              <span className="text-xl font-extrabold text-slate-950 tabular-nums">
                {formatVnd(subtotal)}
              </span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
