import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function RequireAuth({ adminOnly = false }) {
  const { user, auth } = useAuth();
  if (!auth?.access) return <Navigate to="/login" replace />;
  if (adminOnly && user && !user.is_admin) return <Navigate to="/" replace />;
  return <Outlet />;
}
