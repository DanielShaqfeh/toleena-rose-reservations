import { useState, type ReactNode } from "react";
import { Sidebar } from "./Sidebar";
import { HamburgerButton } from "./HamburgerButton";
import { APP_BACKGROUND } from "../utils/styles";
import { useCurrentUser } from "../context/AuthContext";

interface AppLayoutProps {
  children: ReactNode;
}

// Shared shell (sidebar + hamburger toggle + background) used by every
// signed-in page, so the sidebar stays put and only the page content inside
// <main> changes when navigating between routes.
export function AppLayout({ children }: AppLayoutProps) {
  const { role } = useCurrentUser();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className={`flex min-h-screen overflow-x-hidden ${APP_BACKGROUND}`}>
      <HamburgerButton open={sidebarOpen} onToggle={() => setSidebarOpen((v) => !v)} />

      {sidebarOpen && (
        <div onClick={() => setSidebarOpen(false)} className="fixed inset-0 z-30 bg-black/40 md:hidden" />
      )}

      <Sidebar role={role} open={sidebarOpen} />

      <main className="flex-1 min-w-0 md:ms-[260px] pt-4 md:pt-8 pb-8">{children}</main>
    </div>
  );
}
