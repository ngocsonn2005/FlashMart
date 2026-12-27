import type { FlashSaleStatus, OrderStatus, PaymentStatus } from '@/shared/types/api';

const ORDER_STYLES: Record<OrderStatus, { label: string; className: string }> = {
  pending_payment: {
    label: 'Chờ thanh toán',
    className: 'border-amber-200 bg-amber-50 text-amber-800',
  },
  paid: {
    label: 'Đã thanh toán',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
  cancelled: {
    label: 'Đã hủy',
    className: 'border-slate-200 bg-slate-100 text-slate-600',
  },
  expired: {
    label: 'Hết hạn',
    className: 'border-red-200 bg-red-50 text-red-700',
  },
};

const PAYMENT_STYLES: Record<PaymentStatus, { label: string; className: string }> = {
  pending: {
    label: 'Pending',
    className: 'border-amber-200 bg-amber-50 text-amber-800',
  },
  succeeded: {
    label: 'Succeeded',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
  failed: {
    label: 'Failed',
    className: 'border-red-200 bg-red-50 text-red-700',
  },
  refunded: {
    label: 'Refunded',
    className: 'border-slate-200 bg-slate-100 text-slate-700',
  },
};

const FLASH_STYLES: Record<FlashSaleStatus, { label: string; className: string }> = {
  draft: { label: 'Nháp', className: 'border-slate-200 bg-slate-100 text-slate-600' },
  scheduled: { label: 'Sắp mở', className: 'border-amber-200 bg-amber-50 text-amber-800' },
  active: { label: 'Đang diễn ra', className: 'border-red-200 bg-red-50 text-red-700' },
  ended: { label: 'Đã kết thúc', className: 'border-slate-200 bg-slate-100 text-slate-600' },
  cancelled: { label: 'Đã hủy', className: 'border-slate-200 bg-slate-100 text-slate-600' },
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const cfg = ORDER_STYLES[status];
  return (
    <span className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-semibold ${cfg.className}`}>
      {cfg.label}
    </span>
  );
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const cfg = PAYMENT_STYLES[status];
  return (
    <span className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-semibold ${cfg.className}`}>
      {cfg.label}
    </span>
  );
}

export function FlashSaleStatusBadge({ status }: { status: FlashSaleStatus }) {
  const cfg = FLASH_STYLES[status];
  return (
    <span className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-semibold ${cfg.className}`}>
      {cfg.label}
    </span>
  );
}
