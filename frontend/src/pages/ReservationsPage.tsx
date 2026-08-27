import { useMemo, useState } from "react";
import { motion } from "motion/react";
import type { DateValue } from "react-aria-components";
import type { RangeValue } from "@react-types/shared";
import { getLocalTimeZone, today } from "@internationalized/date";
import { useLang } from "../i18n/LangContext";
import { translations } from "../i18n/translations";
import { Sidebar } from "../components/Sidebar";
import { HamburgerButton } from "../components/HamburgerButton";
import { LanguageToggleButton } from "../components/LanguageToggleButton";
import { GridIcon, PlusIcon, CalendarIcon } from "../components/icons";
import { ReservationFilters } from "../components/ReservationFilters";
import { ReservationStats } from "../components/ReservationStats";
import { ReservationsCards } from "../components/ReservationsCards";
import { ReservationsCalendar } from "../components/ReservationsCalendar";
import { ReservationTicketModal } from "../components/ReservationTicketModal";
import { ConfirmDeleteModal } from "../components/ConfirmDeleteModal";
import { MOCK_RESERVATIONS } from "../data/mockReservations";
import { APP_BACKGROUND } from "../utils/styles";
import { withEffectiveStatuses } from "../utils/reservationStatus";
import type { Reservation } from "../types/reservation";
import type { Role } from "../types/role";

type ViewMode = "cards" | "calendar";

const ROLE: Role = "admin";

export function ReservationsPage() {
  const { lang } = useLang();
  const t = translations[lang].reservationsPage;
  const dir = lang === "ar" ? "rtl" : "ltr";
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [viewMode, setViewMode] = useState<ViewMode>("cards");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateRange, setDateRange] = useState<RangeValue<DateValue> | null>(null);
  const [ticketReservation, setTicketReservation] = useState<Reservation | null>(null);
  const [deleteReservation, setDeleteReservation] = useState<Reservation | null>(null);
  const [allReservations, setAllReservations] = useState<Reservation[]>(MOCK_RESERVATIONS);

  const todayIso = useMemo(() => today(getLocalTimeZone()).toString(), []);
  // Only upcoming, actionable reservations belong here — completed, cancelled,
  // and no-show reservations are all past outcomes that live on the History page instead.
  const reservations = useMemo(
    () =>
      withEffectiveStatuses(allReservations, todayIso).filter(
        (reservation) => reservation.status === "confirmed" || reservation.status === "pending",
      ),
    [allReservations, todayIso],
  );

  function handleDeleteReservation(reservation: Reservation) {
    setDeleteReservation(reservation);
  }

  function handleConfirmDelete(reservation: Reservation) {
    setAllReservations((prev) => prev.filter((r) => r.id !== reservation.id));
    setDeleteReservation(null);
  }

  function handleEditReservation(reservation: Reservation) {
    // TODO: no edit form exists yet — wire this up once one is built.
    console.info("Edit reservation", reservation.id);
  }

  const filteredReservations = useMemo(() => {
    const query = search.trim().toLowerCase();
    const startKey = dateRange?.start.toString();
    const endKey = dateRange?.end.toString();

    return reservations.filter((reservation) => {
      if (query && !reservation.clientName.toLowerCase().includes(query)) return false;
      if (typeFilter !== "all" && reservation.type !== typeFilter) return false;
      if (statusFilter !== "all" && reservation.status !== statusFilter) return false;
      if (startKey && endKey && (reservation.date < startKey || reservation.date > endKey)) return false;
      return true;
    });
  }, [reservations, search, typeFilter, statusFilter, dateRange]);

  const stats = useMemo(
    () => ({
      totalReservations: allReservations.length,
      upcomingReservations: reservations.length,
      totalRevenue: allReservations.reduce((sum, r) => sum + r.amountPaid, 0),
    }),
    [allReservations, reservations],
  );

  return (
    <div dir={dir} className={`flex min-h-screen overflow-x-hidden ${APP_BACKGROUND}`}>
      <HamburgerButton open={sidebarOpen} onToggle={() => setSidebarOpen((v) => !v)} />

      {sidebarOpen && (
        <div onClick={() => setSidebarOpen(false)} className="fixed inset-0 z-30 bg-black/40 md:hidden" />
      )}

      <Sidebar role={ROLE} open={sidebarOpen} />

      <main className="flex-1 min-w-0 md:ms-[260px] pt-20 md:pt-8 pb-8">
        <div className="flex items-center justify-between gap-3 px-6 md:px-8 pb-6">
          <div>
            <h1 className="text-lg sm:text-2xl font-semibold text-brand-text">{t.title}</h1>
            <p className="text-sm text-brand-muted mt-1">{t.subtitle}</p>
          </div>

          <div className="fixed top-4 end-4 z-20 flex items-center gap-2 md:static md:z-auto md:gap-3 md:shrink-0">
            <LanguageToggleButton className="text-sm font-medium px-2.5 sm:px-3 py-1.5 rounded-md bg-white/70 md:bg-transparent text-brand-text hover:bg-white/90 md:hover:bg-white/60 transition-colors" />
            <button
              aria-label={t.newReservation}
              className="flex items-center gap-1.5 bg-brand-primary hover:bg-brand-primary-hover text-white text-sm font-medium rounded-lg px-2.5 sm:px-4 py-2.5 transition-colors"
            >
              <PlusIcon width={16} height={16} />
              <span className="hidden sm:inline">{t.newReservation}</span>
            </button>
          </div>
        </div>

        <div className="border-b border-brand-muted/25" />

        <div className="px-6 md:px-8 mt-6">
          {ROLE === "admin" && (
            <ReservationStats
              totalReservations={stats.totalReservations}
              upcomingReservations={stats.upcomingReservations}
              totalRevenue={stats.totalRevenue}
            />
          )}

          <ReservationFilters
            search={search}
            onSearchChange={setSearch}
            typeFilter={typeFilter}
            onTypeFilterChange={setTypeFilter}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            dateRange={dateRange}
            onDateRangeChange={setDateRange}
          />

          <div className="flex items-center justify-end gap-3 mt-4">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-white border border-brand-muted/20 shrink-0">
              <button
                type="button"
                onClick={() => setViewMode("cards")}
                aria-pressed={viewMode === "cards"}
                className={`relative z-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-sm font-medium transition-colors ${
                  viewMode === "cards" ? "text-white" : "text-brand-muted hover:bg-brand-primary/10"
                }`}
              >
                {viewMode === "cards" && (
                  <motion.span
                    layoutId="viewToggleIndicator"
                    className="absolute inset-0 rounded-md bg-brand-primary"
                    transition={{ type: "spring", stiffness: 500, damping: 35 }}
                  />
                )}
                <span className="relative z-10 flex items-center gap-1.5">
                  <GridIcon width={14} height={14} />
                  <span className="hidden sm:inline">{t.table.cardsView}</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("calendar")}
                aria-pressed={viewMode === "calendar"}
                className={`relative z-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-sm font-medium transition-colors ${
                  viewMode === "calendar" ? "text-white" : "text-brand-muted hover:bg-brand-primary/10"
                }`}
              >
                {viewMode === "calendar" && (
                  <motion.span
                    layoutId="viewToggleIndicator"
                    className="absolute inset-0 rounded-md bg-brand-primary"
                    transition={{ type: "spring", stiffness: 500, damping: 35 }}
                  />
                )}
                <span className="relative z-10 flex items-center gap-1.5">
                  <CalendarIcon width={14} height={14} />
                  <span className="hidden sm:inline">{t.table.calendarView}</span>
                </span>
              </button>
            </div>
          </div>

          <div className="mt-4">
            {viewMode === "cards" ? (
              <ReservationsCards
                reservations={filteredReservations}
                onViewTicket={setTicketReservation}
                onEdit={handleEditReservation}
                onDelete={handleDeleteReservation}
              />
            ) : (
              <ReservationsCalendar reservations={filteredReservations} />
            )}
          </div>
        </div>
      </main>

      <ReservationTicketModal reservation={ticketReservation} onOpenChange={(open) => !open && setTicketReservation(null)} />
      <ConfirmDeleteModal
        reservation={deleteReservation}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteReservation(null)}
      />
    </div>
  );
}
