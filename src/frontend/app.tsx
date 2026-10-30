import { Route, Routes, useLocation } from "react-router";

import Providers from "@frontend/navigation/providers";
import Home from "@frontend/pages/home";
import Login from "@frontend/pages/login";

import ProtectedRoute from "@frontend/navigation/protected-route";
import { superTokensAppInit } from "@frontend/config/supertokens";
import { useEffect, useState } from "react";
import { AnimatedFullScreenLoader } from "@frontend/components/animated-full-screen-loader";
import { useAuthGuard } from "@frontend/hooks/auth/useAuthGuard";
import { useMinimumLoadingTime } from "@frontend/hooks/utils/useMinimumLoadingTime";
import EmailLogin from "./pages/email-login";

// Initialize SuperTokens
superTokensAppInit();

const AppContent = () => {
  const { isLoading } = useAuthGuard();
  // using minimum loading time to avoid flickering
  const showLoading = useMinimumLoadingTime(isLoading, 500);
  const location = useLocation();

  console.log("[AppContent] location:", location);

  return (
    <>
      <AnimatedFullScreenLoader
        title="Verifying authentication..."
        show={showLoading}
      />

      {!showLoading && (
        <Routes>
          <Route path="/" element={<Login />} />
          <Route path="/email-login" element={<EmailLogin />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/home/*" element={<Home />} />
          </Route>
        </Routes>
      )}
    </>
  );
};

const App = () => {
  const [isOfficeReady, setIsOfficeReady] = useState(false);
  useEffect(() => {
    // Check if Office is available and initialize
    if (typeof (window as any).Office !== "undefined") {
      (window as any).Office.onReady((info: any) => {
        setIsOfficeReady(true);

        // Use Office.js platform detection for reliable Windows detection
        if (info?.platform) {
          const isWindows = info.platform === Office.PlatformType.PC;
          if (isWindows) {
            document.documentElement.classList.add("windows");
          }
        }
      });
    } else {
      // If Office is not available (e.g., in development), show app immediately
      console.warn("⚠️ Office API not available, loading app anyway");
      setIsOfficeReady(true);
    }
  }, []);

  if (!isOfficeReady) {
    return (
      <AnimatedFullScreenLoader
        title="Loading Freedom AI Add-in..."
        show={true}
      />
    );
  }

  return (
    <Providers>
      <AppContent />
    </Providers>
  );
};

export default App;
