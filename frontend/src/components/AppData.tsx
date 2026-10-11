import { useCallback, useEffect, useState } from "react";
import { Outlet } from "react-router-dom";
import { fetchSettings, fetchStaff, type LoadedSettings } from "../api/settings";
import { describeError } from "../api/client";
import { useCurrentUser } from "../context/AuthContext";
import { ReservationsProvider } from "../context/ReservationsContext";
import { SettingsProvider } from "../context/SettingsContext";
import type { StaffMember } from "../types/settings";
import { APP_BACKGROUND } from "../utils/styles";

interface Loaded {
  settings: LoadedSettings;
  staff: StaffMember[];
}

/** Loads everything the signed-in screens need once, then mounts the data providers. */
export function AppData() {
  const user = useCurrentUser();
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [settings, staff] = await Promise.all([
        fetchSettings(),
        user.role === "admin" ? fetchStaff() : Promise.resolve<StaffMember[]>([]),
      ]);
      setData({ settings, staff });
    } catch (e) {
      setError(describeError(e));
    }
  }, [user.role]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!data) {
    return (
      <div className={`min-h-screen flex items-center justify-center px-4 ${APP_BACKGROUND}`}>
        {error ? (
          <div className="text-center">
            <p className="text-sm text-brand-text">{error}</p>
            <button
              type="button"
              onClick={() => void load()}
              className="mt-4 px-5 py-2 rounded-xl text-sm font-semibold text-white bg-brand-primary hover:bg-brand-primary-hover transition-colors"
            >
              إعادة المحاولة
            </button>
          </div>
        ) : (
          <p className="text-sm text-brand-muted">جارٍ التحميل…</p>
        )}
      </div>
    );
  }

  return (
    <SettingsProvider initialSettings={data.settings} initialStaff={data.staff}>
      <ReservationsProvider>
        <Outlet />
      </ReservationsProvider>
    </SettingsProvider>
  );
}
