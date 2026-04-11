import { createBrowserRouter, createHashRouter, useRouteError, isRouteErrorResponse, Navigate } from "react-router";
import { lazy, Suspense } from "react";
import { useAuth } from "../shared/contexts/AuthContext";

// ── ERROR BOUNDARY ─────────────────────────────────────────────────────────
function ErrorBoundary() {
  const error = useRouteError();
  console.error("Router Error:", error);

  let errorMessage = "An unexpected error occurred.";
  let errorStatus = 500;

  if (isRouteErrorResponse(error)) {
    errorStatus = error.status;
    if (error.status === 404) {
      errorMessage = "The page you are looking for does not exist.";
    } else {
      errorMessage = error.statusText || error.data;
    }
  } else if (error instanceof Error) {
    errorMessage = error.message;
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-slate-50 text-slate-900 p-4 font-inter">
      <div className="max-w-md w-full bg-white rounded-xl shadow-lg border border-slate-200 p-8 text-center space-y-6">
        <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4">
          <span className="text-2xl font-black">{errorStatus}</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight">Oops! Something went wrong.</h1>
        <p className="text-slate-500 text-sm leading-relaxed">{errorMessage}</p>
        <button
          onClick={() => window.location.href = '/'}
          className="px-6 py-2.5 bg-[#C6A75E] hover:bg-[#b09350] text-white rounded-lg font-semibold transition-colors shadow-sm w-full"
        >
          Return to Dashboard
        </button>
      </div>
    </div>
  );
}

import { LoginPage } from "../shared/pages/LoginPage";
import { AdminDashboard } from "../shared/pages/AdminDashboard";
import { HotelDashboard } from "../shared/pages/HotelDashboard";
import { CheckIn } from "../shared/pages/CheckIn";
import { CheckOut } from "../shared/pages/CheckOut";
import { Reservations } from "../shared/pages/Reservations";
import { RestaurantPOS } from "../shared/pages/RestaurantPOS";
import { Reports } from "../shared/pages/Reports";
import { UserManagement } from "../shared/pages/UserManagement";
import { SuperAdminPanel } from "../shared/pages/SuperAdminPanel";
import { Bills } from "../shared/pages/Bills";
import { Invoices } from "../shared/pages/Invoices";
import { Expenses } from "../shared/pages/Expenses";
import { AdvancePayments } from "../shared/pages/AdvancePayments";
import { MiscCharges } from "../shared/pages/MiscCharges";
import { PaymentVouchers } from "../shared/pages/PaymentVouchers";
import { HotelManagement } from "../shared/pages/HotelManagement";
import HotelDayClosing from "../shared/pages/HotelDayClosing";
import { Settings } from "../shared/pages/Settings";
import { StewardManagement } from "../shared/pages/StewardManagement";
import { ServiceChargeReport } from "../shared/pages/ServiceChargeReport";
import { ModifyInvoices } from "../shared/pages/ModifyInvoices";
import RestaurantDayClosing from "../shared/pages/RestaurantDayClosing";

// ── GST REPORT PAGES ───────────────────────────────────────────────────────
import { GstSummaryReport } from "../shared/pages/gst/GstSummaryReport";
import { RoomGstReport } from "../shared/pages/gst/RoomGstReport";
import { RestaurantGstReport } from "../shared/pages/gst/RestaurantGstReport";
import { MiscGstReport } from "../shared/pages/gst/MiscGstReport";
import { InvoiceWiseGstReport } from "../shared/pages/gst/InvoiceWiseGstReport";
import { SacHsnReport } from "../shared/pages/gst/SacHsnReport";

// ── NEW ADMIN MODULE PAGES ─────────────────────────────────────────────────
import { TodaysView } from "../shared/pages/TodaysView";
import { CheckInRecordsPage } from "../shared/pages/CheckInRecordsPage";
import { BookingsPage } from "../shared/pages/BookingsPage";
import { GuestsPage } from "../shared/pages/GuestsPage";
import { CompaniesPage } from "../shared/pages/CompaniesPage";
import { VendorsPage } from "../shared/pages/VendorsPage";
import { LiabilitiesPage } from "../shared/pages/LiabilitiesPage";
import { RoomBlockingPage } from "../shared/pages/RoomBlockingPage";
import { PettyCashPage } from "../shared/pages/PettyCashPage";
import { SystemPage } from "../shared/pages/SystemPage";
import { AppearanceSettings } from "../shared/pages/AppearanceSettings";
import { BrandingSettingsPage } from "../shared/pages/BrandingSettingsPage";
import { LicenseManagement } from "../shared/pages/LicenseManagement";
import { LicenseActivation } from "../shared/pages/LicenseActivation";
import { BillSettlement } from "../shared/pages/BillSettlement";

const RestaurantMenu = lazy(() => import("../shared/pages/RestaurantMenu").then(m => ({ default: m.RestaurantMenu })));
const RestaurantInvoices = lazy(() => import("../shared/pages/RestaurantInvoices"));
const EditRestaurantInvoice = lazy(() => import("../shared/pages/EditRestaurantInvoice"));
const RestaurantKOTs = lazy(() => import("../shared/pages/RestaurantKOTs"));
const EditRestaurantKOT = lazy(() => import("../shared/pages/EditRestaurantKOT"));
const RoomKOTWall = lazy(() => import("../shared/pages/RoomKOTWall"));
const RoomManagement = lazy(() => import("../shared/pages/RoomManagement").then(m => ({ default: m.RoomManagement })));
const RestaurantRoomSelector = lazy(() => import("../shared/pages/RestaurantRoomSelector").then(m => ({ default: m.RestaurantRoomSelector })));
const RestaurantSalesReport = lazy(() => import("../shared/pages/RestaurantSalesReport") as any);
const AdminEditRestaurantInvoices = lazy(() => import("../shared/pages/AdminEditRestaurantInvoices"));
const RestaurantTableManagement = lazy(() => import("../shared/pages/RestaurantTableManagement").then(m => ({ default: m.default })));

const withSuspense = (Component: any) => (props: any) => (
  <Suspense fallback={<div className="flex items-center justify-center p-8"><div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div></div>}>
    <Component {...props} />
  </Suspense>
);

const SuspendedRestaurantMenu = withSuspense(RestaurantMenu);
const SuspendedRestaurantInvoices = withSuspense(RestaurantInvoices);
const SuspendedEditRestaurantInvoice = withSuspense(EditRestaurantInvoice);
const SuspendedRestaurantKOTs = withSuspense(RestaurantKOTs);
const SuspendedEditRestaurantKOT = withSuspense(EditRestaurantKOT);
const SuspendedRoomKOTWall = withSuspense(RoomKOTWall);
const SuspendedRoomManagement = withSuspense(RoomManagement);
const SuspendedRestaurantRoomSelector = withSuspense(RestaurantRoomSelector);
const SuspendedRestaurantTableManagement = withSuspense(RestaurantTableManagement);
const SuspendedRestaurantSalesReport = withSuspense(RestaurantSalesReport);
const SuspendedAdminEditRestaurantInvoices = withSuspense(AdminEditRestaurantInvoices);

function ProtectedLicenseRoute({ children }: { children: any }) {
  const { user, token, loading } = useAuth();
  if (loading) return <div className="h-full flex items-center justify-center"><div className="w-8 h-8 border-4 border-[#C6A75E] border-t-transparent rounded-full animate-spin" /></div>;
  if (!token || !user) return <Navigate to="/" replace />;
  if (user?.role !== 'admin') return <Navigate to="/hotel/dashboard" />;
  return children;
}

function RestaurantProtectedRoute({ children }: { children: any }) {
  const { user } = useAuth();
  const restaurantEnabled = JSON.parse(localStorage.getItem("restaurantEnabled") ?? "true");
  const isAdmin = user?.role === "admin" || user?.role === "super_admin";
  const isRestaurantOnly = user?.role === "restaurant_staff" || user?.role === "restaurant_admin";
  if (!restaurantEnabled && !isRestaurantOnly && !isAdmin) {
    const fallbackPath = isAdmin ? "/admin/dashboard" : "/hotel/dashboard";
    return <Navigate to={fallbackPath} replace />;
  }
  return children;
}

const routes = [
  { path: "/", Component: LoginPage, errorElement: <ErrorBoundary /> },
  { path: "/login", element: <Navigate to="/" replace /> },
  { path: "/superadmin", Component: SuperAdminPanel, errorElement: <ErrorBoundary /> },
  { path: "/superadmin/licenses", Component: LicenseManagement, errorElement: <ErrorBoundary /> },
  { path: "/activate-license", element: <ProtectedLicenseRoute><LicenseActivation /></ProtectedLicenseRoute>, errorElement: <ErrorBoundary /> },

  // ADMIN ROUTES
  { path: "/admin", element: <Navigate to="/admin/dashboard" replace /> },
  { path: "/admin/dashboard", Component: AdminDashboard, errorElement: <ErrorBoundary /> },
  { path: "/admin/hotels", Component: HotelManagement },
  { path: "/admin/users", Component: UserManagement },
  { path: "/admin/reports", Component: Reports },
  { path: "/admin/settings", Component: Settings },
  { path: "/admin/bills", Component: Bills },
  { path: "/admin/invoices", Component: Invoices },
  { path: "/admin/invoices/pending", Component: Invoices },
  { path: "/admin/invoices/modify", Component: ModifyInvoices },
  { path: "/admin/expenses", Component: Expenses },
  { path: "/admin/advances", Component: AdvancePayments },
  { path: "/admin/misc-charges", Component: MiscCharges },
  { path: "/admin/vouchers", Component: PaymentVouchers },
  { path: "/admin/reservations", Component: Reservations },
  { path: "/admin/check-in", Component: CheckIn },
  { path: "/admin/checkout", Component: CheckOut },
  { path: "/admin/rooms", Component: SuspendedRoomManagement },
  { path: "/admin/hotel-day-closing", Component: HotelDayClosing },
  { path: "/admin/settle/:id", Component: BillSettlement },

  // Restaurant
  { path: "/admin/restaurant/rooms", element: <RestaurantProtectedRoute><SuspendedRestaurantRoomSelector /></RestaurantProtectedRoute> },
  { path: "/admin/restaurant/pos", element: <RestaurantProtectedRoute><RestaurantPOS /></RestaurantProtectedRoute> },
  { path: "/admin/restaurant/invoices", element: <RestaurantProtectedRoute><SuspendedRestaurantInvoices /></RestaurantProtectedRoute> },
  { path: "/admin/restaurant/invoices/edit", element: <RestaurantProtectedRoute><SuspendedAdminEditRestaurantInvoices /></RestaurantProtectedRoute> },
  { path: "/admin/restaurant/invoices/:id/edit", element: <RestaurantProtectedRoute><SuspendedEditRestaurantInvoice /></RestaurantProtectedRoute> },
  { path: "/admin/restaurant/kots", element: <RestaurantProtectedRoute><SuspendedRestaurantKOTs /></RestaurantProtectedRoute> },
  { path: "/admin/restaurant/kots/:id/edit", element: <RestaurantProtectedRoute><SuspendedEditRestaurantKOT /></RestaurantProtectedRoute> },
  { path: "/admin/restaurant/kot-wall", element: <RestaurantProtectedRoute><SuspendedRoomKOTWall /></RestaurantProtectedRoute> },
  { path: "/admin/restaurant/menu", element: <RestaurantProtectedRoute><SuspendedRestaurantMenu /></RestaurantProtectedRoute> },
  { path: "/admin/restaurant/stewards", element: <RestaurantProtectedRoute><StewardManagement /></RestaurantProtectedRoute> },
  { path: "/admin/restaurant/service-charge-report", element: <RestaurantProtectedRoute><ServiceChargeReport /></RestaurantProtectedRoute> },
  { path: "/admin/restaurant/reports", element: <RestaurantProtectedRoute><Reports /></RestaurantProtectedRoute> },
  { path: "/admin/restaurant/sales-report", element: <RestaurantProtectedRoute><SuspendedRestaurantSalesReport /></RestaurantProtectedRoute> },
  { path: "/admin/restaurant/expenses", element: <RestaurantProtectedRoute><Expenses /></RestaurantProtectedRoute> },
  { path: "/admin/restaurant/tables", element: <RestaurantProtectedRoute><SuspendedRestaurantTableManagement /></RestaurantProtectedRoute> },
  { path: "/admin/restaurant/day-closing", element: <RestaurantProtectedRoute><RestaurantDayClosing /></RestaurantProtectedRoute> },


  // OTHERS
  { path: "/admin/today/check-ins", Component: TodaysView },
  { path: "/admin/today/check-outs", Component: TodaysView },
  { path: "/admin/today/bookings", Component: TodaysView },
  { path: "/admin/today/invoices", Component: TodaysView },
  { path: "/admin/today/advances", Component: TodaysView },
  { path: "/admin/today/settlements", Component: TodaysView },
  { path: "/admin/today/payments", Component: TodaysView },
  { path: "/admin/checkins/all", Component: CheckInRecordsPage },
  { path: "/admin/checkins/no-invoice", Component: CheckInRecordsPage },
  { path: "/admin/checkins/cancelled", Component: CheckInRecordsPage },
  { path: "/admin/bookings/new", Component: BookingsPage },
  { path: "/admin/bookings/list", Component: BookingsPage },
  { path: "/admin/bookings/grid", Component: BookingsPage },
  { path: "/admin/bookings/chart", Component: BookingsPage },
  { path: "/admin/bookings/rates", Component: BookingsPage },
  { path: "/admin/guests", Component: GuestsPage },
  { path: "/admin/companies", Component: CompaniesPage },
  { path: "/admin/vendors", Component: VendorsPage },
  { path: "/admin/liabilities", Component: LiabilitiesPage },
  { path: "/admin/liabilities/new", Component: LiabilitiesPage },
  { path: "/admin/liabilities/pending", Component: LiabilitiesPage },
  { path: "/admin/liabilities/paid", Component: LiabilitiesPage },
  { path: "/admin/room-blocking", Component: RoomBlockingPage },
  { path: "/admin/petty-cash", Component: PettyCashPage },
  { path: "/admin/system/password", Component: SystemPage },
  { path: "/admin/system/features", Component: SystemPage },
  { path: "/admin/system/appearance", Component: AppearanceSettings },
  { path: "/admin/settings/branding", Component: BrandingSettingsPage },
  { path: "/admin/system/backup", Component: SystemPage },
  { path: "/admin/system/about", Component: SystemPage },

  // HOTEL ROUTES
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
  { path: "/hotel/restaurant/rooms", element: <RestaurantProtectedRoute><SuspendedRestaurantRoomSelector /></RestaurantProtectedRoute> },
  { path: "/hotel/restaurant/pos", element: <RestaurantProtectedRoute><RestaurantPOS /></RestaurantProtectedRoute> },
  { path: "/hotel/restaurant/menu", element: <RestaurantProtectedRoute><SuspendedRestaurantMenu /></RestaurantProtectedRoute> },
  { path: "/hotel/restaurant/invoices", element: <RestaurantProtectedRoute><SuspendedRestaurantInvoices /></RestaurantProtectedRoute> },
  { path: "/hotel/restaurant/invoices/:id/edit", element: <RestaurantProtectedRoute><SuspendedEditRestaurantInvoice /></RestaurantProtectedRoute> },
  { path: "/hotel/restaurant/kots", element: <RestaurantProtectedRoute><SuspendedRestaurantKOTs /></RestaurantProtectedRoute> },
  { path: "/hotel/restaurant/kots/:id/edit", element: <RestaurantProtectedRoute><SuspendedEditRestaurantKOT /></RestaurantProtectedRoute> },
  { path: "/hotel/restaurant/kot-wall", element: <RestaurantProtectedRoute><SuspendedRoomKOTWall /></RestaurantProtectedRoute> },
  { path: "/hotel/restaurant/stewards", element: <RestaurantProtectedRoute><StewardManagement /></RestaurantProtectedRoute> },
  { path: "/hotel/restaurant/service-charge-report", element: <RestaurantProtectedRoute><ServiceChargeReport /></RestaurantProtectedRoute> },
  { path: "/hotel/restaurant/reports", element: <RestaurantProtectedRoute><Reports /></RestaurantProtectedRoute> },
  { path: "/hotel/restaurant/expenses", element: <RestaurantProtectedRoute><Expenses /></RestaurantProtectedRoute> },
  { path: "/hotel/restaurant/tables", element: <RestaurantProtectedRoute><SuspendedRestaurantTableManagement /></RestaurantProtectedRoute> },
  { path: "/hotel/restaurant/day-closing", element: <RestaurantProtectedRoute><RestaurantDayClosing /></RestaurantProtectedRoute> },
  { path: "/hotel/restaurant/sales-report", element: <RestaurantProtectedRoute><SuspendedRestaurantSalesReport /></RestaurantProtectedRoute> },
  { path: "/hotel/rooms", Component: SuspendedRoomManagement },
  { path: "/hotel/bookings", Component: BookingsPage },
  { path: "/hotel/reports", Component: Reports },
  { path: "/hotel/settings", Component: Settings },
  { path: "/hotel/settle/:id", Component: BillSettlement },
  
  // GST
  { path: "/admin/gst/summary", Component: GstSummaryReport },
  { path: "/admin/gst/room", Component: RoomGstReport },
  { path: "/admin/gst/restaurant", Component: RestaurantGstReport },
  { path: "/admin/gst/misc", Component: MiscGstReport },
  { path: "/admin/gst/invoice-wise", Component: InvoiceWiseGstReport },
  { path: "/admin/gst/sac-hsn", Component: SacHsnReport },
  { path: "/hotel/gst/summary", Component: GstSummaryReport },
  { path: "/hotel/gst/room", Component: RoomGstReport },
  { path: "/hotel/gst/restaurant", Component: RestaurantGstReport },
  { path: "/hotel/gst/misc", Component: MiscGstReport },
  { path: "/hotel/gst/invoice-wise", Component: InvoiceWiseGstReport },
  { path: "/hotel/gst/sac-hsn", Component: SacHsnReport },
  { path: "*", element: <Navigate to="/" replace /> },
];

import { isTauri } from "@tauri-apps/api/core";
const isDesktopRuntime = typeof window !== "undefined" && isTauri();
export const adminRouter = isDesktopRuntime ? createHashRouter(routes) : createBrowserRouter(routes);
