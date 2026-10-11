import { useEffect, useState, type SubmitEvent } from "react";
import { motion } from "motion/react";
import { Link } from "react-router-dom";
import { AuthHeader } from "../components/AuthHeader";
import { FieldShell } from "../components/FieldShell";
import { AuthSubmitButton } from "../components/AuthSubmitButton";
import { Toast, type ToastData } from "../components/Toast";
import { requestPasswordReset } from "../api/auth";
import { describeError } from "../api/client";
import { isValidEmail } from "../utils/validation";
import { APP_BACKGROUND } from "../utils/styles";
import { CheckIcon, ClockIcon, MailIcon } from "../components/icons";
import { useSingleFlight } from "../hooks/useSingleFlight";

const RESEND_SECONDS = 60;

function formatLifetime(minutes: number): string {
  if (minutes < 60) return `${minutes} دقيقة`;
  const hours = Math.round(minutes / 60);
  if (hours === 1) return "ساعة واحدة";
  if (hours === 2) return "ساعتين";
  return hours <= 10 ? `${hours} ساعات` : `${hours} ساعة`;
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const lock = useSingleFlight();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [expiresInMinutes, setExpiresInMinutes] = useState(60);
  const [toast, setToast] = useState<ToastData | null>(null);

  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  async function send(address: string) {
    if (!lock.acquire()) return;
    setIsSubmitting(true);
    try {
      setExpiresInMinutes(await requestPasswordReset(address));
      setSentTo(address);
      setCooldown(RESEND_SECONDS);
    } catch (err) {
      setToast({ type: "error", title: "تعذر إرسال الرابط", description: describeError(err) });
    } finally {
      lock.release();
      setIsSubmitting(false);
    }
  }

  async function handleSubmit(e: SubmitEvent) {
    e.preventDefault();

    if (!email.trim()) return setError("هذا الحقل مطلوب");
    if (!isValidEmail(email)) return setError("أدخل بريدًا إلكترونيًا صحيحًا");
    setError(null);
    await send(email.trim());
  }

  return (
    <div className={`min-h-screen flex items-center justify-center ${APP_BACKGROUND} px-4`}>
      <Toast toast={toast} onClose={() => setToast(null)} />
      <AuthHeader />

      <div className={`w-full ${sentTo ? "max-w-[360px]" : "max-w-[260px]"}`}>
        {sentTo ? (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="rounded-2xl border border-brand-muted/15 bg-white shadow-sm overflow-hidden"
          >
            <div className="px-6 pt-8 pb-6 text-center">
              <span className="relative flex items-center justify-center w-16 h-16 rounded-full bg-brand-soft text-brand-primary mx-auto">
                <MailIcon width={28} height={28} />
                <span className="absolute -bottom-0.5 -end-0.5 w-6 h-6 rounded-full bg-status-confirmed ring-4 ring-white flex items-center justify-center">
                  <CheckIcon width={12} height={12} className="text-white" />
                </span>
              </span>

              <h1 className="text-xl font-semibold text-brand-text mt-5">تحقق من بريدك الإلكتروني</h1>
              <p className="text-sm text-brand-muted mt-2">أرسلنا رابط إعادة تعيين كلمة المرور إلى</p>
              <p
                dir="ltr"
                className="mt-3 mx-auto max-w-full truncate rounded-lg bg-brand-soft/60 px-3 py-2 text-sm font-semibold text-brand-text"
              >
                {sentTo}
              </p>
            </div>

            <ul className="border-t border-brand-muted/10 px-6 py-4 space-y-3">
              <li className="flex items-center gap-3 text-xs text-brand-muted">
                <span className="flex items-center justify-center w-7 h-7 rounded-lg bg-brand-soft text-brand-primary shrink-0">
                  <ClockIcon width={14} height={14} />
                </span>
                الرابط صالح لمدة {formatLifetime(expiresInMinutes)} ويعمل لمرة واحدة فقط.
              </li>
              <li className="flex items-center gap-3 text-xs text-brand-muted">
                <span className="flex items-center justify-center w-7 h-7 rounded-lg bg-brand-soft text-brand-primary shrink-0">
                  <MailIcon width={14} height={14} />
                </span>
                لم تجد الرسالة؟ تحقق من مجلد البريد غير الهام.
              </li>
            </ul>

            <div className="border-t border-brand-muted/10 bg-brand-soft/30 px-6 py-4 flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={() => void send(sentTo)}
                disabled={isSubmitting || cooldown > 0}
                className="w-full rounded-lg border border-brand-muted/25 bg-white py-2.5 text-sm font-medium text-brand-text hover:bg-black/5 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
              >
                {isSubmitting ? "جارٍ الإرسال…" : cooldown > 0 ? `إعادة الإرسال بعد ${cooldown} ثانية` : "إعادة إرسال الرابط"}
              </button>
            </div>
          </motion.div>
        ) : (
          <>
            <h1 className="text-2xl font-semibold text-brand-text text-center mb-6">إعادة تعيين كلمة المرور</h1>

            <form className="space-y-3" onSubmit={handleSubmit}>
              <div>
                <FieldShell className={`rounded-md px-3.5 py-1.5 ${isSubmitting ? "opacity-60" : ""}`} hasError={!!error}>
                  <label htmlFor="email" className="block text-[10px] font-semibold uppercase tracking-widest text-black">
                    البريد الإلكتروني
                  </label>
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={isSubmitting}
                    autoComplete="email"
                    className="w-full bg-transparent text-sm text-brand-text border-none outline-none p-0 mt-0.5 disabled:cursor-not-allowed"
                  />
                </FieldShell>
                {error && <p className="text-[10px] text-status-cancelled mt-1">{error}</p>}
              </div>
              <AuthSubmitButton label="إرسال رابط إعادة التعيين" loadingLabel="جارٍ إرسال الرابط…" isLoading={isSubmitting} />
            </form>
          </>
        )}

        <Link to="/login" className="block text-xs text-brand-primary hover:underline text-center mt-5">
          العودة إلى تسجيل الدخول
        </Link>
      </div>
    </div>
  );
}
