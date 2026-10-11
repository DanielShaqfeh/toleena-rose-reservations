import type { ReservationStatus } from "../types/reservation";

/**
 * The client ticket only makes sense before the reservation date has passed —
 * once a reservation is cancelled, a no-show, or completed there's nothing
 * left to hand the client.
 */
export function canIssueTicket(status: ReservationStatus): boolean {
  return status === "confirmed" || status === "pending";
}
