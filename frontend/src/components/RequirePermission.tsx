import { Navigate, Outlet } from "react-router-dom";
import { useCurrentUser } from "../context/AuthContext";
import { permissionsFor, type Permissions } from "../utils/permissions";

/** Sends users without the given permission back to the current reservations page. */
export function RequirePermission({ permission }: { permission: keyof Permissions }) {
  const { role } = useCurrentUser();
  if (!permissionsFor(role)[permission]) return <Navigate to="/reservations" replace />;
  return <Outlet />;
}
