import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import * as reservationsApi from "../api/reservations";
import type { ReservationInput } from "../api/reservations";
import type { Reservation, ReservationStatus } from "../types/reservation";

interface ReservationsContextValue {
  /** Bumps whenever reservations may have changed; lists refetch when it does. */
  version: number;
  reload: () => void;
  addReservation: (input: ReservationInput & { status: Extract<ReservationStatus, "pending" | "confirmed"> }) => Promise<Reservation>;
  updateReservation: (id: string, patch: Partial<ReservationInput> & { status?: ReservationStatus }) => Promise<Reservation>;
  restoreReservation: (id: string) => Promise<Reservation>;
  deleteReservation: (id: string) => Promise<void>;
}

const ReservationsContext = createContext<ReservationsContextValue | null>(null);

/** Reservation changes go through the API; any list on screen refetches afterwards. */
export function ReservationsProvider({ children }: { children: ReactNode }) {
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((value) => value + 1), []);

  // Other staff may have changed things while this tab was in the background.
  useEffect(() => {
    function onVisible() {
      if (document.visibilityState === "visible") reload();
    }
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [reload]);

  const value = useMemo<ReservationsContextValue>(
    () => ({
      version,
      reload,
      addReservation: async (input) => {
        const saved = await reservationsApi.createReservation(input);
        reload();
        return saved;
      },
      updateReservation: async (id, patch) => {
        const saved = await reservationsApi.updateReservation(id, patch);
        reload();
        return saved;
      },
      restoreReservation: async (id) => {
        const saved = await reservationsApi.restoreReservation(id);
        reload();
        return saved;
      },
      deleteReservation: async (id) => {
        await reservationsApi.deleteReservation(id);
        reload();
      },
    }),
    [version, reload],
  );

  return <ReservationsContext.Provider value={value}>{children}</ReservationsContext.Provider>;
}

export function useReservations() {
  const ctx = useContext(ReservationsContext);
  if (!ctx) throw new Error("useReservations must be used within a ReservationsProvider");
  return ctx;
}
