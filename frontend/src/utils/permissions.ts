import type { Role } from "../types/role";

export interface Permissions {
  /** Create, edit, delete and restore reservations; issue tickets. */
  manageReservations: boolean;
  /** Past (completed / cancelled / no-show) reservations. */
  viewFinished: boolean;
  viewAnalytics: boolean;
  manageSettings: boolean;
}

const PERMISSIONS: Record<Role, Permissions> = {
  admin: { manageReservations: true, viewFinished: true, viewAnalytics: true, manageSettings: true },
  staff: { manageReservations: true, viewFinished: true, viewAnalytics: false, manageSettings: false },
  viewer: { manageReservations: false, viewFinished: false, viewAnalytics: false, manageSettings: false },
};

export function permissionsFor(role: Role): Permissions {
  return PERMISSIONS[role];
}
