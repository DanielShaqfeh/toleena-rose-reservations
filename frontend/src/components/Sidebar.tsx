import { translations } from "../i18n/translations";
import { useLang } from "../i18n/LangContext";
import type { Role } from "../types/role";
import logo from "../assets/logo-white.png";
import { CalendarIcon, SettingsIcon, LogOutIcon } from "./icons";

interface SidebarProps {
  role: Role;
  open: boolean;
}

export function Sidebar({ role, open }: SidebarProps) {
  const { lang } = useLang();
  const t = translations[lang].sidebar;

  return (
    <aside
      className={`fixed inset-y-0 start-0 z-40 w-[260px] h-screen bg-brand-plum flex flex-col justify-between px-5 py-6 shrink-0 transition-transform duration-300 ${
        open ? "translate-x-0" : "max-md:-translate-x-full max-md:rtl:translate-x-full"
      }`}
    >
      <div>
        <img src={logo} alt="Toleena Rose" className="h-[52px] w-auto" />

        <nav className="mt-8 space-y-1">
          <a
            href="#"
            className="flex items-center gap-2.5 rounded-lg bg-brand-primary text-white -ms-3 ps-3 pe-3 py-2 text-sm font-medium"
          >
            <CalendarIcon width={18} height={18} />
            {t.reservationsNav}
            <span className="ms-auto w-1.5 h-1.5 rounded-full bg-white" />
          </a>
          {role === "admin" && (
            <a
              href="#"
              className="flex items-center gap-2.5 rounded-lg text-white/70 hover:bg-white/10 -ms-3 ps-3 pe-3 py-2 text-sm font-medium transition-colors"
            >
              <SettingsIcon width={18} height={18} />
              {t.settingsNav}
              <span className="ms-auto text-[9px] font-semibold uppercase tracking-wide bg-white/10 text-white/70 rounded-full px-2 py-0.5">
                {t.adminBadge}
              </span>
            </a>
          )}
        </nav>
      </div>

      <div>
        <div className="border-t border-white/10 pt-4 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-brand-primary text-white text-xs font-semibold flex items-center justify-center shrink-0">
            SA
          </div>
          <div className="min-w-0">
            <p className="text-white text-sm font-medium truncate">Sarah Ahmed</p>
            <p className="text-white/50 text-xs truncate">{t.role}</p>
          </div>
        </div>
        <button className="group flex items-center gap-2 text-status-cancelled text-sm font-medium mt-4">
          <span className="transition-transform duration-200 group-hover:translate-x-1 rtl:group-hover:-translate-x-1">
            <LogOutIcon width={16} height={16} className="rtl:-scale-x-100" />
          </span>
          {t.logout}
        </button>
      </div>
    </aside>
  );
}
