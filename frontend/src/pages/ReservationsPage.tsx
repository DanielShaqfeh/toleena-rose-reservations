import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import type { DateValue } from "react-aria-components";
import type { RangeValue } from "@react-types/shared";
import { getLocalTimeZone, today } from "@internationalized/date";
import { AppLayout } from "../components/AppLayout";
import { GridIcon, PlusIcon, CalendarIcon } from "../components/icons";
import { SegmentedToggle, type SegmentedToggleTab } from "../components/SegmentedToggle";
import { ReservationFilters } from "../components/ReservationFilters";
import { ReservationsCards } from "../components/ReservationsCards";
import { ReservationsCalendar } from "../components/ReservationsCalendar";
import { ConfirmDeleteModal } from "../components/ConfirmDeleteModal";
import { EditReservationModal } from "../components/EditReservationModal";
import { Toast, type ToastData } from "../components/Toast";
import { useReservations } from "../context/ReservationsContext";
import { useCurrentUser } from "../context/AuthContext";
import { permissionsFor } from "../utils/permissions";
import { describeError } from "../api/client";
import type { ReservationInput } from "../api/reservations";
import { useReservationList, useReservationRange, type ReservationFilterValues } from "../hooks/useReservationList";
import type { Reservation, ReservationStatus } from "../types/reservation";
import { useSingleFlight } from "../hooks/useSingleFlight";

type ViewMode = "cards" | "calendar";

const VIEW_TABS: SegmentedToggleTab<ViewMode>[] = [
  { key: "cards", label: "بطاقات", icon: <GridIcon width={14} height={14} /> },
  { key: "calendar", label: "تقويم", icon: <CalendarIcon width={14} height={14} /> },
];

export function ReservationsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { updateReservation, deleteReservation: removeReservation } = useReservations();
  const { manageReservations } = permissionsFor(useCurrentUser().role);
  const [toast, setToast] = useState<ToastData | null>(() => (location.state as { toast?: ToastData } | null)?.toast ?? null);
  const [editError, setEditError] = useState<string | null>(null);

  // Show a toast handed off from another page's redirect (e.g. after
  // signing in), then clear it so refreshing/going back doesn't replay it.
  useEffect(() => {
    if ((location.state as { toast?: ToastData } | null)?.toast) navigate(location.pathname, { replace: true, state: {} });
  }, [location.pathname, location.state, navigate]);

  const [viewMode, setViewMode] = useState<ViewMode>("cards");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateRange, setDateRange] = useState<RangeValue<DateValue> | null>(null);
  const [deleteReservation, setDeleteReservation] = useState<Reservation | null>(null);
  const lock = useSingleFlight();
  const [editReservation, setEditReservation] = useState<Reservation | null>(null);
  const [calendarRange, setCalendarRange] = useState({ from: "", to: "" });

  const todayDate = useMemo(() => today(getLocalTimeZone()), []);

  const filters = useMemo<ReservationFilterValues>(
    () => ({ search, type: typeFilter, status: statusFilter, from: dateRange?.start.toString(), to: dateRange?.end.toString() }),
    [search, typeFilter, statusFilter, dateRange],
  );
  const list = useReservationList("current", filters, viewMode === "cards");
  const calendar = useReservationRange("current", filters, calendarRange.from, calendarRange.to, viewMode === "calendar");

  function handleDeleteReservation(reservation: Reservation) {
    setDeleteReservation(reservation);
  }

  async function handleConfirmDelete(reservation: Reservation) {
    if (!lock.acquire()) return;
    try {
      await removeReservation(reservation.id);
      setToast({ type: "success", title: "تم حذف الحجز", description: `تم حذف الحجز ${reservation.id}.` });
    } catch (error) {
      setToast({ type: "error", title: "تعذر حذف الحجز", description: describeError(error) });
    } finally {
      lock.release();
    }
    setDeleteReservation(null);
  }

  function handleEditReservation(reservation: Reservation) {
    setEditError(null);
    setEditReservation(reservation);
  }

  async function handleSaveEditedReservation(patch: Partial<ReservationInput> & { status?: ReservationStatus }) {
    if (!editReservation) return;
    try {
      await updateReservation(editReservation.id, patch);
      setEditReservation(null);
    } catch (error) {
      setEditError(describeError(error));
      throw error;
    }
  }

  return (
    <AppLayout>
      <Toast toast={toast} onClose={() => setToast(null)} />

      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 px-6 md:px-8 pb-6">
          {manageReservations && (
          <div className="flex items-center justify-end gap-2 md:hidden">
            <button
              type="button"
              onClick={() => navigate("/reservations/new")}
              aria-label="حجز جديد"
              className="h-10 flex items-center justify-center gap-1.5 bg-brand-primary hover:bg-brand-primary-hover text-white text-sm font-medium rounded-lg px-2.5 sm:px-4 transition-colors"
            >
              <PlusIcon width={16} height={16} />
              <span>حجز جديد</span>
            </button>
          </div>
          )}

          <div>
            <h1 className="text-lg sm:text-2xl font-semibold text-brand-text">الحجوزات</h1>
            <p className="text-sm text-brand-muted mt-1">لوحة تحكم الموظفين لإدارة حجوزات العملاء</p>
          </div>

          {manageReservations && (
          <div className="hidden md:flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate("/reservations/new")}
              aria-label="حجز جديد"
              className="h-10 flex items-center justify-center gap-1.5 bg-brand-primary hover:bg-brand-primary-hover text-white text-sm font-medium rounded-lg px-2.5 sm:px-4 transition-colors"
            >
              <PlusIcon width={16} height={16} />
              <span className="hidden sm:inline">حجز جديد</span>
            </button>
          </div>
          )}
        </div>

        <div className="border-b border-brand-muted/25" />

        <div className="px-6 md:px-8 mt-6">
          <ReservationFilters
            search={search}
            onSearchChange={setSearch}
            typeFilter={typeFilter}
            onTypeFilterChange={setTypeFilter}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            dateRange={dateRange}
            onDateRangeChange={setDateRange}
            dateMinValue={todayDate}
            onClearFilters={() => {
              setSearch("");
              setTypeFilter("all");
              setStatusFilter("all");
              setDateRange(null);
            }}
          />

          <div className="flex items-center justify-end gap-3 mt-4">
            <SegmentedToggle tabs={VIEW_TABS} value={viewMode} onChange={setViewMode} layoutId="viewToggleIndicator" className="shrink-0" />
          </div>

          {(viewMode === "cards" ? list.error : calendar.error) && (
            <p className="text-sm text-status-cancelled mt-4">{viewMode === "cards" ? list.error : calendar.error}</p>
          )}

          <div className="mt-4">
            {viewMode === "cards" ? (
              <ReservationsCards
                reservations={list.items}
                isLoading={list.loading}
                hasMore={list.hasMore}
                isLoadingMore={list.loadingMore}
                onLoadMore={() => void list.loadMore()}
                onEdit={manageReservations ? handleEditReservation : undefined}
                onDelete={manageReservations ? handleDeleteReservation : undefined}
                showTicketActions={manageReservations}
              />
            ) : (
              <ReservationsCalendar
                reservations={calendar.items}
                isLoading={calendar.loading}
                onRangeChange={(from, to) => setCalendarRange({ from, to })}
                onEdit={manageReservations ? handleEditReservation : undefined}
              />
            )}
          </div>
        </div>

      <ConfirmDeleteModal
        reservation={deleteReservation}
        onConfirm={(reservation) => void handleConfirmDelete(reservation)}
        onCancel={() => setDeleteReservation(null)}
      />
      <EditReservationModal
        key={editReservation?.id ?? "closed"}
        reservation={editReservation}
        onOpenChange={(open) => !open && setEditReservation(null)}
        onSave={handleSaveEditedReservation}
        errorMessage={editError}
      />
    </AppLayout>
  );
}
