import type { ReservationStatus } from "../types/reservation";

export const STATUS_CLASSES: Record<ReservationStatus, string> = {
  confirmed: "bg-status-confirmed-bg text-status-confirmed",
  pending: "bg-status-pending-bg text-status-pending",
  completed: "bg-status-completed-bg text-status-completed",
  cancelled: "bg-status-cancelled-bg text-status-cancelled",
  noShow: "bg-status-noshow-bg text-status-noshow",
};

export const STATUS_LABELS: Record<ReservationStatus, string> = {
  confirmed: "حجز مؤكد",
  pending: "مبدئي",
  completed: "مكتمل",
  cancelled: "ملغي",
  noShow: "لم يحضر",
};

interface StatusBadgeProps {
  status: ReservationStatus;
  className?: string;
}

export function StatusBadge({ status, className = "" }: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap ${STATUS_CLASSES[status]} ${className}`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}
