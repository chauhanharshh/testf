import React, { createContext, useContext, ReactNode } from "react";
import { HotelSidebar } from "../layouts/HotelSidebar";

interface LayoutContextType {
  appType: 'hotel' | 'restaurant' | 'admin';
  SidebarComponent: React.ComponentType<{ collapsed: boolean; onToggle: () => void }>;
}

const LayoutContext = createContext<LayoutContextType | undefined>(undefined);

export function LayoutProvider({ 
  children, 
  appType = 'hotel',
  SidebarComponent = HotelSidebar 
}: { 
  children: ReactNode; 
  appType?: 'hotel' | 'restaurant' | 'admin';
  SidebarComponent?: React.ComponentType<{ collapsed: boolean; onToggle: () => void }>;
}) {
  const value = React.useMemo(() => ({ appType, SidebarComponent }), [appType, SidebarComponent]);

  return (
    <LayoutContext.Provider value={value}>
      {children}
    </LayoutContext.Provider>
  );
}

export function useLayout() {
  const context = useContext(LayoutContext);
  if (!context) {
    // Default fallback to HotelSidebar if provider is missing
    return { appType: 'hotel' as const, SidebarComponent: HotelSidebar };
  }
  return context;
}
