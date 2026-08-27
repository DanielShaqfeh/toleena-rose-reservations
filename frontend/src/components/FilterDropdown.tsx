import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { ChevronDownIcon } from "./icons";
import { OPTION_HOVER_CLASS } from "../utils/styles";
import { FieldShell } from "./FieldShell";
import { useMenuAlignment } from "../hooks/useMenuAlignment";

interface FilterOption {
  key: string;
  label: string;
}

interface FilterDropdownProps {
  value: string;
  options: FilterOption[];
  onChange: (key: string) => void;
}

const wrapperVariants = {
  open: {
    scaleY: 1,
    transition: { when: "beforeChildren", staggerChildren: 0.1 },
  },
  closed: {
    scaleY: 0,
    transition: { when: "afterChildren", staggerChildren: 0.1 },
  },
};

const itemVariants = {
  open: { opacity: 1, y: 0, transition: { when: "beforeChildren" } },
  closed: { opacity: 0, y: -15, transition: { when: "afterChildren" } },
};

const iconVariants = {
  open: { rotate: 180 },
  closed: { rotate: 0 },
};

export function FilterDropdown({ value, options, onChange }: FilterDropdownProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLUListElement>(null);
  const selected = options.find((option) => option.key === value);

  useEffect(() => {
    if (!open) return;

    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  const menuLeft = useMenuAlignment(open, ref, menuRef);

  return (
    <div ref={ref} className="relative shrink-0">
      <FieldShell active={open} className="rounded-md w-40">
        <button type="button" onClick={() => setOpen((v) => !v)} className="flex items-center gap-2 px-3 py-2 w-full">
          <span className="truncate">{selected?.label}</span>
          <motion.span animate={open ? "open" : "closed"} variants={iconVariants} className="ms-auto shrink-0 text-brand-muted">
            <ChevronDownIcon width={14} height={14} />
          </motion.span>
        </button>
      </FieldShell>

      <motion.ul
        ref={menuRef}
        initial="closed"
        animate={open ? "open" : "closed"}
        variants={wrapperVariants}
        style={menuLeft === null ? { originY: "top" } : { originY: "top", left: menuLeft }}
        className={`absolute top-[110%] z-10 flex flex-col gap-1 w-max min-w-[10rem] max-w-[calc(100vw-2rem)] max-h-60 overflow-y-auto p-1.5 rounded-lg bg-white shadow-xl ${
          menuLeft === null ? "start-1/2 -translate-x-1/2" : ""
        }`}
      >
        {options.map((option) => (
          <motion.li
            key={option.key}
            variants={itemVariants}
            onClick={() => {
              onChange(option.key);
              setOpen(false);
            }}
            className={`px-2.5 py-1.5 rounded-md text-sm cursor-pointer whitespace-nowrap text-brand-text ${OPTION_HOVER_CLASS} ${
              option.key === value ? "text-brand-primary font-medium" : ""
            }`}
          >
            {option.label}
          </motion.li>
        ))}
      </motion.ul>
    </div>
  );
}
