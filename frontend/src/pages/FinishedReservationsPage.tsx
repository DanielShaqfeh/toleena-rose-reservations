import { useMemo, useState } from "react";
import type { DateValue } from "react-aria-components";
import type { RangeValue } from "@react-types/shared";
import { AppLayout } from "../components/AppLayout";
import { FINISHED_STATUS_OPTIONS, ReservationFilters } from "../components/ReservationFilters";
import { ReservationsCards } from "../components/ReservationsCards";
import { ConfirmDeleteModal } from "../components/ConfirmDeleteModal";
import { Toast, type ToastData } from "../components/Toast";
import { useReservations } from "../context/ReservationsContext";
import { useCurrentUser } from "../context/AuthContext";
import { permissionsFor } from "../utils/permissions";
import { describeError } from "../api/client";
import { useReservationList, type ReservationFilterValues } from "../hooks/useReservationList";
import type { Reservation } from "../types/reservation";
import { useSingleFlight } from "../hooks/useSingleFlight";

export function FinishedReservationsPage() {
  const { restoreReservation, deleteReservation } = useReservations();
  const { manageReservations } = permissionsFor(useCurrentUser().role);
  const lock = useSingleFlight();
  const [pendingDelete, setPendingDelete] = useState<Reservation | null>(null);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateRange, setDateRange] = useState<RangeValue<DateValue> | null>(null);
  const [toast, setToast] = useState<ToastData | null>(null);

  // Puts a mistakenly closed-out reservation back where it came from —
  // حجز مؤكد or مبدئي, whichever it actually was before — and sends it back
  // to الحجوزات الحالية.
  async function handleRestore(reservation: Reservation) {
    if (!lock.acquire()) return;
    try {
      await restoreReservation(reservation.id);
      setToast({
        type: "success",
        title: "تمت استعادة الحجز",
        description: `تم نقل حجز ${reservation.clientName} إلى الحجوزات الحالية.`,
      });
    } catch (error) {
      setToast({ type: "error", title: "تعذرت استعادة الحجز", description: describeError(error) });
    } finally {
      lock.release();
    }
  }

  async function handleConfirmDelete(reservation: Reservation) {
    if (!lock.acquire()) return;
    try {
      await deleteReservation(reservation.id);
      setToast({ type: "success", title: "تم حذف الحجز", description: `تم حذف الحجز ${reservation.id}.` });
    } catch (error) {
      setToast({ type: "error", title: "تعذر حذف الحجز", description: describeError(error) });
    } finally {
      lock.release();
    }
    setPendingDelete(null);
  }

  const filters = useMemo<ReservationFilterValues>(
    () => ({ search, type: typeFilter, status: statusFilter, from: dateRange?.start.toString(), to: dateRange?.end.toString() }),
    [search, typeFilter, statusFilter, dateRange],
  );
  const list = useReservationList("finished", filters);

  return (
    <AppLayout>
      <Toast toast={toast} onClose={() => setToast(null)} />

      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 px-6 md:px-8 pb-6">
        <div>
          <h1 className="text-lg sm:text-2xl font-semibold text-brand-text">الحجوزات المنتهية</h1>
          <p className="text-sm text-brand-muted mt-1">سجل الحجوزات المكتملة والملغاة والمتأخرة</p>
        </div>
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
          statusOptions={FINISHED_STATUS_OPTIONS}
          onClearFilters={() => {
            setSearch("");
            setTypeFilter("all");
            setStatusFilter("all");
            setDateRange(null);
          }}
        />

        <div className="mt-4">
          {list.error && <p className="text-sm text-status-cancelled mb-4">{list.error}</p>}
          <ReservationsCards
            reservations={list.items}
            isLoading={list.loading}
            hasMore={list.hasMore}
            isLoadingMore={list.loadingMore}
            onLoadMore={() => void list.loadMore()}
            onRestore={(reservation) => void handleRestore(reservation)}
            onDelete={manageReservations ? setPendingDelete : undefined}
          />
        </div>
      </div>

      <ConfirmDeleteModal
        reservation={pendingDelete}
        onConfirm={(reservation) => void handleConfirmDelete(reservation)}
        onCancel={() => setPendingDelete(null)}
      />
    </AppLayout>
  );
}
