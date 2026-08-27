import { useContext } from "react";
import { useDateFormatter } from "react-aria";
import { CalendarCell, CalendarGrid, CalendarGridBody, CalendarGridHeader, CalendarHeaderCell, RangeCalendarStateContext } from "react-aria-components";
import type { DateDuration } from "@internationalized/date";

interface MonthLabelProps {
  offset?: DateDuration;
}

export function MonthLabel({ offset }: MonthLabelProps) {
  const state = useContext(RangeCalendarStateContext);
  const formatter = useDateFormatter({ month: "long", year: "numeric" });

  if (!state) return null;
  const start = offset ? state.visibleRange.start.add(offset) : state.visibleRange.start;
  return <span className="text-sm font-medium text-brand-text">{formatter.format(start.toDate(state.timeZone))}</span>;
}

interface CalendarGridViewProps {
  offset?: DateDuration;
}

export function CalendarGridView({ offset }: CalendarGridViewProps) {
  return (
    <CalendarGrid offset={offset} className="w-full border-separate border-spacing-y-0.5">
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
                isSelectionStart && "rounded-s-full",
                isSelectionEnd && "rounded-e-full",
                isSelectionStart || isSelectionEnd
                  ? "bg-brand-primary text-white font-medium"
                  : isSelected
                    ? "bg-brand-primary/10"
                    : "hover:bg-brand-primary/10",
                isToday && !isSelectionStart && !isSelectionEnd && "font-semibold",
                isFocusVisible && "ring-2 ring-brand-primary ring-offset-1",
              ]
                .filter(Boolean)
                .join(" ")
            }
          >
            {({ formattedDate, isToday, isSelectionStart, isSelectionEnd }) => (
              <>
                {formattedDate}
                {isToday && !isSelectionStart && !isSelectionEnd && (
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
