import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Headphones,
  Keyboard,
  Laptop,
  Layers,
  LayoutGrid,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Truck,
  X,
  Zap,
} from 'lucide-react';
import { catalogApi } from '@/features/catalog/api/catalogApi';
import { FlashSaleBanner } from '@/features/flash-sale/components/FlashSaleBanner';
import { ProductVisual } from '@/shared/components/ProductVisual';
import type { ProductListQuery } from '@/shared/types/api';
import { extractApiErrorMessage, formatVnd } from '@/shared/utils/format';

const HERO_IMAGE =
  'https://images.unsplash.com/photo-1522252234503-e356532cafd5?auto=format&fit=crop&w=1400&q=85';

type SortOptionValue = NonNullable<ProductListQuery['sortBy']>;

const CATEGORIES = [
  {
    key: 'All',
    label: 'Tất cả',
    heading: 'Danh mục sản phẩm chính hãng',
    icon: LayoutGrid,
  },
  {
    key: 'Smartphones',
    label: 'Điện thoại',
    heading: 'Điện thoại Flagship chính hãng',
    icon: Smartphone,
  },
  {
    key: 'Laptops',
    label: 'Laptop',
    heading: 'Laptop & Máy trạm di động',
    icon: Laptop,
  },
  {
    key: 'Audio',
    label: 'Âm thanh',
    heading: 'Tai nghe & Thiết bị âm thanh',
    icon: Headphones,
  },
  {
    key: 'Accessories',
    label: 'Phụ kiện',
    heading: 'Bàn phím cơ & Phụ kiện cao cấp',
    icon: Keyboard,
  },
] as const;

const CATEGORY_LABELS: Record<string, string> = {
  Smartphones: 'Điện thoại',
  Laptops: 'Laptop',
  Audio: 'Âm thanh',
  Accessories: 'Phụ kiện',
};

const SORT_OPTIONS: ReadonlyArray<{ value: SortOptionValue; label: string }> = [
  { value: 'newest', label: 'Mới nhất' },
  { value: 'price_asc', label: 'Giá thấp → cao' },
  { value: 'price_desc', label: 'Giá cao → thấp' },
  { value: 'name_asc', label: 'Tên A → Z' },
];

const SKELETON_SLOTS = [0, 1, 2, 3, 4, 5, 6, 7] as const;

function resolveCategoryLabel(rawCategory: string): string {
  return CATEGORY_LABELS[rawCategory] ?? rawCategory;
}

export function CatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlSearch = searchParams.get('search') ?? '';

  const [category, setCategory] = useState<string>('All');
  const [sortBy, setSortBy] = useState<SortOptionValue>('newest');
  const [page, setPage] = useState<number>(1);

  useEffect(() => {
    setPage(1);
  }, [urlSearch]);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['products', { search: urlSearch, category, sortBy, page }],
    queryFn: () =>
      catalogApi.listProducts({
        search: urlSearch || undefined,
        category: category === 'All' ? undefined : category,
        sortBy,
        page,
        pageSize: 12,
      }),
  });

  const activeCategoryMeta =
    CATEGORIES.find((item) => item.key === category) ?? CATEGORIES[0];

  const hasActiveFilters = category !== 'All' || urlSearch.trim().length > 0;

  const clearSearch = () => {
    setSearchParams({});
    setPage(1);
  };

  const clearAllFilters = () => {
    setCategory('All');
    setSortBy('newest');
    setSearchParams({});
    setPage(1);
  };

  return (
    <div>
      {/* First-screen Flagship Hardware Hero */}
      <section
        data-enter
        aria-labelledby="catalog-hero-heading"
        className="mb-8 overflow-hidden rounded-2xl border border-neutral-200/90 bg-[#1D1D1F] text-white shadow-xs"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="flex flex-col justify-between p-6 sm:p-10 lg:col-span-7 lg:p-12">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D70018] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-white">
                <Zap className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                FlashMart Official Flagship
              </span>

              <h1
                id="catalog-hero-heading"
                className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-[42px] lg:leading-[1.12]"
              >
                Điện thoại, Laptop &amp; Phụ kiện Flagship chính hãng
              </h1>

              <p className="mt-3.5 max-w-xl text-sm leading-relaxed text-neutral-300 sm:text-base">
                Mở bán trực tiếp iPhone 16 Pro Max, MacBook Pro M4 Pro, Galaxy S25 Ultra, tai nghe
                chống ồn và bàn phím cơ cao cấp với tồn kho đồng bộ theo từng mã SKU.
              </p>

              <div className="mt-4">
                <span className="inline-flex flex-wrap items-center gap-2 rounded-lg border border-white/15 bg-white/[0.06] px-3.5 py-2 font-mono text-xs font-semibold text-neutral-200 tabular-nums">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full bg-emerald-400"
                    aria-hidden="true"
                  />
                  Giữ suất nguyên tử &lt; 5ms · Hoàn kho tự động 15 phút
                </span>
              </div>

              <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <Link
                  to="/flash-sale"
                  className="group inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#EE4D2D] px-6 py-3 text-sm font-extrabold text-white transition duration-150 hover:-translate-y-px hover:bg-[#D70018] active:translate-y-px active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EE4D2D] motion-reduce:transform-none motion-reduce:transition-none sm:w-auto"
                >
                  <Zap className="h-4 w-4 fill-current" aria-hidden="true" />
                  Săn Flash Sale
                </Link>

                <a
                  href="#catalog-grid"
                  className="group inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-neutral-600 bg-transparent px-6 py-3 text-sm font-bold text-white transition duration-150 hover:-translate-y-px hover:border-neutral-400 hover:bg-white/10 active:translate-y-px active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-reduce:transform-none motion-reduce:transition-none sm:w-auto"
                >
                  Xem danh mục
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transform-none"
                    aria-hidden="true"
                  />
                </a>
              </div>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-3 border-t border-white/10 pt-5 text-xs font-medium text-neutral-300 sm:grid-cols-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0 text-neutral-200" aria-hidden="true" />
                <span>Bảo hành chính hãng 12 tháng</span>
              </div>
              <div className="flex items-center gap-2">
                <Truck className="h-4 w-4 shrink-0 text-neutral-200" aria-hidden="true" />
                <span>Giao nhanh 2H miễn phí</span>
              </div>
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 shrink-0 text-neutral-200" aria-hidden="true" />
                <span>Tồn kho SKU thời gian thực</span>
              </div>
            </div>
          </div>

          <div
            data-enter-media
            className="relative aspect-[16/10] w-full overflow-hidden bg-neutral-900 lg:col-span-5 lg:aspect-auto lg:min-h-full"
          >
            <img
              src={HERO_IMAGE}
              alt="Bàn làm việc phần cứng công nghệ với MacBook Pro và màn hình lập trình"
              fetchPriority="high"
              className="h-full w-full object-cover object-center"
            />
            <div
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#1D1D1F]/70 via-transparent to-transparent lg:bg-gradient-to-r lg:from-[#1D1D1F]/75 lg:via-transparent lg:to-transparent"
              aria-hidden="true"
            />
          </div>
        </div>
      </section>

      {/* Tactile Category Rail */}
      <section aria-labelledby="category-rail-heading" className="mb-8">
        <h2 id="category-rail-heading" className="sr-only">
          Chọn danh mục thiết bị
        </h2>
        <div
          role="group"
          aria-label="Danh mục thiết bị công nghệ"
          className="grid grid-cols-2 gap-2.5 sm:grid-cols-5 sm:gap-3"
        >
          {CATEGORIES.map(({ key, label, icon: Icon }, index) => {
            const active = category === key;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setCategory(key);
                  setPage(1);
                }}
                className={`inline-flex min-h-12 items-center justify-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-bold transition duration-150 active:translate-y-px active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F] motion-reduce:transform-none motion-reduce:transition-none ${
                  index === 0 ? 'col-span-2 sm:col-span-1' : ''
                } ${
                  active
                    ? 'border-[#1D1D1F] bg-[#1D1D1F] text-white shadow-xs'
                    : 'border-neutral-200/90 bg-white text-[#1D1D1F] hover:-translate-y-px hover:border-neutral-400 hover:bg-neutral-50'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${active ? 'text-white' : 'text-neutral-500'}`}
                  aria-hidden="true"
                />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Live Flash Sale Band */}
      <FlashSaleBanner />

      {/* Catalog Grid Header + Active Filters + Segmented Sort */}
      <section id="catalog-grid" aria-labelledby="catalog-grid-heading" className="scroll-mt-20">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="flex flex-wrap items-center gap-3">
            <h2
              id="catalog-grid-heading"
              className="text-xl font-extrabold tracking-tight text-[#1D1D1F] sm:text-2xl"
            >
              {activeCategoryMeta.heading}
            </h2>
            {data && !isLoading && (
              <span className="inline-flex items-center rounded-full border border-neutral-200/90 bg-white px-3 py-1 text-xs font-bold text-neutral-700 tabular-nums">
                {data.totalCount} sản phẩm
              </span>
            )}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <span className="text-xs font-bold uppercase tracking-wider text-neutral-500">
              Sắp xếp:
            </span>
            <div
              role="group"
              aria-label="Sắp xếp danh sách sản phẩm"
              className="grid w-full grid-cols-2 gap-1 rounded-xl border border-neutral-200/90 bg-white p-1 sm:inline-flex sm:w-auto"
            >
              {SORT_OPTIONS.map((opt) => {
                const isSelected = sortBy === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      setSortBy(opt.value);
                      setPage(1);
                    }}
                    className={`inline-flex min-h-11 items-center justify-center rounded-lg px-3.5 py-2 text-xs font-bold transition duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F] motion-reduce:transition-none ${
                      isSelected
                        ? 'bg-[#1D1D1F] text-white shadow-2xs'
                        : 'text-neutral-600 hover:bg-[#F5F5F7] hover:text-[#1D1D1F]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Active Search / Category Filter Bar */}
        {hasActiveFilters && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-neutral-200/90 bg-white px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-neutral-500">Bộ lọc đang bật:</span>

              {category !== 'All' && (
                <button
                  type="button"
                  onClick={() => {
                    setCategory('All');
                    setPage(1);
                  }}
                  aria-label={`Bỏ lọc danh mục ${activeCategoryMeta.label}`}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-neutral-300 bg-[#F5F5F7] px-3 py-2 text-xs font-bold text-[#1D1D1F] transition hover:border-neutral-400 hover:bg-neutral-200/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F]"
                >
                  <span>Danh mục: {activeCategoryMeta.label}</span>
                  <X className="h-3.5 w-3.5 text-neutral-500" aria-hidden="true" />
                </button>
              )}

              {urlSearch.trim().length > 0 && (
                <button
                  type="button"
                  onClick={clearSearch}
                  aria-label={`Xóa từ khóa tìm kiếm ${urlSearch}`}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-neutral-300 bg-[#F5F5F7] px-3 py-2 text-xs font-bold text-[#1D1D1F] transition hover:border-neutral-400 hover:bg-neutral-200/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F]"
                >
                  <span>Từ khóa: &ldquo;{urlSearch}&rdquo;</span>
                  <X className="h-3.5 w-3.5 text-neutral-500" aria-hidden="true" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={clearAllFilters}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold text-[#1D1D1F] underline decoration-neutral-400 underline-offset-4 transition hover:bg-[#F5F5F7] hover:decoration-[#1D1D1F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Xóa bộ lọc
            </button>
          </div>
        )}

        {/* 8-Card Skeleton Grid (Zero CLS) */}
        {isLoading && (
          <div
            aria-busy="true"
            aria-label="Đang tải danh sách sản phẩm"
            className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
          >
            {SKELETON_SLOTS.map((slot) => (
              <div
                key={slot}
                className="flex flex-col overflow-hidden rounded-2xl border border-neutral-200/80 bg-white"
              >
                <div className="relative aspect-[4/3] w-full animate-pulse border-b border-neutral-100 bg-[#E8E8ED] motion-reduce:animate-none">
                  <div className="absolute top-3 left-3 h-5 w-16 rounded-md bg-white/80" />
                </div>
                <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
                  <div>
                    <div className="h-3.5 w-20 animate-pulse rounded bg-[#E8E8ED] motion-reduce:animate-none" />
                    <div className="mt-2 min-h-[2.75rem] space-y-2">
                      <div className="h-4 w-full animate-pulse rounded bg-[#E8E8ED] motion-reduce:animate-none" />
                      <div className="h-4 w-3/4 animate-pulse rounded bg-[#E8E8ED] motion-reduce:animate-none" />
                    </div>
                  </div>

                  <div className="mt-4">
                    <div className="h-6 w-32 animate-pulse rounded bg-[#E8E8ED] motion-reduce:animate-none" />
                    <div className="mt-3.5 flex items-center justify-between border-t border-neutral-100 pt-3">
                      <div className="h-3.5 w-24 animate-pulse rounded bg-[#E8E8ED] motion-reduce:animate-none" />
                      <div className="h-3.5 w-16 animate-pulse rounded bg-[#E8E8ED] motion-reduce:animate-none" />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* API Error State */}
        {isError && (
          <div
            role="alert"
            className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm font-medium text-red-800"
          >
            {extractApiErrorMessage(error)}
          </div>
        )}

        {/* Empty Result State */}
        {!isLoading && data && data.items.length === 0 && (
          <div className="mt-6 rounded-2xl border border-neutral-200/90 bg-white p-12 text-center sm:p-16">
            <p className="text-base font-extrabold text-[#1D1D1F]">
              Không tìm thấy sản phẩm phù hợp
            </p>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-neutral-500">
              Thử chuyển sang danh mục thiết bị khác hoặc xóa bộ lọc tìm kiếm hiện tại để xem toàn
              bộ kho hàng chính hãng.
            </p>
            <button
              type="button"
              onClick={clearAllFilters}
              className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#1D1D1F] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-neutral-800 active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F]"
            >
              Xem tất cả sản phẩm
            </button>
          </div>
        )}

        {/* High-Craft Product Grid */}
        {!isLoading && data && data.items.length > 0 && (
          <>
            <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {data.items.map((product) => {
                const inStock = product.totalAvailableStock > 0;
                const lowStock = inStock && product.totalAvailableStock <= 5;
                const hasPriceRange = product.maxPrice > product.minPrice;

                return (
                  <Link
                    key={product.id}
                    to={`/products/${product.slug}`}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-neutral-200/90 bg-white transition duration-200 ease-out hover:-translate-y-0.5 hover:border-neutral-300 hover:shadow-[0_12px_24px_-8px_rgba(29,29,31,0.10)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D70018] motion-reduce:transform-none motion-reduce:transition-none"
                  >
                    <div className="relative border-b border-neutral-100">
                      <ProductVisual
                        name={product.name}
                        category={product.category}
                        slug={product.slug}
                        brand={product.brand}
                        thumbnailUrl={product.thumbnailUrl}
                        className="aspect-[4/3]"
                        zoomOnHover
                      />

                      {product.brand && (
                        <span className="absolute top-3 left-3 rounded-md border border-neutral-200/80 bg-white px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#1D1D1F] shadow-2xs">
                          {product.brand}
                        </span>
                      )}

                      {!inStock && (
                        <span className="absolute inset-x-3 bottom-3 rounded-lg bg-[#1D1D1F] py-1.5 text-center text-[11px] font-bold uppercase tracking-wider text-white">
                          Tạm hết hàng
                        </span>
                      )}
                    </div>

                    <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
                      <div>
                        <span className="text-xs font-semibold text-[#6E6E73]">
                          {resolveCategoryLabel(product.category)}
                        </span>
                        <h3 className="mt-1 line-clamp-2 min-h-[2.75rem] text-[15px] font-bold leading-snug text-[#1D1D1F] transition-colors duration-150 group-hover:text-[#D70018]">
                          {product.name}
                        </h3>
                      </div>

                      <div className="mt-4">
                        <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                          {hasPriceRange && (
                            <span className="text-xs font-semibold text-[#6E6E73]">Từ</span>
                          )}
                          <span className="text-lg font-extrabold tracking-tight text-[#D70018] tabular-nums">
                            {formatVnd(product.minPrice)}
                          </span>
                          {hasPriceRange && (
                            <span className="text-xs font-medium text-neutral-400 tabular-nums">
                              – {formatVnd(product.maxPrice)}
                            </span>
                          )}
                        </div>

                        <div className="mt-3.5 flex items-center justify-between border-t border-neutral-100 pt-3 text-xs">
                          <span
                            className={`inline-flex items-center gap-1.5 font-semibold tabular-nums ${
                              !inStock
                                ? 'text-neutral-500'
                                : lowStock
                                  ? 'text-amber-700'
                                  : 'text-emerald-700'
                            }`}
                          >
                            <span
                              className={`h-2 w-2 shrink-0 rounded-full ${
                                !inStock
                                  ? 'bg-neutral-300'
                                  : lowStock
                                    ? 'bg-amber-500'
                                    : 'bg-emerald-500'
                              }`}
                              aria-hidden="true"
                            />
                            {!inStock
                              ? 'Hết hàng'
                              : lowStock
                                ? `Chỉ còn ${product.totalAvailableStock}`
                                : `Sẵn kho ${product.totalAvailableStock}`}
                          </span>

                          <span className="inline-flex items-center gap-1 font-bold text-[#1D1D1F] transition-colors group-hover:text-[#D70018]">
                            Xem máy
                            <ArrowRight
                              className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transform-none"
                              aria-hidden="true"
                            />
                          </span>
                        </div>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>

            {data.totalPages > 1 && (
              <div className="mt-8 flex flex-col items-start justify-between gap-3 border-t border-neutral-200 pt-5 text-sm sm:flex-row sm:items-center">
                <p className="text-xs font-semibold text-neutral-600 tabular-nums">
                  Trang {data.page} / {data.totalPages} · Tổng cộng {data.totalCount} sản phẩm
                </p>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-4 py-2 text-xs font-bold text-[#1D1D1F] transition hover:bg-neutral-50 active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    Trang trước
                  </button>

                  <button
                    type="button"
                    disabled={page >= data.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-4 py-2 text-xs font-bold text-[#1D1D1F] transition hover:bg-neutral-50 active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Trang sau
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
