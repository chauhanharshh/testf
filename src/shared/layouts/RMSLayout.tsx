import React, { useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { HotelSidebar } from "./HotelSidebar";
import { TopNavbar } from "./TopNavbar";

export function RMSLayout() {
  const { user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isMobile = useMediaQuery("(max-width: 768px)");

  return (
    <div className="flex h-screen bg-[#FAF7F2]">
      {!isMobile && (
        <HotelSidebar collapsed={false} onToggle={() => {}} rootPath="/hotel/restaurant" />
      )}
      
      {isMobile && mobileMenuOpen && (
        <>
          <div className="fixed inset-0 bg-black/50 z-[100]" onClick={() => setMobileMenuOpen(false)} />
          <div className="fixed top-0 bottom-0 left-0 z-[101] w-[280px]">
            <HotelSidebar collapsed={false} onToggle={() => setMobileMenuOpen(false)} rootPath="/hotel/restaurant" />
          </div>
        </>
      )}

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <TopNavbar title="Hotels4U RMS" onMenuClick={() => setMobileMenuOpen(true)} />
        <main className="flex-1 overflow-y-auto p-4 md:p-6 pb-24 text-[#C6A75E]">
          <p>Please use the sidebar to navigate to a section.</p>
        </main>
      </div>
    </div>
  );
}

export default RMSLayout;
