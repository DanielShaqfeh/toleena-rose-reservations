import { useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { toPng } from "html-to-image";
import { QRCodeSVG } from "qrcode.react";
import { translations } from "../i18n/translations";
import { useLang } from "../i18n/LangContext";
import type { Reservation } from "../types/reservation";
import { Modal } from "./Modal";
import { StatusBadge } from "./StatusBadge";
import { CalendarIcon, ClockIcon, DownloadIcon, PhoneIcon, ShareIcon, TicketIcon, UsersIcon, XIcon } from "./icons";
import { GUARD_PHONE_NUMBER, RESORT_MAPS_URL } from "../config/resort";
import logo from "../assets/logo-white.png";

interface ReservationTicketModalProps {
  reservation: Reservation | null;
  onOpenChange: (open: boolean) => void;
}

export function ReservationTicketModal({ reservation, onOpenChange }: ReservationTicketModalProps) {
  const { lang } = useLang();
  const t = translations[lang].reservationsPage;
  const ticketRef = useRef<HTMLDivElement>(null);
  const [isSharing, setIsSharing] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  const dateFormatter = useMemo(
    () => new Intl.DateTimeFormat(lang === "ar" ? "ar" : "en-US", { month: "long", day: "numeric", year: "numeric" }),
    [lang],
  );
  const priceFormatter = useMemo(
    () => new Intl.NumberFormat(lang === "ar" ? "ar" : "en-US", { style: "currency", currency: "JOD", maximumFractionDigits: 0 }),
    [lang],
  );

  if (!reservation) return null;
  const dateObj = new Date(`${reservation.date}T00:00:00`);
  const remaining = reservation.totalPrice - reservation.amountPaid;
  const isPaidInFull = remaining <= 0;

  async function generateTicketImage() {
    if (!ticketRef.current || !reservation) return null;
    const dataUrl = await toPng(ticketRef.current, { backgroundColor: "#ffffff", pixelRatio: 2 });
    return { dataUrl, fileName: `${reservation.id}-ticket.png` };
  }

  function downloadDataUrl(dataUrl: string, fileName: string) {
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = fileName;
    link.click();
  }

  async function handleShareImage() {
    setIsSharing(true);
    try {
      const image = await generateTicketImage();
      if (!image) return;
      const { dataUrl, fileName } = image;

      if (navigator.share && navigator.canShare) {
        const blob = await (await fetch(dataUrl)).blob();
        const file = new File([blob], fileName, { type: "image/png" });
        if (navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({ files: [file] });
            return;
          } catch {
            // User cancelled or share failed — fall back to downloading the image.
          }
        }
      }

      downloadDataUrl(dataUrl, fileName);
    } finally {
      setIsSharing(false);
    }
  }

  async function handleDownloadImage() {
    setIsDownloading(true);
    try {
      const image = await generateTicketImage();
      if (!image) return;
      downloadDataUrl(image.dataUrl, image.fileName);
    } finally {
      setIsDownloading(false);
    }
  }

  return (
    <Modal isOpen={!!reservation} onOpenChange={onOpenChange} className="max-w-sm">
      <div className="relative">
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          aria-label={t.table.close}
          className="absolute top-3 end-3 z-10 p-1.5 rounded-full bg-black/15 text-white hover:bg-black/25 transition-colors"
        >
          <XIcon width={16} height={16} />
        </button>

        <div ref={ticketRef} className="bg-white">
          <div className="bg-brand-plum rounded-t-2xl px-6 pt-7 pb-8 flex flex-col items-center gap-1.5">
            <img src={logo} alt="Toleena Rose" className="h-11 w-auto" />
            <p className="text-white/60 text-[11px] font-medium tracking-[0.2em] uppercase">{t.table.ticketSubtitle}</p>
          </div>

          <div className="px-5 -mt-4">
            <div className="rounded-xl bg-white shadow-sm border border-brand-muted/15 p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-base font-semibold text-brand-text truncate">{reservation.clientName}</p>
                  <p className="text-xs text-brand-muted mt-0.5">{reservation.clientPhone}</p>
                </div>
                <StatusBadge status={reservation.status} />
              </div>

              <div className="grid grid-cols-2 gap-2 mt-4">
                <TicketChip icon={<CalendarIcon width={13} height={13} />} label={t.table.date} value={dateFormatter.format(dateObj)} />
                <TicketChip icon={<TicketIcon width={13} height={13} />} label={t.table.type} value={t.types[reservation.type]} />
                <TicketChip
                  icon={<UsersIcon width={13} height={13} />}
                  label={t.table.numberOfPeople}
                  value={String(reservation.numberOfPeople)}
                />
                <TicketChip icon={<ClockIcon width={13} height={13} />} label={t.table.entryTime} value={reservation.entryTime} />
                <TicketChip icon={<ClockIcon width={13} height={13} />} label={t.table.exitTime} value={reservation.exitTime} />
              </div>
            </div>

            <div className="border-t border-dashed border-brand-muted/30 my-4" />

            <div className="flex flex-col gap-1.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-brand-muted">{t.table.priceBeforeDiscount}</span>
                <span className="text-brand-text">{priceFormatter.format(reservation.priceBeforeDiscount)}</span>
              </div>
              {reservation.discountAmount > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-brand-muted">{t.table.discountAmount}</span>
                  <span className="text-status-confirmed">-{priceFormatter.format(reservation.discountAmount)}</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between rounded-xl bg-brand-primary/10 px-4 py-3 mt-3">
              <span className="text-sm font-medium text-brand-text">{t.table.totalPrice}</span>
              <span className="text-xl font-bold text-brand-primary">{priceFormatter.format(reservation.totalPrice)}</span>
            </div>

            <div className="grid grid-cols-2 gap-2 mt-2">
              <div className="rounded-xl bg-status-confirmed-bg px-3 py-2.5 text-center">
                <p className="text-[11px] font-medium text-status-confirmed">{t.table.amountPaid}</p>
                <p className="text-sm font-semibold text-status-confirmed mt-0.5">{priceFormatter.format(reservation.amountPaid)}</p>
              </div>
              <div className={`rounded-xl px-3 py-2.5 text-center ${isPaidInFull ? "bg-status-confirmed-bg" : "bg-status-pending-bg"}`}>
                <p className={`text-[11px] font-medium ${isPaidInFull ? "text-status-confirmed" : "text-status-pending"}`}>
                  {t.table.remaining}
                </p>
                <p className={`text-sm font-semibold mt-0.5 ${isPaidInFull ? "text-status-confirmed" : "text-status-pending"}`}>
                  {priceFormatter.format(remaining)}
                </p>
              </div>
            </div>

            <div className="border-t border-dashed border-brand-muted/30 my-4" />

            <div className="flex flex-col items-center gap-2 pb-5">
              <QRCodeSVG value={RESORT_MAPS_URL} size={112} />
              <p className="text-xs text-brand-muted">{t.table.scanForLocation}</p>

              <div className="flex items-center justify-center gap-2 mt-2 text-sm text-brand-text">
                <PhoneIcon width={14} height={14} className="text-brand-primary shrink-0" />
                <span>
                  {t.table.guardNumber}: {GUARD_PHONE_NUMBER}
                </span>
              </div>

              {reservation.ticketIssuedDate && (
                <p className="text-[11px] text-brand-muted">
                  {t.table.ticketIssuedDate}: {dateFormatter.format(new Date(`${reservation.ticketIssuedDate}T00:00:00`))}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap justify-end gap-2 px-5 py-5">
        <button
          type="button"
          onClick={handleDownloadImage}
          disabled={isDownloading || isSharing}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium text-brand-text border border-brand-muted/25 hover:bg-brand-primary/10 disabled:opacity-60 transition-colors"
        >
          <DownloadIcon width={15} height={15} />
          {isDownloading ? t.table.downloading : t.table.saveImage}
        </button>
        <button
          type="button"
          onClick={handleShareImage}
          disabled={isSharing || isDownloading}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium bg-brand-primary hover:bg-brand-primary-hover disabled:opacity-60 text-white transition-colors"
        >
          <ShareIcon width={15} height={15} />
          {isSharing ? t.table.sharing : t.table.shareImage}
        </button>
      </div>
    </Modal>
  );
}

function TicketChip({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2 rounded-lg bg-brand-primary/10 px-2.5 py-2 min-w-0">
      <span className="text-brand-primary shrink-0">{icon}</span>
      <div className="min-w-0">
        <p className="text-[10px] text-brand-muted leading-tight">{label}</p>
        <p className="text-xs font-medium text-brand-text truncate leading-tight mt-0.5">{value}</p>
      </div>
    </div>
  );
}
