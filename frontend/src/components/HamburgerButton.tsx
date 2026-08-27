import { motion, MotionConfig } from "motion/react";

interface HamburgerButtonProps {
  open: boolean;
  onToggle: () => void;
}

const VARIANTS = {
  top: {
    open: { rotate: ["0deg", "0deg", "45deg"], top: ["35%", "50%", "50%"] },
    closed: { rotate: ["45deg", "0deg", "0deg"], top: ["50%", "50%", "35%"] },
  },
  middle: {
    open: { rotate: ["0deg", "0deg", "-45deg"] },
    closed: { rotate: ["-45deg", "0deg", "0deg"] },
  },
  bottom: {
    open: { rotate: ["0deg", "0deg", "45deg"], bottom: ["35%", "50%", "50%"], left: "50%" },
    closed: { rotate: ["45deg", "0deg", "0deg"], bottom: ["50%", "50%", "35%"], left: "calc(50% + 6px)" },
  },
};

export function HamburgerButton({ open, onToggle }: HamburgerButtonProps) {
  return (
    <MotionConfig transition={{ duration: 0.4, ease: "easeInOut" }}>
      <motion.button
        initial={false}
        animate={open ? "open" : "closed"}
        onClick={onToggle}
        aria-label="Toggle menu"
        className="fixed top-4 start-4 z-50 h-11 w-11 rounded-full bg-white shadow-sm border border-brand-border md:hidden"
      >
        <motion.span
          variants={VARIANTS.top}
          className="absolute h-0.5 w-6 bg-brand-plum"
          style={{ y: "-50%", left: "50%", x: "-50%", top: "35%" }}
        />
        <motion.span
          variants={VARIANTS.middle}
          className="absolute h-0.5 w-6 bg-brand-plum"
          style={{ left: "50%", x: "-50%", top: "50%", y: "-50%" }}
        />
        <motion.span
          variants={VARIANTS.bottom}
          className="absolute h-0.5 w-3 bg-brand-plum"
          style={{ x: "-50%", y: "50%", bottom: "35%", left: "calc(50% + 6px)" }}
        />
      </motion.button>
    </MotionConfig>
  );
}
