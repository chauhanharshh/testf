import React from "react";
import { nightsBetween, todayIST, isMustCheck } from "../utils/dateIST";
import api from "../services/api";
import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { useNavigate } from "react-router";
import { AppLayout } from "../layouts/AppLayout";
import { useAuth } from "../contexts/AuthContext";
import { usePMS, Room, Booking } from "../contexts/PMSContext";
import { formatActualCheckInDateTime, formatCheckOutDateTime, formatCurrency } from "../utils/format";
import { calculateRoomTax } from "../utils/tax";
import { resolveBrandName, resolveLogoUrl, handleLogoImageError } from "../utils/branding";
import {
  DoorOpen,
  Users,
  IndianRupee,
  TrendingUp,
  CheckCircle,
  BedDouble,
  UtensilsCrossed,
  Calendar,
  ArrowRight,
  Search,
  RefreshCw,
  X,
  Plus,
  Wrench,
  Sparkles,
  User,
  Clock,
  CreditCard,
  Receipt,
  LogOut,
  ChevronRight,
  Phone,
  Mail,
  MapPin,
  Home,
  Wallet,
  Star,
  AlertCircle,
  FileText,
  Building2,
  Briefcase,
  QrCode,
  Eye,
} from "lucide-react";
import { InvoiceModal } from "../components/InvoiceModal";
import { BookingPreviewModal } from "../components/BookingPreviewModal";
import { useRoomStatusColors } from "../utils/roomStatusColors";
import { RoomContextMenu } from "../components/RoomContextMenu";
import { toast } from "sonner";

// ── THEME TOKENS ───────────────────────────────────────────────
const T = {
  gold: "#C6A75E",
  darkGold: "#A8832D",
  sidebar: "#DDD7CC",
  bg: "#FAF7F2",
  card: "#FFFFFF",
  border: "#E5E1DA",
  text: "#1F2937",
  sub: "#6B7280",
};

// ── STATUS CONFIG ──────────────────────────────────────────────
const SC = {
  vacant: {
    label: "Vacant",
    bg: "#f0fdf4",
    border: "#86efac",
    text: "#15803d",
    dot: "#22c55e",
  },
  occupied: {
    label: "Occupied",
    bg: "#fef2f2",
    border: "#fca5a5",
    text: "#dc2626",
    dot: "#ef4444",
  },
  cleaning: {
    label: "Cleaning",
    bg: "#fffbeb",
    border: "#fcd34d",
    text: "#b45309",
    dot: "#f59e0b",
  },
  maintenance: {
    label: "Maintenance",
    bg: "#f5f3ff",
    border: "#c4b5fd",
    text: "#6d28d9",
    dot: "#8b5cf6",
  },
};

function daysBetween(a: string, b: string) {
  return nightsBetween(a, b);
}

// ── ROOM DETAIL PANEL ─────────────────────────────────────────
function RoomDetailPanel({
  room,
  booking,
  onClose,
  onStatusChange,
  onCheckOut,
  onPrintBill,
  navigate,
  hotelId,
  onContextMenu,
}: {
  room: Room;
  booking?: Booking;
  onClose: () => void;
  onStatusChange: (
    id: string,
    status: Room["status"],
    extra?: Partial<Room>,
  ) => void;
  onCheckOut: (booking: Booking) => void;
  onPrintBill?: (booking: Booking) => void;
  navigate: (path: string) => void;
  hotelId: string;
  onContextMenu?: (e: React.MouseEvent, room: Room) => void;
}) {
  const { bills, miscCharges, restaurantOrders } = usePMS();
  const { user, isPMSUser, businessDay } = useAuth();
  const isPMSApp = isPMSUser;
  const restaurantEnabled = !isPMSApp && JSON.parse(localStorage.getItem("restaurantEnabled") ?? "true");
  const cfg = SC[room.status];

  const mustCheck = room.status === "occupied" && booking && isMustCheck(booking.checkOutDate, businessDay);

  const roomBills = bills.filter(
    (b) => b.hotelId === hotelId && (b.booking?.id === booking?.id || b.bookingId === booking?.id),
  );
  const roomMisc = miscCharges.filter(
    (m) =>
      m.hotelId === hotelId &&
      m.bookingId === booking?.id &&
      !m.addedToFinalBill,
  );
  const roomRestaurant = restaurantOrders.filter(
    (o) =>
      o.hotelId === hotelId &&
      o.bookingId === booking?.id &&
      o.paymentMethod === "room" &&
      o.status === "billed",
  );

  const totalBilled = roomBills.reduce((s, b) => s + Number(b.totalAmount || 0), 0);
  const totalMisc = roomMisc.reduce((s, m) => s + Number(m.amount || 0), 0);
  const totalRestaurant = roomRestaurant.reduce((s, o) => s + Number(o.totalAmount || 0), 0);
  const grandTotal = totalBilled + totalMisc + totalRestaurant;
  const advance = Number(booking?.advanceAmount || 0);
  const balance = grandTotal - advance;

  const nights = booking
    ? nightsBetween(
      `${booking.checkInDate}T${booking.checkInTime || "12:00"}`,
      `${booking.checkOutDate}T${booking.checkOutTime || "12:00"}`,
    )
    : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4"
      style={{ background: "rgba(0,0,0,0.5)" }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-[420px] max-h-[95vh] sm:max-h-[90vh] overflow-y-auto rounded-xl sm:rounded-2xl"
        style={{ background: T.card, borderLeft: `1px solid ${T.border}` }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="sticky top-0 px-5 py-4 flex items-center justify-between"
          style={{
            background: T.sidebar,
            borderBottom: `1px solid #E5E1DA`,
          }}
        >
          <div>
            <div className="flex items-center gap-2">
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ background: cfg.dot }}
              />
              <h3
                style={{
                  fontFamily: "Times New Roman, serif",
                  color: T.gold,
                  fontSize: "1.1rem",
                }}
              >
                Room {room.roomNumber}
              </h3>
            </div>
            <p
              className="text-xs mt-0.5"
              style={{ color: "rgba(255,255,255,0.7)" }}
            >
              Floor {room.floor} • {room.roomType?.name || "Standard"} • Max {room.maxOccupancy} guests
            </p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Status badge */}
          <div className="flex items-center gap-2">
            <span
              className="inline-flex px-3 py-1.5 rounded-full text-xs font-semibold"
              style={{
                background: cfg.bg,
                color: cfg.text,
                border: `1px solid ${cfg.border}`,
              }}
            >
              {cfg.label}
            </span>
            {mustCheck && (
              <span className="inline-flex px-3 py-1.5 rounded-full text-[10px] font-black bg-red-600 text-white animate-pulse">
                MUST CHECK
              </span>
            )}
          </div>

          {/* Guest info for occupied */}
          {room.status === "occupied" && booking && (
            <div
              className="rounded-xl p-4 space-y-3"
              style={{ background: "#FFFFFF", border: `1px solid ${T.border}` }}
            >
              <h4
                className="text-sm font-bold"
                style={{
                  fontFamily: "Times New Roman, serif",
                  color: T.darkGold,
                }}
              >
                Guest Information
              </h4>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <User className="w-3.5 h-3.5" style={{ color: T.gold }} />
                  <span
                    className="text-sm font-semibold"
                    style={{ color: T.text }}
                  >
                    {booking.guestName}
                  </span>
                </div>
                {(booking.companyName || (booking as any).company?.name) && (
                  <div className="flex items-center gap-2">
                    <Briefcase className="w-3.5 h-3.5" style={{ color: T.gold }} />
                    <span className="text-sm font-semibold" style={{ color: T.darkGold }}>
                      {booking.companyName || (booking as any).company?.name}
                      {booking.companyGst && ` (GST: ${booking.companyGst})`}
                      {!booking.companyGst && (booking as any).company?.gstNumber && ` (GST: ${(booking as any).company?.gstNumber})`}
                    </span>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5" style={{ color: T.gold }} />
                  <span className="text-sm" style={{ color: T.sub }}>
                    {booking.guestPhone}
                  </span>
                </div>
                {booking.guestEmail && (
                  <div className="flex items-center gap-2">
                    <Mail className="w-3.5 h-3.5" style={{ color: T.gold }} />
                    <span className="text-sm" style={{ color: T.sub }}>
                      {booking.guestEmail}
                    </span>
                  </div>
                )}
                {(booking as any).addressLine && (
                  <div className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5" style={{ color: T.gold }} />
                    <span className="text-sm" style={{ color: T.sub }}>
                      {(booking as any).addressLine}
                    </span>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <Calendar className="w-3.5 h-3.5" style={{ color: T.gold }} />
                  <span className="text-sm" style={{ color: T.sub }}>
                    {formatActualCheckInDateTime(booking as any, (booking as any)?.reservation, booking.checkInDate)} → {formatCheckOutDateTime(booking)}
                    <br />
                    <span className="text-[10px] italic">({nights} nights)</span>
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Users className="w-3.5 h-3.5" style={{ color: T.gold }} />
                  <span className="text-sm" style={{ color: T.sub }}>
                    {booking.adults} adults, {booking.children} children
                  </span>
                </div>
                {booking.idProof && (
                  <div className="flex items-center gap-2">
                    <Home className="w-3.5 h-3.5" style={{ color: T.gold }} />
                    <span className="text-sm" style={{ color: T.sub }}>
                      ID: {booking.idProof}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Billing summary for occupied rooms */}
          {room.status === "occupied" && (
            <div
              className="rounded-xl overflow-hidden"
              style={{ border: `1px solid ${T.border}` }}
            >
              <div
                className="px-4 py-3"
                style={{
                  background: "#FFFFFF",
                  borderBottom: `1px solid ${T.border}`,
                }}
              >
                <h4
                  className="text-sm font-bold"
                  style={{
                    fontFamily: "Times New Roman, serif",
                    color: T.darkGold,
                  }}
                >
                  Billing Summary
                </h4>
              </div>
              <div className="p-4 space-y-2">
                <div className="flex justify-between text-sm">
                  <span style={{ color: T.sub }}>Room Charges</span>
                  <span className="font-medium">
                    {formatCurrency(totalBilled)}
                  </span>
                </div>
                {restaurantEnabled && totalRestaurant > 0 && (
                  <div className="flex justify-between text-sm">
                    <span style={{ color: T.sub }}>Restaurant</span>
                    <span className="font-medium">
                      {formatCurrency(totalRestaurant)}
                    </span>
                  </div>
                )}
                {totalMisc > 0 && (
                  <div className="flex justify-between text-sm">
                    <span style={{ color: T.sub }}>Misc. Charges</span>
                    <span className="font-medium">
                      {formatCurrency(totalMisc)}
                    </span>
                  </div>
                )}
                <div
                  className="pt-2 border-t"
                  style={{ borderColor: T.border }}
                >
                  <div className="flex justify-between text-sm">
                    <span style={{ color: T.sub }}>Advance Paid</span>
                    <span className="font-medium text-green-600">
                      – {formatCurrency(advance)}
                    </span>
                  </div>
                  <div className="flex justify-between font-bold mt-1">
                    <span style={{ color: T.darkGold }}>Balance Due</span>
                    <span
                      style={{
                        color: balance > 0 ? "#dc2626" : "#16a34a",
                        fontSize: "1.1rem",
                      }}
                    >
                      {formatCurrency(Math.abs(balance))}
                      {balance <= 0 && " ✓"}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Vacant room info */}
          {room.status === "vacant" && (
            <div
              className="rounded-xl p-4"
              style={{ background: "#F5F4F0", border: "1px solid #DDD7CC" }}
            >
              <div
                className="text-2xl font-bold"
                style={{ color: T.gold, fontFamily: "Times New Roman, serif" }}
              >
                {formatCurrency(Number(room.basePrice || 0))}
                <span className="text-sm font-normal text-gray-500">
                  /night
                </span>
              </div>
              <p className="text-sm mt-1" style={{ color: "#CFC8BC" }}>
                Room is available for booking
              </p>
            </div>
          )}

          {/* Maintenance note */}
          {room.status === "maintenance" && room.maintenanceNote && (
            <div
              className="rounded-xl p-4"
              style={{ background: "#f5f3ff", border: "1px solid #c4b5fd" }}
            >
              <div className="flex items-start gap-2">
                <Wrench
                  className="w-4 h-4 mt-0.5"
                  style={{ color: "#6d28d9" }}
                />
                <div>
                  <p
                    className="text-sm font-semibold"
                    style={{ color: "#6d28d9" }}
                  >
                    Issue Note
                  </p>
                  <p className="text-sm mt-0.5" style={{ color: "#6d28d9" }}>
                    {room.maintenanceNote}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Action buttons */}
          <div className="space-y-2 pt-2">
            {room.status === "vacant" && (
              <button
                onClick={() => navigate("/hotel/check-in")}
                className="w-full py-4 rounded-xl font-bold text-white text-sm transition-all shadow-md"
                style={{
                  background: `linear-gradient(135deg, ${T.gold}, ${T.darkGold})`,
                }}
              >
                PROCESS CHECK-IN
              </button>
            )}
            {mustCheck && booking && onPrintBill && (
              <button
                onClick={() => onPrintBill(booking)}
                className="w-full py-4 rounded-xl font-bold text-white text-sm transition-all shadow-md flex items-center justify-center gap-2"
                style={{
                  background: "linear-gradient(135deg, #4F46E5, #3730A3)",
                }}
              >
                <FileText className="w-4 h-4" />
                PRINT & GENERATE BILL
              </button>
            )}
            {room.status === "occupied" && booking && (
              <button
                onClick={() => navigate(`/hotel/checkout?bookingId=${booking.id}`)}
                className="w-full py-4 rounded-xl font-bold text-white text-sm transition-all shadow-md flex items-center justify-center gap-2"
                style={{
                  background: "#9c0000",
                }}
              >
                <LogOut className="w-4 h-4" />
                CHECK OUT & SETTLE BILL
              </button>
            )}
            {room.status === "cleaning" && (
              <button
                onClick={() => {
                  onStatusChange(room.id, "vacant");
                  onClose();
                }}
                className="w-full py-4 rounded-xl font-bold text-sm transition-colors duration-200 bg-[#B8860B] hover:bg-[#9A7209] shadow-md"
                style={{
                  color: "#ffffff",
                  border: "none",
                }}
              >
                MARK ROOM READY ✓
              </button>
            )}
            {room.status === "maintenance" && (
              <button
                onClick={() => {
                  onStatusChange(room.id, "vacant", {
                    maintenanceNote: undefined,
                  });
                  onClose();
                }}
                className="w-full py-3 rounded-xl font-medium text-sm"
                style={{
                  background: "#fef2f2",
                  color: "#dc2626",
                  border: "1px solid #fca5a5",
                }}
              >
                Mark Issue Fixed ✓
              </button>
            )}
            {room.status === "vacant" && (
              <button
                onClick={() => {
                  onStatusChange(room.id, "maintenance");
                  onClose();
                }}
                className="w-full py-3.5 rounded-xl font-bold text-sm bg-white active:scale-[0.98] transition-all"
                style={{ border: `1.5px solid ${T.border}`, color: "#6d28d9" }}
              >
                REPORT MAINTENANCE ISSUE
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── CHECK-OUT MODAL ────────────────────────────────────────────
function CheckOutModal({
  booking,
  room,
  hotelId,
  onConfirm,
  onClose,
}: {
  booking: Booking;
  room?: Room;
  hotelId: string;
  onConfirm: (bookingId: string, roomId: string, paymentMode: string) => void;
  onClose: () => void;
}) {
  const { bills, miscCharges, restaurantOrders } = usePMS();
  const { isPMSUser } = useAuth();
  const isPMSApp = isPMSUser;
  const restaurantEnabled = !isPMSApp && JSON.parse(localStorage.getItem("restaurantEnabled") ?? "true");
  const [paymentMode, setPaymentMode] = useState("Cash");

  const roomBills = bills.filter(
    (b) => b.hotelId === hotelId && (b.booking?.id === booking.id || b.bookingId === booking.id),
  );
  const miscList = miscCharges.filter(
    (m) => m.hotelId === hotelId && m.bookingId === booking.id,
  );
  const restaurantList = restaurantOrders.filter(
    (o) =>
      o.hotelId === hotelId &&
      o.bookingId === booking.id &&
      o.paymentMethod === "room" &&
      o.status === "billed",
  );

  const nights = nightsBetween(
    `${booking.checkInDate}T${booking.checkInTime || "12:00"}`,
    `${booking.checkOutDate}T${booking.checkOutTime || "12:00"}`,
  );
  const existingBill = roomBills[0];
  const roomCharge = existingBill
    ? Number(existingBill.roomCharges || 0)
    : Number(booking.totalAmount || 0);
  const miscTotal = miscList.reduce((s, m) => s + Number(m.amount), 0);
  const restaurantTotal = restaurantEnabled ? restaurantList.reduce((s, o) => s + Number(o.totalAmount), 0) : 0;
  const subTotal = roomCharge + miscTotal + restaurantTotal;
  const effectiveDailyRent = Math.max(0, roomCharge) / Math.max(nights, 1);
  const fallbackTaxRate = calculateRoomTax(effectiveDailyRent, 1).rate;
  const tax = existingBill
    ? Number(existingBill.taxAmount || 0)
    : Math.round((subTotal * fallbackTaxRate) / 100);
  const displayTaxRate =
    subTotal > 0
      ? Number(((tax / subTotal) * 100).toFixed(2))
      : fallbackTaxRate;
  const grandTotal = existingBill
    ? Number(existingBill.totalAmount || 0)
    : subTotal + tax;
  const advance = Number(booking.advanceAmount || 0);
  const balance = grandTotal - advance;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4"
      style={{ background: "rgba(0,0,0,0.6)" }}
    >
      <div
        className="w-full max-w-lg max-h-[95vh] overflow-y-auto rounded-xl sm:rounded-2xl"
        style={{ background: T.card }}
      >
        {/* Header */}
        <div
          className="px-6 py-4 flex items-center justify-between"
          style={{
            background: T.sidebar,
            borderBottom: `1px solid #E5E1DA`,
          }}
        >
          <div>
            <h2 style={{ fontFamily: "Times New Roman, serif", color: T.gold }}>
              Check-Out — Room {booking.room?.roomNumber || room?.roomNumber || booking.roomId?.slice(-4)}
            </h2>
            <p
              className="text-xs mt-0.5"
              style={{ color: "rgba(255,255,255,0.7)" }}
            >
              {booking.guestName}
            </p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Bill breakdown */}
          <div
            className="rounded-xl overflow-hidden"
            style={{ border: `1px solid ${T.border}` }}
          >
            <div
              className="px-4 py-3"
              style={{
                background: "#FFFFFF",
                borderBottom: `1px solid ${T.border}`,
              }}
            >
              <h3
                className="font-bold text-sm"
                style={{
                  fontFamily: "Times New Roman, serif",
                  color: T.darkGold,
                }}
              >
                Final Bill Summary
              </h3>
            </div>
            <div className="p-4 space-y-2.5">
              <div className="flex justify-between text-sm">
                <span style={{ color: T.sub }}>
                  Room Charge ({nights} nights ×{" "}
                  {formatCurrency(
                    existingBill
                      ? Number(existingBill.roomCharges || 0) / Math.max(nights, 1)
                      : Number(room?.basePrice || 0)
                  )})
                </span>
                <span className="font-medium">
                  {formatCurrency(roomCharge)}
                </span>
              </div>
              {restaurantTotal > 0 && (
                <div className="flex justify-between text-sm">
                  <span style={{ color: T.sub }}>Restaurant Charges</span>
                  <span className="font-medium">
                    {formatCurrency(restaurantTotal)}
                  </span>
                </div>
              )}
              {miscTotal > 0 && (
                <div className="flex justify-between text-sm">
                  <span style={{ color: T.sub }}>
                    Misc. Charges ({miscList.length} items)
                  </span>
                  <span className="font-medium">
                    {formatCurrency(miscTotal)}
                  </span>
                </div>
              )}
              <div
                className="flex justify-between text-sm border-t pt-2"
                style={{ borderColor: T.border }}
              >
                <span style={{ color: T.sub }}>Sub Total</span>
                <span className="font-medium">{formatCurrency(subTotal)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span style={{ color: T.sub }}>GST ({displayTaxRate}%)</span>
                <span className="font-medium">{formatCurrency(tax)}</span>
              </div>
              <div
                className="flex justify-between font-bold text-base border-t pt-2"
                style={{ borderColor: T.border }}
              >
                <span style={{ color: T.darkGold }}>Grand Total</span>
                <span style={{ color: T.gold }}>
                  {formatCurrency(grandTotal)}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-green-700">Advance Paid</span>
                <span className="font-medium text-green-700">
                  – {formatCurrency(advance)}
                </span>
              </div>
              <div
                className="flex justify-between font-bold text-lg"
                style={{ color: balance > 0 ? "#dc2626" : "#16a34a" }}
              >
                <span>Balance {balance > 0 ? "Due" : "Refund"}</span>
                <span>{formatCurrency(Math.abs(balance))}</span>
              </div>
            </div>
          </div>

          {/* Payment mode */}
          <div>
            <label
              className="block text-xs font-semibold mb-2 uppercase tracking-wide"
              style={{ color: T.darkGold }}
            >
              Payment Mode
            </label>
            <div className="grid grid-cols-3 gap-2">
              {["Cash", "Card", "UPI", "Bank Transfer", "Cheque", "Credit"].map(
                (mode) => (
                  <button
                    key={mode}
                    onClick={() => setPaymentMode(mode)}
                    className="py-2.5 rounded-xl text-sm font-medium transition-all"
                    style={{
                      background:
                        paymentMode === mode
                          ? `linear-gradient(135deg, ${T.gold}, ${T.darkGold})`
                          : "#FFFFFF",
                      color: paymentMode === mode ? "white" : T.darkGold,
                      border: `1.5px solid ${paymentMode === mode ? T.gold : T.border}`,
                    }}
                  >
                    {mode}
                  </button>
                ),
              )}
            </div>
          </div>

          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="flex-1 py-3 rounded-xl text-sm"
              style={{ border: `1px solid ${T.border}`, color: T.darkGold }}
            >
              Cancel
            </button>
            <button
              onClick={() => onConfirm(booking.id, booking.roomId, paymentMode)}
              className="flex-1 py-3 rounded-xl font-medium text-white text-sm"
              style={{
                background: "linear-gradient(135deg, #16a34a, #15803d)",
                boxShadow: "0 2px 8px rgba(22,163,74,0.3)",
              }}
            >
              <div className="flex items-center justify-center gap-2">
                <Receipt className="w-4 h-4" /> Confirm Check-Out
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── MINI STAT CARD ─────────────────────────────────────────────
function StatCard({
  label,
  value,
  icon,
  color,
  sub,
}: {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  color: string;
  sub?: string;
}) {
  return (
    <div
      className="rounded-xl p-4 flex flex-col gap-2"
      style={{
        background: T.card,
        border: `1px solid ${T.border}`,
        boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
      }}
    >
      <div className="flex items-center justify-between">
        <div
          className="w-10 h-10 rounded-lg flex items-center justify-center"
          style={{ background: `${color}18`, color }}
        >
          {icon}
        </div>
        <TrendingUp className="w-4 h-4 text-green-500" />
      </div>
      <div
        className="text-2xl font-bold"
        style={{ color: T.text, fontFamily: "Times New Roman, serif" }}
      >
        {value}
      </div>
      <div
        className="text-sm"
        style={{ color: T.sub, fontFamily: "Georgia, serif" }}
      >
        {label}
      </div>
      {sub && (
        <div className="text-xs" style={{ color: "#9CA3AF" }}>
          {sub}
        </div>
      )}
    </div>
  );
}

// ── ROOM CARD ──────────────────────────────────────────────────
function RoomCard({
  room,
  booking,
  onClick,
  onContextMenu,
  businessDay,
}: {
  room: Room;
  booking?: Booking;
  onClick: () => void;
  onContextMenu?: (e: React.MouseEvent, room: Room) => void;
  businessDay?: string;
}) {
  const cfg = SC[room.status];
  const roomStatusColors = useRoomStatusColors({
    checkInColor: "#b91c1c",
    checkOutColor: "#07b44c",
    maintenanceColor: "#07b44c",
  });
  const cardBg =
    room.status === "occupied"
      ? roomStatusColors.checkInColor
      : room.status === "vacant"
        ? roomStatusColors.checkOutColor
        : room.status === "maintenance"
          ? roomStatusColors.maintenanceColor
          : cfg.bg;
  
  const mustCheck = room.status === "occupied" && booking && isMustCheck(booking.checkOutDate, businessDay);
  const cardBorder = mustCheck ? "#dc2626" : cardBg;
  const nights = booking
    ? nightsBetween(
      `${booking.checkInDate}T${booking.checkInTime || "12:00"}`,
      `${booking.checkOutDate}T${booking.checkOutTime || "12:00"}`,
    )
    : 0;

  return (
    <button
      onClick={onClick}
      onContextMenu={(e) => onContextMenu && onContextMenu(e, room)}
      className="rounded-none text-left transition-all w-full"
      style={{
        background: cardBg,
        border: mustCheck ? `2.5px solid ${cardBorder}` : `1.5px solid ${cardBorder}`,
        padding: "9px",
        boxShadow: mustCheck ? "0 0 15px rgba(220, 38, 38, 0.4)" : "none",
        zIndex: mustCheck ? 10 : 1,
        fontFamily: "Calibri, 'Calibri Regular', sans-serif",
        color: "#ffffff",
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = "translateY(-2px)";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = "translateY(0)";
      }}
    >
      <div className="flex items-start justify-between mb-2">
        <div>
          <div
            className="text-sm font-bold"
            style={{ fontFamily: "Calibri, 'Calibri Regular', sans-serif", color: "#ffffff" }}
          >
            {room.roomNumber}
          </div>
          <div className="text-xs" style={{ color: "#ffffff", fontFamily: "Calibri, 'Calibri Regular', sans-serif" }}>
            {room.roomType?.name || "Standard"} · F{room.floor}
          </div>
        </div>
          <div className="flex items-center gap-2">
            <span
              className="text-xs px-2 py-0.5 rounded-full font-semibold"
              style={{
                background: "white",
                color: cfg.text,
                border: `1px solid ${cfg.border}`,
              }}
            >
              {cfg.label}
            </span>
            {mustCheck && (
              <span className="text-[9px] px-2 py-0.5 rounded-full font-black bg-white text-red-600 animate-pulse border border-red-200 shadow-sm">
                MUST CHECK
              </span>
            )}
          </div>
      </div>
      <div className="space-y-1">
        {room.status === "vacant" && (
          <>
            <div className="text-sm font-bold" style={{ color: "#ffffff", fontFamily: "Calibri, 'Calibri Regular', sans-serif" }}>
              {formatCurrency(Number(room.basePrice || 0))}
              <span className="text-xs font-normal" style={{ color: "#ffffff", fontFamily: "Calibri, 'Calibri Regular', sans-serif" }}>/night</span>
            </div>
            <div className="text-xs" style={{ color: "#ffffff", fontFamily: "Calibri, 'Calibri Regular', sans-serif" }}>
              Max {room.maxOccupancy} guests
            </div>
          </>
        )}
        {room.status === "occupied" && booking && (
          <>
            <div className="text-xs font-semibold" style={{ color: "#ffffff", fontFamily: "Calibri, 'Calibri Regular', sans-serif" }}>
              {booking.guestName}
              {(booking.companyName || (booking as any).company?.name) && ` • ${booking.companyName || (booking as any).company?.name}`}
            </div>
            <div className="text-xs" style={{ color: "#ffffff", fontFamily: "Calibri, 'Calibri Regular', sans-serif" }}>
              {formatActualCheckInDateTime(booking as any, (booking as any)?.reservation, booking.checkInDate)} → {formatCheckOutDateTime(booking)}
            </div>
            <div className="text-xs font-medium" style={{ color: "#ffffff", fontFamily: "Calibri, 'Calibri Regular', sans-serif" }}>
              ({nights}N) · Bal:{" "}
              {formatCurrency(Number(booking.totalAmount) - Number(booking.advanceAmount))}
            </div>
          </>
        )}
        {room.status === "cleaning" && (
          <div className="text-xs" style={{ color: "#ffffff", fontFamily: "Calibri, 'Calibri Regular', sans-serif" }}>
            Being serviced · Tap to mark ready
          </div>
        )}
        {room.status === "maintenance" && (
          <div className="text-xs" style={{ color: "#ffffff", fontFamily: "Calibri, 'Calibri Regular', sans-serif" }}>
            {room.maintenanceNote || "Under maintenance"}
          </div>
        )}
      </div>
    </button>
  );
}

// ── MAIN DASHBOARD ─────────────────────────────────────────────
export function HotelDashboard() {
  const { user, currentHotelId, businessDay } = useAuth();
  const navigate = useNavigate();
  const {
    rooms,
    bookings,
    restaurantOrders,
    updateRoom,
    updateBooking,
    addInvoice,
    hotels,
  } = usePMS();

  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; room: Room } | null>(null);
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [checkoutBooking, setCheckoutBooking] = useState<Booking | null>(null);
  const [viewInvoice, setViewInvoice] = useState<any>(null);
  const [previewBooking, setPreviewBooking] = useState<Booking | null>(null);

  const [roomSearch, setRoomSearch] = useState("");
  const [filterFloor, setFilterFloor] = useState<string | "all">("all");
  const [filterType, setFilterType] = useState<string | "all">("all");
  const [filterStatus, setFilterStatus] = useState<string | "all">("all");

  const roomCardClickTimersRef = useRef<Record<string, number>>({});

  const hotelId = currentHotelId || user?.hotelId || user?.hotel?.id || "";
  const hotel = hotels.find((h) => String(h.id) === String(hotelId));
  const hotelFromUser: any =
    (user as any)?.hotel ||
    (user as any)?.hotelData ||
    (user as any)?.property ||
    null;
  const resolvedHotel = hotel || hotelFromUser || null;
  const hotelForInvoice: any =
    hotel ||
    (user as any)?.hotel ||
    (user as any)?.hotelData ||
    (user as any)?.property ||
    null;

  const hotelRooms = useMemo(
    () => rooms.filter((r) => r.hotelId === hotelId),
    [rooms, hotelId],
  );
  const hotelBookings = useMemo(
    () => bookings.filter((b) => b.hotelId === hotelId),
    [bookings, hotelId],
  );

  const stats = useMemo(() => {
    const total = hotelRooms.length;
    const occupied = hotelRooms.filter((r) => r.status === "occupied").length;
    const cleaning = hotelRooms.filter((r) => r.status === "cleaning").length;
    const vacant = hotelRooms.filter((r) => r.status === "vacant").length;
    
    // Today's stats from bookings
    const today = businessDay ? businessDay.split("T")[0] : todayIST();
    const checkIns = hotelBookings.filter(b => b.checkInDate === today && b.status !== "cancelled").length;
    const checkOuts = hotelBookings.filter(b => b.checkOutDate === today && b.status !== "cancelled").length;
    const arrivals = hotelBookings.filter(b => b.checkInDate === today && b.status === "confirmed").length;

    return { total, occupied, cleaning, vacant, checkIns, checkOuts, arrivals };
  }, [hotelRooms, hotelBookings]);

  const filteredRooms = useMemo(
    () =>
      hotelRooms.filter((r) => {
        if (filterStatus !== "all" && r.status !== filterStatus) return false;
        if (filterFloor !== "all" && String(r.floor) !== filterFloor) return false;
        if (filterType !== "all" && (r.roomType?.name || "Standard") !== filterType) return false;
        if (
          roomSearch &&
          !r.roomNumber.toLowerCase().includes(roomSearch.toLowerCase())
        )
          return false;
        return true;
      }),
    [hotelRooms, filterStatus, filterFloor, filterType, roomSearch],
  );

  const getBooking = useCallback(
    (room: Room) =>
      hotelBookings.find(
        (b) =>
          b.roomId === room.id &&
          (b.status === "checked_in" || b.status === "pending" || b.status === "confirmed"),
      ),
    [hotelBookings, businessDay],
  );

  const handleContextMenuAction = useCallback((action: string, room: Room) => {
    setContextMenu(null);
    const booking = getBooking(room);

    switch (action) {
      case "check-in":
        navigate(`/hotel/check-in?roomId=${room.id}`);
        break;
      case "reserve":
        navigate(`/hotel/reservations?roomId=${room.id}`);
        break;
      case "maintenance":
        updateRoom(room.id, { status: "maintenance" });
        break;
      case "dirty":
        updateRoom(room.id, { status: "cleaning" });
        break;
      case "checkout":
        if (booking) navigate(`/hotel/checkout?bookingId=${booking.id}`);
        break;
      case "invoice":
        if (booking) navigate(`/hotel/invoices?bookingId=${booking.id}`);
        break;
      case "print-bill":
        if (booking) handlePrintAndGenerateBill(booking);
        break;
    }
  }, [navigate, updateRoom, getBooking]);

  const handleCheckOut = useCallback(
    (booking: Booking, paymentMode: string) => {
      updateBooking(booking.id, { status: "checked_out", finalPayment: paymentMode } as any);
      updateRoom(booking.roomId, { status: "cleaning" });
      setCheckoutBooking(null);
    },
    [updateBooking, updateRoom],
  );
  
  const handlePrintAndGenerateBill = useCallback(
    async (booking: Booking) => {
      try {
        const res = await api.get(`/bookings/${booking.id}/checkout-preview`);
        const checkoutSummary = res.data.data;

        const newInvoice = await addInvoice({
          billId: checkoutSummary.billId || checkoutSummary.id,
          guestAddress: checkoutSummary.guestAddress || "",
        });

        if (newInvoice) {
          setViewInvoice(newInvoice);
          toast.success("Bill generated successfully");
        }
      } catch (error) {
        console.error("Error generating invoice:", error);
        toast.error("Failed to generate bill preview");
      }
    },
    [addInvoice],
  );

  const handleRoomCardClick = useCallback((room: Room) => {
    if (room.status === "vacant") {
      navigate(`/hotel/check-in?roomId=${room.id}`);
      return;
    }

    const existingTimer = roomCardClickTimersRef.current[room.id];
    if (existingTimer) {
      window.clearTimeout(existingTimer);
    }

    roomCardClickTimersRef.current[room.id] = window.setTimeout(() => {
      setSelectedRoom(room);
      delete roomCardClickTimersRef.current[room.id];
    }, 220);
  }, [navigate]);

  const handleContextMenu = useCallback((e: React.MouseEvent, room: Room) => {
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY, room });
  }, []);

  useEffect(() => {
    return () => {
      Object.values(roomCardClickTimersRef.current).forEach((timerId) => {
        window.clearTimeout(timerId);
      });
      roomCardClickTimersRef.current = {};
    };
  }, []);

  const hotelData = (hotel || {}) as any;
  const hotelName = hotelData.name || hotelData.hotelName || hotelData.hotel_name || user?.hotel?.name || "";

  return (
    <AppLayout title="Hotel Dashboard">
      <div className="space-y-6">
        <div
          className="space-y-5"
          style={{ fontFamily: "Georgia, Inter, sans-serif" }}
        >
          {/* Hotel Header row */}
          <div
            className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 md:gap-6 p-4 sm:p-7 rounded-sm shadow-sm border"
            style={{ background: "#1F2937", border: "1px solid #E5E1DA" }}
          >
            <div className="hidden md:flex w-16 h-16 items-center justify-center flex-shrink-0 bg-white rounded-xl border border-white/10 p-2 shadow-lg">
              <img
                src={resolveLogoUrl(hotelData?.logoUrl)}
                alt="Logo"
                className="w-full h-full object-contain"
                onError={handleLogoImageError}
              />
            </div>
            <div className="min-w-0 w-full md:w-auto">
              <h2
                className="text-xl sm:text-2xl"
                style={{
                  fontFamily: "Times New Roman, serif",
                  color: T.gold,
                  marginBottom: "4px",
                  fontWeight: "bold"
                }}
              >
                {hotelName || resolveBrandName(hotelData)}
              </h2>
              <p
                className="text-xs flex flex-wrap gap-x-4 gap-y-1"
                style={{ color: "rgba(255,255,255,0.7)" }}
              >
                <span className="flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-[#C6A75E]" /> {[hotelData.address, hotelData.city].filter(Boolean).join(", ")}</span>
                {hotelData.gstNumber && <span className="flex items-center gap-1.5"><span className="text-[#C6A75E] font-bold">GST:</span> {hotelData.gstNumber}</span>}
                <span className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#C6A75E]/10 border border-[#C6A75E]/20 text-[#C6A75E] font-bold">
                  <Calendar className="w-3 h-3" />
                  Business Day: {businessDay ? new Date(businessDay).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '...'}
                </span>
              </p>
              <p className="text-[10px] sm:text-xs mt-1.5 flex items-center gap-3">
                 <span className="flex items-center gap-1">
                   {[...Array(5)].map((_,i) => (
                     <Star key={i} className={`w-2.5 h-2.5 ${i < (Number(hotelData.rating) || 0) ? "fill-[#C6A75E] text-[#C6A75E]" : "text-gray-600"}`} />
                   ))}
                 </span>
                 <span className="text-gray-400">|</span>
                 <span className="text-gray-300">Check-in: <span className="text-white">{hotelData.checkInTime || "14:00"}</span></span>
                 <span className="text-gray-400">|</span>
                 <span className="text-gray-300">Check-out: <span className="text-white">{hotelData.checkOutTime || "12:00"}</span></span>
              </p>
            </div>
            <div className="flex flex-col items-end gap-1.5 ml-auto text-right">
               <div style={{ color: "rgba(255,255,255,0.7)", fontSize: "11px" }}>Occupancy</div>
               <div className="text-2xl sm:text-3xl font-bold" style={{ color: T.gold }}>{stats.total ? Math.round((stats.occupied / stats.total) * 100) : 0}%</div>
               <div className="text-[10px] text-gray-400 italic font-medium">{stats.occupied}/{stats.total} rooms</div>
            </div>
          </div>

          {/* Stats row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
            <StatCard label="Occupied Rooms" value={stats.occupied} icon={<BedDouble className="w-5 h-5" />} color="#ef4444" sub={`${stats.vacant} vacant`} />
            <StatCard label="Today's Check-outs" value={stats.checkOuts} icon={<Users className="w-5 h-5" />} color="#3b82f6" sub={`${stats.checkOuts} pending check-outs`} />
            <StatCard label="Today's Reservations" value={stats.arrivals} icon={<Calendar className="w-5 h-5" />} color="#f59e0b" sub="as of today" />
            <StatCard label="Today's Check-ins" value={stats.checkIns} icon={<Users className="w-5 h-5" />} color="#8b5cf6" sub="pending check-ins" />
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 mt-2">
            {[
              { label: "All Rooms", value: stats.total, color: T.gold },
              { label: "Vacant", value: stats.vacant, color: "#22c55e" },
              { label: "Occupied", value: stats.occupied, color: "#ef4444" },
              { label: "Cleaning", value: stats.cleaning, color: "#f59e0b" }
            ].map(s => (
              <div key={s.label} className="p-3 bg-white border rounded-sm flex flex-col gap-1 border-[#E5E1DA]" style={{ borderLeft: `4px solid ${s.color}` }}>
                <div className="text-sm font-bold" style={{ color: s.color }}>{s.value}</div>
                <div className="text-[10px] text-gray-500 uppercase tracking-widest">{s.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Live Room Panel Header */}
        <div className="pt-6 border-t" style={{ borderColor: T.border }}>
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <div className="w-5 h-1.5 rounded-full" style={{ background: T.gold }} />
                <h3 className="text-lg font-bold" style={{ fontFamily: "Georgia, serif", color: T.text }}>Live Room Panel</h3>
              </div>
              <span className="text-xs text-gray-400 font-medium whitespace-nowrap">— {filteredRooms.length} rooms</span>
            </div>

            <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-64 min-w-[200px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-300" />
                <input
                  type="text"
                  placeholder="Search room / guest..."
                  className="w-full pl-10 pr-4 py-2 text-sm bg-white border rounded-lg focus:ring-1 focus:ring-[#C6A75E] outline-none"
                  style={{ borderColor: T.border }}
                  value={roomSearch}
                  onChange={(e) => setRoomSearch(e.target.value)}
                />
              </div>
              <select className="px-3 py-2 text-xs bg-white border rounded-lg outline-none" style={{ borderColor: T.border }} value={filterFloor} onChange={(e) => setFilterFloor(e.target.value)}>
                <option value="all">Floor (A)</option>
                {[...new Set(hotelRooms.map(r => r.floor))].sort().map(f => <option key={f} value={f}>Floor {f}</option>)}
              </select>
              <select className="px-3 py-2 text-xs bg-white border rounded-lg outline-none" style={{ borderColor: T.border }} value={filterType} onChange={(e) => setFilterType(e.target.value)}>
                <option value="all">Type (A)</option>
                {[...new Set(hotelRooms.map(r => r.roomType?.name || "Standard"))].sort().map(t => <option key={t} value={t}>{t}</option>)}
              </select>
              <button className="p-2 bg-white border rounded-lg hover:bg-gray-50" style={{ borderColor: T.border }}>
                <RefreshCw className="w-4 h-4 text-gray-400" />
              </button>
            </div>
          </div>
        </div>

        {/* Room Grid organized by Floor */}
        <div className="space-y-8">
          {[...new Set(filteredRooms.map(r => r.floor))].sort().map(floor => (
            <div key={floor} className="space-y-4">
              <div className="flex items-center gap-4">
                 <div className="px-3 py-1 bg-[#F5F4F0] border rounded-sm text-[10px] font-bold uppercase tracking-widest text-[#B8860B]" style={{ borderColor: "#DDD7CC" }}>Floor {floor}</div>
                 <div className="flex-1 h-px bg-[#E5E1DA]" />
                 <span className="text-[10px] font-medium text-gray-400 italic">{filteredRooms.filter(r => r.floor === floor).length} rooms</span>
              </div>
              <div className="grid grid-cols-2 xs:grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
                {filteredRooms.filter(r => r.floor === floor).map(room => (
                  <RoomCard key={room.id} room={room} booking={getBooking(room)} onClick={() => handleRoomCardClick(room)} onContextMenu={handleContextMenu} businessDay={businessDay} />
                ))}
              </div>
            </div>
          ))}
          {filteredRooms.length === 0 && (
            <div className="py-20 text-center flex flex-col items-center gap-4 bg-white rounded-xl border border-dashed" style={{ borderColor: T.border }}>
               <Search className="w-10 h-10 text-gray-200" />
               <div className="space-y-1">
                 <p className="text-gray-500 font-medium">No matching rooms found</p>
                 <p className="text-xs text-gray-400">Try adjusting your search or filters</p>
               </div>
               <button onClick={() => { setRoomSearch(""); setFilterFloor("all"); setFilterType("all"); setFilterStatus("all"); }} className="text-xs font-bold" style={{ color: T.gold }}>Clear all filters</button>
            </div>
          )}
          <div className="pt-8 flex items-center gap-3">
            <div className="h-px flex-1 bg-[#E5E1DA]" />
            <span className="text-xs ml-auto" style={{ color: "#9CA3AF" }}>
              Tap any room card for details & actions
            </span>
          </div>
        </div>
      </div>

      {selectedRoom && (
        <RoomDetailPanel
          room={selectedRoom}
          booking={getBooking(selectedRoom)}
          hotelId={hotelId}
          onClose={() => setSelectedRoom(null)}
          onStatusChange={(id, status, extra) => {
            updateRoom(id, { status, ...extra });
            setSelectedRoom(null);
          }}
          onCheckOut={(booking) => {
            setCheckoutBooking(booking);
            setSelectedRoom(null);
          }}
          onPrintBill={(booking) => {
            handlePrintAndGenerateBill(booking);
            setSelectedRoom(null);
          }}
          navigate={navigate}
        />
      )}

      {checkoutBooking && (
        <CheckOutModal
          booking={checkoutBooking}
          room={rooms.find((r) => r.id === checkoutBooking.roomId)}
          hotelId={hotelId}
          onConfirm={(bookingId, roomId, paymentMode) =>
            handleCheckOut(checkoutBooking, paymentMode)
          }
          onClose={() => setCheckoutBooking(null)}
        />
      )}

      {viewInvoice && (
        <InvoiceModal
          invoice={{
            ...viewInvoice,
            hotel: (viewInvoice as any).hotel || hotelForInvoice || resolvedHotel
          }}
          onClose={() => setViewInvoice(null)}
        />
      )}
      {previewBooking && (
        <BookingPreviewModal
          booking={previewBooking}
          room={rooms.find((r) => r.id === previewBooking.roomId)}
          onClose={() => setPreviewBooking(null)}
        />
      )}

      {contextMenu && (
        <RoomContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          status={contextMenu.room.status}
          roomNumber={contextMenu.room.roomNumber}
          guestName={getBooking(contextMenu.room)?.guestName}
          onClose={() => setContextMenu(null)}
          onAction={(action) => handleContextMenuAction(action, contextMenu.room)}
        />
      )}
    </AppLayout>
  );
}

export default HotelDashboard;
