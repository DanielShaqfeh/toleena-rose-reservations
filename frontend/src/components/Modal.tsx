import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";

interface ModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
  className?: string;
}

export function Modal({ isOpen, onOpenChange, children, className = "" }: ModalProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    const raf = requestAnimationFrame(() => setVisible(true));
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleEscape(e: KeyboardEvent) {
      if (e.key === "Escape") onOpenChange(false);
    }
    document.addEventListener("keydown", handleEscape);

    return () => {
      cancelAnimationFrame(raf);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleEscape);
      setVisible(false);
    };
  }, [isOpen, onOpenChange]);

  if (!isOpen) return null;

  return createPortal(
    <div
      className={`fixed inset-0 z-50 overflow-y-auto overflow-x-hidden bg-black/40 transition-opacity duration-200 ease-out ${
        visible ? "opacity-100" : "opacity-0"
      }`}
    >
      {/* min-h-full (rather than the flex row itself being fixed-height)
          means short content still centers vertically, but content taller
          than the viewport pushes this wrapper taller and the outer overlay
          scrolls to reveal all of it — no inner scrollbar, no clipped top.
          The click-outside-to-close handler lives here (not the outer div)
          since this is the element whose own background is the clickable
          "outside the dialog" area once padding is added. */}
      <div
        className="min-h-full flex items-center justify-center p-4"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) onOpenChange(false);
        }}
      >
        <div
          role="dialog"
          aria-modal="true"
          className={`w-full rounded-2xl bg-white shadow-xl outline-none transition-[opacity,transform] duration-200 ease-out ${
            visible ? "opacity-100 scale-100" : "opacity-0 scale-95"
          } ${className}`}
        >
          {children}
        </div>
      </div>
    </div>,
    document.body,
  );
}
