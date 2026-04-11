import { createHashRouter, createBrowserRouter, Navigate } from "react-router";
import { LoginPage } from "../shared/pages/LoginPage";
import { RestaurantPOS } from "../shared/pages/RestaurantPOS";
import { Reports } from "../shared/pages/Reports";
import { Settings } from "../shared/pages/Settings";
import { Expenses } from "../shared/pages/Expenses";
import { StewardManagement } from "../shared/pages/StewardManagement";
import { ServiceChargeReport } from "../shared/pages/ServiceChargeReport";
import RestaurantDayClosing from "../shared/pages/RestaurantDayClosing";
import { RestaurantGstReport } from "../shared/pages/gst/RestaurantGstReport";
import { LicenseActivation } from "../shared/pages/LicenseActivation";
import { lazy, Suspense } from "react";
import { isTauri } from "@tauri-apps/api/core";

const RestaurantMenu = lazy(() => import("../shared/pages/RestaurantMenu").then(m => ({ default: m.RestaurantMenu })));
const RestaurantInvoices = lazy(() => import("../shared/pages/RestaurantInvoices"));
const EditRestaurantInvoice = lazy(() => import("../shared/pages/EditRestaurantInvoice"));
const RestaurantKOTs = lazy(() => import("../shared/pages/RestaurantKOTs"));
const EditRestaurantKOT = lazy(() => import("../shared/pages/EditRestaurantKOT"));
const RoomKOTWall = lazy(() => import("../shared/pages/RoomKOTWall"));
const RestaurantRoomSelector = lazy(() => import("../shared/pages/RestaurantRoomSelector").then(m => ({ default: m.RestaurantRoomSelector })));
const RestaurantTableManagement = lazy(() => import("../shared/pages/RestaurantTableManagement").then(m => ({ default: m.default })));
const RestaurantSalesReport = lazy(() => import("../shared/pages/RestaurantSalesReport"));
const RestaurantMiscCharges = lazy(() => import("../shared/pages/RestaurantMiscCharges"));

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
const SuspendedRestaurantRoomSelector = withSuspense(RestaurantRoomSelector);
const SuspendedRestaurantTableManagement = withSuspense(RestaurantTableManagement);
const SuspendedRestaurantSalesReport = withSuspense(RestaurantSalesReport);
const SuspendedRestaurantMiscCharges = withSuspense(RestaurantMiscCharges);

const routes = [
  { path: "/", Component: LoginPage },
  { path: "/login", element: <Navigate to="/" replace /> },
  { path: "/hotel", element: <Navigate to="/hotel/restaurant/rooms" replace /> },
  
  // Restaurant Routes
  { path: "/hotel/restaurant/rooms", Component: SuspendedRestaurantRoomSelector },
  { path: "/hotel/restaurant/pos", Component: RestaurantPOS },
  { path: "/hotel/restaurant/menu", Component: SuspendedRestaurantMenu },
  { path: "/hotel/restaurant/invoices", Component: SuspendedRestaurantInvoices },
  { path: "/hotel/restaurant/invoices/:id/edit", Component: SuspendedEditRestaurantInvoice },
  { path: "/hotel/restaurant/kots", Component: SuspendedRestaurantKOTs },
  { path: "/hotel/restaurant/kots/:id/edit", Component: SuspendedEditRestaurantKOT },
  { path: "/hotel/restaurant/kot-wall", Component: SuspendedRoomKOTWall },
  { path: "/hotel/restaurant/stewards", Component: StewardManagement },
  { path: "/hotel/restaurant/service-charge-report", Component: ServiceChargeReport },
  { path: "/hotel/restaurant/reports", Component: Reports },
  { path: "/hotel/restaurant/expenses", Component: Expenses },
  { path: "/hotel/restaurant/tables", Component: SuspendedRestaurantTableManagement },
  { path: "/hotel/restaurant/day-closing", Component: RestaurantDayClosing },
  { path: "/hotel/restaurant/sales-report", Component: SuspendedRestaurantSalesReport },
  { path: "/hotel/restaurant/misc-charges", Component: SuspendedRestaurantMiscCharges },
  
  { path: "/hotel/gst/restaurant", Component: RestaurantGstReport },
  { path: "/hotel/settings", Component: Settings },
  { path: "/hotel/dashboard", element: <Navigate to="/hotel/restaurant/rooms" replace /> },
  { path: "/activate-license", Component: LicenseActivation },
  { path: "*", element: <Navigate to="/" replace /> },
];

const isDesktopRuntime = typeof window !== "undefined" && isTauri();
export const rmsRouter = isDesktopRuntime ? createHashRouter(routes) : createBrowserRouter(routes);
