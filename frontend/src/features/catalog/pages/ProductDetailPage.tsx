import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Check,
  Database,
  Loader2,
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
  const [justAdded, setJustAdded] = useState(false);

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
    return (
      <div className="flex items-center justify-center gap-2 py-24 text-sm text-neutral-600">
        <Loader2 className="h-4 w-4 animate-spin text-[#D70018]" />
        Đang tải chi tiết sản phẩm...
      </div>
    );
  }

  if (isError || !product) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
        <p className="text-sm font-bold text-red-700">
          {extractApiErrorMessage(error, 'Không tìm thấy sản phẩm.')}
        </p>
        <Link to="/" className="mt-4 inline-block text-sm font-bold text-[#1D1D1F] underline">
          Quay lại trang sản phẩm
        </Link>
      </div>
    );
  }

  const discount = selectedSku ? calcDiscountPercent(selectedSku.originalPrice, selectedSku.price) : null;
  const maxStock = selectedSku?.availableQuantity ?? 0;

  const pushToCart = () => {
    if (!selectedSku || maxStock <= 0) return false;

    addItem({
      skuId: selectedSku.id,
      productId: product.id,
      productSlug: product.slug,
      productName: product.name,
      skuCode: selectedSku.skuCode,
      attributesLabel: formatAttributes(selectedSku.attributes),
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

  return (
    <div>
      {/* Top Breadcrumb + Cache Indicator */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-neutral-600 transition hover:text-[#1D1D1F]"
        >
          <ArrowLeft className="h-4 w-4" />
          Danh sách sản phẩm
        </Link>

        {data.cacheStatus && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3 py-1 font-mono text-xs text-neutral-600">
            <Database className="h-3.5 w-3.5 text-neutral-500" />
            Redis Cache:{' '}
            <strong className={data.cacheStatus === 'HIT' ? 'text-emerald-700' : 'text-amber-700'}>
              {data.cacheStatus}
            </strong>
          </span>
        )}
      </div>

      {/* Main 2-Column Product Showcase */}
      <div className="grid grid-cols-1 gap-8 rounded-2xl border border-neutral-200/90 bg-white p-6 sm:p-8 lg:grid-cols-12">
        {/* Left: Product Image + Trust Commitments */}
        <div className="lg:col-span-5">
          <div className="group relative overflow-hidden rounded-xl border border-neutral-200 bg-[#F5F5F7]">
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
              <span className="absolute top-3.5 left-3.5 rounded-md bg-[#D70018] px-2.5 py-1 text-xs font-extrabold text-white">
                Giảm {discount}%
              </span>
            )}
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-neutral-200/80 bg-[#F5F5F7] p-3 text-center">
              <ShieldCheck className="mx-auto h-4 w-4 text-[#D70018]" />
              <p className="mt-1.5 text-[11px] font-semibold text-[#1D1D1F]">Chính hãng 100%</p>
            </div>
            <div className="rounded-xl border border-neutral-200/80 bg-[#F5F5F7] p-3 text-center">
              <RotateCcw className="mx-auto h-4 w-4 text-[#D70018]" />
              <p className="mt-1.5 text-[11px] font-semibold text-[#1D1D1F]">1 đổi 1 30 ngày</p>
            </div>
            <div className="rounded-xl border border-neutral-200/80 bg-[#F5F5F7] p-3 text-center">
              <Truck className="mx-auto h-4 w-4 text-[#D70018]" />
              <p className="mt-1.5 text-[11px] font-semibold text-[#1D1D1F]">Giao nhanh 2H</p>
            </div>
          </div>
        </div>

        {/* Right: Details, Price, Variant Chips, Actions */}
        <div className="flex flex-col justify-between lg:col-span-7">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-neutral-500">
              <span>{product.category}</span>
              {product.brand && (
                <>
                  <span>·</span>
                  <span className="text-[#1D1D1F]">{product.brand}</span>
                </>
              )}
            </div>

            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#1D1D1F] sm:text-3xl">
              {product.name}
            </h1>

            {product.description && (
              <p className="mt-3 text-sm leading-relaxed text-neutral-600">{product.description}</p>
            )}

            {/* Price Box */}
            {selectedSku && (
              <div className="mt-5 rounded-xl border border-neutral-200/80 bg-[#F5F5F7] p-4 sm:p-5">
                <div className="flex flex-wrap items-baseline gap-3">
                  <span className="text-3xl font-extrabold text-[#D70018] tabular-nums">
                    {formatVnd(selectedSku.price)}
                  </span>
                  {selectedSku.originalPrice && selectedSku.originalPrice > selectedSku.price && (
                    <span className="text-base font-medium text-neutral-400 line-through tabular-nums">
                      {formatVnd(selectedSku.originalPrice)}
                    </span>
                  )}
                  {discount && (
                    <span className="rounded-md bg-[#D70018] px-2 py-0.5 text-xs font-extrabold text-white">
                      -{discount}%
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-xs font-medium text-neutral-500">
                  Giá đã bao gồm VAT · Mã SKU: <span className="font-mono font-semibold text-[#1D1D1F]">{selectedSku.skuCode}</span>
                </p>
              </div>
            )}

            {/* SKU Variant Chips */}
            <div className="mt-6">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wide text-[#1D1D1F]">
                  Chọn phiên bản ({activeSkus.length} tùy chọn)
                </p>
                {selectedSku && (
                  <span className="text-xs font-semibold text-emerald-700 tabular-nums">
                    {selectedSku.availableQuantity > 0
                      ? `Sẵn sàng giao (${selectedSku.availableQuantity} sp)`
                      : 'Tạm hết hàng'}
                  </span>
                )}
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {activeSkus.map((sku) => {
                  const isSelected = sku.id === selectedSkuId;
                  const outOfStock = sku.availableQuantity <= 0;

                  return (
                    <button
                      key={sku.id}
                      type="button"
                      onClick={() => {
                        setSelectedSkuId(sku.id);
                        setQuantity(1);
                      }}
                      className={`relative flex flex-col rounded-xl border-2 px-4 py-3 text-left transition ${
                        isSelected
                          ? 'border-[#D70018] bg-[#FFF5F5] text-[#1D1D1F]'
                          : 'border-neutral-200 bg-white text-[#1D1D1F] hover:border-neutral-400'
                      } ${outOfStock && !isSelected ? 'opacity-60' : ''}`}
                    >
                      {isSelected && (
                        <span className="absolute top-0 right-0 flex h-5 w-5 items-center justify-center rounded-tr-lg rounded-bl-lg bg-[#D70018] text-white">
                          <Check className="h-3 w-3 stroke-[3]" />
                        </span>
                      )}
                      <span className="pr-5 text-sm font-bold">{formatAttributes(sku.attributes)}</span>
                      <div className="mt-1 flex items-center justify-between text-xs tabular-nums">
                        <span className={`font-bold ${isSelected ? 'text-[#D70018]' : 'text-neutral-700'}`}>
                          {formatVnd(sku.price)}
                        </span>
                        <span className={outOfStock ? 'font-semibold text-red-600' : 'text-neutral-500'}>
                          {outOfStock ? 'Hết hàng' : `Còn ${sku.availableQuantity}`}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Real-time inventory breakdown */}
            {selectedSku && (
              <div className="mt-5 grid grid-cols-3 gap-3 rounded-xl border border-neutral-200 bg-white p-3 text-center text-xs tabular-nums">
                <div>
                  <p className="text-neutral-500">Tồn kho vật lý</p>
                  <p className="mt-0.5 text-sm font-bold text-[#1D1D1F]">{selectedSku.stockQuantity}</p>
                </div>
                <div className="border-x border-neutral-200">
                  <p className="text-neutral-500">Đang giữ chỗ</p>
                  <p className="mt-0.5 text-sm font-bold text-amber-700">{selectedSku.reservedQuantity}</p>
                </div>
                <div>
                  <p className="text-neutral-500">Khả dụng ngay</p>
                  <p className="mt-0.5 text-sm font-bold text-emerald-700">{selectedSku.availableQuantity}</p>
                </div>
              </div>
            )}
          </div>

          {/* Quantity + Primary CTAs */}
          <div className="mt-7 border-t border-neutral-200 pt-5">
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center rounded-lg border border-neutral-300 bg-white">
                <button
                  type="button"
                  disabled={quantity <= 1}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="px-3 py-3 text-neutral-700 hover:bg-neutral-100 disabled:opacity-40"
                  aria-label="Giảm số lượng"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="min-w-12 text-center text-sm font-bold tabular-nums">{quantity}</span>
                <button
                  type="button"
                  disabled={quantity >= maxStock}
                  onClick={() => setQuantity((q) => Math.min(maxStock, q + 1))}
                  className="px-3 py-3 text-neutral-700 hover:bg-neutral-100 disabled:opacity-40"
                  aria-label="Tăng số lượng"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={!selectedSku || maxStock <= 0}
                onClick={handleAddToCart}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border-2 border-[#1D1D1F] bg-white px-5 py-2.5 text-sm font-bold text-[#1D1D1F] transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:border-neutral-200 disabled:text-neutral-400"
              >
                {justAdded ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-600" />
                    Đã thêm vào giỏ
                  </>
                ) : (
                  <>
                    <ShoppingCart className="h-4 w-4" />
                    Thêm vào giỏ
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={!selectedSku || maxStock <= 0}
                onClick={handleBuyNow}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#EE4D2D] px-6 py-3 text-sm font-extrabold text-white transition hover:bg-[#D70018] disabled:cursor-not-allowed disabled:bg-neutral-200 disabled:text-neutral-500"
              >
                <Zap className="h-4 w-4 fill-current" />
                {maxStock > 0 ? 'Mua ngay' : 'Tạm hết hàng'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
