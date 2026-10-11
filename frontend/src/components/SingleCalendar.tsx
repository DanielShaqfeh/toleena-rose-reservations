import { Button, Calendar as AriaCalendar, I18nProvider } from "react-aria-components";
import type { CalendarDate } from "@internationalized/date";
import { CalendarGridView, MonthLabel } from "./Calendar";
import { ChevronDownIcon } from "./icons";

interface SingleCalendarProps {
  value: CalendarDate | null;
  onChange: (value: CalendarDate) => void;
  /** Called once the user picks a date. */
  onSelectionComplete?: () => void;
  /** Dates before this are disabled and can't be picked (e.g. today, to block past dates). */
  minValue?: CalendarDate;
}

export function SingleCalendar({ value, onChange, onSelectionComplete, minValue }: SingleCalendarProps) {
  return (
    // The "ar" locale drives the calendar's own direction, month names, and
    // weekday letters — no need for an explicit dir here, the whole page is
    // already RTL.
    <I18nProvider locale="ar">
      <AriaCalendar
        aria-label="اختر التاريخ"
        value={value}
        minValue={minValue}
        onChange={(date) => {
          onChange(date);
          onSelectionComplete?.();
        }}
        className="w-full"
      >
        <div className="flex items-center justify-between mb-3">
          <Button slot="previous" className="p-1 rounded hover:bg-brand-soft text-brand-muted transition-colors outline-none">
            <ChevronDownIcon width={14} height={14} className="rotate-90 rtl:-rotate-90" />
          </Button>
          <MonthLabel />
          <Button slot="next" className="p-1 rounded hover:bg-brand-soft text-brand-muted transition-colors outline-none">
            <ChevronDownIcon width={14} height={14} className="-rotate-90 rtl:rotate-90" />
          </Button>
        </div>

        <CalendarGridView singleSelection />
      </AriaCalendar>
    </I18nProvider>
  );
}
