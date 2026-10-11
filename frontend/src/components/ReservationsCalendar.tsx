import { useEffect, useMemo, useState } from "react";
import { CalendarDate, endOfMonth, endOfWeek, getLocalTimeZone, startOfMonth, startOfWeek, today } from "@internationalized/date";
import { useDateFormatter, useLocale } from "react-aria";
import { I18nProvider } from "react-aria-components";
import type { Reservation } from "../types/reservation";
import { useSettings } from "../context/SettingsContext";
import { ChevronDownIcon } from "./icons";
import { STATUS_LABELS } from "./StatusBadge";
import type { ReservationStatus } from "../types/reservation";
import { TYPE_ICONS } from "../utils/typeIcons";

// Solid status-colored container backgrounds (stronger than the card view's
// tinted pill) with a readable on-color text tone for the status word.
const STATUS_CONTAINER_CLASSES: Record<ReservationStatus, string> = {
  confirmed: "bg-status-confirmed/15 border-status-confirmed/30 text-status-confirmed",
  pending: "bg-status-pending/15 border-status-pending/30 text-status-pending",
  completed: "bg-status-completed/15 border-status-completed/30 text-status-completed",
  cancelled: "bg-status-cancelled/15 border-status-cancelled/30 text-status-cancelled",
  noShow: "bg-status-noshow/15 border-status-noshow/30 text-status-noshow",
};

interface ReservationsCalendarProps {
  reservations: Reservation[];
  /** Omit for read-only users: badges then become non-interactive. */
  onEdit?: (reservation: Reservation) => void;
  /** Called with the first and last ISO date shown in the grid whenever the visible month changes. */
  onRangeChange?: (from: string, to: string) => void;
  isLoading?: boolean;
}

// The "ar" locale drives Arabic month/weekday names and an Arabic week
// start (Saturday) — needs its own I18nProvider since nothing above this
// component in the tree sets one, unlike the RTL page direction (which
// comes from <html dir="rtl"> and doesn't need react-aria's locale context).
export function ReservationsCalendar(props: ReservationsCalendarProps) {
  return (
    <I18nProvider locale="ar">
      <ReservationsCalendarView {...props} />
    </I18nProvider>
  );
}

function ReservationsCalendarView({ reservations, onEdit, onRangeChange, isLoading = false }: ReservationsCalendarProps) {
  const { locale } = useLocale();
  const { packages } = useSettings();
  const zone = getLocalTimeZone();
  const now = today(zone);

  const [visibleMonth, setVisibleMonth] = useState(startOfMonth(now));

  const monthFormatter = useDateFormatter({ month: "long", year: "numeric" });
  const weekdayFormatter = useDateFormatter({ weekday: "short" });

  const typeLabelFor = (reservation: Reservation) =>
    packages.find((pkg) => pkg.type === reservation.type)?.label ?? reservation.type;

  const reservationsByDate = useMemo(() => {
    const map = new Map<string, Reservation[]>();
    for (const reservation of reservations) {
      const list = map.get(reservation.date);
      if (list) list.push(reservation);
      else map.set(reservation.date, [reservation]);
    }
    return map;
  }, [reservations]);

  const weeks = useMemo(() => {
    const gridStart = startOfWeek(startOfMonth(visibleMonth), locale);
    const gridEnd = endOfWeek(endOfMonth(visibleMonth), locale);

    const days: CalendarDate[] = [];
    let cursor = gridStart;
    while (cursor.compare(gridEnd) <= 0) {
      days.push(cursor);
      cursor = cursor.add({ days: 1 });
    }

    const result: CalendarDate[][] = [];
    for (let i = 0; i < days.length; i += 7) result.push(days.slice(i, i + 7));
    return result;
  }, [visibleMonth, locale]);

  const firstDay = weeks[0]?.[0]?.toString();
  const lastDay = weeks[weeks.length - 1]?.[6]?.toString();
  useEffect(() => {
    if (firstDay && lastDay) onRangeChange?.(firstDay, lastDay);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firstDay, lastDay]);

  const weekdayLabels = useMemo(() => weeks[0].map((day) => weekdayFormatter.format(day.toDate(zone))), [weeks, weekdayFormatter, zone]);

  // Full badge (icon + type label + status word) — used once cells are wide
  // enough at sm+ to fit it.
  function ReservationBadge({ reservation }: { reservation: Reservation }) {
    const TypeIcon = TYPE_ICONS[reservation.type];
    return (
      <button
        type="button"
        onClick={onEdit ? () => onEdit(reservation) : undefined}
        disabled={!onEdit}
        title={`${reservation.clientName} — ${typeLabelFor(reservation)}`}
        className={`w-full flex flex-wrap items-center justify-between gap-x-1.5 gap-y-0.5 rounded-md border px-1.5 sm:px-1 lg:px-1.5 py-1 text-start transition-opacity ${onEdit ? "hover:opacity-75" : "cursor-default"} ${STATUS_CONTAINER_CLASSES[reservation.status]}`}
      >
        <span className="flex items-center gap-1 text-[11px] sm:text-[9px] lg:text-xs font-medium text-brand-text">
          <TypeIcon width={12} height={12} className="shrink-0 sm:w-2.5 sm:h-2.5 lg:w-3 lg:h-3" />
          <span className="break-words">{typeLabelFor(reservation)}</span>
        </span>
        <span className="whitespace-nowrap text-[10px] sm:text-[8.5px] lg:text-[11px] font-medium">{STATUS_LABELS[reservation.status]}</span>
      </button>
    );
  }

  return (
    <div className={`w-full rounded-xl border border-brand-muted/20 bg-white p-3 sm:p-4 transition-opacity ${isLoading ? "opacity-60" : ""}`}>
      <div className="flex items-center justify-between mb-3 sm:mb-4">
        <button
          type="button"
          onClick={() => setVisibleMonth((m) => m.subtract({ months: 1 }))}
          className="p-1.5 rounded-md hover:bg-brand-soft text-brand-muted transition-colors"
        >
          <ChevronDownIcon width={16} height={16} className="rotate-90 rtl:-rotate-90" />
        </button>
        <span className="text-sm sm:text-base font-semibold text-brand-text">{monthFormatter.format(visibleMonth.toDate(zone))}</span>
        <button
          type="button"
          onClick={() => setVisibleMonth((m) => m.add({ months: 1 }))}
          className="p-1.5 rounded-md hover:bg-brand-soft text-brand-muted transition-colors"
        >
          <ChevronDownIcon width={16} height={16} className="-rotate-90 rtl:rotate-90" />
        </button>
      </div>

      {/* Weekday header only makes sense against the 7-column week-aligned
          grid used from sm up — the phone layout uses 3 columns instead so
          each cell is wide enough to keep the full badge readable. */}
      <div className="hidden sm:grid grid-cols-7 gap-1.5 mb-1.5">
        {weekdayLabels.map((label, i) => (
          <div key={i} className="text-center text-xs text-brand-muted font-medium pb-1">
            {label}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-7 gap-2 sm:gap-1.5">
        {weeks.flat().map((day) => {
          const key = day.toString();
          const dayReservations = reservationsByDate.get(key) ?? [];
          const isOutsideMonth = day.month !== visibleMonth.month;
          const isToday = day.compare(now) === 0;

          return (
            <div
              key={key}
              className={[
                "flex flex-col gap-1.5 rounded-lg border p-2 sm:p-1.5 lg:p-2 min-h-28 sm:min-h-28 lg:min-h-32",
                isToday ? "border-brand-primary/60 bg-brand-soft/40" : "border-brand-muted/45 sm:border-brand-muted/25",
                isOutsideMonth ? "opacity-40" : "",
              ].join(" ")}
            >
              <div className="flex items-center gap-1 shrink-0">
                <span
                  className={[
                    "flex items-center justify-center h-6 w-6 rounded-full text-xs shrink-0",
                    isToday ? "bg-brand-primary text-white font-semibold" : "text-brand-text",
                  ].join(" ")}
                >
                  {day.day}
                </span>
                <span className="text-[10px] text-brand-muted sm:hidden truncate">{weekdayFormatter.format(day.toDate(zone))}</span>
              </div>

              <div className="flex flex-col gap-1 overflow-hidden">
                {dayReservations.map((reservation) => (
                  <ReservationBadge key={reservation.id} reservation={reservation} />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
