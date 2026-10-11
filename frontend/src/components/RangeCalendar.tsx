import { useContext, useEffect, useRef } from "react";
import { Button, I18nProvider, RangeCalendar as AriaRangeCalendar, RangeCalendarStateContext } from "react-aria-components";
import type { DateValue } from "react-aria-components";
import type { RangeValue } from "@react-types/shared";
import { CalendarGridView, MonthLabel } from "./Calendar";
import { ChevronDownIcon } from "./icons";

interface RangeCalendarProps {
  value: RangeValue<DateValue> | null;
  onChange: (value: RangeValue<DateValue> | null) => void;
  /** Called once the user has picked both a start and end date. */
  onSelectionComplete?: () => void;
  minValue?: DateValue;
}

/**
 * Watches the calendar's internal selection anchor to detect the moment a
 * range selection is completed (anchor goes from set -> null with a full
 * value), so the parent can auto-close the popover without needing an
 * explicit Apply step.
 */
function SelectionCompleteWatcher({ onComplete }: { onComplete: () => void }) {
  const state = useContext(RangeCalendarStateContext);
  const hadAnchor = useRef(false);

  useEffect(() => {
    if (!state) return;
    const hasAnchor = state.anchorDate != null;
    if (hadAnchor.current && !hasAnchor && state.value?.start && state.value?.end) {
      onComplete();
    }
    hadAnchor.current = hasAnchor;
  });

  return null;
}

export function RangeCalendar({ value, onChange, onSelectionComplete, minValue }: RangeCalendarProps) {
  return (
    // The "ar" locale drives the calendar's own direction, month names, and
    // weekday letters — no need for an explicit dir here, the whole page is
    // already RTL.
    <I18nProvider locale="ar">
      <AriaRangeCalendar
        aria-label="اختر نطاق التاريخ"
        value={value}
        onChange={onChange}
        minValue={minValue}
        visibleDuration={{ months: 2 }}
        className="w-full"
      >
        {onSelectionComplete && <SelectionCompleteWatcher onComplete={onSelectionComplete} />}

        <div className="flex items-center justify-between mb-3">
          <Button slot="previous" className="p-1 rounded hover:bg-brand-soft text-brand-muted transition-colors outline-none">
            <ChevronDownIcon width={14} height={14} className="rotate-90 rtl:-rotate-90" />
          </Button>
          <div className="flex-1 flex items-center justify-center sm:justify-around">
            <MonthLabel />
            <div className="hidden sm:block">
              <MonthLabel offset={{ months: 1 }} />
            </div>
          </div>
          <Button slot="next" className="p-1 rounded hover:bg-brand-soft text-brand-muted transition-colors outline-none">
            <ChevronDownIcon width={14} height={14} className="-rotate-90 rtl:rotate-90" />
          </Button>
        </div>

        <div className="flex items-start gap-6">
          <CalendarGridView />
          <div className="hidden sm:block self-stretch border-s border-brand-muted/20" />
          <div className="hidden sm:block">
            <CalendarGridView offset={{ months: 1 }} />
          </div>
        </div>
      </AriaRangeCalendar>
    </I18nProvider>
  );
}
