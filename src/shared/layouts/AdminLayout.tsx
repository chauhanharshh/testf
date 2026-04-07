import React, { useState, useEffect } from "react";
import { Routes, Route, Navigate, useNavigate, useLocation } from "react-router";
import { useAuth } from "../contexts/AuthContext";
import { usePMS } from "../contexts/PMSContext";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { AdminSidebar } from "./AdminSidebar";
import { TopNavbar } from "./TopNavbar";
import { LicenseFooter } from "../components/LicenseFooter";
import { QRScannerModal } from "../components/QRScannerModal";
import { QRScanResultModal } from "../components/QRScanResultModal";

// General Pages
import { AdminDashboard } from "../pages/AdminDashboard";
import { HotelDashboard } from "../pages/HotelDashboard";
import { CheckIn } from "../pages/CheckIn";
import { CheckOut } from "../pages/CheckOut";
import { Reservations } from "../pages/Reservations";
import { RestaurantPOS } from "../pages/RestaurantPOS";
import { Reports } from "../pages/Reports";
import { UserManagement } from "../pages/UserManagement";
import { SuperAdminPanel } from "../pages/SuperAdminPanel";
import { Bills } from "../pages/Bills";
import { Invoices } from "../pages/Invoices";
import { Expenses } from "../pages/Expenses";
import { AdvancePayments } from "../pages/AdvancePayments";
import { MiscCharges } from "../pages/MiscCharges";
import { PaymentVouchers } from "../pages/PaymentVouchers";
import { HotelManagement } from "../pages/HotelManagement";
import HotelDayClosing from "../pages/HotelDayClosing";
import { Settings } from "../pages/Settings";
import { StewardManagement } from "../pages/StewardManagement";
import { ServiceChargeReport } from "../pages/ServiceChargeReport";
import { ModifyInvoices } from "../pages/ModifyInvoices";
import RestaurantDayClosing from "../pages/RestaurantDayClosing";

// GST REPORTS
import { GstSummaryReport } from "../pages/gst/GstSummaryReport";
import { RoomGstReport } from "../pages/gst/RoomGstReport";
import { RestaurantGstReport } from "../pages/gst/RestaurantGstReport";
import { MiscGstReport } from "../pages/gst/MiscGstReport";
import { InvoiceWiseGstReport } from "../pages/gst/InvoiceWiseGstReport";
import { SacHsnReport } from "../pages/gst/SacHsnReport";

// Other Pages
import { TodaysView } from "../pages/TodaysView";
import { CheckInRecordsPage } from "../pages/CheckInRecordsPage";
import { BookingsPage } from "../pages/BookingsPage";
import { GuestsPage } from "../pages/GuestsPage";
import { CompaniesPage } from "../pages/CompaniesPage";
import { VendorsPage } from "../pages/VendorsPage";
import { LiabilitiesPage } from "../pages/LiabilitiesPage";
import { RoomBlockingPage } from "../pages/RoomBlockingPage";
import { PettyCashPage } from "../pages/PettyCashPage";
import { SystemPage } from "../pages/SystemPage";
import { AppearanceSettings } from "../pages/AppearanceSettings";
import { BrandingSettingsPage } from "../pages/BrandingSettingsPage";
import { LicenseManagement } from "../pages/LicenseManagement";
import { LicenseActivation } from "../pages/LicenseActivation";

// Restaurant
import { RestaurantRoomSelector } from "../pages/RestaurantRoomSelector";
import RestaurantInvoices from "../pages/RestaurantInvoices";
import EditRestaurantInvoice from "../pages/EditRestaurantInvoice";
import RestaurantKOTs from "../pages/RestaurantKOTs";
import EditRestaurantKOT from "../pages/EditRestaurantKOT";
import RoomKOTWall from "../pages/RoomKOTWall";
import { RoomManagement } from "../pages/RoomManagement";
import RestaurantSalesReport from "../pages/RestaurantSalesReport";
import RestaurantTableManagement from "../pages/RestaurantTableManagement";
import { RestaurantMenu } from "../pages/RestaurantMenu";

export function AdminLayout() {
  const { user, loading, licenseExpiryDate, isTrialPeriod, isSuperAdmin: isRoot, currentHotelId } = useAuth();
  const { isQRScannerOpen, setIsQRScannerOpen, handleQRScan, scannedBooking, setScannedBooking } = usePMS();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isMobile = useMediaQuery("(max-width: 768px)");
  const isTablet = useMediaQuery("(min-width: 769px) and (max-width: 1024px)");
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (isTablet) setSidebarCollapsed(true);
    else if (!isMobile) setSidebarCollapsed(false);
  }, [isTablet, isMobile]);

  if (loading || !user) return null;

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: "#FAF7F2" }}>
      {!isMobile && (
        <AdminSidebar 
          collapsed={sidebarCollapsed} 
          onToggle={() => setSidebarCollapsed(!sidebarCollapsed)} 
        />
      )}

      {isMobile && mobileMenuOpen && (
        <>
          <div className="fixed inset-0 bg-black/50 z-[100]" onClick={() => setMobileMenuOpen(false)} />
          <div className="fixed top-0 bottom-0 left-0 z-[101] w-[280px]">
            <AdminSidebar collapsed={false} onToggle={() => setMobileMenuOpen(false)} />
          </div>
        </>
      )}

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <TopNavbar title="Hotels4U PMS Admin" onMenuClick={() => setMobileMenuOpen(true)} />
        <main className="flex-1 overflow-y-auto p-4 md:p-6 pb-24">
          <Routes>
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="hotel-dashboard" element={<HotelDashboard />} />
            <Route path="hotels" element={<HotelManagement />} />
            <Route path="users" element={<UserManagement />} />
            <Route path="reports" element={<Reports />} />
            <Route path="settings" element={<Settings />} />
            <Route path="bills" element={<Bills />} />
            <Route path="invoices" element={<Invoices />} />
            <Route path="invoices/modify" element={<ModifyInvoices />} />
            <Route path="expenses" element={<Expenses />} />
            <Route path="advances" element={<AdvancePayments />} />
            <Route path="misc-charges" element={<MiscCharges />} />
            <Route path="vouchers" element={<PaymentVouchers />} />
            <Route path="reservations" element={<Reservations />} />
            <Route path="check-in" element={<CheckIn />} />
            <Route path="checkout" element={<CheckOut />} />
            <Route path="rooms" element={<RoomManagement />} />
            <Route path="hotel-day-closing" element={<HotelDayClosing />} />
            
            {/* Restaurant */}
            <Route path="restaurant/dashboard" element={<RestaurantRoomSelector />} />
            <Route path="restaurant/pos" element={<RestaurantPOS />} />
            <Route path="restaurant/invoices" element={<RestaurantInvoices />} />
            <Route path="restaurant/invoices/:id/edit" element={<EditRestaurantInvoice />} />
            <Route path="restaurant/kots" element={<RestaurantKOTs />} />
            <Route path="restaurant/kots/:id/edit" element={<EditRestaurantKOT />} />
            <Route path="restaurant/kot-wall" element={<RoomKOTWall />} />
            <Route path="restaurant/menu" element={<RestaurantMenu />} />
            <Route path="restaurant/stewards" element={<StewardManagement />} />
            <Route path="restaurant/service-charge-report" element={<ServiceChargeReport />} />
            <Route path="restaurant/sales-report" element={<RestaurantSalesReport />} />
            <Route path="restaurant/tables" element={<RestaurantTableManagement />} />
            <Route path="restaurant/day-closing" element={<RestaurantDayClosing />} />

            {/* Today's Views */}
            <Route path="today/check-ins" element={<TodaysView />} />
            <Route path="today/check-outs" element={<TodaysView />} />
            <Route path="today/bookings" element={<TodaysView />} />
            <Route path="today/invoices" element={<TodaysView />} />
            <Route path="today/advances" element={<TodaysView />} />
            <Route path="today/settlements" element={<TodaysView />} />
            <Route path="today/payments" element={<TodaysView />} />

            {/* Records */}
            <Route path="checkins/all" element={<CheckInRecordsPage />} />
            <Route path="checkins/no-invoice" element={<CheckInRecordsPage />} />
            <Route path="checkins/cancelled" element={<CheckInRecordsPage />} />
            <Route path="bookings/new" element={<BookingsPage />} />
            <Route path="bookings/list" element={<BookingsPage />} />
            <Route path="bookings/grid" element={<BookingsPage />} />
            <Route path="bookings/chart" element={<BookingsPage />} />
            <Route path="bookings/rates" element={<BookingsPage />} />
            <Route path="guests" element={<GuestsPage />} />
            <Route path="companies" element={<CompaniesPage />} />
            <Route path="vendors" element={<VendorsPage />} />
            
            {/* Liabilities */}
            <Route path="liabilities" element={<LiabilitiesPage />} />
            <Route path="liabilities/new" element={<LiabilitiesPage />} />
            <Route path="liabilities/pending" element={<LiabilitiesPage />} />
            <Route path="liabilities/paid" element={<LiabilitiesPage />} />
            
            {/* Other */}
            <Route path="room-blocking" element={<RoomBlockingPage />} />
            <Route path="petty-cash" element={<PettyCashPage />} />
            <Route path="system/password" element={<SystemPage />} />
            <Route path="system/features" element={<SystemPage />} />
            <Route path="system/appearance" element={<AppearanceSettings />} />
            <Route path="settings/branding" element={<BrandingSettingsPage />} />
            <Route path="system/backup" element={<SystemPage />} />
            <Route path="system/about" element={<SystemPage />} />

            {/* GST */}
            <Route path="gst/summary" element={<GstSummaryReport />} />
            <Route path="gst/room" element={<RoomGstReport />} />
            <Route path="gst/restaurant" element={<RestaurantGstReport />} />
            <Route path="gst/misc" element={<MiscGstReport />} />
            <Route path="gst/invoice-wise" element={<InvoiceWiseGstReport />} />
            <Route path="gst/sac-hsn" element={<SacHsnReport />} />

            {/* SuperAdmin */}
            <Route path="superadmin" element={<SuperAdminPanel />} />
            <Route path="superadmin/licenses" element={<LicenseManagement />} />
            <Route path="activate-license" element={<LicenseActivation />} />

            <Route path="" element={<Navigate to="dashboard" replace />} />
            <Route path="*" element={<Navigate to="dashboard" replace />} />
          </Routes>
        </main>
      </div>

      <QRScannerModal isOpen={isQRScannerOpen} onClose={() => setIsQRScannerOpen(false)} onScanSuccess={handleQRScan} />
      <QRScanResultModal isOpen={!!scannedBooking} onClose={() => setScannedBooking(null)} booking={scannedBooking} />
      <LicenseFooter left={isMobile ? 0 : (sidebarCollapsed ? 64 : 260)} />
    </div>
  );
}
