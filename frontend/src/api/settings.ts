import type { ReservationType } from "../types/reservation";
import type { DiscountSettings, GuardInfo, PackageSettings, PricingSettings, ResortInfo, StaffMember } from "../types/settings";
import type { Role } from "../types/role";
import type { TimeInfo, TimeWindowSettings } from "../utils/reservationTimes";
import { request } from "./client";

interface ApiPackage {
  type: ReservationType;
  label: string;
  active: boolean;
  regularPrice: number;
  weekendPrice: number;
  entryTime: string | null;
  exitTime: string | null;
  exitNextDay: boolean;
}

interface ApiSettings {
  packages: ApiPackage[];
  discount: DiscountSettings;
  guard: GuardInfo;
  resort: ResortInfo;
}

export interface LoadedSettings {
  pricing: PricingSettings;
  packages: PackageSettings[];
  timeWindows: TimeWindowSettings;
  discount: DiscountSettings;
  guard: GuardInfo;
  resort: ResortInfo;
}

function toLoaded(api: ApiSettings): LoadedSettings {
  const pricing = {} as PricingSettings;
  const timeWindows = {} as TimeWindowSettings;

  for (const pkg of api.packages) {
    pricing[pkg.type] = { regular: pkg.regularPrice, weekend: pkg.weekendPrice };
    if (pkg.type !== "party" && pkg.entryTime && pkg.exitTime) {
      timeWindows[pkg.type] = { entryTime: pkg.entryTime, exitTime: pkg.exitTime, exitNextDay: pkg.exitNextDay };
    }
  }

  return {
    pricing,
    timeWindows,
    discount: api.discount,
    guard: api.guard,
    resort: api.resort,
    packages: api.packages.map(({ type, label, active }) => ({ type, label, active })),
  };
}

export async function fetchSettings(): Promise<LoadedSettings> {
  return toLoaded(await request<ApiSettings>("/settings"));
}

export interface PricingSave {
  pricing: PricingSettings;
  discount: DiscountSettings;
  timeWindows: TimeWindowSettings;
  active: Record<ReservationType, boolean>;
}

export async function savePricing({ pricing, discount, timeWindows, active }: PricingSave): Promise<LoadedSettings> {
  const packages = (Object.keys(pricing) as ReservationType[]).map((type) => {
    const window = type === "party" ? null : (timeWindows as Record<string, TimeInfo>)[type];
    return {
      type,
      regularPrice: pricing[type].regular,
      weekendPrice: pricing[type].weekend,
      active: active[type],
      ...(window ? { entryTime: window.entryTime, exitTime: window.exitTime } : {}),
    };
  });
  return toLoaded(await request<ApiSettings>("/settings", { method: "PATCH", body: { packages, discount } }));
}

export async function saveContactInfo(guard: GuardInfo, resort: ResortInfo): Promise<LoadedSettings> {
  return toLoaded(await request<ApiSettings>("/settings", { method: "PATCH", body: { guard, resort } }));
}

export interface StaffInput {
  name: string;
  email: string;
  phone: string;
  role: Role;
}

export interface IssuedLink {
  token: string;
  purpose: "invite" | "reset";
  /** Whether the link was emailed to the member. */
  emailSent: boolean;
}

export async function fetchStaff(): Promise<StaffMember[]> {
  return (await request<{ data: StaffMember[] }>("/staff")).data;
}

export async function createStaff(input: StaffInput): Promise<{ staff: StaffMember; link: IssuedLink }> {
  const result = await request<{ staff: StaffMember; inviteToken: string; emailSent: boolean }>("/staff", { method: "POST", body: input });
  return { staff: result.staff, link: { token: result.inviteToken, purpose: "invite", emailSent: result.emailSent } };
}

export function updateStaff(id: string, patch: Partial<StaffInput>): Promise<StaffMember> {
  return request<StaffMember>(`/staff/${id}`, { method: "PATCH", body: patch });
}

export function deleteStaff(id: string): Promise<void> {
  return request<void>(`/staff/${id}`, { method: "DELETE" });
}

export async function issueStaffLink(id: string): Promise<IssuedLink> {
  const result = await request<{ purpose: "invite" | "reset"; inviteToken: string; emailSent: boolean }>(`/staff/${id}/link`, {
    method: "POST",
  });
  return { token: result.inviteToken, purpose: result.purpose, emailSent: result.emailSent };
}

export function linkUrl(link: IssuedLink): string {
  const path = link.purpose === "invite" ? "accept-invite" : "reset-password";
  return `${window.location.origin}/${path}/${link.token}`;
}
