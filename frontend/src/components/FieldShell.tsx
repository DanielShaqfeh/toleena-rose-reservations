import { useState, type FocusEvent, type ReactNode } from "react";

interface FieldShellProps {
  className?: string;
  active?: boolean;
  children: ReactNode;
}

/**
 * Shared bordered container for filter-bar controls (search input, dropdown
 * triggers, date field). Shows a black border + ring on hover and while
 * focused.
 *
 * If `active` is provided, it takes full control of the "focused" look
 * instead of DOM focus — use this for click-to-toggle triggers (dropdown,
 * date field) so the border appears exactly while the menu/popover is open
 * and disappears the instant it closes, even though the trigger itself may
 * keep DOM focus after closing (or the popover portals focus away from the
 * trigger while open). Omit `active` for plain fields like a text input,
 * where the natural focus-within behavior is what you want.
 */
export function FieldShell({ className = "", active, children }: FieldShellProps) {
  const [focusWithin, setFocusWithin] = useState(false);
  const isActive = active !== undefined ? active : focusWithin;

  function handleBlur(e: FocusEvent<HTMLDivElement>) {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) setFocusWithin(false);
  }

  return (
    <div
      onFocus={() => setFocusWithin(true)}
      onBlur={handleBlur}
      className={`bg-white border text-sm text-brand-text outline-none transition-all duration-200 ease-out ${
        isActive ? "border-black shadow-[0_0_0_1px_black]" : "border-transparent hover:border-black"
      } ${className}`}
    >
      {children}
    </div>
  );
}
