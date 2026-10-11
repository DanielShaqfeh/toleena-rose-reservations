import { useState, type FormEvent } from "react";
import { useSettings } from "../context/SettingsContext";
import { describeError } from "../api/client";
import { linkUrl } from "../api/settings";
import type { StaffMember, StaffStatus } from "../types/settings";
import type { Role } from "../types/role";
import { isValidEmail } from "../utils/validation";
import { Modal } from "./Modal";
import { ModalCloseButton } from "./ModalCloseButton";
import { RevealOnView } from "./RevealOnView";
import { TextField } from "./TextField";
import { FilterDropdown } from "./FilterDropdown";
import { UsersIcon, PlusIcon, EditIcon, TrashIcon, UserIcon, PhoneIcon, MapPinIcon, ShareIcon, ShieldIcon } from "./icons";
import { useSingleFlight } from "../hooks/useSingleFlight";

interface SettingsStaffPanelProps {
  onAction: (message: string) => void;
  onError: (message: string) => void;
}

const ROLE_OPTIONS: { key: Role; label: string }[] = [
  { key: "admin", label: "مسؤول" },
  { key: "staff", label: "موظف" },
  { key: "viewer", label: "مشاهد فقط" },
];

const ROLE_LABELS: Record<Role, string> = {
  admin: "مسؤول",
  staff: "موظف",
  viewer: "مشاهد فقط",
};

const ROLE_CLASSES: Record<Role, string> = {
  admin: "bg-status-confirmed-bg text-status-confirmed",
  staff: "bg-brand-soft text-brand-primary",
  viewer: "bg-brand-muted/10 text-brand-muted",
};

const STATUS_LABELS: Record<StaffStatus, string> = {
  active: "نشط",
  invited: "بانتظار قبول الدعوة",
};

const STATUS_CLASSES: Record<StaffStatus, string> = {
  active: "bg-status-confirmed-bg text-status-confirmed",
  invited: "bg-status-pending-bg text-status-pending",
};

interface DraftState {
  id?: string;
  name: string;
  phone: string;
  email: string;
  role: Role;
}

function emptyDraft(): DraftState {
  return { name: "", phone: "", email: "", role: "staff" };
}

export function SettingsStaffPanel({ onAction, onError }: SettingsStaffPanelProps) {
  const { staff, addStaff, updateStaff, removeStaff, issueStaffLink, guard, resort, saveContactInfo } = useSettings();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const lock = useSingleFlight();
  const [editing, setEditing] = useState<DraftState | null>(null);
  const [errors, setErrors] = useState<{ name?: string; phone?: string; email?: string }>({});
  const [deleteTarget, setDeleteTarget] = useState<StaffMember | null>(null);
  const [draftGuard, setDraftGuard] = useState(guard);
  const [draftMapsUrl, setDraftMapsUrl] = useState(resort.mapsUrl);
  const [guardError, setGuardError] = useState<{ name?: string; phone?: string; mapsUrl?: string }>({});

  async function handleSaveGuard() {
    const newErrors: { name?: string; phone?: string; mapsUrl?: string } = {};
    if (!draftGuard.name.trim()) newErrors.name = "هذا الحقل مطلوب";
    if (!draftGuard.phone.trim()) newErrors.phone = "هذا الحقل مطلوب";
    if (draftMapsUrl.trim() && !/^https:\/\/\S+$/.test(draftMapsUrl.trim())) newErrors.mapsUrl = "أدخل رابطًا صحيحًا يبدأ بـ https://";
    setGuardError(newErrors);
    if (Object.keys(newErrors).length > 0) return;

    if (!lock.acquire()) return;
    try {
      await saveContactInfo({ name: draftGuard.name.trim(), phone: draftGuard.phone.trim() }, { mapsUrl: draftMapsUrl.trim() });
      onAction("تم حفظ بيانات الحارس والموقع بنجاح.");
    } catch (error) {
      onError(describeError(error));
    } finally {
      lock.release();
    }
  }

  function openAdd() {
    setErrors({});
    setEditing(emptyDraft());
  }

  function openEdit(member: StaffMember) {
    setErrors({});
    setEditing({ id: member.id, name: member.name, phone: member.phone, email: member.email, role: member.role });
  }

  async function copyText(text: string): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  }

  // Pending members get a fresh single-use invite (emailed and copied; any
  // earlier invite stops working). Active members just get the system's login
  // address — signed-in sessions skip the form and land on the reservations page.
  async function shareLink(member: StaffMember) {
    if (member.status !== "invited") {
      const url = `${window.location.origin}/login`;
      if (await copyText(url)) onAction(`تم نسخ رابط النظام لـ ${member.name}.`);
      else window.prompt(`رابط النظام لـ ${member.name}:`, url);
      return;
    }
    try {
      const link = await issueStaffLink(member.id);
      const url = linkUrl(link);
      const copied = await copyText(url);
      if (link.emailSent) onAction(`تم إرسال رابط الدعوة إلى ${member.email}${copied ? " ونسخه" : ""}.`);
      else if (copied) onAction(`تعذر إرسال البريد، لكن تم نسخ رابط الدعوة لـ ${member.name}.`);
      else window.prompt(`تعذر إرسال البريد. رابط الدعوة لـ ${member.name}:`, url);
    } catch (error) {
      onError(describeError(error));
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;

    const newErrors: { name?: string; phone?: string; email?: string } = {};
    if (!editing.name.trim()) newErrors.name = "هذا الحقل مطلوب";
    if (!editing.phone.trim()) newErrors.phone = "هذا الحقل مطلوب";
    if (!editing.email.trim()) newErrors.email = "هذا الحقل مطلوب";
    else if (!isValidEmail(editing.email)) newErrors.email = "أدخل بريدًا إلكترونيًا صحيحًا";
    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) return;

    const fields = {
      name: editing.name.trim(),
      phone: editing.phone.trim(),
      email: editing.email.trim(),
      role: editing.role,
    };

    if (!lock.acquire()) return;
    setIsSubmitting(true);
    try {
      if (editing.id) {
        await updateStaff(editing.id, fields);
        onAction("تم حفظ بيانات الموظف بنجاح.");
      } else {
        const link = await addStaff(fields);
        const url = linkUrl(link);
        const copied = await copyText(url);
        if (link.emailSent) onAction(`تمت إضافة ${fields.name} وإرسال دعوة إلى ${fields.email}.`);
        else if (copied) onAction(`تمت إضافة ${fields.name}. تعذر إرسال البريد، فتم نسخ رابط الدعوة لإرساله يدويًا.`);
        else window.prompt(`تمت إضافة ${fields.name}. تعذر إرسال البريد، رابط الدعوة:`, url);
      }
      setEditing(null);
    } catch (error) {
      onError(describeError(error));
    } finally {
      lock.release();
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {/* justify-end reads as visual-left in this RTL layout — a single save
          button covering both sections below, pinned to the top-left. */}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => void handleSaveGuard()}
          className="px-6 py-2.5 rounded-xl text-sm font-semibold text-white bg-brand-primary hover:bg-brand-primary-hover transition-colors"
        >
          حفظ التغييرات
        </button>
      </div>

      <RevealOnView delay={0} className="rounded-xl border border-brand-muted/20 bg-white p-5">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-brand-text">
          <UsersIcon width={16} height={16} className="text-brand-primary" />
          الموظفون والصلاحيات
        </h2>

        <div className="mt-4 -mx-5 px-5 overflow-x-auto">
          <table className="w-full border-collapse min-w-[720px]">
            <thead>
              <tr className="border-b border-brand-muted/40 sm:border-brand-muted/20">
                <th className="text-start text-xs font-semibold text-brand-muted pb-2 pe-3">الموظف</th>
                <th className="text-center text-xs font-semibold text-brand-muted pb-2 px-2 w-36">رقم الهاتف</th>
                <th className="text-center text-xs font-semibold text-brand-muted pb-2 px-2 w-28">الصلاحية</th>
                <th className="text-center text-xs font-semibold text-brand-muted pb-2 px-2 w-36">الحالة</th>
                <th className="text-center text-xs font-semibold text-brand-muted pb-2 ps-2 w-28">إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {staff.map((member) => (
                <tr key={member.id} className="border-b border-brand-muted/25 sm:border-brand-muted/10 last:border-b-0">
                  <td className="py-2.5 pe-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="flex items-center justify-center w-9 h-9 rounded-full bg-brand-primary text-white text-xs font-semibold shrink-0">
                        {member.name.slice(0, 2)}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-brand-text truncate">{member.name}</p>
                        <p className="text-xs text-brand-muted truncate" dir="ltr">
                          {member.email}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-2.5 px-2 text-center">
                    <span className="inline-block text-sm text-brand-text whitespace-nowrap" dir="ltr">
                      {member.phone}
                    </span>
                  </td>
                  <td className="py-2.5 px-2">
                    <div className="flex items-center justify-center">
                      <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap ${ROLE_CLASSES[member.role]}`}>
                        {ROLE_LABELS[member.role]}
                      </span>
                    </div>
                  </td>
                  <td className="py-2.5 px-2">
                    <div className="flex items-center justify-center">
                      <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap ${STATUS_CLASSES[member.status]}`}>
                        {STATUS_LABELS[member.status]}
                      </span>
                    </div>
                  </td>
                  <td className="py-2.5 ps-2">
                    <div className="flex items-center justify-center gap-1">
                      <button
                        type="button"
                        onClick={() => void shareLink(member)}
                        aria-label={member.status === "invited" ? "إرسال رابط الدعوة" : "نسخ رابط النظام"}
                        title={member.status === "invited" ? "إرسال رابط الدعوة" : "نسخ رابط النظام"}
                        className="flex items-center justify-center w-8 h-8 rounded-lg text-brand-muted hover:bg-brand-soft hover:text-brand-primary transition-colors"
                      >
                        <ShareIcon width={15} height={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(member)}
                        aria-label="تعديل الموظف"
                        title="تعديل الموظف"
                        className="flex items-center justify-center w-8 h-8 rounded-lg text-brand-muted hover:bg-brand-soft hover:text-brand-primary transition-colors"
                      >
                        <EditIcon width={15} height={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(member)}
                        aria-label="حذف الموظف"
                        title="حذف الموظف"
                        className="flex items-center justify-center w-8 h-8 rounded-lg text-brand-muted hover:bg-status-cancelled-bg hover:text-status-cancelled transition-colors"
                      >
                        <TrashIcon width={15} height={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex justify-end mt-4">
          <button
            type="button"
            onClick={openAdd}
            className="flex items-center gap-1.5 text-sm font-medium text-white bg-brand-primary hover:bg-brand-primary-hover rounded-lg px-3 py-1.5 transition-colors shrink-0"
          >
            <PlusIcon width={14} height={14} />
            إضافة موظف
          </button>
        </div>
      </RevealOnView>

      <RevealOnView delay={0.1} className="rounded-xl border border-brand-muted/20 bg-white p-5">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-brand-text">
          <ShieldIcon width={16} height={16} className="text-brand-primary" />
          معلومات الحارس والموقع
        </h2>
        <p className="text-xs text-brand-muted mt-1">رقم الحارس ورابط موقع الشاليه — يظهران في تذكرة العميل.</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
          <TextField
            id="guard-name"
            label="اسم الحارس"
            value={draftGuard.name}
            onChange={(v) => setDraftGuard({ ...draftGuard, name: v })}
            error={guardError.name}
            icon={<UserIcon width={12} height={12} />}
          />
          <TextField
            id="guard-phone"
            label="رقم الهاتف"
            value={draftGuard.phone}
            onChange={(v) => setDraftGuard({ ...draftGuard, phone: v })}
            error={guardError.phone}
            dir="ltr"
            icon={<PhoneIcon width={12} height={12} />}
          />
          <div className="sm:col-span-2">
            <TextField
              id="resort-maps-url"
              label="رابط الموقع على الخرائط"
              value={draftMapsUrl}
              onChange={setDraftMapsUrl}
              error={guardError.mapsUrl}
              dir="ltr"
              placeholder="https://maps.app.goo.gl/..."
              icon={<MapPinIcon width={12} height={12} />}
            />
          </div>
        </div>
      </RevealOnView>

      <Modal isOpen={!!editing} onOpenChange={(open) => !open && setEditing(null)} className="max-w-sm">
        {editing && (
          <div className="p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-base font-semibold text-brand-text">{editing.id ? "تعديل الموظف" : "إضافة موظف"}</p>
              <ModalCloseButton onClick={() => setEditing(null)} />
            </div>

            <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3">
              <TextField
                id="staff-name"
                label="الاسم"
                value={editing.name}
                onChange={(v) => setEditing({ ...editing, name: v })}
                error={errors.name}
                icon={<UserIcon width={12} height={12} />}
              />
              <TextField
                id="staff-email"
                label="البريد الإلكتروني"
                value={editing.email}
                onChange={(v) => setEditing({ ...editing, email: v })}
                error={errors.email}
                dir="ltr"
              />
              <TextField
                id="staff-phone"
                label="رقم الهاتف"
                value={editing.phone}
                onChange={(v) => setEditing({ ...editing, phone: v })}
                error={errors.phone}
                dir="ltr"
                icon={<PhoneIcon width={12} height={12} />}
              />
              <FilterDropdown
                label="الصلاحية"
                className="rounded-md w-full"
                value={editing.role}
                options={ROLE_OPTIONS}
                onChange={(v) => setEditing({ ...editing, role: v as Role })}
                icon={<MapPinIcon width={12} height={12} />}
              />

              <div className="flex items-center gap-2.5 mt-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="flex-1 py-2.5 rounded-xl text-sm font-medium text-brand-text border border-brand-muted/25 hover:bg-black/5 transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white bg-brand-primary hover:bg-brand-primary-hover transition-colors disabled:opacity-60"
                >
                  حفظ
                </button>
              </div>
            </form>
          </div>
        )}
      </Modal>

      <Modal isOpen={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)} className="max-w-sm">
        {deleteTarget && (
          <div className="flex flex-col items-center text-center p-6">
            <span className="flex items-center justify-center w-12 h-12 rounded-full bg-status-cancelled-bg text-status-cancelled">
              <TrashIcon width={20} height={20} />
            </span>
            <p className="text-base font-semibold text-brand-text mt-4">حذف الموظف؟</p>
            <p className="text-sm text-brand-muted mt-1.5">
              هل تريد حذف <span className="font-medium text-brand-text">{deleteTarget.name}</span> من قائمة الموظفين؟
            </p>
            <div className="flex items-center gap-2.5 mt-6 w-full">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="flex-1 py-2.5 rounded-xl text-sm font-medium text-brand-text border border-brand-muted/25 hover:bg-black/5 transition-colors"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await removeStaff(deleteTarget.id);
                    onAction("تم حذف الموظف بنجاح.");
                  } catch (error) {
                    onError(describeError(error));
                  }
                  setDeleteTarget(null);
                }}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white bg-status-cancelled hover:opacity-90 transition-opacity"
              >
                حذف
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
