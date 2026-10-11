import type { ReactNode } from "react";

interface PriceSummaryCardProps {
  basePriceLabel: string;
  basePriceValue: string;
  additionalLabel: string;
  additionalValue: string;
  discountLabel: string;
  discountValue: string;
  totalLabel: string;
  totalValue: string;
  icon?: ReactNode;
}

/**
 * The financial section's one read-only summary. White surface like every
 * other field (so it stays crisp whether it's sitting on a white modal or
 * the app's tinted page background), but a stronger brand-primary border,
 * a soft-tinted badge for the title, and a bold standout total — reads as
 * clearly more prominent than a regular field without relying on an
 * all-over color fill that can wash out against a colored page.
 */
export function PriceSummaryCard({
  basePriceLabel,
  basePriceValue,
  additionalLabel,
  additionalValue,
  discountLabel,
  discountValue,
  totalLabel,
  totalValue,
  icon,
}: PriceSummaryCardProps) {
  return (
    <div className="rounded-md border border-brand-muted/70 bg-white px-4 py-3.5">
      <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-black">
        {icon}
        <span>ملخص السعر</span>
      </span>
      <div className="flex flex-col gap-1.5 mt-3">
        <SummaryRow label={basePriceLabel} value={basePriceValue} />
        <SummaryRow label={additionalLabel} value={additionalValue} />
        <SummaryRow label={discountLabel} value={`-${discountValue}`} />
        <div className="border-t border-brand-muted/25 my-1" />
        <SummaryRow label={totalLabel} value={totalValue} emphasize />
      </div>
    </div>
  );
}

function SummaryRow({ label, value, emphasize = false }: { label: string; value: string; emphasize?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className={emphasize ? "text-sm font-bold text-brand-text" : "text-xs text-brand-text/70"}>{label}</span>
      <span className={emphasize ? "text-lg font-extrabold text-brand-primary" : "text-sm font-medium text-brand-text"}>
        {value}
      </span>
    </div>
  );
}
