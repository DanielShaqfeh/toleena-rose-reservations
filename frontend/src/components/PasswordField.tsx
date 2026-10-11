import { useState } from "react";
import { FieldShell } from "./FieldShell";
import { EyeIcon, EyeOffIcon } from "./icons";

interface PasswordFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  autoFocus?: boolean;
  disabled?: boolean;
  /** Controlled visibility — pass together with `onToggleVisible` to sync multiple fields (e.g. password + confirm password). */
  visible?: boolean;
  onToggleVisible?: () => void;
}

export function PasswordField({
  id,
  label,
  value,
  onChange,
  error,
  autoFocus,
  disabled = false,
  visible: visibleProp,
  onToggleVisible,
}: PasswordFieldProps) {
  const [internalVisible, setInternalVisible] = useState(false);

  const isControlled = visibleProp !== undefined && onToggleVisible !== undefined;
  const visible = isControlled ? visibleProp : internalVisible;
  const toggleVisible = isControlled ? onToggleVisible : () => setInternalVisible((v) => !v);

  const showLabel = "إظهار كلمة المرور";
  const hideLabel = "إخفاء كلمة المرور";

  return (
    <div>
      <FieldShell className={`rounded-md px-3.5 py-1.5 ${disabled ? "opacity-60" : ""}`} hasError={!!error}>
        <label htmlFor={id} className="block text-[10px] font-semibold uppercase tracking-widest text-black">
          {label}
        </label>
        <div className="flex items-center gap-1.5 mt-0.5">
          <input
            id={id}
            type={visible ? "text" : "password"}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="w-full bg-transparent text-sm text-brand-text border-none outline-none p-0 disabled:cursor-not-allowed"
            autoFocus={autoFocus}
            disabled={disabled}
          />
          <button
            type="button"
            onClick={toggleVisible}
            disabled={disabled}
            aria-label={visible ? hideLabel : showLabel}
            title={visible ? hideLabel : showLabel}
            className="text-brand-muted hover:text-brand-text transition-colors shrink-0 disabled:pointer-events-none"
          >
            {visible ? <EyeIcon width={16} height={16} /> : <EyeOffIcon width={16} height={16} />}
          </button>
        </div>
      </FieldShell>
      {error && <p className="text-[10px] text-status-cancelled mt-1">{error}</p>}
    </div>
  );
}
