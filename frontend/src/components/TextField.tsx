import type { ReactNode } from "react";
import { FieldShell } from "./FieldShell";

interface TextFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  type?: "text" | "number";
  dir?: "ltr" | "rtl";
  /** Optional small icon rendered next to the label. */
  icon?: ReactNode;
  /** Placeholder shown when the field is empty — e.g. "0" for a numeric
   * field that starts blank, so it's a hint rather than a value the user
   * has to clear before typing. */
  placeholder?: string;
}

export function TextField({ id, label, value, onChange, error, type = "text", dir, icon, placeholder }: TextFieldProps) {
  return (
    <div>
      <FieldShell className="rounded-md px-3.5 py-1.5" hasError={!!error}>
        <label htmlFor={id} className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-widest text-black">
          {icon}
          <span>{label}</span>
        </label>
        <input
          id={id}
          type={type}
          min={type === "number" ? 0 : undefined}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          dir={dir}
          placeholder={placeholder}
          className={`w-full bg-transparent text-sm text-brand-text border-none outline-none p-0 mt-0.5 placeholder:text-brand-muted ${dir === "ltr" ? "text-right" : ""}`}
        />
      </FieldShell>
      {error && <p className="text-[10px] text-status-cancelled mt-1">{error}</p>}
    </div>
  );
}
