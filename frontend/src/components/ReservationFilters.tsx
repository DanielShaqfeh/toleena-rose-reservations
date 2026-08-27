import type { DateValue } from "react-aria-components";
import type { RangeValue } from "@react-types/shared";
import { translations } from "../i18n/translations";
import { useLang } from "../i18n/LangContext";
import { SearchIcon } from "./icons";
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
}

export function ReservationFilters({
  search,
  onSearchChange,
  typeFilter,
  onTypeFilterChange,
  statusFilter,
  onStatusFilterChange,
  dateRange,
  onDateRangeChange,
}: ReservationFiltersProps) {
  const { lang } = useLang();
  const t = translations[lang].reservationsPage;

  const typeOptions = [
    { key: "all", label: t.allTypes },
    { key: "morning", label: t.types.morning },
    { key: "night", label: t.types.night },
    { key: "fullDay", label: t.types.fullDay },
    { key: "party", label: t.types.party },
    { key: "eidAdha", label: t.types.eidAdha },
  ];

  const statusOptions = [
    { key: "all", label: t.allStatuses },
    { key: "confirmed", label: t.statuses.confirmed },
    { key: "pending", label: t.statuses.pending },
  ];

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 max-w-full">
      <FieldShell className="relative w-full sm:w-56 min-w-0 rounded-md">
        <SearchIcon
          className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-brand-muted"
          width={16}
          height={16}
        />
        <input
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={t.searchPlaceholder}
          className="w-full ps-9 pe-3 py-2 bg-transparent outline-none"
        />
      </FieldShell>

      <div className="flex flex-wrap items-center gap-3 max-w-full">
        <DateRangePicker value={dateRange} onChange={onDateRangeChange} />

        <FilterDropdown value={typeFilter} options={typeOptions} onChange={onTypeFilterChange} />
        <FilterDropdown value={statusFilter} options={statusOptions} onChange={onStatusFilterChange} />
      </div>
    </div>
  );
}
