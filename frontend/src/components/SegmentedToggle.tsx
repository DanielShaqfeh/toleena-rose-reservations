import type { ReactNode } from "react";
import { motion } from "motion/react";

export interface SegmentedToggleTab<T extends string> {
  key: T;
  label: string;
  icon: ReactNode;
}

interface SegmentedToggleProps<T extends string> {
  tabs: SegmentedToggleTab<T>[];
  value: T;
  onChange: (key: T) => void;
  /** Must be unique per on-screen instance — motion uses it to animate the
   * active-pill indicator between tabs within this toggle only. */
  layoutId: string;
  /** Extra classes on the outer pill container — e.g. `shrink-0` for a
   * compact toggle (بطاقات/تقويم), or `w-full sm:w-max overflow-x-auto
   * no-scrollbar` when labels are long enough to need horizontal scroll on
   * narrow screens (الأسعار والخصومات/الموظفون والصلاحيات). */
  className?: string;
}

// The one segmented pill-toggle component shared by every "switch between a
// couple of views" control in the app (reservations' بطاقات/تقويم view
// switch, settings' tab switcher, and any future ones) — same pill shape,
// same sliding active-background animation, just different tabs/icons per
// call site.
export function SegmentedToggle<T extends string>({ tabs, value, onChange, layoutId, className = "" }: SegmentedToggleProps<T>) {
  return (
    <div className={`flex items-center gap-1 p-1 rounded-lg bg-white border border-brand-muted/20 ${className}`}>
      {tabs.map((t) => (
        <button
          key={t.key}
          type="button"
          onClick={() => onChange(t.key)}
          aria-pressed={value === t.key}
          className={`relative z-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-sm font-medium whitespace-nowrap transition-colors ${
            value === t.key ? "text-white" : "text-brand-muted hover:bg-brand-soft"
          }`}
        >
          {value === t.key && (
            <motion.span
              layoutId={layoutId}
              className="absolute inset-0 rounded-md bg-brand-primary"
              transition={{ type: "spring", stiffness: 500, damping: 35 }}
            />
          )}
          <span className="relative z-10 flex items-center gap-1.5">
            {t.icon}
            <span>{t.label}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
