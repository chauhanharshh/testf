import { RouterProvider } from "react-router";
import { AuthProvider, useAuth } from "./shared/contexts/AuthContext";
import { PMSProvider } from "./shared/contexts/PMSContext";
import { Toaster } from "sonner";

// Import the three distinct routers
import { adminRouter } from "./admin/AdminRoutes";
import { pmsRouter } from "./pms/PMSRoutes";
import { rmsRouter } from "./rms/RMSRoutes";

function RouterSelector() {
  const { user, token, loading } = useAuth();

  // Show a clean loading state while checking auth
  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center font-inter bg-slate-50">
        <div className="w-10 h-10 border-4 border-[#C6A75E] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // If not logged in, any router can serve the Login page at "/"
  if (!token || !user) {
    return <RouterProvider router={pmsRouter} />;
  }

  const role = user.role?.toLowerCase();

  // ROUTER SELECTION LOGIC ("3 Apps")
  if (role === "admin" || role === "super_admin") {
    return <RouterProvider router={adminRouter} />;
  } else if (role === "restaurant_admin" || role === "restaurant_staff") {
    return <RouterProvider router={rmsRouter} />;
  } else {
    // Default to PMS for hotel managers and other hotel staff
    return <RouterProvider router={pmsRouter} />;
  }
}

import { useEffect } from "react";

function App() {
  useEffect(() => {
    const offset = new Date().getTimezoneOffset(); // IST = -330
    if (offset !== -330) {
      alert(
        "Warning: PC timezone is not set to IST (India Standard Time).\n" +
        "Booking dates may be incorrect.\n" +
        "Please update your system timezone."
      );
    }
  }, []);

  return (
    <AuthProvider>
      <PMSProvider>
        <RouterSelector />
        <Toaster position="top-right" richColors />
      </PMSProvider>
    </AuthProvider>
  );
}

export default App;
