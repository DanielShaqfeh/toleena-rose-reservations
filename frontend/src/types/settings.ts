import type { ReservationType } from "./reservation";
import type { Role } from "./role";

export interface PricingTable {
  regular: number;
  weekend: number;
}

export type PricingSettings = Record<ReservationType, PricingTable>;

export interface DiscountSettings {
  months: number[]; // 1-12, seasonal discount window
  amount: number;
}

export interface PackageSettings {
  type: ReservationType;
  label: string;
  active: boolean;
}

export interface GuardInfo {
  name: string;
  phone: string;
}

export interface ResortInfo {
  /** Google Maps (or similar) link shown as a QR code on tickets; empty when not set. */
  mapsUrl: string;
}

export type StaffStatus = "invited" | "active";

export interface StaffMember {
  id: string;
  name: string;
  phone: string;
  email: string;
  role: Role;
  status: StaffStatus;
}
