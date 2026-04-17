import React, { useState, ReactNode, useMemo, useEffect } from "react";
import { useNavigate, useLocation } from "react-router";
import { useAuth } from "../contexts/AuthContext";
import { TopNavbar } from "./TopNavbar";
import { usePMS } from "../contexts/PMSContext";
import { QRScannerModal } from "../components/QRScannerModal";
import { QRScanResultModal } from "../components/QRScanResultModal";
import { useMediaQuery } from "../hooks/useMediaQuery";
import api from "../services/api";
import { LicenseFooter } from "../components/LicenseFooter";
import { useLayout } from "../contexts/LayoutContext";

interface AppLayoutProps {
  title?: string;
  children: ReactNode;
  requiredRole?: "any" | "admin" | "hotel" | "superadmin" | "restaurant";
}

// Backend returns: admin | hotel_manager | hotel_user | restaurant_staff
// Frontend treats these as hotel-shell roles, with restaurant_staff restricted to restaurant routes only.
function isHotelRole(role: string) {
  const r = role?.toLowerCase();
  return ["admin", "hotel_manager", "hotel_staff", "restaurant_staff", "hotel", "restaurant_admin"].includes(r);
}

function isRestaurantOnlyRole(role: string) {
  const r = role?.toLowerCase();
  return r === "restaurant_staff" || r === "restaurant_admin";
}

function isRestaurantRoute(pathname: string) {
  return pathname.startsWith("/hotel/restaurant") || pathname.startsWith("/admin/restaurant");
}

function isSuperAdminRole(role: string) {
  const r = role?.toLowerCase();
  return r === "super_admin" || r === "superadmin";
}

export function AppLayout({
  title,
  children,
  requiredRole = "any",
}: AppLayoutProps) {
  const { appType, SidebarComponent } = useLayout();
  const { 
    user, 
    loading, 
    licenseExpiryDate, 
    isTrialPeriod, 
    isSuperAdmin 
  } = useAuth();
  const {
    isQRScannerOpen,
    setIsQRScannerOpen,
    handleQRScan,
    scannedBooking,
    setScannedBooking
  } = usePMS();
  const navigate = useNavigate();
  const location = useLocation();
  const role = user?.role?.toLowerCase();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isMobile = useMediaQuery("(max-width: 768px)");
  const isTablet = useMediaQuery("(min-width: 769px) and (max-width: 1024px)");

  // Sync collapsed state with tablet view
  useEffect(() => {
    if (isTablet) {
      setSidebarCollapsed(true);
    } else if (!isMobile) {
      setSidebarCollapsed(false);
    }
  }, [isTablet, isMobile]);

  const shouldShowLicenseFooter = useMemo(() => {
    if (!licenseExpiryDate || isSuperAdmin || !user) return false;

    const expiry = new Date(licenseExpiryDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    expiry.setHours(0, 0, 0, 0);

    const diffTime = expiry.getTime() - today.getTime();
    const daysLeft = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    const isExpired = daysLeft <= 0;
    const isTrial = isTrialPeriod && !isExpired;
    const isExpiring = !isTrialPeriod && !isExpired && daysLeft <= 15;

    return isTrial || isExpiring;
  }, [licenseExpiryDate, isTrialPeriod, isSuperAdmin, user]);

  // Fixed: performance — keep-alive ping to prevent backend cold starts (Render.com)
  useEffect(() => {
    const keepAlive = setInterval(async () => {
      try {
        await api.get("/health");
      } catch (e) {
        // silently ignore ping errors
      }
    }, 10 * 60 * 1000); // every 10 minutes

    return () => clearInterval(keepAlive);
  }, []);

  useEffect(() => {
    // Close mobile menu on route change
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (loading) return;

    if (!user) {
      navigate("/");
      return;
    }

    // 0. App-level role restriction
    const roleStr = role || "";
    if (appType === 'restaurant') {
      const isAuthorizedForRestaurant = isRestaurantOnlyRole(roleStr) || roleStr === 'admin' || isSuperAdminRole(roleStr);
      if (!isAuthorizedForRestaurant) {
        // Not authorized for restaurant app, kick back to login or hotel app if applicable
        navigate("/", { replace: true });
        return;
      }
    }

    // appType-aware routing enforcement
    const isAdminRoute = location.pathname.startsWith("/admin");
    const isHotelRoute = location.pathname.startsWith("/hotel");
    const isSuperAdminRoute = location.pathname.startsWith("/superadmin");

    // 1. superadmin role enforcement
    if (isSuperAdminRole(roleStr) && !isSuperAdminRoute) {
      if (appType === 'admin') navigate("/superadmin", { replace: true });
      return;
    }
    if (isSuperAdminRoute && !isSuperAdminRole(roleStr)) {
      const fallback = appType === 'admin' ? "/admin" : (appType === 'restaurant' ? "/hotel/restaurant/rooms" : "/hotel");
      navigate(fallback, { replace: true });
      return;
    }

    // 2. restaurant only role enforcement
    // Only force redirect to restaurant POS if we are NOT in the hotel-only app
    if (isRestaurantOnlyRole(roleStr) && !isRestaurantRoute(location.pathname) && appType !== 'hotel') {
      navigate("/hotel/restaurant/rooms", { replace: true });
      return;
    }

    // 3. admin route enforcement
    if (isAdminRoute) {
      if (appType !== 'admin') {
        const fallback = appType === 'restaurant' ? "/hotel/restaurant/rooms" : "/hotel";
        navigate(fallback, { replace: true });
        return;
      }
      if (roleStr !== "admin" && !(roleStr === "restaurant_admin" && isRestaurantRoute(location.pathname))) {
        navigate("/hotel", { replace: true });
        return;
      }
    }

    // 4. hotel route enforcement
    if (isHotelRoute && !isHotelRole(roleStr)) {
      const fallback = appType === 'admin' ? "/admin" : "/";
      navigate(fallback, { replace: true });
      return;
    }

    // requiredRole validation
    if (requiredRole === "admin" && roleStr !== "admin") {
      const fallback = appType === 'admin' ? "/admin" : (appType === 'restaurant' ? "/hotel/restaurant/rooms" : "/hotel");
      navigate(fallback, { replace: true });
      return;
    }
    if (requiredRole === "hotel" && !isHotelRole(roleStr)) {
      const fallback = appType === 'admin' ? "/admin" : "/";
      navigate(fallback, { replace: true });
      return;
    }
    if (requiredRole === "superadmin" && !isSuperAdminRole(roleStr)) {
      const fallback = appType === 'admin' ? "/admin" : (appType === 'restaurant' ? "/hotel/restaurant/rooms" : "/hotel");
      navigate(fallback, { replace: true });
      return;
    }
  }, [user, role, loading, requiredRole, navigate, location.pathname, appType]);

  if (loading || !user) return null;

  // Additional strict guard during render
  const isAdminRoute = location.pathname.startsWith("/admin");
  const isHotelRoute = location.pathname.startsWith("/hotel");
  const isSuperAdminRoute = location.pathname.startsWith("/superadmin");
  const roleStr = role || "";

  if (appType === 'restaurant' && !isRestaurantOnlyRole(roleStr) && roleStr !== 'admin' && !isSuperAdminRole(roleStr)) return null;
  if (isRestaurantOnlyRole(roleStr) && !isRestaurantRoute(location.pathname) && appType !== 'hotel') return null;

  if (isSuperAdminRole(roleStr) && !isSuperAdminRoute && appType === 'admin') return null;
  if (isSuperAdminRoute && !isSuperAdminRole(roleStr)) return null;
  if (isAdminRoute && appType !== 'admin') return null;
  if (isAdminRoute && roleStr !== "admin" && !(roleStr === "restaurant_admin" && isRestaurantRoute(location.pathname))) return null;
  if (isHotelRoute && !isHotelRole(roleStr)) return null;
  if (requiredRole === "admin" && roleStr !== "admin") return null;
  if (requiredRole === "hotel" && !isHotelRole(roleStr)) return null;
  if (requiredRole === "superadmin" && !isSuperAdminRole(roleStr)) return null;

  return (
    <div
      className="flex h-full overflow-hidden"
      style={{ 
        background: "#FAF7F2",
        "--sidebar-width": isMobile ? "0px" : (sidebarCollapsed ? "64px" : "260px")
      } as React.CSSProperties}
    >
      <style>
        {`
          @media print {
            body, html, #root {
              overflow: visible !important;
              height: auto !important;
              background: white !important;
            }
            .overflow-hidden, .overflow-y-auto {
              overflow: visible !important;
            }
          }
        `}
      </style>
      {/* Desktop/Tablet Sidebar */}
      {!isMobile && (
        <div className="print:hidden h-full">
          <SidebarComponent
            collapsed={sidebarCollapsed}
            onToggle={() => setSidebarCollapsed((prev) => !prev)}
          />
        </div>
      )}

      {/* Mobile Drawer */}
      {isMobile && (
        <>
          {/* Backdrop */}
          {mobileMenuOpen && (
            <div
              className="fixed inset-0 bg-black/50 z-[100] transition-opacity duration-300"
              onClick={() => setMobileMenuOpen(false)}
            />
          )}
          {/* Sidebar Drawer */}
          <div
            className={`fixed top-0 bottom-0 left-0 z-[101] transition-transform duration-300 ease-in-out ${mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
              }`}
          >
            <div className="h-full w-[280px]">
              <SidebarComponent
                collapsed={false}
                onToggle={() => setMobileMenuOpen(false)}
              />
            </div>
          </div>
        </>
      )}

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden print:overflow-visible print:h-auto">
        <div className="print:hidden flex-shrink-0">
          <TopNavbar title={title || ""} onMenuClick={() => setMobileMenuOpen(true)} />
        </div>
        <main
          className="flex-1 overflow-y-auto print:overflow-visible print:h-auto"
          style={{
            background: "var(--background)",
            paddingTop: isMobile ? "12px" : "24px",
            paddingRight: isMobile ? "12px" : "24px",
            paddingLeft: isMobile ? "12px" : "24px",
            paddingBottom: shouldShowLicenseFooter ? "80px" : "24px",
          }}
        >
          {children}
        </main>
      </div>

      <QRScannerModal
        isOpen={isQRScannerOpen}
        onClose={() => setIsQRScannerOpen(false)}
        onScanSuccess={handleQRScan}
      />

      <QRScanResultModal
        isOpen={!!scannedBooking}
        onClose={() => setScannedBooking(null)}
        booking={scannedBooking}
      />

      <LicenseFooter left={isMobile ? 0 : (sidebarCollapsed ? 64 : 260)} />
    </div>
  );
}
