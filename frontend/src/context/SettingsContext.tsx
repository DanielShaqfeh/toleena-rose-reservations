import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import * as settingsApi from "../api/settings";
import type { IssuedLink, LoadedSettings, PricingSave, StaffInput } from "../api/settings";
import type { DiscountSettings, GuardInfo, PackageSettings, PricingSettings, ResortInfo, StaffMember } from "../types/settings";
import type { TimeWindowSettings } from "../utils/reservationTimes";

interface SettingsContextValue {
  pricing: PricingSettings;
  discount: DiscountSettings;
  packages: PackageSettings[];
  timeWindows: TimeWindowSettings;
  guard: GuardInfo;
  resort: ResortInfo;
  staff: StaffMember[];
  savePricing: (next: PricingSave) => Promise<void>;
  saveContactInfo: (guard: GuardInfo, resort: ResortInfo) => Promise<void>;
  addStaff: (input: StaffInput) => Promise<IssuedLink>;
  updateStaff: (id: string, patch: Partial<StaffInput>) => Promise<void>;
  removeStaff: (id: string) => Promise<void>;
  issueStaffLink: (id: string) => Promise<IssuedLink>;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

interface SettingsProviderProps {
  children: ReactNode;
  initialSettings: LoadedSettings;
  initialStaff: StaffMember[];
}

/** Admin-editable app settings and the staff list, loaded by the parent before this mounts (see AppData). */
export function SettingsProvider({ children, initialSettings, initialStaff }: SettingsProviderProps) {
  const [settings, setSettings] = useState<LoadedSettings>(initialSettings);
  const [staff, setStaff] = useState<StaffMember[]>(initialStaff);

  const value = useMemo<SettingsContextValue>(
    () => ({
      ...settings,
      staff,
      savePricing: async (next) => setSettings(await settingsApi.savePricing(next)),
      saveContactInfo: async (guard, resort) => setSettings(await settingsApi.saveContactInfo(guard, resort)),
      addStaff: async (input) => {
        const { staff: created, link } = await settingsApi.createStaff(input);
        setStaff((prev) => [...prev, created]);
        return link;
      },
      updateStaff: async (id, patch) => {
        const updated = await settingsApi.updateStaff(id, patch);
        setStaff((prev) => prev.map((member) => (member.id === id ? updated : member)));
      },
      removeStaff: async (id) => {
        await settingsApi.deleteStaff(id);
        setStaff((prev) => prev.filter((member) => member.id !== id));
      },
      issueStaffLink: settingsApi.issueStaffLink,
    }),
    [settings, staff],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useSettings must be used within a SettingsProvider");
  return ctx;
}

