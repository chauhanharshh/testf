import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";
import type { ReactNode } from "react";
import api from "../services/api.js";
import { useAuth } from "./AuthContext.js";
import { toast } from "sonner";

const DEFAULT_SYSTEM_SETTINGS: SystemSettings = {
  id: "default",
  globalSidebarColor: "#1F2937",
  globalHeaderColor: "#ffffff",
  globalAccentColor: "#C6A75E",
  enableRestaurantMultiHotel: false,
  enableRestaurantModifyKOT: false,
  enableRestaurantCancelKOT: false,
};

// ── TYPE DEFINITIONS ─────────────────────────────────────────────
export interface Hotel {
  id: string;
  name: string;
  brandName?: string | null;
  logoUrl?: string | null;
  address?: string;
  city?: string;
  state?: string;
  phone?: string;
  email?: string;
  website?: string;
  gstNumber?: string;
  checkInTime: string;
  checkOutTime: string;
  taxRate: number | string;
  currency: string;
  isActive: boolean;
  createdAt: string;
  // Optional UI-only/legacy fields
  floors?: number;
  totalRooms?: number;
  rating?: number;
  posBossMode?: boolean;
  // Theme Settings
  sidebarColor?: string;
  headerColor?: string;
  accentColor?: string;
  isCustomTheme?: boolean;
  showAllRooms?: boolean;
  // Invoice Settings
  invoiceShowCustomLines?: boolean;
  invoiceLine1?: string | null;
  invoiceLine2?: string | null;
  invoiceLine1Size?: number | null;
  invoiceLine2Size?: number | null;
  invoiceHotelNameColor?: string | null;
  invoiceHeaderColor?: string | null;
  showInvoiceWatermark?: boolean | null;
  restaurantRoomCardColor?: string | null;
  restaurantRoomCardTextColor?: string | null;
  restaurantGstEnabled?: boolean;
  restaurantServiceChargeEnabled?: boolean;
}

export interface SystemSettings {
  id: string;
  globalSidebarColor: string;
  globalHeaderColor: string;
  globalAccentColor: string;
  enableRestaurantMultiHotel?: boolean;
  enableRestaurantModifyKOT?: boolean;
  enableRestaurantCancelKOT?: boolean;
}

export interface Company {
  id: string;
  hotelId: string;
  name: string;
  gstNumber?: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  address?: string;
  creditLimit?: number | string;
  paymentTerms?: string;
  isActive: boolean;
}

export interface AppUser {
  id: string;
  username: string;
  fullName: string;
  email?: string;
  phone?: string;
  role: string;
  hotelId?: string;
  password?: string;
  isActive: boolean;
  createdAt: string;
  hotel?: { id: string; name: string };
}

export interface Room {
  id: string;
  hotelId: string;
  roomNumber: string;
  floor: number;
  typeId: string;
  roomType?: { id: string; name: string; basePrice: number; taxRate: number };
  status: "vacant" | "occupied" | "cleaning" | "maintenance";
  restaurantStatus: "vacant" | "kot_open" | "bill_generated";
  basePrice: number | string;
  taxRate: number | string;
  maxOccupancy: number;
  maintenanceNote?: string;
}

export interface DashboardStats {
  totalHotels: number;
  totalRooms: number;
  occupiedRooms: number;
  vacantRooms: number;
  occupancyRate: number;
  todayReservations: number;
  todayCheckIns: number;
}

export interface Booking {
  id: string;
  hotelId: string;
  roomId?: string;
  plan?: string;
  roomNumber?: string;
  guestName: string;
  guestPhone: string;
  guestEmail?: string;
  idProof?: string;
  addressLine?: string;
  checkInDate: string;
  checkOutDate: string;
  checkInTime?: string;
  checkOutTime?: string;
  adults: number;
  children: number;
  totalAmount: number | string;
  advanceAmount: number | string;
  status: "pending" | "confirmed" | "checked_in" | "checked_out" | "cancelled";
  source: string;
  specialRequests?: string;
  room?: Room;
  bill?: Bill;
  companyId?: string;
  company?: Company;
  companyName?: string;
  companyGst?: string;
  comingFrom?: string;
  goingTo?: string;
  purposeOfVisit?: string;
  marketSegment?: string;
  businessSource?: string;
  vehicleDetails?: string;
  registrationNumber?: string;
  remarks?: string;
  roomPrice?: number;
  finalPayment?: number;
  paymentMode?: string;
  paymentMethod?: string;
  reservation?: any;
  createdAt?: string;
  updatedAt?: string;
}

export interface Bill {
  id: string;
  hotelId: string;
  bookingId: string;
  roomCharges: number | string;
  restaurantCharges: number | string;
  miscCharges: number | string;
  subtotal: number | string;
  discount: number | string;
  taxAmount: number | string;
  totalAmount: number | string;
  paidAmount: number | string;
  balanceDue: number | string;
  status: string;
  createdAt: string;
  booking?: Partial<Booking>;
  invoice?: Partial<Invoice>;
}

export interface BillItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;
  type: string;
}

export interface Invoice {
  id: string;
  hotelId: string;
  billId: string;
  invoiceNumber: string;
  type: 'ROOM' | 'RESTAURANT';
  subtotal: number | string;
  cgst: number | string;
  sgst: number | string;
  totalAmount: number | string;
  status: string;
  invoiceDate: string;
  createdAt: string;
  bill?: Partial<Bill>;

  // Override fields
  guestName?: string;
  phone?: string;
  email?: string;
  address?: string;
  company?: string;
  idProofType?: string;
  idProofNumber?: string;
  checkInDate?: string;
  checkInTime?: string;
  checkOutDate?: string;
  checkOutTime?: string;
  roomNumber?: string;
  registrationNumber?: string;
  plan?: string;
  adults?: number;
  children?: number;
  roomRent?: number;
  otherCharges?: number;
  miscCharges?: number;
  advancePaid?: number;
  discount?: number;
  netPayable?: number;
  remarks?: string;
  isModified?: boolean;
  modifiedAt?: string;
}

export interface Vendor {
  id: string;
  hotelId: string;
  name: string;
  category: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  address?: string;
  gstNumber?: string;
  notes?: string;
  totalOrders: number;
  totalPaid: number;
}

export interface RoomBlock {
  id: string;
  hotelId: string;
  roomId: string;
  roomNumber: string;
  reason: string;
  fromDate: string;
  toDate: string;
  blockedBy: string;
  isActive: boolean;
}

export interface PettyCash {
  id: string;
  hotelId: string;
  date: string;
  description: string;
  type: "receipt" | "payment";
  amount: number;
  category: string;
  balance: number;
}

export interface Liability {
  id: string;
  hotelId: string;
  vendorName: string;
  vendorType: string;
  description: string;
  amount: number;
  paidAmount: number;
  dueDate: string;
  status: "pending" | "partial" | "paid";
  paymentHistory: Array<{ date: string; amount: number; mode: string }>;
}

export interface Expense {
  id: string;
  hotelId: string;
  category: string;
  description: string;
  amount: number | string;
  payee: string;
  paymentMethod: string;
  expenseDate: string;
  receiptNumber?: string;
}

export interface AdvancePayment {
  id: string;
  hotelId: string;
  bookingId?: string;
  guestName: string;
  amount: number | string;
  usedAmount: number | string;
  paymentMethod: string;
  status: string;
  remarks?: string;
  paymentDate: string;
  booking?: Partial<Booking>;
}

export interface MiscCharge {
  id: string;
  hotelId: string;
  bookingId?: string;
  category: string;
  description: string;
  amount: number | string;
  quantity: number;
  addedToFinalBill: boolean;
  chargeDate: string;
  booking?: Partial<Booking>;
}

export interface PaymentVoucher {
  id: string;
  hotelId: string;
  voucherNumber: string;
  payee: string;
  amount: number | string;
  paymentMethod: string;
  purpose: string;
  voucherDate: string;
}

export interface RestaurantCategory {
  id: string;
  hotelId: string;
  name: string;
  description?: string;
  sortOrder: number;
  isActive: boolean;
  menuItems?: RestaurantItem[];
}

export interface RestaurantTable {
  id: string;
  hotelId: string;
  name: string;
  capacity: number;
  isActive: boolean;
}

export interface RestaurantItem {
  id: string;
  hotelId: string;
  categoryId: string;
  itemName: string;
  description?: string;
  price: number | string;
  taxRate: number | string;
  isAvailable: boolean;
  isVeg: boolean;
  preparationTime?: number;
  category?: RestaurantCategory;
}

export interface RestaurantOrder {
  id: string;
  hotelId: string;
  orderNumber: string;
  bookingId?: string;
  tableNumber?: string;
  guestName?: string;
  stewardId?: string;
  stewardName?: string;
  discount?: number | string;
  subtotal: number | string;
  gst: number | string;
  serviceCharge?: number | string;
  totalAmount: number | string;
  status: string;
  paymentMethod?: string;
  invoicedAt?: string;
  createdAt: string;
  orderItems?: RestaurantOrderItem[];
  booking?: {
    id: string;
    guestName: string;
    room?: {
      roomNumber: string;
    }
  }
}

export interface RestaurantOrderItem {
  id: string;
  orderId: string;
  menuItemId: string;
  quantity: number;
  price: number | string;
  itemTotal: number | string;
  specialNote?: string;
  menuItem?: RestaurantItem;
}

// CloneOptions kept for future admin clone API calls
export interface CloneOptions {
  roomStructure: boolean;
  roomTypesPricing: boolean;
  restaurantMenu: boolean;
  restaurantCategories: boolean;
  taxSettings: boolean;
}

// ── CONTEXT TYPE ─────────────────────────────────────────────────
interface PMSContextType {
  // Loading/error
  isLoading: boolean;
  error: string | null;
  refreshAll: (silent?: boolean) => void;
  dashboardStats: DashboardStats | null;
  activeHotel: Hotel | null;

  // System Settings
  systemSettings: SystemSettings | null;
  updateSystemSettings: (updates: Partial<SystemSettings>) => Promise<void>;

  // Hotels
  hotels: Hotel[];
  addHotel: (h: Omit<Hotel, "id" | "createdAt">) => Promise<string>;
  updateHotel: (id: string, updates: Partial<Hotel>) => Promise<void>;
  deleteHotel: (id: string) => Promise<void>;
  cloneHotelData: (sourceId: string, targetId: string, options: CloneOptions) => Promise<void>;

  // Companies
  companies: Company[];
  addCompany: (c: Omit<Company, "id">) => Promise<void>;
  updateCompany: (id: string, updates: Partial<Company>) => Promise<void>;
  deleteCompany: (id: string) => Promise<void>;
  toggleCompanyStatus: (id: string) => Promise<void>;

  // Users
  appUsers: AppUser[];
  addUser: (u: any) => Promise<any>;
  updateUser: (id: string, updates: any) => Promise<void>;
  deleteUser: (id: string) => Promise<void>;

  // Rooms
  rooms: Room[];
  addRoom: (r: any) => Promise<void>;
  updateRoom: (id: string, updates: Partial<Room>) => Promise<void>;
  deleteRoom: (id: string) => Promise<void>;

  // Bookings
  bookings: Booking[];
  addBooking: (b: any) => Promise<any>;
  walkInCheckIn: (data: any) => Promise<{ booking: Booking; bill: Bill }>;
  updateBooking: (id: string, updates: Partial<Booking>) => Promise<void>;

  // Bills
  bills: Bill[];
  addBill: (bill: any) => Promise<any>;
  updateBill: (id: string, updates: Partial<Bill>) => Promise<void>;

  // Invoices
  invoices: Invoice[];
  addInvoice: (inv: any) => Promise<Invoice>;
  updateInvoice: (id: string, updates: Partial<Invoice>) => Promise<void>;
  payInvoice: (id: string, paymentMode: string) => Promise<Invoice>;

  // Expenses
  expenses: Expense[];
  addExpense: (exp: any) => Promise<any>;
  updateExpense: (id: string, updates: Partial<Expense>) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;

  // Advances
  advances: AdvancePayment[];
  addAdvance: (adv: any) => Promise<any>;
  updateAdvance: (id: string, updates: Partial<AdvancePayment>) => Promise<void>;

  // Misc Charges
  miscCharges: MiscCharge[];
  addMiscCharge: (mc: any) => Promise<any>;
  updateMiscCharge: (id: string, updates: Partial<MiscCharge>) => Promise<void>;
  deleteMiscCharge: (id: string) => Promise<void>;

  // Vouchers
  vouchers: PaymentVoucher[];
  addVoucher: (v: any) => Promise<any>;
  updateVoucher: (id: string, updates: Partial<PaymentVoucher>) => Promise<void>;
  deleteVoucher: (id: string) => Promise<void>;

  // Restaurant
  restaurantCategories: RestaurantCategory[];
  addCategory: (cat: any) => Promise<any>;
  updateCategory: (id: string, updates: Partial<RestaurantCategory>) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;

  restaurantItems: RestaurantItem[];
  addItem: (item: any) => Promise<any>;
  updateItem: (id: string, updates: Partial<RestaurantItem>) => Promise<void>;
  deleteItem: (id: string) => Promise<void>;

  restaurantOrders: RestaurantOrder[];
  addOrder: (order: any) => Promise<any>;
  updateOrder: (id: string, updates: any) => Promise<void>;
  generateOrderInvoice: (id: string | {
    hotelId?: string;
    roomId?: string;
    tableNumber?: string;
    roomNumber?: string;
    steward?: string;
    items: any[];
    subtotal: number;
    serviceCharge: number;
    netPayable: number;
    kotIds: string[];
  }, hotelId?: string) => Promise<Invoice>;
  generateKOTAndInvoice: (id: string, hotelId?: string) => Promise<{ kot: any; invoice: Invoice }>;
  payRestaurantInvoice: (id: string, paymentMethod: string, hotelId?: string) => Promise<Invoice>;
  getCheckedInRooms: (hotelId?: string) => Promise<Array<{ id: string; guestName: string; room: { roomNumber: string } }>>;

  // KOT Management
  restaurantKOTs: any[];
  refreshRestaurantKOTs: (status?: string, hotelId?: string, date?: string) => Promise<any[]>;
  clearRestaurantKOTsForRoom: (roomId: string) => void;
  getKOTs: (status?: string, hotelId?: string, date?: string) => Promise<any[]>;
  updateKOT: (id: string, updates: any) => Promise<void>;
  deleteKOT: (id: string, hotelId?: string, reason?: string) => Promise<void>;
  convertKOTToInvoice: (kotId: string, hotelId?: string) => Promise<Invoice>;

  // Restaurant Tables
  restaurantTables: RestaurantTable[];
  refreshTables: (hotelId?: string) => Promise<RestaurantTable[]>;
  addTable: (data: any) => Promise<any>;
  updateTable: (id: string, data: any) => Promise<void>;
  deleteTable: (id: string, hotelId?: string) => Promise<void>;


  // Legacy compat (not used but some pages might rely on these)
  restaurantExpenses: Expense[];
  addRestaurantExpense: (exp: any) => Promise<void>;
  updateRestaurantExpense: (id: string, updates: any) => Promise<void>;
  deleteRestaurantExpense: (id: string) => Promise<void>;

  // Vendors
  vendors: Vendor[];
  addVendor: (v: any) => Promise<any>;
  updateVendor: (id: string, updates: Partial<Vendor>) => Promise<void>;
  deleteVendor: (id: string) => Promise<void>;

  // Room Blocks
  roomBlocks: RoomBlock[];
  addRoomBlock: (b: any) => Promise<any>;
  updateRoomBlock: (id: string, updates: Partial<RoomBlock>) => Promise<void>;
  deleteRoomBlock: (id: string) => Promise<void>;

  // Petty Cash
  pettyCash: PettyCash[];
  addPettyCash: (txn: any) => Promise<any>;
  deletePettyCash: (id: string) => Promise<void>;

  // Liabilities
  liabilities: Liability[];
  addLiability: (l: any) => Promise<any>;
  updateLiability: (id: string, updates: Partial<Liability>) => Promise<void>;
  addLiabilityPayment: (id: string, payment: any) => Promise<void>;
  deleteLiability: (id: string) => Promise<void>;

  cancelBooking: (id: string) => Promise<void>;

  // QR Scanner Global State
  isQRScannerOpen: boolean;
  setIsQRScannerOpen: (open: boolean) => void;
  scannedBooking: Booking | null;
  setScannedBooking: (booking: Booking | null) => void;
  isConfirmingQRCheckIn: boolean;
  handleQRScan: (data: string) => void;
  confirmQRCheckIn: () => Promise<void>;
}

const PMSContext = createContext<PMSContextType | undefined>(undefined);

// ── HELPER: pull hotelId for API calls ───────────────────────────
function getHotelParam(hotelId?: string | null) {
  return hotelId ? { params: { hotelId } } : {};
}

export function PMSProvider({ children }: { children: ReactNode }) {
  const { user, currentHotelId, token, setCurrentHotelId, isPMSUser } = useAuth();

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isQRScannerOpen, setIsQRScannerOpen] = useState(false);
  const [scannedBooking, setScannedBooking] = useState<Booking | null>(null);
  const [isConfirmingQRCheckIn, setIsConfirmingQRCheckIn] = useState(false);

  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [appUsers, setAppUsers] = useState<AppUser[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [advances, setAdvances] = useState<AdvancePayment[]>([]);
  const [miscCharges, setMiscCharges] = useState<MiscCharge[]>([]);
  const [vouchers, setVouchers] = useState<PaymentVoucher[]>([]);
  const [restaurantCategories, setRestaurantCategories] = useState<RestaurantCategory[]>([]);
  const [restaurantItems, setRestaurantItems] = useState<RestaurantItem[]>([]);
  const [restaurantOrders, setRestaurantOrders] = useState<RestaurantOrder[]>([]);
  const [restaurantKOTs, setRestaurantKOTs] = useState<any[]>([]);
  const [restaurantTables, setRestaurantTables] = useState<RestaurantTable[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [systemSettings, setSystemSettings] = useState<SystemSettings>(() => {
    try {
      const cached = localStorage.getItem("systemSettings_theme");
      return cached ? JSON.parse(cached) : DEFAULT_SYSTEM_SETTINGS;
    } catch {
      return DEFAULT_SYSTEM_SETTINGS;
    }
  });

  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [roomBlocks, setRoomBlocks] = useState<RoomBlock[]>([]);
  const [pettyCash, setPettyCash] = useState<PettyCash[]>([]);
  const [liabilities, setLiabilities] = useState<Liability[]>([]);
  const [dashboardStats, setDashboardStats] = useState<DashboardStats | null>(null);
  const invalidHotelIds = useRef<Set<string>>(new Set());

  // Removed auto-select for specific hotel "Suvidha Deluxe"
  // This ensures that "All Hotels" selection is respected throughout the app.

  // Fetch system settings (theme) only after authentication
  useEffect(() => {
    if (!user || !token) return;

    const fetchTheme = async () => {
      try {
        const res = await api.get("/system-settings/theme");
        if (res.data?.data) {
          const newSettings = res.data.data;
          setSystemSettings(newSettings);
          localStorage.setItem("systemSettings_theme", JSON.stringify(newSettings));
        }
      } catch (err) {
        console.error("Failed to fetch system theme (using fallback):", err);
        // Fallback to localStorage if not already set or default
        const cached = localStorage.getItem("systemSettings_theme");
        if (cached) {
          try {
            setSystemSettings(JSON.parse(cached));
          } catch (e) {
            setSystemSettings(DEFAULT_SYSTEM_SETTINGS);
          }
        } else {
          setSystemSettings(DEFAULT_SYSTEM_SETTINGS);
        }
      }
    };
    fetchTheme();
  }, [user, token]);

  const fetchAll = useCallback(async (silent = false) => {
    // Phase 1 Fix: Guard against missing token during early mount/race conditions
    if (!user || !token) return;

    if (!silent) setIsLoading(true);
    if (!silent) setError(null);
    try {
      const isPMSApp = isPMSUser;
      const isRestaurantRole = user.role === 'restaurant_staff' || user.role === 'restaurant_admin';

      // Restaurant Admin gets all admin hotels to switch between them
      // Restaurant Staff only gets their assigned hotel
      const adminIdParam = user.role === 'restaurant_admin' && user.hotel?.adminId
        ? `?adminId=${user.hotel.adminId}`
        : "";
      const hotelsRes = await api.get(`/hotels${adminIdParam}`);
      let fetchedHotels: Hotel[] = hotelsRes.data?.data || [];

      // For hotel-role users, list endpoint can return an empty array even when a valid hotelId exists.
      // Fallback to a direct single-hotel fetch so full hotel details are always available in context.
      if (
        fetchedHotels.length === 0 &&
        user.role !== "admin" &&
        user.role !== "super_admin"
      ) {
        let hId: string | null | undefined = currentHotelId || user.hotelId || user.hotel?.id;
        // Strip any appended suffixes like :1 during fallback to prevent 404s
        if (hId && typeof hId === 'string' && hId.includes(':')) {
          hId = hId.split(':')[0];
        }
        
        // Skip blacklisted IDs that have already returned 404 in this session
        if (hId && invalidHotelIds.current.has(hId)) {
          hId = null;
        }

        if (hId) {
          try {
            const singleHotelRes = await api.get(`/hotels/${hId}`);
            const singleHotel = singleHotelRes.data?.data;
            if (singleHotel) {
              fetchedHotels = Array.isArray(singleHotel) ? singleHotel : [singleHotel];
            }
          } catch (singleHotelErr: any) {
            console.error("Fallback single hotel fetch failed:", singleHotelErr);
            // If the hotel is not found (404), clear the stale context and blacklist the ID to prevent loops
            if (singleHotelErr.response?.status === 404) {
              const hIdStr = hId as string;
              console.warn(`Context ID 404 detected for ${hIdStr}. Blacklisting ID and clearing context.`);
              invalidHotelIds.current.add(hIdStr);
              (setCurrentHotelId as any)(null);
            }
          }
        }
      }

      setHotels(fetchedHotels);

      const effectiveHotelId = currentHotelId || (user.role === "admin" ? null : user.hotelId);
      const consolidatedQp = effectiveHotelId ? `?hotelId=${effectiveHotelId}` : "";
      const isConsolidatedFetch = !currentHotelId && (user.role === "admin" ||
        ((user.role === "restaurant_staff" || user.role === "restaurant_admin") && fetchedHotels.length > 1));

      const uniqueById = <T extends { id: string }>(items: T[]) =>
        Array.from(new Map(items.map((item) => [item.id, item])).values());

      const aggregateByHotel = async (endpoint: string) => {
        const hotelIds: string[] = fetchedHotels.map((h: Hotel) => h.id);
        if (hotelIds.length === 0) return [];

        // Phase 2 Fix: Inject token directly as fallback for parallel calls
        const requestConfig = {
          headers: { Authorization: `Bearer ${token}` }
        };

        const settled = await Promise.allSettled(
          hotelIds.map((id: string) => api.get(`${endpoint}?hotelId=${id}`, requestConfig))
        );

        const merged = settled
          .filter((result): result is PromiseFulfilledResult<any> => result.status === "fulfilled")
          .flatMap((result) => result.value.data?.data || []);

        return uniqueById(merged);
      };

      if (isConsolidatedFetch) {
        const [
          users,
          roomsData,
          bookingsData,
          billsData,
          invoicesData,
          expensesData,
          advancesData,
          miscData,
          vouchersData,
          categoriesData,
          menuData,
          ordersData,
          tablesData,
          companiesData,
          vendorsData,
          roomBlocksData,
          pettyCashData,
          liabilitiesData,
          statsSettled,
        ] = await Promise.all([
          !isRestaurantRole ? aggregateByHotel(`/users`) : Promise.resolve([]),
          aggregateByHotel(`/rooms`),
          !isRestaurantRole ? aggregateByHotel(`/bookings`) : Promise.resolve([]),
          !isRestaurantRole ? aggregateByHotel(`/bills`) : Promise.resolve([]),
          !isRestaurantRole ? aggregateByHotel(`/invoices`) : Promise.resolve([]),
          !isRestaurantRole ? aggregateByHotel(`/expenses`) : Promise.resolve([]),
          !isRestaurantRole ? aggregateByHotel(`/advances`) : Promise.resolve([]),
          !isRestaurantRole ? aggregateByHotel(`/misc-charges`) : Promise.resolve([]),
          !isRestaurantRole ? aggregateByHotel(`/vouchers`) : Promise.resolve([]),
          !isRestaurantRole && !isPMSApp ? aggregateByHotel(`/restaurant/categories`) : Promise.resolve([]),
          !isRestaurantRole && !isPMSApp ? aggregateByHotel(`/restaurant/menu`) : Promise.resolve([]),
          !isRestaurantRole && !isPMSApp ? aggregateByHotel(`/restaurant/orders`) : Promise.resolve([]),
          !isRestaurantRole && !isPMSApp ? aggregateByHotel(`/restaurant/tables`) : Promise.resolve([]),
          !isRestaurantRole ? aggregateByHotel(`/companies`) : Promise.resolve([]),
          Promise.resolve([]), // vendors
          !isRestaurantRole ? aggregateByHotel(`/room-blocks`) : Promise.resolve([]),
          !isRestaurantRole ? aggregateByHotel(`/petty-cash`) : Promise.resolve([]),
          !isRestaurantRole ? aggregateByHotel(`/liabilities`) : Promise.resolve([]),
          !isRestaurantRole
            ? Promise.allSettled(fetchedHotels.map((h: Hotel) => api.get(`/hotels/${h.id}/stats`, { headers: { Authorization: `Bearer ${token}` } })))
            : Promise.resolve([]),
        ]);

        setAppUsers(Array.isArray(users) ? users : []);
        setRooms(Array.isArray(roomsData) ? roomsData : []);
        setBookings(Array.isArray(bookingsData) ? bookingsData : []);
        setBills(Array.isArray(billsData) ? billsData : []);
        setInvoices(Array.isArray(invoicesData) ? invoicesData : []);
        setExpenses(Array.isArray(expensesData) ? expensesData : []);
        setAdvances(Array.isArray(advancesData) ? advancesData : []);
        setMiscCharges(Array.isArray(miscData) ? miscData : []);
        setVouchers(Array.isArray(vouchersData) ? vouchersData : []);
        setRestaurantCategories(Array.isArray(categoriesData) ? categoriesData : []);
        setRestaurantItems(Array.isArray(menuData) ? menuData : []);
        setRestaurantOrders(Array.isArray(ordersData) ? ordersData : []);
        setRestaurantTables(Array.isArray(tablesData) ? tablesData : []);
        setCompanies(Array.isArray(companiesData) ? companiesData : []);
        setVendors(Array.isArray(vendorsData) ? vendorsData : []);
        setRoomBlocks(Array.isArray(roomBlocksData) ? roomBlocksData : []);
        setPettyCash(Array.isArray(pettyCashData) ? pettyCashData : []);
        setLiabilities(Array.isArray(liabilitiesData) ? liabilitiesData : []);

        const statsList = statsSettled
          .filter((result): result is PromiseFulfilledResult<any> => result.status === "fulfilled")
          .map((result) => result.value.data?.data)
          .filter(Boolean);

        statsSettled.forEach((result, index) => {
          if (result.status === "rejected") {
            const failedHotelId = fetchedHotels[index]?.id;
            console.error(`Dashboard stats API failed for /hotels/${failedHotelId}/stats`, result.reason);
          }
        });

        const totalRooms = statsList.reduce((sum: number, item: any) => sum + Number(item.totalRooms || 0), 0);
        const occupiedRooms = statsList.reduce((sum: number, item: any) => sum + Number(item.occupiedRooms || 0), 0);
        const vacantRooms = statsList.reduce((sum: number, item: any) => sum + Number(item.vacantRooms || 0), 0);
        const todayReservations = statsList.reduce((sum: number, item: any) => sum + Number(item.todayReservations || 0), 0);
        const todayCheckIns = statsList.reduce((sum: number, item: any) => sum + Number(item.todayCheckIns || 0), 0);
        const occupancyRate = totalRooms > 0 ? Number(((occupiedRooms / totalRooms) * 100).toFixed(2)) : 0;

        setDashboardStats({
          totalHotels: fetchedHotels.length,
          totalRooms,
          occupiedRooms,
          vacantRooms,
          occupancyRate,
          todayReservations,
          todayCheckIns,
        });
      } else {
        const config = { headers: { Authorization: `Bearer ${token}` } };

        // Prune API calls for restaurant roles to avoid 403 errors
        const [
          usersRes,
          roomsRes,
          bookingsRes,
          billsRes,
          invoicesRes,
          expensesRes,
          advancesRes,
          miscRes,
          vouchersRes,
          catsRes,
          menuRes,
          ordersRes,
          tablesRes,
          companiesRes,
          vendorsRes,
          roomBlocksRes,
          pettyCashRes,
          liabilitiesRes,
          statsRes,
        ] = await Promise.allSettled([
          !isRestaurantRole ? api.get(`/users${consolidatedQp}`, config) : Promise.resolve({ data: { data: [] } }),
          api.get(`/rooms${consolidatedQp}`, config),
          !isRestaurantRole ? api.get(`/bookings${consolidatedQp}`, config) : Promise.resolve({ data: { data: [] } }),
          !isRestaurantRole ? api.get(`/bills${consolidatedQp}`, config) : Promise.resolve({ data: { data: [] } }),
          !isRestaurantRole ? api.get(`/invoices${consolidatedQp}`, config) : Promise.resolve({ data: { data: [] } }),
          !isRestaurantRole ? api.get(`/expenses${consolidatedQp}`, config) : Promise.resolve({ data: { data: [] } }),
          !isRestaurantRole ? api.get(`/advances${consolidatedQp}`, config) : Promise.resolve({ data: { data: [] } }),
          !isRestaurantRole ? api.get(`/misc-charges${consolidatedQp}`, config) : Promise.resolve({ data: { data: [] } }),
          !isRestaurantRole ? api.get(`/vouchers${consolidatedQp}`, config) : Promise.resolve({ data: { data: [] } }),
          !isPMSApp ? api.get(`/restaurant/categories${consolidatedQp}`, config) : Promise.resolve({ data: { data: [] } }),
          !isPMSApp ? api.get(`/restaurant/menu${consolidatedQp}`, config) : Promise.resolve({ data: { data: [] } }),
          !isPMSApp ? api.get(`/restaurant/orders${consolidatedQp}`, config) : Promise.resolve({ data: { data: [] } }),
          !isPMSApp ? api.get(`/restaurant/tables${consolidatedQp}`, config) : Promise.resolve({ data: { data: [] } }),
          !isRestaurantRole ? api.get(`/companies${consolidatedQp}`, config) : Promise.resolve({ data: { data: [] } }),
          Promise.resolve({ data: { data: [] } }), // vendors placeholder
          !isRestaurantRole ? api.get(`/room-blocks${consolidatedQp}`, config) : Promise.resolve({ data: { data: [] } }),
          !isRestaurantRole ? api.get(`/petty-cash${consolidatedQp}`, config) : Promise.resolve({ data: { data: [] } }),
          !isRestaurantRole ? api.get(`/liabilities${consolidatedQp}`, config) : Promise.resolve({ data: { data: [] } }),
          !isRestaurantRole ? api.get(`/hotels${currentHotelId ? `/${currentHotelId}` : ""}/stats`, config) : Promise.resolve({ data: { data: {} } }),
        ]);


        const settledCalls: Array<[string, PromiseSettledResult<any>]> = [
          [`/users${consolidatedQp}`, usersRes],
          [`/rooms${consolidatedQp}`, roomsRes],
          [`/bookings${consolidatedQp}`, bookingsRes],
          [`/bills${consolidatedQp}`, billsRes],
          [`/invoices${consolidatedQp}`, invoicesRes],
          [`/expenses${consolidatedQp}`, expensesRes],
          [`/advances${consolidatedQp}`, advancesRes],
          [`/misc-charges${consolidatedQp}`, miscRes],
          [`/vouchers${consolidatedQp}`, vouchersRes],
          [`/restaurant/categories${consolidatedQp}`, catsRes],
          [`/restaurant/menu${consolidatedQp}`, menuRes],
          [`/restaurant/orders${consolidatedQp}`, ordersRes],
          [`/restaurant/tables${consolidatedQp}`, tablesRes],
          [`/companies${consolidatedQp}`, companiesRes],
          [`/room-blocks${consolidatedQp}`, roomBlocksRes],
          [`/petty-cash${consolidatedQp}`, pettyCashRes],
          [`/liabilities${consolidatedQp}`, liabilitiesRes],
          [`/hotels${currentHotelId ? `/${currentHotelId}` : ""}/stats`, statsRes],
        ];

        settledCalls.forEach(([endpoint, result]) => {
          if (result.status === "rejected") {
            console.error(`Dashboard data API failed for ${endpoint}`, result.reason);
          }
        });

        if (usersRes.status === "fulfilled") setAppUsers(Array.isArray(usersRes.value.data?.data) ? usersRes.value.data.data : []);
        if (roomsRes.status === "fulfilled") setRooms(Array.isArray(roomsRes.value.data?.data) ? roomsRes.value.data.data : []);
        if (bookingsRes.status === "fulfilled") setBookings(Array.isArray(bookingsRes.value.data?.data) ? bookingsRes.value.data.data : []);
        else setBookings([]);
        if (billsRes.status === "fulfilled") setBills(Array.isArray(billsRes.value.data?.data) ? billsRes.value.data.data : []);
        if (invoicesRes.status === "fulfilled") setInvoices(Array.isArray(invoicesRes.value.data?.data) ? invoicesRes.value.data.data : []);
        if (expensesRes.status === "fulfilled") setExpenses(Array.isArray(expensesRes.value.data?.data) ? expensesRes.value.data.data : []);
        if (advancesRes.status === "fulfilled") setAdvances(Array.isArray(advancesRes.value.data?.data) ? advancesRes.value.data.data : []);
        if (miscRes.status === "fulfilled") setMiscCharges(Array.isArray(miscRes.value.data?.data) ? miscRes.value.data.data : []);
        if (vouchersRes.status === "fulfilled") setVouchers(Array.isArray(vouchersRes.value.data?.data) ? vouchersRes.value.data.data : []);
        if (catsRes.status === "fulfilled") setRestaurantCategories(Array.isArray(catsRes.value.data?.data) ? catsRes.value.data.data : []);
        if (menuRes.status === "fulfilled") setRestaurantItems(Array.isArray(menuRes.value.data?.data) ? menuRes.value.data.data : []);
        if (ordersRes.status === "fulfilled") setRestaurantOrders(Array.isArray(ordersRes.value.data?.data) ? ordersRes.value.data.data : []);
        if (tablesRes.status === "fulfilled") setRestaurantTables(Array.isArray(tablesRes.value.data?.data) ? tablesRes.value.data.data : []);
        if (companiesRes.status === "fulfilled") setCompanies(Array.isArray(companiesRes.value.data?.data) ? companiesRes.value.data.data : []);

        if (vendorsRes.status === "fulfilled") setVendors(Array.isArray(vendorsRes.value.data?.data) ? vendorsRes.value.data.data : []);
        if (roomBlocksRes.status === "fulfilled") setRoomBlocks(Array.isArray(roomBlocksRes.value.data?.data) ? roomBlocksRes.value.data.data : []);
        if (pettyCashRes.status === "fulfilled") setPettyCash(Array.isArray(pettyCashRes.value.data?.data) ? pettyCashRes.value.data.data : []);
        if (liabilitiesRes.status === "fulfilled") setLiabilities(Array.isArray(liabilitiesRes.value.data?.data) ? liabilitiesRes.value.data.data : []);
        if (statsRes && (statsRes as any).status === "fulfilled") setDashboardStats((statsRes as any).value.data.data);
      }
    } catch (err: any) {
      if (!silent) setError(err.message || "Failed to load data");
      else console.error("Silent fetch error:", err);
    } finally {
      if (!silent) setIsLoading(false);
    }
  }, [user, token, currentHotelId]);

  useEffect(() => {
    if (!user || !token) return;

    fetchAll();
  }, [user, token, fetchAll]);

  useEffect(() => {
    if (!user || user.role !== "admin" || isLoading || hotels.length === 0) return;
    if (!currentHotelId) return;
    const exists = hotels.some((h) => h.id === currentHotelId);
    if (!exists) {
      (setCurrentHotelId as any)(null);
    }
  }, [user, currentHotelId, hotels, setCurrentHotelId, isLoading]);

  // Boss Mode fix: On initial page load, `hotels` is empty when fetchAll first runs,
  // so isBossAdmin is incorrectly computed as false, and categories/menu are fetched
  // only for the user's own hotel. Once hotels are loaded and Boss Mode is detected,
  // trigger a silent re-fetch so all hotels' data is loaded for the dropdown.
  const bossModeFetchedRef = useRef(false);
  useEffect(() => {
    if (!user || !token || hotels.length === 0) return;
    const currentUserHotel = hotels.find(h => h.id === currentHotelId);
    const isBossAdmin = user.role === "admin" || (currentUserHotel as any)?.posBossMode === true;
    if (isBossAdmin && !bossModeFetchedRef.current) {
      bossModeFetchedRef.current = true;
      fetchAll(true); // silent re-fetch with correct consolidated query
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hotels]);

  // Apply Theme CSS Variables
  useEffect(() => {
    const root = document.documentElement;
    let sidebarBg = "#1F2937";
    let headerBg = "#ffffff";
    let accentColor = "#C6A75E";

    if (systemSettings) {
      sidebarBg = systemSettings.globalSidebarColor || sidebarBg;
      headerBg = systemSettings.globalHeaderColor || headerBg;
      accentColor = systemSettings.globalAccentColor || accentColor;
    }

    if (currentHotelId) {
      const activeHotel = hotels.find(h => h.id === currentHotelId);
      if (activeHotel && activeHotel.isCustomTheme) {
        sidebarBg = activeHotel.sidebarColor || sidebarBg;
        headerBg = activeHotel.headerColor || headerBg;
        accentColor = activeHotel.accentColor || accentColor;
      }
    }

    root.style.setProperty("--sidebar-bg", sidebarBg || "#1F2937");
    root.style.setProperty("--header-bg", headerBg || "#ffffff");
    root.style.setProperty("--accent-color", accentColor || "#C6A75E");
  }, [currentHotelId, hotels, systemSettings]);

  // ── SYSTEM SETTINGS ──────────────────────────────────────────────
  const updateSystemSettings = async (updates: Partial<SystemSettings>) => {
    const res = await api.put("/system-settings/theme", updates);
    setSystemSettings(res.data.data);
  };

  // ── COMPANIES ──────────────────────────────────────────────────
  const addCompany = async (company: Omit<Company, "id" | "hotelId" | "isActive" | "createdAt" | "updatedAt"> & { hotelId: string }) => {
    const res = await api.post("/companies", company);
    if (!res.data?.data) throw new Error("Invalid response");
    setCompanies((prev) => [...prev, res.data.data]);
    return res.data;
  };

  const updateCompany = async (id: string, updates: Partial<Company>) => {
    const res = await api.put(`/companies/${id}`, updates);
    if (!res.data?.data) throw new Error("Invalid response");
    setCompanies((prev) => prev.map((c) => (c.id === id ? res.data.data : c)));
  };

  const deleteCompany = async (id: string) => {
    await api.delete(`/companies/${id}`);
    setCompanies((prev) => prev.filter((c) => c.id !== id));
  };

  const toggleCompanyStatus = async (id: string) => {
    const res = await api.patch(`/companies/${id}/status`);
    if (!res.data?.data) throw new Error("Invalid response");
    setCompanies((prev) => prev.map((c) => (c.id === id ? res.data.data : c)));
  };

  // ── HOTELS ──────────────────────────────────────────────────────
  const addHotel = async (h: Omit<Hotel, "id" | "createdAt">): Promise<string> => {
    const res = await api.post("/hotels", h);
    const newHotel = res.data.data;
    setHotels((prev) => [...prev, newHotel]);
    await fetchAll(true); // Ensure dashboard stats update instantly
    return newHotel.id;
  };

  const updateHotel = async (id: string, updates: Partial<Hotel>) => {
    const res = await api.put(`/hotels/${id}`, updates);
    setHotels((prev) => prev.map((h) => (h.id === id ? res.data.data : h)));
    await fetchAll(true); // refresh stats and other data
  };

  const deleteHotel = async (id: string) => {
    await api.delete(`/hotels/${id}`);
    setHotels((prev) => prev.filter((h) => h.id !== id));
    await fetchAll(true); // silent refresh to update dashboard stats
  };

  const cloneHotelData = async (sourceId: string, targetId: string, options: CloneOptions) => {
    await api.post(`/hotels/${sourceId}/clone`, { targetHotelId: targetId, options });
    await fetchAll();
  };

  // ── USERS ────────────────────────────────────────────────────────
  const addUser = async (u: any) => {
    const res = await api.post("/users", u);
    setAppUsers((prev) => [...prev, res.data.data]);
    return res.data.data;
  };

  const updateUser = async (id: string, updates: any) => {
    const res = await api.put(`/users/${id}`, updates);
    setAppUsers((prev) => prev.map((u) => (u.id === id ? res.data.data : u)));
  };

  const deleteUser = async (id: string) => {
    await api.delete(`/users/${id}`);
    setAppUsers((prev) => prev.filter((u) => u.id !== id));
  };

  // ── ROOMS ────────────────────────────────────────────────────────
  const addRoom = async (r: any) => {
    const res = await api.post("/rooms", r);
    const newRoom = res.data.data;
    setRooms((prev) => [...prev, newRoom]);
    return newRoom;
  };

  const updateRoom = async (id: string, updates: Partial<Room>) => {
    if (updates.status) {
      const res = await api.patch(`/rooms/${id}/status`, { status: updates.status, ...updates });
      setRooms((prev) => prev.map((r) => (r.id === id ? { ...r, ...res.data.data } : r)));
    } else {
      // Persist non-status field changes (basePrice, maxOccupancy, etc)
      try {
        const res = await api.put(`/rooms/${id}`, updates);
        setRooms((prev) => prev.map((r) => (r.id === id ? { ...r, ...res.data.data } : r)));
      } catch {
        // Fallback: optimistic update if endpoint not available
        setRooms((prev) => prev.map((r) => (r.id === id ? { ...r, ...updates } : r)));
      }
    }
  };

  const deleteRoom = async (id: string) => {
    await api.delete(`/rooms/${id}`);
    setRooms((prev) => prev.filter((r) => r.id !== id));
  };

  // ── BOOKINGS ─────────────────────────────────────────────────────
  const addBooking = async (b: any) => {
    // Fixed: reservation payload corrected for API
    // Pass the booking's hotelId as X-Hotel-ID header so the backend
    // availability check uses the correct hotel (not the admin's own hotel context)
    const targetHotelId = b.hotelId || currentHotelId || user?.hotelId;
    const config = targetHotelId ? { headers: { 'X-Hotel-ID': targetHotelId } } : {};
    const res = await api.post("/bookings/reservation", b, config);
    const newBooking = res.data.data;
    setBookings((prev) => [...prev, newBooking]);
    return newBooking;
  };


  const walkInCheckIn = async (data: any): Promise<{ booking: Booking; bill: Bill }> => {
    const res = await api.post("/bookings/walk-in", data);
    const { booking, bill } = res.data.data;

    // Targeted state updates instead of fetchAll() 
    setBookings(prev => [...prev, booking]);
    setBills(prev => [...prev, bill]);
    // Standard walk-in or group walk-in: Update all rooms in the state
    const roomIdsToUpdate = data.roomIds || [data.roomId];
    setRooms(prev => prev.map(r => roomIdsToUpdate.includes(r.id) ? { ...r, status: 'occupied' } : r));

    // Silent refresh for everything else (stats, etc.)
    fetchAll(true);

    return { booking, bill };
  };

  const updateBooking = async (id: string, updates: Partial<Booking>) => {
    if (updates.status === "checked_in") {
      const res = await api.put(`/bookings/${id}/check-in`, updates);
      const { booking, bill } = res.data.data;

      // Targeted state updates instead of fetchAll()
      setBookings((prev) => prev.map((b) => (b.id === id ? booking : b)));
      if (bill) setBills(prev => [...prev, bill]);
      setRooms(prev => prev.map(r => r.id === booking.roomId ? { ...r, status: 'occupied' } : r));

      // Silent refresh for context sync
      fetchAll(true);
    } else if (updates.status === "checked_out") {
      const targetBooking = bookings.find((b) => b.id === id);
      const targetRoomId = targetBooking?.roomId;
      const checkoutPayload = {
        finalPayment: (updates as any).finalPayment,
        paymentMode: (updates as any).paymentMode,
        paymentMethod: (updates as any).paymentMethod
      };
      console.log("PMSContext.tsx updateBooking check-out payload:", checkoutPayload);
      const res = await api.put(`/bookings/${id}/check-out`, checkoutPayload);
      setBookings((prev) => prev.map((b) => (b.id === id ? { ...b, ...res.data.data.booking } : b)));
      if (targetRoomId) {
        setRooms((prev) =>
          prev.map((r) => (r.id === targetRoomId ? { ...r, status: "vacant" } : r)),
        );
      }
      await fetchAll();
    } else {
      const res = await api.put(`/bookings/${id}`, updates);
      setBookings((prev) => prev.map((b) => (b.id === id ? { ...b, ...res.data.data } : b)));
    }
  };

  // ── BILLS ────────────────────────────────────────────────────────
  const addBill = async (bill: any) => {
    const res = await api.post("/bills", bill);
    const newBill = res.data.data;
    setBills((prev) => [...prev, newBill]);
    return newBill;
  };

  const updateBill = async (id: string, updates: Partial<Bill>) => {
    const res = await api.put(`/bills/${id}`, updates);
    setBills((prev) => prev.map((b) => (b.id === id ? res.data.data : b)));
  };

  // ── INVOICES ─────────────────────────────────────────────────────
  const addInvoice = async (inv: any) => {
    const res = await api.post("/invoices", inv);
    const newInvoice = res.data.data;
    setInvoices((prev) => {
      const existing = prev.find((invoice) => invoice.id === newInvoice.id);
      if (existing) {
        return prev.map((invoice) => (invoice.id === newInvoice.id ? newInvoice : invoice));
      }
      return [newInvoice, ...prev];
    });

    try {
      await fetchAll(true);
    } catch (error) {
      console.error("Invoice generated but refresh failed:", error);
    }

    return newInvoice;
  };

  const updateInvoice = async (id: string, updates: Partial<Invoice>) => {
    if (Object.keys(updates).length === 1 && updates.status) {
      const res = await api.patch(`/invoices/${id}/status`, { status: updates.status });
      setInvoices((prev) => prev.map((inv) => (inv.id === id ? res.data.data : inv)));
    } else {
      const res = await api.patch(`/invoices/${id}`, updates);
      setInvoices((prev) => prev.map((inv) => (inv.id === id ? res.data.data : inv)));
      await fetchAll(true); // Refresh related data like bookings/bills
    }
  };

  const payInvoice = async (id: string, paymentMode: string) => {
    const res = await api.post(`/invoices/${id}/pay`, { paymentMode });
    await fetchAll(); // Sync bills, invoices and advances
    return res.data.data;
  };

  // ── EXPENSES ─────────────────────────────────────────────────────
  const addExpense = async (exp: any) => {
    const res = await api.post("/expenses", exp);
    const newExpense = res.data.data;
    setExpenses((prev) => [...prev, newExpense]);
    return newExpense;
  };

  const updateExpense = async (id: string, updates: Partial<Expense>) => {
    const res = await api.put(`/expenses/${id}`, updates);
    setExpenses((prev) => prev.map((e) => (e.id === id ? res.data.data : e)));
  };

  const deleteExpense = async (id: string) => {
    await api.delete(`/expenses/${id}`);
    setExpenses((prev) => prev.filter((e) => e.id !== id));
  };

  // ── ADVANCES ─────────────────────────────────────────────────────
  const addAdvance = async (adv: any) => {
    const res = await api.post("/advances", adv);
    const newAdvance = res.data.data;
    setAdvances((prev) => [...prev, newAdvance]);

    // Refresh all data to sync bills and bookings with the new record
    await fetchAll(true);

    return newAdvance;
  };

  const updateAdvance = async (id: string, updates: Partial<AdvancePayment>) => {
    const res = await api.put(`/advances/${id}`, updates);
    const updatedAdvance = res.data.data;
    setAdvances((prev) => prev.map((a) => (a.id === id ? updatedAdvance : a)));

    // Refresh all data to sync bills and bookings with the updated record
    await fetchAll(true);
  };

  // ── MISC CHARGES ─────────────────────────────────────────────────
  const addMiscCharge = async (mc: any) => {
    try {
      const res = await api.post("/misc-charges", mc);
      const newMiscCharge = res.data.data;
      setMiscCharges((prev) => [...prev, newMiscCharge]);
      return newMiscCharge;
    } catch (error: any) {
      console.error('MiscCharge error:', error?.response?.data || error);
      console.error('Payload sent:', mc);
      throw error;
    }
  };

  const updateMiscCharge = async (id: string, updates: Partial<MiscCharge>) => {
    const res = await api.put(`/misc-charges/${id}`, updates);
    setMiscCharges((prev) => prev.map((m) => (m.id === id ? res.data.data : m)));
  };

  const deleteMiscCharge = async (id: string) => {
    await api.delete(`/misc-charges/${id}`);
    setMiscCharges((prev) => prev.filter((m) => m.id !== id));
  };

  // ── VOUCHERS ─────────────────────────────────────────────────────
  const addVoucher = async (v: any) => {
    const res = await api.post("/vouchers", v);
    const newVoucher = res.data.data;
    setVouchers((prev) => [...prev, newVoucher]);
    return newVoucher;
  };

  const updateVoucher = async (id: string, updates: Partial<PaymentVoucher>) => {
    const res = await api.put(`/vouchers/${id}`, updates);
    setVouchers((prev) => prev.map((v) => (v.id === id ? res.data.data : v)));
  };

  const deleteVoucher = async (id: string) => {
    await api.delete(`/vouchers/${id}`);
    setVouchers((prev) => prev.filter((v) => v.id !== id));
  };

  // ── RESTAURANT CATEGORIES ────────────────────────────────────────
  const addCategory = async (cat: any) => {
    const res = await api.post("/restaurant/categories", cat);
    const newCat = res.data.data;
    setRestaurantCategories((prev) => [...prev, newCat]);

    // Auto-sync across all hotels for admins
    const isH4U = user?.role === "admin" || user?.role === "super_admin";
    const isRestaurantAdmin = user?.role === "restaurant_admin";
    if ((isH4U || isRestaurantAdmin) && hotels.length > 1) {
      const otherHotels = hotels.filter(h => h.id !== cat.hotelId);
      for (const targetHotel of otherHotels) {
        const existing = restaurantCategories.find(
          c => c.hotelId === targetHotel.id && c.name.toUpperCase() === cat.name.toUpperCase()
        );
        if (!existing) {
          try {
            await api.post("/restaurant/categories", { ...cat, hotelId: targetHotel.id });
          } catch (e) {
            console.error(`Sync category failed for hotel ${targetHotel.id}:`, e);
          }
        } else {
          // If exists but differs, update it
          if (existing.description !== cat.description || existing.isActive !== cat.isActive) {
            try {
              await api.put(`/restaurant/categories/${existing.id}`, { ...cat, hotelId: targetHotel.id });
            } catch (e) {
              console.error(`Sync category update failed for hotel ${targetHotel.id}:`, e);
            }
          }
        }
      }
      await fetchAll(true);
    }

    return newCat;
  };

  const updateCategory = async (id: string, updates: Partial<RestaurantCategory>) => {
    const res = await api.put(`/restaurant/categories/${id}`, updates);
    const updatedCat = res.data.data;
    setRestaurantCategories((prev) => prev.map((c) => (c.id === id ? updatedCat : c)));

    // Auto-sync across all hotels for admins
    const isH4U = user?.role === "admin" || user?.role === "super_admin";
    const isRestaurantAdmin = user?.role === "restaurant_admin";
    if ((isH4U || isRestaurantAdmin) && hotels.length > 1) {
      const otherHotels = hotels.filter(h => h.id !== updatedCat.hotelId);
      for (const targetHotel of otherHotels) {
        const existing = restaurantCategories.find(
          c => c.hotelId === targetHotel.id && c.name.toUpperCase() === updatedCat.name.toUpperCase()
        );
        if (existing) {
          try {
            await api.put(`/restaurant/categories/${existing.id}`, { ...updatedCat, hotelId: targetHotel.id });
          } catch (e) {
            console.error(`Sync category update failed for hotel ${targetHotel.id}:`, e);
          }
        }
      }
      await fetchAll(true);
    }
  };

  const deleteCategory = async (id: string) => {
    await api.delete(`/restaurant/categories/${id}`);
    setRestaurantCategories((prev) => prev.filter((c) => c.id !== id));
  };

  // ── RESTAURANT ITEMS ─────────────────────────────────────────────
  const addItem = async (item: any) => {
    try {
      const hId = item.hotelId || currentHotelId || user?.hotelId;
      const config = hId ? { params: { hotelId: hId } } : {};
      const res = await api.post("/restaurant/menu", item, config);
      const newItem = res.data.data;
      setRestaurantItems((prev) => [...prev, newItem]);
      toast.success("Item added successfully");

      // Auto-sync across all hotels for admins
      const isH4U = user?.role === "admin" || user?.role === "super_admin";
      const isRestaurantAdmin = user?.role === "restaurant_admin";
      if ((isH4U || isRestaurantAdmin) && hotels.length > 1) {
        const sourceCat = restaurantCategories.find(c => c.id === item.categoryId);
        if (sourceCat) {
          const otherHotels = hotels.filter(h => h.id !== hId);
          for (const targetHotel of otherHotels) {
            // 1. Find or Create Category in Target Hotel
            let targetCat = restaurantCategories.find(
              c => c.hotelId === targetHotel.id && c.name.toUpperCase() === sourceCat.name.toUpperCase()
            );
            if (!targetCat) {
              try {
                const catRes = await api.post("/restaurant/categories", {
                  ...sourceCat,
                  id: undefined,
                  hotelId: targetHotel.id
                });
                targetCat = catRes.data.data;
              } catch (e) {
                console.error(`Sync item: category creation failed for ${targetHotel.id}`);
                continue;
              }
            }

            // 2. Add or Update Item in Target Hotel
            if (targetCat) {
              const existingItem = restaurantItems.find(
                i => i.hotelId === targetHotel.id && i.itemName.toUpperCase() === item.itemName.toUpperCase()
              );

              const itemData = {
                ...item,
                hotelId: targetHotel.id,
                categoryId: targetCat.id
              };

              if (existingItem) {
                // Update if exists and differs
                const shouldUpdate =
                  existingItem.price !== item.price ||
                  existingItem.description !== item.description ||
                  existingItem.isAvailable !== item.isAvailable;

                if (shouldUpdate) {
                  try {
                    await api.put(`/restaurant/menu/${existingItem.id}`, itemData, { params: { hotelId: targetHotel.id } });
                  } catch (e) {
                    console.error(`Sync item update failed for hotel ${targetHotel.id}:`, e);
                  }
                }
              } else {
                try {
                  await api.post("/restaurant/menu", itemData, { params: { hotelId: targetHotel.id } });
                } catch (e) {
                  console.error(`Sync item creation failed for hotel ${targetHotel.id}:`, e);
                }
              }
            }
          }
        }
      }

      await fetchAll(true);
      return newItem;
    } catch (error: any) {
      console.error("Add item error:", error);
      toast.error(error.response?.data?.message || "Failed to add item");
      throw error;
    }
  };

  const updateItem = async (id: string, updates: Partial<RestaurantItem>) => {
    try {
      const existingItem = restaurantItems.find(i => i.id === id);
      const hId = updates.hotelId || existingItem?.hotelId || currentHotelId || user?.hotelId;
      const config = hId ? { params: { hotelId: hId } } : {};

      // Sanitize: only send fields the backend expects, avoid sending entire relation objects
      const allowedFields = [
        'itemName', 'description', 'price', 'taxRate',
        'isAvailable', 'isVeg', 'preparationTime', 'categoryId',
        'image', 'sortOrder', 'spicyLevel', 'isJain', 'isEgg'
      ];
      const cleanUpdates: any = {};
      allowedFields.forEach(f => {
        if (updates[f as keyof RestaurantItem] !== undefined) {
          cleanUpdates[f] = updates[f as keyof RestaurantItem];
        }
      });

      const res = await api.put(`/restaurant/menu/${id}`, cleanUpdates, config);
      const updatedItem = res.data.data;
      setRestaurantItems((prev) => prev.map((i) => (i.id === id ? updatedItem : i)));
      toast.success("Item updated successfully");

      // Auto-sync across all hotels for admins
      const isH4U = user?.role === "admin" || user?.role === "super_admin";
      const isRestaurantAdmin = user?.role === "restaurant_admin";
      if ((isH4U || isRestaurantAdmin) && hotels.length > 1) {
        const otherHotels = hotels.filter(h => h.id !== hId);
        for (const targetHotel of otherHotels) {
          const existingItem = restaurantItems.find(
            i => i.hotelId === targetHotel.id && i.itemName.toUpperCase() === updatedItem.itemName.toUpperCase()
          );
          if (existingItem) {
            try {
              await api.put(`/restaurant/menu/${existingItem.id}`, { ...updatedItem, hotelId: targetHotel.id }, { params: { hotelId: targetHotel.id } });
            } catch (e) {
              console.error(`Sync item update failed for hotel ${targetHotel.id}:`, e);
            }
          }
        }
      }

      await fetchAll(true);
    } catch (error: any) {
      console.error("Update item error:", error);
      toast.error(error.response?.data?.message || "Failed to update item");
      throw error;
    }
  };

  const deleteItem = async (id: string) => {
    try {
      const existingItem = restaurantItems.find(i => i.id === id);
      const hId = existingItem?.hotelId || currentHotelId || user?.hotelId;
      const config = hId ? { params: { hotelId: hId } } : {};

      await api.delete(`/restaurant/menu/${id}`, config);
      setRestaurantItems((prev) => prev.filter((i) => i.id !== id));
      toast.success("Item deleted successfully");
      await fetchAll(true);
    } catch (error: any) {
      console.error("Delete item error:", error);
      toast.error(error.response?.data?.message || "Failed to delete item");
      throw error;
    }
  };

  const addOrder = async (order: any) => {
    const passedHotelId = order.hotelId || currentHotelId || user?.hotelId || undefined; // Fixed: use explicitly passed hotelId not activeHotel/loggedIn hotel
    const config = passedHotelId ? { headers: { 'X-Hotel-ID': passedHotelId } } : {};
    const query = passedHotelId ? `?hotelId=${passedHotelId}` : '';
    const res = await api.post(`/restaurant/orders${query}`, order, config);
    setRestaurantOrders((prev) => [...prev, res.data.data]);
    return res.data.data;
  };

  const updateOrder = async (id: string, updates: any) => {
    const passedHotelId = updates.hotelId || currentHotelId || user?.hotelId || undefined; // Fixed: use explicitly passed hotelId not activeHotel/loggedIn hotel
    const config = passedHotelId ? { headers: { 'X-Hotel-ID': passedHotelId } } : {};
    const query = passedHotelId ? `?hotelId=${passedHotelId}` : '';
    const res = await api.put(`/restaurant/orders/${id}${query}`, updates, config);
    setRestaurantOrders((prev) => prev.map((o) => (o.id === id ? res.data.data : o)));
  };

  const generateOrderInvoice = async (id: string | {
    hotelId?: string;
    roomId?: string;
    tableNumber?: string;
    roomNumber?: string;
    steward?: string;
    items: any[];
    subtotal: number;
    serviceCharge: number;
    netPayable: number;
    kotIds: string[];
  }, hotelId?: string) => {
    if (typeof id !== "string") {
      const resolvedHotelId = id.hotelId || hotelId || currentHotelId || user?.hotelId || localStorage.getItem("pms_hotel_ctx") || undefined;
      const config = resolvedHotelId ? { headers: { 'X-Hotel-ID': resolvedHotelId } } : {};
      const payload = {
        ...id,
        hotelId: resolvedHotelId,
      };

      try {
        const res = await api.post(`/restaurant/kots/invoice/combined`, payload, config);

        const convertedKotIds = Array.isArray(id.kotIds) ? id.kotIds : [];
        if (convertedKotIds.length > 0) {
          setRestaurantKOTs((prev) =>
            prev.map((k: any) =>
              convertedKotIds.includes(k.id)
                ? { ...k, status: "CONVERTED", linkedInvoiceId: res.data?.data?.id || k.linkedInvoiceId }
                : k
            )
          );
        }

        // await refreshRestaurantKOTs();
        // await fetchAll(true);
        const generatedInvoiceId = res.data?.data?.id;
        if (generatedInvoiceId && payload.roomId) {
          try {
            await payRestaurantInvoice(generatedInvoiceId, 'room');
            res.data.data.status = 'paid';
          } catch (payErr) {
            console.error("Auto-payment for room item failed:", payErr);
          }
        }
        return res.data.data;
      } catch (error: any) {
        const status = error?.response?.status;
        if (status !== 404) {
          throw error;
        }

        const mergedItems = Array.isArray(id.items) ? id.items : [];
        const orderPayload = {
          hotelId: resolvedHotelId,
          roomId: id.roomId || undefined,
          tableNumber: id.tableNumber || undefined,
          stewardName: id.steward || undefined,
          items: mergedItems.map((item: any) => ({
            menuItemId: item.menuItemId,
            quantity: Number(item.quantity || 0),
            price: Number(item.price || 0),
            specialNote: item.specialNote,
          })),
        };

        const createdOrder = await api.post(`/restaurant/orders`, orderPayload, config);
        const orderId = createdOrder?.data?.data?.id;
        if (!orderId) {
          throw new Error("Failed to create merged restaurant order for billing");
        }

        const invoicePayload = resolvedHotelId ? { hotelId: resolvedHotelId } : {};
        const invoiceRes = await api.post(`/restaurant/orders/${orderId}/invoice`, invoicePayload, config);

        const convertedKotIds = Array.isArray(id.kotIds) ? id.kotIds : [];
        if (convertedKotIds.length > 0) {
          await Promise.all(
            convertedKotIds.map((kotId) =>
              api.put(`/restaurant/kots/${kotId}`, { status: "CONVERTED", hotelId: resolvedHotelId }, config)
            )
          );

          setRestaurantKOTs((prev) =>
            prev.map((k: any) =>
              convertedKotIds.includes(k.id)
                ? { ...k, status: "CONVERTED", linkedInvoiceId: invoiceRes.data?.data?.id || k.linkedInvoiceId }
                : k
            )
          );
        }

        // await refreshRestaurantKOTs();
        // await fetchAll(true);
        const generatedInvoiceId = invoiceRes.data?.data?.id;
        if (generatedInvoiceId && id.roomId) {
          try {
            await payRestaurantInvoice(generatedInvoiceId, 'room');
            invoiceRes.data.data.status = 'paid';
          } catch (payErr) {
            console.error("Auto-payment for room item failed:", payErr);
          }
        }
        return invoiceRes.data.data;
      }
    }

    const existingInvoice = invoices.find((inv: any) =>
      inv?.orderId === id ||
      inv?.restaurantOrderId === id ||
      inv?.restaurantOrder?.id === id
    );
    if (existingInvoice) {
      return existingInvoice as Invoice;
    }

    const existingOrder = restaurantOrders.find((order) => order.id === id);
    if (existingOrder && (existingOrder.invoicedAt || String(existingOrder.status || "").toLowerCase() === "billed")) {
      throw new Error("This KOT has already been converted to a bill.");
    }

    const resolvedHotelId = hotelId || currentHotelId || user?.hotelId || localStorage.getItem("pms_hotel_ctx") || undefined;
    const config = resolvedHotelId ? { headers: { 'X-Hotel-ID': resolvedHotelId } } : {};
    const payload = resolvedHotelId ? { hotelId: resolvedHotelId } : {};

    try {
      const res = await api.post(`/restaurant/orders/${id}/invoice`, payload, config);

      // Keep local KOT list in sync immediately for KOT Wall/KOTs views.
      setRestaurantKOTs((prev) =>
        prev.map((k: any) => {
          const kotOrderId = k?.orderId || k?.order?.id;
          return kotOrderId === id ? { ...k, status: "CONVERTED" } : k;
        })
      );

      // Confirm final state from backend after conversion.
      // await refreshRestaurantKOTs();
      // await fetchAll(true);
      const generatedInvoiceId = res.data?.data?.id;
      if (generatedInvoiceId && ((existingOrder as any)?.roomId || (existingOrder as any)?.room?.id)) {
        try {
          await payRestaurantInvoice(generatedInvoiceId, 'room');
          res.data.data.status = 'paid';
        } catch (payErr) {
          console.error("Auto-payment for room item failed:", payErr);
        }
      }
      return res.data.data;
    } catch (error: any) {
      console.error('Invoice API error:', error.response?.data);
      throw error;
    }
  };

  const generateKOTAndInvoice = async (id: string, hotelId?: string) => {
    const config = hotelId ? { headers: { 'X-Hotel-ID': hotelId } } : {};
    const url = `/restaurant/orders/${id}/kot`;

    try {
      // Try the dedicated KOT endpoint first (available when VPS is up-to-date)
      const res = await api.post(url, hotelId ? { hotelId } : {}, config);
      await refreshRestaurantKOTs(undefined, hotelId);
      window.dispatchEvent(new CustomEvent('restaurant:kots-updated'));
      return res.data.data;
    } catch (err: any) {
      // Fallback for VPS environments where the /kot route is not yet deployed (404)
      if (err?.response?.status !== 404) throw err;

      console.warn('[generateKOTAndInvoice] /kot route not on VPS — using fallback');

      // Step 1: mark order as kot_printed using the existing PATCH endpoint
      // The response contains the full order with items — use it directly
      let fallbackOrder: any = null;
      try {
        const patchRes = await api.patch(
          `/restaurant/orders/${id}/status`,
          { status: 'kot_printed', hotelId },
          config
        );
        fallbackOrder = patchRes.data?.data;
      } catch {/* non-blocking, order may already be kot_printed */ }

      // If PATCH didn't return the order, fetch it from the orders list
      if (!fallbackOrder) {
        const orderRes = await api.get(`/restaurant/orders`, {
          params: { hotelId: hotelId ?? 'all' },
          ...config,
        });
        const orders: any[] = orderRes.data?.data || [];
        fallbackOrder = orders.find((o: any) => o.id === id);
      }

      const order = fallbackOrder;


      // Step 3: build a synthetic KOT object with all fields the print flow needs
      const now = new Date().toISOString();
      const dateStr = now.slice(0, 10).replace(/-/g, '');
      const syntheticKot = {
        id: `fallback-${id}`,
        kotNumber: `KOT-${dateStr}-LCAL`,
        status: 'OPEN',
        printedAt: now,
        createdAt: now,
        hotelId,
        orderId: id,
        items: (order?.orderItems || []).map((item: any) => ({
          menuItemId: item.menuItemId,
          itemName: item.menuItem?.itemName || item.itemName || 'Item',
          quantity: item.quantity,
          price: item.price,
        })),
        order: {
          id,
          roomId: order?.roomId,
          tableNumber: order?.tableNumber,
          stewardName: order?.stewardName,
          guestName: order?.guestName,
          orderItems: order?.orderItems || [],
          room: order?.room,
        },
      };

      window.dispatchEvent(new CustomEvent('restaurant:kots-updated'));
      window.dispatchEvent(new CustomEvent('kot-created', { detail: { hotelId } }));

      return { kot: syntheticKot, invoice: null };
    }
  };

  const payRestaurantInvoice = async (id: string, paymentMethod: string, hotelId?: string) => {
    // Fixed: pass explicit hotelId and use dedicated POST /pay endpoint to resolve 404
    const resolvedHotelId = hotelId || currentHotelId || localStorage.getItem("pms_hotel_ctx") || undefined;
    const config = resolvedHotelId ? { headers: { 'X-Hotel-ID': resolvedHotelId } } : {};

    const res = await api.post(`/restaurant/invoices/${id}/pay`, {
      status: 'paid',
      paymentMethod,
      hotelId: resolvedHotelId
    }, config);

    return res.data.data;
  };

  const getCheckedInRooms = useCallback(async (hotelId?: string) => {
    // Fixed: added adminId support to prevent 500 on multi-hotel fetch
    const safeHotelId = hotelId && hotelId !== 'all' ? hotelId : null;
    const adminId = user?.hotel?.adminId || (user as any)?.adminId;

    if (!safeHotelId && !adminId) {
      console.warn('No hotelId or adminId available, skipping fetch');
      return [];
    }

    const params: any = safeHotelId ? { hotelId: safeHotelId } : { hotelId: 'all', adminId };

    const response = await api.get(`/restaurant/checked-in-rooms`, {
      params,
      headers: {
        Authorization: `Bearer ${token}`,
        // Fixed: use selectedHotelId instead of loggedIn hotelId
        // Send X-Hotel-ID so the backend honours the requested hotel before boss-mode check
        ...(safeHotelId ? { 'X-Hotel-ID': safeHotelId } : {}),
      }
    });
    return response.data.data;
  }, [token, user]);

  const isFetchingKOTsRef = useRef(false);

  const refreshRestaurantKOTs = useCallback(async (status?: string, hotelId?: string, date?: string) => {
    if (isPMSUser) return [];
    // Fixed: guard against concurrent calls that caused infinite polling loop
    if (isFetchingKOTsRef.current) return [];
    isFetchingKOTsRef.current = true;
    try {
      const params = new URLSearchParams();
      if (status) params.append("status", status);
      if (date) params.append("date", date);

      const adminId = user?.hotel?.adminId || (user as any)?.adminId;
      if (adminId) params.append("adminId", adminId);

      // Fixed: don't send hotelId when 'All Hotels' selected — was causing 500
      if (hotelId && hotelId !== 'all') {
        params.append("hotelId", hotelId);
      }

      const query = params.toString() ? `?${params.toString()}` : "";

      // Fixed: send 'all' if no specific hotelId to trigger consolidated view in middleware
      const config = { headers: { 'X-Hotel-ID': (hotelId && hotelId !== 'all') ? hotelId : 'all' } };
      const res = await api.get(`/restaurant/kots${query}`, config);
      const next = res.data?.data || [];
      setRestaurantKOTs(next);
      return next;
    } finally {
      isFetchingKOTsRef.current = false;
    }
  }, [user]);


  const clearRestaurantKOTsForRoom = (roomId: string) => {
    if (!roomId) return;
    setRestaurantKOTs((prev) =>
      prev.filter((kot: any) => {
        const kotRoomId = kot?.order?.roomId || kot?.order?.room?.id || kot?.roomId;
        return kotRoomId !== roomId;
      })
    );
  };

  const getKOTs = useCallback(async (status?: string, hotelId?: string, date?: string) => {
    const allKOTs = await refreshRestaurantKOTs(status, hotelId, date);
    if (!status) return allKOTs;
    const normalized = String(status).toUpperCase();
    return allKOTs.filter((kot: any) => String(kot?.status || "").toUpperCase() === normalized);
  }, [refreshRestaurantKOTs]);

  const updateKOT = async (id: string, updates: any) => {
    const res = await api.put(`/restaurant/kots/${id}`, updates);
    const updatedKOT = res.data?.data;
    // Identify which hotel this KOT belongs to for a scoped refresh
    const kotHotelId = updatedKOT?.hotelId || updates?.hotelId || currentHotelId || undefined;
    setRestaurantKOTs((prev) => {
      const exists = prev.some((k) => k.id === id);
      if (!exists) return updatedKOT ? [...prev, updatedKOT] : prev;
      return prev.map((k) => (k.id === id ? { ...k, ...updates, ...(updatedKOT || {}) } : k));
    });
    // Fix 2.2: pass hotelId so refresh only overwrites the correct hotel's KOTs
    await refreshRestaurantKOTs(undefined, kotHotelId);
  };

  const refreshRooms = async (hotelId?: string) => {
    const hId = hotelId || currentHotelId || user?.hotelId || localStorage.getItem("pms_hotel_ctx") || undefined;
    const config = { headers: { Authorization: `Bearer ${token}` } };
    const res = await api.get(`/rooms?hotelId=${hId}`, config);
    const roomsData = res.data?.data || [];
    setRooms(roomsData);
    return roomsData;
  };

  const deleteKOT = async (id: string, hotelId?: string, reason?: string) => {
    const headers: any = {};
    const resolvedHotelId = hotelId || currentHotelId || undefined;
    if (resolvedHotelId) headers["X-Hotel-ID"] = resolvedHotelId;

    // Fixed: pass reason if provided to ensure audit trail
    const query = reason ? `?reason=${encodeURIComponent(reason)}` : "";
    await api.delete(`/restaurant/kots/${id}${query}`, { headers });

    // Optimistic local update: keep the KOT but update its status instead of filtering out
    setRestaurantKOTs((prev) =>
      prev.map((k) => k.id === id ? { ...k, status: 'CANCELLED', cancelReason: reason } : k)
    );

    // Trigger refreshes for all related data to ensure UI (colors, statuses) are current
    await Promise.all([
      refreshRestaurantKOTs(undefined, resolvedHotelId),
      refreshRooms(resolvedHotelId),
      refreshTables(resolvedHotelId)
    ]);

    // Notify other components (like POS Room Grid) to re-fetch their local state
    window.dispatchEvent(new CustomEvent('restaurant:kots-updated', {
      detail: { hotelId: resolvedHotelId, kotId: id }
    }));
  };

  const convertKOTToInvoice = async (kotId: string, hotelId?: string) => {
    try {
      setIsLoading(true);
      const headers: any = {};
      const resolvedHotelId = hotelId || currentHotelId || user?.hotelId || localStorage.getItem("pms_hotel_ctx") || undefined;
      if (resolvedHotelId) headers["X-Hotel-ID"] = resolvedHotelId;

      const res = await api.post(`/restaurant/kots/${kotId}/convert`, {}, { headers });
      setRestaurantKOTs((prev) =>
        prev.map((k) => (k.id === kotId ? { ...k, status: "CONVERTED" } : k))
      );

      // Confirm final state from backend after conversion.
      // await refreshRestaurantKOTs();
      // await fetchAll(true);
      return res.data.data;
    } catch (err: any) {
      setError(err.response?.data?.message || err.message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  // ── RESTAURANT TABLES ──────────────────────────────────────────
  const refreshTables = async (hotelId?: string) => {
    if (isPMSUser) return [];
    const hId = hotelId || currentHotelId || user?.hotelId || localStorage.getItem("pms_hotel_ctx") || undefined;
    const query = hId ? `?hotelId=${hId}` : "";
    const res = await api.get(`/restaurant/tables${query}`);
    const next = res.data?.data || [];
    setRestaurantTables(next);
    return next;
  };

  const addTable = async (data: any) => {
    const res = await api.post("/restaurant/tables", data);
    const newTable = res.data.data;
    setRestaurantTables((prev) => [...prev, newTable]);
    return newTable;
  };

  const updateTable = async (id: string, data: any) => {
    const res = await api.patch(`/restaurant/tables/${id}`, data);
    const updated = res.data.data;
    setRestaurantTables((prev) => prev.map((t) => (t.id === id ? updated : t)));
  };

  const deleteTable = async (id: string, hotelId?: string) => {
    const hId = hotelId || currentHotelId || user?.hotelId || localStorage.getItem("pms_hotel_ctx") || undefined;
    const query = hId ? `?hotelId=${hId}` : "";
    await api.delete(`/restaurant/tables/${id}${query}`);
    setRestaurantTables((prev) => prev.filter((t) => t.id !== id));
  };


  // ── RESTAURANT EXPENSES (stub — mapped to hotel expenses) ─────────
  const addRestaurantExpense = async (exp: any) => {
    await addExpense({ ...exp, category: "Restaurant" });
  };

  const updateRestaurantExpense = async (id: string, updates: any) => {
    await updateExpense(id, updates);
  };

  const deleteRestaurantExpense = async (id: string) => {
    await deleteExpense(id);
  };

  // ── VENDORS ──────────────────────────────────────────────────────
  const addVendor = async (v: any) => {
    const res = await api.post("/vendors", v);
    setVendors((prev) => [...prev, res.data.data]);
    return res.data.data;
  };

  const updateVendor = async (id: string, updates: Partial<Vendor>) => {
    const res = await api.patch(`/vendors/${id}`, updates);
    setVendors((prev) => prev.map((v) => (v.id === id ? res.data.data : v)));
  };

  const deleteVendor = async (id: string) => {
    await api.delete(`/vendors/${id}`);
    setVendors((prev) => prev.filter((v) => v.id !== id));
  };

  // ── QR SCANNER ──────────────────────────────────────────────────
  const handleQRScan = useCallback((data: string) => {
    try {
      const parsed = JSON.parse(data);
      if (!parsed.bookingId) {
        toast.error("Invalid QR Code: Booking ID not found");
        return;
      }

      const booking = bookings.find(b => b.id === parsed.bookingId);
      if (!booking) {
        toast.error(`Booking not found for ID: ${parsed.bookingId}`);
        return;
      }

      if (booking.status === "checked_in") {
        toast.info(`${booking.guestName} is already checked in.`);
        setIsQRScannerOpen(false);
        return;
      }

      if (booking.status === "checked_out") {
        toast.error("This booking has already been checked out.");
        setIsQRScannerOpen(false);
        return;
      }

      // Found a pending/confirmed booking, show confirmation dialog
      setScannedBooking(booking);
      setIsQRScannerOpen(false);
    } catch (error) {
      console.error("Scan error:", error);
      toast.error("Failed to parse QR code data");
    }
  }, [bookings]);

  const confirmQRCheckIn = useCallback(async () => {
    if (!scannedBooking) return;
    setIsConfirmingQRCheckIn(true);
    try {
      await updateBooking(scannedBooking.id, { status: "checked_in" });
      const room = rooms.find(r => r.id === scannedBooking.roomId);
      toast.success(`Guest ${scannedBooking.guestName} checked in to Room ${room?.roomNumber || "N/A"} successfully!`);
      setScannedBooking(null);
    } catch (error) {
      console.error("Check-in confirmation error:", error);
      toast.error("Failed to complete check-in. Please try again.");
      throw error;
    } finally {
      setIsConfirmingQRCheckIn(false);
    }
  }, [scannedBooking, updateBooking]);

  const cancelBooking = useCallback(async (id: string) => {
    try {
      setIsLoading(true);
      await api.patch(`/bookings/${id}/cancel`);
      toast.success("Booking cancelled successfully!");
      // Refresh to update UI (status and room vacancy)
      await fetchAll(true);
    } catch (error: any) {
      console.error("Cancellation error:", error);
      toast.error(error.response?.data?.message || "Failed to cancel booking");
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, [fetchAll]);

  // ── ROOM BLOCKS ──────────────────────────────────────────────────
  const addRoomBlock = async (b: any) => {
    const res = await api.post("/room-blocks", b);
    setRoomBlocks((prev) => [...prev, res.data.data]);
    return res.data.data;
  };

  const updateRoomBlock = async (id: string, updates: Partial<RoomBlock>) => {
    const res = await api.patch(`/room-blocks/${id}`, updates);
    setRoomBlocks((prev) => prev.map((b) => (b.id === id ? res.data.data : b)));
  };

  const deleteRoomBlock = async (id: string) => {
    await api.delete(`/room-blocks/${id}`);
    setRoomBlocks((prev) => prev.filter((b) => b.id !== id));
  };

  // ── PETTY CASH ───────────────────────────────────────────────────
  const addPettyCash = async (txn: any) => {
    const res = await api.post("/petty-cash", txn);
    setPettyCash((prev) => [...prev, res.data.data]);
    return res.data.data;
  };

  const deletePettyCash = async (id: string) => {
    await api.delete(`/petty-cash/${id}`);
    setPettyCash((prev) => prev.filter((t) => t.id !== id));
  };

  // ── LIABILITIES ─────────────────────────────────────────────────
  const addLiability = async (l: any) => {
    const res = await api.post("/liabilities", l);
    setLiabilities((prev) => [...prev, res.data.data]);
    return res.data.data;
  };

  const updateLiability = async (id: string, updates: Partial<Liability>) => {
    const res = await api.patch(`/liabilities/${id}`, updates);
    setLiabilities((prev) => prev.map((l) => (l.id === id ? res.data.data : l)));
  };

  const addLiabilityPayment = async (id: string, payment: any) => {
    const res = await api.post(`/liabilities/${id}/payments`, payment);
    setLiabilities((prev) => prev.map((l) => (l.id === id ? res.data.data : l)));
  };

  const deleteLiability = async (id: string) => {
    await api.delete(`/liabilities/${id}`);
    setLiabilities((prev) => prev.filter((l) => l.id !== id));
  };

  return (
    <PMSContext.Provider
      value={{
        isLoading,
        error,
        refreshAll: fetchAll,
        dashboardStats,
        systemSettings,
        updateSystemSettings,
        hotels,
        addHotel,
        updateHotel,
        deleteHotel,
        cloneHotelData,
        appUsers,
        addUser,
        updateUser,
        deleteUser,
        companies,
        addCompany,
        updateCompany,
        deleteCompany,
        toggleCompanyStatus,
        rooms,
        addRoom,
        updateRoom,
        deleteRoom,
        bookings,
        addBooking,
        walkInCheckIn,
        updateBooking,
        bills,
        addBill,
        updateBill,
        invoices,
        addInvoice,
        updateInvoice,
        payInvoice,
        expenses,
        addExpense,
        updateExpense,
        deleteExpense,
        advances,
        addAdvance,
        updateAdvance,
        miscCharges,
        addMiscCharge,
        updateMiscCharge,
        deleteMiscCharge,
        vouchers,
        addVoucher,
        updateVoucher,
        deleteVoucher,
        restaurantCategories,
        addCategory,
        updateCategory,
        deleteCategory,
        restaurantItems,
        addItem,
        updateItem,
        deleteItem,
        restaurantOrders,
        addOrder,
        updateOrder,
        generateOrderInvoice,
        generateKOTAndInvoice,
        payRestaurantInvoice,
        getCheckedInRooms,
        restaurantKOTs,
        refreshRestaurantKOTs,
        clearRestaurantKOTsForRoom,
        getKOTs,
        updateKOT,
        deleteKOT,
        convertKOTToInvoice,

        restaurantTables,
        refreshTables,
        addTable,
        updateTable,
        deleteTable,

        restaurantExpenses: expenses.filter((e) => String(e.category || '').toLowerCase() === 'restaurant'),
        addRestaurantExpense,
        updateRestaurantExpense,
        deleteRestaurantExpense,
        vendors,
        addVendor,
        updateVendor,
        deleteVendor,
        roomBlocks,
        addRoomBlock,
        updateRoomBlock,
        deleteRoomBlock,
        pettyCash,
        addPettyCash,
        deletePettyCash,
        liabilities,
        addLiability,
        updateLiability,
        addLiabilityPayment,
        deleteLiability,
        activeHotel: hotels.find(h =>
          String(h.id) === String(currentHotelId) ||
          String((h as any)._id) === String(currentHotelId)
        ) || null,
        isQRScannerOpen,
        setIsQRScannerOpen,
        scannedBooking,
        setScannedBooking,
        isConfirmingQRCheckIn,
        handleQRScan,
        confirmQRCheckIn,
        cancelBooking,
      }}
    >
      {children}
    </PMSContext.Provider>
  );
}

export function usePMS() {
  const context = useContext(PMSContext);
  if (!context) throw new Error("usePMS must be used within PMSProvider");
  return context;
}
