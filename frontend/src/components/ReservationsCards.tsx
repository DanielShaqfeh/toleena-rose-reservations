import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { motion } from "motion/react";
import { translations } from "../i18n/translations";
import { useLang } from "../i18n/LangContext";
import type { Reservation } from "../types/reservation";
import { StatusBadge } from "./StatusBadge";
import {
  CalendarIcon,
  ClockIcon,
  CreditCardIcon,
  DollarIcon,
  EditIcon,
  NoteIcon,
  PhoneIcon,
  TagIcon,
  TicketIcon,
  TrashIcon,
  UsersIcon,
  WalletIcon,
} from "./icons";
import { canIssueTicket } from "../utils/reservationStatus";

interface ReservationsCardsProps {
  reservations: Reservation[];
  onViewTicket: (reservation: Reservation) => void;
  onEdit: (reservation: Reservation) => void;
  onDelete: (reservation: Reservation) => void;
}

const BATCH_SIZE = 9;

export function ReservationsCards({ reservations, onViewTicket, onEdit, onDelete }: ReservationsCardsProps) {
  const { lang } = useLang();
  const t = translations[lang].reservationsPage;

  const priceFormatter = useMemo(
    () => new Intl.NumberFormat(lang === "ar" ? "ar" : "en-US", { style: "currency", currency: "JOD", maximumFractionDigits: 0 }),
    [lang],
  );
  const dateFormatter = useMemo(
    () => new Intl.DateTimeFormat(lang === "ar" ? "ar" : "en-US", { month: "short", day: "numeric" }),
    [lang],
  );
  const dayFormatter = useMemo(() => new Intl.DateTimeFormat(lang === "ar" ? "ar" : "en-US", { weekday: "short" }), [lang]);

  const [visibleCount, setVisibleCount] = useState(BATCH_SIZE);
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setVisibleCount(BATCH_SIZE);
  }, [reservations]);

  const hasMore = visibleCount < reservations.length;

  useEffect(() => {
    if (!hasMore) return;
    const node = sentinelRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setVisibleCount((prev) => Math.min(prev + BATCH_SIZE, reservations.length));
        }
      },
      { rootMargin: "300px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, reservations.length]);

  if (reservations.length === 0) {
    return (
      <div className="flex items-center justify-center rounded-xl border border-brand-muted/20 bg-white py-16 text-sm text-brand-muted">
        {t.table.empty}
      </div>
    );
  }

  const visibleReservations = reservations.slice(0, visibleCount);

  return (
    <div>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {visibleReservations.map((reservation) => {
          const dateObj = new Date(`${reservation.date}T00:00:00`);
          const remaining = reservation.totalPrice - reservation.amountPaid;
          const isPaidInFull = remaining <= 0;

          return (
            <motion.div
              key={reservation.id}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0 }}
              transition={{ duration: 0.7, ease: "easeOut" }}
              className="flex flex-col rounded-2xl border border-brand-muted/10 hover:border-black bg-white shadow-sm transition-colors duration-200 ease-out p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-brand-muted/10 text-brand-muted text-xs font-semibold">
                  {reservation.id}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <StatusBadge status={reservation.status} />
                  <button
                    type="button"
                    onClick={() => onEdit(reservation)}
                    aria-label={t.table.editReservation}
                    title={t.table.editReservation}
                    className="flex items-center justify-center w-8 h-8 rounded-lg text-brand-muted hover:bg-brand-primary/10 hover:text-brand-primary transition-colors"
                  >
                    <EditIcon width={15} height={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(reservation)}
                    aria-label={t.table.deleteReservation}
                    title={t.table.deleteReservation}
                    className="flex items-center justify-center w-8 h-8 rounded-lg text-brand-muted hover:bg-status-cancelled-bg hover:text-status-cancelled transition-colors"
                  >
                    <TrashIcon width={15} height={15} />
                  </button>
                </div>
              </div>

              <p className="text-xl font-bold text-brand-text truncate mt-3">{reservation.clientName}</p>

              <div className="flex items-center gap-1.5 mt-2.5 text-brand-muted">
                <PhoneIcon width={14} height={14} className="shrink-0" />
                <span className="text-sm">{reservation.clientPhone}</span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 mt-4">
                <DetailChip
                  icon={<CalendarIcon width={16} height={16} />}
                  value={`${dateFormatter.format(dateObj)} (${dayFormatter.format(dateObj)})`}
                  label={t.table.date}
                />
                <DetailChip icon={<TagIcon width={16} height={16} />} value={t.types[reservation.type]} label={t.table.cardPackage} />
                <DetailChip
                  icon={<UsersIcon width={16} height={16} />}
                  value={String(reservation.numberOfPeople)}
                  label={t.table.cardGuests}
                />
                <DetailChip
                  icon={<ClockIcon width={16} height={16} />}
                  value={`${reservation.entryTime} – ${reservation.exitTime}`}
                  label={t.table.cardDuration}
                />
              </div>

              <div className="border-t border-dashed border-brand-muted/25 my-4" />

              <div className="flex flex-col gap-2.5">
                <PriceRow icon={<TagIcon width={16} height={16} />} label={t.table.priceBeforeDiscount}>
                  {priceFormatter.format(reservation.priceBeforeDiscount)}
                </PriceRow>
                {reservation.discountAmount > 0 && (
                  <PriceRow icon={<TagIcon width={16} height={16} />} label={t.table.discountAmount} valueClassName="text-status-confirmed">
                    -{priceFormatter.format(reservation.discountAmount)}
                  </PriceRow>
                )}
                <PriceRow
                  icon={<DollarIcon width={16} height={16} />}
                  label={t.table.totalPrice}
                  emphasize
                  valueClassName="text-brand-primary"
                >
                  {priceFormatter.format(reservation.totalPrice)}
                </PriceRow>
                <PriceRow icon={<CreditCardIcon width={16} height={16} />} label={t.table.amountPaid}>
                  {priceFormatter.format(reservation.amountPaid)}
                </PriceRow>
                <PriceRow
                  icon={<WalletIcon width={16} height={16} />}
                  label={t.table.remaining}
                  valueClassName={isPaidInFull ? "text-status-confirmed font-semibold" : "text-status-pending font-semibold"}
                >
                  {priceFormatter.format(remaining)}
                </PriceRow>
              </div>

              {reservation.notes && (
                <>
                  <div className="border-t border-dashed border-brand-muted/25 my-4" />
                  <div className="flex items-start gap-2.5 rounded-xl bg-brand-primary/10 px-3 py-2.5">
                    <IconBox>
                      <NoteIcon width={16} height={16} />
                    </IconBox>
                    <div className="min-w-0">
                      <p className="text-[11px] text-brand-muted leading-tight">{t.table.notes}</p>
                      <p className="text-sm text-brand-text leading-snug mt-0.5">{reservation.notes}</p>
                    </div>
                  </div>
                </>
              )}

              {reservation.ticketIssuedDate && (
                <p className="text-[11px] text-brand-muted mt-3">
                  {t.table.ticketIssuedDate}: {dateFormatter.format(new Date(`${reservation.ticketIssuedDate}T00:00:00`))}
                </p>
              )}

              {canIssueTicket(reservation.status) && (
                <>
                  <div className="border-t border-brand-muted/10 mt-4 mb-4" />
                  <button
                    type="button"
                    onClick={() => onViewTicket(reservation)}
                    className="group flex items-center justify-center gap-2 w-full py-3.5 rounded-xl bg-brand-primary hover:bg-brand-primary-hover active:bg-brand-primary-hover text-white text-sm font-semibold transition-colors"
                  >
                    <TicketIcon
                      width={17}
                      height={17}
                      className="transition-transform duration-300 ease-out group-hover:-rotate-12 group-hover:scale-110"
                    />
                    {t.table.viewTicket}
                  </button>
                </>
              )}
            </motion.div>
          );
        })}
      </div>

      {hasMore && <div ref={sentinelRef} className="h-px" aria-hidden="true" />}
    </div>
  );
}

function IconBox({ children }: { children: ReactNode }) {
  return (
    <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-brand-primary/10 text-brand-primary shrink-0">
      {children}
    </span>
  );
}

function DetailChip({ icon, value, label }: { icon: ReactNode; value: string; label: string }) {
  return (
    <div className="flex items-center gap-2.5 rounded-xl bg-brand-primary/10 px-3 py-2.5 min-w-0">
      <IconBox>{icon}</IconBox>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-brand-text truncate leading-tight">{value}</p>
        <p className="text-[11px] text-brand-muted leading-tight mt-0.5">{label}</p>
      </div>
    </div>
  );
}

function PriceRow({
  icon,
  label,
  children,
  valueClassName = "text-brand-text",
  emphasize = false,
}: {
  icon: ReactNode;
  label: string;
  children: ReactNode;
  valueClassName?: string;
  emphasize?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className={`flex items-center gap-2 ${emphasize ? "text-brand-text font-semibold" : "text-brand-muted"}`}>
        <span className="text-brand-muted shrink-0">{icon}</span>
        {label}
      </span>
      <span className={`${emphasize ? "text-base font-bold" : "text-sm"} ${valueClassName}`}>{children}</span>
    </div>
  );
}
