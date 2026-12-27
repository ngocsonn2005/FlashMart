import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Flame,
  MapPin,
  Package,
  ShoppingBag,
  Zap,
} from 'lucide-react';
import { orderApi } from '@/features/orders/api/orderApi';
import { OrderStatusBadge } from '@/shared/components/StatusBadge';
import type { OrderDto } from '@/shared/types/api';
import { extractApiErrorMessage, formatDateTime, formatVnd } from '@/shared/utils/format';

type ClientStatusFilter = 'all' | 'pending_payment' | 'paid' | 'closed';

interface FilterPillConfig {
  key: ClientStatusFilter;
  label: string;
}

const FILTER_PILLS: readonly FilterPillConfig[] = [
  { key: 'all', label: 'Tất cả' },
  { key: 'pending_payment', label: 'Chờ thanh toán' },
  { key: 'paid', label: 'Đã thanh toán' },
  { key: 'closed', label: 'Đã hủy / Hết hạn' },
];

function matchesStatusFilter(order: OrderDto, filter: ClientStatusFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'pending_payment') return order.status === 'pending_payment';
  if (filter === 'paid') return order.status === 'paid';
  return order.status === 'cancelled' || order.status === 'expired';
}

export function OrdersPage() {
  const [page, setPage] = useState<number>(1);
  const [statusFilter, setStatusFilter] = useState<ClientStatusFilter>('all');

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['orders', page],
    queryFn: () => orderApi.listMyOrders(page, 10),
  });

  const loadedOrders = data?.items ?? [];

  const filterCounts = useMemo(() => {
    return {
      all: loadedOrders.length,
      pending_payment: loadedOrders.filter((o) => o.status === 'pending_payment').length,
      paid: loadedOrders.filter((o) => o.status === 'paid').length,
      closed: loadedOrders.filter((o) => o.status === 'cancelled' || o.status === 'expired').length,
    };
  }, [loadedOrders]);

  const filteredOrders = useMemo(
    () => loadedOrders.filter((order) => matchesStatusFilter(order, statusFilter)),
    [loadedOrders, statusFilter]
  );

  return (
    <div data-enter className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-neutral-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#D70018]">
            Order Management
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#1D1D1F] sm:text-3xl">
            Lịch sử đơn hàng
          </h1>
          <p className="mt-1 text-sm text-neutral-600">
            Theo dõi trạng thái thanh toán, suất săn Flash Sale và thời hạn giữ kho của bạn.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/flash-sale"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 text-xs font-bold text-[#D70018] transition hover:bg-red-100"
          >
            <Flame className="h-4 w-4" />
            <span>Săn Flash Sale</span>
          </Link>
          <Link
            to="/"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#1D1D1F] px-4 text-xs font-bold text-white transition hover:bg-neutral-800"
          >
            <ShoppingBag className="h-4 w-4" />
            <span>Mua thêm sản phẩm</span>
          </Link>
        </div>
      </div>

      {/* Client-Side Status Filter Pills */}
      {(!isLoading && loadedOrders.length > 0) && (
        <div
          role="group"
          aria-label="Lọc đơn hàng theo trạng thái trên trang hiện tại"
          className="flex flex-wrap items-center gap-2"
        >
          {FILTER_PILLS.map((pill) => {
            const isActive = statusFilter === pill.key;
            const count = filterCounts[pill.key];
            return (
              <button
                key={pill.key}
                type="button"
                aria-pressed={isActive}
                onClick={() => setStatusFilter(pill.key)}
                className={`inline-flex min-h-11 items-center gap-2 rounded-xl border px-4 text-xs font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F] ${
                  isActive
                    ? 'border-[#1D1D1F] bg-[#1D1D1F] text-white'
                    : 'border-neutral-200 bg-white text-[#1D1D1F] hover:border-neutral-400'
                }`}
              >
                <span>{pill.label}</span>
                <span
                  className={`inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-extrabold tabular-nums ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-[#F5F5F7] text-neutral-700'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Skeleton Loading Cards */}
      {isLoading && (
        <div aria-busy="true" aria-label="Đang tải danh sách đơn hàng" className="space-y-4">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="animate-pulse rounded-2xl border border-neutral-200 bg-white p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 pb-3.5">
                <div className="flex items-center gap-2.5">
                  <div className="h-5 w-36 rounded bg-neutral-200" />
                  <div className="h-5 w-24 rounded bg-neutral-200" />
                  <div className="h-5 w-20 rounded bg-neutral-100" />
                </div>
                <div className="h-4 w-32 rounded bg-neutral-100" />
              </div>
              <div className="mt-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div className="space-y-2">
                  <div className="h-4 w-64 rounded bg-neutral-200" />
                  <div className="h-3.5 w-44 rounded bg-neutral-100" />
                </div>
                <div className="flex items-center gap-3 self-end">
                  <div className="space-y-1.5 text-right">
                    <div className="ml-auto h-3 w-16 rounded bg-neutral-100" />
                    <div className="h-6 w-28 rounded bg-neutral-200" />
                  </div>
                  <div className="h-9 w-9 rounded-lg bg-neutral-100" />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Error State */}
      {isError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-[#D70018]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="font-medium">{extractApiErrorMessage(error)}</span>
        </div>
      )}

      {/* Overall Empty State */}
      {!isLoading && data && data.items.length === 0 && (
        <div className="rounded-2xl border border-neutral-200 bg-white p-12 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F5F5F7] text-[#1D1D1F]">
            <Package className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-lg font-extrabold text-[#1D1D1F]">
            Bạn chưa có đơn hàng nào
          </h2>
          <p className="mt-1 text-sm text-neutral-600">
            Đặt mua thiết bị công nghệ hoặc săn suất Flash Sale để theo dõi vòng đời giữ kho tại
            đây.
          </p>
          <Link
            to="/"
            className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-[#1D1D1F] px-6 text-sm font-bold text-white transition hover:bg-neutral-800"
          >
            Khám phá sản phẩm
          </Link>
        </div>
      )}

      {/* Filtered Empty State on Loaded Page */}
      {!isLoading && data && data.items.length > 0 && filteredOrders.length === 0 && (
        <div className="rounded-2xl border border-neutral-200 bg-white p-10 text-center">
          <h2 className="text-base font-extrabold text-[#1D1D1F]">
            Không có đơn hàng thuộc bộ lọc này trên trang {data.page}
          </h2>
          <p className="mt-1 text-sm text-neutral-600">
            Chọn bộ lọc khác hoặc chuyển trang để kiểm tra các đơn hàng cũ hơn.
          </p>
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl border border-neutral-300 bg-white px-5 text-xs font-bold text-[#1D1D1F] transition hover:bg-[#F5F5F7]"
          >
            Hiển thị tất cả đơn trong trang
          </button>
        </div>
      )}

      {/* Order Cards List */}
      {!isLoading && data && filteredOrders.length > 0 && (
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const hasFlashItem = order.items.some((i) => i.flashSaleItemId !== null);
            const totalItemQty = order.items.reduce((acc, i) => acc + i.quantity, 0);
            const isPending = order.status === 'pending_payment';

            return (
              <Link
                key={order.id}
                to={`/orders/${order.id}`}
                className="group block rounded-2xl border border-neutral-200 bg-white p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-neutral-400 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F]"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 pb-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-extrabold text-[#1D1D1F]">
                      {order.orderNumber}
                    </span>
                    <OrderStatusBadge status={order.status} />
                    <span className="inline-flex items-center rounded border border-neutral-200 bg-[#F5F5F7] px-2 py-0.5 text-xs font-semibold text-neutral-700 tabular-nums">
                      {totalItemQty} sản phẩm
                    </span>
                    {hasFlashItem && (
                      <span className="inline-flex items-center gap-1 rounded border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-bold text-[#D70018]">
                        <Zap className="h-3 w-3 fill-current" />
                        Flash Sale
                      </span>
                    )}
                  </div>

                  <span className="text-xs font-medium text-neutral-500 tabular-nums">
                    {formatDateTime(order.createdAt)}
                  </span>
                </div>

                <div className="mt-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                  <div className="space-y-1.5">
                    {order.items.map((item) => (
                      <p key={item.id} className="text-sm text-neutral-700">
                        <span className="font-bold text-[#1D1D1F]">
                          {item.productNameSnapshot}
                        </span>{' '}
                        <span className="font-mono text-xs text-neutral-500">
                          ({item.skuCodeSnapshot})
                        </span>{' '}
                        <span className="text-xs font-semibold text-neutral-600 tabular-nums">
                          × {item.quantity}
                        </span>
                      </p>
                    ))}

                    {order.shippingAddress && (
                      <p className="inline-flex items-center gap-1 pt-1 text-xs text-neutral-500">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
                        <span>
                          {order.shippingAddress.recipientName} · {order.shippingAddress.district},{' '}
                          {order.shippingAddress.city}
                        </span>
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-4 border-t border-neutral-100 pt-3 sm:justify-end sm:border-t-0 sm:pt-0">
                    <div className="sm:text-right">
                      <p className="text-xs font-medium text-neutral-500">
                        {isPending ? 'Cần thanh toán' : 'Tổng giá trị đơn'}
                      </p>
                      <p
                        className={`text-lg font-extrabold tabular-nums ${
                          isPending ? 'text-[#D70018]' : 'text-[#1D1D1F]'
                        }`}
                      >
                        {formatVnd(order.totalAmount)}
                      </p>
                    </div>
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-neutral-200 bg-[#F5F5F7] text-[#1D1D1F] transition group-hover:border-[#1D1D1F] group-hover:bg-[#1D1D1F] group-hover:text-white">
                      <ArrowRight className="h-4 w-4" />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {/* Pagination Controls */}
      {!isLoading && data && data.totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-white px-5 py-3.5">
          <span className="text-xs font-semibold text-neutral-600 tabular-nums">
            Trang <strong>{data.page}</strong> / {data.totalPages} · Tổng cộng {data.totalCount}{' '}
            đơn hàng
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => {
                setPage((p) => Math.max(1, p - 1));
                setStatusFilter('all');
              }}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-4 text-xs font-bold text-[#1D1D1F] transition hover:bg-[#F5F5F7] disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Trang trước</span>
            </button>
            <button
              type="button"
              disabled={page >= data.totalPages}
              onClick={() => {
                setPage((p) => p + 1);
                setStatusFilter('all');
              }}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-4 text-xs font-bold text-[#1D1D1F] transition hover:bg-[#F5F5F7] disabled:opacity-40"
            >
              <span>Trang sau</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
