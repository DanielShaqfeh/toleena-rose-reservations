import { useEffect, useRef, type ReactNode } from "react";
import { TimepickerUI } from "timepicker-ui";
import "timepicker-ui/main.css";
import "./timepicker-ui-theme.css";
import { FieldShell } from "./FieldShell";
import { formatTime, splitTimeLocalized, type Period } from "../utils/reservationTimes";

const AM_LABEL = "صباحاً";
const PM_LABEL = "مساءاً";

/** The picker reports the period as the text it displays (our Arabic label), not "AM"/"PM". */
function periodFromPicker(type: string | undefined): Period {
  const normalized = type?.trim();
  return normalized === PM_LABEL || normalized?.toUpperCase() === "PM" ? "PM" : "AM";
}

interface TimePickerUiFieldProps {
  /** "H:MM AM/PM" — the app's canonical time-of-day string (see reservationTimes.ts). */
  value: string;
  onChange: (value: string) => void;
  label?: string;
  icon?: ReactNode;
}

/**
 * A thin React wrapper around the timepicker-ui library (a vanilla-JS clock
 * picker) — it mounts/destroys the picker on an input ref rather than being
 * a native React component, since the library owns the DOM around the input
 * once created(). Used for the admin-editable check-in/check-out times in
 * الإعدادات, replacing the hand-built hour/minute/AM-PM dropdown trio.
 */
export function TimePickerUiField({ value, onChange, label, icon }: TimePickerUiFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const pickerRef = useRef<TimepickerUI | null>(null);
  // Keeps the mount effect's closure pointing at the latest onChange without
  // needing to re-create (and re-destroy) the picker whenever the parent
  // re-renders with a new inline callback.
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!inputRef.current) return;

    const picker = new TimepickerUI(inputRef.current, {
      clock: { type: "12h" },
      ui: { editable: false },
      labels: { am: AM_LABEL, pm: PM_LABEL, ok: "موافق", cancel: "إلغاء", time: "اختر الوقت" },
      callbacks: {
        onConfirm: (data) => {
          const hour = Number(data.hour);
          const minute = Number(data.minutes);
          const period = periodFromPicker(data.type);
          onChangeRef.current(formatTime(hour, minute, period));
        },
      },
    });
    picker.create();
    // No zero-padding: the library's own parser only accepts 1–9 or 10/11/12
    // for the hour (a leading zero like "08" fails to match and is silently
    // dropped) — our stored "H:MM AM/PM" strings are already unpadded, so
    // pass value through as-is. An empty value means nothing was picked yet —
    // leave the input blank so the placeholder below shows through.
    if (value) picker.setValue(value, true);
    pickerRef.current = picker;

    return () => {
      picker.destroy();
      pickerRef.current = null;
    };
    // Only mounts/tears down once per field instance — see the effect below
    // for syncing later value changes into the already-mounted picker.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (value) pickerRef.current?.setValue(value, true);
    else if (inputRef.current) inputRef.current.value = "";
  }, [value]);

  const timeParts = value ? splitTimeLocalized(value) : null;

  return (
    <FieldShell className="rounded-md px-3.5 py-1.5">
      {label && (
        <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-widest text-black">
          {icon}
          <span>{label}</span>
        </span>
      )}
      <div className="relative min-w-0">
        <input
          ref={inputRef}
          type="text"
          readOnly
          size={1}
          placeholder="اختر الوقت"
          className="w-full min-w-0 bg-transparent text-sm text-transparent caret-transparent border-none outline-none p-0 mt-0.5 cursor-pointer placeholder:text-brand-muted"
        />
        {/* The library writes its own "H:MM AM/PM" text into the input above
            (kept so it can re-parse that format if the clock reopens) — this
            overlay shows the same value with the full Arabic صباحًا/مساءً
            instead of AM/PM, without touching what the library reads. The
            clock and period are two separate flex items (not one bidi-mixed
            string) so their on-screen order is explicit rather than left to
            the bidi algorithm — the clock comes first in source order so it
            lands on the right (this field's RTL flex start), period second. */}
        {timeParts && (
          <span className="absolute inset-0 top-0.5 flex items-center justify-start gap-1 text-sm text-brand-text pointer-events-none">
            <span dir="ltr">{timeParts.clock}</span>
            <span>{timeParts.period}</span>
          </span>
        )}
      </div>
    </FieldShell>
  );
}
