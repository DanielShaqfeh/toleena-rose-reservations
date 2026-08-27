import type { Reservation, ReservationStatus } from "../types/reservation";

/**
 * A confirmed reservation whose date has passed is treated as completed.
 * Every other status is left untouched — cancellations, no-shows, and
 * pending reservations are never auto-transitioned.
 */
export function getEffectiveStatus(reservation: Reservation, todayIso: string): ReservationStatus {
  if (reservation.status === "confirmed" && reservation.date < todayIso) return "completed";
  return reservation.status;
}

export function withEffectiveStatuses(reservations: Reservation[], todayIso: string): Reservation[] {
  return reservations.map((reservation) => {
    const status = getEffectiveStatus(reservation, todayIso);
    return status === reservation.status ? reservation : { ...reservation, status };
  });
}

/**
 * The client ticket only makes sense before the reservation date has passed —
 * once a reservation is cancelled, a no-show, or completed there's nothing
 * left to hand the client.
 */
export function canIssueTicket(status: ReservationStatus): boolean {
  return status === "confirmed" || status === "pending";
}
