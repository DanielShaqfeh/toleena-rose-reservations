import { useState, type SubmitEvent } from "react";
import { Link } from "react-router-dom";
import { AuthHeader } from "../components/AuthHeader";
import { translations } from "../i18n/translations";
import { useLang } from "../i18n/LangContext";
import { isValidEmail, isValidPassword } from "../utils/validation";
import { fieldWrapperClass, APP_BACKGROUND } from "../utils/styles";
import { ArrowRightIcon } from "../components/icons";

interface FormErrors {
  email?: string;
  password?: string;
}

export function LoginPage() {
  const { lang } = useLang();
  const t = translations[lang].login;
  const tv = translations[lang].validation;
  const dir = lang === "ar" ? "rtl" : "ltr";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});

  function handleSubmit(e: SubmitEvent) {
    e.preventDefault();

    const newErrors: FormErrors = {};
    if (!email.trim()) newErrors.email = tv.required;
    else if (!isValidEmail(email)) newErrors.email = tv.invalidEmail;
    if (!password) newErrors.password = tv.required;
    else if (!isValidPassword(password)) newErrors.password = tv.passwordRules;

    setErrors(newErrors);
  }

  return (
    <div
      dir={dir}
      className={`min-h-screen flex items-center justify-center ${APP_BACKGROUND} px-4`}
    >
      <AuthHeader />

      <div className="w-full max-w-[260px]">
        <h1 className="text-2xl font-semibold text-brand-text text-center mb-6">{t.title}</h1>

        <form className="space-y-3" onSubmit={handleSubmit}>
          <div>
            <div className={fieldWrapperClass(!!errors.email)}>
              <label
                htmlFor="email"
                className="block text-[10px] font-semibold uppercase tracking-widest text-black"
              >
                {t.email}
              </label>
              <input
                id="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-transparent text-sm text-brand-text border-none outline-none p-0 mt-0.5"
                autoFocus
              />
            </div>
            {errors.email && <p className="text-[10px] text-status-cancelled mt-1">{errors.email}</p>}
          </div>
          <div>
            <div className={fieldWrapperClass(!!errors.password)}>
              <label
                htmlFor="password"
                className="block text-[10px] font-semibold uppercase tracking-widest text-black"
              >
                {t.password}
              </label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-transparent text-sm text-brand-text border-none outline-none p-0 mt-0.5"
              />
            </div>
            {errors.password && <p className="text-[10px] text-status-cancelled mt-1">{errors.password}</p>}
          </div>
          <button
            type="submit"
            className="group w-full flex items-center justify-center gap-2 bg-brand-primary text-white font-medium rounded-lg py-2.5 text-sm !mt-5"
          >
            <ArrowRightIcon
              className="w-0 opacity-0 -translate-x-2 rtl:translate-x-2 group-hover:w-3.5 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-200 shrink-0 rtl:rotate-180"
              width={14}
              height={14}
            />
            {t.signIn}
          </button>
        </form>

        <Link to="/forgot-password" className="block text-xs text-brand-primary hover:underline text-center mt-5">
          {t.forgotPassword}
        </Link>

        <p className="text-xs text-center mt-2 space-x-1 rtl:space-x-reverse">
          <span className="text-brand-muted">{t.noAccountPrefix}</span>{" "}
          <Link to="/signup" className="text-brand-primary hover:underline">
            {t.noAccountLink}
          </Link>
        </p>
      </div>
    </div>
  );
}
