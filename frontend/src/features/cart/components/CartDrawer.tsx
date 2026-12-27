import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Flame,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import {
  selectCartCount,
  selectCartSubtotal,
  useCartStore,
} from '@/features/cart/store/cartStore';
import { ProductVisual } from '@/shared/components/ProductVisual';
import { formatVnd } from '@/shared/utils/format';

const FREE_SHIPPING_THRESHOLD_VND = 2_000_000;

export function CartDrawer() {
  const navigate = useNavigate();
  const isOpen = useCartStore((s) => s.isDrawerOpen);
  const closeDrawer = useCartStore((s) => s.closeDrawer);
  const items = useCartStore((s) => s.items);
  const updateQuantity = useCartStore((s) => s.updateQuantity);
  const removeItem = useCartStore((s) => s.removeItem);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeDrawer();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, closeDrawer]);

  if (!isOpen) {
    return null;
  }

  const subtotal = selectCartSubtotal(items);
  const totalCount = selectCartCount(items);
  const totalSavings = items.reduce((sum, item) => {
    if (item.originalPrice && item.originalPrice > item.unitPrice) {
      return sum + (item.originalPrice - item.unitPrice) * item.quantity;
    }
    return sum;
  }, 0);

  const remainingForFreeShip = Math.max(0, FREE_SHIPPING_THRESHOLD_VND - subtotal);
  const shippingProgressPercent = Math.min(
    100,
    Math.round((subtotal / FREE_SHIPPING_THRESHOLD_VND) * 100)
  );
  const isFreeShippingUnlocked = remainingForFreeShip === 0 && subtotal > 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-drawer-heading"
      className="fixed inset-0 z-50 flex justify-end"
    >
      {/* Solid dimmed backdrop (zero heavy glassmorphism) */}
      <div
        className="fixed inset-0 bg-[#1D1D1F]/45 transition-opacity"
        onClick={closeDrawer}
        aria-hidden="true"
      />

      <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-neutral-200 bg-white text-[#1D1D1F] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F5F5F7] text-[#1D1D1F]">
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="cart-drawer-heading"
                className="text-base font-extrabold tracking-tight text-[#1D1D1F]"
              >
                Giỏ hàng của bạn
              </h2>
              <p className="text-xs text-neutral-500 tabular-nums">
                {totalCount > 0 ? `${totalCount} sản phẩm đã chọn` : 'Chưa có sản phẩm nào'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeDrawer}
            className="fm-btn inline-flex h-11 w-11 items-center justify-center rounded-xl border border-neutral-200 bg-white text-neutral-600 hover:bg-[#F5F5F7] hover:text-[#1D1D1F]"
            aria-label="Đóng giỏ hàng"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Free-Shipping Progress Indicator */}
        {items.length > 0 && (
          <div className="border-b border-neutral-200 bg-[#F5F5F7] px-5 py-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              {isFreeShippingUnlocked ? (
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                  <span>Đơn hàng đủ điều kiện Miễn phí giao nhanh 2H</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 font-medium text-[#1D1D1F]">
                  <Truck className="h-4 w-4 shrink-0 text-[#EE4D2D]" aria-hidden="true" />
                  <span>
                    Mua thêm{' '}
                    <strong className="font-bold text-[#D70018] tabular-nums">
                      {formatVnd(remainingForFreeShip)}
                    </strong>{' '}
                    để miễn phí giao nhanh 2H
                  </span>
                </span>
              )}
              <span className="font-mono text-[11px] font-bold text-neutral-600 tabular-nums">
                {shippingProgressPercent}%
              </span>
            </div>
            <div
              role="progressbar"
              aria-label="Tiến độ miễn phí vận chuyển"
              aria-valuenow={shippingProgressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-neutral-200"
            >
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  isFreeShippingUnlocked ? 'bg-emerald-600' : 'bg-[#D70018]'
                }`}
                style={{ width: `${shippingProgressPercent}%` }}
              />
            </div>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center px-4 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-neutral-200 bg-[#F5F5F7] text-neutral-500">
                <ShoppingBag className="h-7 w-7 stroke-[1.75]" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-base font-bold text-[#1D1D1F]">
                Giỏ hàng đang trống
              </h3>
              <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-neutral-500">
                Chọn thiết bị công nghệ chính hãng từ danh mục hoặc săn suất giảm sâu tại đấu
                trường Flash Sale.
              </p>

              <div className="mt-6 flex w-full flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    closeDrawer();
                    navigate('/');
                  }}
                  className="fm-btn inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#1D1D1F] px-4 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800"
                >
                  <span>Khám phá danh mục sản phẩm</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    closeDrawer();
                    navigate('/flash-sale');
                  }}
                  className="fm-btn inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#FAD2D6] bg-[#FFF5F5] px-4 py-2.5 text-sm font-bold text-[#D70018] hover:bg-[#FFE8EA]"
                >
                  <Flame className="h-4 w-4" aria-hidden="true" />
                  <span>Săn Flash Sale đang mở</span>
                </button>
              </div>
            </div>
          ) : (
            <ul className="divide-y divide-neutral-200">
              {items.map((item) => {
                const lineTotal = item.unitPrice * item.quantity;
                const hasDiscount =
                  item.originalPrice !== null && item.originalPrice > item.unitPrice;
                const atMaxStock = item.quantity >= item.maxStock;

                return (
                  <li key={item.skuId} className="py-4 first:pt-1 last:pb-1">
                    <div className="flex items-start gap-3.5">
                      {/* ProductVisual Thumbnail */}
                      <Link
                        to={`/products/${item.productSlug}`}
                        onClick={closeDrawer}
                        className="group shrink-0 overflow-hidden rounded-xl border border-neutral-200 bg-[#F5F5F7]"
                      >
                        <ProductVisual
                          name={item.productName}
                          category={item.productName}
                          slug={item.productSlug}
                          className="h-20 w-20"
                        />
                      </Link>

                      {/* Details */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            to={`/products/${item.productSlug}`}
                            onClick={closeDrawer}
                            className="line-clamp-2 text-sm font-bold leading-snug text-[#1D1D1F] hover:text-[#D70018]"
                          >
                            {item.productName}
                          </Link>
                          <button
                            type="button"
                            onClick={() => removeItem(item.skuId)}
                            className="fm-btn -mt-1 -mr-1 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-neutral-400 hover:bg-[#FFF5F5] hover:text-[#D70018]"
                            aria-label={`Xóa ${item.productName} khỏi giỏ hàng`}
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>

                        <p className="mt-0.5 text-xs text-neutral-500">
                          <span>{item.attributesLabel}</span>
                          <span className="mx-1.5 text-neutral-300">·</span>
                          <span className="font-mono text-[11px]">{item.skuCode}</span>
                        </p>

                        <div className="mt-1.5 flex flex-wrap items-baseline gap-2">
                          <span className="text-sm font-extrabold text-[#D70018] tabular-nums">
                            {formatVnd(item.unitPrice)}
                          </span>
                          {hasDiscount && item.originalPrice && (
                            <span className="text-xs text-neutral-400 line-through tabular-nums">
                              {formatVnd(item.originalPrice)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* 44px Quantity Controls & Line Subtotal */}
                    <div className="mt-3 flex items-center justify-between gap-3 pl-0 sm:pl-[94px]">
                      <div className="inline-flex h-11 items-center rounded-xl border border-neutral-300 bg-white">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.skuId, item.quantity - 1)}
                          className="fm-btn inline-flex h-11 w-11 items-center justify-center rounded-l-xl text-[#1D1D1F] hover:bg-[#F5F5F7]"
                          aria-label={`Giảm số lượng ${item.productName}`}
                        >
                          <Minus className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <span className="min-w-9 px-1 text-center font-mono text-sm font-bold text-[#1D1D1F] tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.skuId, item.quantity + 1)}
                          disabled={atMaxStock}
                          className="fm-btn inline-flex h-11 w-11 items-center justify-center rounded-r-xl text-[#1D1D1F] hover:bg-[#F5F5F7] disabled:cursor-not-allowed disabled:opacity-40"
                          aria-label={`Tăng số lượng ${item.productName}`}
                        >
                          <Plus className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="text-right">
                        <span className="block text-sm font-extrabold text-[#1D1D1F] tabular-nums">
                          {formatVnd(lineTotal)}
                        </span>
                        {atMaxStock && (
                          <span className="block text-[11px] font-medium text-amber-700 tabular-nums">
                            Tối đa {item.maxStock} sản phẩm
                          </span>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Sticky Checkout Footer */}
        {items.length > 0 && (
          <div className="border-t border-neutral-200 bg-[#F5F5F7] px-5 py-4">
            <div className="space-y-1.5 text-xs">
              {totalSavings > 0 && (
                <div className="flex items-center justify-between text-neutral-600">
                  <span>Tiết kiệm từ giá gốc</span>
                  <span className="font-bold text-[#D70018] tabular-nums">
                    -{formatVnd(totalSavings)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between text-neutral-600">
                <span>Phí giao nhanh 2H</span>
                <span
                  className={`font-semibold ${
                    isFreeShippingUnlocked ? 'text-emerald-700' : 'text-neutral-700'
                  }`}
                >
                  {isFreeShippingUnlocked ? 'Miễn phí' : 'Tính khi thanh toán'}
                </span>
              </div>
              <div className="flex items-baseline justify-between border-t border-neutral-200/90 pt-2.5">
                <span className="text-sm font-bold text-[#1D1D1F]">Tạm tính</span>
                <span className="text-xl font-extrabold tracking-tight text-[#D70018] tabular-nums">
                  {formatVnd(subtotal)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                closeDrawer();
                navigate('/checkout');
              }}
              className="fm-btn mt-4 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#D70018] px-4 py-3 text-sm font-bold text-white shadow-xs hover:bg-[#B80014]"
            >
              <span>Tiến hành đặt hàng</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>

            <p className="mt-2.5 flex items-center justify-center gap-1.5 text-[11px] font-medium text-neutral-500">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
              <span>Giữ kho nguyên tử 15 phút ngay khi xác nhận đơn</span>
            </p>
          </div>
        )}
      </aside>
    </div>
  );
}
