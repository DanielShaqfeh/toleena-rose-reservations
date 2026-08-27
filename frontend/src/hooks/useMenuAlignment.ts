import { useLayoutEffect, useState, type RefObject } from "react";

/**
 * Shared positioning logic for any dropdown-style menu anchored under a
 * trigger element: centers the menu under the trigger, then clamps it so it
 * never spills past the viewport edges (shifting left/right as needed).
 * Used by every filter menu so they all behave identically regardless of
 * their content width or position in the row.
 */
export function useMenuAlignment(
  open: boolean,
  triggerRef: RefObject<HTMLElement | null>,
  menuRef: RefObject<HTMLElement | null>,
  margin = 16,
) {
  const [left, setLeft] = useState<number | null>(null);

  useLayoutEffect(() => {
    if (!open) return;
    const trigger = triggerRef.current;
    const menu = menuRef.current;
    if (!trigger || !menu) return;

    const triggerRect = trigger.getBoundingClientRect();
    const menuWidth = menu.offsetWidth;

    const centered = triggerRect.left + triggerRect.width / 2 - menuWidth / 2;
    const maxLeft = Math.max(window.innerWidth - menuWidth - margin, margin);
    const clamped = Math.min(Math.max(centered, margin), maxLeft);

    setLeft(clamped - triggerRect.left);
  }, [open, triggerRef, menuRef, margin]);

  return left;
}
