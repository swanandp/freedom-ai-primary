import { useEffect, useState } from "react";

/**
 * Ensures loading states are shown for a minimum duration to prevent flashing.
 * Takes actual loading state and enforces a minimum display time for better UX,
 * preventing brief loading flickers when operations complete too quickly.
 * Uses timestamps to track elapsed time and delays hiding until minimum duration.
 *
 * @param isLoading - The actual loading state from your operation
 * @param minimumMs - Minimum time in milliseconds to show loading (default: 800ms)
 * @returns Boolean indicating whether loading should be displayed
 */
export const useMinimumLoadingTime = (
  isLoading: boolean,
  minimumMs: number = 800,
) => {
  const [showLoading, setShowLoading] = useState(isLoading);
  const [startTime] = useState(() => Date.now());

  useEffect(() => {
    if (!isLoading) {
      const elapsed = Date.now() - startTime;
      const remaining = minimumMs - elapsed;

      if (remaining > 0) {
        const timer = setTimeout(() => {
          setShowLoading(false);
        }, remaining);
        return () => clearTimeout(timer);
      } else {
        setShowLoading(false);
      }
    }
  }, [isLoading, minimumMs, startTime]);

  return showLoading;
};
