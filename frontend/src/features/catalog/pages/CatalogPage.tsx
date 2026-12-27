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
  LayoutGrid,
  Loader2,
  ShieldCheck,
  Smartphone,
  Sparkles,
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

const CATEGORIES = [
  { key: 'All', label: 'Tất cả', icon: LayoutGrid },
  { key: 'Smartphones', label: 'Điện thoại', icon: Smartphone },
  { key: 'Laptops', label: 'Laptop', icon: Laptop },
  { key: 'Audio', label: 'Âm thanh', icon: Headphones },
  { key: 'Accessories', label: 'Phụ kiện', icon: Keyboard },
] as const;

export function CatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlSearch = searchParams.get('search') ?? '';

  const [category, setCategory] = useState<string>('All');
  const [sortBy, setSortBy] = useState<NonNullable<ProductListQuery['sortBy']>>('newest');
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

  const clearSearch = () => {
    setSearchParams({});
    setPage(1);
  };

  return (
    <div>
      {/* Hero Banner */}
      <section className="mb-6 overflow-hidden rounded-2xl border border-neutral-200 bg-[#1D1D1F] text-white">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="flex flex-col justify-between p-7 sm:p-10 lg:col-span-7">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D70018] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white">
                <Zap className="h-3.5 w-3.5 fill-current" />
                Siêu Sale Công Nghệ 2026
              </span>
              <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-[42px] lg:leading-[1.12]">
                Flagship chính hãng.
                <br />
                Săn deal không lo hết kho ảo.
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-neutral-300 sm:text-base">
                Mở bán iPhone 16 Pro Max, MacBook Pro M4 Pro, Galaxy S25 Ultra và phụ kiện cao cấp
                với cơ chế giữ suất nguyên tử Redis Lua &amp; hoàn kho tự động.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link
                  to="/flash-sale"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#EE4D2D] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#D70018]"
                >
                  <Zap className="h-4 w-4 fill-current" />
                  Săn Flash Sale ngay
                </Link>
                <a
                  href="#catalog-grid"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-600 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/15"
                >
                  Khám phá sản phẩm
                  <ArrowRight className="h-4 w-4" />
                </a>
              </div>
            </div>

            <div className="mt-8 grid grid-cols-3 gap-4 border-t border-white/10 pt-5 text-xs text-neutral-300">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#EE4D2D]" />
                <span>Chính hãng 100%</span>
              </div>
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4 shrink-0 text-[#EE4D2D]" />
                <span>Giữ suất &lt; 5ms</span>
              </div>
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 shrink-0 text-[#EE4D2D]" />
                <span>Tồn kho real-time</span>
              </div>
            </div>
          </div>

          <div className="relative min-h-[240px] lg:col-span-5">
            <img
              src={HERO_IMAGE}
              alt="FlashMart Flagship Tech Showcase"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#1D1D1F] via-transparent to-transparent lg:bg-gradient-to-r lg:from-[#1D1D1F] lg:via-[#1D1D1F]/20 lg:to-transparent" />
          </div>
        </div>
      </section>

      {/* Quick Category Bar */}
      <section className="mb-8">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5 sm:gap-3">
          {CATEGORIES.map(({ key, label, icon: Icon }) => {
            const active = category === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setCategory(key);
                  setPage(1);
                }}
                className={`flex items-center justify-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-bold transition ${
                  active
                    ? 'border-[#1D1D1F] bg-[#1D1D1F] text-white'
                    : 'border-neutral-200 bg-white text-[#1D1D1F] hover:border-neutral-400'
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? 'text-[#EE4D2D]' : 'text-neutral-500'}`} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Live Flash Sale Band */}
      <FlashSaleBanner />

      {/* Catalog Section Header + Sort */}
      <section id="catalog-grid">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-xl font-extrabold tracking-tight text-[#1D1D1F] sm:text-2xl">
              {category === 'All' ? 'Sản phẩm nổi bật' : category}
            </h2>
            {data && (
              <span className="rounded-full bg-neutral-200/80 px-2.5 py-0.5 text-xs font-semibold text-neutral-700 tabular-nums">
                {data.totalCount} sản phẩm
              </span>
            )}
            {urlSearch && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-3 py-1 text-xs font-semibold text-[#1D1D1F]">
                Từ khóa: &ldquo;{urlSearch}&rdquo;
                <button
                  type="button"
                  onClick={clearSearch}
                  className="text-neutral-400 hover:text-[#D70018]"
                  aria-label="Xóa từ khóa tìm kiếm"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-neutral-500">Sắp xếp theo:</span>
            <div className="inline-flex rounded-lg border border-neutral-200 bg-white p-1">
              {(
                [
                  { value: 'newest', label: 'Mới nhất' },
                  { value: 'price_asc', label: 'Giá thấp → cao' },
                  { value: 'price_desc', label: 'Giá cao → thấp' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setSortBy(opt.value);
                    setPage(1);
                  }}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                    sortBy === opt.value
                      ? 'bg-[#1D1D1F] text-white'
                      : 'text-neutral-600 hover:text-[#1D1D1F]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {isLoading && (
          <div className="mt-16 flex items-center justify-center gap-2 text-sm text-neutral-600">
            <Loader2 className="h-4 w-4 animate-spin text-[#D70018]" />
            Đang tải danh sách sản phẩm...
          </div>
        )}

        {isError && (
          <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {extractApiErrorMessage(error)}
          </div>
        )}

        {!isLoading && data && data.items.length === 0 && (
          <div className="mt-8 rounded-2xl border border-neutral-200 bg-white p-14 text-center">
            <p className="text-base font-bold text-[#1D1D1F]">Không tìm thấy sản phẩm phù hợp</p>
            <p className="mt-1 text-sm text-neutral-500">
              Thử đổi danh mục hoặc xóa từ khóa tìm kiếm hiện tại.
            </p>
            <button
              type="button"
              onClick={() => {
                setCategory('All');
                clearSearch();
              }}
              className="mt-4 rounded-lg bg-[#1D1D1F] px-4 py-2 text-xs font-bold text-white hover:bg-neutral-800"
            >
              Xem tất cả sản phẩm
            </button>
          </div>
        )}

        {/* Product Grid */}
        {data && data.items.length > 0 && (
          <>
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {data.items.map((product) => {
                const inStock = product.totalAvailableStock > 0;
                const hasPriceRange = product.maxPrice > product.minPrice;

                return (
                  <Link
                    key={product.id}
                    to={`/products/${product.slug}`}
                    className="group flex flex-col overflow-hidden rounded-xl border border-neutral-200/80 bg-white transition duration-200 hover:-translate-y-0.5 hover:border-neutral-300 hover:shadow-md"
                  >
                    <div className="relative">
                      <ProductVisual
                        name={product.name}
                        category={product.category}
                        slug={product.slug}
                        brand={product.brand}
                        thumbnailUrl={product.thumbnailUrl}
                        className="aspect-[4/3]"
                      />
                      {product.brand && (
                        <span className="absolute top-3 left-3 rounded-md bg-white/95 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#1D1D1F] shadow-xs">
                          {product.brand}
                        </span>
                      )}
                      {!inStock && (
                        <span className="absolute inset-x-0 bottom-0 bg-black/75 py-1 text-center text-[11px] font-bold uppercase tracking-wide text-white">
                          Tạm hết hàng
                        </span>
                      )}
                    </div>

                    <div className="flex flex-1 flex-col justify-between p-4">
                      <div>
                        <span className="text-[11px] font-semibold text-neutral-500">
                          {product.category}
                        </span>
                        <h3 className="mt-1 line-clamp-2 min-h-[2.5rem] text-sm font-bold leading-snug text-[#1D1D1F] group-hover:text-[#D70018]">
                          {product.name}
                        </h3>
                      </div>

                      <div className="mt-4">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <span className="text-lg font-extrabold text-[#D70018] tabular-nums">
                            {formatVnd(product.minPrice)}
                          </span>
                          {hasPriceRange && (
                            <span className="text-xs font-medium text-neutral-400 tabular-nums">
                              – {formatVnd(product.maxPrice)}
                            </span>
                          )}
                        </div>

                        <div className="mt-3 flex items-center justify-between border-t border-neutral-100 pt-2.5 text-xs">
                          <span
                            className={`font-semibold tabular-nums ${
                              inStock ? 'text-emerald-700' : 'text-neutral-400'
                            }`}
                          >
                            {inStock ? `Còn ${product.totalAvailableStock} sản phẩm` : 'Hết hàng'}
                          </span>
                          <span className="font-semibold text-[#1D1D1F] group-hover:text-[#D70018]">
                            Chi tiết →
                          </span>
                        </div>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>

            {data.totalPages > 1 && (
              <div className="mt-8 flex items-center justify-between border-t border-neutral-200 pt-4 text-sm">
                <p className="text-xs font-medium text-neutral-500 tabular-nums">
                  Trang {data.page} / {data.totalPages} · Tổng {data.totalCount} sản phẩm
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 bg-white px-3.5 py-1.5 text-xs font-bold text-[#1D1D1F] hover:bg-neutral-50 disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Trước
                  </button>
                  <button
                    type="button"
                    disabled={page >= data.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 bg-white px-3.5 py-1.5 text-xs font-bold text-[#1D1D1F] hover:bg-neutral-50 disabled:opacity-40"
                  >
                    Sau
                    <ChevronRight className="h-4 w-4" />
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
