import type { ReactNode } from "react";
import { FieldShell } from "./FieldShell";

interface PriceDisplayFieldProps {
  label: string;
  value: string;
  icon?: ReactNode;
  /** The bold "stat tile" look (soft brand-colored fill, large brand-primary
   * number) for the one number that matters most — e.g. the final total.
   * Defaults to true; pass false for secondary/reference values like the
   * pre-discount price, which then render as a regular read-only field
   * instead, same size/weight as the rest of the form. */
  emphasize?: boolean;
}

/**
 * A read-only, computed price value. Emphasized (default) it's a small stat
 * tile that reads as "this is the number that matters." De-emphasized it's
 * a regular field — still non-editable, but no louder than any other field.
 */
export function PriceDisplayField({ label, value, icon, emphasize = true }: PriceDisplayFieldProps) {
  if (!emphasize) {
    return (
      <FieldShell className="rounded-md px-3.5 py-1.5">
        <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-widest text-black">
          {icon}
          <span>{label}</span>
        </span>
        <span className="text-sm text-brand-text mt-0.5">{value}</span>
      </FieldShell>
    );
  }

  return (
    <div className="rounded-xl bg-brand-soft px-3.5 py-2.5 flex flex-col items-center text-center">
      <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-widest text-brand-muted">
        {icon}
        <span>{label}</span>
      </span>
      <span className="text-lg font-bold text-brand-primary mt-1">{value}</span>
    </div>
  );
}
