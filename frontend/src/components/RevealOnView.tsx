import { motion } from "motion/react";
import type { ReactNode } from "react";

interface RevealOnViewProps {
  children: ReactNode;
  className?: string;
  /** Stagger consecutive items (e.g. cards in a grid) by passing an
   * increasing delay per item — in seconds. */
  delay?: number;
}

// The one "fade + slide up, once when scrolled into view" reveal used across
// the app — reservation cards (بطاقات), التحليلات's stat cards and charts,
// and anywhere else content should animate in on view — so it's always the
// same motion instead of each place hand-rolling its own transition values.
export function RevealOnView({ children, className, delay = 0 }: RevealOnViewProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.6, ease: "easeOut", delay }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
