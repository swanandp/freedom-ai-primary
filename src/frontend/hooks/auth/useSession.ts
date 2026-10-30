import { useQuery, useQueryClient } from "@tanstack/react-query";
import Session from "supertokens-web-js/recipe/session";

export const sessionQueryKey = ["session"];

/**
 * Hook to check authentication session status using TanStack Query.
 * Provides centralized session state management with automatic caching.
 *
 * @returns Query result with authentication state and loading status
 * @returns returns.data - Whether the user has a valid session
 * @returns returns.isLoading - Whether the session check is in progress
 * @returns returns.error - Any error that occurred during session check
 * @returns returns.refetch - Function to manually refetch session status
 * @returns returns.invalidate - Function to invalidate and clear session cache
 */
export const useSession = () => {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: sessionQueryKey,
    queryFn: async () => {
      try {
        return await Session.doesSessionExist();
      } catch (error) {
        console.error("[useSession] Session check failed:", error);
        return false;
      }
    },
  });

  const invalidateSession = () => {
    queryClient.invalidateQueries({ queryKey: sessionQueryKey });
  };

  return {
    ...query,
    invalidateSession,
  };
};
