import { useState, type FormEvent } from "react";
import { getLocalTimeZone, parseDate, today } from "@internationalized/date";
import { AnimatePresence, motion } from "motion/react";
import type { Reservation, ReservationStatus, ReservationType } from "../types/reservation";
import type { ReservationInput } from "../api/reservations";
import { calculateBasePrice, calculateDiscount } from "../utils/pricing";
import {
  formatTime,
  getTimeInfo,
  parsePartyStart,
  parseTimeOfDay,
  clampPartyStart,
  type Period,
} from "../utils/reservationTimes";
import { useSettings } from "../context/SettingsContext";
import { Modal } from "./Modal";
import { FieldShell } from "./FieldShell";
import { FilterDropdown } from "./FilterDropdown";
import { DatePicker } from "./DatePicker";
import { ModalCloseButton } from "./ModalCloseButton";
import { TextField } from "./TextField";
import { TimePickerUiField } from "./TimePickerUiField";
import { PriceSummaryCard } from "./PriceSummaryCard";
import {
  BoxIcon,
  CalendarIcon,
  ClockIcon,
  CreditCardIcon,
  DollarIcon,
  EditIcon,
  MapPinIcon,
  NoteIcon,
  PhoneIcon,
  PlusIcon,
  TagIcon,
  UserIcon,
  UsersIcon,
} from "./icons";
import { useSingleFlight } from "../hooks/useSingleFlight";

interface EditReservationModalProps {
  reservation: Reservation | null;
  onOpenChange: (open: boolean) => void;
  /** Resolves once the change is saved; rejects to keep the modal open. */
  onSave: (patch: Partial<ReservationInput> & { status?: ReservationStatus }) => Promise<void>;
  errorMessage?: string | null;
}

// مكتمل isn't offered here — a reservation becomes completed automatically
// once its date has passed (the server derives it), never by manual choice.
const STATUS_OPTIONS: { key: ReservationStatus; label: string }[] = [
  { key: "confirmed", label: "حجز مؤكد" },
  { key: "pending", label: "مبدئي" },
  { key: "cancelled", label: "ملغي" },
  { key: "noShow", label: "لم يحضر" },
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

function toFormState(reservation: Reservation): FormState {
  // Only an existing party reservation has a real start time to prefill —
  // switching into party type during edit should leave it empty (showing
  // the "اختر الوقت" placeholder) rather than silently defaulting.
  const partyStart = reservation.type === "party" ? clampPartyStart(parsePartyStart(reservation.entryTime)) : null;
  return {
    clientName: reservation.clientName,
    clientPhone: reservation.clientPhone,
    type: reservation.type,
    status: reservation.status,
    date: reservation.date,
    numberOfPeople: String(reservation.numberOfPeople),
    discountAmount: String(reservation.discountAmount),
    additionalAmount: String(reservation.additionalAmount),
    amountPaid: String(reservation.amountPaid),
    notes: reservation.notes,
    partyStartHour: partyStart ? String(partyStart.hour) : "",
    partyStartMinute: partyStart ? String(partyStart.minute).padStart(2, "0") : "",
    partyStartPeriod: partyStart ? partyStart.period : "",
  };
}

function toNumber(value: string) {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export function EditReservationModal({ reservation, onOpenChange, onSave, errorMessage }: EditReservationModalProps) {
  const [isSaving, setIsSaving] = useState(false);
  const lock = useSingleFlight();
  const { pricing, discount, packages, timeWindows } = useSettings();
  const [form, setForm] = useState<FormState | null>(() => (reservation ? toFormState(reservation) : null));
  const [errors, setErrors] = useState<FormErrors>({});

  if (!reservation || !form) return null;

  const typeOptions = packages
    .filter((pkg) => pkg.active || pkg.type === form.type)
    .map((pkg) => ({ key: pkg.type, label: pkg.label }));

  // The server keeps a reservation's original price unless its type or date changes.
  const repriced = form.type !== reservation.type || form.date !== reservation.date;
  const basePrice = repriced ? calculateBasePrice(form.type, form.date, pricing) : reservation.basePrice;
  const additionalAmount = toNumber(form.additionalAmount);
  const discountAmount = toNumber(form.discountAmount);
  const totalPrice = Math.max(basePrice + additionalAmount - discountAmount, 0);
  const partyStartSelected = form.partyStartHour !== "" && form.partyStartMinute !== "" && form.partyStartPeriod !== "";
  const timeInfo = getTimeInfo(
    form.type,
    partyStartSelected
      ? { hour: Number(form.partyStartHour), minute: Number(form.partyStartMinute), period: form.partyStartPeriod as Period }
      : undefined,
    timeWindows,
  );

  const priceFormatter = new Intl.NumberFormat("ar", { style: "currency", currency: "JOD", maximumFractionDigits: 0 });

  // مكتمل only ever shows up here because the reservation already auto-became
  // completed (past date) before the staff opened it from الحجوزات المنتهية —
  // it's never offered as something to switch *into*, just displayed so the
  // dropdown isn't blank, with the option to move it to ملغي/لم يحضر instead.
  const statusOptions = form.status === "completed" ? [{ key: "completed" as const, label: "مكتمل" }, ...STATUS_OPTIONS] : STATUS_OPTIONS;

  const isPastReservation = reservation.date < today(getLocalTimeZone()).toString();

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form || !reservation) return;

    const newErrors: FormErrors = {};
    if (!form.clientName.trim()) newErrors.clientName = "هذا الحقل مطلوب";
    if (!form.clientPhone.trim()) newErrors.clientPhone = "هذا الحقل مطلوب";
    if (toNumber(form.numberOfPeople) < 1) newErrors.numberOfPeople = "أدخل عددًا صحيحًا";
    if (!form.date) newErrors.date = "هذا الحقل مطلوب";

    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) return;

    if (!lock.acquire()) return;
    setIsSaving(true);
    try {
      await onSave({
        clientName: form.clientName.trim(),
        clientPhone: form.clientPhone.trim(),
        type: form.type,
        ...(form.status !== "completed" ? { status: form.status } : {}),
        date: form.date,
        ...(form.type === "party" ? { partyStart: timeInfo.entryTime } : {}),
        numberOfPeople: toNumber(form.numberOfPeople),
        discountAmount,
        additionalAmount,
        amountPaid: toNumber(form.amountPaid),
        notes: form.notes.trim(),
      });
    } catch {
      // The parent surfaces the error via errorMessage and keeps the modal open.
    } finally {
      lock.release();
      setIsSaving(false);
    }
  }

  return (
    <Modal isOpen={!!reservation} onOpenChange={onOpenChange} className="max-w-lg max-h-[85vh] flex flex-col overflow-hidden">
      <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
        {/* Header — stays put; only the fields below it scroll. */}
        <div className="flex items-center justify-between gap-2 p-5 pb-4 shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-brand-soft text-brand-primary shrink-0">
              <EditIcon width={16} height={16} />
            </span>
            <div>
              <p className="text-base font-semibold text-brand-text">تعديل الحجز</p>
              <p className="text-xs text-brand-muted" dir="ltr">
                {reservation.id}
              </p>
            </div>
          </div>
          <ModalCloseButton onClick={() => onOpenChange(false)} />
        </div>

        {/* Scrollable middle — the modal's own height is capped (see
            max-h-[85vh] above), so on short screens or a tall form this
            region scrolls while the header and footer stay fixed. */}
        <div className="px-5 pb-1 overflow-y-auto overflow-x-hidden flex-1 min-h-0">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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

            <div className="sm:col-span-2">
              <DatePicker
                id="date"
                label="التاريخ"
                value={form.date ? parseDate(form.date) : null}
                onChange={(date) => {
                  const newDate = date ? date.toString() : "";
                  update("date", newDate);
                  if (newDate) update("discountAmount", String(calculateDiscount(form.type, newDate, discount)));
                }}
                error={errors.date}
                icon={<CalendarIcon width={12} height={12} />}
                minValue={isPastReservation ? undefined : today(getLocalTimeZone())}
              />
            </div>

            <FilterDropdown
              label="النوع"
              className="rounded-md w-full"
              value={form.type}
              options={typeOptions}
              onChange={(v) => {
                const newType = v as ReservationType;
                update("type", newType);
                if (form.date) update("discountAmount", String(calculateDiscount(newType, form.date, discount)));
              }}
              icon={<BoxIcon width={12} height={12} />}
            />

            <FilterDropdown
              label="الحالة"
              className="rounded-md w-full"
              value={form.status}
              options={statusOptions}
              onChange={(v) => update("status", v as ReservationStatus)}
              icon={<MapPinIcon width={12} height={12} />}
            />

            <TextField
              id="numberOfPeople"
              label="عدد الأشخاص"
              type="number"
              value={form.numberOfPeople}
              onChange={(v) => update("numberOfPeople", v)}
              error={errors.numberOfPeople}
              icon={<UsersIcon width={12} height={12} />}
            />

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
            />

            <TextField
              id="amountPaid"
              label="المبلغ المدفوع"
              type="number"
              value={form.amountPaid}
              onChange={(v) => update("amountPaid", v)}
              icon={<CreditCardIcon width={12} height={12} />}
            />

            <AnimatePresence mode="popLayout">
              {form.type === "party" && (
                <motion.div
                  key="party-start-time"
                  initial={{ opacity: 0, x: -16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -16 }}
                  transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                  className="sm:col-span-2"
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

            <motion.div layout transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }} className="sm:col-span-2">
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
            </motion.div>

            <motion.div layout transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }} className="sm:col-span-2">
              <FieldShell className="rounded-md px-3.5 py-1.5">
                <label htmlFor="notes" className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-widest text-black">
                  <NoteIcon width={12} height={12} />
                  <span>ملاحظات</span>
                </label>
                <textarea
                  id="notes"
                  value={form.notes}
                  onChange={(e) => update("notes", e.target.value)}
                  rows={2}
                  className="w-full bg-transparent text-sm text-brand-text border-none outline-none p-0 mt-0.5 resize-none"
                />
              </FieldShell>
            </motion.div>
          </div>
        </div>

        {errorMessage && <p className="px-5 pt-2 text-xs text-status-cancelled shrink-0">{errorMessage}</p>}

        {/* Footer — stays put below the scrollable area. */}
        <motion.div
          layout
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="flex items-center gap-2.5 p-5 pt-4 shrink-0"
        >
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="flex-1 py-2.5 rounded-xl text-sm font-medium text-brand-text border border-brand-muted/25 hover:bg-black/5 transition-colors"
          >
            إلغاء
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white bg-brand-primary hover:bg-brand-primary-hover transition-colors disabled:opacity-60"
          >
            حفظ التغييرات
          </button>
        </motion.div>
      </form>
    </Modal>
  );
}

