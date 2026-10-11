import { useEffect, useRef, useState, type ReactNode } from "react";
import { DateField, DateInput, DateSegment, I18nProvider } from "react-aria-components";
import type { CalendarDate } from "@internationalized/date";
import { CalendarIcon, XIcon } from "./icons";
import { FieldShell } from "./FieldShell";
import { SingleCalendar } from "./SingleCalendar";
import { useMenuAlignment } from "../hooks/useMenuAlignment";

interface DatePickerProps {
  id?: string;
  label: string;
  value: CalendarDate | null;
  onChange: (value: CalendarDate | null) => void;
  error?: string;
  /** Optional small icon rendered next to the label. */
  icon?: ReactNode;
  /** Dates before this are disabled — in the calendar grid and when typing the segments directly (e.g. pass today to block past dates). */
  minValue?: CalendarDate;
}

export function DatePicker({ id, label, value, onChange, error, icon, minValue }: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  function close() {
    setOpen(false);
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
    <div ref={triggerRef} className="relative w-full">
      <FieldShell active={open} className="rounded-md px-3.5 py-1.5" hasError={!!error}>
        <label htmlFor={id} className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-widest text-black">
          {icon}
          <span>{label}</span>
        </label>
        <div className="flex items-center gap-1 mt-0.5">
          {/* en-GB doesn't affect any displayed language — it's just a locale
              whose native segment order is day/month/year, used here purely
              to put the month segment in the middle. */}
          <I18nProvider locale="en-GB">
            <DateField id={id} aria-label={label} value={value} onChange={(date) => onChange(date)} minValue={minValue}>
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
              aria-label="مسح التاريخ"
              className="flex items-center justify-center w-6 h-6 rounded-md text-brand-muted hover:bg-brand-soft hover:text-brand-primary transition-colors shrink-0 ms-auto"
            >
              <XIcon width={13} height={13} />
            </button>
          )}

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label="اختر التاريخ"
            className={`flex items-center justify-center w-6 h-6 rounded-md text-brand-muted hover:bg-brand-soft hover:text-brand-primary transition-colors shrink-0 ${value ? "" : "ms-auto"}`}
          >
            <CalendarIcon width={14} height={14} />
          </button>
        </div>
      </FieldShell>
      {error && <p className="text-[10px] text-status-cancelled mt-1">{error}</p>}

      {/*
        Deliberately not using react-aria's Popover here: it always clamps
        itself to fit the viewport height, which traps scrolling inside the
        panel. We want the modal itself to scroll when this gets tall on
        small screens, so this is a plain absolutely-positioned panel that
        just renders at its natural height.
      */}
      <div
        ref={panelRef}
        style={menuLeft === null ? undefined : { left: menuLeft }}
        className={`absolute top-[calc(100%+8px)] z-10 rounded-xl bg-white shadow-xl p-4 w-[calc(100vw-2rem)] sm:w-72 max-w-[calc(100vw-2rem)] overflow-x-hidden origin-top transition-[opacity,transform] duration-300 ease-out ${
          menuLeft === null ? "start-0" : ""
        } ${open ? "opacity-100 scale-100" : "opacity-0 scale-95 pointer-events-none invisible"}`}
      >
        <SingleCalendar value={value} onChange={onChange} onSelectionComplete={close} minValue={minValue} />
      </div>
    </div>
  );
}
