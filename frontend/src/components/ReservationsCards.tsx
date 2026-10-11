import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { Reservation } from "../types/reservation";
import { useSettings } from "../context/SettingsContext";
import { useTicketExport } from "../hooks/useTicketExport";
import { StatusBadge } from "./StatusBadge";
import { RevealOnView } from "./RevealOnView";
import {
  ArrowLongLeftIcon,
  ArrowRightIcon,
  BoxIcon,
  CalendarIcon,
  ClockIcon,
  CreditCardIcon,
  DollarIcon,
  DownloadIcon,
  EditIcon,
  NoteIcon,
  PhoneIcon,
  RestoreIcon,
  ShareIcon,
  TagIcon,
  TrashIcon,
  UsersIcon,
  WalletIcon,
} from "./icons";
import { localizeTime } from "../utils/timeFormat";
import { NotesModal } from "./NotesModal";
import { Toast, type ToastData } from "./Toast";

function pad2(n: number) {
  return n.toString().padStart(2, "0");
}

interface ReservationsCardsProps {
  reservations: Reservation[];
  onEdit?: (reservation: Reservation) => void;
  onDelete?: (reservation: Reservation) => void;
  onRestore?: (reservation: Reservation) => void;
  /** Save/share ticket buttons; hidden for read-only users. */
  showTicketActions?: boolean;
  /** True while the first page is loading (shown instead of the empty message). */
  isLoading?: boolean;
  hasMore?: boolean;
  isLoadingMore?: boolean;
  onLoadMore?: () => void;
}

export function ReservationsCards({
  reservations,
  onEdit,
  onDelete,
  onRestore,
  showTicketActions = true,
  isLoading = false,
  hasMore = false,
  isLoadingMore = false,
  onLoadMore,
}: ReservationsCardsProps) {
  const [notesReservation, setNotesReservation] = useState<Reservation | null>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const [ticketNotice, setTicketNotice] = useState<ToastData | null>(null);
  const { downloadTicket, shareTicket, busyId, isDownloading, isSharing, portalNode } = useTicketExport(setTicketNotice);

  useEffect(() => {
    if (!hasMore || !onLoadMore) return;
    const node = sentinelRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) onLoadMore();
      },
      { rootMargin: "300px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, onLoadMore, reservations.length]);

  if (reservations.length === 0) {
    return (
      <div className="flex items-center justify-center rounded-xl border border-brand-muted/20 bg-white py-16 text-sm text-brand-muted">
        {isLoading ? "جارٍ التحميل…" : "لم يتم العثور على حجوزات"}
      </div>
    );
  }

  return (
    <div>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {reservations.map((reservation) => (
          <ReservationCard
            key={reservation.id}
            reservation={reservation}
            onDownloadTicket={downloadTicket}
            onShareTicket={shareTicket}
            isDownloading={busyId === reservation.id && isDownloading}
            isSharing={busyId === reservation.id && isSharing}
            onEdit={onEdit}
            onDelete={onDelete}
            onRestore={onRestore}
            showTicketActions={showTicketActions}
            onShowNotes={setNotesReservation}
          />
        ))}
      </div>

      {hasMore && <div ref={sentinelRef} className="h-px" aria-hidden="true" />}
      {isLoadingMore && <p className="text-center text-sm text-brand-muted mt-4">جارٍ تحميل المزيد…</p>}

      <Toast toast={ticketNotice} onClose={() => setTicketNotice(null)} />
      <NotesModal reservation={notesReservation} onOpenChange={(open) => !open && setNotesReservation(null)} />
      {portalNode}
    </div>
  );
}

interface ReservationCardProps {
  reservation: Reservation;
  onDownloadTicket: (reservation: Reservation) => void;
  onShareTicket: (reservation: Reservation) => void;
  isDownloading?: boolean;
  isSharing?: boolean;
  onEdit?: (reservation: Reservation) => void;
  onDelete?: (reservation: Reservation) => void;
  onRestore?: (reservation: Reservation) => void;
  /** Save/share ticket buttons; hidden for read-only users. */
  showTicketActions?: boolean;
  onShowNotes: (reservation: Reservation) => void;
}

// The full reservation card — used both in the grid view and, single-column,
// in the calendar view's selected-day side panel.
export function ReservationCard({
  reservation,
  onDownloadTicket,
  onShareTicket,
  isDownloading = false,
  isSharing = false,
  onEdit,
  onDelete,
  onRestore,
  showTicketActions = true,
  onShowNotes,
}: ReservationCardProps) {
  // Only a mistaken ملغي/لم يحضر is recoverable — مكتمل is a legitimate,
  // automatic outcome of the date passing and isn't offered a restore action.
  const canRestore = (reservation.status === "cancelled" || reservation.status === "noShow") && !reservation.autoCancelled;
  const { packages } = useSettings();
  const typeLabel = packages.find((pkg) => pkg.type === reservation.type)?.label ?? reservation.type;

  const priceFormatter = useMemo(
    () => new Intl.NumberFormat("ar", { style: "currency", currency: "JOD", maximumFractionDigits: 0 }),
    [],
  );
  const fullDateFormatter = useMemo(
    // Always formatted in plain Latin digits/order regardless of language —
    // this date is displayed inside a dir="ltr" span and must stay as-is.
    () => new Intl.DateTimeFormat("en-US", { year: "numeric", month: "2-digit", day: "2-digit" }),
    [],
  );

  const dateObj = new Date(`${reservation.date}T00:00:00`);
  const remaining = reservation.totalPrice - reservation.amountPaid;
  const isPaidInFull = remaining <= 0;

  const notesRef = useRef<HTMLParagraphElement>(null);
  const [notesOverflow, setNotesOverflow] = useState(false);

  useEffect(() => {
    const el = notesRef.current;
    if (!el) return;
    setNotesOverflow(el.scrollHeight > el.clientHeight + 1);
  }, [reservation.notes, reservation.status]);

  return (
    <RevealOnView className="flex flex-col rounded-2xl border border-brand-muted/10 hover:border-brand-muted/30 bg-white shadow-sm transition-colors duration-200 ease-out p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-brand-muted/10 text-brand-muted text-xs font-semibold">
          {reservation.id}
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          <StatusBadge status={reservation.status} />
          {onRestore && canRestore && (
            <button
              type="button"
              onClick={() => onRestore(reservation)}
              aria-label="استعادة الحجز"
              title="استعادة الحجز"
              className="flex items-center justify-center w-8 h-8 rounded-lg text-brand-muted hover:bg-status-confirmed-bg hover:text-status-confirmed transition-colors"
            >
              <RestoreIcon width={15} height={15} />
            </button>
          )}
          {onEdit && (
            <button
              type="button"
              onClick={() => onEdit(reservation)}
              aria-label="تعديل الحجز"
              title="تعديل الحجز"
              className="flex items-center justify-center w-8 h-8 rounded-lg text-brand-muted hover:bg-brand-soft hover:text-brand-primary transition-colors"
            >
              <EditIcon width={15} height={15} />
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(reservation)}
              aria-label="حذف الحجز"
              title="حذف الحجز"
              className="flex items-center justify-center w-8 h-8 rounded-lg text-brand-muted hover:bg-status-cancelled-bg hover:text-status-cancelled transition-colors"
            >
              <TrashIcon width={15} height={15} />
            </button>
          )}
        </div>
      </div>

      <p className="text-xl font-bold text-brand-text truncate mt-3">{reservation.clientName}</p>

      <div className="flex items-center gap-1.5 mt-2.5 text-brand-muted">
        <PhoneIcon width={14} height={14} className="shrink-0" />
        <span className="text-sm" dir="ltr">{reservation.clientPhone}</span>
      </div>

      <div className="grid grid-cols-2 gap-2 mt-4">
        <DetailChip
          icon={<CalendarIcon width={14} height={14} />}
          value={
            <span className="inline-flex items-center gap-1">
              <span dir="ltr">
                {dateObj.getFullYear()}/{pad2(dateObj.getMonth() + 1)}/{pad2(dateObj.getDate())}
              </span>
              {reservation.exitNextDay && (
                <span className="shrink-0 text-[11px] font-semibold">+1 يوم</span>
              )}
            </span>
          }
          label="التاريخ"
        />
        <DetailChip icon={<BoxIcon width={14} height={14} />} value={typeLabel} label="الباقة" />
        <DetailChip icon={<UsersIcon width={14} height={14} />} value={String(reservation.numberOfPeople)} label="الضيوف" />
        <DetailChip
          icon={<ClockIcon width={14} height={14} />}
          value={
            <span dir="rtl" className="inline-flex flex-wrap items-center gap-x-1 gap-y-0.5">
              <span>{localizeTime(reservation.entryTime)}</span>
              <ArrowLongLeftIcon className="shrink-0 text-brand-text" width={13} height={13} strokeWidth={2.5} />
              <span>{localizeTime(reservation.exitTime)}</span>
            </span>
          }
          label="المدة"
          wrap
        />
      </div>

      <div className="border-t border-dashed border-brand-muted/25 my-4" />

      <div className="flex flex-col gap-2.5">
        <PriceRow icon={<TagIcon width={16} height={16} />} label="السعر قبل الخصم">
          {priceFormatter.format(reservation.priceBeforeDiscount)}
        </PriceRow>
        <PriceRow
          icon={<TagIcon width={16} height={16} />}
          label="قيمة الخصم"
          valueClassName={reservation.discountAmount > 0 ? "text-status-confirmed" : undefined}
        >
          {reservation.discountAmount > 0 ? "-" : ""}
          {priceFormatter.format(reservation.discountAmount)}
        </PriceRow>
        <PriceRow icon={<DollarIcon width={16} height={16} />} label="السعر الإجمالي" emphasize valueClassName="text-brand-primary">
          {priceFormatter.format(reservation.totalPrice)}
        </PriceRow>
        <PriceRow icon={<CreditCardIcon width={16} height={16} />} label="المبلغ المدفوع">
          {priceFormatter.format(reservation.amountPaid)}
        </PriceRow>
        <PriceRow
          icon={<WalletIcon width={16} height={16} />}
          label="المبلغ المتبقي"
          valueClassName={isPaidInFull ? "text-status-confirmed font-semibold" : "text-status-pending font-semibold"}
        >
          {priceFormatter.format(remaining)}
        </PriceRow>
      </div>

      <div className="border-t border-dashed border-brand-muted/25 my-4" />

      <div className="rounded-xl bg-brand-soft px-3 py-2.5">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <IconBox>
              <NoteIcon width={16} height={16} />
            </IconBox>
            <p className="text-xs font-semibold text-brand-muted">ملاحظات</p>
          </div>
          <button
            type="button"
            onClick={() => onShowNotes(reservation)}
            className={`group flex items-center gap-1 text-xs font-semibold text-brand-primary  ${
              notesOverflow ? "" : "invisible"
            }`}
          >
            قراءة المزيد
            <ArrowRightIcon
              className="rtl:rotate-180 group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5 transition-transform"
              width={12}
              height={12}
            />
          </button>
        </div>
        <p ref={notesRef} className="text-sm text-brand-text leading-snug mt-2 h-[5.5em] overflow-hidden">
          {reservation.status === "confirmed"
            ? "يتبقى توقيع العقد و دفع مبلغ التأمين 50 دينار مستردة عند الاستلام."
            : "يتم تأكيد الحجز عند دفع قيمة العربون 50 دينار."}
          {reservation.notes && (
            <>
              <br />
              {reservation.notes}
            </>
          )}
        </p>
      </div>

      <p className="text-[11px] text-brand-muted mt-3">
        تاريخ إصدار التذكرة:{" "}
        <span dir="ltr">{fullDateFormatter.format(new Date(`${reservation.ticketIssuedDate}T00:00:00`))}</span>
      </p>

      {showTicketActions && (
        <>
      <div className="border-t border-brand-muted/10 mt-4 mb-4" />
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => onDownloadTicket(reservation)}
          disabled={isDownloading}
          className="flex-1 flex items-center justify-center gap-1.5 py-3.5 rounded-xl border border-brand-muted/25 text-brand-text text-sm font-semibold hover:bg-black/5 disabled:opacity-60 transition-colors"
        >
          <DownloadIcon width={16} height={16} className="shrink-0" />
          <span className="truncate">{isDownloading ? "جارٍ الحفظ…" : "حفظ التذكرة"}</span>
        </button>
        <button
          type="button"
          onClick={() => onShareTicket(reservation)}
          disabled={isSharing}
          className="flex-1 flex items-center justify-center gap-1.5 py-3.5 rounded-xl bg-brand-primary hover:bg-brand-primary-hover active:bg-brand-primary-hover disabled:opacity-60 text-white text-sm font-semibold transition-colors"
        >
          <ShareIcon width={16} height={16} className="shrink-0" />
          <span className="truncate">{isSharing ? "جارٍ التجهيز…" : "مشاركة التذكرة"}</span>
        </button>
      </div>
        </>
      )}
    </RevealOnView>
  );
}

function IconBox({ children }: { children: ReactNode }) {
  return (
    <span className="flex items-center justify-center w-7 h-7 rounded-lg bg-brand-soft text-brand-primary shrink-0">
      {children}
    </span>
  );
}

function DetailChip({
  icon,
  value,
  label,
  wrap = false,
}: {
  icon: ReactNode;
  value: ReactNode;
  label: string;
  wrap?: boolean;
}) {
  return (
    <div className="flex items-center gap-2 rounded-xl bg-brand-soft px-2.5 py-2 h-[54px] min-w-0">
      <IconBox>{icon}</IconBox>
      <div className="min-w-0 h-[47px] flex flex-col justify-center overflow-hidden">
        <p
          className={`text-[11px] sm:text-[13px] font-semibold text-brand-text leading-tight ${
            wrap ? "line-clamp-2" : "truncate"
          }`}
        >
          {value}
        </p>
        <p className="text-[9px] sm:text-[10px] text-brand-muted leading-tight mt-0.5 truncate">{label}</p>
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
