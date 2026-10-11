import { useState, type FormEvent, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { getLocalTimeZone, parseDate, today } from "@internationalized/date";
import type { ReservationStatus, ReservationType } from "../types/reservation";
import { calculateBasePrice, calculateDiscount } from "../utils/pricing";
import { formatTime, getTimeInfo, parseTimeOfDay, type Period } from "../utils/reservationTimes";
import { useReservations } from "../context/ReservationsContext";
import { useSettings } from "../context/SettingsContext";
import { describeError } from "../api/client";
import { Toast, type ToastData } from "../components/Toast";
import { AppLayout } from "../components/AppLayout";
import { RevealOnView } from "../components/RevealOnView";
import { TextField } from "../components/TextField";
import { DatePicker } from "../components/DatePicker";
import { FilterDropdown } from "../components/FilterDropdown";
import { FieldShell } from "../components/FieldShell";
import { TimePickerUiField } from "../components/TimePickerUiField";
import { PriceSummaryCard } from "../components/PriceSummaryCard";
import {
  BoxIcon,
  CalendarIcon,
  ChevronDownIcon,
  ClockIcon,
  CreditCardIcon,
  DollarIcon,
  MapPinIcon,
  NoteIcon,
  PhoneIcon,
  PlusIcon,
  TagIcon,
  UserIcon,
  UsersIcon,
  WalletIcon,
} from "../components/icons";
import { useSingleFlight } from "../hooks/useSingleFlight";

const STATUS_OPTIONS: { key: ReservationStatus; label: string }[] = [
  { key: "pending", label: "مبدئي" },
  { key: "confirmed", label: "حجز مؤكد" },
];

interface FormState {
  clientName: string;
  clientPhone: string;
  type: ReservationType;
  status: ReservationStatus;
  date: string;
  numberOfPeople: string;
  discountAmount: string;
  additionalAmount: string;
  amountPaid: string;
  notes: string;
  partyStartHour: string;
  partyStartMinute: string;
  partyStartPeriod: Period | "";
}

interface FormErrors {
  clientName?: string;
  clientPhone?: string;
  numberOfPeople?: string;
  date?: string;
}

function toNumber(value: string) {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function initialFormState(): FormState {
  return {
    clientName: "",
    clientPhone: "",
    type: "morning",
    status: "pending",
    date: "",
    numberOfPeople: "",
    discountAmount: "",
    additionalAmount: "",
    amountPaid: "",
    notes: "",
    // Left empty so the field shows its "اختر الوقت" placeholder until the
    // admin explicitly picks a start time, rather than silently defaulting.
    partyStartHour: "",
    partyStartMinute: "",
    partyStartPeriod: "",
  };
}

export function NewReservationPage() {
  const navigate = useNavigate();
  const { addReservation } = useReservations();
  const { pricing, discount, packages, timeWindows } = useSettings();
  const [form, setForm] = useState<FormState>(initialFormState);
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const lock = useSingleFlight();
  const [toast, setToast] = useState<ToastData | null>(null);

  const typeOptions = packages
    .filter((pkg) => pkg.active)
    .map((pkg) => ({ key: pkg.type, label: pkg.label }));
  // The default (صباحية) may be switched off in الإعدادات; fall back to the first package that is on.
  const selectedType: ReservationType = typeOptions.some((option) => option.key === form.type)
    ? form.type
    : (typeOptions[0]?.key ?? form.type);

  const basePrice = calculateBasePrice(selectedType, form.date, pricing);
  const additionalAmount = toNumber(form.additionalAmount);
  const discountAmount = toNumber(form.discountAmount);
  const totalPrice = Math.max(basePrice + additionalAmount - discountAmount, 0);
  const partyStartSelected = form.partyStartHour !== "" && form.partyStartMinute !== "" && form.partyStartPeriod !== "";
  const timeInfo = getTimeInfo(
    selectedType,
    partyStartSelected
      ? { hour: Number(form.partyStartHour), minute: Number(form.partyStartMinute), period: form.partyStartPeriod as Period }
      : undefined,
    timeWindows,
  );

  const priceFormatter = new Intl.NumberFormat("ar", { style: "currency", currency: "JOD", maximumFractionDigits: 0 });

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();

    const newErrors: FormErrors = {};
    if (!form.clientName.trim()) newErrors.clientName = "هذا الحقل مطلوب";
    if (!form.clientPhone.trim()) newErrors.clientPhone = "هذا الحقل مطلوب";
    if (toNumber(form.numberOfPeople) < 1) newErrors.numberOfPeople = "أدخل عددًا صحيحًا";
    if (!form.date) newErrors.date = "هذا الحقل مطلوب";

    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) return;

    if (!lock.acquire()) return;
    setIsSubmitting(true);
    try {
      const created = await addReservation({
        clientName: form.clientName.trim(),
        clientPhone: form.clientPhone.trim(),
        type: selectedType,
        date: form.date,
        ...(selectedType === "party" ? { partyStart: timeInfo.entryTime } : {}),
        numberOfPeople: toNumber(form.numberOfPeople),
        status: form.status as "pending" | "confirmed",
        discountAmount,
        additionalAmount,
        amountPaid: toNumber(form.amountPaid),
        notes: form.notes.trim(),
      });
      navigate("/reservations", {
        state: {
          toast: {
            type: "success",
            title: "تم إنشاء الحجز بنجاح!",
            description: `تمت إضافة الحجز ${created.id} إلى قائمة الحجوزات.`,
          },
        },
      });
    } catch (error) {
      setToast({ type: "error", title: "تعذر إنشاء الحجز", description: describeError(error) });
      lock.release();
      setIsSubmitting(false);
    }
  }

  return (
    <AppLayout>
      <Toast toast={toast} onClose={() => setToast(null)} />
      <div className="px-6 md:px-8">
        <div className="flex items-center gap-2 text-brand-muted">
          <span className="text-[16px] font-medium">الحجوزات</span>
          <ChevronDownIcon width={14} height={14} className="rotate-90 shrink-0" />
          <span className="px-2.5 py-1 rounded-lg border border-brand-muted/20 bg-brand-soft/50 text-brand-text text-[14px] font-normal">
            حجز جديد
          </span>
        </div>
      </div>

      <div className="border-b border-brand-muted/25 mt-6" />

      <RevealOnView className="px-6 md:px-8 pb-10">
        <div className="pt-6 pb-8">
          <h1 className="text-lg sm:text-2xl font-semibold text-brand-text">حجز جديد</h1>
          <p className="text-sm text-brand-muted mt-1">تكوين وتخصيص تفاصيل الحجز الخاص بالعميل.</p>
        </div>

        <form onSubmit={handleSubmit} className="min-w-0 lg:w-1/2">
          <div className="space-y-4">
            <FormSection icon={<UsersIcon width={16} height={16} />} title="معلومات العميل">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <TextField
                  id="clientName"
                  label="اسم العميل"
                  value={form.clientName}
                  onChange={(v) => update("clientName", v)}
                  error={errors.clientName}
                  icon={<UserIcon width={12} height={12} />}
                />
                <TextField
                  id="clientPhone"
                  label="رقم الهاتف"
                  value={form.clientPhone}
                  onChange={(v) => update("clientPhone", v)}
                  error={errors.clientPhone}
                  dir="ltr"
                  icon={<PhoneIcon width={12} height={12} />}
                />
              </div>
            </FormSection>

            <FormSection icon={<CalendarIcon width={16} height={16} />} title="تفاصيل الحجز" animateLayout={false}>
              <div className="flex flex-wrap gap-4">
                <div className="flex-1 min-w-[9rem]">
                  <DatePicker
                    id="date"
                    label="التاريخ"
                    value={form.date ? parseDate(form.date) : null}
                    onChange={(date) => {
                      const newDate = date ? date.toString() : "";
                      update("date", newDate);
                      if (newDate) update("discountAmount", String(calculateDiscount(selectedType, newDate, discount)));
                    }}
                    error={errors.date}
                    icon={<CalendarIcon width={12} height={12} />}
                    minValue={today(getLocalTimeZone())}
                  />
                </div>

                <div className="flex-1 min-w-[9rem]">
                  <FilterDropdown
                    label="الحالة"
                    className="rounded-md w-full"
                    value={form.status}
                    options={STATUS_OPTIONS}
                    onChange={(v) => update("status", v as ReservationStatus)}
                    icon={<MapPinIcon width={12} height={12} />}
                  />
                </div>

                <div className="flex-1 min-w-[9rem]">
                  <FilterDropdown
                    label="النوع"
                    className="rounded-md w-full"
                    value={selectedType}
                    options={typeOptions}
                    onChange={(v) => {
                      const newType = v as ReservationType;
                      update("type", newType);
                      if (form.date) update("discountAmount", String(calculateDiscount(newType, form.date, discount)));
                    }}
                    icon={<BoxIcon width={12} height={12} />}
                  />
                </div>

                <div className="w-full sm:w-40">
                  <TextField
                    id="numberOfPeople"
                    label="عدد الأشخاص"
                    type="number"
                    value={form.numberOfPeople}
                    onChange={(v) => update("numberOfPeople", v)}
                    error={errors.numberOfPeople}
                    icon={<UsersIcon width={12} height={12} />}
                    placeholder="0"
                  />
                </div>

                <AnimatePresence mode="popLayout">
                  {selectedType === "party" && (
                    <motion.div
                      key="party-start-time"
                      initial={{ opacity: 0, x: -16 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -16 }}
                      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                      className="w-full sm:w-1/2"
                    >
                      <TimePickerUiField
                        label="وقت البداية"
                        icon={<ClockIcon width={12} height={12} />}
                        value={
                          partyStartSelected
                            ? formatTime(Number(form.partyStartHour), Number(form.partyStartMinute), form.partyStartPeriod as Period)
                            : ""
                        }
                        onChange={(v) => {
                          const parsed = parseTimeOfDay(v);
                          update("partyStartHour", String(parsed.hour));
                          update("partyStartMinute", String(parsed.minute).padStart(2, "0"));
                          update("partyStartPeriod", parsed.period);
                        }}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </FormSection>

            <FormSection icon={<WalletIcon width={16} height={16} />} title="التفاصيل المالية">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <TextField
                  id="additionalAmount"
                  label="مبلغ إضافي"
                  type="number"
                  value={form.additionalAmount}
                  onChange={(v) => update("additionalAmount", v)}
                  icon={<PlusIcon width={12} height={12} />}
                  placeholder="0"
                />

                <TextField
                  id="discountAmount"
                  label="قيمة الخصم"
                  type="number"
                  value={form.discountAmount}
                  onChange={(v) => update("discountAmount", v)}
                  icon={<TagIcon width={12} height={12} />}
                  placeholder="0"
                />

                <TextField
                  id="amountPaid"
                  label="المبلغ المدفوع"
                  type="number"
                  value={form.amountPaid}
                  onChange={(v) => update("amountPaid", v)}
                  icon={<CreditCardIcon width={12} height={12} />}
                  placeholder="0"
                />
              </div>

              <div className="mt-4">
                <PriceSummaryCard
                  basePriceLabel="السعر الأساسي"
                  basePriceValue={priceFormatter.format(basePrice)}
                  additionalLabel="المبلغ الإضافي"
                  additionalValue={priceFormatter.format(additionalAmount)}
                  discountLabel="الخصم"
                  discountValue={priceFormatter.format(discountAmount)}
                  totalLabel="الإجمالي"
                  totalValue={priceFormatter.format(totalPrice)}
                  icon={<DollarIcon width={14} height={14} />}
                />
              </div>
            </FormSection>

            <FormSection icon={<NoteIcon width={16} height={16} />} title="ملاحظات">
              <FieldShell className="rounded-md px-3.5 py-1.5">
                <label htmlFor="notes" className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-widest text-black">
                  <NoteIcon width={12} height={12} />
                  <span>ملاحظات</span>
                </label>
                <textarea
                  id="notes"
                  value={form.notes}
                  onChange={(e) => update("notes", e.target.value)}
                  rows={3}
                  placeholder="أضف أي ملاحظات إضافية (اختياري)"
                  className="w-full bg-transparent text-sm text-brand-text border-none outline-none p-0 mt-0.5 resize-none placeholder:text-brand-muted"
                />
              </FieldShell>
            </FormSection>

            <motion.div layout transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }} className="flex items-center justify-start gap-2.5 px-6 py-5">
              <button
                type="button"
                onClick={() => navigate("/reservations")}
                className="px-6 py-2.5 rounded-xl text-sm font-medium text-brand-text border border-brand-muted/25 hover:bg-black/5 transition-colors"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-2.5 rounded-xl text-sm font-semibold text-white bg-brand-primary hover:bg-brand-primary-hover transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isSubmitting ? "جارٍ الإنشاء…" : "إنشاء الحجز"}
              </button>
            </motion.div>
          </div>
        </form>
      </RevealOnView>
    </AppLayout>
  );
}

function FormSection({
  icon,
  title,
  children,
  animateLayout = true,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
  /** Whether this section smoothly slides when a preceding section resizes.
   * Set to false for the section that itself contains the resizing content
   * (e.g. تفاصيل الحجز, whose party-time field toggles in/out) so it stays
   * put and only the sections after it animate into their new position. */
  animateLayout?: boolean;
}) {
  return (
    <motion.div layout={animateLayout} transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}>
      <div className="flex items-center gap-2 bg-brand-soft/60 px-6 py-3 rounded-lg">
        <span className="text-brand-primary shrink-0">{icon}</span>
        <h2 className="text-base font-semibold text-brand-text">{title}</h2>
      </div>
      <div className="px-6 py-5">{children}</div>
    </motion.div>
  );
}
