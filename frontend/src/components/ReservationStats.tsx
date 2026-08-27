import { useMemo } from "react";
import type { ReactNode } from "react";
import { translations } from "../i18n/translations";
import { useLang } from "../i18n/LangContext";
import { CalendarIcon, DollarIcon, TicketIcon } from "./icons";

interface ReservationStatsProps {
  totalReservations: number;
  upcomingReservations: number;
  totalRevenue: number;
}

export function ReservationStats({ totalReservations, upcomingReservations, totalRevenue }: ReservationStatsProps) {
  const { lang } = useLang();
  const t = translations[lang].reservationsPage;

  const priceFormatter = useMemo(
    () => new Intl.NumberFormat(lang === "ar" ? "ar" : "en-US", { style: "currency", currency: "JOD", maximumFractionDigits: 0 }),
    [lang],
  );

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
      <StatCard icon={<TicketIcon width={20} height={20} />} label={t.stats.totalReservations} value={String(totalReservations)} />
      <StatCard icon={<CalendarIcon width={20} height={20} />} label={t.stats.upcomingReservations} value={String(upcomingReservations)} />
      <StatCard icon={<DollarIcon width={20} height={20} />} label={t.stats.totalRevenue} value={priceFormatter.format(totalRevenue)} />
    </div>
  );
}

function StatCard({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3.5 rounded-2xl border border-brand-muted/10 bg-white shadow-sm p-4">
      <span className="flex items-center justify-center w-11 h-11 rounded-xl bg-brand-primary/10 text-brand-primary shrink-0">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-xl font-bold text-brand-text leading-tight">{value}</p>
        <p className="text-xs text-brand-muted mt-0.5">{label}</p>
      </div>
    </div>
  );
}
