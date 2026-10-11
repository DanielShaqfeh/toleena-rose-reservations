import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AuthHeader } from "../components/AuthHeader";
import { PasswordField } from "../components/PasswordField";
import { AuthSubmitButton } from "../components/AuthSubmitButton";
import { isValidPassword } from "../utils/validation";
import { APP_BACKGROUND } from "../utils/styles";
import { acceptInvite, describeInvite, type InviteInfo } from "../api/auth";
import { ApiError, describeError } from "../api/client";
import { UserIcon } from "../components/icons";
import { useSingleFlight } from "../hooks/useSingleFlight";

interface FormErrors {
  password?: string;
  confirmPassword?: string;
}

// Reached via the single-use link an admin shares with a staff member (see
// SettingsStaffPanel). The same page serves first-time activation (invite)
// and password reset — the server says which one the link is for.
export function AcceptInvitePage() {
  const navigate = useNavigate();
  const { token = "" } = useParams();

  const [invite, setInvite] = useState<InviteInfo | null>(null);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "invalid" | "error">("loading");
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    describeInvite(token)
      .then((info) => {
        if (cancelled) return;
        setInvite(info);
        setLoadState("ready");
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setLoadState(error instanceof ApiError && (error.status === 404 || error.status === 400) ? "invalid" : "error");
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const isReset = invite?.purpose === "reset";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const lock = useSingleFlight();

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!invite) return;

    const newErrors: FormErrors = {};
    if (!password) newErrors.password = "هذا الحقل مطلوب";
    else if (!isValidPassword(password))
      newErrors.password = "يجب أن تتكون كلمة المرور من 8 أحرف على الأقل وتحتوي على حرف كبير وحرف صغير ورقم";
    if (!confirmPassword) newErrors.confirmPassword = "هذا الحقل مطلوب";
    else if (password && confirmPassword !== password) newErrors.confirmPassword = "كلمتا المرور غير متطابقتين";

    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) return;

    if (!lock.acquire()) return;
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      await acceptInvite(token, password);
      navigate("/login", {
        state: {
          toast: {
            type: "success",
            title: isReset ? "تم تعيين كلمة المرور!" : "تم تفعيل حسابك بنجاح!",
            description: "يمكنك الآن تسجيل الدخول بكلمة المرور الجديدة.",
          },
        },
      });
    } catch (error) {
      const expired = error instanceof ApiError && error.status === 404;
      setSubmitError(expired ? "هذا الرابط غير صالح أو انتهت صلاحيته." : describeError(error));
      lock.release();
      setIsSubmitting(false);
    }
  }

  if (loadState === "loading") {
    return (
      <div className={`min-h-screen flex items-center justify-center ${APP_BACKGROUND} px-4`}>
        <p className="text-sm text-brand-muted">جارٍ التحميل…</p>
      </div>
    );
  }

  if (loadState === "error") {
    return (
      <div className={`min-h-screen flex items-center justify-center ${APP_BACKGROUND} px-4`}>
        <AuthHeader />
        <div className="w-full max-w-[280px] text-center">
          <p className="text-sm text-brand-muted">تعذر الاتصال بالخادم. حاول مرة أخرى لاحقًا.</p>
          <Link to="/login" className="block text-xs text-brand-primary hover:underline mt-4">
            العودة لتسجيل الدخول
          </Link>
        </div>
      </div>
    );
  }

  if (loadState === "invalid" || !invite) {
    return (
      <div className={`min-h-screen flex items-center justify-center ${APP_BACKGROUND} px-4`}>
        <AuthHeader />
        <div className="w-full max-w-[280px] text-center">
          <h1 className="text-lg font-semibold text-brand-text mb-2">رابط الدعوة غير صالح</h1>
          <p className="text-sm text-brand-muted">هذا الرابط غير صحيح أو انتهت صلاحيته. يرجى التواصل مع المسؤول للحصول على دعوة جديدة.</p>
          <Link to="/login" className="block text-xs text-brand-primary hover:underline mt-4">
            العودة لتسجيل الدخول
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen flex items-center justify-center ${APP_BACKGROUND} px-4`}>
      <AuthHeader />

      <div className="w-full max-w-[260px]">
        <h1 className="text-2xl font-semibold text-brand-text text-center mb-1">{isReset ? "تعيين كلمة مرور جديدة" : "تفعيل الحساب"}</h1>
        <p className="text-xs text-brand-muted text-center mb-6">
          {isReset ? "اختر كلمة مرور جديدة لحسابك." : "اختر كلمة مرور لإكمال إعداد حسابك."}
        </p>

        <div className="flex items-center gap-2.5 rounded-lg bg-white border border-brand-muted/20 px-3.5 py-2.5 mb-4">
          <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-brand-soft text-brand-primary shrink-0">
            <UserIcon width={14} height={14} />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-medium text-brand-text truncate">{invite.name}</p>
            <p className="text-xs text-brand-muted truncate" dir="ltr">
              {invite.email}
            </p>
          </div>
        </div>

        <form className="space-y-3" onSubmit={handleSubmit}>
          <PasswordField
            id="password"
            label="كلمة المرور"
            value={password}
            onChange={setPassword}
            error={errors.password}
            visible={passwordVisible}
            onToggleVisible={() => setPasswordVisible((v) => !v)}
            disabled={isSubmitting}
            autoFocus
          />
          <PasswordField
            id="confirmPassword"
            label="تأكيد كلمة المرور"
            value={confirmPassword}
            onChange={setConfirmPassword}
            error={errors.confirmPassword}
            visible={passwordVisible}
            onToggleVisible={() => setPasswordVisible((v) => !v)}
            disabled={isSubmitting}
          />
          {submitError && <p className="text-[11px] text-status-cancelled">{submitError}</p>}
          <AuthSubmitButton
            label={isReset ? "حفظ كلمة المرور" : "تفعيل الحساب"}
            loadingLabel="جارٍ الحفظ…"
            isLoading={isSubmitting}
          />
        </form>
      </div>
    </div>
  );
}
