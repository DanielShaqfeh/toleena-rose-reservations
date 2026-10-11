import type { Reservation, ReservationStatus, ReservationType } from "../types/reservation";
import { request } from "./client";

export interface ReservationPage {
  data: Reservation[];
  page: number;
  pageSize: number;
  total: number;
}

export interface ReservationInput {
  clientName: string;
  clientPhone: string;
  type: ReservationType;
  date: string;
  /** Only for party reservations. */
  partyStart?: string;
  numberOfPeople: number;
  discountAmount: number;
  additionalAmount: number;
  amountPaid: number;
  notes: string;
}

export type ReservationScope = "current" | "finished" | "all";

export interface ReservationQuery {
  scope: ReservationScope;
  search?: string;
  type?: ReservationType;
  status?: ReservationStatus;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}

export function listReservations(query: ReservationQuery): Promise<ReservationPage> {
  return request<ReservationPage>("/reservations", { query: { ...query } });
}

const RANGE_PAGE_SIZE = 200;
const RANGE_MAX_PAGES = 10;

/** Every reservation matching the query, fetched page by page (used by the calendar's month view). */
export async function listAllReservations(query: Omit<ReservationQuery, "page" | "pageSize">): Promise<Reservation[]> {
  const all: Reservation[] = [];
  for (let page = 1; page <= RANGE_MAX_PAGES; page++) {
    const result = await listReservations({ ...query, page, pageSize: RANGE_PAGE_SIZE });
    all.push(...result.data);
    if (all.length >= result.total || result.data.length === 0) break;
  }
  return all;
}

export function createReservation(input: ReservationInput & { status: Extract<ReservationStatus, "pending" | "confirmed"> }) {
  return request<Reservation>("/reservations", { method: "POST", body: input });
}

export function updateReservation(id: string, patch: Partial<ReservationInput> & { status?: ReservationStatus }) {
  return request<Reservation>(`/reservations/${id}`, { method: "PATCH", body: patch });
}

export function restoreReservation(id: string) {
  return request<Reservation>(`/reservations/${id}/restore`, { method: "POST" });
}

export function deleteReservation(id: string) {
  return request<void>(`/reservations/${id}`, { method: "DELETE" });
}
