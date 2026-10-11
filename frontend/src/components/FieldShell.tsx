import { useState, type FocusEvent, type ReactNode } from "react";

interface FieldShellProps {
  className?: string;
  active?: boolean;
  hasError?: boolean;
  children: ReactNode;
}

// One shared border treatment for every input-like field across the app
// (text fields, dropdowns, date picker, etc.): faint at rest, a touch
// stronger on hover, strongest while focused/open — consistent everywhere,
// regardless of what's behind the field.
export function FieldShell({ className = "", active, hasError = false, children }: FieldShellProps) {
  const [focusWithin, setFocusWithin] = useState(false);
  const isActive = active !== undefined ? active : focusWithin;

  function handleBlur(e: FocusEvent<HTMLDivElement>) {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) setFocusWithin(false);
  }

  // Border is faint at rest on larger screens, but on phones (where most
  // staff use this app) that same opacity reads as barely-there — bump it
  // up on small screens only, same pattern used for the calendar's borders.
  const borderClass = hasError
    ? "border-status-cancelled shadow-[0_0_0_1px_#C6474A]"
    : isActive
      ? "border-brand-muted/70"
      : "border-brand-muted/45 hover:border-brand-muted/70 sm:border-brand-muted/25 sm:hover:border-brand-muted/50";

  return (
    <div
      onFocus={() => setFocusWithin(true)}
      onBlur={handleBlur}
      className={`bg-white border text-sm text-brand-text outline-none transition-all duration-200 ease-out ${borderClass} ${className}`}
    >
      {children}
    </div>
  );
}
