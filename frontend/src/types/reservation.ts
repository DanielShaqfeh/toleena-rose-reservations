export type ReservationType = "morning" | "night" | "fullDay" | "party" | "eidAdha";

export type ReservationStatus = "confirmed" | "pending" | "completed" | "cancelled" | "noShow";

export interface Reservation {
  id: string;
  clientName: string;
  clientPhone: string;
  type: ReservationType;
  date: string;
  entryTime: string;
  exitTime: string;
  exitNextDay: boolean;
  numberOfPeople: number;
  status: ReservationStatus;
  /** Status right before the reservation was cancelled / marked no-show; restoring returns it here. */
  previousStatus?: ReservationStatus;
  /** A pending reservation the system cancelled because its date passed; it cannot be restored. */
  autoCancelled?: boolean;
  /** Price before the discount (base price + additional amount). */
  priceBeforeDiscount: number;
  basePrice: number;
  additionalAmount: number;
  discountAmount: number;
  totalPrice: number;
  amountPaid: number;
  notes: string;
  ticketIssuedDate: string;
}
