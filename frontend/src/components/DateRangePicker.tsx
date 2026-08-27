import { useEffect, useMemo, useRef, useState } from "react";
import { DateField, DateInput, DateSegment } from "react-aria-components";
import type { DateValue } from "react-aria-components";
import type { RangeValue } from "@react-types/shared";
import { CalendarDate, endOfMonth, endOfWeek, getLocalTimeZone, startOfMonth, startOfWeek, today } from "@internationalized/date";
import { useDateFormatter, useLocale } from "react-aria";
import { useLang } from "../i18n/LangContext";
import { translations } from "../i18n/translations";
import { CalendarIcon, ChevronDownIcon } from "./icons";
import { OPTION_HOVER_CLASS } from "../utils/styles";
import { FieldShell } from "./FieldShell";
import { RangeCalendar } from "./RangeCalendar";
import { useMenuAlignment } from "../hooks/useMenuAlignment";

interface DateRangePickerProps {
  value: RangeValue<DateValue> | null;
  onChange: (value: RangeValue<DateValue> | null) => void;
}

export function DateRangePicker({ value, onChange }: DateRangePickerProps) {
  const { lang } = useLang();
  const { locale } = useLocale();
  const t = translations[lang].reservationsPage;
  const formatter = useDateFormatter({ month: "short", day: "numeric", year: "numeric" });
  const zone = getLocalTimeZone();
  const now = today(zone);

  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<RangeValue<DateValue> | null>(value);
  const triggerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  function close() {
    setOpen(false);
  }

  function toggle() {
    setOpen((v) => {
      if (!v) setDraft(value);
      return !v;
    });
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

  const presets = useMemo(
    () => [
      { key: "today", label: t.presets.today, range: { start: now, end: now } },
      { key: "yesterday", label: t.presets.yesterday, range: { start: now.subtract({ days: 1 }), end: now.subtract({ days: 1 }) } },
      { key: "thisWeek", label: t.presets.thisWeek, range: { start: startOfWeek(now, locale), end: endOfWeek(now, locale) } },
      {
        key: "lastWeek",
        label: t.presets.lastWeek,
        range: { start: startOfWeek(now.subtract({ weeks: 1 }), locale), end: endOfWeek(now.subtract({ weeks: 1 }), locale) },
      },
      { key: "thisMonth", label: t.presets.thisMonth, range: { start: startOfMonth(now), end: endOfMonth(now) } },
      {
        key: "lastMonth",
        label: t.presets.lastMonth,
        range: { start: startOfMonth(now.subtract({ months: 1 })), end: endOfMonth(now.subtract({ months: 1 })) },
      },
      {
        key: "thisYear",
        label: t.presets.thisYear,
        range: { start: new CalendarDate(now.year, 1, 1), end: new CalendarDate(now.year, 12, 31) },
      },
      {
        key: "lastYear",
        label: t.presets.lastYear,
        range: { start: new CalendarDate(now.year - 1, 1, 1), end: new CalendarDate(now.year - 1, 12, 31) },
      },
    ],
    [now, locale, t],
  );

  const label = value
    ? `${formatter.format(value.start.toDate(zone))} – ${formatter.format(value.end.toDate(zone))}`
    : t.dateRangePlaceholder;

  const thisWeekPreset = presets.find((preset) => preset.key === "thisWeek")!;
  const thisMonthPreset = presets.find((preset) => preset.key === "thisMonth")!;

  function renderDateFields() {
    return (
      <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 min-w-0 w-full">
        <DateField
          aria-label={t.startDate}
          value={draft?.start ?? null}
          onChange={(date) => date && setDraft((prev) => ({ start: date, end: prev?.end ?? date }))}
        >
          <DateInput className="flex px-2.5 py-1.5 rounded-md border border-brand-muted/30 text-sm outline-none transition-colors focus-within:border-black">
            {(segment) => (
              <DateSegment
                segment={segment}
                className="rounded-sm px-0.5 outline-none tabular-nums cursor-text focus:bg-brand-primary/15 focus:text-brand-primary"
              />
            )}
          </DateInput>
        </DateField>
        <span className="text-brand-muted">–</span>
        <DateField
          aria-label={t.endDate}
          value={draft?.end ?? null}
          onChange={(date) => date && setDraft((prev) => ({ start: prev?.start ?? date, end: date }))}
        >
          <DateInput className="flex px-2.5 py-1.5 rounded-md border border-brand-muted/30 text-sm outline-none transition-colors focus-within:border-black">
            {(segment) => (
              <DateSegment
                segment={segment}
                className="rounded-sm px-0.5 outline-none tabular-nums cursor-text focus:bg-brand-primary/15 focus:text-brand-primary"
              />
            )}
          </DateInput>
        </DateField>
      </div>
    );
  }

  const mobileSlot = (
    <div className="flex flex-col items-center gap-3">
      {renderDateFields()}
      <div className="flex items-center justify-center gap-4">
        <button
          type="button"
          onClick={() => setDraft(thisWeekPreset.range)}
          className="text-sm font-medium text-brand-primary hover:underline underline-offset-2"
        >
          {thisWeekPreset.label}
        </button>
        <button
          type="button"
          onClick={() => setDraft(thisMonthPreset.range)}
          className="text-sm font-medium text-brand-primary hover:underline underline-offset-2"
        >
          {thisMonthPreset.label}
        </button>
        <button
          type="button"
          onClick={() => setDraft(null)}
          className="text-sm font-medium text-brand-primary hover:underline underline-offset-2"
        >
          {t.presets.clearDates}
        </button>
      </div>
    </div>
  );

  return (
    <div ref={triggerRef} className="relative shrink-0 max-w-full">
      <FieldShell active={open} className="rounded-md max-w-full">
        <button type="button" onClick={toggle} className="flex items-center gap-2 px-3 py-2 max-w-full w-full outline-none">
          <CalendarIcon width={16} height={16} className="text-brand-muted shrink-0" />
          <span className={`truncate ${value ? "text-brand-text" : "text-brand-muted"}`}>{label}</span>
          <ChevronDownIcon
            width={12}
            height={12}
            className={`ms-auto text-brand-muted transition-transform duration-300 ease-out shrink-0 ${open ? "rotate-180" : ""}`}
          />
        </button>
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
        className={`absolute top-[calc(100%+8px)] z-10 rounded-xl bg-white shadow-xl w-[calc(100vw-2rem)] sm:w-auto max-w-[calc(100vw-2rem)] overflow-x-hidden origin-top transition-[opacity,transform] duration-300 ease-out ${
          menuLeft === null ? "start-0" : ""
        } ${open ? "opacity-100 scale-100" : "opacity-0 scale-95 pointer-events-none invisible"}`}
      >
        <div className="outline-none flex flex-col sm:flex-row">
          {/* Desktop: full preset list as a sidebar */}
          <div className="hidden sm:flex sm:flex-col gap-1 sm:w-36 sm:shrink-0 sm:border-e border-brand-muted/20 p-2">
            {presets.map((preset) => (
              <button
                key={preset.key}
                type="button"
                onClick={() => setDraft(preset.range)}
                className={`shrink-0 text-start px-2.5 py-1.5 rounded-md text-sm text-brand-text whitespace-nowrap ${OPTION_HOVER_CLASS}`}
              >
                {preset.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setDraft(null)}
              className={`shrink-0 text-start px-2.5 py-1.5 rounded-md text-sm text-brand-text whitespace-nowrap ${OPTION_HOVER_CLASS}`}
            >
              {t.presets.clearDates}
            </button>
          </div>

          <div className="p-4 min-w-0 overflow-x-auto">
            <RangeCalendar value={draft} onChange={setDraft} mobileSlot={mobileSlot} />

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mt-4 pt-3 border-t border-brand-muted/20">
              <div className="hidden sm:flex">{renderDateFields()}</div>

              <div className="flex items-center justify-center sm:justify-end gap-2 w-full sm:w-auto sm:shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setDraft(value);
                    close();
                  }}
                  className={`flex-1 sm:flex-none px-3.5 py-2 rounded-lg text-sm text-brand-text text-center ${OPTION_HOVER_CLASS}`}
                >
                  {t.cancelDates}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onChange(draft);
                    close();
                  }}
                  className="flex-1 sm:flex-none px-3.5 py-2 rounded-lg text-sm font-medium bg-brand-primary hover:bg-brand-primary-hover text-white transition-colors text-center"
                >
                  {t.applyDates}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
