import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Flame,
  Loader2,
  Lock,
  Minus,
  Plus,
  RefreshCw,
  ShieldCheck,
  X,
  Zap,
} from 'lucide-react';
import { useAuthStore } from '@/features/auth/store/authStore';
import { flashSaleApi } from '@/features/flash-sale/api/flashSaleApi';
import { orderApi } from '@/features/orders/api/orderApi';
import { CountdownClock } from '@/shared/components/CountdownClock';
import { ProductVisual } from '@/shared/components/ProductVisual';
import { FlashSaleStatusBadge } from '@/shared/components/StatusBadge';
import { useServerTimeOffset } from '@/shared/hooks/useServerTimeOffset';
import type {
  AttributeValue,
  FlashSaleDto,
  FlashSaleItemDto,
  ShippingAddressDto,
} from '@/shared/types/api';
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
  street: 'Lê Lợi',
  ward: 'Phường Bến Thành',
  district: 'Quận 1',
  city: 'TP. Hồ Chí Minh',
};

interface SelectedFlashTarget {
  campaign: FlashSaleDto;
  item: FlashSaleItemDto;
}

function extractAttributePills(attrs: Record<string, AttributeValue>): string[] {
  const pills = Object.entries(attrs)
    .filter(([, value]) => value !== null && value !== undefined && String(value).trim() !== '')
    .map(([, value]) => String(value).trim());

  return pills.length > 0 ? pills : ['Bản tiêu chuẩn'];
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
            'Đơn hàng đang được xử lý cao tải lâu hơn dự kiến. Bạn có thể kiểm tra trực tiếp trong danh sách Đơn hàng.'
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

  useEffect(() => {
    if (!selected) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !pollingIdemKey && !reserveMutation.isPending) {
        setSelected(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selected, pollingIdemKey, reserveMutation.isPending]);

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

  const roundedOffsetMs = Math.round(offsetMs);
  const formattedOffset =
    roundedOffsetMs >= 0 ? `+${roundedOffsetMs}ms` : `${roundedOffsetMs}ms`;

  const maxModalQty = selected
    ? Math.max(1, Math.min(selected.item.perUserLimit, selected.item.remainingStock))
    : 1;

  const modalUnitSavings = selected
    ? Math.max(0, selected.item.originalPrice - selected.item.flashPrice)
    : 0;

  return (
    <div className="space-y-8">
      {/* Hero Header with Live Distributed Telemetry */}
      <section
        data-enter
        aria-labelledby="flash-sale-hero-heading"
        className="overflow-hidden rounded-2xl border border-[#FAD2D6] bg-[#FFF5F5] p-5 sm:p-8"
      >
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-2 rounded-lg bg-[#D70018] px-3 py-1.5 text-xs font-extrabold uppercase tracking-wider text-white">
                <span className="relative flex h-2 w-2" aria-hidden="true">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-white opacity-75 motion-safe:animate-ping" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
                </span>
                <Zap className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                Flash Sale Chính Hãng
              </span>

              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#FAD2D6] bg-white px-2.5 py-1 text-xs font-bold text-[#D70018]">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Chống bán lố tồn kho 100%
              </span>
            </div>

            <h1
              id="flash-sale-hero-heading"
              className="mt-3.5 text-2xl font-extrabold tracking-tight text-[#1D1D1F] sm:text-3xl lg:text-4xl"
            >
              Săn thiết bị công nghệ chính hãng theo khung giờ
            </h1>

            <p className="mt-2.5 text-sm leading-relaxed text-neutral-600 sm:text-base">
              Mỗi lượt đặt mua được kiểm tra hạn mức và trừ suất nguyên tử trực tiếp trên Redis dưới
              5ms, sau đó khởi tạo đơn hàng bất đồng bộ qua RabbitMQ Outbox.
            </p>
          </div>

          <div className="flex w-full shrink-0 flex-col items-stretch sm:w-auto sm:items-end">
            <button
              type="button"
              onClick={() => void refetch()}
              aria-busy={isFetching}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#FAD2D6] bg-white px-4 py-2.5 text-sm font-bold text-[#1D1D1F] transition duration-200 hover:border-[#D70018]/60 hover:bg-neutral-50 active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D70018] motion-reduce:transition-none sm:w-auto"
            >
              <RefreshCw
                className={`h-4 w-4 text-[#D70018] ${
                  isFetching ? 'motion-safe:animate-spin' : ''
                }`}
                aria-hidden="true"
              />
              <span>Làm mới chiến dịch</span>
            </button>
          </div>
        </div>

        {/* Live System Telemetry Strip */}
        <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-[#FAD2D6]/90 pt-4">
          <span className="inline-flex items-center gap-2 rounded-lg border border-[#FAD2D6] bg-white px-3 py-1.5 font-mono text-xs font-semibold text-[#1D1D1F] tabular-nums">
            <Clock className="h-3.5 w-3.5 text-[#D70018]" aria-hidden="true" />
            Đồng bộ giờ Server: {formattedOffset}
          </span>

          <span className="inline-flex items-center gap-2 rounded-lg border border-[#FAD2D6] bg-white px-3 py-1.5 text-xs font-semibold text-[#1D1D1F]">
            <Lock className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            Redis Lua Atomic Lock
          </span>

          <span className="inline-flex items-center gap-2 rounded-lg border border-[#FAD2D6] bg-white px-3 py-1.5 text-xs font-semibold text-[#1D1D1F] tabular-nums">
            <span
              className={`h-2 w-2 rounded-full ${
                isFetching
                  ? 'bg-[#EE4D2D] motion-safe:animate-pulse'
                  : 'bg-emerald-600'
              }`}
              aria-hidden="true"
            />
            Tự làm mới 5s
          </span>
        </div>
      </section>

      {/* Skeleton Loading State (CLS = 0) */}
      {isLoading && (
        <section
          role="status"
          aria-label="Đang tải danh sách chiến dịch Flash Sale"
          className="overflow-hidden rounded-2xl border border-[#FAD2D6] bg-white"
        >
          <div className="flex flex-col justify-between gap-4 border-b border-[#FAD2D6]/80 bg-[#FFF5F5] px-5 py-4 sm:flex-row sm:items-center sm:px-6">
            <div className="space-y-2">
              <div className="h-6 w-56 rounded-lg bg-[#FAD2D6]/60 motion-safe:animate-pulse" />
              <div className="h-4 w-72 rounded-md bg-[#FAD2D6]/45 motion-safe:animate-pulse" />
            </div>
            <div className="h-9 w-44 rounded-lg bg-[#FAD2D6]/60 motion-safe:animate-pulse" />
          </div>

          <div className="grid grid-cols-1 gap-5 p-5 sm:grid-cols-2 sm:p-6 lg:grid-cols-3">
            {[0, 1, 2].map((skeletonIdx) => (
              <div
                key={skeletonIdx}
                className="flex flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white"
              >
                <div className="aspect-[4/3] w-full bg-[#F5F5F7] motion-safe:animate-pulse" />
                <div className="flex flex-1 flex-col justify-between space-y-4 p-5">
                  <div className="space-y-3">
                    <div className="flex gap-2">
                      <div className="h-5 w-16 rounded-md bg-neutral-200/80 motion-safe:animate-pulse" />
                      <div className="h-5 w-24 rounded-md bg-neutral-200/80 motion-safe:animate-pulse" />
                    </div>
                    <div className="h-5 w-4/5 rounded-md bg-neutral-200/90 motion-safe:animate-pulse" />
                    <div className="h-7 w-1/2 rounded-md bg-[#FFE2E5] motion-safe:animate-pulse" />
                    <div className="space-y-1.5 pt-2">
                      <div className="h-3.5 w-full rounded bg-neutral-200/70 motion-safe:animate-pulse" />
                      <div className="h-2.5 w-full rounded-full bg-[#FFE2E5] motion-safe:animate-pulse" />
                    </div>
                  </div>
                  <div className="h-12 w-full rounded-xl bg-neutral-200/80 motion-safe:animate-pulse" />
                </div>
              </div>
            ))}
          </div>
          <span className="sr-only">Đang tải danh sách chiến dịch Flash Sale...</span>
        </section>
      )}

      {/* Error State */}
      {isError && (
        <div
          role="alert"
          className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#D70018]" aria-hidden="true" />
            <div>
              <p className="font-bold text-[#1D1D1F]">Không thể tải chiến dịch Flash Sale</p>
              <p className="mt-0.5 text-red-700">{extractApiErrorMessage(error)}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void refetch()}
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-red-300 bg-white px-4 py-2.5 text-xs font-bold text-[#D70018] transition hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D70018]"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Thử tải lại chiến dịch
          </button>
        </div>
      )}

      {/* Empty Campaign State */}
      {!isLoading && data && data.flashSales.length === 0 && (
        <section className="rounded-2xl border border-neutral-200 bg-white p-8 text-center sm:p-12">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#FAD2D6] bg-[#FFF5F5] text-[#D70018]">
            <Flame className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-lg font-extrabold text-[#1D1D1F]">
            Hiện chưa có khung giờ Flash Sale nào đang mở
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-neutral-600">
            Bạn có thể khám phá danh mục sản phẩm chính hãng hoặc đăng nhập quyền quản trị để tạo
            chiến dịch và nạp tồn kho lên Redis.
          </p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              to="/"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-neutral-300 bg-white px-5 py-2.5 text-sm font-bold text-[#1D1D1F] transition hover:bg-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D70018]"
            >
              Xem danh mục sản phẩm
            </Link>
            {user?.role === 'admin' && (
              <Link
                to="/admin"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#D70018] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#EE4D2D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D70018]"
              >
                <span>Mở bảng quản trị</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            )}
          </div>
        </section>
      )}

      {/* Active & Scheduled Campaign Sections */}
      {!isLoading && data && data.flashSales.length > 0 && (
        <div className="space-y-8">
          {data.flashSales.map((campaign) => {
            const started = Date.parse(campaign.startsAt) <= nowMs;
            const ended = Date.parse(campaign.endsAt) <= nowMs;
            const targetIso = started ? campaign.endsAt : campaign.startsAt;
            const countdownLabel = ended
              ? 'Đã kết thúc'
              : started
                ? 'Kết thúc sau'
                : 'Mở bán sau';

            return (
              <section
                key={campaign.id}
                aria-labelledby={`campaign-heading-${campaign.id}`}
                className="overflow-hidden rounded-2xl border border-[#FAD2D6] bg-white"
              >
                {/* Campaign Header */}
                <div className="flex flex-col justify-between gap-4 border-b border-[#FAD2D6] bg-[#FFF5F5] px-5 py-4 sm:px-6 lg:flex-row lg:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2
                        id={`campaign-heading-${campaign.id}`}
                        className="text-lg font-extrabold tracking-tight text-[#1D1D1F] sm:text-xl"
                      >
                        {campaign.name}
                      </h2>
                      <FlashSaleStatusBadge status={campaign.status} />
                      <span className="rounded-md border border-[#FAD2D6] bg-white px-2 py-0.5 text-xs font-bold text-[#1D1D1F] tabular-nums">
                        {campaign.items.length} deal
                      </span>
                    </div>
                    {campaign.description && (
                      <p className="mt-1.5 text-sm text-neutral-600">{campaign.description}</p>
                    )}
                  </div>

                  <div className="shrink-0">
                    <CountdownClock
                      targetIso={targetIso}
                      nowMs={nowMs}
                      label={countdownLabel}
                      tone={ended ? 'dark' : 'danger'}
                      size="md"
                    />
                  </div>
                </div>

                {/* Deal Cards Grid */}
                <div className="grid grid-cols-1 gap-5 p-4 sm:grid-cols-2 sm:p-6 lg:grid-cols-3">
                  {campaign.items.map((item) => {
                    const sold = Math.max(0, item.saleStock - item.remainingStock);
                    const soldPct =
                      item.saleStock > 0
                        ? Math.min(100, Math.round((sold / item.saleStock) * 100))
                        : 0;
                    const discount = calcDiscountPercent(item.originalPrice, item.flashPrice);
                    const savingsAmount = Math.max(0, item.originalPrice - item.flashPrice);
                    const canBuy =
                      started && !ended && item.isWarmedUp && item.remainingStock > 0;
                    const isSoldOut = item.remainingStock <= 0;
                    const attributePills = extractAttributePills(item.attributes);
                    const fillWidth = isSoldOut
                      ? 100
                      : sold === 0
                        ? 6
                        : Math.max(10, soldPct);

                    return (
                      <article
                        key={item.id}
                        className="group flex flex-col overflow-hidden rounded-2xl border border-neutral-200/90 bg-white transition duration-200 hover:-translate-y-0.5 hover:border-[#D70018]/45 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                      >
                        {/* Product Photo Frame — zero caption under image */}
                        <div className="relative border-b border-neutral-100">
                          <Link
                            to={`/products/${item.productSlug}`}
                            aria-label={`Xem chi tiết ${item.productName}`}
                            className="block focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#D70018]"
                          >
                            <ProductVisual
                              name={item.productName}
                              category={item.productName}
                              slug={item.productSlug}
                              brand={item.skuCode}
                              thumbnailUrl={item.productThumbnailUrl}
                              className="aspect-[4/3]"
                            />
                          </Link>

                          {discount !== null && (
                            <span className="pointer-events-none absolute top-3 left-3 rounded-md bg-[#D70018] px-2.5 py-1 text-xs font-extrabold text-white tabular-nums shadow-xs">
                              -{discount}%
                            </span>
                          )}

                          <span
                            className={`pointer-events-none absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-bold ${
                              item.isWarmedUp
                                ? 'bg-emerald-600 text-white'
                                : 'border border-amber-300 bg-amber-50 text-amber-900'
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                item.isWarmedUp ? 'bg-white' : 'bg-amber-600'
                              }`}
                              aria-hidden="true"
                            />
                            {item.isWarmedUp ? 'Redis Live' : 'Chờ Warmup'}
                          </span>
                        </div>

                        {/* Deal Body */}
                        <div className="flex flex-1 flex-col justify-between p-5">
                          <div>
                            {/* SKU Attributes Pills */}
                            <div className="flex flex-wrap items-center gap-1.5">
                              {attributePills.map((pill) => (
                                <span
                                  key={`${item.id}-${pill}`}
                                  className="rounded-md border border-neutral-200 bg-[#F5F5F7] px-2 py-0.5 text-[11px] font-semibold text-[#1D1D1F]"
                                >
                                  {pill}
                                </span>
                              ))}
                              <span className="rounded-md border border-neutral-200 bg-white px-2 py-0.5 font-mono text-[11px] font-medium text-neutral-600">
                                {item.skuCode}
                              </span>
                            </div>

                            <h3 className="mt-2">
                              <Link
                                to={`/products/${item.productSlug}`}
                                className="inline-flex min-h-11 items-center text-base font-bold leading-snug text-[#1D1D1F] transition-colors hover:text-[#D70018] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D70018]"
                              >
                                <span className="line-clamp-2">{item.productName}</span>
                              </Link>
                            </h3>

                            {/* Flash Price & VND Savings */}
                            <div className="mt-2 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                              <span className="text-2xl font-extrabold tracking-tight text-[#D70018] tabular-nums">
                                {formatVnd(item.flashPrice)}
                              </span>
                              {item.originalPrice > item.flashPrice && (
                                <span className="text-xs font-medium text-neutral-500 line-through tabular-nums">
                                  {formatVnd(item.originalPrice)}
                                </span>
                              )}
                            </div>

                            {savingsAmount > 0 && (
                              <div className="mt-2">
                                <span className="inline-flex items-center rounded-md border border-[#FAD2D6] bg-[#FFF5F5] px-2.5 py-0.5 text-xs font-bold text-[#D70018] tabular-nums">
                                  Tiết kiệm {formatVnd(savingsAmount)}
                                </span>
                              </div>
                            )}

                            {/* Visual Sold Progress Bar & Per-User Limit */}
                            <div className="mt-4 border-t border-neutral-100 pt-3.5">
                              <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                                <span className="inline-flex min-w-0 items-center gap-1 font-bold text-[#1D1D1F]">
                                  <Flame
                                    className={`h-3.5 w-3.5 shrink-0 ${
                                      isSoldOut
                                        ? 'text-neutral-400'
                                        : 'fill-[#EE4D2D] text-[#D70018]'
                                    }`}
                                    aria-hidden="true"
                                  />
                                  <span className="truncate">
                                    {isSoldOut
                                      ? 'Đã cháy suất'
                                      : `Đã bán ${sold}/${item.saleStock} suất`}
                                  </span>
                                </span>
                                <span
                                  className={`shrink-0 font-bold ${
                                    isSoldOut
                                      ? 'text-neutral-500'
                                      : item.remainingStock <= 5
                                        ? 'text-[#D70018]'
                                        : 'text-neutral-600'
                                  }`}
                                >
                                  {isSoldOut ? 'Hết suất' : `Còn ${item.remainingStock} suất`}
                                </span>
                              </div>

                              <div
                                role="progressbar"
                                aria-label={`Tiến độ suất bán ${item.productName}`}
                                aria-valuenow={sold}
                                aria-valuemin={0}
                                aria-valuemax={item.saleStock}
                                className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[#FFE2E5]"
                              >
                                <div
                                  className={`h-full rounded-full transition-all duration-300 motion-reduce:transition-none ${
                                    isSoldOut
                                      ? 'bg-neutral-400'
                                      : soldPct >= 80
                                        ? 'bg-[#D70018]'
                                        : 'bg-[#EE4D2D]'
                                  }`}
                                  style={{ width: `${fillWidth}%` }}
                                />
                              </div>

                              <p className="mt-2 text-xs font-medium text-neutral-600 tabular-nums">
                                Giới hạn tối đa {item.perUserLimit} suất / tài khoản
                              </p>
                            </div>
                          </div>

                          {/* 44px+ Primary CTA */}
                          <button
                            type="button"
                            disabled={!canBuy}
                            onClick={() => handleOpenBuy(campaign, item)}
                            className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#D70018] px-4 py-3 text-sm font-extrabold text-white transition duration-200 hover:bg-[#EE4D2D] active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D70018] disabled:cursor-not-allowed disabled:bg-neutral-200 disabled:text-neutral-500 disabled:active:scale-100 motion-reduce:transition-none"
                          >
                            <Zap className="h-4 w-4 fill-current" aria-hidden="true" />
                            <span>
                              {ended
                                ? 'Chiến dịch đã kết thúc'
                                : !item.isWarmedUp
                                  ? 'Đang chờ Warmup Redis'
                                  : !started
                                    ? 'Chưa tới giờ mở bán'
                                    : isSoldOut
                                      ? 'Đã hết suất Flash Sale'
                                      : 'Giữ suất Flash Sale'}
                            </span>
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
      )}

      {/* Accessible Instant Reserve Modal & 3-Step 202 Async Queue Stepper */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
          <div
            className="fixed inset-0 bg-[#1D1D1F]/55"
            onClick={() => {
              if (!pollingIdemKey && !reserveMutation.isPending) {
                setSelected(null);
              }
            }}
            aria-hidden="true"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="flash-reserve-dialog-title"
            className="relative z-10 max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-neutral-200 bg-white p-5 shadow-2xl sm:p-6"
          >
            {/* Dialog Header */}
            <div className="flex items-start justify-between gap-4 border-b border-neutral-200 pb-4">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-md bg-[#FFF5F5] px-2.5 py-1 text-xs font-extrabold uppercase tracking-wider text-[#D70018]">
                  <Zap className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  {pollingIdemKey ? 'HTTP 202 · Hàng đợi bất đồng bộ' : 'Giữ suất Flash Sale tức thì'}
                </span>
                <h2
                  id="flash-reserve-dialog-title"
                  className="mt-1.5 text-lg font-extrabold tracking-tight text-[#1D1D1F] sm:text-xl"
                >
                  {pollingIdemKey
                    ? 'Đang khởi tạo đơn hàng Flash Sale'
                    : 'Xác nhận thông tin giữ suất'}
                </h2>
              </div>

              {!pollingIdemKey && (
                <button
                  type="button"
                  disabled={reserveMutation.isPending}
                  onClick={() => setSelected(null)}
                  aria-label="Đóng hộp thoại giữ suất"
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-neutral-200 bg-white text-neutral-600 transition hover:bg-neutral-100 hover:text-[#1D1D1F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D70018] disabled:opacity-50"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Selected Item Summary Card with ProductVisual Thumbnail */}
            <div className="mt-4 flex items-center gap-3.5 rounded-xl border border-[#FAD2D6] bg-[#FFF5F5] p-3.5">
              <ProductVisual
                name={selected.item.productName}
                category={selected.item.productName}
                slug={selected.item.productSlug}
                brand={selected.item.skuCode}
                thumbnailUrl={selected.item.productThumbnailUrl}
                zoomOnHover={false}
                className="h-16 w-20 shrink-0 rounded-lg border border-[#FAD2D6] bg-white"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-[#1D1D1F]">
                  {selected.item.productName}
                </p>
                <p className="mt-0.5 truncate text-xs text-neutral-600">
                  {formatAttributes(selected.item.attributes)} ·{' '}
                  <span className="font-mono">{selected.item.skuCode}</span>
                </p>
                <div className="mt-1.5 flex flex-wrap items-baseline gap-2">
                  <span className="text-base font-extrabold text-[#D70018] tabular-nums">
                    {formatVnd(selected.item.flashPrice)}
                  </span>
                  {selected.item.originalPrice > selected.item.flashPrice && (
                    <span className="text-xs text-neutral-500 line-through tabular-nums">
                      {formatVnd(selected.item.originalPrice)}
                    </span>
                  )}
                  <span className="rounded bg-white px-1.5 py-0.5 text-[11px] font-bold text-[#1D1D1F] tabular-nums">
                    SL: {quantity}
                  </span>
                </div>
              </div>
            </div>

            {pollingIdemKey ? (
              /* 3-Step Real-Time Async Pipeline (202 Accepted) */
              <div className="mt-5 space-y-5" aria-live="polite">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-[#F5F5F7] px-3.5 py-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#1D1D1F]">
                    <Loader2
                      className="h-4 w-4 shrink-0 text-[#D70018] motion-safe:animate-spin"
                      aria-hidden="true"
                    />
                    <span className="font-mono">
                      Idempotency: {pollingIdemKey.slice(0, 12)}...
                    </span>
                  </div>
                  <span className="rounded-md border border-[#FAD2D6] bg-white px-2.5 py-1 font-mono text-xs font-bold text-[#D70018] tabular-nums">
                    Poll #{pollAttempts}/20
                  </span>
                </div>

                <ol className="space-y-3" aria-label="Tiến trình xử lý đơn hàng bất đồng bộ">
                  {/* Step 1: Redis Lua Atomic Lock */}
                  <li className="flex items-start gap-3.5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-extrabold text-[#1D1D1F]">
                          1. Redis Lua đã khóa suất
                        </p>
                        <span className="rounded-md bg-emerald-600 px-2 py-0.5 text-[11px] font-bold text-white">
                          202 Accepted
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-neutral-700 tabular-nums">
                        Đã trừ nguyên tử {quantity} suất trên RAM và xác thực hạn mức tài khoản
                        {reserveMutation.data?.resp
                          ? ` (còn lại ${reserveMutation.data.resp.remainingStock} suất trên Redis).`
                          : '.'}
                      </p>
                    </div>
                  </li>

                  {/* Step 2: RabbitMQ Consumer Creating Order */}
                  <li className="flex items-start gap-3.5 rounded-xl border border-[#FAD2D6] bg-[#FFF5F5] p-3.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#D70018] text-white">
                      <Loader2
                        className="h-4 w-4 motion-safe:animate-spin"
                        aria-hidden="true"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-extrabold text-[#1D1D1F]">
                          2. RabbitMQ Consumer đang tạo đơn
                        </p>
                        <span className="rounded-md border border-[#FAD2D6] bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-[#D70018] tabular-nums">
                          Đang đồng bộ · Lần {pollAttempts}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-neutral-700">
                        Worker bất đồng bộ đang tiêu thụ sự kiện từ hàng đợi RabbitMQ và ghi bản
                        ghi đơn hàng vào PostgreSQL.
                      </p>
                    </div>
                  </li>

                  {/* Step 3: Payment Redirect */}
                  <li className="flex items-start gap-3.5 rounded-xl border border-neutral-200 bg-[#F5F5F7] p-3.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-neutral-300 bg-white font-mono text-xs font-extrabold text-neutral-600">
                      3
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-bold text-neutral-700">
                          3. Chuyển hướng thanh toán
                        </p>
                        <span className="rounded-md border border-neutral-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-neutral-500">
                          Tự động
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-neutral-600">
                        Hệ thống sẽ chuyển thẳng sang trang chi tiết đơn hàng để giữ kho 15 phút và
                        thanh toán ngay khi hoàn tất.
                      </p>
                    </div>
                  </li>
                </ol>
              </div>
            ) : (
              /* Reservation Shipping & Quantity Form */
              <form onSubmit={handleConfirmReserve} className="mt-5 space-y-4">
                {(reserveMutation.isError || pollError) && (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800"
                  >
                    <div className="flex items-start gap-2.5">
                      <AlertCircle
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#D70018]"
                        aria-hidden="true"
                      />
                      <div className="space-y-2">
                        <p>{pollError ?? extractApiErrorMessage(reserveMutation.error)}</p>
                        {pollError && (
                          <Link
                            to="/orders"
                            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 py-2 text-xs font-bold text-[#D70018] hover:bg-red-50"
                          >
                            <span>Kiểm tra danh sách đơn hàng</span>
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Accessible 44px+ Quantity Control */}
                <div className="flex flex-col justify-between gap-3 rounded-xl border border-neutral-200 bg-[#F5F5F7] p-3.5 sm:flex-row sm:items-center">
                  <div>
                    <label
                      htmlFor="fs-qty"
                      className="block text-sm font-bold text-[#1D1D1F]"
                    >
                      Số lượng giữ suất
                    </label>
                    <p className="text-xs text-neutral-600 tabular-nums">
                      Tối đa {maxModalQty} suất khả dụng cho tài khoản của bạn
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={quantity <= 1}
                      onClick={() => setQuantity((prev) => Math.max(1, prev - 1))}
                      aria-label="Giảm số lượng"
                      className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-neutral-300 bg-white text-[#1D1D1F] transition hover:bg-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D70018] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Minus className="h-4 w-4" aria-hidden="true" />
                    </button>

                    <input
                      id="fs-qty"
                      type="number"
                      min={1}
                      max={maxModalQty}
                      value={quantity}
                      onChange={(e) => {
                        const parsed = Number(e.target.value);
                        const nextQty = Number.isNaN(parsed)
                          ? 1
                          : Math.min(maxModalQty, Math.max(1, parsed));
                        setQuantity(nextQty);
                      }}
                      className="h-11 w-16 rounded-xl border border-neutral-300 bg-white px-2 text-center text-sm font-extrabold text-[#1D1D1F] tabular-nums focus:border-[#1D1D1F] focus:ring-2 focus:ring-[#D70018]/20 focus:outline-none"
                    />

                    <button
                      type="button"
                      disabled={quantity >= maxModalQty}
                      onClick={() => setQuantity((prev) => Math.min(maxModalQty, prev + 1))}
                      aria-label="Tăng số lượng"
                      className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-neutral-300 bg-white text-[#1D1D1F] transition hover:bg-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D70018] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Shipping Form — All fields with visible <label htmlFor> and 44px+ height */}
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="fs-recipient-name"
                      className="block text-xs font-bold text-[#1D1D1F]"
                    >
                      Họ và tên người nhận
                    </label>
                    <input
                      id="fs-recipient-name"
                      type="text"
                      required
                      autoComplete="name"
                      value={shipping.recipientName}
                      onChange={(e) =>
                        setShipping({ ...shipping, recipientName: e.target.value })
                      }
                      className="mt-1.5 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3.5 text-sm text-[#1D1D1F] transition focus:border-[#1D1D1F] focus:ring-2 focus:ring-[#D70018]/20 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="fs-phone"
                      className="block text-xs font-bold text-[#1D1D1F]"
                    >
                      Số điện thoại liên hệ
                    </label>
                    <input
                      id="fs-phone"
                      type="tel"
                      required
                      autoComplete="tel"
                      value={shipping.phone}
                      onChange={(e) => setShipping({ ...shipping, phone: e.target.value })}
                      className="mt-1.5 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3.5 text-sm text-[#1D1D1F] tabular-nums transition focus:border-[#1D1D1F] focus:ring-2 focus:ring-[#D70018]/20 focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="fs-street"
                      className="block text-xs font-bold text-[#1D1D1F]"
                    >
                      Địa chỉ nhận hàng
                    </label>
                    <input
                      id="fs-street"
                      type="text"
                      required
                      autoComplete="street-address"
                      value={shipping.street}
                      onChange={(e) => setShipping({ ...shipping, street: e.target.value })}
                      className="mt-1.5 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3.5 text-sm text-[#1D1D1F] transition focus:border-[#1D1D1F] focus:ring-2 focus:ring-[#D70018]/20 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="fs-ward"
                      className="block text-xs font-bold text-[#1D1D1F]"
                    >
                      Phường / Xã
                    </label>
                    <input
                      id="fs-ward"
                      type="text"
                      required
                      value={shipping.ward}
                      onChange={(e) => setShipping({ ...shipping, ward: e.target.value })}
                      className="mt-1.5 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3.5 text-sm text-[#1D1D1F] transition focus:border-[#1D1D1F] focus:ring-2 focus:ring-[#D70018]/20 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="fs-district"
                      className="block text-xs font-bold text-[#1D1D1F]"
                    >
                      Quận / Huyện
                    </label>
                    <input
                      id="fs-district"
                      type="text"
                      required
                      value={shipping.district}
                      onChange={(e) => setShipping({ ...shipping, district: e.target.value })}
                      className="mt-1.5 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3.5 text-sm text-[#1D1D1F] transition focus:border-[#1D1D1F] focus:ring-2 focus:ring-[#D70018]/20 focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="fs-city"
                      className="block text-xs font-bold text-[#1D1D1F]"
                    >
                      Tỉnh / Thành phố
                    </label>
                    <input
                      id="fs-city"
                      type="text"
                      required
                      autoComplete="address-level1"
                      value={shipping.city}
                      onChange={(e) => setShipping({ ...shipping, city: e.target.value })}
                      className="mt-1.5 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3.5 text-sm text-[#1D1D1F] transition focus:border-[#1D1D1F] focus:ring-2 focus:ring-[#D70018]/20 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Modal Footer Summary & 44px+ Submit CTA */}
                <div className="flex flex-col justify-between gap-4 border-t border-neutral-200 pt-4 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-xs font-semibold text-neutral-500">Tổng thanh toán</p>
                    <p className="text-xl font-extrabold tracking-tight text-[#D70018] tabular-nums">
                      {formatVnd(selected.item.flashPrice * quantity)}
                    </p>
                    {modalUnitSavings > 0 && (
                      <p className="text-xs font-bold text-emerald-700 tabular-nums">
                        Tiết kiệm {formatVnd(modalUnitSavings * quantity)}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center">
                    <button
                      type="button"
                      disabled={reserveMutation.isPending}
                      onClick={() => setSelected(null)}
                      className="inline-flex min-h-11 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-sm font-bold text-[#1D1D1F] transition hover:bg-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D70018] disabled:opacity-50"
                    >
                      Đóng hộp thoại
                    </button>

                    <button
                      type="submit"
                      disabled={reserveMutation.isPending}
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#D70018] px-5 py-2.5 text-sm font-extrabold text-white transition duration-200 hover:bg-[#EE4D2D] active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D70018] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
                    >
                      {reserveMutation.isPending ? (
                        <>
                          <Loader2
                            className="h-4 w-4 motion-safe:animate-spin"
                            aria-hidden="true"
                          />
                          <span>Đang khóa suất Redis...</span>
                        </>
                      ) : (
                        <>
                          <Zap className="h-4 w-4 fill-current" aria-hidden="true" />
                          <span>Xác nhận giữ suất</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
