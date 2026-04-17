import React, { useState, useEffect } from "react";
import { Routes, Route, Navigate, useNavigate, useLocation } from "react-router";
import { useAuth } from "../contexts/AuthContext";
import { usePMS } from "../contexts/PMSContext";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { HotelSidebar } from "./HotelSidebar";
import { TopNavbar } from "./TopNavbar";
import { LicenseFooter } from "../components/LicenseFooter";
import { QRScannerModal } from "../components/QRScannerModal";
import { QRScanResultModal } from "../components/QRScanResultModal";

// PMS Pages
import { HotelDashboard } from "../pages/HotelDashboard";
import { BookingsPage } from "../pages/BookingsPage";
import { GuestsPage } from "../pages/GuestsPage";
import { Reports } from "../pages/Reports";
import { Expenses } from "../pages/Expenses";
import { Settings } from "../pages/Settings";
import { CheckIn } from "../pages/CheckIn";
import { CheckOut } from "../pages/CheckOut";
import { Reservations } from "../pages/Reservations";
import { Bills } from "../pages/Bills";
import { Invoices } from "../pages/Invoices";
import { ModifyInvoices } from "../pages/ModifyInvoices";
import { AdvancePayments } from "../pages/AdvancePayments";
import { MiscCharges } from "../pages/MiscCharges";
import { PaymentVouchers } from "../pages/PaymentVouchers";
import HotelDayClosing from "../pages/HotelDayClosing";
import { RoomManagement } from "../pages/RoomManagement";

// GST Reports
import { GstSummaryReport } from "../pages/gst/GstSummaryReport";
import { RoomGstReport } from "../pages/gst/RoomGstReport";
import { MiscGstReport } from "../pages/gst/MiscGstReport";
import { InvoiceWiseGstReport } from "../pages/gst/InvoiceWiseGstReport";
import { SacHsnReport } from "../pages/gst/SacHsnReport";

export function PMSLayout() {
  const { user, loading, licenseExpiryDate, isTrialPeriod, isSuperAdmin } = useAuth();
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
        <HotelSidebar 
          collapsed={sidebarCollapsed} 
          onToggle={() => setSidebarCollapsed(!sidebarCollapsed)} 
          rootPath="/pms"
        />
      )}

      {isMobile && mobileMenuOpen && (
        <>
          <div className="fixed inset-0 bg-black/50 z-[100]" onClick={() => setMobileMenuOpen(false)} />
          <div className="fixed top-0 bottom-0 left-0 z-[101] w-[280px]">
            <HotelSidebar collapsed={false} onToggle={() => setMobileMenuOpen(false)} rootPath="/pms" />
          </div>
        </>
      )}

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <TopNavbar title="Hotels4U PMS" onMenuClick={() => setMobileMenuOpen(true)} />
        <main className="flex-1 overflow-y-auto p-4 md:p-6 pb-24">
          <Routes>
            <Route path="dashboard" element={<HotelDashboard />} />
            <Route path="rooms" element={<RoomManagement />} />
            <Route path="bookings" element={<BookingsPage />} />
            <Route path="guests" element={<GuestsPage />} />
            <Route path="reports" element={<Reports />} />
            <Route path="expenses" element={<Expenses />} />
            <Route path="settings" element={<Settings />} />
            
            {/* Extended PMS Routes */}
            <Route path="check-in" element={<CheckIn />} />
            <Route path="checkout" element={<CheckOut />} />
            <Route path="reservations" element={<Reservations />} />
            <Route path="bills" element={<Bills />} />
            <Route path="invoices" element={<Invoices />} />
            <Route path="invoices/modify" element={<ModifyInvoices />} />
            <Route path="advances" element={<AdvancePayments />} />
            <Route path="misc-charges" element={<MiscCharges />} />
            <Route path="vouchers" element={<PaymentVouchers />} />
            <Route path="day-closing" element={<HotelDayClosing />} />

            {/* GST Reports */}
            <Route path="gst/summary" element={<GstSummaryReport />} />
            <Route path="gst/room" element={<RoomGstReport />} />
            <Route path="gst/misc" element={<MiscGstReport />} />
            <Route path="gst/invoice-wise" element={<InvoiceWiseGstReport />} />
            <Route path="gst/sac-hsn" element={<SacHsnReport />} />

            {/* Block restaurant and admin routes */}
            <Route path="restaurant/*" element={<Navigate to="dashboard" replace />} />
            <Route path="admin/*" element={<Navigate to="dashboard" replace />} />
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
