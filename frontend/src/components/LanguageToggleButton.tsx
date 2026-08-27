import { translations } from "../i18n/translations";
import { useLang } from "../i18n/LangContext";

interface LanguageToggleButtonProps {
  className?: string;
}

export function LanguageToggleButton({ className }: LanguageToggleButtonProps) {
  const { lang, toggleLang } = useLang();
  const label = translations[lang].common.langToggle;

  return (
    <button
      onClick={toggleLang}
      className={
        className ?? "text-sm font-medium px-3 py-1.5 rounded-md text-brand-text hover:bg-white/40 transition-colors"
      }
    >
      {label}
    </button>
  );
}
