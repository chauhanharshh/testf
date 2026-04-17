import { RouterProvider } from "react-router";
import { AuthProvider, useAuth } from "@shared/contexts/AuthContext";
import { PMSProvider } from "@shared/contexts/PMSContext";
import { Toaster } from "sonner";
import { rmsRouter } from "./RMSRoutes";
import { useEffect } from "react";

function RouterSelector() {
  const { loading } = useAuth();

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center font-inter bg-slate-50">
        <div className="w-10 h-10 border-4 border-[#C6A75E] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return <RouterProvider router={rmsRouter} />;
}

import { LayoutProvider } from "@shared/contexts/LayoutContext";
import { RestaurantSidebar } from "@shared/layouts/RestaurantSidebar";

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
        <LayoutProvider appType="restaurant" SidebarComponent={RestaurantSidebar}>
          <RouterSelector />
          <Toaster position="top-right" richColors />
        </LayoutProvider>
      </PMSProvider>
    </AuthProvider>
  );
}

export default App;
