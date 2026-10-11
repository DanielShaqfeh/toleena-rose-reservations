import { Navigate, Route, Routes } from "react-router-dom";
import { LoginPage } from "./pages/LoginPage";
import { AcceptInvitePage } from "./pages/AcceptInvitePage";
import { ForgotPasswordPage } from "./pages/ForgotPasswordPage";
import { ReservationsPage } from "./pages/ReservationsPage";
import { NewReservationPage } from "./pages/NewReservationPage";
import { FinishedReservationsPage } from "./pages/FinishedReservationsPage";
import { SettingsPage } from "./pages/SettingsPage";
import { AnalyticsPage } from "./pages/AnalyticsPage";
import { AuthProvider } from "./context/AuthContext";
import { RequireAuth } from "./components/RequireAuth";
import { AppData } from "./components/AppData";
import { RequirePermission } from "./components/RequirePermission";

function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/accept-invite/:token" element={<AcceptInvitePage />} />
        <Route path="/reset-password/:token" element={<AcceptInvitePage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route element={<RequireAuth />}>
          <Route element={<AppData />}>
            <Route path="/reservations" element={<ReservationsPage />} />
            <Route element={<RequirePermission permission="manageReservations" />}>
              <Route path="/reservations/new" element={<NewReservationPage />} />
            </Route>
            <Route element={<RequirePermission permission="viewFinished" />}>
              <Route path="/reservations/finished" element={<FinishedReservationsPage />} />
            </Route>
            <Route element={<RequirePermission permission="manageSettings" />}>
              <Route path="/settings" element={<SettingsPage />} />
            </Route>
            <Route element={<RequirePermission permission="viewAnalytics" />}>
              <Route path="/analytics" element={<AnalyticsPage />} />
            </Route>
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </AuthProvider>
  );
}

export default App;
