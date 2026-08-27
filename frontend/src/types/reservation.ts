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
  numberOfPeople: number;
  status: ReservationStatus;
  priceBeforeDiscount: number;
  discountAmount: number;
  totalPrice: number;
  amountPaid: number;
  notes: string;
  ticketIssuedDate: string | null;
}
