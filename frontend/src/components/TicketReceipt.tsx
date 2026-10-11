import { forwardRef, useMemo } from "react";
import { QRCodeSVG } from "qrcode.react";
import type { Reservation, ReservationStatus } from "../types/reservation";
import { useSettings } from "../context/SettingsContext";
import logo from "../assets/logo.png";
import { splitTimeLocalized } from "../utils/reservationTimes";

function arabicTime(time: string): string {
  const parts = splitTimeLocalized(time);
  return parts ? `${parts.clock} ${parts.period}` : time;
}

function pad2(n: number) {
  return n.toString().padStart(2, "0");
}

const STATUS_LABELS: Record<ReservationStatus, string> = {
  confirmed: "حجز مؤكد",
  pending: "مبدئي",
  completed: "مكتمل",
  cancelled: "ملغي",
  noShow: "لم يحضر",
};

interface TicketReceiptProps {
  reservation: Reservation;
}

// The printable receipt itself — plain black-on-white, monospace, like a
// thermal-printer shop receipt. Pulled out of the old ticket-preview modal so
// it can also be rendered off-screen (see useTicketExport) and captured
// straight into an image without showing a preview dialog first.
export const TicketReceipt = forwardRef<HTMLDivElement, TicketReceiptProps>(function TicketReceipt(
  { reservation },
  ref,
) {
  const { packages, guard, resort } = useSettings();

  const dateFormatter = useMemo(() => new Intl.DateTimeFormat("ar", { month: "long", day: "numeric", year: "numeric" }), []);
  const weekdayFormatter = useMemo(() => new Intl.DateTimeFormat("ar", { weekday: "long" }), []);
  const priceFormatter = useMemo(
    () => new Intl.NumberFormat("ar", { style: "currency", currency: "JOD", maximumFractionDigits: 0 }),
    [],
  );

  const dateObj = new Date(`${reservation.date}T00:00:00`);
  const remaining = reservation.totalPrice - reservation.amountPaid;
  const typeLabel = packages.find((pkg) => pkg.type === reservation.type)?.label ?? reservation.type;

  return (
    <div ref={ref} className="bg-white font-mono text-black overflow-x-hidden" style={{ width: 380 }}>
      <div className="text-center pt-5 sm:pt-6 pb-4 px-3 sm:px-5">
        <img src={logo} alt="Toleena Rose" className="h-12 sm:h-14 w-auto mx-auto" />
        <p className="text-xs tracking-[0.2em] uppercase text-black/70 mt-3">تذكرة الحجز</p>
        <p className="text-xs font-bold mt-2">
          رقم الحجز: <span dir="ltr">{reservation.id}</span>
        </p>
      </div>

      <div className="border-t border-dashed border-black/30 mx-3 sm:mx-5" />

      <div className="px-3 sm:px-5 py-3 text-xs space-y-1.5">
        <ReceiptRow label="العميل" value={reservation.clientName} />
        <ReceiptRow label="الهاتف" value={reservation.clientPhone} ltr />
        <ReceiptRow label="حالة الحجز" value={STATUS_LABELS[reservation.status]} />
      </div>

      <div className="border-t border-dashed border-black/30 mx-3 sm:mx-5" />

      <div className="px-3 sm:px-5 py-3 text-xs space-y-1.5">
        <ReceiptRow
          label="التاريخ"
          value={`${dateObj.getFullYear()}/${pad2(dateObj.getMonth() + 1)}/${pad2(dateObj.getDate())} (${weekdayFormatter.format(dateObj)})`}
          ltr
        />
        <ReceiptRow label="نوع الحجز" value={typeLabel} />
        <ReceiptRow label="عدد الأشخاص" value={String(reservation.numberOfPeople)} />
        <ReceiptRow label="وقت الدخول" value={arabicTime(reservation.entryTime)} />
        <ReceiptRow
          label="وقت الخروج"
          value={arabicTime(reservation.exitTime)}
          suffix={reservation.exitNextDay ? "(اليوم التالي)" : undefined}
        />
      </div>

      <div className="border-t border-dashed border-black/30 mx-3 sm:mx-5" />

      <div className="px-3 sm:px-5 py-3 text-xs space-y-1.5">
        {reservation.status === "pending" ? (
          <ReceiptRow label="السعر الإجمالي" value={priceFormatter.format(reservation.totalPrice)} bold />
        ) : (
          <>
            <ReceiptRow label="السعر الإجمالي" value={priceFormatter.format(reservation.totalPrice)} bold />
            <ReceiptRow label="المبلغ المدفوع" value={priceFormatter.format(reservation.amountPaid)} />
            <ReceiptRow label="المبلغ المتبقي" value={priceFormatter.format(remaining)} bold />
          </>
        )}
      </div>

      <div className="border-t border-dashed border-black/30 mx-3 sm:mx-5" />

      <div className="px-3 sm:px-5 py-3 text-xs leading-relaxed text-black/80">
        {reservation.status === "confirmed"
          ? "يتبقى توقيع العقد و دفع مبلغ التأمين 50 دينار مستردة عند الاستلام، نرجو الحفاظ على النظافة وتسليم الموقع بحالته الأصلية."
          : "يتم تأكيد الحجز عند دفع قيمة العربون 50 دينار."}
      </div>

      <div className="border-t border-dashed border-black/30 mx-3 sm:mx-5" />

      <div className="flex flex-col items-center gap-2 px-3 sm:px-5 pt-4 pb-6">
        {resort.mapsUrl && (
          <>
            <QRCodeSVG value={resort.mapsUrl} size={96} fgColor="#000000" bgColor="#ffffff" />
            <p className="text-xs text-black/80">امسح لمعرفة الموقع</p>
          </>
        )}
        {guard.phone && (
          <p className="text-xs">
            الحارس: <span dir="ltr">{guard.phone}</span>
          </p>
        )}
        <p className="text-xs text-black/70 mt-1 text-center">
          تاريخ الإصدار: {dateFormatter.format(new Date(`${reservation.ticketIssuedDate}T00:00:00`))}
        </p>
        <p className="text-xs text-black/70 mt-2">شكراً لزيارتكم</p>
      </div>
    </div>
  );
});

function ReceiptRow({
  label,
  value,
  ltr = false,
  bold = false,
  suffix,
}: {
  label: string;
  value: string;
  ltr?: boolean;
  bold?: boolean;
  /** Extra text appended after the value, outside its `dir` — for a suffix
   * like "(اليوم التالي)" that shouldn't be swept into an LTR time value. */
  suffix?: string;
}) {
  return (
    <div className={`flex items-baseline gap-2 ${bold ? "font-bold" : ""}`}>
      <span className="shrink-0">{label}</span>
      <span className="flex-1 min-w-2 border-b border-dotted border-black/30 translate-y-[-3px]" />
      <span className="min-w-0 max-w-[60%] text-end break-words">
        <span dir={ltr ? "ltr" : undefined}>{value}</span>
        {suffix && <span> {suffix}</span>}
      </span>
    </div>
  );
}
