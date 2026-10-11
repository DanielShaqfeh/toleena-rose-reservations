import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { animate, motion } from "motion/react";
import { AppLayout } from "../components/AppLayout";
import { RevealOnView } from "../components/RevealOnView";
import { SegmentedToggle, type SegmentedToggleTab } from "../components/SegmentedToggle";
import { useSettings } from "../context/SettingsContext";
import { CalendarIcon, ClockIcon, DollarIcon, PercentIcon, PieChartIcon } from "../components/icons";
import { fetchAnalytics, type Analytics, type AnalyticsRange } from "../api/analytics";
import { describeError } from "../api/client";
import type { ReservationType } from "../types/reservation";

// Arabic week order starts Saturday — index 0 here maps to Saturday through
// index 6 mapping to Friday, matching how the week reads day-to-day locally.
const WEEKDAY_LABELS = ["السبت", "الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة"];

const RANGE_TABS: SegmentedToggleTab<AnalyticsRange>[] = [
  { key: "7d", label: "7 أيام", icon: <ClockIcon width={14} height={14} /> },
  { key: "30d", label: "30 يوم", icon: <ClockIcon width={14} height={14} /> },
  { key: "year", label: "سنة", icon: <ClockIcon width={14} height={14} /> },
];

const EMPTY_ANALYTICS: Analytics = {
  range: "30d",
  totalBookings: 0,
  totalRevenue: 0,
  occupancy: 0,
  bookingsChange: 0,
  revenueChange: 0,
  occupancyChange: 0,
  weekdayOccupancy: [],
  typeBreakdown: { total: 0, items: [] },
};

const COMPARISON_LABELS: Record<AnalyticsRange, string> = {
  "7d": "مقارنة بالاسبوع الماضي",
  "30d": "مقارنة بالشهر الماضي",
  year: "مقارنة بالسنة الماضية",
};

const WEEKDAY_CHART_TITLES: Record<AnalyticsRange, string> = {
  "7d": "نسبة الإشغال حسب يوم الأسبوع خلال آخر 7 أيام",
  "30d": "نسبة الإشغال حسب يوم الأسبوع خلال آخر 30 يومًا",
  year: "نسبة الإشغال حسب يوم الأسبوع خلال آخر سنة",
};

const TYPE_CHART_TITLES: Record<AnalyticsRange, string> = {
  "7d": "الحجوزات حسب النوع خلال آخر 7 أيام",
  "30d": "الحجوزات حسب النوع خلال آخر 30 يومًا",
  year: "الحجوزات حسب النوع خلال آخر سنة",
};

// One distinct color per package type for the donut chart + its legend dots.
const TYPE_COLORS: Record<ReservationType, string> = {
  morning: "var(--color-brand-primary)",
  night: "#2563eb",
  fullDay: "var(--color-status-pending)",
  party: "#ec4899",
  eidAdha: "var(--color-status-confirmed)",
};

// The "الحجوزات حسب النوع" chart only ever breaks down these three —
// party/eidAdha are left out regardless of the period.
const FIXED_TYPE_BREAKDOWN_TYPES: ReservationType[] = ["morning", "night", "fullDay"];

const priceFormatter = new Intl.NumberFormat("ar", { style: "currency", currency: "JOD", maximumFractionDigits: 0 });

// Admin-only page (see RequirePermission in App.tsx) — every figure is
// computed by the API from the reservations stored in the database.
export function AnalyticsPage() {
  const { packages } = useSettings();
  const [range, setRange] = useState<AnalyticsRange>("30d");
  const [data, setData] = useState<Analytics | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetchAnalytics(range)
      .then((result) => {
        if (cancelled) return;
        setData(result);
        setError(null);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(describeError(e));
      });
    return () => {
      cancelled = true;
    };
  }, [range, reloadKey]);

  const stats = data ?? EMPTY_ANALYTICS;

  const weekdayOccupancy = useMemo(
    () => WEEKDAY_LABELS.map((label, i) => ({ label, value: stats.weekdayOccupancy.find((d) => d.weekday === i)?.value ?? 0 })),
    [stats],
  );

  const typeBreakdown = useMemo(
    () => ({
      total: stats.typeBreakdown.total,
      items: FIXED_TYPE_BREAKDOWN_TYPES.map((type) => {
        const item = stats.typeBreakdown.items.find((entry) => entry.type === type);
        return {
          type,
          label: packages.find((pkg) => pkg.type === type)?.label ?? type,
          count: item?.count ?? 0,
          percentage: item?.percentage ?? 0,
        };
      }),
    }),
    [stats, packages],
  );

  return (
    <AppLayout>
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 px-6 md:px-8 pb-6">
        <div>
          <h1 className="text-lg sm:text-2xl font-semibold text-brand-text">التحليلات</h1>
          <p className="text-sm text-brand-muted mt-1">نظرة عامة على أداء الشاليه والإيرادات والحجوزات.</p>
        </div>

        <SegmentedToggle
          tabs={RANGE_TABS}
          value={range}
          onChange={setRange}
          layoutId="analyticsRangeToggle"
          className="shrink-0 self-start md:self-auto"
        />
      </div>

      <div className="border-b border-brand-muted/25" />

      {error && (
        <div className="mx-6 md:mx-8 mt-6 flex items-center justify-between gap-3 rounded-xl border border-status-cancelled/30 bg-status-cancelled-bg px-4 py-3 text-sm text-status-cancelled">
          <span>{error}</span>
          <button type="button" onClick={() => setReloadKey((k) => k + 1)} className="font-semibold underline">
            إعادة المحاولة
          </button>
        </div>
      )}

      {!data && !error && <p className="px-6 md:px-8 mt-6 text-sm text-brand-muted">جارٍ التحميل…</p>}

      {data && (
      <div className="px-6 md:px-8 mt-6 flex flex-col gap-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <RevealOnView delay={0}>
            <StatCard
              icon={<CalendarIcon width={22} height={22} />}
              iconClassName="bg-status-confirmed-bg text-status-confirmed"
              label="إجمالي الحجوزات"
              value={stats.totalBookings}
              format={(n) => String(Math.round(n))}
              change={stats.bookingsChange}
              comparisonLabel={COMPARISON_LABELS[range]}
            />
          </RevealOnView>
          <RevealOnView delay={0.1}>
            <StatCard
              icon={<DollarIcon width={22} height={22} />}
              iconClassName="bg-[#e3f0fd] text-[#2563eb]"
              label="إجمالي الإيرادات"
              value={stats.totalRevenue}
              format={(n) => priceFormatter.format(n)}
              change={stats.revenueChange}
              comparisonLabel={COMPARISON_LABELS[range]}
            />
          </RevealOnView>
          <RevealOnView delay={0.2}>
            <StatCard
              icon={<PercentIcon width={22} height={22} />}
              iconClassName="bg-status-pending-bg text-status-pending"
              label="متوسط الإشغال"
              value={stats.occupancy}
              format={(n) => `${Math.round(n)}%`}
              change={stats.occupancyChange}
              comparisonLabel={COMPARISON_LABELS[range]}
            />
          </RevealOnView>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
          <RevealOnView className="h-full">
            <WeekdayOccupancyChart title={WEEKDAY_CHART_TITLES[range]} data={weekdayOccupancy} />
          </RevealOnView>
          <RevealOnView delay={0.1} className="h-full">
            <BookingsByTypeChart title={TYPE_CHART_TITLES[range]} total={typeBreakdown.total} items={typeBreakdown.items} />
          </RevealOnView>
        </div>
      </div>
      )}
    </AppLayout>
  );
}

// A hand-rolled bar chart (no charting library in the project yet) showing
// occupancy per weekday — helps spot which days tend to book up most.
function WeekdayOccupancyChart({ title, data }: { title: string; data: { label: string; value: number }[] }) {
  const WIDTH = 700;
  const HEIGHT = 300;
  const PAD_LEFT = 48;
  const PAD_RIGHT = 12;
  const PAD_TOP = 36;
  const PAD_BOTTOM = 32;
  const plotWidth = WIDTH - PAD_LEFT - PAD_RIGHT;
  const plotHeight = HEIGHT - PAD_TOP - PAD_BOTTOM;

  const maxValue = 100;
  const ticks = [0, 25, 50, 75, 100];

  const slotWidth = plotWidth / data.length;
  const barWidth = Math.min(40, slotWidth * 0.55);

  const yAt = (value: number) => PAD_TOP + (1 - value / maxValue) * plotHeight;
  const xAt = (i: number) => PAD_LEFT + slotWidth * i + slotWidth / 2;

  return (
    <section className="h-full flex flex-col rounded-xl border border-brand-muted/20 bg-white p-6">
      <h2 className="flex items-center gap-2 text-base font-semibold text-brand-text">
        <span className="flex items-center justify-center w-9 h-9 rounded-lg bg-brand-soft text-brand-primary shrink-0">
          <CalendarIcon width={18} height={18} />
        </span>
        {title}
      </h2>

      <div dir="ltr" className="flex-1 flex items-center mt-5 -mx-1 overflow-x-auto">
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="w-full min-w-[420px] h-auto" style={{ height: 280 }}>
          <defs>
            <linearGradient id="analyticsOccupancyGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-brand-primary)" stopOpacity="0.9" />
              <stop offset="100%" stopColor="var(--color-brand-primary)" stopOpacity="0.45" />
            </linearGradient>
          </defs>

          {ticks.map((tick) => {
            const y = yAt(tick);
            return (
              <g key={tick}>
                <line x1={PAD_LEFT} y1={y} x2={WIDTH - PAD_RIGHT} y2={y} stroke="var(--color-brand-muted)" strokeOpacity="0.15" />
                <text x={PAD_LEFT - 10} y={y} textAnchor="end" dominantBaseline="middle" fontSize="12" fill="var(--color-brand-muted)">
                  {tick}%
                </text>
              </g>
            );
          })}

          {data.map((d, i) => {
            const x = xAt(i) - barWidth / 2;
            const y = yAt(d.value);
            const height = PAD_TOP + plotHeight - y;
            const baseline = PAD_TOP + plotHeight;
            const delay = i * 0.08;
            return (
              <g key={d.label}>
                <AnimatedPercentText value={d.value} x={xAt(i)} y={y - 10} delay={delay} />
                <motion.rect
                  x={x}
                  width={barWidth}
                  rx="6"
                  fill="url(#analyticsOccupancyGradient)"
                  initial={{ height: 0, y: baseline }}
                  whileInView={{ height: Math.max(height, 0), y }}
                  viewport={{ once: true, amount: 0.3 }}
                  transition={{ duration: 0.7, ease: "easeOut", delay }}
                />
                <text
                  x={xAt(i)}
                  y={HEIGHT - 10}
                  textAnchor="middle"
                  fontSize="12"
                  fill="var(--color-brand-muted)"
                  style={{ fontFamily: "inherit" }}
                >
                  {d.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </section>
  );
}

// A hand-rolled donut chart (no charting library in the project yet) showing
// the booking mix by package type — the ring segments reveal via a growing
// stroke-dasharray, same "once in view" trigger as everything else.
function BookingsByTypeChart({
  title,
  total,
  items,
}: {
  title: string;
  total: number;
  items: { type: ReservationType; label: string; count: number; percentage: number }[];
}) {
  const SIZE = 230;
  const CENTER = SIZE / 2;
  const RADIUS = 84;
  const STROKE = 28;
  const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

  let cumulative = 0;
  const segments = items.map((item, i) => {
    const fraction = total > 0 ? item.count / total : 0;
    const length = fraction * CIRCUMFERENCE;
    const offset = cumulative;
    cumulative += length;
    return { ...item, length, offset, delay: i * 0.1 };
  });

  return (
    <section className="h-full flex flex-col rounded-xl border border-brand-muted/20 bg-white p-6">
      <h2 className="flex items-center gap-2 text-base font-semibold text-brand-text">
        <span className="flex items-center justify-center w-9 h-9 rounded-lg bg-brand-soft text-brand-primary shrink-0">
          <PieChartIcon width={18} height={18} />
        </span>
        {title}
      </h2>

      {total === 0 ? (
        <p className="text-sm text-brand-muted mt-6">لا توجد حجوزات خلال هذه الفترة.</p> 
      ) : (
        <div dir="ltr" className="flex-1 flex items-center justify-end gap-32 mt-6 flex-wrap">
          <div className="relative shrink-0" style={{ width: SIZE, height: SIZE }}>
            <svg viewBox={`0 0 ${SIZE} ${SIZE}`} width={SIZE} height={SIZE}>
              <circle cx={CENTER} cy={CENTER} r={RADIUS} fill="none" stroke="var(--color-brand-muted)" strokeOpacity="0.12" strokeWidth={STROKE} />
              {segments.map((seg) => (
                <motion.circle
                  key={seg.type}
                  cx={CENTER}
                  cy={CENTER}
                  r={RADIUS}
                  fill="none"
                  stroke={TYPE_COLORS[seg.type]}
                  strokeWidth={STROKE}
                  strokeDashoffset={-seg.offset}
                  transform={`rotate(-90 ${CENTER} ${CENTER})`}
                  initial={{ strokeDasharray: `0 ${CIRCUMFERENCE}` }}
                  whileInView={{ strokeDasharray: `${seg.length} ${CIRCUMFERENCE - seg.length}` }}
                  viewport={{ once: true, amount: 0.3 }}
                  transition={{ duration: 0.8, ease: "easeOut", delay: seg.delay }}
                />
              ))}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-4xl font-bold text-brand-text">
                <AnimatedNumber value={total} format={(n) => String(Math.round(n))} />
              </span>
              <span className="text-sm text-brand-muted mt-1">حجز إجمالي</span>
            </div>
          </div>

          <div dir="rtl" className="grid grid-cols-[1fr_auto_auto] items-center gap-y-3 min-w-[11rem]">
            {segments.map((seg) => (
              <Fragment key={seg.type}>
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-3.5 h-3.5 rounded-full shrink-0" style={{ background: TYPE_COLORS[seg.type] }} />
                  <span className="text-base text-brand-text truncate">{seg.label}</span>
                </div>
                <span className="text-sm text-brand-muted justify-self-center ms-16">{seg.percentage}%</span>
                <span className="text-base font-semibold text-brand-text justify-self-end ms-8">{seg.count}</span>
              </Fragment>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

// Same "count up once, the first time it scrolls into view" behavior as
// AnimatedNumber, just rendered as SVG <text> for the chart's bar labels.
function AnimatedPercentText({ value, x, y, delay }: { value: number; x: number; y: number; delay: number }) {
  const ref = useRef<SVGTextElement>(null);
  const [display, setDisplay] = useState(0);
  const hasAnimatedRef = useRef(false);
  const valueRef = useRef(value);
  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !hasAnimatedRef.current) {
          hasAnimatedRef.current = true;
          animate(0, valueRef.current, { duration: 0.8, ease: "easeOut", delay, onUpdate: setDisplay });
          observer.disconnect();
        }
      },
      { threshold: 0.3 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [delay]);

  useEffect(() => {
    if (hasAnimatedRef.current) setDisplay(value);
  }, [value]);

  return (
    <text ref={ref} x={x} y={y} textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--color-brand-text)">
      {Math.round(display)}%
    </text>
  );
}

function StatCard({
  icon,
  iconClassName,
  label,
  value,
  format,
  change,
  comparisonLabel,
}: {
  icon: ReactNode;
  iconClassName: string;
  label: string;
  value: number;
  format: (n: number) => string;
  change: number;
  comparisonLabel: string;
}) {
  const positive = change >= 0;
  return (
    <div className="rounded-xl border border-brand-muted/20 bg-white p-6">
      <div className="flex items-center justify-between gap-3">
        <span className="text-base font-medium text-brand-text">{label}</span>
        <span className={`flex items-center justify-center w-12 h-12 rounded-xl shrink-0 ${iconClassName}`}>{icon}</span>
      </div>
      <p className="text-3xl font-bold text-brand-text mt-4">
        <AnimatedNumber value={value} format={format} />
      </p>
      <p className="flex items-center gap-1.5 text-sm mt-2.5">
        <span className="text-brand-muted">{comparisonLabel}</span>
        <span className={`inline-flex items-center gap-1 font-medium ${positive ? "text-status-confirmed" : "text-status-cancelled"}`}>
          {Math.abs(change)}%
          <motion.span
            initial={{ opacity: 0, scale: 0.4, y: positive ? 4 : -4 }}
            whileInView={{ opacity: 1, scale: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.4, ease: "easeOut", delay: 0.7 }}
          >
            {positive ? "↑" : "↓"}
          </motion.span>
        </span>
      </p>
    </div>
  );
}

// Counts up from 0 once, the first time the card scrolls into view — not on
// hover, and not re-triggered by later value changes (e.g. switching the
// 7/30/year range just updates the number directly after that first reveal).
function AnimatedNumber({ value, format }: { value: number; format: (n: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [display, setDisplay] = useState(0);
  const hasAnimatedRef = useRef(false);
  const valueRef = useRef(value);
  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !hasAnimatedRef.current) {
          hasAnimatedRef.current = true;
          animate(0, valueRef.current, { duration: 1, ease: "easeOut", onUpdate: setDisplay });
          observer.disconnect();
        }
      },
      { threshold: 0.3 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // After the reveal animation has already run once, keep the number in
  // sync with later value changes without re-animating.
  useEffect(() => {
    if (hasAnimatedRef.current) setDisplay(value);
  }, [value]);

  return <span ref={ref}>{format(display)}</span>;
}
