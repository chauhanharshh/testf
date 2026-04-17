import React, { useState } from "react";
import { useNavigate, useLocation } from "react-router";
import { useAuth } from "../contexts/AuthContext";
import { usePMS } from "../contexts/PMSContext";
import { resolveBrandName, resolveLogoUrl, handleLogoImageError } from "../utils/branding";
import {
  Users,
  BedDouble,
  LogOut,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  X,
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
} from "lucide-react";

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

const RESTAURANT_SECTIONS: NavSection[] = [
  {
    title: "Restaurant Operations",
    icon: <UtensilsCrossed className="w-4 h-4" />,
    items: [
      {
        label: "Rooms (Order)",
        path: "/hotel/restaurant/rooms",
        icon: <BedDouble className="w-4 h-4" />,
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
        label: "KOT Wall",
        path: "/hotel/restaurant/kot-wall",
        icon: <LayoutGrid className="w-4 h-4" />,
      },
    ],
  },
  {
    title: "Management",
    icon: <ChefHat className="w-4 h-4" />,
    items: [
      {
        label: "Menu Setup",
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
        label: "Invoices",
        path: "/hotel/restaurant/invoices",
        icon: <Receipt className="w-4 h-4" />,
      },
      {
        label: "Day Closing",
        path: "/hotel/restaurant/day-closing",
        icon: <CheckCircle className="w-4 h-4" />,
      },
    ],
  },
  {
    title: "Insight & Accounting",
    icon: <BarChart3 className="w-4 h-4" />,
    items: [
      {
        label: "Service Charge",
        path: "/hotel/restaurant/service-charge-report",
        icon: <IndianRupee className="w-4 h-4" />,
      },
      {
        label: "Sales Report",
        path: "/hotel/restaurant/sales-report",
        icon: <TrendingUp className="w-4 h-4" />,
      },
      {
        label: "Expenses",
        path: "/hotel/restaurant/expenses",
        icon: <Wallet className="w-4 h-4" />,
      },
      {
        label: "Misc. Charges",
        path: "/hotel/restaurant/misc-charges",
        icon: <Tag className="w-4 h-4" />,
      },
    ],
  },
];

export interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export function RestaurantSidebar({ collapsed, onToggle }: SidebarProps) {
  const { user, logout, currentHotelId, setCurrentHotelId } = useAuth();
  const { hotels } = usePMS();
  const navigate = useNavigate();
  const location = useLocation();

  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    "Restaurant Operations": true,
    "Management": true,
    "Insight & Accounting": false,
  });

  const toggleSection = (title: string) => {
    setOpenSections((prev) => ({ ...prev, [title]: !prev[title] }));
  };

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  const handleNavClick = (path: string) => {
    navigate(path);
  };

  const isActive = (path: string) => {
    return location.pathname === path;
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
        } as any}
      >
        <div className="w-10 h-10 flex items-center justify-center flex-shrink-0">
          <img
            src={logoUrl}
            alt="Logo"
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
              Restaurant Panel
            </p>
          </div>
        )}
        <button
          onClick={onToggle}
          className="ml-auto flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center transition-colors shadow-sm"
          style={{ 
            color: "var(--accent-color, #C6A75E)",
            background: "rgba(255,255,255,0.05)"
          } as any}
        >
          <X className="w-5 h-5 md:hidden text-white" />
          <div className="hidden md:block">
            {collapsed ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
          </div>
        </button>
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto py-2 px-2 space-y-0.5 premium-scrollbar">
        {RESTAURANT_SECTIONS.map((section) => (
          <div key={section.title} className="mb-0.5">
            {!collapsed ? (
              <>
                <button
                  onClick={() => toggleSection(section.title)}
                  className="w-full flex items-center gap-2 px-2 py-1.5 rounded text-[11px] font-bold tracking-widest uppercase transition-colors"
                  style={{ color: "#C6A75E" }}
                >
                  <span className="opacity-80">{section.icon}</span>
                  <span className="flex-1 text-left">{section.title}</span>
                  {openSections[section.title] ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                </button>

                {openSections[section.title] && (
                  <div className="mt-0.5 space-y-0.5 pl-1">
                    {section.items.map((item) => {
                      const active = isActive(item.path);
                      return (
                        <button
                          key={item.path}
                          onClick={() => handleNavClick(item.path)}
                          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all"
                          style={{
                            backgroundColor: active ? "rgba(198,167,94,0.12)" : "transparent",
                            color: active ? "#C6A75E" : "#D1D5DB",
                            fontWeight: active ? "600" : "400",
                          }}
                        >
                          <span style={{ color: active ? "#C6A75E" : "rgba(255,255,255,0.45)" }}>{item.icon}</span>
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
                      key={item.path}
                      onClick={() => handleNavClick(item.path)}
                      className="w-full flex items-center justify-center p-2 rounded-lg transition-all"
                      style={{
                        backgroundColor: active ? "rgba(198,167,94,0.15)" : "transparent",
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
            <p className="text-xs font-bold truncate text-[#F3F4F6]">{user?.fullName || "User"}</p>
            <p className="text-[10px] truncate text-gray-500 uppercase tracking-tighter">Restaurant</p>
          </div>
        )}
        <button
          onClick={handleLogout}
          className="p-2 text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
          title="Sign Out"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
