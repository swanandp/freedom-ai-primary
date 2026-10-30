import { useEffect } from "react";
import { useNavigate, useLocation } from "react-router";
import { useSession } from "./useSession";

/**
 * Authentication guard hook that manages route protection and redirects.
 * Uses centralized session state management via TanStack Query.
 * Automatically redirects users based on authentication status and current route.
 * Also refetches session data on window focus for freshness.
 *
 * @returns Object containing authentication state and loading status
 * @returns returns.isAuthenticated - Whether the user has a valid session
 * @returns returns.isLoading - Whether the session check is in progress
 */
export const useAuthGuard = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { data: isAuthenticated, isLoading, refetch } = useSession();

  // Handle route redirects based on authentication state
  useEffect(() => {
    if (isLoading) return; // Wait for session check to complete

    const isOnLoginPage = location.pathname === "/";
    const isOnProtectedRoute = location.pathname.startsWith("/home");

    if (isAuthenticated && isOnLoginPage) {
      // User is logged in but on login page, redirect to home
      navigate("/home/assistant/conversations/new", { replace: true });
    } else if (!isAuthenticated && isOnProtectedRoute) {
      // User is not logged in but on protected route, redirect to login
      navigate("/", { replace: true });
    }
  }, [isAuthenticated, isLoading, location.pathname, navigate]);

  // Refetch session on window focus to catch sign outs from other tabs
  useEffect(() => {
    const handleWindowFocus = () => {
      refetch();
    };

    window.addEventListener("focus", handleWindowFocus);
    return () => {
      window.removeEventListener("focus", handleWindowFocus);
    };
  }, [refetch]);

  return {
    isAuthenticated: isAuthenticated ?? false,
    isLoading,
  };
};
