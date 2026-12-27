import type { FlashSaleStatus, OrderStatus, PaymentStatus } from '@/shared/types/api';

interface BadgeVisualConfig {
  label: string;
  badgeClass: string;
  dotClass: string;
}

const ORDER_STYLES: Record<OrderStatus, BadgeVisualConfig> = {
  pending_payment: {
    label: 'Chờ thanh toán',
    badgeClass: 'border-amber-300 bg-amber-50 text-amber-900',
    dotClass: 'bg-amber-500',
  },
  paid: {
    label: 'Đã thanh toán',
    badgeClass: 'border-emerald-300 bg-emerald-50 text-emerald-900',
    dotClass: 'bg-emerald-600',
  },
  cancelled: {
    label: 'Đã hủy',
    badgeClass: 'border-neutral-300 bg-[#F5F5F7] text-neutral-700',
    dotClass: 'bg-neutral-400',
  },
  expired: {
    label: 'Hết hạn',
    badgeClass: 'border-[#FAD2D6] bg-[#FFF5F5] text-[#B80014]',
    dotClass: 'bg-[#D70018]',
  },
};

const PAYMENT_STYLES: Record<PaymentStatus, BadgeVisualConfig> = {
  pending: {
    label: 'Chờ xử lý',
    badgeClass: 'border-amber-300 bg-amber-50 text-amber-900',
    dotClass: 'bg-amber-500',
  },
  succeeded: {
    label: 'Thành công',
    badgeClass: 'border-emerald-300 bg-emerald-50 text-emerald-900',
    dotClass: 'bg-emerald-600',
  },
  failed: {
    label: 'Thất bại',
    badgeClass: 'border-[#FAD2D6] bg-[#FFF5F5] text-[#B80014]',
    dotClass: 'bg-[#D70018]',
  },
  refunded: {
    label: 'Đã hoàn tiền',
    badgeClass: 'border-neutral-300 bg-[#F5F5F7] text-neutral-700',
    dotClass: 'bg-neutral-500',
  },
};

const FLASH_STYLES: Record<FlashSaleStatus, BadgeVisualConfig> = {
  draft: {
    label: 'Bản nháp',
    badgeClass: 'border-neutral-300 bg-[#F5F5F7] text-neutral-700',
    dotClass: 'bg-neutral-400',
  },
  scheduled: {
    label: 'Sắp mở bán',
    badgeClass: 'border-amber-300 bg-amber-50 text-amber-900',
    dotClass: 'bg-amber-500',
  },
  active: {
    label: 'Đang diễn ra',
    badgeClass: 'border-[#FAD2D6] bg-[#FFF5F5] text-[#D70018]',
    dotClass: 'bg-[#D70018]',
  },
  ended: {
    label: 'Đã kết thúc',
    badgeClass: 'border-neutral-300 bg-[#F5F5F7] text-neutral-700',
    dotClass: 'bg-neutral-400',
  },
  cancelled: {
    label: 'Đã hủy',
    badgeClass: 'border-neutral-300 bg-[#F5F5F7] text-neutral-700',
    dotClass: 'bg-neutral-400',
  },
};

function StatusPill({
  config,
  className = '',
}: {
  config: BadgeVisualConfig;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-tight ${config.badgeClass} ${className}`}
    >
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 shrink-0 rounded-full ${config.dotClass}`}
      />
      <span>{config.label}</span>
    </span>
  );
}

export function OrderStatusBadge({
  status,
  className,
}: {
  status: OrderStatus;
  className?: string;
}) {
  return <StatusPill config={ORDER_STYLES[status]} className={className} />;
}

export function PaymentStatusBadge({
  status,
  className,
}: {
  status: PaymentStatus;
  className?: string;
}) {
  return <StatusPill config={PAYMENT_STYLES[status]} className={className} />;
}

export function FlashSaleStatusBadge({
  status,
  className,
}: {
  status: FlashSaleStatus;
  className?: string;
}) {
  return <StatusPill config={FLASH_STYLES[status]} className={className} />;
}
