import { Link, useLocation, useNavigate } from "react-router-dom";
import { useCurrentUser, useAuth } from "../context/AuthContext";
import { permissionsFor } from "../utils/permissions";
import type { Role } from "../types/role";
import logo from "../assets/logo-white.png";
import type { ReactNode } from "react";
import { CalendarIcon, CheckIcon, SettingsIcon, LogOutIcon, BarChartIcon, PlusIcon } from "./icons";
import { useSingleFlight } from "../hooks/useSingleFlight";

interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
  badge?: string;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

interface SidebarProps {
  role: Role;
  open: boolean;
}

const ROLE_TITLES: Record<Role, string> = { admin: "مسؤول النظام", staff: "موظف", viewer: "مشاهد فقط" };

export function Sidebar({ role, open }: SidebarProps) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const user = useCurrentUser();
  const can = permissionsFor(role);
  const { logout } = useAuth();
  const lock = useSingleFlight();

  async function handleLogout() {
    if (!lock.acquire()) return;
    try {
      await logout();
      navigate("/login", { replace: true });
    } finally {
      lock.release();
    }
  }

  const sections: NavSection[] = [
    {
      title: "نظرة عامة",
      items: [
        { to: "/reservations", label: "الحجوزات الحالية", icon: <CalendarIcon width={18} height={18} /> },
        ...(can.viewFinished ? [{ to: "/reservations/finished", label: "الحجوزات المنتهية", icon: <CheckIcon width={18} height={18} /> }] : []),
        ...(can.viewAnalytics ? [{ to: "/analytics", label: "التحليلات", icon: <BarChartIcon width={18} height={18} /> }] : []),
      ],
    },
    {
      title: "الإدارة",
      items: [
        ...(can.manageReservations ? [{ to: "/reservations/new", label: "حجز جديد", icon: <PlusIcon width={18} height={18} /> }] : []),
        ...(can.manageSettings
          ? [{ to: "/settings", label: "الإعدادات", icon: <SettingsIcon width={18} height={18} />, badge: "مسؤول" }]
          : []),
      ],
    },
  ].filter((section) => section.items.length > 0);

  return (
    <aside
      className={`fixed inset-y-0 start-0 z-40 w-[260px] h-screen bg-brand-plum flex flex-col justify-between px-5 py-6 shrink-0 transition-transform duration-300 ${
        open ? "translate-x-0" : "max-md:-translate-x-full max-md:rtl:translate-x-full"
      }`}
    >
      <div>
        <img src={logo} alt="Toleena Rose" className="h-[52px] w-auto" />

        <nav className="mt-8 space-y-6">
          {sections.map((section) => (
            <div key={section.title}>
              <p className="text-[11px] font-semibold text-white/40 mb-2 px-0.5">{section.title}</p>
              <div className="space-y-1">
                {section.items.map((item) => {
                  const active = pathname === item.to;
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      className={`flex items-center gap-2.5 rounded-lg -ms-3 ps-3 pe-3 py-2 text-sm font-medium transition-colors ${
                        active ? "bg-brand-primary text-white" : "text-white/70 hover:bg-white/10"
                      }`}
                    >
                      {item.icon}
                      {item.label}
                      {item.badge ? (
                        <span
                          className={`ms-auto text-[9px] font-semibold uppercase tracking-wide rounded-full px-2 py-0.5 ${
                            active ? "bg-white/20 text-white" : "bg-white/10 text-white/70"
                          }`}
                        >
                          {item.badge}
                        </span>
                      ) : (
                        active && <span className="ms-auto w-1.5 h-1.5 rounded-full bg-white" />
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      <div>
        <div className="border-t border-white/10 pt-4 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-brand-primary text-white text-xs font-semibold flex items-center justify-center shrink-0">
            {user.name.slice(0, 2)}
          </div>
          <div className="min-w-0">
            <p className="text-white text-sm font-medium truncate">{user.name}</p>
            <p className="text-white/50 text-xs truncate">{ROLE_TITLES[role]}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void handleLogout()}
          className="flex items-center gap-2 rounded-lg text-status-cancelled hover:bg-white/10 -ms-3 ps-3 pe-3 py-2 text-sm font-medium mt-4 transition-colors">
          <LogOutIcon width={16} height={16} />
          تسجيل الخروج
        </button>
      </div>
    </aside>
  );
}
