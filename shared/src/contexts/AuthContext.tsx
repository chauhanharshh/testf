import { createContext, useContext, useState, useEffect, useMemo, ReactNode } from "react";
import api from "../services/api";
import { isTauri } from "@tauri-apps/api/core";

const isDesktop = typeof window !== "undefined" && isTauri();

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
  isPMSUser: boolean;
  isRestaurantUser: boolean;
  businessDay: string | null;
  refreshBusinessDay: () => Promise<void>;
  restaurantBusinessDay: string | null;
  refreshRestaurantBusinessDay: () => Promise<void>;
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
  const [businessDay, setBusinessDay] = useState<string | null>(null);
  const [restaurantBusinessDay, setRestaurantBusinessDay] = useState<string | null>(null);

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
  const isRestaurantUser = user?.role === "restaurant_admin" || user?.role === "restaurant_staff";
  const isPMSUser = !isRestaurantUser; // Admin is effectively both, but usually PMS-first or handled separately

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

  const refreshBusinessDay = async () => {
    if (!currentHotelId || !token) return;
    try {
      const res = await api.get(`/hotel/${currentHotelId}/business-day`);
      if (res.data.status === 'success') {
        setBusinessDay(res.data.data);
      }
    } catch (err) {
      console.error("Failed to fetch business day:", err);
    }
  };

  const refreshRestaurantBusinessDay = async () => {
    if (!currentHotelId || currentHotelId === 'null') return;
    try {
      const res = await api.get(`/restaurant/business-day?hotelId=${currentHotelId}`);
      if (res.data.status === 'success') {
        setRestaurantBusinessDay(res.data.data);
      }
    } catch (err) {
      console.error("Failed to fetch restaurant business day:", err);
    }
  };

  useEffect(() => {
    refreshBusinessDay();
    refreshRestaurantBusinessDay();
  }, [currentHotelId, token]);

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

    const getHomePath = (userRole: string) => {
      const base = isDesktop ? '#/' : '/';
      if (userRole === 'super_admin') return `${base}admin/dashboard`;
      if (userRole === 'admin') return `${base}admin/dashboard`;
      if (userRole === 'restaurant_admin' || userRole === 'restaurant_staff') return isDesktop ? '#/rms/dashboard' : '/hotel/restaurant/rooms';
      return `${base}hotel/dashboard`;
    };

    // --- LOGIN SUCCESS HANDLER ---
    if (newUser.role === 'super_admin') {
      window.location.hash = getHomePath(newUser.role);
      return;
    }

    if (newUser.role === 'admin') {
      const licenseKey = localStorage.getItem(`license_${newUser.id}`);
      if (!licenseKey) {
        if (isDesktop) window.location.hash = '#/activate-license';
        // Browser navigation is handled by LoginPage useEffect
        return;
      }
      if (isDesktop) window.location.hash = getHomePath(newUser.role);
      return;
    }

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
          if (res.data.adminId && res.data.licenseKey) {
            localStorage.setItem(`license_${res.data.adminId}`, res.data.licenseKey);
          }
          if (isDesktop) window.location.hash = getHomePath(newUser.role);
        } else {
          logout();
          alert(res.data.message || 'License is not activated. Please contact your administrator.');
        }
      } catch (error) {
        console.error('License check failed:', error);
        if (isDesktop) window.location.hash = getHomePath(newUser.role);
      }
      return;
    }

    if (isDesktop) window.location.hash = getHomePath(newUser.role);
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

  const authValue = useMemo(() => ({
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
    isPMSUser,
    isRestaurantUser,
    businessDay,
    refreshBusinessDay,
    restaurantBusinessDay,
    refreshRestaurantBusinessDay,
  }), [
    user,
    token,
    loading,
    currentHotelId,
    isAdmin,
    isSuperAdmin,
    licenseExpiryDate,
    licenseStatus,
    isTrialPeriod,
    isPMSUser,
    isRestaurantUser,
    businessDay,
    restaurantBusinessDay,
  ]);

  return (
    <AuthContext.Provider value={authValue}>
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
