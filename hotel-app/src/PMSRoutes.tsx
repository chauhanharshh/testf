import { createHashRouter, createBrowserRouter, Navigate } from "react-router";
import { LoginPage } from "@shared/pages/LoginPage";
import { HotelDashboard } from "@shared/pages/HotelDashboard";
import { CheckIn } from "@shared/pages/CheckIn";
import { CheckOut } from "@shared/pages/CheckOut";
import { Reservations } from "@shared/pages/Reservations";
import { Bills } from "@shared/pages/Bills";
import { Invoices } from "@shared/pages/Invoices";
import { ModifyInvoices } from "@shared/pages/ModifyInvoices";
import { Expenses } from "@shared/pages/Expenses";
import { AdvancePayments } from "@shared/pages/AdvancePayments";
import { MiscCharges } from "@shared/pages/MiscCharges";
import { PaymentVouchers } from "@shared/pages/PaymentVouchers";
import HotelDayClosing from "@shared/pages/HotelDayClosing";
import { Reports } from "@shared/pages/Reports";
import { Settings } from "@shared/pages/Settings";
import { GstSummaryReport } from "@shared/pages/gst/GstSummaryReport";
import { RoomGstReport } from "@shared/pages/gst/RoomGstReport";
import { MiscGstReport } from "@shared/pages/gst/MiscGstReport";
import { InvoiceWiseGstReport } from "@shared/pages/gst/InvoiceWiseGstReport";
import { SacHsnReport } from "@shared/pages/gst/SacHsnReport";
import { BookingsPage } from "@shared/pages/BookingsPage";
import { GuestsPage } from "@shared/pages/GuestsPage";
import { LicenseActivation } from "@shared/pages/LicenseActivation";
import { BillSettlement } from "@shared/pages/BillSettlement";
import { lazy, Suspense } from "react";

const RoomManagement = lazy(() => import("@shared/pages/RoomManagement").then(m => ({ default: m.RoomManagement })));

const withSuspense = (Component: any) => (props: any) => (
  <Suspense fallback={<div className="flex items-center justify-center p-8"><div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div></div>}>
    <Component {...props} />
  </Suspense>
);

const SuspendedRoomManagement = withSuspense(RoomManagement);

const routes = [
  { path: "/", element: <LoginPage defaultHome="/hotel/dashboard" /> },
  { path: "/login", element: <Navigate to="/" replace /> },
  { path: "/hotel", element: <Navigate to="/hotel/dashboard" replace /> },
  { path: "/hotel/dashboard", Component: HotelDashboard },
  { path: "/hotel/check-in", Component: CheckIn },
  { path: "/hotel/checkout", Component: CheckOut },
  { path: "/hotel/reservations", Component: Reservations },
  { path: "/hotel/bills", Component: Bills },
  { path: "/hotel/invoices", Component: Invoices },
  { path: "/hotel/invoices/modify", Component: ModifyInvoices },
  { path: "/hotel/expenses", Component: Expenses },
  { path: "/hotel/advances", Component: AdvancePayments },
  { path: "/hotel/misc-charges", Component: MiscCharges },
  { path: "/hotel/vouchers", Component: PaymentVouchers },
  { path: "/hotel/day-closing", Component: HotelDayClosing },
  { path: "/hotel/rooms", Component: SuspendedRoomManagement },
  { path: "/hotel/bookings", Component: BookingsPage },
  { path: "/hotel/guests", Component: GuestsPage },
  { path: "/hotel/reports", Component: Reports },
  { path: "/hotel/settings", Component: Settings },
  { path: "/hotel/settle/:id", Component: BillSettlement },
  
  // GST Reports
  { path: "/hotel/gst/summary", Component: GstSummaryReport },
  { path: "/hotel/gst/room", Component: RoomGstReport },
  { path: "/hotel/gst/misc", Component: MiscGstReport },
  { path: "/hotel/gst/invoice-wise", Component: InvoiceWiseGstReport },
  { path: "/hotel/gst/sac-hsn", Component: SacHsnReport },
  { path: "/hotel/restaurant/rooms", element: <Navigate to="/hotel/dashboard" replace /> },
  { path: "/hotel/restaurant/pos", element: <Navigate to="/hotel/dashboard" replace /> },
  { path: "/activate-license", Component: LicenseActivation },
  { path: "*", element: <Navigate to="/" replace /> },
];

// Fallback for isTauri if not available
const isTauri = () => {
    try {
        return !!(window as any).__TAURI__;
    } catch {
        return false;
    }
};

const isDesktopRuntime = typeof window !== "undefined" && isTauri();
export const pmsRouter = isDesktopRuntime ? createHashRouter(routes) : createBrowserRouter(routes);
