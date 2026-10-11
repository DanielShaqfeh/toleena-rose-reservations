import { useContext } from "react";
import { useDateFormatter } from "react-aria";
import {
  CalendarCell,
  CalendarGrid,
  CalendarGridBody,
  CalendarGridHeader,
  CalendarHeaderCell,
  CalendarStateContext,
  RangeCalendarStateContext,
} from "react-aria-components";
import type { DateDuration } from "@internationalized/date";

interface MonthLabelProps {
  offset?: DateDuration;
}

export function MonthLabel({ offset }: MonthLabelProps) {
  // A plain single-date Calendar only provides CalendarStateContext, while a
  // RangeCalendar only provides RangeCalendarStateContext — check both so
  // this label works inside either.
  const calendarState = useContext(CalendarStateContext);
  const rangeCalendarState = useContext(RangeCalendarStateContext);
  const state = calendarState ?? rangeCalendarState;
  // Locale-aware (picks up the current locale from the nearest I18nProvider),
  // so this renders localized month/year text automatically.
  const formatter = useDateFormatter({ month: "long", year: "numeric" });

  if (!state) return null;
  const start = offset ? state.visibleRange.start.add(offset) : state.visibleRange.start;
  return <span className="text-sm font-medium text-brand-text">{formatter.format(start.toDate(state.timeZone))}</span>;
}

interface CalendarGridViewProps {
  offset?: DateDuration;
  /** Use for a single-date Calendar (not a range) — the chosen day gets a
   * solid, fully-rounded circle instead of the soft range-style tint, since
   * a single Calendar never reports isSelectionStart/isSelectionEnd. */
  singleSelection?: boolean;
}

export function CalendarGridView({ offset, singleSelection = false }: CalendarGridViewProps) {
  return (
    <CalendarGrid offset={offset} className="border-separate border-spacing-x-0 border-spacing-y-0.5">
      <CalendarGridHeader>
        {(day) => (
          <CalendarHeaderCell className="text-center text-[11px] text-brand-muted font-normal pb-1">
            {day}
          </CalendarHeaderCell>
        )}
      </CalendarGridHeader>
      <CalendarGridBody>
        {(date) => (
          <CalendarCell
            date={date}
            className={({ isSelected, isSelectionStart, isSelectionEnd, isDisabled, isOutsideMonth, isToday, isFocusVisible }) =>
              [
                "relative h-8 w-9 flex items-center justify-center text-xs cursor-pointer outline-none transition-colors",
                isOutsideMonth ? "text-brand-muted/40" : "text-brand-text",
                isDisabled && "pointer-events-none opacity-40",
                !singleSelection && isSelectionStart && "rounded-s-full",
                !singleSelection && isSelectionEnd && "rounded-e-full",
                singleSelection && isSelected && "rounded-full",
                singleSelection && isSelected
                  ? "bg-brand-primary text-white font-medium"
                  : isSelectionStart || isSelectionEnd
                    ? "bg-brand-primary text-white font-medium"
                    : isSelected
                      ? "bg-brand-soft text-brand-primary font-semibold"
                      : "hover:bg-brand-soft",
                isToday && !isSelectionStart && !isSelectionEnd && !(singleSelection && isSelected) && "font-semibold",
                isFocusVisible && "ring-2 ring-brand-primary ring-offset-1",
              ]
                .filter(Boolean)
                .join(" ")
            }
          >
            {({ formattedDate, isToday, isSelected, isSelectionStart, isSelectionEnd }) => (
              <>
                {formattedDate}
                {isToday && !isSelectionStart && !isSelectionEnd && !(singleSelection && isSelected) && (
                  <span className="absolute bottom-0.5 h-1 w-1 rounded-full bg-brand-primary" />
                )}
              </>
            )}
          </CalendarCell>
        )}
      </CalendarGridBody>
    </CalendarGrid>
  );
}
