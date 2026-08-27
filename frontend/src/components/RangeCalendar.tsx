import { Button, RangeCalendar as AriaRangeCalendar } from "react-aria-components";
import type { DateValue } from "react-aria-components";
import type { RangeValue } from "@react-types/shared";
import type { ReactNode } from "react";
import { CalendarGridView, MonthLabel } from "./Calendar";
import { useLang } from "../i18n/LangContext";
import { translations } from "../i18n/translations";
import { ChevronDownIcon } from "./icons";

interface RangeCalendarProps {
  value: RangeValue<DateValue> | null;
  onChange: (value: RangeValue<DateValue> | null) => void;
  /** Rendered between the month header and the grid, mobile only. */
  mobileSlot?: ReactNode;
}

export function RangeCalendar({ value, onChange, mobileSlot }: RangeCalendarProps) {
  const { lang } = useLang();
  const t = translations[lang].reservationsPage;

  return (
    <AriaRangeCalendar
      aria-label={t.dateRangePlaceholder}
      value={value}
      onChange={onChange}
      visibleDuration={{ months: 2 }}
      className="w-full"
    >
      <div className="flex items-center justify-between mb-3">
        <Button
          slot="previous"
          className="p-1 rounded hover:bg-brand-primary/10 text-brand-muted transition-colors outline-none"
        >
          <ChevronDownIcon width={14} height={14} className="rotate-90 rtl:-rotate-90" />
        </Button>
        <div className="flex-1 flex items-center justify-center sm:justify-around">
          <MonthLabel />
          <div className="hidden sm:block">
            <MonthLabel offset={{ months: 1 }} />
          </div>
        </div>
        <Button
          slot="next"
          className="p-1 rounded hover:bg-brand-primary/10 text-brand-muted transition-colors outline-none"
        >
          <ChevronDownIcon width={14} height={14} className="-rotate-90 rtl:rotate-90" />
        </Button>
      </div>

      {mobileSlot && <div className="sm:hidden mb-3">{mobileSlot}</div>}

      <div className="flex items-start gap-6">
        <CalendarGridView />
        <div className="hidden sm:block self-stretch border-s border-brand-muted/20" />
        <div className="hidden sm:block">
          <CalendarGridView offset={{ months: 1 }} />
        </div>
      </div>
    </AriaRangeCalendar>
  );
}
