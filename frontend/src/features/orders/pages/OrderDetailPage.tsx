import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Loader2,
  RefreshCw,
  ShieldAlert,
  XCircle,
  Zap,
} from 'lucide-react';
import { orderApi } from '@/features/orders/api/orderApi';
import { CountdownClock } from '@/shared/components/CountdownClock';
import { OrderStatusBadge, PaymentStatusBadge } from '@/shared/components/StatusBadge';
import { useServerTimeOffset } from '@/shared/hooks/useServerTimeOffset';
import type {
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
    mutationFn: () => orderApi.createPaymentIntent(order!.id, `intent:${order!.id}:mock_pay`, 'mock_pay'),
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
        throw new Error('Vui lòng khởi tạo Payment Intent trước.');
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
      <div className="flex items-center justify-center gap-2 py-20 text-sm text-slate-600">
        <Loader2 className="h-4 w-4 animate-spin" />
        Đang tải chi tiết đơn hàng...
      </div>
    );
  }

  if (isError || !order) {
    return (
      <div className="mx-auto max-w-xl rounded-lg border border-red-200 bg-red-50 p-6 text-center">
        <p className="text-sm font-semibold text-red-700">
          {extractApiErrorMessage(error, 'Không tìm thấy đơn hàng.')}
        </p>
        <Link to="/orders" className="mt-4 inline-block text-sm font-semibold text-slate-900 underline">
          Về danh sách đơn hàng
        </Link>
      </div>
    );
  }

  const isPending = order.status === 'pending_payment';
  const isExpiredByClock = Date.parse(order.expiresAt) <= nowMs;

  return (
    <div>
      <Link
        to="/orders"
        className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-950"
      >
        <ArrowLeft className="h-4 w-4" />
        Lịch sử đơn hàng
      </Link>

      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-mono text-2xl font-extrabold text-slate-950">
              {order.orderNumber}
            </h1>
            <OrderStatusBadge status={order.status} />
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Tạo lúc {formatDateTime(order.createdAt)} · Idempotency:{' '}
            <code className="font-mono">{order.idempotencyKey}</code>
          </p>
        </div>

        {isPending && (
          <div className="flex flex-wrap items-center gap-3">
            <CountdownClock
              targetIso={order.expiresAt}
              nowMs={nowMs}
              label="Hết hạn giữ kho sau"
              tone="danger"
            />
            <button
              type="button"
              disabled={cancelMutation.isPending}
              onClick={() => cancelMutation.mutate()}
              className="inline-flex items-center gap-1.5 rounded-md border border-red-300 bg-white px-3.5 py-2 text-xs font-bold text-red-700 hover:bg-red-50 disabled:opacity-50"
            >
              <XCircle className="h-4 w-4" />
              {cancelMutation.isPending ? 'Đang hủy...' : 'Hủy đơn & hoàn kho'}
            </button>
          </div>
        )}
      </div>

      {cancelMutation.isError && (
        <div className="mt-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {extractApiErrorMessage(cancelMutation.error)}
        </div>
      )}

      {order.status === 'paid' && (
        <div className="mt-6 flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
          <div>
            <p className="font-bold">Thanh toán thành công!</p>
            <p className="text-xs text-emerald-800">
              Đơn hàng đã xác nhận thanh toán lúc {order.paidAt ? formatDateTime(order.paidAt) : ''} và tồn kho thực đã được trừ nguyên tử.
            </p>
          </div>
        </div>
      )}

      {order.status === 'expired' && (
        <div className="mt-6 flex items-center gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <ShieldAlert className="h-5 w-5 shrink-0" />
          <div>
            <p className="font-bold">Đơn hàng đã hết hạn thanh toán</p>
            <p className="text-xs">OrderExpirationWorker đã tự động hoàn lại tồn kho giữ chỗ (và suất Flash Sale nếu có).</p>
          </div>
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Items + Shipping + Payment History */}
        <div className="space-y-6 lg:col-span-7">
          <section className="rounded-lg border border-slate-200 bg-white p-5">
            <h2 className="text-base font-bold text-slate-900">Sản phẩm trong đơn (Price Snapshot)</h2>
            <ul className="mt-4 divide-y divide-slate-200">
              {order.items.map((item) => (
                <li key={item.id} className="flex items-start justify-between gap-4 py-3.5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-slate-900">{item.productNameSnapshot}</p>
                      {item.flashSaleItemId && (
                        <span className="inline-flex items-center gap-1 rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-red-700">
                          <Zap className="h-3 w-3 fill-current" />
                          Flash Sale
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {formatAttributes(item.attributesSnapshot)} ·{' '}
                      <span className="font-mono">{item.skuCodeSnapshot}</span>
                    </p>
                    <p className="mt-1 text-xs text-slate-600 tabular-nums">
                      Đơn giá: <strong>{formatVnd(item.unitPrice)}</strong> × {item.quantity}
                      {item.originalUnitPrice > item.unitPrice && (
                        <span className="ml-2 text-slate-400 line-through">
                          {formatVnd(item.originalUnitPrice)}
                        </span>
                      )}
                    </p>
                  </div>
                  <span className="text-sm font-extrabold text-slate-950 tabular-nums">
                    {formatVnd(item.lineTotal)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-4">
              <span className="text-sm font-bold text-slate-900">Tổng thanh toán</span>
              <span className="text-xl font-extrabold text-slate-950 tabular-nums">
                {formatVnd(order.totalAmount)}
              </span>
            </div>
          </section>

          {order.shippingAddress && (
            <section className="rounded-lg border border-slate-200 bg-white p-5">
              <h2 className="text-base font-bold text-slate-900">Địa chỉ giao hàng</h2>
              <div className="mt-3 text-sm text-slate-700">
                <p className="font-semibold text-slate-900">
                  {order.shippingAddress.recipientName} · {order.shippingAddress.phone}
                </p>
                <p className="mt-1">
                  {order.shippingAddress.street}, {order.shippingAddress.ward},{' '}
                  {order.shippingAddress.district}, {order.shippingAddress.city}
                </p>
              </div>
            </section>
          )}

          {order.payments.length > 0 && (
            <section className="rounded-lg border border-slate-200 bg-white p-5">
              <h2 className="text-base font-bold text-slate-900">Lịch sử giao dịch thanh toán</h2>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2 pr-3 font-semibold">Provider</th>
                      <th className="py-2 pr-3 font-semibold">Transaction ID</th>
                      <th className="py-2 pr-3 font-semibold">Số tiền</th>
                      <th className="py-2 font-semibold">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {order.payments.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2.5 pr-3 font-mono">{p.provider}</td>
                        <td className="py-2.5 pr-3 font-mono text-slate-600">
                          {p.providerTransactionId ?? '—'}
                        </td>
                        <td className="py-2.5 pr-3 font-semibold tabular-nums">
                          {formatVnd(p.amount)}
                        </td>
                        <td className="py-2.5">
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

        {/* Right: Mock Payment Gateway & HMAC Webhook Simulator */}
        <aside className="lg:col-span-5">
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-slate-900" />
              <h2 className="text-base font-bold text-slate-900">Thanh toán giả lập (Mock Pay)</h2>
            </div>

            {!isPending ? (
              <p className="mt-3 text-sm text-slate-600">
                Đơn hàng đang ở trạng thái <strong>{order.status}</strong>, không thể khởi tạo thanh toán mới.
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                <p className="text-xs leading-relaxed text-slate-600">
                  1. Nhấn nút bên dưới để tạo <code className="rounded bg-slate-100 px-1 py-0.5 font-mono">Payment Intent</code> (idempotent).<br />
                  2. Nhập <code className="rounded bg-slate-100 px-1 py-0.5 font-mono">PAYMENT_WEBHOOK_SECRET</code> từ file <code className="font-mono">.env</code> để ký HMAC-SHA256 và gửi webhook trực tiếp tới <code className="font-mono">/api/v1/payments/webhook</code>.
                </p>

                {intentMutation.isError && (
                  <div className="rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                    {extractApiErrorMessage(intentMutation.error)}
                  </div>
                )}

                <button
                  type="button"
                  disabled={intentMutation.isPending || isExpiredByClock}
                  onClick={() => intentMutation.mutate()}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-slate-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {intentMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Đang tạo Payment Intent...
                    </>
                  ) : (
                    <>
                      <CreditCard className="h-4 w-4" />
                      Thanh toán ngay (Mock Pay)
                    </>
                  )}
                </button>

                {paymentIntent && (
                  <div className="space-y-3 rounded-md border border-slate-200 bg-slate-50 p-4">
                    <div className="text-xs">
                      <p className="font-bold text-slate-900">Payment Intent sẵn sàng</p>
                      <p className="mt-1 font-mono text-[11px] text-slate-600 break-all">
                        paymentId: {paymentIntent.paymentId}
                      </p>
                      <p className="font-mono text-[11px] text-slate-600 break-all">
                        txId: {paymentIntent.suggestedProviderTransactionId}
                      </p>
                    </div>

                    <div>
                      <label
                        htmlFor="webhook-secret"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Dev Webhook Secret (HMAC-SHA256)
                      </label>
                      <input
                        id="webhook-secret"
                        type="password"
                        value={webhookSecret}
                        onChange={(e) => setWebhookSecret(e.target.value)}
                        placeholder="Dán giá trị PAYMENT_WEBHOOK_SECRET trong .env"
                        className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs outline-none focus:border-slate-900"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={webhookMutation.isPending}
                        onClick={() => webhookMutation.mutate('succeeded')}
                        className="rounded-md bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        {webhookMutation.isPending ? 'Đang gửi...' : 'Webhook: Succeeded'}
                      </button>
                      <button
                        type="button"
                        disabled={webhookMutation.isPending}
                        onClick={() => webhookMutation.mutate('failed')}
                        className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                      >
                        Webhook: Failed
                      </button>
                    </div>
                  </div>
                )}

                {webhookError && (
                  <div className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{webhookError}</span>
                  </div>
                )}

                {webhookResult && (
                  <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                    <p className="font-bold">
                      Webhook Response ({webhookResult.status})
                    </p>
                    <p className="mt-0.5">{webhookResult.message}</p>
                    <p className="mt-1 font-mono text-[11px]">
                      processed={String(webhookResult.processed)} · alreadyProcessed={String(webhookResult.alreadyProcessed)}
                    </p>
                  </div>
                )}

                <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                  <RefreshCw className="h-3 w-3 animate-spin" />
                  Đang tự động cập nhật trạng thái đơn mỗi 3 giây...
                </div>
              </div>
            )}

            {/* Replay duplicate webhook demo even after order became paid */}
            {!isPending && paymentIntent && (
              <div className="mt-4 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  disabled={webhookMutation.isPending}
                  onClick={() => webhookMutation.mutate('succeeded')}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  Thử gửi lại Webhook trùng (Test Idempotency)
                </button>
                {webhookResult && (
                  <p className="mt-2 font-mono text-[11px] text-slate-600">
                    {webhookResult.message} (alreadyProcessed={String(webhookResult.alreadyProcessed)})
                  </p>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
