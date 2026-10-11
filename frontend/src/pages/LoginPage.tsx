import { useEffect, useState, type SubmitEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AuthHeader } from "../components/AuthHeader";
import { FieldShell } from "../components/FieldShell";
import { PasswordField } from "../components/PasswordField";
import { isValidEmail, isValidPassword } from "../utils/validation";
import { APP_BACKGROUND } from "../utils/styles";
import { AuthSubmitButton } from "../components/AuthSubmitButton";
import { Toast, type ToastData } from "../components/Toast";
import { useAuth } from "../context/AuthContext";
import { ApiError, describeError } from "../api/client";
import { CheckIcon } from "../components/icons";
import { useSingleFlight } from "../hooks/useSingleFlight";

interface FormErrors {
  email?: string;
  password?: string;
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { status, login } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const lock = useSingleFlight();
  const [toast, setToast] = useState<ToastData | null>(() => (location.state as { toast?: ToastData } | null)?.toast ?? null);

  // Show a toast handed off from another page's redirect (e.g. after
  // signing up), then clear it so refreshing/going back doesn't replay it.
  useEffect(() => {
    if ((location.state as { toast?: ToastData } | null)?.toast) navigate(location.pathname, { replace: true, state: {} });
  }, [location.pathname, location.state, navigate]);

  // An existing session (restored from the refresh cookie) skips the form.
  useEffect(() => {
    if (status === "authenticated" && !isSubmitting) navigate("/reservations", { replace: true });
  }, [status, isSubmitting, navigate]);

  async function handleSubmit(e: SubmitEvent) {
    e.preventDefault();

    const newErrors: FormErrors = {};
    if (!email.trim()) newErrors.email = "هذا الحقل مطلوب";
    else if (!isValidEmail(email)) newErrors.email = "أدخل بريدًا إلكترونيًا صحيحًا";
    if (!password) newErrors.password = "هذا الحقل مطلوب";
    else if (!isValidPassword(password))
      newErrors.password = "يجب أن تتكون كلمة المرور من 8 أحرف على الأقل وتحتوي على حرف كبير وحرف صغير ورقم";

    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) return;

    if (!lock.acquire()) return;
    setIsSubmitting(true);
    try {
      await login(email, password, rememberMe);
      navigate("/reservations", {
        state: { toast: { type: "success", title: "تم تسجيل الدخول بنجاح!", description: "مرحبًا بعودتك." } },
      });
    } catch (error) {
      const badCredentials = error instanceof ApiError && error.status === 401;
      setToast({
        type: "error",
        title: badCredentials ? "بيانات الدخول غير صحيحة" : "تعذر تسجيل الدخول",
        description: badCredentials ? "البريد الإلكتروني أو كلمة المرور غير صحيحة." : describeError(error),
      });
    } finally {
      lock.release();
      setIsSubmitting(false);
    }
  }

  return (
    <div className={`min-h-screen flex items-center justify-center ${APP_BACKGROUND} px-4`}>
      <Toast toast={toast} onClose={() => setToast(null)} />
      <AuthHeader />

      <div className="w-full max-w-[260px]">
        <h1 className="text-2xl font-semibold text-brand-text text-center mb-6">تسجيل الدخول</h1>

        <form className="space-y-3" onSubmit={handleSubmit}>
          <div>
            <FieldShell className={`rounded-md px-3.5 py-1.5 ${isSubmitting ? "opacity-60" : ""}`} hasError={!!errors.email}>
              <label htmlFor="email" className="block text-[10px] font-semibold uppercase tracking-widest text-black">
                البريد الإلكتروني
              </label>
              <input
                id="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isSubmitting}
                className="w-full bg-transparent text-sm text-brand-text border-none outline-none p-0 mt-0.5 disabled:cursor-not-allowed"
              />
            </FieldShell>
            {errors.email && <p className="text-[10px] text-status-cancelled mt-1">{errors.email}</p>}
          </div>
          <PasswordField
            id="password"
            label="كلمة المرور"
            value={password}
            onChange={setPassword}
            error={errors.password}
            disabled={isSubmitting}
          />

          <button
            type="button"
            onClick={() => setRememberMe((v) => !v)}
            disabled={isSubmitting}
            className="flex items-center gap-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <span
              className={`flex items-center justify-center w-4 h-4 rounded shrink-0 border transition-colors ${
                rememberMe ? "bg-brand-primary border-brand-primary" : "bg-white border-brand-muted/40"
              }`}
            >
              {rememberMe && <CheckIcon width={11} height={11} className="text-white" />}
            </span>
            <span className="text-xs text-brand-text">تذكرني</span>
          </button>

          <AuthSubmitButton label="تسجيل الدخول" loadingLabel="جارٍ تسجيل الدخول…" isLoading={isSubmitting} />
        </form>

        <Link to="/forgot-password" className="block text-xs text-brand-primary hover:underline text-center mt-5">
          نسيت كلمة المرور؟
        </Link>
      </div>
    </div>
  );
}
