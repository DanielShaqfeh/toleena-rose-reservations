import { useMemo, useState } from "react";
import { CalendarDate, endOfMonth, endOfWeek, getLocalTimeZone, startOfMonth, startOfWeek, today } from "@internationalized/date";
import { useDateFormatter, useLocale } from "react-aria";
import { translations } from "../i18n/translations";
import { useLang } from "../i18n/LangContext";
import type { Reservation } from "../types/reservation";
import { StatusBadge } from "./StatusBadge";
import { ChevronDownIcon } from "./icons";

interface ReservationsCalendarProps {
  reservations: Reservation[];
}

export function ReservationsCalendar({ reservations }: ReservationsCalendarProps) {
  const { lang } = useLang();
  const { locale } = useLocale();
  const t = translations[lang].reservationsPage;
  const zone = getLocalTimeZone();
  const now = today(zone);

  const [visibleMonth, setVisibleMonth] = useState(startOfMonth(now));
  const [selectedDate, setSelectedDate] = useState<CalendarDate>(now);

  const monthFormatter = useDateFormatter({ month: "long", year: "numeric" });
  const weekdayFormatter = useDateFormatter({ weekday: "short" });
  const selectedDateFormatter = useDateFormatter({ month: "long", day: "numeric", year: "numeric" });
  const priceFormatter = useMemo(
    () => new Intl.NumberFormat(lang === "ar" ? "ar" : "en-US", { style: "currency", currency: "JOD", maximumFractionDigits: 0 }),
    [lang],
  );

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

  const weekdayLabels = useMemo(() => weeks[0].map((day) => weekdayFormatter.format(day.toDate(zone))), [weeks, weekdayFormatter, zone]);

  const selectedReservations = reservationsByDate.get(selectedDate.toString()) ?? [];

  return (
    <div className="flex flex-col lg:flex-row gap-4 items-start">
      <div className="w-full lg:flex-1 rounded-xl border border-brand-muted/20 bg-white p-4">
        <div className="flex items-center justify-between mb-4">
          <button
            type="button"
            onClick={() => setVisibleMonth((m) => m.subtract({ months: 1 }))}
            className="p-1.5 rounded-md hover:bg-brand-primary/10 text-brand-muted transition-colors"
          >
            <ChevronDownIcon width={14} height={14} className="rotate-90 rtl:-rotate-90" />
          </button>
          <span className="text-sm font-medium text-brand-text">{monthFormatter.format(visibleMonth.toDate(zone))}</span>
          <button
            type="button"
            onClick={() => setVisibleMonth((m) => m.add({ months: 1 }))}
            className="p-1.5 rounded-md hover:bg-brand-primary/10 text-brand-muted transition-colors"
          >
            <ChevronDownIcon width={14} height={14} className="-rotate-90 rtl:rotate-90" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1 mb-1">
          {weekdayLabels.map((label, i) => (
            <div key={i} className="text-center text-[11px] text-brand-muted font-normal pb-1">
              {label}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {weeks.flat().map((day) => {
            const key = day.toString();
            const dayReservations = reservationsByDate.get(key) ?? [];
            const isOutsideMonth = day.month !== visibleMonth.month;
            const isToday = day.compare(now) === 0;
            const isSelected = day.compare(selectedDate) === 0;

            return (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedDate(day)}
                className={[
                  "relative flex flex-col items-center justify-start gap-1.5 rounded-lg border min-h-16 sm:min-h-20 p-1.5 text-xs transition-colors outline-none",
                  isSelected
                    ? "border-brand-primary bg-brand-primary/10"
                    : "border-transparent hover:bg-brand-primary/10",
                  isOutsideMonth ? "opacity-40" : "",
                ].join(" ")}
              >
                <span
                  className={[
                    "flex items-center justify-center h-5 w-5 rounded-full text-brand-text",
                    isToday ? "bg-brand-primary text-white font-semibold" : "",
                  ].join(" ")}
                >
                  {day.day}
                </span>
                {dayReservations.length > 0 && (
                  <span className="text-[10px] font-medium text-brand-primary bg-brand-primary/10 rounded-full px-1.5 py-0.5">
                    {dayReservations.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="w-full lg:w-80 lg:shrink-0 rounded-xl border border-brand-muted/20 bg-white p-4">
        <p className="text-sm font-medium text-brand-text mb-3">{selectedDateFormatter.format(selectedDate.toDate(zone))}</p>

        {selectedReservations.length === 0 ? (
          <p className="text-sm text-brand-muted">{t.table.emptyDay}</p>
        ) : (
          <div className="flex flex-col gap-3">
            {selectedReservations.map((reservation) => (
              <div key={reservation.id} className="flex flex-col gap-1.5 pb-3 border-b border-brand-muted/10 last:border-0 last:pb-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-brand-text truncate">{reservation.clientName}</span>
                  <StatusBadge status={reservation.status} />
                </div>
                <div className="flex items-center justify-between text-xs text-brand-muted">
                  <span>{t.types[reservation.type]}</span>
                  <span className="text-brand-text font-medium">{priceFormatter.format(reservation.totalPrice)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
