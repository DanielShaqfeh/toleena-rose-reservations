import { useEffect, useRef, useState } from "react";
import { DateField, DateInput, DateSegment, I18nProvider } from "react-aria-components";
import type { DateValue } from "react-aria-components";
import type { RangeValue } from "@react-types/shared";
import { CalendarIcon, XIcon } from "./icons";
import { FieldShell } from "./FieldShell";
import { RangeCalendar } from "./RangeCalendar";
import { useMenuAlignment } from "../hooks/useMenuAlignment";

interface DateRangePickerProps {
  value: RangeValue<DateValue> | null;
  onChange: (value: RangeValue<DateValue> | null) => void;
  minValue?: DateValue;
}

export function DateRangePicker({ value, onChange, minValue }: DateRangePickerProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  function close() {
    setOpen(false);
  }

  function toggle() {
    setOpen((v) => !v);
  }

  useEffect(() => {
    if (!open) return;

    function handleClickOutside(e: MouseEvent) {
      if (triggerRef.current && !triggerRef.current.contains(e.target as Node)) close();
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === "Escape") close();
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  const menuLeft = useMenuAlignment(open, triggerRef, panelRef);

  return (
    <div ref={triggerRef} className="relative w-full sm:w-auto sm:shrink-0 sm:ms-auto max-w-full">
      <FieldShell active={open} className="rounded-md max-w-full">
        <div className="flex flex-wrap items-center gap-1 px-2 py-1.5 max-w-full">
          {/* en-GB doesn't affect any displayed language — it's just a locale
              whose native segment order is day/month/year, used here purely
              to put the month segment in the middle. */}
          <I18nProvider locale="en-GB">
            {value && <span className="text-xs text-brand-muted shrink-0">من</span>}
            <DateField
              aria-label="تاريخ البدء"
              value={value?.start ?? null}
              onChange={(date) => date && onChange({ start: date, end: value?.end ?? date })}
              minValue={minValue}
            >
              <DateInput className="flex outline-none">
                {(segment) =>
                  segment.type === "literal" ? (
                    <DateSegment segment={segment} className="text-brand-muted text-sm px-0.5" />
                  ) : (
                    <DateSegment
                      segment={segment}
                      className="rounded-sm px-0.5 outline-none tabular-nums cursor-text text-sm hover:bg-brand-soft focus:bg-brand-soft focus:text-brand-primary aria-[valuetext=Empty]:text-brand-muted"
                    />
                  )
                }
              </DateInput>
            </DateField>

            <span className="text-brand-muted text-sm">–</span>

            {value && <span className="text-xs text-brand-muted shrink-0">إلى</span>}
            <DateField
              aria-label="تاريخ الانتهاء"
              value={value?.end ?? null}
              onChange={(date) => date && onChange({ start: value?.start ?? date, end: date })}
              minValue={minValue}
            >
              <DateInput className="flex outline-none">
                {(segment) =>
                  segment.type === "literal" ? (
                    <DateSegment segment={segment} className="text-brand-muted text-sm px-0.5" />
                  ) : (
                    <DateSegment
                      segment={segment}
                      className="rounded-sm px-0.5 outline-none tabular-nums cursor-text text-sm hover:bg-brand-soft focus:bg-brand-soft focus:text-brand-primary aria-[valuetext=Empty]:text-brand-muted"
                    />
                  )
                }
              </DateInput>
            </DateField>
          </I18nProvider>

          {value && (
            <button
              type="button"
              onClick={() => onChange(null)}
              aria-label="مسح التواريخ"
              className="flex items-center justify-center w-7 h-7 rounded-md text-brand-muted hover:bg-brand-soft hover:text-brand-primary transition-colors shrink-0 ms-auto"
            >
              <XIcon width={14} height={14} />
            </button>
          )}

          <button
            type="button"
            onClick={toggle}
            aria-label="اختر نطاق التاريخ"
            className={`flex items-center justify-center w-7 h-7 rounded-md text-brand-muted hover:bg-brand-soft hover:text-brand-primary transition-colors shrink-0 ${value ? "" : "ms-auto"}`}
          >
            <CalendarIcon width={16} height={16} />
          </button>
        </div>
      </FieldShell>

      {/*
        Deliberately not using react-aria's Popover here: it always clamps
        itself to fit the viewport height, which traps scrolling inside the
        panel. We want the page itself to scroll when this gets tall on
        small screens, so this is a plain absolutely-positioned panel that
        just renders at its natural height.
      */}
      <div
        ref={panelRef}
        style={menuLeft === null ? undefined : { left: menuLeft }}
        className={`absolute top-[calc(100%+8px)] z-10 rounded-xl bg-white shadow-xl p-4 w-[calc(100vw-2rem)] sm:w-auto max-w-[calc(100vw-2rem)] overflow-x-hidden origin-top transition-[opacity,transform] duration-300 ease-out ${
          menuLeft === null ? "start-0" : ""
        } ${open ? "opacity-100 scale-100" : "opacity-0 scale-95 pointer-events-none invisible"}`}
      >
        <RangeCalendar value={value} onChange={onChange} onSelectionComplete={close} minValue={minValue} />
      </div>
    </div>
  );
}
