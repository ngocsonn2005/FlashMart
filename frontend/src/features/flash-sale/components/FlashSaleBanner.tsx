import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Flame, Zap } from 'lucide-react';
import { flashSaleApi } from '@/features/flash-sale/api/flashSaleApi';
import { CountdownClock } from '@/shared/components/CountdownClock';
import { ProductVisual } from '@/shared/components/ProductVisual';
import { useServerTimeOffset } from '@/shared/hooks/useServerTimeOffset';
import { calcDiscountPercent, formatVnd } from '@/shared/utils/format';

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
  const targetIso = isStarted ? campaign.endsAt : campaign.startsAt;
  const countdownLabel = isStarted ? 'Kết thúc sau' : 'Bắt đầu sau';

  return (
    <section className="mb-8 overflow-hidden rounded-2xl border border-[#FAD2D6] bg-[#FFF5F5]">
      {/* Flash Sale header strip */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#FAD2D6]/80 bg-[#FFE8EA]/70 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-[#D70018] px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-white">
            <Zap className="h-3.5 w-3.5 fill-current" />
            Flash Sale
          </span>
          <h2 className="text-lg font-extrabold tracking-tight text-[#1D1D1F]">
            {campaign.name}
          </h2>
          <CountdownClock
            targetIso={targetIso}
            nowMs={nowMs}
            label={countdownLabel}
            tone="danger"
            size="md"
          />
        </div>

        <Link
          to="/flash-sale"
          className="inline-flex items-center gap-1 text-xs font-bold text-[#D70018] hover:underline"
        >
          Xem tất cả deal sốc
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {/* Flash Sale item cards */}
      <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 sm:p-6 lg:grid-cols-4">
        {campaign.items.slice(0, 4).map((item) => {
          const sold = Math.max(0, item.saleStock - item.remainingStock);
          const soldPct =
            item.saleStock > 0 ? Math.min(100, Math.round((sold / item.saleStock) * 100)) : 0;
          const discount = calcDiscountPercent(item.originalPrice, item.flashPrice);
          const isSoldOut = item.remainingStock <= 0;

          return (
            <Link
              key={item.id}
              to="/flash-sale"
              className="group flex flex-col overflow-hidden rounded-xl border border-neutral-200/80 bg-white transition duration-200 hover:-translate-y-0.5 hover:border-[#D70018]/40 hover:shadow-md"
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
                  <span className="absolute top-2.5 left-2.5 rounded-md bg-[#D70018] px-2 py-0.5 text-[11px] font-extrabold text-white">
                    -{discount}%
                  </span>
                )}
                <span className="absolute right-2.5 bottom-2.5 rounded bg-black/75 px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                  Max {item.perUserLimit}/khách
                </span>
              </div>

              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <h3 className="line-clamp-2 text-sm font-bold leading-snug text-[#1D1D1F] group-hover:text-[#D70018]">
                    {item.productName}
                  </h3>
                  <div className="mt-2.5 flex flex-wrap items-baseline gap-2">
                    <span className="text-base font-extrabold text-[#D70018] tabular-nums">
                      {formatVnd(item.flashPrice)}
                    </span>
                    <span className="text-xs text-neutral-400 line-through tabular-nums">
                      {formatVnd(item.originalPrice)}
                    </span>
                  </div>
                </div>

                {/* Vivid sold progress bar */}
                <div className="mt-3.5">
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
                        : `Đã bán ${sold}/${item.saleStock} suất`}
                    </span>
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
