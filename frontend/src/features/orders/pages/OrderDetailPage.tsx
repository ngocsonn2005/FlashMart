import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  MapPin,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
  Zap,
} from 'lucide-react';
import { orderApi } from '@/features/orders/api/orderApi';
import { CountdownClock } from '@/shared/components/CountdownClock';
import { ProductVisual } from '@/shared/components/ProductVisual';
import { OrderStatusBadge, PaymentStatusBadge } from '@/shared/components/StatusBadge';
import { useServerTimeOffset } from '@/shared/hooks/useServerTimeOffset';
import type {
  OrderDto,
  PaymentIntentResponse,
  PaymentWebhookPayload,
  WebhookProcessResponse,
} from '@/shared/types/api';
import {
  extractApiErrorMessage,
  formatAttributes,
  formatDateTime,
  formatVnd,
  signWebhookHmacSha256,
} from '@/shared/utils/format';

type StepState = 'completed' | 'active' | 'terminal' | 'upcoming';

interface LifecycleStep {
  step: number;
  title: string;
  detail: string;
  state: StepState;
}

function buildOrderLifecycle(order: OrderDto): LifecycleStep[] {
  if (order.status === 'paid') {
    return [
      {
        step: 1,
        title: 'Đặt đơn',
        detail: formatDateTime(order.createdAt),
        state: 'completed',
      },
      {
        step: 2,
        title: 'Giữ kho nguyên tử',
        detail: 'Đã khóa tồn kho & giá snapshot',
        state: 'completed',
      },
      {
        step: 3,
        title: 'Xác nhận thanh toán',
        detail: order.paidAt ? formatDateTime(order.paidAt) : 'Webhook HMAC hợp lệ',
        state: 'completed',
      },
      {
        step: 4,
        title: 'Hoàn tất',
        detail: 'Đã trừ kho thực & sẵn sàng giao',
        state: 'completed',
      },
    ];
  }

  if (order.status === 'cancelled') {
    return [
      {
        step: 1,
        title: 'Đặt đơn',
        detail: formatDateTime(order.createdAt),
        state: 'completed',
      },
      {
        step: 2,
        title: 'Giữ kho nguyên tử',
        detail: 'Đã thu hồi & hoàn trả tồn kho',
        state: 'completed',
      },
      {
        step: 3,
        title: 'Đã hủy',
        detail: order.cancelledAt ? formatDateTime(order.cancelledAt) : 'Khách yêu cầu hủy đơn',
        state: 'terminal',
      },
      {
        step: 4,
        title: 'Hoàn tất hoàn kho',
        detail: 'Suất mua & tồn kho đã mở lại',
        state: 'terminal',
      },
    ];
  }

  if (order.status === 'expired') {
    return [
      {
        step: 1,
        title: 'Đặt đơn',
        detail: formatDateTime(order.createdAt),
        state: 'completed',
      },
      {
        step: 2,
        title: 'Giữ kho nguyên tử',
        detail: 'Hết thời hạn giữ chỗ 15 phút',
        state: 'completed',
      },
      {
        step: 3,
        title: 'Hết hạn',
        detail: 'OrderExpirationWorker thu hồi đơn',
        state: 'terminal',
      },
      {
        step: 4,
        title: 'Hoàn tất hoàn kho',
        detail: 'Đã hoàn tồn kho DB & Redis',
        state: 'terminal',
      },
    ];
  }

  // Default: pending_payment
  return [
    {
      step: 1,
      title: 'Đặt đơn',
      detail: formatDateTime(order.createdAt),
      state: 'completed',
    },
    {
      step: 2,
      title: 'Giữ kho nguyên tử',
      detail: 'Đang khóa tồn kho riêng 15 phút',
      state: 'completed',
    },
    {
      step: 3,
      title: 'Xác nhận thanh toán',
      detail: 'Chờ tín hiệu Webhook HMAC-SHA256',
      state: 'active',
    },
    {
      step: 4,
      title: 'Hoàn tất',
      detail: 'Trừ tồn kho vật lý & xuất kho',
      state: 'upcoming',
    },
  ];
}

export function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();

  const { data: order, isLoading, isError, error } = useQuery({
    queryKey: ['order', id],
    queryFn: () => orderApi.getOrderById(id ?? ''),
    enabled: Boolean(id),
    refetchInterval: (query) => {
      const current = query.state.data;
      return current?.status === 'pending_payment' ? 3_000 : false;
    },
  });

  const { nowMs } = useServerTimeOffset();

  const [paymentIntent, setPaymentIntent] = useState<PaymentIntentResponse | null>(null);
  const [webhookSecret, setWebhookSecret] = useState<string>('');
  const [showSecret, setShowSecret] = useState<boolean>(false);
  const [webhookResult, setWebhookResult] = useState<WebhookProcessResponse | null>(null);
  const [webhookError, setWebhookError] = useState<string | null>(null);

  const cancelMutation = useMutation({
    mutationFn: () => orderApi.cancelOrder(order!.id, 'Cancelled by customer from storefront'),
    onSuccess: (updated) => {
      queryClient.setQueryData(['order', id], updated);
      void queryClient.invalidateQueries({ queryKey: ['orders'] });
      void queryClient.invalidateQueries({ queryKey: ['products'] });
      void queryClient.invalidateQueries({ queryKey: ['flash-sales', 'active'] });
    },
  });

  const intentMutation = useMutation({
    mutationFn: () =>
      orderApi.createPaymentIntent(order!.id, `intent:${order!.id}:mock_pay`, 'mock_pay'),
    onSuccess: (intent) => {
      setPaymentIntent(intent);
      setWebhookResult(null);
      setWebhookError(null);
      void queryClient.invalidateQueries({ queryKey: ['order', id] });
    },
  });

  const webhookMutation = useMutation({
    mutationFn: async (eventStatus: 'succeeded' | 'failed') => {
      if (!order || !paymentIntent) {
        throw new Error('Vui lòng khởi tạo Payment Intent ở Bước 1 trước.');
      }
      if (!webhookSecret.trim()) {
        throw new Error('Nhập PAYMENT_WEBHOOK_SECRET từ file .env để ký HMAC-SHA256 hợp lệ.');
      }

      const payload: PaymentWebhookPayload = {
        provider: paymentIntent.provider,
        providerTransactionId: paymentIntent.suggestedProviderTransactionId,
        orderId: order.id,
        paymentId: paymentIntent.paymentId,
        eventStatus,
        amount: order.totalAmount,
        currency: order.currency,
      };

      const rawBody = JSON.stringify(payload);
      const signatureHex = await signWebhookHmacSha256(rawBody, webhookSecret.trim());
      return orderApi.sendSignedWebhook(rawBody, signatureHex);
    },
    onSuccess: (res) => {
      setWebhookError(null);
      setWebhookResult(res);
      void queryClient.invalidateQueries({ queryKey: ['order', id] });
      void queryClient.invalidateQueries({ queryKey: ['orders'] });
      void queryClient.invalidateQueries({ queryKey: ['products'] });
    },
    onError: (err) => {
      setWebhookResult(null);
      setWebhookError(extractApiErrorMessage(err));
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-32 animate-pulse rounded-2xl border border-neutral-200 bg-white p-6" />
        <div className="h-28 animate-pulse rounded-2xl border border-neutral-200 bg-white p-6" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="h-80 animate-pulse rounded-2xl border border-neutral-200 bg-white lg:col-span-7" />
          <div className="h-80 animate-pulse rounded-2xl border border-neutral-200 bg-white lg:col-span-5" />
        </div>
      </div>
    );
  }

  if (isError || !order) {
    return (
      <div className="mx-auto my-8 max-w-xl rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
        <AlertCircle className="mx-auto h-8 w-8 text-[#D70018]" />
        <h1 className="mt-3 text-lg font-extrabold text-[#1D1D1F]">
          {extractApiErrorMessage(error, 'Không tìm thấy thông tin đơn hàng.')}
        </h1>
        <Link
          to="/orders"
          className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-[#1D1D1F] px-5 text-sm font-bold text-white transition hover:bg-neutral-800"
        >
          Quay về danh sách đơn hàng
        </Link>
      </div>
    );
  }

  const isPending = order.status === 'pending_payment';
  const isExpiredByClock = Date.parse(order.expiresAt) <= nowMs;
  const hasFlashItem = order.items.some((i) => i.flashSaleItemId !== null);
  const lifecycleSteps = buildOrderLifecycle(order);
  const totalSavings = order.items.reduce((sum, item) => {
    if (item.originalUnitPrice > item.unitPrice) {
      return sum + (item.originalUnitPrice - item.unitPrice) * item.quantity;
    }
    return sum;
  }, 0);

  return (
    <div data-enter className="space-y-6">
      {/* Top Back Navigation */}
      <div>
        <Link
          to="/orders"
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-neutral-600 transition hover:text-[#1D1D1F]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Quay lại lịch sử đơn hàng</span>
        </Link>
      </div>

      {/* Prominent Order Header & Expiration Countdown Card */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-mono text-2xl font-extrabold tracking-tight text-[#1D1D1F] sm:text-3xl">
                {order.orderNumber}
              </h1>
              <OrderStatusBadge status={order.status} />
              {hasFlashItem && (
                <span className="inline-flex items-center gap-1 rounded border border-red-200 bg-red-50 px-2 py-0.5 text-xs font-bold text-[#D70018]">
                  <Zap className="h-3.5 w-3.5 fill-current" />
                  Đơn Flash Sale
                </span>
              )}
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-500">
              <span className="tabular-nums">Tạo lúc {formatDateTime(order.createdAt)}</span>
              <span className="inline-flex items-center gap-1">
                <KeyRound className="h-3.5 w-3.5 text-neutral-400" />
                <span>Idempotency:</span>
                <code className="rounded bg-[#F5F5F7] px-1.5 py-0.5 font-mono text-[11px] text-[#1D1D1F]">
                  {order.idempotencyKey}
                </code>
              </span>
            </div>
          </div>

          {isPending && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-red-200 bg-red-50/50 p-3">
              <CountdownClock
                targetIso={order.expiresAt}
                nowMs={nowMs}
                label="Hết hạn giữ kho sau"
                tone="danger"
                size="md"
              />
              <button
                type="button"
                disabled={cancelMutation.isPending}
                onClick={() => cancelMutation.mutate()}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-red-300 bg-white px-4 text-xs font-bold text-[#D70018] transition hover:bg-red-50 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F] disabled:opacity-50"
              >
                <XCircle className="h-4 w-4" />
                <span>
                  {cancelMutation.isPending ? 'Đang hoàn kho...' : 'Hủy đơn & hoàn kho'}
                </span>
              </button>
            </div>
          )}
        </div>

        {cancelMutation.isError && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-[#D70018]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{extractApiErrorMessage(cancelMutation.error)}</span>
          </div>
        )}
      </section>

      {/* 4-Step Visual Order Lifecycle Timeline */}
      <section
        aria-label="Vòng đời xử lý đơn hàng"
        className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#1D1D1F]">
            Tiến trình vòng đời đơn hàng
          </h2>
          <span className="text-xs font-medium text-neutral-500 tabular-nums">
            Optimistic Version v{order.version}
          </span>
        </div>

        <ol className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {lifecycleSteps.map((s) => {
            const isCompleted = s.state === 'completed';
            const isActive = s.state === 'active';
            const isTerminal = s.state === 'terminal';

            const cardClass = isCompleted
              ? 'border-emerald-200 bg-emerald-50/50'
              : isActive
                ? 'border-amber-300 bg-amber-50/70 ring-1 ring-amber-300'
                : isTerminal
                  ? 'border-red-200 bg-red-50/60'
                  : 'border-neutral-200 bg-[#F5F5F7]';

            const badgeClass = isCompleted
              ? 'bg-emerald-600 text-white'
              : isActive
                ? 'bg-amber-500 text-white'
                : isTerminal
                  ? 'bg-[#D70018] text-white'
                  : 'border border-neutral-300 bg-white text-neutral-500';

            return (
              <li
                key={s.step}
                aria-current={isActive ? 'step' : undefined}
                className={`flex items-start gap-3 rounded-xl border p-3.5 ${cardClass}`}
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold tabular-nums ${badgeClass}`}
                >
                  {isCompleted ? (
                    <Check className="h-4 w-4 stroke-[2.5]" />
                  ) : isActive ? (
                    <Clock className="h-3.5 w-3.5" />
                  ) : isTerminal ? (
                    <RotateCcw className="h-3.5 w-3.5" />
                  ) : (
                    s.step
                  )}
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-[#1D1D1F] sm:text-sm">{s.title}</p>
                  <p className="mt-0.5 text-[11px] leading-snug text-neutral-600 tabular-nums">
                    {s.detail}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>

        {order.status === 'paid' && (
          <div className="mt-4 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
            <p className="text-xs sm:text-sm">
              <strong>Thanh toán đã xác thực!</strong> Đơn hàng chốt lúc{' '}
              <span className="tabular-nums">
                {order.paidAt ? formatDateTime(order.paidAt) : ''}
              </span>{' '}
              và tồn kho vật lý đã trừ nguyên tử.
            </p>
          </div>
        )}

        {order.status === 'expired' && (
          <div className="mt-4 flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-[#D70018]">
            <ShieldAlert className="h-5 w-5 shrink-0" />
            <p className="text-xs sm:text-sm">
              <strong>Đơn hàng đã hết hạn thanh toán:</strong> Tiến trình nền{' '}
              <code className="font-mono">OrderExpirationWorker</code> đã tự động hoàn trả tồn kho
              giữ chỗ và suất Flash Sale.
            </p>
          </div>
        )}

        {order.status === 'cancelled' && (
          <div className="mt-4 flex items-center gap-3 rounded-xl border border-neutral-200 bg-[#F5F5F7] p-3.5 text-sm text-[#1D1D1F]">
            <RotateCcw className="h-5 w-5 shrink-0 text-neutral-600" />
            <p className="text-xs sm:text-sm">
              <strong>Đơn hàng đã hủy &amp; hoàn kho:</strong>{' '}
              {order.cancelReason ?? 'Tồn kho giữ chỗ đã được giải phóng về trạng thái khả dụng.'}
            </p>
          </div>
        )}
      </section>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left Column: Price Snapshot Items + Shipping + Payment Audit */}
        <div className="space-y-6 lg:col-span-7">
          <section className="rounded-2xl border border-neutral-200 bg-white p-6">
            <div className="flex items-center justify-between gap-2 border-b border-neutral-100 pb-4">
              <h2 className="text-base font-extrabold text-[#1D1D1F]">
                Chi tiết sản phẩm (Price Snapshot)
              </h2>
              <span className="rounded-full bg-[#F5F5F7] px-2.5 py-1 text-xs font-bold text-neutral-700 tabular-nums">
                {order.items.length} dòng SKU
              </span>
            </div>

            <ul className="divide-y divide-neutral-100">
              {order.items.map((item) => (
                <li key={item.id} className="flex items-start gap-4 py-4">
                  <ProductVisual
                    name={item.productNameSnapshot}
                    category={item.productNameSnapshot}
                    zoomOnHover={false}
                    className="h-16 w-16 shrink-0 rounded-xl border border-neutral-200"
                  />

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-[#1D1D1F]">
                        {item.productNameSnapshot}
                      </h3>
                      {item.flashSaleItemId && (
                        <span className="inline-flex items-center gap-1 rounded border border-red-200 bg-red-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#D70018]">
                          <Zap className="h-3 w-3 fill-current" />
                          Flash Sale
                        </span>
                      )}
                    </div>

                    <p className="mt-0.5 text-xs text-neutral-500">
                      {formatAttributes(item.attributesSnapshot)} ·{' '}
                      <span className="font-mono">{item.skuCodeSnapshot}</span>
                    </p>

                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs text-neutral-600 tabular-nums">
                        <strong className="text-[#1D1D1F]">{formatVnd(item.unitPrice)}</strong> ×{' '}
                        {item.quantity}
                        {item.originalUnitPrice > item.unitPrice && (
                          <span className="ml-2 text-neutral-400 line-through">
                            {formatVnd(item.originalUnitPrice)}
                          </span>
                        )}
                      </div>

                      <span className="text-sm font-extrabold text-[#1D1D1F] tabular-nums">
                        {formatVnd(item.lineTotal)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <div className="space-y-2 border-t border-neutral-200 pt-4 text-sm">
              {totalSavings > 0 && (
                <div className="flex items-center justify-between text-xs">
                  <span className="text-neutral-600">Tiết kiệm so với giá niêm yết</span>
                  <span className="font-bold text-emerald-700 tabular-nums">
                    -{formatVnd(totalSavings)}
                  </span>
                </div>
              )}
              <div className="flex items-baseline justify-between">
                <span className="font-extrabold text-[#1D1D1F]">Tổng thanh toán</span>
                <span className="text-xl font-extrabold text-[#D70018] tabular-nums">
                  {formatVnd(order.totalAmount)}
                </span>
              </div>
            </div>
          </section>

          {order.shippingAddress && (
            <section className="rounded-2xl border border-neutral-200 bg-white p-6">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[#D70018]" />
                <h2 className="text-base font-extrabold text-[#1D1D1F]">Địa chỉ nhận hàng</h2>
              </div>
              <div className="mt-3 rounded-xl border border-neutral-200 bg-[#F5F5F7] p-4 text-sm">
                <p className="font-bold text-[#1D1D1F]">
                  {order.shippingAddress.recipientName} ·{' '}
                  <span className="tabular-nums">{order.shippingAddress.phone}</span>
                </p>
                <p className="mt-1 text-neutral-600">
                  {order.shippingAddress.street}, {order.shippingAddress.ward},{' '}
                  {order.shippingAddress.district}, {order.shippingAddress.city}
                </p>
              </div>
            </section>
          )}

          {order.payments.length > 0 && (
            <section className="rounded-2xl border border-neutral-200 bg-white p-6">
              <h2 className="text-base font-extrabold text-[#1D1D1F]">
                Nhật ký giao dịch thanh toán ({order.payments.length})
              </h2>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-neutral-200 text-neutral-500">
                    <tr>
                      <th className="py-2.5 pr-3 font-bold uppercase tracking-wider">Cổng</th>
                      <th className="py-2.5 pr-3 font-bold uppercase tracking-wider">
                        Mã giao dịch
                      </th>
                      <th className="py-2.5 pr-3 font-bold uppercase tracking-wider">Số tiền</th>
                      <th className="py-2.5 font-bold uppercase tracking-wider">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {order.payments.map((p) => (
                      <tr key={p.id}>
                        <td className="py-3 pr-3 font-mono font-semibold text-[#1D1D1F]">
                          {p.provider}
                        </td>
                        <td className="py-3 pr-3 font-mono text-neutral-600">
                          {p.providerTransactionId ?? '—'}
                        </td>
                        <td className="py-3 pr-3 font-bold text-[#1D1D1F] tabular-nums">
                          {formatVnd(p.amount)}
                        </td>
                        <td className="py-3">
                          <PaymentStatusBadge status={p.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>

        {/* Right Column: Mock Payment Gateway & HMAC-SHA256 Webhook Console */}
        <aside className="lg:sticky lg:top-24 lg:col-span-5">
          <section className="rounded-2xl border border-neutral-200 bg-white p-6">
            <div className="flex items-center justify-between gap-2 border-b border-neutral-100 pb-4">
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1D1D1F] text-white">
                  <CreditCard className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-base font-extrabold text-[#1D1D1F]">
                    Cổng Mock Pay &amp; Webhook
                  </h2>
                  <p className="text-[11px] font-medium text-neutral-500">
                    Xác thực chữ ký số HMAC-SHA256
                  </p>
                </div>
              </div>
              <span className="rounded border border-neutral-200 bg-[#F5F5F7] px-2 py-0.5 font-mono text-[10px] font-bold text-[#1D1D1F]">
                SHA-256
              </span>
            </div>

            {!isPending && !paymentIntent && (
              <div className="mt-4 rounded-xl border border-neutral-200 bg-[#F5F5F7] p-4 text-sm text-neutral-700">
                Đơn hàng hiện ở trạng thái <strong className="text-[#1D1D1F]">{order.status}</strong>
                , không mở phiên thanh toán mới.
              </div>
            )}

            {isPending && (
              <div className="mt-5 space-y-5">
                {/* Step 1: Payment Intent */}
                <div className="rounded-xl border border-neutral-200 bg-[#F5F5F7]/70 p-4">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#1D1D1F] text-xs font-extrabold text-white tabular-nums">
                      1
                    </span>
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#1D1D1F]">
                      Khởi tạo Payment Intent (Idempotent)
                    </h3>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-neutral-600">
                    Tạo bản ghi phiên thanh toán duy nhất gắn với mã đơn{' '}
                    <code className="font-mono text-[#1D1D1F]">{order.orderNumber}</code>.
                  </p>

                  {intentMutation.isError && (
                    <div
                      role="alert"
                      className="mt-3 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs font-medium text-[#D70018]"
                    >
                      {extractApiErrorMessage(intentMutation.error)}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={intentMutation.isPending || isExpiredByClock}
                    onClick={() => intentMutation.mutate()}
                    className="mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#1D1D1F] px-4 text-xs font-bold text-white transition hover:bg-neutral-800 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F] disabled:opacity-50"
                  >
                    {intentMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Đang cấp phát Payment Intent...</span>
                      </>
                    ) : (
                      <>
                        <CreditCard className="h-4 w-4" />
                        <span>
                          {paymentIntent
                            ? 'Làm mới Payment Intent hiện tại'
                            : 'Khởi tạo Payment Intent (Mock Pay)'}
                        </span>
                      </>
                    )}
                  </button>
                </div>

                {/* Step 2 & 3: Sign & Dispatch Webhook */}
                {paymentIntent && (
                  <div className="space-y-4 rounded-xl border border-neutral-200 bg-white p-4">
                    <div className="rounded-lg border border-neutral-200 bg-[#F5F5F7] p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#1D1D1F]">Intent Ready</span>
                        <span className="font-mono text-[11px] font-bold text-emerald-700 tabular-nums">
                          {formatVnd(paymentIntent.amount)}
                        </span>
                      </div>
                      <p className="mt-1 break-all font-mono text-[11px] text-neutral-600">
                        paymentId: {paymentIntent.paymentId}
                      </p>
                      <p className="break-all font-mono text-[11px] text-neutral-600">
                        txId: {paymentIntent.suggestedProviderTransactionId}
                      </p>
                    </div>

                    <div>
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#1D1D1F] text-xs font-extrabold text-white tabular-nums">
                          2
                        </span>
                        <label
                          htmlFor="webhook-secret"
                          className="text-xs font-extrabold uppercase tracking-wider text-[#1D1D1F]"
                        >
                          Khóa bí mật PAYMENT_WEBHOOK_SECRET
                        </label>
                      </div>
                      <div className="relative mt-2">
                        <input
                          id="webhook-secret"
                          type={showSecret ? 'text' : 'password'}
                          value={webhookSecret}
                          onChange={(e) => setWebhookSecret(e.target.value)}
                          placeholder="Nhập giá trị PAYMENT_WEBHOOK_SECRET từ .env"
                          className="h-11 w-full rounded-xl border border-neutral-300 bg-white pr-11 pl-3.5 font-mono text-xs text-[#1D1D1F] placeholder:font-sans placeholder:text-neutral-400 outline-none transition focus:border-[#1D1D1F] focus:ring-2 focus:ring-[#1D1D1F]/15"
                        />
                        <button
                          type="button"
                          onClick={() => setShowSecret((v) => !v)}
                          aria-label={showSecret ? 'Ẩn khóa bí mật' : 'Hiện khóa bí mật'}
                          className="absolute top-0 right-0 flex h-11 w-11 items-center justify-center rounded-r-xl text-neutral-500 hover:text-[#1D1D1F]"
                        >
                          {showSecret ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#D70018] text-xs font-extrabold text-white tabular-nums">
                          3
                        </span>
                        <span className="text-xs font-extrabold uppercase tracking-wider text-[#1D1D1F]">
                          Ký HMAC &amp; Gửi Webhook
                        </span>
                      </div>
                      <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <button
                          type="button"
                          disabled={webhookMutation.isPending}
                          onClick={() => webhookMutation.mutate('succeeded')}
                          className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-extrabold text-white transition hover:bg-emerald-700 active:scale-[0.99] disabled:opacity-50"
                        >
                          <ShieldCheck className="h-4 w-4" />
                          <span>
                            {webhookMutation.isPending ? 'Đang ký...' : 'Gửi Webhook: Succeeded'}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={webhookMutation.isPending}
                          onClick={() => webhookMutation.mutate('failed')}
                          className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3.5 text-xs font-bold text-[#1D1D1F] transition hover:bg-[#F5F5F7] active:scale-[0.99] disabled:opacity-50"
                        >
                          <XCircle className="h-4 w-4 text-[#D70018]" />
                          <span>Gửi Webhook: Failed</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-2 text-xs text-neutral-500">
                  <RefreshCw className="h-3.5 w-3.5 animate-spin text-neutral-400" />
                  <span>Tự động đồng bộ trạng thái đơn hàng mỗi 3 giây...</span>
                </div>
              </div>
            )}

            {/* Webhook Error Banner */}
            {webhookError && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs font-medium text-[#D70018]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{webhookError}</span>
              </div>
            )}

            {/* Webhook Result Card with Processed vs AlreadyProcessed Idempotency Status Pill */}
            {webhookResult && (
              <div
                className={`mt-4 rounded-xl border p-4 text-xs ${
                  webhookResult.alreadyProcessed
                    ? 'border-amber-200 bg-amber-50/70 text-amber-950'
                    : 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-extrabold">Phản hồi Webhook ({webhookResult.status})</span>
                  {webhookResult.alreadyProcessed ? (
                    <span className="inline-flex items-center rounded border border-amber-300 bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold uppercase text-amber-900">
                      Idempotent Replay · Chặn trùng
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded border border-emerald-300 bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold uppercase text-emerald-900">
                      Processed · Xử lý lần đầu
                    </span>
                  )}
                </div>
                <p className="mt-1.5 leading-relaxed">{webhookResult.message}</p>
                <div className="mt-2 rounded-lg border border-black/10 bg-white/80 px-2.5 py-1.5 font-mono text-[11px]">
                  processed={String(webhookResult.processed)} · alreadyProcessed=
                  {String(webhookResult.alreadyProcessed)}
                </div>
              </div>
            )}

            {/* Duplicate Webhook Replay Simulator after Paid */}
            {!isPending && paymentIntent && (
              <div className="mt-5 border-t border-neutral-200 pt-4">
                <p className="text-xs leading-relaxed text-neutral-600">
                  Kiểm chứng tính bất biến (Idempotency): gửi lại cùng chữ ký giao dịch{' '}
                  <code className="font-mono text-[#1D1D1F]">
                    {paymentIntent.suggestedProviderTransactionId}
                  </code>{' '}
                  sẽ không trừ kho lần hai.
                </p>
                <button
                  type="button"
                  disabled={webhookMutation.isPending}
                  onClick={() => webhookMutation.mutate('succeeded')}
                  className="mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-xs font-bold text-[#1D1D1F] transition hover:bg-[#F5F5F7] active:scale-[0.99] disabled:opacity-50"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Gửi lại Webhook trùng (Test Idempotency)</span>
                </button>
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
