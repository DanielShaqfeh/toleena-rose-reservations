import type { DateValue } from "react-aria-components";
import type { RangeValue } from "@react-types/shared";
import { useSettings } from "../context/SettingsContext";
import { SearchIcon, XIcon } from "./icons";
import { FilterDropdown } from "./FilterDropdown";
import { DateRangePicker } from "./DateRangePicker";
import { FieldShell } from "./FieldShell";

interface ReservationFiltersProps {
  search: string;
  onSearchChange: (value: string) => void;
  typeFilter: string;
  onTypeFilterChange: (value: string) => void;
  statusFilter: string;
  onStatusFilterChange: (value: string) => void;
  dateRange: RangeValue<DateValue> | null;
  onDateRangeChange: (value: RangeValue<DateValue> | null) => void;
  onClearFilters: () => void;
  dateMinValue?: DateValue;
  statusOptions?: { key: string; label: string }[];
}

// Only the statuses that can actually appear on الحجوزات الحالية —
// confirmed/pending. The finished page passes its own set (completed,
// cancelled, no-show) since none of its reservations can ever be these.
export const STATUS_OPTIONS = [
  { key: "all", label: "كل الحالات" },
  { key: "confirmed", label: "حجز مؤكد" },
  { key: "pending", label: "مبدئي" },
];

export const FINISHED_STATUS_OPTIONS = [
  { key: "all", label: "كل الحالات" },
  { key: "completed", label: "مكتمل" },
  { key: "cancelled", label: "ملغى" },
  { key: "noShow", label: "لم يحضر" },
];

export function ReservationFilters({
  search,
  onSearchChange,
  typeFilter,
  onTypeFilterChange,
  statusFilter,
  onStatusFilterChange,
  dateRange,
  onDateRangeChange,
  onClearFilters,
  dateMinValue,
  statusOptions = STATUS_OPTIONS,
}: ReservationFiltersProps) {
  const { packages } = useSettings();
  // Includes every package regardless of active state — a filter needs to
  // find reservations booked under a type that's since been switched off,
  // unlike the new/edit reservation dropdowns which only offer active ones.
  const typeOptions = [
    { key: "all", label: "كل الأنواع" },
    ...packages.map((pkg) => ({ key: pkg.type, label: pkg.label })),
  ];
  const hasActiveFilters = !!search.trim() || typeFilter !== "all" || statusFilter !== "all" || !!dateRange;

  return (
    <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 max-w-full">
      <FieldShell className="relative w-full sm:w-80 min-w-0 rounded-md">
        <SearchIcon
          className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-brand-muted"
          width={16}
          height={16}
        />
        <input
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="البحث باسم العميل أو رقم الحجز..."
          className="w-full ps-9 pe-8 py-2 bg-transparent outline-none"
        />
        {search && (
          <button
            type="button"
            onClick={() => onSearchChange("")}
            aria-label="مسح البحث"
            className="absolute end-1.5 top-1/2 -translate-y-1/2 flex items-center justify-center w-6 h-6 rounded-md text-brand-muted hover:bg-brand-soft hover:text-brand-primary transition-colors"
          >
            <XIcon width={13} height={13} />
          </button>
        )}
      </FieldShell>

      {/*
        This wrapper is only a real grid below `sm`. From `sm` up it becomes
        `contents`, so its children dissolve into the outer flex-wrap row
        and can flow freely next to the search field (and each other) based
        on actual available width, instead of wrapping as one atomic block.
      */}
      <div className="grid grid-cols-2 sm:contents gap-3 w-full sm:w-auto max-w-full">
        <div className="col-span-2 sm:contents">
          <DateRangePicker value={dateRange} onChange={onDateRangeChange} minValue={dateMinValue} />
        </div>

        <FilterDropdown value={typeFilter} options={typeOptions} onChange={onTypeFilterChange} />
        <FilterDropdown value={statusFilter} options={statusOptions} onChange={onStatusFilterChange} />

        {hasActiveFilters && (
          <div className="col-span-2 sm:contents">
            <button
              type="button"
              onClick={onClearFilters}
              className="flex items-center justify-center sm:justify-start gap-1.5 text-sm font-medium text-brand-muted hover:bg-brand-soft hover:text-brand-primary rounded-md px-2.5 py-2 transition-colors shrink-0 w-full sm:w-auto"
            >
              <XIcon width={14} height={14} />
              مسح الفلاتر
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
