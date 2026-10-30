import { Navigate, Outlet } from "react-router";
import { useSession } from "@frontend/hooks/auth/useSession";

interface ProtectedRouteProps {
  redirectPath?: string;
  children?: React.ReactNode;
}

/**
 * A route wrapper that protects content behind authentication.
 * Uses centralized session state management via TanStack Query.
 * Renders children or nested routes (via Outlet) when authenticated.
 * Shows nothing during session validation to prevent flash of content.
 *
 * @param redirectPath - Path to redirect unauthenticated users (default: "/")
 * @param children - Optional child components to render when authenticated
 * @returns Navigate component for redirect, children, Outlet for nested routes, or null during loading
 */
const ProtectedRoute = ({
  redirectPath = "/",
  children,
}: ProtectedRouteProps) => {
  const { data: isAuthenticated, isLoading } = useSession();

  // Still loading
  if (isLoading) {
    return null; // or a small loading indicator
  }

  if (!isAuthenticated) {
    return <Navigate to={redirectPath} replace />;
  }

  return children ? <>{children}</> : <Outlet />;
};

export default ProtectedRoute;
