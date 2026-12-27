import { useEffect, useState, type ChangeEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Database,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
  ShoppingCart,
  Truck,
  Zap,
} from 'lucide-react';
import { catalogApi } from '@/features/catalog/api/catalogApi';
import { useCartStore } from '@/features/cart/store/cartStore';
import { ProductVisual } from '@/shared/components/ProductVisual';
import type { ProductSkuDto } from '@/shared/types/api';
import {
  calcDiscountPercent,
  extractApiErrorMessage,
  formatAttributes,
  formatVnd,
} from '@/shared/utils/format';

const CATEGORY_LABELS: Record<string, string> = {
  Smartphones: 'Điện thoại',
  Laptops: 'Laptop',
  Audio: 'Âm thanh',
  Accessories: 'Phụ kiện',
};

const SERVICE_COMMITMENTS = [
  {
    title: 'Bảo hành 12 tháng',
    detail: 'Chính hãng toàn quốc',
    icon: ShieldCheck,
  },
  {
    title: '1 đổi 1 30 ngày',
    detail: 'Lỗi phần cứng NSX',
    icon: RotateCcw,
  },
  {
    title: 'Giao nhanh 2H',
    detail: 'Miễn phí vận chuyển',
    icon: Truck,
  },
] as const;

function resolveCategoryLabel(rawCategory: string): string {
  return CATEGORY_LABELS[rawCategory] ?? rawCategory;
}

function ProductDetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="Đang tải chi tiết sản phẩm">
      <div className="mb-6 flex items-center justify-between gap-3">
        <div className="h-9 w-48 animate-pulse rounded-lg bg-[#E8E8ED] motion-reduce:animate-none" />
        <div className="h-9 w-36 animate-pulse rounded-lg bg-[#E8E8ED] motion-reduce:animate-none" />
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
        <div className="rounded-2xl border border-neutral-200/80 bg-white p-4 sm:p-5 lg:col-span-5">
          <div className="aspect-square w-full animate-pulse rounded-xl bg-[#E8E8ED] motion-reduce:animate-none" />
          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {[0, 1, 2].map((slot) => (
              <div
                key={slot}
                className="h-16 animate-pulse rounded-xl bg-[#F5F5F7] motion-reduce:animate-none"
              />
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-neutral-200/80 bg-white p-5 sm:p-8 lg:col-span-7">
          <div className="h-4 w-32 animate-pulse rounded bg-[#E8E8ED] motion-reduce:animate-none" />
          <div className="mt-3 h-9 w-3/4 animate-pulse rounded bg-[#E8E8ED] motion-reduce:animate-none" />
          <div className="mt-4 space-y-2">
            <div className="h-4 w-full animate-pulse rounded bg-[#E8E8ED] motion-reduce:animate-none" />
            <div className="h-4 w-5/6 animate-pulse rounded bg-[#E8E8ED] motion-reduce:animate-none" />
          </div>
          <div className="mt-6 h-24 w-full animate-pulse rounded-xl bg-[#F5F5F7] motion-reduce:animate-none" />
          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {[0, 1].map((slot) => (
              <div
                key={slot}
                className="h-18 animate-pulse rounded-xl bg-[#F5F5F7] motion-reduce:animate-none"
              />
            ))}
          </div>
          <div className="mt-6 h-24 w-full animate-pulse rounded-xl bg-[#F5F5F7] motion-reduce:animate-none" />
          <div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="h-12 animate-pulse rounded-xl bg-[#E8E8ED] motion-reduce:animate-none" />
            <div className="h-12 animate-pulse rounded-xl bg-[#E8E8ED] motion-reduce:animate-none" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const addItem = useCartStore((s) => s.addItem);
  const closeDrawer = useCartStore((s) => s.closeDrawer);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['product', slug],
    queryFn: () => catalogApi.getProductBySlug(slug ?? ''),
    enabled: Boolean(slug),
  });

  const [selectedSkuId, setSelectedSkuId] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [justAdded, setJustAdded] = useState<boolean>(false);

  const product = data?.product;
  const activeSkus = product?.skus ?? [];

  useEffect(() => {
    if (activeSkus.length > 0 && !activeSkus.some((s) => s.id === selectedSkuId)) {
      const firstAvailable = activeSkus.find((s) => s.availableQuantity > 0) ?? activeSkus[0];
      setSelectedSkuId(firstAvailable.id);
      setQuantity(1);
    }
  }, [activeSkus, selectedSkuId]);

  const selectedSku: ProductSkuDto | undefined = activeSkus.find((s) => s.id === selectedSkuId);

  if (isLoading) {
    return <ProductDetailSkeleton />;
  }

  if (isError || !product) {
    return (
      <div
        role="alert"
        className="mx-auto max-w-xl rounded-2xl border border-red-200 bg-white p-8 text-center shadow-2xs"
      >
        <p className="text-base font-extrabold text-[#1D1D1F]">
          {extractApiErrorMessage(error, 'Không tìm thấy sản phẩm.')}
        </p>
        <p className="mt-1.5 text-sm text-neutral-500">
          Sản phẩm có thể đã ngừng kinh doanh hoặc đường dẫn không chính xác.
        </p>
        <Link
          to="/"
          className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#1D1D1F] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Quay về danh sách sản phẩm
        </Link>
      </div>
    );
  }

  const discount = selectedSku
    ? calcDiscountPercent(selectedSku.originalPrice, selectedSku.price)
    : null;
  const maxStock = selectedSku?.availableQuantity ?? 0;
  const selectedAttributesLabel = selectedSku ? formatAttributes(selectedSku.attributes) : '';

  const totalPhysical = selectedSku ? Math.max(selectedSku.stockQuantity, 0) : 0;
  const availablePct =
    selectedSku && totalPhysical > 0
      ? Math.min(100, Math.max(0, Math.round((selectedSku.availableQuantity / totalPhysical) * 100)))
      : 0;
  const reservedPct =
    selectedSku && totalPhysical > 0
      ? Math.min(
          100 - availablePct,
          Math.max(0, Math.round((selectedSku.reservedQuantity / totalPhysical) * 100))
        )
      : 0;

  const handleQuantityInput = (e: ChangeEvent<HTMLInputElement>) => {
    const parsed = Number.parseInt(e.target.value, 10);
    if (Number.isNaN(parsed)) {
      setQuantity(1);
      return;
    }
    const upperBound = Math.max(1, maxStock);
    setQuantity(Math.min(upperBound, Math.max(1, parsed)));
  };

  const pushToCart = (): boolean => {
    if (!selectedSku || maxStock <= 0) return false;

    addItem({
      skuId: selectedSku.id,
      productId: product.id,
      productSlug: product.slug,
      productName: product.name,
      skuCode: selectedSku.skuCode,
      attributesLabel: selectedAttributesLabel,
      unitPrice: selectedSku.price,
      originalPrice: selectedSku.originalPrice,
      quantity: Math.min(quantity, maxStock),
      maxStock,
    });
    return true;
  };

  const handleAddToCart = () => {
    if (!pushToCart()) return;
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1800);
  };

  const handleBuyNow = () => {
    if (!pushToCart()) return;
    closeDrawer();
    navigate('/checkout');
  };

  const categoryLabel = resolveCategoryLabel(product.category);
  const savingsAmount =
    selectedSku?.originalPrice && selectedSku.originalPrice > selectedSku.price
      ? selectedSku.originalPrice - selectedSku.price
      : 0;

  return (
    <div data-enter className="pb-32 sm:pb-0">
      {/* Top Breadcrumb + Redis Read-Aside Cache Badge */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Đường dẫn sản phẩm">
          <ol className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#6E6E73] sm:text-sm">
            <li>
              <Link
                to="/"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-[#6E6E73] transition hover:bg-white hover:text-[#1D1D1F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F]"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Sản phẩm</span>
              </Link>
            </li>
            <li aria-hidden="true">
              <ChevronRight className="h-3.5 w-3.5 text-neutral-400" />
            </li>
            <li className="px-1 text-[#6E6E73]">{categoryLabel}</li>
            <li aria-hidden="true">
              <ChevronRight className="h-3.5 w-3.5 text-neutral-400" />
            </li>
            <li
              aria-current="page"
              className="max-w-[190px] truncate px-1 font-bold text-[#1D1D1F] sm:max-w-xs"
            >
              {product.name}
            </li>
          </ol>
        </nav>

        {data.cacheStatus && (
          <div
            title="Trạng thái Redis Read-Aside Cache từ phản hồi HTTP X-Cache"
            className="inline-flex items-center gap-2 rounded-lg border border-neutral-200/90 bg-white px-3 py-2 font-mono text-xs text-neutral-600 shadow-2xs"
          >
            <Database className="h-3.5 w-3.5 text-neutral-500" aria-hidden="true" />
            <span>X-Cache:</span>
            <span
              className={`inline-flex items-center gap-1.5 font-bold ${
                data.cacheStatus === 'HIT' ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  data.cacheStatus === 'HIT' ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
                aria-hidden="true"
              />
              {data.cacheStatus}
            </span>
          </div>
        )}
      </div>

      {/* Main 2-Column Flagship PDP Showcase */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
        {/* Left Column: Sticky Product Visual Showcase + Service Commitments */}
        <div className="lg:sticky lg:top-24 lg:col-span-5">
          <div className="rounded-2xl border border-neutral-200/90 bg-white p-4 shadow-2xs sm:p-5">
            <div className="group relative overflow-hidden rounded-xl border border-neutral-200/80 bg-[#F5F5F7]">
              <ProductVisual
                name={product.name}
                category={product.category}
                slug={product.slug}
                brand={product.brand}
                thumbnailUrl={product.thumbnailUrl}
                className="aspect-square"
                zoomOnHover
              />

              {discount && (
                <span className="absolute top-3.5 left-3.5 rounded-lg bg-[#D70018] px-2.5 py-1 text-xs font-extrabold text-white shadow-xs tabular-nums">
                  -{discount}%
                </span>
              )}

              {selectedSku && (
                <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-center justify-between gap-2 rounded-lg border border-neutral-200/90 bg-white px-3 py-2 text-xs shadow-xs">
                  <span className="truncate font-bold text-[#1D1D1F]">
                    {selectedAttributesLabel}
                  </span>
                  <span className="shrink-0 rounded bg-[#F5F5F7] px-2 py-0.5 font-mono text-[11px] font-semibold text-neutral-700">
                    {selectedSku.skuCode}
                  </span>
                </div>
              )}
            </div>

            {/* 3 Crisp Service Commitment Cards */}
            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {SERVICE_COMMITMENTS.map(({ title, detail, icon: Icon }) => (
                <div
                  key={title}
                  className="flex items-center gap-3 rounded-xl border border-neutral-200/80 bg-[#F5F5F7] p-3 sm:flex-col sm:items-center sm:gap-1.5 sm:text-center"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-neutral-200/90 bg-white text-[#1D1D1F]">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#1D1D1F]">{title}</p>
                    <p className="mt-0.5 text-[11px] font-medium text-[#6E6E73]">{detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Configuration, Price, SKU Variant Chips, Stock Allocation, CTAs */}
        <div className="rounded-2xl border border-neutral-200/90 bg-white p-5 shadow-2xs sm:p-8 lg:col-span-7">
          {/* Brand Eyebrow & Live Stock Status */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#6E6E73]">
              {product.brand && (
                <>
                  <span className="rounded-md bg-[#F5F5F7] px-2.5 py-1 text-[#1D1D1F]">
                    {product.brand}
                  </span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span>{categoryLabel}</span>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold tabular-nums ${
                maxStock > 0
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-neutral-100 text-neutral-600'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  maxStock > 0 ? 'bg-emerald-500' : 'bg-neutral-400'
                }`}
                aria-hidden="true"
              />
              {maxStock > 0 ? `Sẵn kho (${maxStock} máy)` : 'Tạm hết hàng'}
            </span>
          </div>

          {/* Product Title & Description */}
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-[#1D1D1F] sm:text-3xl lg:text-[34px] lg:leading-[1.15]">
            {product.name}
          </h1>

          {product.description && (
            <p className="mt-3 text-sm leading-relaxed text-[#6E6E73] sm:text-[15px]">
              {product.description}
            </p>
          )}

          {/* High-Contrast Price Panel */}
          {selectedSku && (
            <div className="mt-6 rounded-xl border border-neutral-200/90 bg-[#F5F5F7] p-4 sm:p-5">
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="text-3xl font-extrabold tracking-tight text-[#D70018] tabular-nums sm:text-[34px]">
                  {formatVnd(selectedSku.price)}
                </span>

                {selectedSku.originalPrice && selectedSku.originalPrice > selectedSku.price && (
                  <span className="text-base font-medium text-neutral-400 line-through tabular-nums">
                    {formatVnd(selectedSku.originalPrice)}
                  </span>
                )}

                {discount && (
                  <span className="rounded-md bg-[#D70018] px-2.5 py-0.5 text-xs font-extrabold text-white tabular-nums">
                    -{discount}%
                  </span>
                )}
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-[#6E6E73]">
                <span>Giá đã bao gồm VAT</span>
                <span aria-hidden="true">·</span>
                <span>
                  Mã SKU:{' '}
                  <strong className="font-mono font-bold text-[#1D1D1F]">
                    {selectedSku.skuCode}
                  </strong>
                </span>
                {savingsAmount > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      Tiết kiệm{' '}
                      <strong className="font-bold text-[#D70018]">
                        {formatVnd(savingsAmount)}
                      </strong>
                    </span>
                  </>
                )}
              </div>
            </div>
          )}

          {/* 44px+ SKU Variant Chips */}
          <div className="mt-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2
                id="pdp-sku-heading"
                className="text-xs font-extrabold uppercase tracking-wider text-[#1D1D1F]"
              >
                Chọn phiên bản ({activeSkus.length} tùy chọn)
              </h2>
              {selectedSku && (
                <span className="text-xs font-semibold text-[#6E6E73]">
                  Đang chọn: <strong className="text-[#1D1D1F]">{selectedAttributesLabel}</strong>
                </span>
              )}
            </div>

            <div
              role="group"
              aria-labelledby="pdp-sku-heading"
              className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2"
            >
              {activeSkus.map((sku) => {
                const isSelected = sku.id === selectedSkuId;
                const outOfStock = sku.availableQuantity <= 0;

                return (
                  <button
                    key={sku.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      setSelectedSkuId(sku.id);
                      setQuantity(1);
                    }}
                    className={`relative flex min-h-[68px] flex-col justify-between rounded-xl border-2 px-4 py-3 text-left transition duration-150 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D70018] motion-reduce:transform-none motion-reduce:transition-none ${
                      isSelected
                        ? 'border-[#D70018] bg-[#FFF5F5] text-[#1D1D1F] ring-1 ring-[#D70018]/15'
                        : 'border-neutral-200 bg-white text-[#1D1D1F] hover:border-neutral-400'
                    } ${outOfStock && !isSelected ? 'opacity-65' : ''}`}
                  >
                    {isSelected && (
                      <span
                        aria-hidden="true"
                        className="absolute top-0 right-0 flex h-5 w-5 items-center justify-center rounded-tr-[9px] rounded-bl-lg bg-[#D70018] text-white"
                      >
                        <Check className="h-3 w-3 stroke-[3]" />
                      </span>
                    )}

                    <span className="pr-6 text-sm font-bold leading-snug text-[#1D1D1F]">
                      {formatAttributes(sku.attributes)}
                    </span>

                    <div className="mt-1.5 flex items-center justify-between gap-2 text-xs tabular-nums">
                      <span
                        className={`font-extrabold ${
                          isSelected ? 'text-[#D70018]' : 'text-[#1D1D1F]'
                        }`}
                      >
                        {formatVnd(sku.price)}
                      </span>
                      <span
                        className={
                          outOfStock
                            ? 'font-semibold text-neutral-400'
                            : 'font-semibold text-emerald-700'
                        }
                      >
                        {outOfStock ? 'Hết hàng' : `Còn ${sku.availableQuantity}`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Visual Stock Allocation Bar (Vật lý / Đang giữ chỗ / Khả dụng) */}
          {selectedSku && (
            <div className="mt-6 rounded-xl border border-neutral-200/90 bg-[#F5F5F7] p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#1D1D1F]">
                  Phân bổ tồn kho SKU
                </h2>
                <span className="font-mono text-[11px] font-semibold text-[#6E6E73] tabular-nums">
                  Khả dụng {availablePct}%
                </span>
              </div>

              {/* Segmented allocation bar */}
              <div
                aria-hidden="true"
                className="mt-2.5 flex h-2.5 w-full overflow-hidden rounded-full bg-neutral-200/90"
              >
                <div
                  className="h-full bg-emerald-600 transition-all duration-300 motion-reduce:transition-none"
                  style={{ width: `${availablePct}%` }}
                />
                <div
                  className="h-full bg-amber-500 transition-all duration-300 motion-reduce:transition-none"
                  style={{ width: `${reservedPct}%` }}
                />
              </div>

              <div className="mt-3.5 grid grid-cols-3 gap-2 border-t border-neutral-200/80 pt-3 text-xs tabular-nums">
                <div>
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#6E6E73]">
                    <span className="h-2 w-2 rounded-full bg-[#1D1D1F]" aria-hidden="true" />
                    Vật lý
                  </span>
                  <p className="mt-0.5 text-sm font-extrabold text-[#1D1D1F]">
                    {selectedSku.stockQuantity}
                  </p>
                </div>

                <div className="border-x border-neutral-200/80 px-2.5">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#6E6E73]">
                    <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden="true" />
                    Đang giữ chỗ
                  </span>
                  <p className="mt-0.5 text-sm font-extrabold text-amber-700">
                    {selectedSku.reservedQuantity}
                  </p>
                </div>

                <div className="pl-1">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#6E6E73]">
                    <span className="h-2 w-2 rounded-full bg-emerald-600" aria-hidden="true" />
                    Khả dụng
                  </span>
                  <p className="mt-0.5 text-sm font-extrabold text-emerald-700">
                    {selectedSku.availableQuantity}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Accessible Quantity Stepper + Dual CTAs */}
          <div className="mt-7 border-t border-neutral-200 pt-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <label
                  htmlFor="pdp-quantity-input"
                  className="block text-xs font-extrabold uppercase tracking-wider text-[#1D1D1F]"
                >
                  Số lượng đặt mua
                </label>
                <p className="mt-0.5 text-xs font-medium text-[#6E6E73] tabular-nums">
                  {maxStock > 0
                    ? `Tối đa ${maxStock} sản phẩm cho phiên bản này`
                    : 'Phiên bản này hiện đã hết suất khả dụng'}
                </p>
              </div>

              <div className="inline-flex items-center rounded-xl border border-neutral-300 bg-white">
                <button
                  type="button"
                  disabled={quantity <= 1 || maxStock <= 0}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Giảm số lượng"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-l-xl text-[#1D1D1F] transition hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Minus className="h-4 w-4" aria-hidden="true" />
                </button>

                <input
                  id="pdp-quantity-input"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={Math.max(1, maxStock)}
                  disabled={maxStock <= 0}
                  value={quantity}
                  onChange={handleQuantityInput}
                  className="h-11 w-14 border-x border-neutral-200 bg-transparent text-center text-sm font-extrabold text-[#1D1D1F] tabular-nums outline-none focus:bg-[#F5F5F7] disabled:opacity-50 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />

                <button
                  type="button"
                  disabled={quantity >= maxStock || maxStock <= 0}
                  onClick={() => setQuantity((q) => Math.min(maxStock, q + 1))}
                  aria-label="Tăng số lượng"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-r-xl text-[#1D1D1F] transition hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                disabled={!selectedSku || maxStock <= 0}
                onClick={handleAddToCart}
                aria-live="polite"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 border-[#1D1D1F] bg-white px-5 py-3 text-sm font-extrabold text-[#1D1D1F] transition duration-150 hover:-translate-y-px hover:bg-[#F5F5F7] active:translate-y-px active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F] disabled:cursor-not-allowed disabled:border-neutral-200 disabled:text-neutral-400 disabled:hover:translate-y-0 motion-reduce:transform-none motion-reduce:transition-none"
              >
                {justAdded ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                    Đã thêm vào giỏ
                  </>
                ) : (
                  <>
                    <ShoppingCart className="h-4 w-4" aria-hidden="true" />
                    Thêm vào giỏ
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={!selectedSku || maxStock <= 0}
                onClick={handleBuyNow}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#EE4D2D] px-6 py-3 text-sm font-extrabold text-white transition duration-150 hover:-translate-y-px hover:bg-[#D70018] active:translate-y-px active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D70018] disabled:cursor-not-allowed disabled:bg-neutral-200 disabled:text-neutral-500 disabled:hover:translate-y-0 motion-reduce:transform-none motion-reduce:transition-none"
              >
                <Zap className="h-4 w-4 fill-current" aria-hidden="true" />
                {maxStock > 0 ? 'Mua ngay' : 'Tạm hết hàng'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Sticky Mobile Bottom Buy Bar (< 640px) */}
      <div
        role="region"
        aria-label="Thanh mua nhanh trên di động"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-neutral-200 bg-white px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(29,29,31,0.08)] sm:hidden"
      >
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <span className="truncate text-xs font-semibold text-[#6E6E73]">
            {selectedAttributesLabel || product.name}
          </span>
          {selectedSku && (
            <span className="shrink-0 text-base font-extrabold text-[#D70018] tabular-nums">
              {formatVnd(selectedSku.price)}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={!selectedSku || maxStock <= 0}
            onClick={handleAddToCart}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border-2 border-[#1D1D1F] bg-white px-3 py-2.5 text-xs font-extrabold text-[#1D1D1F] transition active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F] disabled:cursor-not-allowed disabled:border-neutral-200 disabled:text-neutral-400"
          >
            {justAdded ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                Đã thêm
              </>
            ) : (
              <>
                <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
                Thêm giỏ
              </>
            )}
          </button>

          <button
            type="button"
            disabled={!selectedSku || maxStock <= 0}
            onClick={handleBuyNow}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-[#EE4D2D] px-3 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#D70018] active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D70018] disabled:cursor-not-allowed disabled:bg-neutral-200 disabled:text-neutral-500"
          >
            <Zap className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            {maxStock > 0 ? 'Mua ngay' : 'Hết hàng'}
          </button>
        </div>
      </div>
    </div>
  );
}
