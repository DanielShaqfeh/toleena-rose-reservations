import type { ReactNode } from "react";
import type { ReservationStatus, ReservationType } from "../types/reservation";
import type { TimeInfo } from "../utils/reservationTimes";
import { localizeTime } from "../utils/timeFormat";

const TYPE_LABELS: Record<ReservationType, string> = {
  morning: "صباحية",
  night: "مسائية",
  fullDay: "يوم مع مبيت",
  party: "حفلة خاصة",
  eidAdha: "عيد الأضحى",
};

const STATUS_LABELS: Record<ReservationStatus, string> = {
  confirmed: "حجز مؤكد",
  pending: "مبدئي",
  completed: "مكتمل",
  cancelled: "ملغي",
  noShow: "لم يحضر",
};

function pad2(n: number) {
  return n.toString().padStart(2, "0");
}

interface ReservationSummaryCardProps {
  clientName: string;
  clientPhone: string;
  type: ReservationType;
  status: ReservationStatus;
  date: string;
  numberOfPeople: string;
  timeInfo: TimeInfo;
  priceBeforeDiscount: number;
  discountAmount: number;
  totalPrice: number;
}

/**
 * A live, read-only preview of the reservation being built — every computed
 * or fixed value (times, price breakdown) lives here instead of as a
 * read-only box mixed in with the actual input fields, and it's styled like
 * the real ticket so staff recognize it as "this is what the ticket will say."
 */
export function ReservationSummaryCard({
  clientName,
  clientPhone,
  type,
  status,
  date,
  numberOfPeople,
  timeInfo,
  priceBeforeDiscount,
  discountAmount,
  totalPrice,
}: ReservationSummaryCardProps) {
  const priceFormatter = new Intl.NumberFormat("ar", { style: "currency", currency: "JOD", maximumFractionDigits: 0 });
  const weekdayFormatter = new Intl.DateTimeFormat("ar", { weekday: "long" });
  const dateObj = date ? new Date(`${date}T00:00:00`) : null;

  return (
    <div className="rounded-2xl bg-white border border-brand-muted/15 shadow-sm overflow-hidden">
      <div className="text-center pt-5 pb-4 px-5">
        <p className="text-[10px] tracking-[0.2em] uppercase text-black/50 font-mono">معاينة التذكرة</p>
        <p className="text-base font-semibold text-brand-text mt-2 truncate">{clientName || "اسم العميل"}</p>
      </div>

      <div className="border-t border-dashed border-black/15 mx-5" />

      <div className="px-5 py-3 text-xs font-mono text-black/80 space-y-1.5">
        <SummaryRow label="الهاتف" value={clientPhone || "—"} ltr />
        <SummaryRow label="الحالة" value={STATUS_LABELS[status]} />
      </div>

      <div className="border-t border-dashed border-black/15 mx-5" />

      <div className="px-5 py-3 text-xs font-mono text-black/80 space-y-1.5">
        <SummaryRow
          label="التاريخ"
          value={
            dateObj
              ? `${dateObj.getFullYear()}/${pad2(dateObj.getMonth() + 1)}/${pad2(dateObj.getDate())} (${weekdayFormatter.format(dateObj)})`
              : "—"
          }
          ltr
        />
        <SummaryRow label="النوع" value={TYPE_LABELS[type]} />
        <SummaryRow label="عدد الأشخاص" value={numberOfPeople || "0"} />
        <SummaryRow label="وقت الدخول" value={localizeTime(timeInfo.entryTime)} ltr />
        <SummaryRow
          label="وقت الخروج"
          value={
            <span className="inline-flex items-center gap-1">
              {localizeTime(timeInfo.exitTime)}
              {timeInfo.exitNextDay && <span className="shrink-0 text-[10px] font-semibold">+1 يوم</span>}
            </span>
          }
          ltr
        />
      </div>

      <div className="border-t border-dashed border-black/15 mx-5" />

      <div className="px-5 py-3 text-xs font-mono text-black/80 space-y-1.5">
        <SummaryRow label="السعر قبل الخصم" value={priceFormatter.format(priceBeforeDiscount)} />
        <SummaryRow label="الخصم" value={discountAmount > 0 ? `-${priceFormatter.format(discountAmount)}` : priceFormatter.format(0)} />
        <SummaryRow label="السعر الإجمالي" value={priceFormatter.format(totalPrice)} bold />
      </div>
    </div>
  );
}

function SummaryRow({ label, value, ltr = false, bold = false }: { label: string; value: ReactNode; ltr?: boolean; bold?: boolean }) {
  return (
    <div className={`flex items-baseline gap-2 ${bold ? "font-bold" : ""}`}>
      <span className="shrink-0">{label}</span>
      <span className="flex-1 min-w-2 border-b border-dotted border-black/25 translate-y-[-3px]" />
      <span dir={ltr ? "ltr" : undefined} className="max-w-[60%] text-end break-words">
        {value}
      </span>
    </div>
  );
}
