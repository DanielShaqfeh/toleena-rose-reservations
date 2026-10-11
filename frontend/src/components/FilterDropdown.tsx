import { useEffect, useRef, useState, type ReactNode } from "react";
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
  /** Optional label rendered above the selected value, matching the other
   * form fields' compact label-in-box layout. */
  label?: string;
  /** Overrides the trigger's default size/width classes (e.g. to match
   * sibling form fields). Falls back to the filter-bar's own sizing. */
  className?: string;
  /** Renders just the trigger text + chevron with no FieldShell (no border/bg/padding of its own) — for embedding several of these inline inside one shared field box (e.g. hour : minute ص/م). */
  bare?: boolean;
  /** Optional small icon rendered next to the label (only used when `label` is set). */
  icon?: ReactNode;
  /** Lays the options out as a grid with this many columns instead of a vertical scrolling list — for a small fixed set (e.g. the party-hour list) that should fit on screen without scrolling. */
  menuColumns?: number;
  /** Overrides the trigger's displayed text (the selected option's own `label` is still what shows inside the menu). For when the menu needs more context per option than the collapsed field should show — e.g. the party-hour menu spells out "11 ص" per item, but the collapsed field should just read "11". */
  triggerLabel?: string;
}

// Just the menu dropping open/closed (scaleY) — no per-item stagger, so the
// animation's length doesn't grow with the option count (a 60-item list
// would otherwise take seconds to finish opening/closing).
const wrapperVariants = {
  open: { scaleY: 1, transition: { duration: 0.15, ease: "easeOut" as const } },
  closed: { scaleY: 0, transition: { duration: 0.12, ease: "easeIn" as const } },
};

const iconVariants = {
  open: { rotate: 180 },
  closed: { rotate: 0 },
};

export function FilterDropdown({
  value,
  options,
  onChange,
  label,
  className,
  bare,
  icon,
  menuColumns,
  triggerLabel,
}: FilterDropdownProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLUListElement>(null);
  const selected = options.find((option) => option.key === value);
  const displayLabel = triggerLabel ?? selected?.label;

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
    <div ref={ref} className={`relative ${label ? "w-full" : "shrink-0"}`}>
      {bare ? (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className={`flex items-center gap-0.5 text-sm text-brand-text ${className ?? ""}`}
        >
          <span className="truncate">{displayLabel}</span>
          <motion.span animate={open ? "open" : "closed"} variants={iconVariants} className="shrink-0 text-brand-muted">
            <ChevronDownIcon width={11} height={11} />
          </motion.span>
        </button>
      ) : (
        <FieldShell active={open} className={className ?? "rounded-md w-full sm:w-40"}>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className={`flex items-center gap-2 w-full ${label ? "px-3.5 py-1.5" : "px-3 py-2"}`}
          >
            <span className="flex-1 min-w-0 text-start">
              {label && (
                <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-widest text-black">
                  {icon}
                  <span>{label}</span>
                </span>
              )}
              <span className={`block truncate ${label ? "text-sm text-brand-text mt-0.5" : ""}`}>{displayLabel}</span>
            </span>
            <motion.span animate={open ? "open" : "closed"} variants={iconVariants} className="shrink-0 text-brand-muted">
              <ChevronDownIcon width={14} height={14} />
            </motion.span>
          </button>
        </FieldShell>
      )}

      <motion.ul
        ref={menuRef}
        initial="closed"
        animate={open ? "open" : "closed"}
        variants={wrapperVariants}
        style={{
          ...(label || menuLeft === null ? { originY: "top" } : { originY: "top", left: menuLeft }),
          ...(menuColumns ? { gridTemplateColumns: `repeat(${menuColumns}, minmax(0, 1fr))` } : {}),
        }}
        className={`absolute top-[110%] z-10 gap-1 p-1.5 rounded-lg bg-white shadow-xl ${
          menuColumns ? "grid" : "flex flex-col max-h-60 overflow-y-auto"
        } ${
          label
            ? "start-0 w-full"
            : `${menuColumns ? "w-max" : "w-max min-w-[10rem]"} max-w-[calc(100vw-2rem)] ${menuLeft === null ? "start-1/2 -translate-x-1/2" : ""}`
        }`}
      >
        {options.map((option) => (
          <li
            key={option.key}
            onClick={() => {
              onChange(option.key);
              setOpen(false);
            }}
            className={`px-2.5 py-1.5 rounded-md text-sm cursor-pointer whitespace-nowrap text-brand-text ${
              menuColumns
                ? "text-center hover:bg-brand-soft transition-colors duration-200 ease-out"
                : OPTION_HOVER_CLASS
            } ${option.key === value ? "text-brand-primary font-medium" : ""}`}
          >
            {option.label}
          </li>
        ))}
      </motion.ul>
    </div>
  );
}
