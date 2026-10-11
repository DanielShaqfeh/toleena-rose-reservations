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

    // The fixed sidebar sits on top (z-40) of the page content rather than
    // reserving layout space the menu's positioning is aware of, so a menu
    // clamped only to window.innerWidth can land underneath it. Clamp to
    // whichever is smaller: the viewport edge, or the sidebar's own left
    // edge (already off-screen on mobile, where it's translated out).
    const sidebar = document.querySelector("aside");
    const rightBoundary = sidebar ? Math.min(window.innerWidth, sidebar.getBoundingClientRect().left) : window.innerWidth;

    const centered = triggerRect.left + triggerRect.width / 2 - menuWidth / 2;
    const maxLeft = Math.max(rightBoundary - menuWidth - margin, margin);
    const clamped = Math.min(Math.max(centered, margin), maxLeft);

    setLeft(clamped - triggerRect.left);
  }, [open, triggerRef, menuRef, margin]);

  return left;
}
