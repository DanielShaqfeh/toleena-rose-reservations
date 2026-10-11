import { useState } from "react";
import { useSettings } from "../context/SettingsContext";
import { describeError } from "../api/client";
import { RevealOnView } from "./RevealOnView";
import { TextField } from "./TextField";
import { TimePickerUiField } from "./TimePickerUiField";
import type { ReservationType } from "../types/reservation";
import type { TimeWindowSettings } from "../utils/reservationTimes";
import { TYPE_ICONS } from "../utils/typeIcons";
import { DollarIcon, TagIcon } from "./icons";
import { useSingleFlight } from "../hooks/useSingleFlight";

const MONTH_LABELS = [
  "يناير",
  "فبراير",
  "مارس",
  "أبريل",
  "مايو",
  "يونيو",
  "يوليو",
  "أغسطس",
  "سبتمبر",
  "أكتوبر",
  "نوفمبر",
  "ديسمبر",
];

interface SettingsPricingPanelProps {
  onSaved: () => void;
  onError: (message: string) => void;
}

// party/eidAdha are flat prices regardless of the day (see isWeekendPricing
// in pricing.ts) — no weekend field shown for them, just a single price.
function hasWeekendRate(type: ReservationType) {
  return type !== "party" && type !== "eidAdha";
}

export function SettingsPricingPanel({ onSaved, onError }: SettingsPricingPanelProps) {
  const { pricing, discount, packages, timeWindows, savePricing } = useSettings();
  const [isSaving, setIsSaving] = useState(false);
  const lock = useSingleFlight();
  const [draftPricing, setDraftPricing] = useState(pricing);
  const [draftMonths, setDraftMonths] = useState<number[]>(discount.months);
  const [draftAmount, setDraftAmount] = useState(String(discount.amount));
  const [draftWindows, setDraftWindows] = useState<TimeWindowSettings>(timeWindows);
  const [draftActive, setDraftActive] = useState(() => Object.fromEntries(packages.map((pkg) => [pkg.type, pkg.active])) as Record<ReservationType, boolean>);

  function updateField(type: ReservationType, field: "regular" | "weekend", value: string) {
    const n = Math.max(0, Number(value) || 0);
    setDraftPricing((prev) => ({ ...prev, [type]: { ...prev[type], [field]: n } }));
  }

  function toggleMonth(month: number) {
    setDraftMonths((prev) => (prev.includes(month) ? prev.filter((m) => m !== month) : [...prev, month].sort((a, b) => a - b)));
  }

  function updateWindowTime(type: Exclude<ReservationType, "party">, field: "entryTime" | "exitTime", value: string) {
    setDraftWindows((prev) => ({ ...prev, [type]: { ...prev[type], [field]: value } }));
  }

  async function handleSave() {
    if (!lock.acquire()) return;
    setIsSaving(true);
    try {
      await savePricing({
        pricing: draftPricing,
        discount: { months: draftMonths, amount: Math.max(0, Number(draftAmount) || 0) },
        timeWindows: draftWindows,
        active: draftActive,
      });
      onSaved();
    } catch (error) {
      onError(describeError(error));
    } finally {
      lock.release();
      setIsSaving(false);
    }
  }

  function handleToggleActive(type: ReservationType, active: boolean) {
    const remaining = packages.filter((pkg) => (pkg.type === type ? active : draftActive[pkg.type]));
    if (remaining.length === 0) {
      onError("يجب أن تبقى باقة واحدة على الأقل مفعّلة.");
      return;
    }
    setDraftActive((prev) => ({ ...prev, [type]: active }));
  }

  return (
    <div className="flex flex-col gap-5">
      {/* justify-end reads as visual-left in this RTL layout — pins the
          single save button covering both sections below to the top-left. */}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={isSaving}
          className="px-6 py-2.5 rounded-xl text-sm font-semibold text-white bg-brand-primary hover:bg-brand-primary-hover transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
        >
          حفظ التغييرات
        </button>
      </div>

      <RevealOnView delay={0} className="rounded-xl border border-brand-muted/20 bg-white p-5">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-brand-text">
          <DollarIcon width={16} height={16} className="text-brand-primary" />
          الباقات
        </h2>
        <p className="text-xs text-brand-muted mt-1">الأسعار وأوقات الدخول/الخروج وحالة التفعيل لكل باقة.</p>

        <div className="mt-4 -mx-5 px-5 overflow-x-auto">
          <table className="w-full border-collapse min-w-[800px]">
            <thead>
              <tr className="border-b border-brand-muted/40 sm:border-brand-muted/20">
                <th className="text-start text-xs font-semibold text-brand-muted pb-2 pe-3">الباقة</th>
                <th className="text-center text-xs font-semibold text-brand-muted pb-2 px-2 w-28">السعر العادي</th>
                <th className="text-center text-xs font-semibold text-brand-muted pb-2 px-2 w-28">نهاية الأسبوع</th>
                <th className="text-center text-xs font-semibold text-brand-muted pb-2 px-2 w-40">وقت الدخول</th>
                <th className="text-center text-xs font-semibold text-brand-muted pb-2 px-2 w-40">وقت الخروج</th>
                <th className="text-center text-xs font-semibold text-brand-muted pb-2 ps-2 w-20">الحالة</th>
              </tr>
            </thead>
            <tbody>
              {packages.map((pkg) => {
                const windowType = pkg.type !== "party" ? (pkg.type as Exclude<ReservationType, "party">) : null;
                const TypeIcon = TYPE_ICONS[pkg.type];

                return (
                  <tr
                    key={pkg.type}
                    className={`border-b border-brand-muted/25 sm:border-brand-muted/10 last:border-b-0 transition-opacity ${draftActive[pkg.type] ? "" : "opacity-60"}`}
                  >
                    <td className="py-2.5 pe-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex items-center justify-center w-8 h-8 rounded-full bg-brand-soft text-brand-primary shrink-0">
                          <TypeIcon width={14} height={14} />
                        </span>
                        <span className="text-sm font-medium text-brand-text truncate">{pkg.label}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-2">
                      <PriceCell value={draftPricing[pkg.type].regular} onChange={(v) => updateField(pkg.type, "regular", v)} />
                    </td>
                    <td className="py-2.5 px-2">
                      {hasWeekendRate(pkg.type) ? (
                        <PriceCell value={draftPricing[pkg.type].weekend} onChange={(v) => updateField(pkg.type, "weekend", v)} />
                      ) : (
                        <span className="flex items-center justify-center h-9 text-sm text-brand-muted">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-2">
                      {windowType ? (
                        <TimePickerUiField
                          value={draftWindows[windowType].entryTime}
                          onChange={(v) => updateWindowTime(windowType, "entryTime", v)}
                        />
                      ) : (
                        <span className="flex items-center justify-center h-9 text-sm text-brand-muted">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-2">
                      {windowType ? (
                        <div className="relative">
                          <TimePickerUiField
                            value={draftWindows[windowType].exitTime}
                            onChange={(v) => updateWindowTime(windowType, "exitTime", v)}
                          />
                          {/* A small corner badge overlapping the field itself
                              rather than a sibling beside it — so both time
                              columns stay the exact same fixed width. */}
                          {draftWindows[windowType].exitNextDay && (
                            <span
                              title="الخروج في اليوم التالي"
                              className="absolute -top-2 end-1 shrink-0 rounded-full bg-brand-primary px-1.5 py-0.5 text-[9px] font-semibold text-white whitespace-nowrap leading-none"
                            >
                              +1 يوم
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="flex items-center justify-center h-9 text-sm text-brand-muted">—</span>
                      )}
                    </td>
                    <td className="py-2.5 ps-2">
                      <div className="flex items-center justify-center">
                        <ToggleSwitch
                          checked={draftActive[pkg.type]}
                          onChange={(active) => handleToggleActive(pkg.type, active)}
                          label={`تفعيل ${pkg.label}`}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </RevealOnView>

      <RevealOnView delay={0.1} className="rounded-xl border border-brand-muted/20 bg-white p-5">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-brand-text">
          <TagIcon width={16} height={16} className="text-brand-primary" />
          الخصم الموسمي
        </h2>
        <p className="text-xs text-brand-muted mt-1">خصم تلقائي على الصباحية والمسائية ويوم مع مبيت خلال الأشهر المحددة.</p>

        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 mt-4">
          {MONTH_LABELS.map((label, i) => {
            const month = i + 1;
            const active = draftMonths.includes(month);
            return (
              <button
                key={month}
                type="button"
                onClick={() => toggleMonth(month)}
                className={`py-2 rounded-lg text-sm font-medium border transition-colors ${
                  active ? "bg-brand-primary text-white border-brand-primary" : "border-brand-muted/25 text-brand-text hover:bg-brand-soft"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="mt-4 max-w-[12rem]">
          <TextField
            id="discount-amount"
            label="قيمة الخصم (د.أ)"
            type="number"
            value={draftAmount}
            onChange={setDraftAmount}
            icon={<TagIcon width={12} height={12} />}
          />
        </div>
      </RevealOnView>
    </div>
  );
}

function ToggleSwitch({ checked, onChange, label }: { checked: boolean; onChange: (checked: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${checked ? "bg-brand-primary" : "bg-brand-muted/30"}`}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-[inset-inline-start] ${
          checked ? "start-[22px]" : "start-0.5"
        }`}
      />
    </button>
  );
}

// A compact, fixed-width number cell for the pricing table — the whole point
// is these numbers are short, so unlike TextField they don't stretch to fill
// the row, and the "د.أ" suffix sits inside the box instead of as a separate label.
function PriceCell({ value, onChange }: { value: number; onChange: (value: string) => void }) {
  return (
    <div className="relative">
      <input
        type="number"
        min={0}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full h-9 rounded-md border border-brand-muted/25 bg-white text-center text-sm text-brand-text outline-none focus:border-brand-muted/70 transition-colors ps-2 pe-7 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
      <span className="pointer-events-none absolute inset-y-0 end-2 flex items-center text-[10px] text-brand-muted">
        د.أ
      </span>
    </div>
  );
}
