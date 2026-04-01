import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import api from "../services/api";

export interface AuthUser {
  id: string;
  username: string;
  fullName: string;
  email?: string | null;
  role: "super_admin" | "admin" | "hotel_manager" | "hotel_user" | "restaurant_staff" | "restaurant_admin";
  maxHotels?: number | null;
  hotelId?: string | null;
  hotel?: { id: string; name: string; adminId?: string | null; brandName?: string | null; logoUrl?: string | null } | null;
}

interface AuthContextType {
  user: AuthUser | null;
  token: string | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  loginWithGoogle: (credential: string) => Promise<void>;
  logout: () => void;
  currentHotelId: string | null;
  setCurrentHotelId: (hotelId: string | null) => void;
  // Derived convenience flag
  isAdmin: boolean;
  isSuperAdmin: boolean;
  licenseExpiryDate: string | null;
  licenseStatus: string | null;
  isTrialPeriod: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [currentHotelId, setCurrentHotelIdState] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [licenseExpiryDate, setLicenseExpiryDate] = useState<string | null>(null);
  const [licenseStatus, setLicenseStatus] = useState<string | null>(null);
  const [isTrialPeriod, setIsTrialPeriod] = useState(false);

  // On mount, restore session from localStorage
  useEffect(() => {
    const storedToken = localStorage.getItem("pms_token");
    const storedUser = localStorage.getItem("pms_user");
    const storedHotelId = localStorage.getItem("pms_hotel_ctx");
    if (storedToken && storedUser) {
      try {
        setToken(storedToken);
        setUser(JSON.parse(storedUser));
        if (storedHotelId) setCurrentHotelIdState(storedHotelId);
      } catch {
        localStorage.clear();
      }
    }
    setLoading(false);
  }, []);

  const isAdmin = user?.role === "admin";
  const isSuperAdmin = user?.role === "super_admin";

  // Fetch license info for warning footer
  useEffect(() => {
    if (!user || !token || isSuperAdmin) {
      setLicenseExpiryDate(null);
      setLicenseStatus(null);
      setIsTrialPeriod(false);
      return;
    }

    const fetchLicense = async () => {
      try {
        const adminId = user.role === 'admin' ? user.id : user.hotel?.adminId;
        if (!adminId) return;

        const res = await api.get(`/license/admin/${adminId}`);
        const data = res.data?.data || res.data;
        if (data) {
           setLicenseExpiryDate(data.expiryDate || null);
           setLicenseStatus(data.status || null);
           setIsTrialPeriod(!!data.isTrialPeriod);
         }
      } catch (err) {
        console.error("Failed to fetch license info:", err);
      }
    };

    fetchLicense();
  }, [user, token, isSuperAdmin]);

  const login = async (username: string, password: string): Promise<void> => {
    const response = await api.post("/auth/login", { username, password });
    const { token: newToken, user: newUser } = response.data.data;
    localStorage.setItem("pms_token", newToken);
    localStorage.setItem("pms_user", JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
    // Set default hotel context if user has one
    if (newUser.hotelId) {
      setCurrentHotelIdState(newUser.hotelId);
      localStorage.setItem("pms_hotel_ctx", newUser.hotelId);
    } else {
      setCurrentHotelIdState(null);
      localStorage.removeItem("pms_hotel_ctx");
    }

    // --- LOGIN SUCCESS HANDLER: Role-based navigation and license check ---
    // Fixed: HashRouter required for Electron file:// protocol - use hash-based navigation
    // Superadmin → direct to super admin panel, NO license check:
    if (newUser.role === 'super_admin') {
      window.location.hash = '#/superadmin';
      return;
    }

    // Admin first time → activate license:
    if (newUser.role === 'admin') {
      const licenseKey = localStorage.getItem(`license_${newUser.id}`);
      if (!licenseKey) {
        window.location.hash = '#/activate-license';
        return;
      }
      window.location.hash = '#/admin/dashboard';
      return;
    }

    // Hotel staff/manager/restaurant_staff → check admin's license from backend:
    if (
      newUser.role === 'hotel_manager' ||
      newUser.role === 'hotel_staff' ||
      newUser.role === 'restaurant_staff' ||
      newUser.role === 'restaurant_admin'
    ) {
      try {
        const res = await api.post(
          '/license/check-staff',
          { userId: newUser.id },
          { headers: { Authorization: `Bearer ${newToken}` } }
        );

        if (res.data.valid) {
          // Admin's license is active → go to dashboard:
          if (res.data.adminId && res.data.licenseKey) {
            localStorage.setItem(`license_${res.data.adminId}`, res.data.licenseKey);
          }
          window.location.hash = newUser.role === 'restaurant_admin' ? '#/hotel/restaurant/rooms' : '#/hotel/dashboard';
        } else {
          // License not valid → show message and logout:
          logout();
          alert(res.data.message || 'License is not activated. Please contact your administrator.');
        }
      } catch (error) {
        // API failed → allow login (offline mode):
        console.error('License check failed:', error);
        window.location.hash = newUser.role === 'restaurant_admin' ? '#/hotel/restaurant/rooms' : '#/hotel/dashboard';
      }
      return;
    }

    // Default fallback:
    window.location.hash = '#/hotel/dashboard';
    return;
  };

  const loginWithGoogle = async (credential: string): Promise<void> => {
    const response = await api.post("/auth/google", { credential });
    const { token: newToken, user: newUser } = response.data.data;
    localStorage.setItem("pms_token", newToken);
    localStorage.setItem("pms_user", JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
    // Set default hotel context if user has one
    if (newUser.hotelId) {
      setCurrentHotelIdState(newUser.hotelId);
      localStorage.setItem("pms_hotel_ctx", newUser.hotelId);
    } else {
      setCurrentHotelIdState(null);
      localStorage.removeItem("pms_hotel_ctx");
    }
  };

  const logout = () => {
    localStorage.removeItem("pms_token");
    localStorage.removeItem("pms_user");
    localStorage.removeItem("pms_hotel_ctx");
    setUser(null);
    setToken(null);
    setCurrentHotelIdState(null);
  };

  const setCurrentHotelId = (hotelId: string | null) => {
    setCurrentHotelIdState(hotelId);
    if (hotelId) {
      localStorage.setItem("pms_hotel_ctx", hotelId);
    } else {
      localStorage.removeItem("pms_hotel_ctx");
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        login,
        loginWithGoogle,
        logout,
        currentHotelId,
        setCurrentHotelId,
        isAdmin,
        isSuperAdmin,
        licenseExpiryDate,
        licenseStatus,
        isTrialPeriod,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
