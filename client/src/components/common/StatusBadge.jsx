const STATUS_STYLES = {
  AVAILABLE: 'bg-sage-soft text-sage border-sage/20',
  VACANT: 'bg-sage-soft text-sage border-sage/20',
  PAID: 'bg-sage-soft text-sage border-sage/20',
  COMPLETED: 'bg-sage-soft text-sage border-sage/20',
  SERVED: 'bg-sage-soft text-sage border-sage/20',
  READY: 'bg-sage-soft text-sage border-sage/20',
  CONFIRMED: 'bg-sage-soft text-sage border-sage/20',
  APPROVED: 'bg-sage-soft text-sage border-sage/20',
  ACTIVE: 'bg-sage-soft text-sage border-sage/20',
  ACCEPTED: 'bg-sage-soft text-sage border-sage/20',

  OCCUPIED: 'bg-terracotta-soft text-status-occupied border-status-occupied/20',
  CHECKED_IN: 'bg-terracotta-soft text-status-occupied border-status-occupied/20',
  PREPARING: 'bg-terracotta-soft text-terracotta-hover border-terracotta/25',

  RESERVED: 'bg-[#E6EEF4] text-status-reserved border-status-reserved/20',
  TRIALING: 'bg-[#E6EEF4] text-status-reserved border-status-reserved/20',

  NEEDS_CLEANING: 'bg-[#F8EFE0] text-status-cleaning border-status-cleaning/25',
  HOUSEKEEPING: 'bg-[#F8EFE0] text-status-cleaning border-status-cleaning/25',
  PENDING: 'bg-[#F8EFE0] text-status-cleaning border-status-cleaning/25',
  PAST_DUE: 'bg-[#F8EFE0] text-status-cleaning border-status-cleaning/25',
  PARTIALLY_PAID: 'bg-[#F8EFE0] text-status-cleaning border-status-cleaning/25',
  UNPAID: 'bg-[#F8EFE0] text-status-cleaning border-status-cleaning/25',

  MAINTENANCE: 'bg-[#ECEAE7] text-status-maintenance border-status-maintenance/25',
  EXPIRED: 'bg-[#ECEAE7] text-status-maintenance border-status-maintenance/25',

  CANCELLED: 'bg-[#F5E4E4] text-status-cancelled border-status-cancelled/20',
  REJECTED: 'bg-[#F5E4E4] text-status-cancelled border-status-cancelled/20',
  SUSPENDED: 'bg-[#F5E4E4] text-status-cancelled border-status-cancelled/20',
  REVOKED: 'bg-[#F5E4E4] text-status-cancelled border-status-cancelled/20',
  NO_SHOW: 'bg-[#F5E4E4] text-status-cancelled border-status-cancelled/20',
  FAILED: 'bg-[#F5E4E4] text-status-cancelled border-status-cancelled/20',
  REFUNDED: 'bg-[#ECEAE7] text-status-maintenance border-status-maintenance/25',
};

const formatLabel = (status) =>
  String(status || '')
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');

export function StatusBadge({ status, label, className = '' }) {
  const key = String(status || '').toUpperCase();
  const style = STATUS_STYLES[key] || 'bg-beige/60 text-espresso border-beige-border';

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${style} ${className}`}
    >
      {label || formatLabel(key)}
    </span>
  );
}

export default StatusBadge;
