import type { ReactNode } from "react";
import { FieldShell } from "./FieldShell";

interface PriceSummaryFieldProps {
  beforeDiscountLabel: string;
  beforeDiscountValue: string;
  totalLabel: string;
  totalValue: string;
  icon?: ReactNode;
}

/**
 * A single read-only field summarizing both the pre-discount price and the
 * final total — same FieldShell look as every other field (border, padding,
 * label style), just with a compact two-value layout inside instead of one
 * value. Replaces having the two as separate boxes, since they're really
 * one piece of information (a before/after pair) rather than two.
 */
export function PriceSummaryField({ beforeDiscountLabel, beforeDiscountValue, totalLabel, totalValue, icon }: PriceSummaryFieldProps) {
  return (
    <FieldShell className="rounded-md px-3.5 py-1.5">
      <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-widest text-black">
        {icon}
        <span>ملخص السعر</span>
      </span>
      <div className="flex items-center justify-between gap-3 mt-1">
        <span className="flex items-baseline gap-1.5">
          <span className="text-[11px] text-brand-muted">{beforeDiscountLabel}</span>
          <span className="text-sm text-brand-text">{beforeDiscountValue}</span>
        </span>
        <span className="h-4 w-px bg-brand-muted/20 shrink-0" />
        <span className="flex items-baseline gap-1.5">
          <span className="text-[11px] text-brand-muted">{totalLabel}</span>
          <span className="text-sm font-semibold text-brand-primary">{totalValue}</span>
        </span>
      </div>
    </FieldShell>
  );
}
