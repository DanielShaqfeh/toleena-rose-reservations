import { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CheckIcon, XIcon } from "./icons";

export interface ToastData {
  type: "success" | "error";
  title: string;
  description: string;
}

interface ToastProps {
  toast: ToastData | null;
  onClose: () => void;
  duration?: number;
}

export function Toast({ toast, onClose, duration = 4000 }: ToastProps) {
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(onClose, duration);
    return () => clearTimeout(timer);
  }, [toast, duration, onClose]);

  return (
    <div className="fixed top-4 inset-x-0 z-50 flex justify-center px-4 pointer-events-none">
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -16, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16, scale: 0.95 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            role={toast.type === "error" ? "alert" : "status"}
            className="pointer-events-auto flex items-center gap-3 max-w-sm w-full rounded-xl bg-white border border-brand-muted/15 shadow-lg px-4 py-3"
          >
            <span
              className={`flex items-center justify-center w-8 h-8 rounded-full shrink-0 ${
                toast.type === "success"
                  ? "bg-status-confirmed-bg text-status-confirmed"
                  : "bg-status-cancelled-bg text-status-cancelled"
              }`}
            >
              {toast.type === "success" ? <CheckIcon width={15} height={15} /> : <XIcon width={15} height={15} />}
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-brand-text">{toast.title}</p>
              <p className="text-xs text-brand-muted mt-0.5 leading-relaxed">{toast.description}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="text-brand-muted hover:text-brand-text transition-colors shrink-0"
            >
              <XIcon width={14} height={14} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
