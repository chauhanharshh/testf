import React, { useState } from "react";
import { useNavigate, useLocation } from "react-router";
import { useAuth } from "../contexts/AuthContext";
import { usePMS } from "../contexts/PMSContext";
import { resolveBrandName, resolveLogoUrl, handleLogoImageError } from "../utils/branding";
import {
  LayoutDashboard,
  Users,
  BedDouble,
  LogOut,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  X,
  Plus,
  UtensilsCrossed,
  Receipt,
  ClipboardList,
  IndianRupee,
  LayoutGrid,
  ChefHat,
  BarChart3,
  CheckCircle,
  TrendingUp,
  Tag,
  Wallet,
  Settings,
  ShieldCheck,
  Building2,
  Calendar,
  History,
  DoorOpen,
  QrCode,
  CreditCard,
  FileCheck,
  BookOpen,
  UserPlus,
  UserMinus,
  FileText,
  Banknote,
} from "lucide-react";

// --- HELPERS & TYPES (Defined here to avoid hoisting issues) ---

type SidebarStoredState = {
  hotelManagement?: boolean;
  restaurant?: boolean;
  reportsAndControl?: boolean;
  gstReports?: boolean;
};

const SIDEBAR_STATE_KEY = "sidebarState";

function readSidebarState(): SidebarStoredState {
  try {
    const raw = localStorage.getItem(SIDEBAR_STATE_KEY) || "{}";
    const parsed = JSON.parse(raw);
    return typeof parsed === "object" && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

function writeSidebarState(next: SidebarStoredState) {
  localStorage.setItem(SIDEBAR_STATE_KEY, JSON.stringify(next));
}

function SparklesIcon({ className }: { className: string }) {
  return (
    <svg 
      xmlns="http://www.w3.org/2000/svg" 
      width="16" 
      height="16" 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round" 
      className={className}
    >
      <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/>
      <path d="M5 3v4"/>
      <path d="M19 17v4"/>
      <path d="M3 5h4"/>
      <path d="M17 19h4"/>
    </svg>
  );
}

interface NavItem {
  label: string;
  path: string;
  icon: React.ReactNode;
}

interface NavSection {
  title: string;
  icon: React.ReactNode;
  items: NavItem[];
}

const HOTEL_SECTIONS: NavSection[] = [
  {
    title: "Hotel Management",
    icon: <Building2 className="w-4 h-4" />,
    items: [
      {
        label: "Dashboard",
        path: "/hotel/dashboard",
        icon: <LayoutDashboard className="w-4 h-4" />,
      },
      {
        label: "New Check-In",
        path: "/hotel/check-in",
        icon: <UserPlus className="w-4 h-4" />,
      },
      {
        label: "New Reservation",
        path: "/hotel/reservations",
        icon: <BookOpen className="w-4 h-4" />,
      },
      {
        label: "Bills",
        path: "/hotel/bills",
        icon: <Receipt className="w-4 h-4" />,
      },
      {
        label: "Invoices",
        path: "/hotel/invoices",
        icon: <Receipt className="w-4 h-4" />,
      },
      {
        label: "Bookings",
        path: "/hotel/bookings",
        icon: <ClipboardList className="w-4 h-4" />,
      },
      {
        label: "Checkout",
        path: "/hotel/checkout",
        icon: <UserMinus className="w-4 h-4" />,
      },
      {
        label: "Scan QR Check-In",
        path: "#scan-qr",
        icon: <QrCode className="w-4 h-4" />,
      },
      {
        label: "Day Closing",
        path: "/hotel/day-closing",
        icon: <CheckCircle className="w-4 h-4" />,
      },
      {
        label: "Expenses",
        path: "/hotel/expenses",
        icon: <Wallet className="w-4 h-4" />,
      },
      {
        label: "Advance Payments",
        path: "/hotel/advances",
        icon: <CreditCard className="w-4 h-4" />,
      },
      {
        label: "Misc. Charges",
        path: "/hotel/misc-charges",
        icon: <Tag className="w-4 h-4" />,
      },
      {
        label: "Payment Vouchers",
        path: "/hotel/vouchers",
        icon: <FileCheck className="w-4 h-4" />,
      },
    ],
  },
  {
    title: "Reports & Control",
    icon: <ClipboardList className="w-4 h-4" />,
    items: [
      {
        label: "Reports",
        path: "/hotel/reports",
        icon: <BarChart3 className="w-4 h-4" />,
      },
      {
        label: "Room Panel",
        path: "/hotel/rooms",
        icon: <BedDouble className="w-4 h-4" />,
      },
    ],
  },
  {
    title: "GST Reports",
    icon: <BarChart3 className="w-4 h-4" />,
    items: [
      {
        label: "GST Summary",
        path: "/hotel/gst/summary",
        icon: <FileText className="w-4 h-4" />,
      },
      {
        label: "Room GST",
        path: "/hotel/gst/room",
        icon: <BedDouble className="w-4 h-4" />,
      },
      {
        label: "Misc GST",
        path: "/hotel/gst/misc",
        icon: <Tag className="w-4 h-4" />,
      },
      {
        label: "Invoice-wise GST",
        path: "/hotel/gst/invoice-wise",
        icon: <Banknote className="w-4 h-4" />,
      },
      {
        label: "SAC/HSN Summary",
        path: "/hotel/gst/sac-hsn",
        icon: <ClipboardList className="w-4 h-4" />,
      },
      {
        label: "Settings",
        path: "/hotel/settings",
        icon: <Settings className="w-4 h-4" />,
      },
    ],
  },
];

const RESTAURANT_STAFF_SECTIONS: NavSection[] = [
  {
    title: "Restaurant",
    icon: <UtensilsCrossed className="w-4 h-4" />,
    items: [
      {
        label: "Rooms",
        path: "/hotel/restaurant/dashboard",
        icon: <BedDouble className="w-4 h-4" />,
      },
      {
        label: "Edit Menu",
        path: "/hotel/restaurant/menu",
        icon: <ChefHat className="w-4 h-4" />,
      },
      {
        label: "Stewards",
        path: "/hotel/restaurant/stewards",
        icon: <Users className="w-4 h-4" />,
      },
      {
        label: "Table Management",
        path: "/hotel/restaurant/tables",
        icon: <LayoutGrid className="w-4 h-4" />,
      },
      {
        label: "Service Charge Report",
        path: "/hotel/restaurant/service-charge-report",
        icon: <IndianRupee className="w-4 h-4" />,
      },
      {
        label: "POS / Billing",
        path: "/hotel/restaurant/pos",
        icon: <IndianRupee className="w-4 h-4" />,
      },
      {
        label: "KOTs",
        path: "/hotel/restaurant/kots",
        icon: <ClipboardList className="w-4 h-4" />,
      },
      {
        label: "Restaurant Invoices",
        path: "/hotel/restaurant/invoices",
        icon: <Receipt className="w-4 h-4" />,
      },
      {
        label: "Misc. Charges",
        path: "/hotel/restaurant/misc-charges",
        icon: <Tag className="w-4 h-4" />,
      },
      {
        label: "Day Closing",
        path: "/hotel/restaurant/day-closing",
        icon: <CheckCircle className="w-4 h-4" />,
      },
      {
        label: "Sales Report",
        path: "/hotel/restaurant/sales-report",
        icon: <TrendingUp className="w-4 h-4" />,
      },
      {
        label: "Reports",
        path: "/hotel/restaurant/reports?tab=restaurant",
        icon: <BarChart3 className="w-4 h-4" />,
      },
      {
        label: "Expenses",
        path: "/hotel/restaurant/expenses",
        icon: <Wallet className="w-4 h-4" />,
      },
    ],
  },
];

const SECTION_STORAGE_KEY_BY_TITLE: Record<string, keyof SidebarStoredState> = {
  "Hotel Management": "hotelManagement",
  Restaurant: "restaurant",
  "Reports & Control": "reportsAndControl",
  "GST Reports": "gstReports",
};

export interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
  rootPath?: string;
}

export function HotelSidebar({ collapsed, onToggle, rootPath = "/pms" }: SidebarProps) {
  const { user, logout, currentHotelId, setCurrentHotelId, isRestaurantUser } = useAuth();
  const { hotels, setIsQRScannerOpen } = usePMS();
  const navigate = useNavigate();
  const location = useLocation();

  const restaurantEnabled = JSON.parse(localStorage.getItem("restaurantEnabled") ?? "true");

  let sections = isRestaurantUser ? [...RESTAURANT_STAFF_SECTIONS] : [...HOTEL_SECTIONS];

  if (!restaurantEnabled && !isRestaurantUser) {
    sections = sections.filter((s) => s.title !== "Restaurant");
  }

  const [openSections, setOpenSections] = useState<Record<string, boolean>>(() => {
    const saved = readSidebarState();
    if (isRestaurantUser) {
      return {
        Restaurant: true,
      };
    }
    return {
      "Hotel Management": saved.hotelManagement ?? true,
      "Reports & Control": saved.reportsAndControl ?? false,
      "GST Reports": saved.gstReports ?? false,
    };
  });

  const toggleSection = (title: string) => {
    setOpenSections((prev) => {
      const nextIsOpen = !prev[title];
      const next = { ...prev, [title]: nextIsOpen };
      const state = readSidebarState();
      const storageKey = SECTION_STORAGE_KEY_BY_TITLE[title];
      if (storageKey) {
        state[storageKey] = nextIsOpen;
        writeSidebarState(state);
      }
      return next;
    });
  };

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  const handleNavClick = (path: string) => {
    if (path === "#scan-qr") {
      setIsQRScannerOpen(true);
    } else {
      // If path already starts with /hotel or /rms or /pms, use it as is
      if (path.startsWith("/hotel/") || path.startsWith("/rms/") || path.startsWith("/pms/")) {
        navigate(path);
      } else {
        navigate(path.replace("/hotel", rootPath));
      }
    }
  };

  const isActive = (path: string) => {
      // Check if current location exactly matches the path or the mapped path
      if (location.pathname === path) return true;
      return location.pathname === path.replace("/hotel", rootPath);
  };

  const activeHotel = currentHotelId
    ? hotels.find((h) => h.id === currentHotelId)
    : user?.hotelId
      ? hotels.find((h) => h.id === user.hotelId)
      : null;
  const brandName = resolveBrandName(activeHotel);
  const logoUrl = resolveLogoUrl(activeHotel?.logoUrl);

  return (
    <div
      className="flex flex-col h-full transition-[width] duration-300"
      style={{
        width: collapsed ? "64px" : "260px",
        background: "var(--sidebar-bg, linear-gradient(180deg, #1a1f2e 0%, #111827 100%))",
        borderRight: "1px solid #E5E1DA",
        flexShrink: 0,
      }}
    >
      {/* Logo */}
      <div
        className="flex items-center gap-3 px-4 flex-shrink-0"
        style={{
          paddingTop: "38px",
          paddingBottom: "16px",
          borderBottom: "1px solid rgba(255,255,255,0.08)",
          WebkitAppRegion: "drag",
        } as any}
      >
        <div className="w-10 h-10 flex items-center justify-center flex-shrink-0">
          <img
            src={logoUrl}
            alt="Hotel Logo"
            className="w-full h-full object-contain"
            onError={handleLogoImageError}
          />
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <h1
              className="font-bold text-base leading-tight truncate"
              style={{ fontFamily: "Times New Roman, serif", color: "var(--accent-color, #C6A75E)" }}
            >
              {brandName}
            </h1>
            <p
              className="text-xs truncate"
              style={{ color: "rgba(255,255,255,0.65)", fontSize: "0.75rem" }}
            >
              Hotel Panel
            </p>
          </div>
        )}
        <button
          onClick={onToggle}
          className="ml-auto flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center transition-colors no-drag"
          style={{ 
            color: "var(--accent-color, #C6A75E)",
            WebkitAppRegion: "no-drag",
            background: "rgba(255,255,255,0.05)"
          } as any}
        >
          <X className="w-5 h-5 md:hidden text-white" />
          <div className="hidden md:block">
            {collapsed ? (
              <ChevronRight className="w-5 h-5" />
            ) : (
              <ChevronLeft className="w-5 h-5" />
            )}
          </div>
        </button>
      </div>

      {/* Hotel Selector */}
      {!collapsed && hotels.length > 1 && (
        <div
          className="px-3 py-3"
          style={{ borderBottom: "1px solid rgba(255,255,255,0.08)" }}
        >
          <label
            className="block text-xs mb-1 font-medium"
            style={{ color: "rgba(255,255,255,0.7)" }}
          >
            Active Hotel
          </label>
          <div className="relative group">
            <select
              value={currentHotelId || "all"}
              onChange={(e) =>
                setCurrentHotelId(
                  e.target.value === "all" ? null : e.target.value,
                )
              }
              className="w-full px-2 py-2 rounded-lg text-xs outline-none appearance-none cursor-pointer transition-all pr-8"
              style={{
                background: "rgba(229,225,218,0.05)",
                border: "1px solid rgba(255,255,255,0.1)",
                color: "#D6D3CE",
              }}
            >
              <option value="all" style={{ background: "#1a1f35" }}>All Hotels</option>
              {hotels.map((h) => (
                <option key={h.id} value={h.id} style={{ background: "#1a1f35" }}>
                  {h.name}
                </option>
              ))}
            </select>
            <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none opacity-50 group-hover:opacity-100 transition-opacity">
              <ChevronDown className="w-3.5 h-3.5" style={{ color: "var(--accent-color, #C6A75E)" }} />
            </div>
          </div>
        </div>
      )}

      {/* Navigation */}
      <div
        className="flex-1 overflow-y-auto py-2 px-2 space-y-0.5 premium-scrollbar"
        style={{
          scrollbarWidth: "thin",
          scrollbarColor: "rgba(255,255,255,0.2) transparent",
        }}
      >
        {sections.map((section) => (
          <div key={section.title} className="mb-0.5">
            {!collapsed ? (
              <>
                <button
                  onClick={() => toggleSection(section.title)}
                  className="w-full flex items-center gap-2 px-2 py-1.5 rounded text-[11px] font-bold tracking-widest uppercase transition-colors"
                  style={{ color: "#C6A75E" }}
                >
                  <span className="opacity-80 transition-colors">
                    {section.icon}
                  </span>
                  <span className="flex-1 text-left">{section.title}</span>
                  {openSections[section.title] ? (
                    <ChevronUp className="w-3 h-3 opacity-60" />
                  ) : (
                    <ChevronDown className="w-3 h-3 opacity-60" />
                  )}
                </button>

                {openSections[section.title] && (
                  <div className="mt-0.5 space-y-0.5 pl-1">
                    {section.items.map((item) => {
                      const active = isActive(item.path);
                      return (
                        <button
                          key={item.path + item.label}
                          onClick={() => handleNavClick(item.path)}
                          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all"
                          style={{
                            backgroundColor: active
                              ? "rgba(198,167,94,0.12)"
                              : "transparent",
                            color: active ? "#C6A75E" : "#D1D5DB",
                            fontWeight: active ? "600" : "400",
                          }}
                        >
                          <span
                            className="transition-colors"
                            style={{
                              color: active ? "#C6A75E" : "rgba(255,255,255,0.45)",
                            }}
                          >
                            {item.icon}
                          </span>
                          {!collapsed && <span>{item.label}</span>}
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
                <div className="space-y-2 mt-2">
                    {section.items.map((item) => {
                        const active = isActive(item.path);
                        return (
                            <button
                                key={item.path + item.label}
                                onClick={() => handleNavClick(item.path)}
                                className="w-full flex items-center justify-center p-2 rounded-lg transition-all"
                                style={{
                                    backgroundColor: active
                                        ? "rgba(198,167,94,0.15)"
                                        : "transparent",
                                    color: active ? "#C6A75E" : "rgba(255,255,255,0.5)",
                                }}
                                title={item.label}
                            >
                                {item.icon}
                            </button>
                        );
                    })}
                </div>
            )}
          </div>
        ))}
      </div>

      {/* User info */}
      <div
        className="p-3 border-t flex items-center gap-3"
        style={{
          borderTop: "1px solid rgba(255,255,255,0.08)",
          background: "rgba(0,0,0,0.1)"
        }}
      >
        <div 
          className="w-9 h-9 rounded-full flex items-center justify-center font-bold text-white shadow-sm flex-shrink-0"
          style={{ background: "linear-gradient(135deg, #C6A75E, #A8832D)" }}
        >
          {user?.fullName?.charAt(0) || "U"}
        </div>
        {!collapsed && (
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold truncate text-[#F3F4F6]">
              {user?.fullName || "User"}
            </p>
            <p className="text-[10px] truncate text-gray-500 uppercase tracking-tighter">
              {user?.role?.replace("_", " ") || "Guest"}
            </p>
          </div>
        )}
        <button
          onClick={handleLogout}
          className="p-2 text-red-400 hover:bg-red-500/10 rounded-lg transition-colors no-drag"
          title="Sign Out"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
