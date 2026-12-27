import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Flame, Zap } from 'lucide-react';
import { flashSaleApi } from '@/features/flash-sale/api/flashSaleApi';
import { CountdownClock } from '@/shared/components/CountdownClock';
import { ProductVisual } from '@/shared/components/ProductVisual';
import { useServerTimeOffset } from '@/shared/hooks/useServerTimeOffset';
import {
  calcDiscountPercent,
  formatAttributes,
  formatVnd,
} from '@/shared/utils/format';

export function FlashSaleBanner() {
  const { data } = useQuery({
    queryKey: ['flash-sales', 'active'],
    queryFn: flashSaleApi.getActive,
    refetchInterval: 10_000,
  });

  const { nowMs } = useServerTimeOffset(data?.serverTimeUtc);
  const campaign = data?.flashSales[0];

  if (!campaign) {
    return null;
  }

  const isStarted = Date.parse(campaign.startsAt) <= nowMs;
  const isEnded = Date.parse(campaign.endsAt) <= nowMs;
  const targetIso = isStarted ? campaign.endsAt : campaign.startsAt;
  const countdownLabel = isEnded
    ? 'Đã kết thúc'
    : isStarted
      ? 'Kết thúc sau'
      : 'Mở bán sau';

  return (
    <section
      aria-labelledby="homepage-flash-sale-heading"
      className="mb-8 overflow-hidden rounded-2xl border border-[#FAD2D6] bg-[#FFF5F5]"
    >
      {/* Editorial high-urgency header strip */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#FAD2D6] bg-[#FFE8EA]/65 px-4 py-4 sm:px-6 lg:flex-row lg:items-center">
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3.5">
          <span className="inline-flex items-center gap-2 rounded-lg bg-[#D70018] px-3 py-1.5 text-xs font-extrabold uppercase tracking-wider text-white">
            <span className="relative flex h-2 w-2" aria-hidden="true">
              {!isEnded && (
                <span className="absolute inline-flex h-full w-full rounded-full bg-white opacity-75 motion-safe:animate-ping" />
              )}
              <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
            </span>
            <Zap className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            Flash Sale
          </span>

          <h2
            id="homepage-flash-sale-heading"
            className="text-lg font-extrabold tracking-tight text-[#1D1D1F] sm:text-xl"
          >
            {campaign.name}
          </h2>

          <span className="hidden rounded-md border border-[#FAD2D6] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1D1D1F] xl:inline-flex">
            Khóa suất nguyên tử Redis Lua
          </span>

          <div className="w-full pt-0.5 sm:w-auto sm:pt-0">
            <CountdownClock
              targetIso={targetIso}
              nowMs={nowMs}
              label={countdownLabel}
              tone={isEnded ? 'dark' : 'danger'}
              size="md"
            />
          </div>
        </div>

        <Link
          to="/flash-sale"
          className="group/cta inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#FAD2D6] bg-white px-4 py-2.5 text-xs font-extrabold text-[#D70018] transition duration-200 hover:border-[#D70018] hover:bg-[#D70018] hover:text-white active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D70018] motion-reduce:transition-none sm:w-auto"
        >
          <span>Săn tất cả deal Flash Sale</span>
          <ArrowRight
            className="h-4 w-4 transition-transform duration-200 group-hover/cta:translate-x-0.5 motion-reduce:transition-none"
            aria-hidden="true"
          />
        </Link>
      </div>

      {/* 4-column deal grid */}
      <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 sm:p-6 lg:grid-cols-4">
        {campaign.items.slice(0, 4).map((item) => {
          const sold = Math.max(0, item.saleStock - item.remainingStock);
          const soldPct =
            item.saleStock > 0
              ? Math.min(100, Math.round((sold / item.saleStock) * 100))
              : 0;
          const discount = calcDiscountPercent(item.originalPrice, item.flashPrice);
          const isSoldOut = item.remainingStock <= 0;
          const fillWidth = isSoldOut
            ? 100
            : sold === 0
              ? 6
              : Math.max(10, soldPct);

          return (
            <Link
              key={item.id}
              to="/flash-sale"
              className="group flex flex-col overflow-hidden rounded-xl border border-[#FAD2D6]/90 bg-white transition duration-200 hover:-translate-y-0.5 hover:border-[#D70018]/50 hover:shadow-md active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D70018] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
            >
              <div className="relative border-b border-neutral-100">
                <ProductVisual
                  name={item.productName}
                  category={item.productName}
                  slug={item.productSlug}
                  brand={item.skuCode}
                  thumbnailUrl={item.productThumbnailUrl}
                  className="aspect-[4/3]"
                />
                {discount !== null && (
                  <span className="absolute top-2.5 left-2.5 rounded-md bg-[#D70018] px-2 py-0.5 text-xs font-extrabold text-white tabular-nums shadow-xs">
                    -{discount}%
                  </span>
                )}
                <span className="absolute top-2.5 right-2.5 rounded-md bg-[#1D1D1F]/85 px-2 py-0.5 text-[11px] font-semibold text-white tabular-nums">
                  Tối đa {item.perUserLimit}/khách
                </span>
              </div>

              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <p className="truncate text-[11px] font-semibold text-neutral-500">
                    {formatAttributes(item.attributes)}
                  </p>
                  <h3 className="mt-1 line-clamp-2 text-sm font-bold leading-snug text-[#1D1D1F] transition-colors group-hover:text-[#D70018]">
                    {item.productName}
                  </h3>

                  <div className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <span className="text-lg font-extrabold tracking-tight text-[#D70018] tabular-nums">
                      {formatVnd(item.flashPrice)}
                    </span>
                    {item.originalPrice > item.flashPrice && (
                      <span className="text-xs font-medium text-neutral-500 line-through tabular-nums">
                        {formatVnd(item.originalPrice)}
                      </span>
                    )}
                  </div>
                </div>

                {/* High-contrast sold progress bar — collision-free at 320px/390px */}
                <div className="mt-4 border-t border-neutral-100 pt-3">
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
                        isSoldOut ? 'text-neutral-500' : 'text-[#D70018]'
                      }`}
                    >
                      {soldPct}%
                    </span>
                  </div>

                  <div
                    role="progressbar"
                    aria-label={`Tiến độ bán ${item.productName}`}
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
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
