import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { PropsWithChildren } from "react";
import { MemoryRouter } from "react-router";
import { ThemeProvider } from "./theme-provider";
import { ErrorBoundary } from "react-error-boundary";
import { ErrorFallback } from "@/frontend/components/error-fallback";
import { Toaster } from "@frontend/components/ui/sonner";
import { OpenFeatureProvider } from "@openfeature/react-sdk";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
    },
  },
});

const Providers = ({ children }: PropsWithChildren) => {
  return (
    <ErrorBoundary FallbackComponent={ErrorFallback}>
      <MemoryRouter>
        {/* TODO: convert default theme to "system" once we add dark mode support */}
        <ThemeProvider defaultTheme="light">
          <QueryClientProvider client={queryClient}>
            <OpenFeatureProvider>
              {children}
              <Toaster position="top-center" richColors />
            </OpenFeatureProvider>
          </QueryClientProvider>
        </ThemeProvider>
      </MemoryRouter>
    </ErrorBoundary>
  );
};

export default Providers;
