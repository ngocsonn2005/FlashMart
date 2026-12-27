import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, Flame, Loader2, RefreshCw, X, Zap } from 'lucide-react';
import { useAuthStore } from '@/features/auth/store/authStore';
import { flashSaleApi } from '@/features/flash-sale/api/flashSaleApi';
import { orderApi } from '@/features/orders/api/orderApi';
import { CountdownClock } from '@/shared/components/CountdownClock';
import { ProductVisual } from '@/shared/components/ProductVisual';
import { FlashSaleStatusBadge } from '@/shared/components/StatusBadge';
import { useServerTimeOffset } from '@/shared/hooks/useServerTimeOffset';
import type { FlashSaleDto, FlashSaleItemDto, ShippingAddressDto } from '@/shared/types/api';
import {
  calcDiscountPercent,
  extractApiErrorMessage,
  formatAttributes,
  formatVnd,
} from '@/shared/utils/format';
import { generateIdempotencyKey } from '@/shared/utils/idempotency';

const DEFAULT_SHIPPING: ShippingAddressDto = {
  recipientName: 'Nguyễn Văn A',
  phone: '0909123456',
  street: '123 Lê Lợi',
  ward: 'Bến Thành',
  district: 'Quận 1',
  city: 'TP. Hồ Chí Minh',
};

interface SelectedFlashTarget {
  campaign: FlashSaleDto;
  item: FlashSaleItemDto;
}

export function FlashSalePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['flash-sales', 'active'],
    queryFn: flashSaleApi.getActive,
    refetchInterval: 5_000,
  });

  const { nowMs, offsetMs } = useServerTimeOffset(data?.serverTimeUtc);

  const [selected, setSelected] = useState<SelectedFlashTarget | null>(null);
  const [quantity, setQuantity] = useState<number>(1);
  const [shipping, setShipping] = useState<ShippingAddressDto>({
    ...DEFAULT_SHIPPING,
    recipientName: user?.fullName || DEFAULT_SHIPPING.recipientName,
    phone: user?.phone || DEFAULT_SHIPPING.phone,
  });

  const [pollingIdemKey, setPollingIdemKey] = useState<string | null>(null);
  const [pollAttempts, setPollAttempts] = useState<number>(0);
  const [pollError, setPollError] = useState<string | null>(null);

  const reserveMutation = useMutation({
    mutationFn: async (target: SelectedFlashTarget) => {
      const idemKey = generateIdempotencyKey();
      const resp = await flashSaleApi.reserveItem(
        target.campaign.id,
        target.item.id,
        idemKey,
        {
          quantity,
          shippingAddress: shipping,
          idempotencyKey: idemKey,
        }
      );
      return { resp, idemKey };
    },
    onSuccess: ({ resp, idemKey }) => {
      setPollError(null);
      setPollAttempts(0);
      setPollingIdemKey(resp.idempotencyKey || idemKey);
      void queryClient.invalidateQueries({ queryKey: ['flash-sales', 'active'] });
    },
  });

  useEffect(() => {
    if (!pollingIdemKey) {
      return;
    }

    let cancelled = false;
    let attempts = 0;

    const pollOnce = async () => {
      attempts += 1;
      setPollAttempts(attempts);

      try {
        const order = await orderApi.getOrderByIdempotencyKey(pollingIdemKey);
        if (!cancelled) {
          setPollingIdemKey(null);
          setSelected(null);
          navigate(`/orders/${order.id}`);
        }
        return;
      } catch {
        if (attempts >= 20 && !cancelled) {
          setPollError(
            'Đơn hàng đang mất nhiều thời gian xử lý hơn bình thường. Bạn có thể kiểm tra trong mục Đơn hàng.'
          );
          setPollingIdemKey(null);
        }
      }
    };

    const interval = window.setInterval(() => {
      void pollOnce();
    }, 1000);

    void pollOnce();

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [pollingIdemKey, navigate]);

  const handleOpenBuy = (campaign: FlashSaleDto, item: FlashSaleItemDto) => {
    if (!user) {
      navigate('/login', { state: { from: '/flash-sale' } });
      return;
    }
    reserveMutation.reset();
    setPollError(null);
    setQuantity(1);
    setShipping((prev) => ({
      ...prev,
      recipientName: user.fullName || prev.recipientName,
      phone: user.phone || prev.phone,
    }));
    setSelected({ campaign, item });
  };

  const handleConfirmReserve = (e: FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    reserveMutation.mutate(selected);
  };

  return (
    <div>
      {/* Flash Sale Banner Header */}
      <div className="rounded-2xl border border-[#FAD2D6] bg-[#FFF5F5] p-6 sm:p-7">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-md bg-[#D70018] px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-white">
              <Zap className="h-3.5 w-3.5 fill-current" />
              Flash Sale Chính Hãng
            </span>
            <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-[#1D1D1F] sm:text-3xl">
              Săn deal công nghệ giá sốc theo khung giờ
            </h1>
            <p className="mt-1 text-sm text-neutral-600">
              Giữ suất nguyên tử bằng Redis Lua Script · Xử lý đơn bất đồng bộ qua RabbitMQ Outbox/Inbox.
            </p>
          </div>

          <div className="flex items-center gap-2.5 text-xs text-neutral-600">
            <span className="rounded-lg border border-[#FAD2D6] bg-white px-3 py-1.5 font-mono font-semibold tabular-nums">
              Server Sync: {offsetMs >= 0 ? `+${Math.round(offsetMs)}ms` : `${Math.round(offsetMs)}ms`}
            </span>
            <button
              type="button"
              onClick={() => void refetch()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 font-semibold text-[#1D1D1F] hover:bg-neutral-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
              Làm mới
            </button>
          </div>
        </div>
      </div>

      {isLoading && (
        <div className="mt-12 flex items-center justify-center gap-2 text-sm text-neutral-600">
          <Loader2 className="h-4 w-4 animate-spin text-[#D70018]" />
          Đang tải chiến dịch Flash Sale...
        </div>
      )}

      {isError && (
        <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {extractApiErrorMessage(error)}
        </div>
      )}

      {!isLoading && data && data.flashSales.length === 0 && (
        <div className="mt-8 rounded-2xl border border-neutral-200 bg-white p-12 text-center">
          <Flame className="mx-auto h-10 w-10 text-neutral-300" />
          <h2 className="mt-3 text-base font-bold text-[#1D1D1F]">Chưa có chiến dịch Flash Sale nào đang mở</h2>
          <p className="mt-1 text-sm text-neutral-600">
            Đăng nhập bằng tài khoản <code className="rounded bg-neutral-100 px-1.5 py-0.5 font-mono text-xs">admin</code> để tạo chiến dịch mới và Warmup Redis.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Link
              to="/"
              className="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-semibold text-[#1D1D1F] hover:bg-neutral-50"
            >
              Về trang sản phẩm
            </Link>
            {user?.role === 'admin' && (
              <Link
                to="/admin"
                className="rounded-lg bg-[#D70018] px-4 py-2 text-sm font-bold text-white hover:bg-[#EE4D2D]"
              >
                Mở trang Quản trị
              </Link>
            )}
          </div>
        </div>
      )}

      <div className="mt-6 space-y-8">
        {data?.flashSales.map((campaign) => {
          const started = Date.parse(campaign.startsAt) <= nowMs;
          const ended = Date.parse(campaign.endsAt) <= nowMs;
          const targetIso = started ? campaign.endsAt : campaign.startsAt;

          return (
            <section
              key={campaign.id}
              className="overflow-hidden rounded-2xl border border-[#FAD2D6] bg-white"
            >
              <div className="flex flex-col justify-between gap-4 border-b border-[#FAD2D6]/80 bg-[#FFF5F5] px-6 py-4 sm:flex-row sm:items-center">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-lg font-extrabold text-[#1D1D1F]">{campaign.name}</h2>
                    <FlashSaleStatusBadge status={campaign.status} />
                  </div>
                  {campaign.description && (
                    <p className="mt-1 text-sm text-neutral-600">{campaign.description}</p>
                  )}
                </div>

                <CountdownClock
                  targetIso={targetIso}
                  nowMs={nowMs}
                  label={started ? 'Kết thúc sau' : 'Mở bán sau'}
                  tone="danger"
                  size="md"
                />
              </div>

              <div className="grid grid-cols-1 gap-5 p-6 sm:grid-cols-2 lg:grid-cols-3">
                {campaign.items.map((item) => {
                  const sold = Math.max(0, item.saleStock - item.remainingStock);
                  const soldPct =
                    item.saleStock > 0
                      ? Math.min(100, Math.round((sold / item.saleStock) * 100))
                      : 0;
                  const discount = calcDiscountPercent(item.originalPrice, item.flashPrice);
                  const canBuy = started && !ended && item.isWarmedUp && item.remainingStock > 0;
                  const isSoldOut = item.remainingStock <= 0;

                  return (
                    <article
                      key={item.id}
                      className="group flex flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white transition hover:-translate-y-0.5 hover:border-[#D70018]/40 hover:shadow-md"
                    >
                      <div className="relative">
                        <ProductVisual
                          name={item.productName}
                          category={item.productName}
                          slug={item.productSlug}
                          brand={item.skuCode}
                          thumbnailUrl={item.productThumbnailUrl}
                          className="aspect-[4/3]"
                        />
                        {discount && (
                          <span className="absolute top-3 left-3 rounded-md bg-[#D70018] px-2.5 py-0.5 text-xs font-extrabold text-white">
                            -{discount}%
                          </span>
                        )}
                        <span
                          className={`absolute top-3 right-3 rounded-md px-2 py-0.5 text-[11px] font-bold ${
                            item.isWarmedUp
                              ? 'bg-emerald-600 text-white'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {item.isWarmedUp ? 'Redis Live' : 'Chưa Warmup'}
                        </span>
                      </div>

                      <div className="flex flex-1 flex-col justify-between p-4">
                        <div>
                          <Link
                            to={`/products/${item.productSlug}`}
                            className="line-clamp-2 text-base font-bold text-[#1D1D1F] hover:text-[#D70018]"
                          >
                            {item.productName}
                          </Link>
                          <p className="mt-1 text-xs text-neutral-500">
                            {formatAttributes(item.attributes)} · <span className="font-mono">{item.skuCode}</span>
                          </p>

                          <div className="mt-3 flex items-baseline gap-2.5">
                            <span className="text-xl font-extrabold text-[#D70018] tabular-nums">
                              {formatVnd(item.flashPrice)}
                            </span>
                            <span className="text-xs text-neutral-400 line-through tabular-nums">
                              {formatVnd(item.originalPrice)}
                            </span>
                          </div>

                          <div className="mt-4">
                            <div className="relative h-5 w-full overflow-hidden rounded-full bg-[#FFE2E5]">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${
                                  isSoldOut ? 'bg-neutral-400' : 'bg-[#EE4D2D]'
                                }`}
                                style={{ width: `${Math.max(soldPct, isSoldOut ? 100 : 12)}%` }}
                              />
                              <span className="absolute inset-0 flex items-center justify-center gap-1 text-[11px] font-bold text-[#1D1D1F] tabular-nums">
                                <Flame className="h-3 w-3 text-[#D70018]" />
                                {isSoldOut
                                  ? 'Đã cháy suất'
                                  : `Đã bán ${sold}/${item.saleStock} · Còn ${item.remainingStock}`}
                              </span>
                            </div>
                            <p className="mt-1.5 text-right text-[11px] font-medium text-neutral-500">
                              Giới hạn {item.perUserLimit} suất / tài khoản
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={!canBuy}
                          onClick={() => handleOpenBuy(campaign, item)}
                          className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#EE4D2D] px-4 py-2.5 text-sm font-extrabold text-white transition hover:bg-[#D70018] disabled:cursor-not-allowed disabled:bg-neutral-200 disabled:text-neutral-500"
                        >
                          <Zap className="h-4 w-4 fill-current" />
                          {!item.isWarmedUp
                            ? 'Chưa Warmup Redis'
                            : !started
                              ? 'Chưa tới giờ mở bán'
                              : isSoldOut
                                ? 'Đã hết suất'
                                : 'Mua ngay (Flash Sale)'}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {/* Reserve Modal + 202 Queue Polling */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => {
              if (!pollingIdemKey && !reserveMutation.isPending) {
                setSelected(null);
              }
            }}
            aria-hidden="true"
          />

          <div className="relative z-10 w-full max-w-lg rounded-2xl border border-neutral-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between border-b border-neutral-200 pb-3">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#D70018]">
                  Flash Sale Instant Reserve
                </p>
                <h3 className="mt-0.5 text-lg font-bold text-[#1D1D1F]">
                  {selected.item.productName}
                </h3>
                <p className="text-xs text-neutral-500">
                  {formatAttributes(selected.item.attributes)} · Giá Flash:{' '}
                  <strong className="text-[#D70018] tabular-nums">
                    {formatVnd(selected.item.flashPrice)}
                  </strong>
                </p>
              </div>
              {!pollingIdemKey && (
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="rounded-lg p-1 text-neutral-400 hover:bg-neutral-100 hover:text-[#1D1D1F]"
                >
                  <X className="h-5 w-5" />
                </button>
              )}
            </div>

            {pollingIdemKey ? (
              <div className="py-8 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <h4 className="mt-3 text-base font-bold text-[#1D1D1F]">
                  Đã giữ suất thành công (202 Accepted)
                </h4>
                <p className="mt-1 text-sm text-neutral-600">
                  Yêu cầu đã được đưa vào hàng đợi RabbitMQ. Đang tự động kiểm tra trạng thái đơn hàng...
                </p>
                <div className="mt-4 inline-flex items-center gap-2 rounded-lg border border-neutral-200 bg-[#F5F5F7] px-3 py-1.5 font-mono text-xs text-neutral-700">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#D70018]" />
                  Polling /orders/by-idempotency (lần {pollAttempts})
                </div>
              </div>
            ) : (
              <form onSubmit={handleConfirmReserve} className="mt-4 space-y-4">
                {(reserveMutation.isError || pollError) && (
                  <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      {pollError ?? extractApiErrorMessage(reserveMutation.error)}
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between rounded-lg border border-neutral-200 bg-[#F5F5F7] px-3.5 py-2.5">
                  <label htmlFor="fs-qty" className="text-sm font-semibold text-neutral-700">
                    Số lượng (tối đa {selected.item.perUserLimit})
                  </label>
                  <input
                    id="fs-qty"
                    type="number"
                    min={1}
                    max={Math.min(selected.item.perUserLimit, selected.item.remainingStock)}
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                    className="w-20 rounded-md border border-neutral-300 bg-white px-2.5 py-1 text-center text-sm font-bold tabular-nums"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700">Người nhận</label>
                    <input
                      type="text"
                      required
                      value={shipping.recipientName}
                      onChange={(e) => setShipping({ ...shipping, recipientName: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700">Số điện thoại</label>
                    <input
                      type="tel"
                      required
                      value={shipping.phone}
                      onChange={(e) => setShipping({ ...shipping, phone: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-neutral-700">Địa chỉ đường</label>
                    <input
                      type="text"
                      required
                      value={shipping.street}
                      onChange={(e) => setShipping({ ...shipping, street: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700">Phường / Xã</label>
                    <input
                      type="text"
                      required
                      value={shipping.ward}
                      onChange={(e) => setShipping({ ...shipping, ward: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700">Quận / Huyện</label>
                    <input
                      type="text"
                      required
                      value={shipping.district}
                      onChange={(e) => setShipping({ ...shipping, district: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-neutral-700">Tỉnh / Thành phố</label>
                    <input
                      type="text"
                      required
                      value={shipping.city}
                      onChange={(e) => setShipping({ ...shipping, city: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-1.5 text-sm"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-neutral-200 pt-4">
                  <div>
                    <p className="text-xs text-neutral-500">Tổng thanh toán</p>
                    <p className="text-lg font-extrabold text-[#D70018] tabular-nums">
                      {formatVnd(selected.item.flashPrice * quantity)}
                    </p>
                  </div>
                  <button
                    type="submit"
                    disabled={reserveMutation.isPending}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#EE4D2D] px-5 py-2.5 text-sm font-extrabold text-white transition hover:bg-[#D70018] disabled:opacity-50"
                  >
                    {reserveMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Đang giữ suất...
                      </>
                    ) : (
                      <>
                        <Zap className="h-4 w-4 fill-current" />
                        Xác nhận giữ suất
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
