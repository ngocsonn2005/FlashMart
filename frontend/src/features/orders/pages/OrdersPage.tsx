import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, ChevronLeft, ChevronRight, Loader2, Package } from 'lucide-react';
import { orderApi } from '@/features/orders/api/orderApi';
import { OrderStatusBadge } from '@/shared/components/StatusBadge';
import { extractApiErrorMessage, formatDateTime, formatVnd } from '@/shared/utils/format';

export function OrdersPage() {
  const [page, setPage] = useState<number>(1);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['orders', page],
    queryFn: () => orderApi.listMyOrders(page, 10),
  });

  return (
    <div>
      <div className="border-b border-slate-200 pb-5">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-950">Lịch sử đơn hàng</h1>
        <p className="mt-1 text-sm text-slate-600">
          Theo dõi trạng thái thanh toán, đơn Flash Sale và lịch sử giữ kho của bạn.
        </p>
      </div>

      {isLoading && (
        <div className="mt-16 flex items-center justify-center gap-2 text-sm text-slate-600">
          <Loader2 className="h-4 w-4 animate-spin" />
          Đang tải đơn hàng...
        </div>
      )}

      {isError && (
        <div className="mt-6 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {extractApiErrorMessage(error)}
        </div>
      )}

      {!isLoading && data && data.items.length === 0 && (
        <div className="mt-10 rounded-lg border border-slate-200 bg-white p-12 text-center">
          <Package className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 text-sm font-bold text-slate-900">Bạn chưa có đơn hàng nào</p>
          <Link
            to="/"
            className="mt-4 inline-block rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Khám phá sản phẩm
          </Link>
        </div>
      )}

      {data && data.items.length > 0 && (
        <>
          <div className="mt-6 space-y-4">
            {data.items.map((order) => {
              const hasFlashItem = order.items.some((i) => i.flashSaleItemId !== null);
              return (
                <Link
                  key={order.id}
                  to={`/orders/${order.id}`}
                  className="block rounded-lg border border-slate-200 bg-white p-5 transition hover:border-slate-400"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-sm font-bold text-slate-950">
                        {order.orderNumber}
                      </span>
                      <OrderStatusBadge status={order.status} />
                      {hasFlashItem && (
                        <span className="rounded bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-700">
                          Flash Sale
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-slate-500">{formatDateTime(order.createdAt)}</span>
                  </div>

                  <div className="mt-3 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                    <div className="space-y-1">
                      {order.items.map((item) => (
                        <p key={item.id} className="text-sm text-slate-700">
                          <span className="font-semibold text-slate-900">{item.productNameSnapshot}</span>{' '}
                          <span className="text-xs text-slate-500">
                            ({item.skuCodeSnapshot}) × {item.quantity}
                          </span>
                        </p>
                      ))}
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <p className="text-xs text-slate-500">Tổng tiền</p>
                        <p className="text-base font-extrabold text-slate-950 tabular-nums">
                          {formatVnd(order.totalAmount)}
                        </p>
                      </div>
                      <ArrowRight className="h-4 w-4 text-slate-400" />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>

          {data.totalPages > 1 && (
            <div className="mt-6 flex items-center justify-between border-t border-slate-200 pt-4">
              <span className="text-xs text-slate-600 tabular-nums">
                Trang {data.page} / {data.totalPages} ({data.totalCount} đơn)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Trước
                </button>
                <button
                  type="button"
                  disabled={page >= data.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40"
                >
                  Sau
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
