import React from "react";
import { nightsBetween, todayIST } from "../utils/dateIST";
import { useState, useMemo, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router";
import { AppLayout } from "../layouts/AppLayout";
import { useAuth } from "../contexts/AuthContext";
import { usePMS, Room, Booking } from "../contexts/PMSContext";
import { formatDate, formatDateTime, formatActualCheckInDateTime, formatCheckOutDateTime, formatCurrency, generateId } from "../utils/format";
import {
  UserPlus,
  Check,
  Search,
  BedDouble,
  Users,
  Calendar,
  Phone,
  Mail,
  IndianRupee,
  CreditCard,
  FileText,
  X,
  ChevronRight,
  AlertCircle,
  Star,
  Home,
  LogIn,
  BookOpen,
  Building2,
  ArrowRight,
  Eye,
} from "lucide-react";
import { BookingPreviewModal } from "../components/BookingPreviewModal";
import { calculateRoomTax } from "../utils/tax";

const GOLD = "var(--accent-color, #C6A75E)";
const DARKGOLD = "var(--primary, #A8832D)";
const BG = "var(--background, #FAF7F2)";
const BORDER = "#E5E1DA";

// Theme Section Colors â€” all derived from the gold palette
const CLR_REG = "#374151";    // Slate-700  â€” Registration
const CLR_GUEST = "#C6A75E"; // Gold       â€” Guest Details
const CLR_CHECKIN = "#A8832D"; // Dark Gold  â€” Check-In
const CLR_ROOMS = "#6B7280";  // Gray-500   â€” Rooms
const CLR_OTHER = "#374151";  // Slate-700  â€” Other Details

const FIELD_CLS = "flex-1 bg-[#FAF7F2] border border-[#E5E1DA] rounded px-3 py-1.5 text-sm text-gray-800 outline-none transition focus:border-[#C6A75E] focus:ring-1 focus:ring-[#C6A75E]/40 placeholder:text-gray-400 h-9";
const LABEL_CLS = "text-[10px] font-black text-[#374151] uppercase tracking-widest w-32 shrink-0";

const FormFieldset = ({ legend, color, children, className = "" }: { legend: string, color: string, children: React.ReactNode, className?: string }) => (
  <div
    className={`relative pt-6 pb-4 px-4 rounded border mb-4 ${className}`}
    style={{ borderColor: color, background: "rgba(250,247,242,0.6)" }}
  >
    <div
      className="absolute -top-3 left-4 px-2 bg-white text-[10px] font-black uppercase tracking-widest whitespace-nowrap"
      style={{ color }}
    >
      {legend}
    </div>
    {children}
  </div>
);

type WizardStep = "type" | "guest" | "payment" | "confirm";

const EMPTY_GUEST = {
  guestName: "",
  guestPhone: "",
  guestEmail: "",
  plan: "EP",
  addressLine: "",
  state: "",
  idProof: "",
  adults: 1,
  children: 0,
  checkInDate: "",
  checkOutDate: "",
  checkInTime: "12:00",
  checkOutTime: "12:00",
  specialRequests: "",
  advanceAmount: 0,
  paymentMode: "Cash",
  companyId: "",
  companyName: "",
  companyGst: "",
  comingFrom: "",
  goingTo: "",
  purposeOfVisit: "Tourism",
  marketSegment: "",
  businessSource: "",
  vehicleDetails: "",
  registrationNumber: "",
  remarks: "",
};

function daysBetween(a: string, b: string) {
  return nightsBetween(a, b);
}

function today(businessDay?: string | null) {
  if (businessDay) return businessDay.split("T")[0];
  return todayIST();
}
function tomorrow(businessDay?: string | null) {
  const d = businessDay ? new Date(businessDay) : new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().split("T")[0];
}

// â”€â”€ ROOM PICKER â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function RoomPicker({
  rooms,
  selected,
  onSelect,
}: {
  rooms: Room[];
  selected: string[];
  onSelect: (ids: string[]) => void;
}) {
  const [filter, setFilter] = useState<"all" | string>("all");
  const types = [
    ...new Set(rooms.filter((r) => r.status === "vacant").map((r) => r.roomType?.name || "Standard")),
  ];
  const available = rooms.filter(
    (r) => r.status === "vacant" && (filter === "all" || (r.roomType?.name || "Standard") === filter),
  );

  return (
    <div className="space-y-3">
      <div className="flex gap-2 flex-wrap">
        <button
          onClick={() => setFilter("all")}
          className="px-3 py-1 rounded-lg text-xs font-medium transition-all"
          style={{
            background: filter === "all" ? GOLD : "#FFFFFF",
            color: filter === "all" ? "white" : DARKGOLD,
            border: `1px solid ${filter === "all" ? GOLD : BORDER}`,
          }}
        >
          All Types
        </button>
        {types.map((t) => (
          <button
            key={t}
            onClick={() => setFilter(t as any)}
            className="px-3 py-1 rounded-lg text-xs font-medium transition-all"
            style={{
              background: filter === t ? GOLD : "#FFFFFF",
              color: filter === t ? "white" : DARKGOLD,
              border: `1px solid ${filter === t ? GOLD : BORDER}`,
            }}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-64 overflow-y-auto pr-1">
        {available.map((r) => (
          <button
            key={r.id}
            onClick={() => {
              if (selected.includes(r.id)) {
                onSelect(selected.filter((id) => id !== r.id));
              } else {
                onSelect([...selected, r.id]);
              }
            }}
            className="p-3 rounded-xl text-left transition-all"
            style={{
              background: selected.includes(r.id) ? "rgba(221, 215, 204,0.1)" : "white",
              border: `2px solid ${selected.includes(r.id) ? GOLD : BORDER}`,
            }}
          >
            <div
              className="font-bold text-sm"
              style={{
                fontFamily: "Times New Roman, serif",
                color: selected.includes(r.id) ? DARKGOLD : "#1F2937",
              }}
            >
              Room {r.roomNumber}
            </div>
            <div className="text-xs mt-0.5" style={{ color: "#6B7280" }}>
              Floor {r.floor} Â· {r.roomType?.name || "Standard"}
            </div>
            <div className="text-xs" style={{ color: "#9CA3AF" }}>
              Max {r.maxOccupancy} guests
            </div>
          </button>
        ))}
        {available.length === 0 && (
          <div
            className="col-span-3 text-center py-8 text-sm"
            style={{ color: "#9CA3AF" }}
          >
            No vacant rooms of this type
          </div>
        )}
      </div>
    </div>
  );
}

export function CheckIn() {
  const { user, currentHotelId, businessDay } = useAuth();
  const { bookings, rooms, updateBooking, walkInCheckIn, hotels, companies } = usePMS();
  const isAdmin = user?.role === "admin";
  const hotelId = isAdmin
    ? (currentHotelId || hotels[0]?.id || "")
    : (user?.hotelId || "");

  const [mode, setMode] = useState<"list" | "walkin">("list");
  const [step, setStep] = useState<WizardStep>("type");
  const [checkInType, setCheckInType] = useState<"walkin" | "reservation" | "group">("walkin");
  const [form, setForm] = useState({
    ...EMPTY_GUEST,
    checkInDate: today(businessDay),
    checkOutDate: tomorrow(businessDay),
  });
  const [selectedRoomIds, setSelectedRoomIds] = useState<string[]>([]);
  const [customRoomRate, setCustomRoomRate] = useState<number>(0);
  const [roomRateInput, setRoomRateInput] = useState("");
  const [search, setSearch] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [checkInTime, setCheckInTime] = useState("");
  const [checkOutTime, setCheckOutTime] = useState("");
  const [previewBooking, setPreviewBooking] = useState<Booking | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [reservationId, setReservationId] = useState("");
  // Tracks the source reservation booking ID when doing room-assign flow
  const [sourceReservationId, setSourceReservationId] = useState("");
  const navigate = useNavigate();

  const [searchParams, setSearchParams] = useSearchParams();
  const paramRoomId = searchParams.get("roomId");
  const paramBookingId = searchParams.get("bookingId");

  useEffect(() => {
    if (paramRoomId) {
      setMode("walkin");
      setStep("guest"); // Skip type selection and go to guest details if room is pre-selected
      setSelectedRoomIds([paramRoomId]);
      const room = rooms.find((r) => r.id === paramRoomId);
      if (room) {
        const baseRate = Number(room.basePrice);
        setCustomRoomRate(baseRate);
        setRoomRateInput(String(baseRate));
      }
      // Clear the param after use to avoid re-triggering on re-render
      // setSearchParams({}, { replace: true });
    }
  }, [paramRoomId, rooms]);

  useEffect(() => {
    if (paramBookingId && bookings.length > 0) {
      const booking = bookings.find((b) => b.id === paramBookingId);
      if (booking) {
        // Clear param to avoid infinite loops or re-triggering logic
        setSearchParams((prev) => {
          prev.delete("bookingId");
          return prev;
        }, { replace: true });

        // Trigger the check-in logic (handles both direct check-in and wizard redirect)
        handleCheckInReservation(booking.id);
      }
    }
  }, [paramBookingId, bookings, setSearchParams]);

  const hotelRooms = rooms.filter((r) => r.hotelId === hotelId);
  const confirmedBookings = bookings.filter((b) => {
    const matchHotel = b.hotelId === hotelId;
    const roomNum = b.room?.roomNumber || "";
    const matchSearch =
      b.guestName.toLowerCase().includes(search.toLowerCase()) ||
      roomNum.includes(search);
    return matchHotel && (b.status === "pending" || b.status === "confirmed") && matchSearch;
  });
  const checkedInBookings = bookings.filter(
    (b) => b.hotelId === hotelId && b.status === "checked_in",
  );

  const hotel = hotels.find((h) => h.id === hotelId);
  const selectedRooms = rooms.filter((r) => selectedRoomIds.includes(r.id));
  const selectedRoom = selectedRooms[0];

  // Seed customRoomRate when a room is selected; user can override in payment step
  const handleRoomSelect = (ids: string[]) => {
    setSelectedRoomIds(ids);
  };

  const nights = nightsBetween(
    `${form.checkInDate}T${form.checkInTime || "11:00"}`,
    `${form.checkOutDate}T${form.checkOutTime || "11:00"}`
  );
  const roomRate = customRoomRate > 0
    ? customRoomRate
    : (checkInType === "reservation"
      ? Number(bookings.find(b => b.id === reservationId)?.roomPrice || 0)
      : Number(selectedRoom?.basePrice || 0));
  const roomCharge = roomRate * nights * selectedRoomIds.length;
  const taxInfo = calculateRoomTax(roomRate, nights);
  const gst = taxInfo.amount * selectedRoomIds.length;
  const grandTotal = roomCharge + gst;
  const balance = grandTotal - form.advanceAmount;

  const f = (key: keyof typeof form, val: any) =>
    setForm((p) => ({ ...p, [key]: val }));

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(""), 5000);
  };

  // Check-in from reservation â€” calls real backend endpoint
  // If the booking has NO roomId (manual string or no room assigned), redirect to
  // the walk-in wizard at the "room" step with all details pre-filled.
  const handleCheckInReservation = async (bookingId: string) => {
    const booking = bookings.find((b) => b.id === bookingId);
    if (!booking) return;

    // â”€â”€ Case: no room assigned â€” redirect to room-picker wizard â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    if (!booking.roomId) {
      // Pre-fill form from reservation data
      setForm({
        guestName: booking.guestName || "",
        guestPhone: booking.guestPhone || "",
        guestEmail: booking.guestEmail || "",
        plan: (booking as any).plan || "EP",
        addressLine: (booking as any).addressLine || "",
        state: (booking as any).state || "",
        idProof: (booking as any).idProof || "",
        adults: booking.adults ?? 1,
        children: booking.children ?? 0,
        checkInDate: booking.checkInDate
          ? new Date(booking.checkInDate).toISOString().split("T")[0]
          : today(),
        checkOutDate: booking.checkOutDate
          ? new Date(booking.checkOutDate).toISOString().split("T")[0]
          : tomorrow(),
        checkInTime: (booking as any).checkInTime || "12:00",
        checkOutTime: (booking as any).checkOutTime || hotel?.checkOutTime || "12:00",
        specialRequests: (booking as any).specialRequests || "",
        advanceAmount: Number(booking.advanceAmount) || 0,
        paymentMode: (booking as any).paymentMode || "Cash",
        companyId: (booking as any).companyId || "",
        companyName: (booking as any).companyName || "",
        companyGst: (booking as any).companyGst || "",
        comingFrom: (booking as any).comingFrom || "",
        goingTo: (booking as any).goingTo || "",
        purposeOfVisit: (booking as any).purposeOfVisit || "Tourism",
        marketSegment: (booking as any).marketSegment || "",
        businessSource: (booking as any).businessSource || "",
        vehicleDetails: (booking as any).vehicleDetails || "",
        registrationNumber: (booking as any).registrationNumber || "",
        remarks: (booking as any).remarks || "",
      });
      // Pre-fill room rate from the reservation's roomPrice
      const reservedRate = Number((booking as any).roomPrice || 0);
      if (reservedRate > 0) {
        setCustomRoomRate(reservedRate);
        setRoomRateInput(String(reservedRate));
      }
      // Remember the source reservation so we can cancel it after check-in
      setSourceReservationId(bookingId);
      setSelectedRoomIds([]);
      setCheckInType("walkin");
      setMode("walkin");
      setStep("guest"); // jump straight to guest details (room selection is now in Step 2)
      return;
    }

    // â”€â”€ Case: room is assigned â€” standard direct check-in â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    const now = new Date();
    const actualCheckInTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    try {
      await updateBooking(bookingId, {
        status: "checked_in",
        checkInDate: booking.checkInDate,
        checkOutDate: booking.checkOutDate,
        checkInTime: actualCheckInTime,
        checkOutTime: booking.checkOutTime || hotel?.checkOutTime || "12:00",
        roomPrice: Number(booking.roomPrice || 0),
      } as any);
      showSuccess(
        `âœ“ ${booking.guestName} checked in to Room ${booking.room?.roomNumber || ""}`,
      );
      // Wait a brief moment for the user to see the success message before redirecting
      setTimeout(() => {
        navigate(isAdmin ? "/admin/dashboard" : "/hotel/dashboard");
      }, 1500);
    } catch (e: any) {
      setErrorMsg(e?.response?.data?.message || "Check-in failed");
      setTimeout(() => setErrorMsg(""), 4000);
    }
  };

  // Walk-in check-in â€” calls real backend walk-in endpoint
  const handleWalkIn = async () => {
    if (selectedRoomIds.length === 0) {
      setErrorMsg("Please select at least one room");
      return;
    }
    if (form.advanceAmount > grandTotal) {
      setErrorMsg("Advance cannot exceed Grand Total");
      return;
    }
    setErrorMsg("");
    try {
      const result = await walkInCheckIn({
        roomIds: selectedRoomIds,
        plan: form.plan || "EP",
        guestName: form.guestName,
        guestPhone: form.guestPhone,
        guestEmail: form.guestEmail || undefined,
        addressLine: form.addressLine || undefined,
        idProof: form.idProof || undefined,
        adults: form.adults,
        children: form.children,
        checkInDate: form.checkInDate,
        checkOutDate: form.checkOutDate,
        checkInTime: form.checkInTime || undefined,
        checkOutTime: form.checkOutTime || undefined,
        advanceAmount: form.advanceAmount,
        paymentMode: form.paymentMode,
        specialRequests: form.specialRequests || undefined,
        companyId: form.companyId || undefined,
        companyName: form.companyName || undefined,
        companyGst: form.companyGst || undefined,
        roomRate,
        taxAmount: gst,
        comingFrom: form.comingFrom || undefined,
        goingTo: form.goingTo || undefined,
        purposeOfVisit: form.purposeOfVisit || undefined,
        marketSegment: form.marketSegment || undefined,
        businessSource: form.businessSource || undefined,
        vehicleDetails: form.vehicleDetails || undefined,
        registrationNumber: form.registrationNumber || undefined,
        remarks: form.remarks || undefined,
      });

      // If this walk-in was triggered from a reservation-without-room, cancel that reservation
      if (sourceReservationId) {
        try {
          await updateBooking(sourceReservationId, { status: "cancelled" } as any);
        } catch (_) {
          // Non-critical: walk-in succeeded, reservation cancel failure is a warning only
        }
        setSourceReservationId("");
      }

      showSuccess(
        `âœ“ ${form.guestName} checked in to ${selectedRoomIds.length} Room(s) (${selectedRooms.map(r => r.roomNumber).join(", ")}) â€” Booking #${result.booking.id.slice(-6).toUpperCase()}`,
      );
      setMode("list");
      setStep("type");
      setForm({ ...EMPTY_GUEST, checkInDate: today(businessDay), checkOutDate: tomorrow(businessDay) });
      setSelectedRoomIds([]);
      setCustomRoomRate(0);
      setRoomRateInput("");

      // Redirect to dashboard on success
      setTimeout(() => {
        navigate(isAdmin ? "/admin/dashboard" : "/hotel/dashboard");
      }, 1500);
    } catch (e: any) {
      setErrorMsg(e?.response?.data?.message || "Walk-in check-in failed. Please try again.");
    }
  };

  const stepTitles: Record<WizardStep, string> = {
    type: "Choose Check-In Type",
    guest: "Guest Details & Room Selection",
    payment: "Payment & Advance",
    confirm: "Confirm Check-In",
  };

  const steps: WizardStep[] = ["type", "guest", "payment", "confirm"];
  const currentIdx = steps.indexOf(step);

  const canNext = () => {
    if (step === "type") return true;
    if (step === "guest")
      return (
        !!form.guestName &&
        !!form.guestPhone &&
        !!form.checkInDate &&
        !!form.checkOutDate &&
        selectedRoomIds.length > 0
      );
    if (step === "payment") return true;
    return true;
  };

  const goNext = () => {
    if (step === "type" && checkInType === "reservation") return; // handled by confirm
    const next = steps[currentIdx + 1];
    if (next) setStep(next);
  };
  const goPrev = () => {
    const prev = steps[currentIdx - 1];
    if (prev) setStep(prev);
  };

  // Guard for admin without selected hotel
  if (isAdmin && !currentHotelId) {
    return (
      <AppLayout title="Check-In">
        <div className="space-y-6">
          <div className="flex flex-col items-center justify-center h-[60vh] text-center p-6 bg-white rounded-2xl border border-[#E5E1DA] shadow-sm">
            <div className="w-16 h-16 bg-[#F3F4F6] rounded-full flex items-center justify-center mb-4 text-[#9CA3AF]">
              <Building2 className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-bold text-[#1F2937] mb-2" style={{ fontFamily: "Times New Roman, serif" }}>
              No Hotel Selected
            </h2>
            <p className="text-[#6B7280] max-w-sm text-sm">
              Please select a specific hotel from the top-left dropdown to perform a New Check-In.
            </p>
          </div>
        </div>
      </AppLayout>
    );
  }

  if (mode === "walkin") {
    return (
      <AppLayout title="Walk-In Wizard">
        <div className="space-y-6">
          <div className="mx-auto w-full max-w-full space-y-4 sm:space-y-5">
            {/* Back + progress */}
            <div className="flex items-center gap-4">
              <button
                onClick={() => {
                  setMode("list");
                  setStep("type");
                }}
                className="flex items-center gap-1.5 text-sm"
                style={{ color: DARKGOLD }}
              >
                <X className="w-4 h-4" /> Cancel
              </button>
              <div className="flex-1 flex gap-2">
                {steps.slice(1).map((s, i) => (
                  <div
                    key={s}
                    className="flex-1 h-1.5 rounded-full transition-all"
                    style={{
                      background: steps.indexOf(step) > i ? GOLD : "#E5E1DA",
                    }}
                  />
                ))}
              </div>
            </div>

            <div
              className="rounded-2xl overflow-hidden"
              style={{ background: "white", border: `1px solid ${BORDER}` }}
            >
              <div
                className="px-6 py-4 relative"
                style={{
                  background: "#FFFFFF",
                  borderBottom: `2px solid ${BORDER}`,
                }}
              >
                <h2
                  style={{
                    fontFamily: "Times New Roman, serif",
                    color: DARKGOLD,
                    fontSize: "1.1rem",
                  }}
                >
                  {stepTitles[step]}
                </h2>
                <p className="text-xs mt-0.5" style={{ color: "#9CA3AF" }}>
                  Step {currentIdx + 1} of {steps.length}
                </p>

              </div>

              <div className="p-6">
                {/* Step 1: Type */}
                {step === "type" && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      {[
                        {
                          type: "walkin",
                          icon: <LogIn className="w-6 h-6" />,
                          label: "Walk-in Guest",
                          desc: "New guest arriving directly",
                        },
                        {
                          type: "reservation",
                          icon: <BookOpen className="w-6 h-6" />,
                          label: "From Reservation",
                          desc: "Guest with prior booking",
                        },
                        {
                          type: "group",
                          icon: <Users className="w-6 h-6" />,
                          label: "Group Check-In",
                          desc: "Multiple rooms for one guest/group",
                        },
                      ].map((opt) => (
                        <button
                          key={opt.type}
                          onClick={() => setCheckInType(opt.type as any)}
                          className="p-5 rounded-xl text-left transition-all"
                          style={{
                            border: `2px solid ${checkInType === opt.type ? GOLD : BORDER}`,
                            background:
                              checkInType === opt.type
                                ? "rgba(184,134,11,0.06)"
                                : "white",
                          }}
                        >
                          <div
                            className="mb-2"
                            style={{
                              color: checkInType === opt.type ? GOLD : "#9CA3AF",
                            }}
                          >
                            {opt.icon}
                          </div>
                          <div
                            className="font-bold text-sm"
                            style={{
                              fontFamily: "Times New Roman, serif",
                              color:
                                checkInType === opt.type ? DARKGOLD : "#1F2937",
                            }}
                          >
                            {opt.label}
                          </div>
                          <div
                            className="text-xs mt-0.5"
                            style={{ color: "#9CA3AF" }}
                          >
                            {opt.desc}
                          </div>
                        </button>
                      ))}
                    </div>

                    {checkInType === "reservation" && (
                      <div className="space-y-2 mt-4">
                        <p
                          className="text-sm font-semibold"
                          style={{ color: DARKGOLD }}
                        >
                          Pending Reservations
                        </p>
                        <div className="space-y-2 max-h-60 overflow-y-auto">
                          {confirmedBookings.map((b) => (
                            <div
                              key={b.id}
                              className="flex items-center gap-3 p-3 rounded-xl"
                              style={{
                                border: `1px solid ${BORDER}`,
                                background: "#FFFFFF",
                              }}
                            >
                              <div
                                className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold flex-shrink-0"
                                style={{
                                  background: `linear-gradient(135deg, ${GOLD}, ${DARKGOLD})`,
                                }}
                              >
                                {b.guestName.charAt(0)}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div
                                  className="font-semibold text-sm"
                                  style={{ color: "#1F2937" }}
                                >
                                  {b.guestName}
                                </div>
                                <div
                                  className="text-xs"
                                  style={{ color: "#6B7280", fontFamily: "Segoe UI, Tahoma, sans-serif" }}
                                >
                                  {b.room?.roomNumber ? `Room ${b.room.roomNumber}` : (b.roomNumber || "No Room Assigned")} Â· {formatActualCheckInDateTime(b as any, (b as any)?.reservation, b.checkInDate)} â†’ {formatCheckOutDateTime(b as any, (b as any)?.reservation, b.checkOutDate)} ({daysBetween(b.checkInDate, b.checkOutDate)}N)
                                </div>
                              </div>
                              <div className="text-right mr-2">
                                <div
                                  className="text-sm font-bold"
                                  style={{ color: GOLD }}
                                >
                                  {formatCurrency(b.totalAmount)}
                                </div>
                                <div
                                  className="text-xs"
                                  style={{ color: "#16a34a" }}
                                >
                                  Adv: {formatCurrency(b.advanceAmount)}
                                </div>
                              </div>
                              <div className="flex flex-col gap-2 flex-shrink-0">
                                <button
                                  onClick={() => {
                                    handleCheckInReservation(b.id);
                                    setMode("list");
                                  }}
                                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-white shadow-sm flex items-center justify-center"
                                  style={{ background: "#16a34a" }}
                                >
                                  Check In
                                </button>
                                <button
                                  onClick={() => setPreviewBooking(b)}
                                  className="px-3 py-1.5 rounded-lg text-xs font-medium bg-gray-100 hover:bg-gray-200 border text-gray-700 flex flex-center shadow-sm flex items-center justify-center gap-1"
                                  title="View Details"
                                >
                                  <Eye className="w-3.5 h-3.5" /> View
                                </button>
                              </div>
                            </div>
                          ))}
                          {confirmedBookings.length === 0 && (
                            <div
                              className="text-center py-6 text-sm"
                              style={{ color: "#9CA3AF" }}
                            >
                              No pending reservations
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Step 2: Guest details */}
                {step === "guest" && (
                  <div className="space-y-2 animate-in fade-in slide-in-from-bottom-2 duration-300">

                    {/* Section 1: Registration Details */}
                    <FormFieldset legend="Registration Details" color={CLR_REG}>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                        <div className="flex items-center gap-3">
                          <label className="text-[11px] font-black text-gray-500 uppercase w-32">Registration Date</label>
                          <input
                            type="date"
                            className="flex-1 bg-gray-50 border border-gray-300 rounded-sm px-2 py-1 text-sm font-bold h-9 outline-none focus:border-slate-500"
                            value={form.checkInDate}
                            onChange={(e) => f("checkInDate", e.target.value)}
                          />
                        </div>
                        <div className="flex items-center gap-3">
                          <label className="text-[11px] font-black text-gray-500 uppercase w-32"><span className="text-red-500 text-lg mr-1">*</span> Registration Number</label>
                          <input
                            className="flex-1 bg-gray-50 border border-gray-300 rounded-sm px-2 py-1 text-sm font-bold h-9 outline-none focus:border-slate-500"
                            value={form.registrationNumber}
                            onChange={(e) => f("registrationNumber", e.target.value)}
                            placeholder="Enter Number"
                          />
                        </div>
                      </div>
                    </FormFieldset>

                    {/* Section 2: Guest's Details */}
                    <FormFieldset legend="Guest's Details" color={CLR_GUEST}>
                      <div className="space-y-4">
                        <div className="flex items-center gap-3 w-full">
                          <label className={LABEL_CLS}>Enter Guest Name</label>
                          <input
                            className={FIELD_CLS}
                            value={form.guestName}
                            onChange={(e) => f("guestName", e.target.value)}
                            placeholder="Enter Guest Name"
                          />
                          <span className="text-[#C6A75E] text-base font-bold">*</span>
                        </div>
                        {/* Mobile Number */}
                        <div className="flex items-center gap-3 w-full">
                          <label className={LABEL_CLS}>Mobile Number</label>
                          <input
                            className={FIELD_CLS}
                            value={form.guestPhone}
                            onChange={(e) => f("guestPhone", e.target.value)}
                            placeholder="Enter Mobile Number"
                            maxLength={15}
                          />
                          <span className="text-[#C6A75E] text-base font-bold">*</span>
                        </div>
                        {/* Address */}
                        <div className="flex items-start gap-3 w-full">
                          <label className={`${LABEL_CLS} pt-2`}>Address</label>
                          <textarea
                            className="flex-1 bg-[#FAF7F2] border border-[#E5E1DA] rounded px-3 py-1.5 text-sm text-gray-800 outline-none transition focus:border-[#C6A75E] focus:ring-1 focus:ring-[#C6A75E]/40 placeholder:text-gray-400 resize-none"
                            rows={2}
                            value={form.addressLine}
                            onChange={(e) => {
                              const val = e.target.value;
                              f("addressLine", val);
                              const ST: Record<string, string> = {
                                "andhra pradesh": "Andhra Pradesh", "arunachal pradesh": "Arunachal Pradesh",
                                "assam": "Assam", "bihar": "Bihar", "chhattisgarh": "Chhattisgarh",
                                "goa": "Goa", "gujarat": "Gujarat", "haryana": "Haryana",
                                "himachal pradesh": "Himachal Pradesh", "jharkhand": "Jharkhand",
                                "karnataka": "Karnataka", "kerala": "Kerala", "madhya pradesh": "Madhya Pradesh",
                                "maharashtra": "Maharashtra", "manipur": "Manipur", "meghalaya": "Meghalaya",
                                "mizoram": "Mizoram", "nagaland": "Nagaland", "odisha": "Odisha",
                                "punjab": "Punjab", "rajasthan": "Rajasthan", "sikkim": "Sikkim",
                                "tamil nadu": "Tamil Nadu", "telangana": "Telangana", "tripura": "Tripura",
                                "uttar pradesh": "Uttar Pradesh", "uttarakhand": "Uttarakhand",
                                "west bengal": "West Bengal", "delhi": "Delhi",
                                "jammu and kashmir": "Jammu & Kashmir", "ladakh": "Ladakh",
                                "chandigarh": "Chandigarh", "puducherry": "Puducherry",
                                "andaman and nicobar": "Andaman & Nicobar Islands",
                                "dadra and nagar haveli": "Dadra & Nagar Haveli",
                                "daman and diu": "Daman & Diu", "lakshadweep": "Lakshadweep",
                              };
                              const lower = val.toLowerCase();
                              const found = Object.keys(ST).find((s) => lower.includes(s));
                              if (found) f("state", ST[found]);
                            }}
                            placeholder="Enter full address"
                          />
                        </div>
                        {/* State */}
                        <div className="flex items-center gap-3 w-full">
                          <label className={LABEL_CLS}>State</label>
                          <select
                            className={FIELD_CLS}
                            value={form.state}
                            onChange={(e) => f("state", e.target.value)}
                          >
                            <option value="">-- Select State --</option>
                            {["Andhra Pradesh","Arunachal Pradesh","Assam","Bihar","Chhattisgarh","Goa","Gujarat","Haryana","Himachal Pradesh","Jharkhand","Karnataka","Kerala","Madhya Pradesh","Maharashtra","Manipur","Meghalaya","Mizoram","Nagaland","Odisha","Punjab","Rajasthan","Sikkim","Tamil Nadu","Telangana","Tripura","Uttar Pradesh","Uttarakhand","West Bengal","Delhi","Jammu & Kashmir","Ladakh","Chandigarh","Puducherry","Andaman & Nicobar Islands","Dadra & Nagar Haveli","Daman & Diu","Lakshadweep"].map((s) => (
                              <option key={s} value={s}>{s}</option>
                            ))}
                          </select>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pb-1">
                          <div className="flex items-center gap-3">
                            <label className={LABEL_CLS}>Type of Guest</label>
                            <select
                              className={FIELD_CLS + " opacity-70 cursor-not-allowed"}
                              value={checkInType === "reservation" ? "Reservation-Guest" : "Walk-In-Guest"}
                              disabled
                            >
                              <option>Walk-In-Guest</option>
                              <option>Reservation-Guest</option>
                            </select>
                            <span className="text-[#C6A75E] text-base font-bold">*</span>
                          </div>
                          <div className="flex items-center gap-3">
                            <label className="text-[10px] font-black text-[#374151] uppercase tracking-widest w-20 text-right shrink-0">PAX Adults</label>
                            <input
                              type="text"
                              inputMode="numeric"
                              pattern="[0-9]*"
                              className="w-16 bg-[#FAF7F2] border border-[#E5E1DA] rounded px-2 text-sm text-gray-800 font-semibold h-9 outline-none transition focus:border-[#C6A75E] focus:ring-1 focus:ring-[#C6A75E]/40"
                              value={form.adults || ""}
                              onChange={(e) => {
                                const val = e.target.value.replace(/[^0-9]/g, "");
                                f("adults", val === "" ? 0 : Number(val));
                              }}
                              placeholder="0"
                            />
                            <span className="text-[#C6A75E] text-base font-bold">*</span>
                          </div>
                          <div className="flex items-center gap-3">
                            <label className="text-[10px] font-black text-[#374151] uppercase tracking-widest w-24 text-right shrink-0">PAX Children</label>
                            <input
                              type="text"
                              inputMode="numeric"
                              pattern="[0-9]*"
                              className="w-16 bg-[#FAF7F2] border border-[#E5E1DA] rounded px-2 text-sm text-gray-800 font-semibold h-9 outline-none transition focus:border-[#C6A75E] focus:ring-1 focus:ring-[#C6A75E]/40"
                              value={form.children || ""}
                              onChange={(e) => {
                                const val = e.target.value.replace(/[^0-9]/g, "");
                                f("children", val === "" ? 0 : Number(val));
                              }}
                              placeholder="0"
                            />
                          </div>
                        </div>
                      </div>
                    </FormFieldset>

                    {/* Section 3: Check In Details */}
                    <FormFieldset legend="Check In Details" color={CLR_CHECKIN}>
                      <div className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-center">
                          <div className="flex items-center gap-3 md:col-span-2">
                            <label className="text-[11px] font-black text-gray-500 uppercase w-32">Check In Date</label>
                            <input
                              type="date"
                              className="flex-1 bg-gray-50 border border-gray-300 rounded-sm px-2 py-1 text-sm font-bold h-9 outline-none"
                              value={form.checkInDate}
                              onChange={(e) => f("checkInDate", e.target.value)}
                            />
                            <span className="text-red-500 text-lg ml-1">*</span>
                          </div>
                          <div className="flex items-center gap-3">
                            <label className="text-[11px] font-black text-gray-500 uppercase w-12 text-right">Time</label>
                            <input
                              type="time"
                              className="flex-1 bg-gray-50 border border-gray-300 rounded-sm px-2 py-1 text-sm font-bold h-9 outline-none"
                              value={form.checkInTime}
                              onChange={(e) => f("checkInTime", e.target.value)}
                            />
                            <span className="text-red-500 text-lg ml-1">*</span>
                          </div>
                          <div className="flex items-center gap-3">
                            <label className="text-[11px] font-black text-gray-500 uppercase w-12 text-right">Nights</label>
                            <input
                              type="text"
                              className="w-16 bg-gray-100 border border-gray-300 rounded-sm px-2 py-1 text-sm font-black h-9 outline-none"
                              value={nightsBetween(form.checkInDate, form.checkOutDate)}
                              readOnly
                            />
                            <span className="text-red-500 text-lg ml-1">*</span>
                          </div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-center">
                          <div className="flex items-center gap-3 md:col-span-2">
                            <label className="text-[11px] font-black text-gray-500 uppercase w-32">Exp. Check Out Date</label>
                            <input
                              type="date"
                              className="flex-1 bg-gray-50 border border-gray-300 rounded-sm px-2 py-1 text-sm font-bold h-9 outline-none"
                              value={form.checkOutDate}
                              onChange={(e) => f("checkOutDate", e.target.value)}
                            />
                            <span className="text-red-500 text-lg ml-1">*</span>
                          </div>
                          <div className="flex items-center gap-3">
                            <label className="text-[11px] font-black text-gray-500 uppercase w-12 text-right">Time</label>
                            <input
                              type="time"
                              className="flex-1 bg-gray-50 border border-gray-300 rounded-sm px-2 py-1 text-sm font-bold h-9 outline-none"
                              value={form.checkOutTime}
                              onChange={(e) => f("checkOutTime", e.target.value)}
                            />
                            <span className="text-red-500 text-lg ml-1">*</span>
                          </div>
                        </div>
                      </div>
                    </FormFieldset>

                    {/* Section 4: Select Rooms and Room Plans */}
                    <FormFieldset legend="Select Rooms and Room Plans" color={CLR_ROOMS}>
                      <div className="space-y-4">
                        {/* Info banner when arriving from a reservation-without-room */}
                        {sourceReservationId && (
                          <div
                            className="flex items-start gap-3 px-4 py-3 rounded-xl text-sm mb-4"
                            style={{
                              background: "linear-gradient(135deg, #FFF8E7, #FFF3D0)",
                              border: `1.5px solid ${GOLD}`,
                              color: DARKGOLD,
                            }}
                          >
                            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" style={{ color: GOLD }} />
                            <div>
                              <div className="font-semibold">Assign a Room for {form.guestName}</div>
                              <div className="text-xs mt-0.5" style={{ color: "#92763A" }}>
                                This reservation had no room assigned. Select a vacant room below to complete check-in.
                                Rate â‚¹{customRoomRate > 0 ? customRoomRate : "â€”"}/night from reservation.
                              </div>
                            </div>
                          </div>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                          <div className="flex items-center gap-3">
                            <label className="text-[11px] font-black text-gray-500 uppercase w-24">Room Plan</label>
                            <select
                              className="flex-1 bg-gray-50 border border-gray-300 rounded-sm px-2 py-1 text-sm font-bold h-9 outline-none"
                              value={form.plan || "NA"}
                              onChange={(e) => f("plan", e.target.value)}
                            >
                              <option value="NA">NA</option>
                              <option value="EP">EP</option>
                              <option value="CP">CP</option>
                              <option value="MAP">MAP</option>
                              <option value="AP">AP</option>
                            </select>
                          </div>
                          <div className="flex items-center gap-3">
                            <label className="text-[11px] font-black text-gray-500 uppercase w-32">Selected Rooms</label>
                            <div className="flex-1 bg-gray-100 border border-gray-300 rounded-sm px-3 py-1.5 text-xs font-black min-h-[36px] flex flex-wrap items-center gap-2">
                              {selectedRooms.length > 0 ? selectedRooms.map(r => (
                                <span key={r.id} className="bg-white border rounded px-1.5 py-0.5 text-blue-700">
                                  Room {r.roomNumber}
                                </span>
                              )) : "None Selected"}
                            </div>
                          </div>
                        </div>

                        <div className="pt-2 border-t border-dashed" style={{ borderColor: BORDER }}>
                          <p className="text-[10px] font-black text-gray-400 uppercase mb-3 tracking-widest">Available Vacant Rooms</p>
                          <RoomPicker
                            rooms={hotelRooms}
                            selected={selectedRoomIds}
                            onSelect={handleRoomSelect}
                          />
                        </div>
                      </div>
                    </FormFieldset>

                    {/* Section 5: Other Details */}
                    <FormFieldset legend="Other Details" color={CLR_OTHER}>
                      <div className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-3">
                          <div className="flex items-center gap-3">
                            <label className="text-[11px] font-black text-gray-500 uppercase w-32">Coming From</label>
                            <input className="flex-1 bg-gray-50 border border-gray-300 rounded-sm px-2 py-1 text-sm font-bold h-8 outline-none" value={form.comingFrom} onChange={e => f("comingFrom", e.target.value)} />
                          </div>
                          <div className="flex items-center gap-3">
                            <label className="text-[11px] font-black text-gray-500 uppercase w-24">Going To</label>
                            <input className="flex-1 bg-gray-50 border border-gray-300 rounded-sm px-2 py-1 text-sm font-bold h-8 outline-none" value={form.goingTo} onChange={e => f("goingTo", e.target.value)} />
                          </div>
                          <div className="flex items-center gap-3">
                            <label className="text-[11px] font-black text-gray-500 uppercase w-32">Purpose of Visit</label>
                            <select className="flex-1 bg-gray-50 border border-gray-300 rounded-sm px-2 py-1 text-sm font-bold h-8 outline-none" value={form.purposeOfVisit} onChange={e => f("purposeOfVisit", e.target.value)}>
                              <option value="Tourism">Tourism</option>
                              <option value="Business">Business</option>
                              <option value="Other">Other</option>
                            </select>
                            <span className="text-red-500 text-lg ml-1">*</span>
                          </div>
                          <div className="flex items-center gap-3">
                            <label className="text-[11px] font-black text-gray-500 uppercase w-24">Market Seg.</label>
                            <select className="flex-1 bg-gray-50 border border-gray-300 rounded-sm px-2 py-1 text-sm font-bold h-8 outline-none" value={form.marketSegment} onChange={e => f("marketSegment", e.target.value)}>
                              <option value="">Select Segment</option>
                              <option value="Corporate">Corporate</option>
                              <option value="Retail">Retail</option>
                            </select>
                          </div>
                        </div>
                        <div className="grid grid-cols-1 gap-3">
                          <div className="flex items-center gap-3">
                            <label className="text-[11px] font-black text-gray-500 uppercase w-32">Business Source</label>
                            <select className="flex-1 bg-gray-50 border border-gray-300 rounded-sm px-2 py-1 text-sm font-bold h-8 outline-none" value={form.businessSource} onChange={e => f("businessSource", e.target.value)}>
                              <option value="">Select Source</option>
                              <option value="Walk-in">Walk-in</option>
                              <option value="OTA">OTA</option>
                            </select>
                          </div>
                          <div className="flex items-center gap-3">
                            <label className="text-[11px] font-black text-gray-500 uppercase w-32">Vehicle Details</label>
                            <input className="flex-1 bg-gray-50 border border-gray-300 rounded-sm px-2 py-1 text-sm font-bold h-8 outline-none" value={form.vehicleDetails} onChange={e => f("vehicleDetails", e.target.value)} placeholder="Registration Number" />
                          </div>
                          <div className="flex items-center gap-3">
                            <label className="text-[11px] font-black text-gray-500 uppercase w-32">Remarks</label>
                            <input className="flex-1 bg-gray-50 border border-gray-300 rounded-sm px-2 py-1 text-sm font-bold h-8 outline-none" value={form.remarks} onChange={e => f("remarks", e.target.value)} />
                          </div>
                        </div>
                      </div>
                    </FormFieldset>
                  </div>
                )}



                {/* Step 4: Payment */}
                {step === "payment" && selectedRoom && (
                  <div className="space-y-4">
                    {/* Editable Room Rate input */}
                    <div
                      className="rounded-xl p-4"
                      style={{
                        background: "rgba(198,167,94,0.05)",
                        border: `1.5px solid ${GOLD}`,
                      }}
                    >
                      <label
                        className="block text-xs font-bold mb-2 uppercase tracking-wide"
                        style={{ color: DARKGOLD }}
                      >
                        Room Rate (₹ / night)
                      </label>
                      <div className="relative">
                        <span
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold"
                          style={{ color: GOLD }}
                        >
                          ₹
                        </span>
                        <input
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          className="w-full pl-8 pr-4 py-3 rounded-xl outline-none text-lg font-bold"
                          style={{
                            border: `2px solid ${GOLD}`,
                            color: DARKGOLD,
                            background: "white",
                          }}
                          value={roomRateInput}
                          onChange={(e) => {
                            const val = e.target.value.replace(/[^0-9]/g, "");
                            setRoomRateInput(val);
                            setCustomRoomRate(val === "" ? 0 : Number(val));
                          }}
                          onKeyDown={(e) => {
                            if (
                              e.key !== "Backspace" &&
                              e.key !== "Delete" &&
                              e.key !== "ArrowLeft" &&
                              e.key !== "ArrowRight" &&
                              e.key !== "Tab" &&
                              !/^\d$/.test(e.key)
                            ) {
                              e.preventDefault();
                            }
                          }}
                        />
                      </div>
                      <p className="text-xs mt-1.5" style={{ color: "#9CA3AF" }}>
                        Base rate: {formatCurrency(Number(selectedRoom?.basePrice || 0))}/night — you can override for this booking
                      </p>
                    </div>

                    {/* Pricing breakdown */}
                    <div
                      className="rounded-xl p-4 space-y-2"
                      style={{
                        background: "#FFFFFF",
                        border: `1px solid #E5E1DA`,
                      }}
                    >
                      <div className="flex justify-between text-sm">
                        <span style={{ color: "#6B7280" }}>
                          Total Room Charge ({selectedRoomIds.length} Rooms)
                        </span>
                        <span style={{ color: DARKGOLD }}>
                          {nights}N x {selectedRoomIds.length}R x {formatCurrency(roomRate)}
                        </span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span style={{ color: "#6B7280" }}>
                          GST ({taxInfo.rate}%)
                        </span>
                        <span>{formatCurrency(gst)}</span>
                      </div>
                      <div
                        className="flex justify-between font-bold border-t pt-2"
                        style={{ borderColor: "#E5E1DA" }}
                      >
                        <span style={{ color: DARKGOLD }}>Grand Total</span>
                        <span style={{ color: GOLD, fontSize: "1.1rem" }}>
                          {formatCurrency(grandTotal)}
                        </span>
                      </div>
                    </div>
                    <div>
                      <label
                        className="block text-xs font-bold mb-2 uppercase tracking-wide"
                        style={{ color: DARKGOLD }}
                      >
                        Advance Payment (₹)
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        className="w-full px-4 py-3 rounded-xl outline-none text-lg font-medium"
                        style={{ border: `2px solid ${BORDER}` }}
                        value={form.advanceAmount === 0 ? "" : form.advanceAmount}
                        onChange={(e) => {
                          const val = e.target.value.replace(/[^0-9]/g, "");
                          f("advanceAmount", val === "" ? 0 : Number(val));
                        }}
                        placeholder="0"
                      />
                      {form.advanceAmount > 0 && (
                        <p className="text-xs mt-1" style={{ color: "#16a34a" }}>
                          Balance on checkout:{" "}
                          {formatCurrency(Math.max(0, balance))}
                        </p>
                      )}
                    </div>
                    <div>
                      <label
                        className="block text-xs font-bold mb-2 uppercase tracking-wide"
                        style={{ color: DARKGOLD }}
                      >
                        Payment Mode
                      </label>
                      <div className="grid grid-cols-3 gap-2">
                        {[
                          "Cash",
                          "Card",
                          "UPI",
                          "Bank Transfer",
                          "Cheque",
                          "Credit",
                        ].map((mode) => (
                          <button
                            key={mode}
                            onClick={() => f("paymentMode", mode)}
                            className="py-2 rounded-xl text-xs font-medium transition-all"
                            style={{
                              background:
                                form.paymentMode === mode
                                  ? `linear-gradient(135deg, ${GOLD}, ${DARKGOLD})`
                                  : "#FFFFFF",
                              color:
                                form.paymentMode === mode ? "white" : DARKGOLD,
                              border: `1.5px solid ${form.paymentMode === mode ? GOLD : BORDER}`,
                            }}
                          >
                            {mode}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Step 5: Confirmation */}
                {step === "confirm" && selectedRoom && (
                  <div className="space-y-4">
                    <div
                      className="rounded-xl overflow-hidden"
                      style={{ border: `1px solid ${BORDER}` }}
                    >
                      <div
                        className="px-4 py-3"
                        style={{
                          background: "#FFFFFF",
                          borderBottom: `1px solid ${BORDER}`,
                        }}
                      >
                        <h4
                          className="font-bold text-sm"
                          style={{
                            fontFamily: "Times New Roman, serif",
                            color: DARKGOLD,
                          }}
                        >
                          Booking Summary
                        </h4>
                      </div>
                      <div className="p-4 space-y-3 text-sm">
                        <div className="grid grid-cols-2 gap-y-2">
                          <span style={{ color: "#6B7280" }}>Guest</span>
                          <span
                            className="font-semibold"
                            style={{ color: "#1F2937" }}
                          >
                            {form.guestName}
                          </span>
                          <span style={{ color: "#6B7280" }}>Phone</span>
                          <span>{form.guestPhone}</span>
                          <span style={{ color: "#6B7280" }}>ID Proof</span>
                          <span>{form.idProof || "â€“"}</span>
                          <span style={{ color: "#6B7280" }}>Rooms</span>
                          <span
                            className="font-semibold flex-1"
                            style={{ color: DARKGOLD }}
                          >
                            {selectedRooms.map(r => r.roomNumber).join(", ")} ({selectedRooms.length} rooms)
                          </span>
                          <span style={{ color: "#6B7280" }}>Stay</span>
                          <span>
                            {form.checkInDate} â†’ {form.checkOutDate} ({nights}{" "}
                            nights)
                          </span>
                          <span style={{ color: "#6B7280" }}>Guests</span>
                          <span>
                            {form.adults} adults, {form.children} children
                          </span>
                          <span style={{ color: "#6B7280" }}>Total Amount</span>
                          <span className="font-bold" style={{ color: GOLD }}>
                            {formatCurrency(grandTotal)}
                          </span>
                          <span style={{ color: "#6B7280" }}>Advance Paid</span>
                          <span className="font-semibold text-green-600">
                            {formatCurrency(form.advanceAmount)}
                          </span>
                          <span style={{ color: "#6B7280" }}>Balance Due</span>
                          <span
                            className="font-semibold"
                            style={{ color: balance > 0 ? "#dc2626" : "#16a34a" }}
                          >
                            {formatCurrency(Math.max(0, balance))} at checkout
                          </span>
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={handleWalkIn}
                      className="w-full py-4 rounded-xl font-bold text-white text-base flex items-center justify-center gap-2 cursor-pointer"
                      style={{
                        background: `linear-gradient(135deg, #16a34a, #15803d)`,
                        boxShadow: "0 4px 12px rgba(22,163,74,0.3)",
                      }}
                    >
                      <Check className="w-5 h-5" /> Confirm Check-In for{" "}
                      {form.guestName}
                    </button>
                  </div>
                )}
              </div>
              {/* Footer Actions */}
              <div
                className="px-6 py-4 bg-gray-50 border-t flex items-center justify-between"
                style={{ borderColor: BORDER }}
              >
                <button
                  onClick={goPrev}
                  disabled={step === "type"}
                  className="px-8 py-2.5 rounded-xl text-sm font-bold shadow-sm transition-all flex items-center gap-2 uppercase tracking-wider disabled:opacity-30 disabled:cursor-not-allowed"
                  style={{
                    background: "#FFFFFF",
                    border: `1.5px solid ${GOLD}`,
                    color: DARKGOLD
                  }}
                >
                  <ChevronRight className="w-4 h-4 rotate-180" /> Back
                </button>
                <button
                  onClick={step === "confirm" ? handleWalkIn : goNext}
                  disabled={!canNext()}
                  className="px-10 py-2.5 rounded-xl text-sm font-bold shadow-md transition-all flex items-center gap-2 text-white uppercase tracking-wider disabled:opacity-50 disabled:cursor-not-allowed"
                  style={{
                    background: `linear-gradient(135deg, ${GOLD}, ${DARKGOLD})`,
                    boxShadow: "0 4px 12px rgba(198, 167, 94, 0.2)"
                  }}
                >
                  {step === "confirm" ? "Save Record" : "Next Step"}
                  {step !== "confirm" && <ChevronRight className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>
        </div>

        {previewBooking && (
          <BookingPreviewModal
            booking={previewBooking}
            room={rooms.find((r) => r.id === previewBooking.roomId)}
            onClose={() => setPreviewBooking(null)}
          />
        )}
      </AppLayout>
    );
  }

  // LIST MODE
  return (
    <AppLayout title="Check-In">
      <div className="space-y-5 max-w-5xl">
        {successMsg && (
          <div
            className="rounded-xl px-4 py-3 flex items-center gap-3 fixed top-5 right-5 z-50"
            style={{
              background: "#dcfce7",
              border: "1px solid #86efac",
              boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
            }}
          >
            <Check className="w-5 h-5 text-green-600" />
            <span className="text-sm font-medium text-green-800">
              {successMsg}
            </span>
          </div>
        )}

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4">
          <div
            className="rounded-xl p-4"
            style={{
              background: `linear-gradient(135deg, #DDD7CC, #CFC8BC)`,
              border: "1px solid #E5E1DA",
            }}
          >
            <p className="text-xs" style={{ color: "rgba(255,255,255,0.7)" }}>
              Pending Check-ins
            </p>
            <p
              className="text-3xl font-bold mt-1"
              style={{ color: GOLD, fontFamily: "Times New Roman, serif" }}
            >
              {confirmedBookings.length}
            </p>
          </div>
          <div
            className="rounded-xl p-4"
            style={{ background: "white", border: `1px solid ${BORDER}` }}
          >
            <p className="text-xs" style={{ color: "#6B7280" }}>
              Currently In-House
            </p>
            <p
              className="text-3xl font-bold mt-1 text-green-600"
              style={{ fontFamily: "Times New Roman, serif" }}
            >
              {checkedInBookings.length}
            </p>
          </div>
          <div
            className="rounded-xl p-4"
            style={{ background: "white", border: `1px solid ${BORDER}` }}
          >
            <p className="text-xs" style={{ color: "#6B7280" }}>
              Vacant Rooms
            </p>
            <p
              className="text-3xl font-bold mt-1 text-blue-600"
              style={{ fontFamily: "Times New Roman, serif" }}
            >
              {hotelRooms.filter((r) => r.status === "vacant").length}
            </p>
          </div>
        </div>

        {/* Action + search */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              setMode("walkin");
              setStep("type");
              setCheckInType("walkin");
            }}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-medium text-white text-sm"
            style={{
              background: `linear-gradient(135deg, ${GOLD}, ${DARKGOLD})`,
              boxShadow: "0 2px 8px #E5E1DA",
            }}
          >
            <UserPlus className="w-4 h-4" /> Walk-in Check-in
          </button>
          <div className="relative flex-1 max-w-xs">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4"
              style={{ color: GOLD }}
            />
            <input
              className="w-full pl-9 pr-4 py-2.5 rounded-xl text-sm outline-none"
              style={{ border: `1.5px solid ${BORDER}`, background: "white" }}
              placeholder="Search guest or roomâ€¦"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {/* Pending reservations */}
        <div
          className="rounded-2xl overflow-hidden"
          style={{
            background: "white",
            border: `1px solid ${BORDER}`,
            boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
          }}
        >
          <div
            className="px-6 py-4 flex items-center gap-2"
            style={{
              background: "#FFFFFF",
              borderBottom: `2px solid ${BORDER}`,
            }}
          >
            <UserPlus className="w-5 h-5" style={{ color: GOLD }} />
            <h2
              className="font-bold"
              style={{ fontFamily: "Times New Roman, serif", color: DARKGOLD }}
            >
              Pending Reservations ({confirmedBookings.length})
            </h2>
          </div>
          {confirmedBookings.length === 0 ? (
            <div
              className="py-12 text-center text-sm"
              style={{ color: "#9CA3AF" }}
            >
              No pending check-ins â€” walk-ins can use the button above
            </div>
          ) : (
            <div
              className="divide-y"
              style={{ borderColor: "rgba(229,225,218,0.5)" }}
            >
              {confirmedBookings.map((b) => {
                const nights = nightsBetween(
                  `${b.checkInDate}T${(b as any)?.checkInTime || "12:00"}`,
                  `${b.checkOutDate}T${(b as any)?.checkOutTime || "12:00"}`,
                );
                return (
                  <div
                    key={b.id}
                    className="px-6 py-4 flex items-center gap-4"
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.background = "#FFFFFF")
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.background = "white")
                    }
                  >
                    <div
                      className="w-12 h-12 rounded-full flex items-center justify-center text-white font-bold text-lg flex-shrink-0"
                      style={{
                        background: `linear-gradient(135deg, ${GOLD}, ${DARKGOLD})`,
                      }}
                    >
                      {b.guestName.charAt(0)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div
                        className="font-semibold"
                        style={{ color: "#1F2937" }}
                      >
                        {b.guestName}
                      </div>
                      <div
                        className="text-sm flex flex-wrap gap-x-3 gap-y-0.5 mt-0.5"
                        style={{ color: "#6B7280" }}
                      >
                        <span>Phone: {b.guestPhone}</span>
                        <span>Room {b.room?.roomNumber || (b.roomId ? b.roomId.slice(-4) : '-')}</span>
                        <span>
                          Stay: {formatActualCheckInDateTime(b as any, (b as any)?.reservation, b.checkInDate)} - {formatCheckOutDateTime(b as any, (b as any)?.reservation, b.checkOutDate)} ({nights}N)
                        </span>
                        <span>
                          Guests: {b.adults}A/{b.children}C
                        </span>
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0 mr-4">
                      <div className="font-bold" style={{ color: GOLD }}>
                        {formatCurrency(b.totalAmount)}
                      </div>
                      <div className="text-xs text-green-600">
                        Adv: {formatCurrency(b.advanceAmount)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setPreviewBooking(b)}
                        className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium bg-gray-100 hover:bg-gray-200 border text-gray-700 transition"
                      >
                        <Eye className="w-4 h-4" /> View
                      </button>
                      <button
                        onClick={() => handleCheckInReservation(b.id)}
                        className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium text-white"
                        style={{
                          background: "linear-gradient(135deg, #16a34a, #15803d)",
                          boxShadow: "0 2px 6px rgba(22,163,74,0.3)",
                        }}
                      >
                        <Check className="w-4 h-4" /> Check In
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Currently in-house */}
        <div
          className="rounded-2xl overflow-hidden"
          style={{
            background: "white",
            border: `1px solid ${BORDER}`,
            boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
          }}
        >
          <div
            className="px-6 py-4"
            style={{
              background: "#FFFFFF",
              borderBottom: `2px solid ${BORDER}`,
            }}
          >
            <h2
              className="font-bold"
              style={{ fontFamily: "Times New Roman, serif", color: DARKGOLD }}
            >
              Currently In-House ({checkedInBookings.length})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr style={{ background: "#FFFFFF" }}>
                  {[
                    "Guest",
                    "Room",
                    "Check-In",
                    "Check-out",
                    "Advance",
                    "Balance",
                  ].map((col) => (
                    <th
                      key={col}
                      className="px-4 py-3 text-left text-xs font-bold uppercase"
                      style={{
                        color: DARKGOLD,
                        borderBottom: `2px solid ${BORDER}`,
                      }}
                    >
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {checkedInBookings.map((b) => (
                  <tr
                    key={b.id}
                    style={{ borderBottom: `1px solid rgba(184,134,11,0.07)` }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.background = "#FFFFFF")
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.background = "white")
                    }
                  >
                    <td
                      className="px-4 py-3 font-medium text-sm"
                      style={{ color: "#1F2937" }}
                    >
                      {b.guestName}
                    </td>
                    <td
                      className="px-4 py-3 font-bold text-sm"
                      style={{ color: DARKGOLD }}
                    >
                      Room {b.room?.roomNumber || (b.roomId ? b.roomId.slice(-4) : '-')}
                    </td>
                    <td className="px-4 py-3 text-sm">{formatActualCheckInDateTime(b as any, (b as any)?.reservation, b.checkInDate)}</td>
                    <td className="px-4 py-3 text-sm">{formatCheckOutDateTime(b as any, (b as any)?.reservation, b.checkOutDate)}</td>
                    <td className="px-4 py-3 text-sm text-green-600">
                      {formatCurrency(b.advanceAmount)}
                    </td>
                    <td
                      className="px-4 py-3 font-bold text-sm"
                      style={{ color: GOLD }}
                    >
                      {formatCurrency(Number(b.totalAmount) - Number(b.advanceAmount))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {checkedInBookings.length === 0 && (
              <div
                className="text-center py-8 text-sm"
                style={{ color: "#9CA3AF" }}
              >
                No guests currently in-house
              </div>
            )}
          </div>
        </div>
      </div>
      {previewBooking && (
        <BookingPreviewModal
          booking={previewBooking}
          room={rooms.find(r => r.id === previewBooking.roomId)}
          onClose={() => setPreviewBooking(null)}
        />
      )}
    </AppLayout>
  );
}
