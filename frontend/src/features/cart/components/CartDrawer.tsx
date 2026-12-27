import { Link, useNavigate } from 'react-router-dom';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { selectCartSubtotal, useCartStore } from '@/features/cart/store/cartStore';
import { formatVnd } from '@/shared/utils/format';

export function CartDrawer() {
  const navigate = useNavigate();
  const isOpen = useCartStore((s) => s.isDrawerOpen);
  const closeDrawer = useCartStore((s) => s.closeDrawer);
  const items = useCartStore((s) => s.items);
  const updateQuantity = useCartStore((s) => s.updateQuantity);
  const removeItem = useCartStore((s) => s.removeItem);

  if (!isOpen) {
    return null;
  }

  const subtotal = selectCartSubtotal(items);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-950/40"
        onClick={closeDrawer}
        aria-hidden="true"
      />

      <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-slate-900" />
            <h2 className="text-base font-bold text-slate-900">Giỏ hàng ({items.length})</h2>
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="Đóng giỏ hàng"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <ShoppingBag className="h-10 w-10 text-slate-300" />
              <p className="mt-3 text-sm font-medium text-slate-700">Giỏ hàng đang trống</p>
              <p className="mt-1 text-xs text-slate-500">
                Chọn sản phẩm từ Catalog để thêm vào giỏ hàng.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-200">
              {items.map((item) => (
                <li key={item.skuId} className="py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/products/${item.productSlug}`}
                        onClick={closeDrawer}
                        className="block truncate text-sm font-semibold text-slate-900 hover:underline"
                      >
                        {item.productName}
                      </Link>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {item.attributesLabel} · <span className="font-mono">{item.skuCode}</span>
                      </p>
                      <p className="mt-1.5 text-sm font-bold text-slate-900 tabular-nums">
                        {formatVnd(item.unitPrice)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeItem(item.skuId)}
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-red-600"
                      aria-label="Xóa sản phẩm"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-3 flex items-center justify-between">
                    <div className="inline-flex items-center rounded-md border border-slate-300">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.skuId, item.quantity - 1)}
                        className="px-2 py-1 text-slate-700 hover:bg-slate-100"
                        aria-label="Giảm số lượng"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-8 text-center text-xs font-semibold tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.skuId, item.quantity + 1)}
                        disabled={item.quantity >= item.maxStock}
                        className="px-2 py-1 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                        aria-label="Tăng số lượng"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <span className="text-xs font-semibold text-slate-700 tabular-nums">
                      {formatVnd(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-slate-200 bg-slate-50 px-5 py-4">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium text-slate-600">Tạm tính</span>
              <span className="text-lg font-bold text-slate-900 tabular-nums">
                {formatVnd(subtotal)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                closeDrawer();
                navigate('/checkout');
              }}
              className="mt-4 w-full rounded-md bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              Tiến hành đặt hàng
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
