import { useState } from "react";
import { AppLayout } from "../components/AppLayout";
import { Toast, type ToastData } from "../components/Toast";
import { SegmentedToggle, type SegmentedToggleTab } from "../components/SegmentedToggle";
import { SettingsPricingPanel } from "../components/SettingsPricingPanel";
import { SettingsStaffPanel } from "../components/SettingsStaffPanel";
import { DollarIcon, UsersIcon } from "../components/icons";

type SettingsTab = "pricing" | "staff";

export function SettingsPage() {
  const [tab, setTab] = useState<SettingsTab>("pricing");
  const [toast, setToast] = useState<ToastData | null>(null);

  const tabs: SegmentedToggleTab<SettingsTab>[] = [
    { key: "pricing", label: "الأسعار والخصومات", icon: <DollarIcon width={14} height={14} /> },
    { key: "staff", label: "الموظفون والصلاحيات", icon: <UsersIcon width={14} height={14} /> },
  ];

  function showToast(description: string) {
    setToast({ type: "success", title: "تم الحفظ بنجاح!", description });
  }

  function showError(description: string) {
    setToast({ type: "error", title: "تعذر إتمام العملية", description });
  }

  return (
    <AppLayout>
      <Toast toast={toast} onClose={() => setToast(null)} />

      <div className="px-6 md:px-8 pb-6">
        <h1 className="text-lg sm:text-2xl font-semibold text-brand-text">الإعدادات</h1>
        <p className="text-sm text-brand-muted mt-1">إدارة الأسعار والموظفين.</p>
      </div>

      <div className="border-b border-brand-muted/25" />

      <div className="px-6 md:px-8 mt-6">
        <SegmentedToggle
          tabs={tabs}
          value={tab}
          onChange={setTab}
          layoutId="settingsTabIndicator"
          className="w-max max-w-full overflow-x-auto no-scrollbar"
        />

        <div className="mt-5">
          {tab === "pricing" && <SettingsPricingPanel onSaved={() => showToast("تم حفظ الأسعار والخصم الموسمي.")} onError={showError} />}
          {tab === "staff" && <SettingsStaffPanel onAction={showToast} onError={showError} />}
        </div>
      </div>
    </AppLayout>
  );
}
