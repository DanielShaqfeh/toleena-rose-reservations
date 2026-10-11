import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { APP_BACKGROUND } from "../utils/styles";

export function RequireAuth() {
  const { status } = useAuth();

  if (status === "loading") {
    return (
      <div className={`min-h-screen flex items-center justify-center ${APP_BACKGROUND}`}>
        <p className="text-sm text-brand-muted">جارٍ التحميل…</p>
      </div>
    );
  }
  if (status === "anonymous") return <Navigate to="/login" replace />;
  return <Outlet />;
}
