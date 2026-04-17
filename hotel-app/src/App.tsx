import { RouterProvider } from "react-router";
import { AuthProvider, useAuth } from "@shared/contexts/AuthContext";
import { PMSProvider } from "@shared/contexts/PMSContext";
import { Toaster } from "sonner";
import { pmsRouter } from "./PMSRoutes";
import { useEffect } from "react";

function RouterSelector() {
  const { user, token, loading } = useAuth();

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center font-inter bg-slate-50">
        <div className="w-10 h-10 border-4 border-[#C6A75E] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Any user can access the router (login page is inside pmsRouter at "/")
  return <RouterProvider router={pmsRouter} />;
}

import { LayoutProvider } from "@shared/contexts/LayoutContext";
import { HotelSidebar } from "@shared/layouts/HotelSidebar";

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
        <LayoutProvider appType="hotel" SidebarComponent={HotelSidebar}>
          <RouterSelector />
          <Toaster position="top-right" richColors />
        </LayoutProvider>
      </PMSProvider>
    </AuthProvider>
  );
}

export default App;
