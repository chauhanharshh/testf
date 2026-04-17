import { useState, useEffect } from "react";
import { useSearchParams } from "react-router";
import { exportToCSV, formatDateForCSV } from "../utils/tableExport";
import { AppLayout } from "../layouts/AppLayout";
import { useAuth } from "../contexts/AuthContext";
import { usePMS } from "../contexts/PMSContext";
import { formatCurrency, formatDate } from "../utils/format";
import { AdvancePayment } from "../contexts/PMSContext";
import { CreditCard, Plus, Edit3, X, Save, Printer, AlertCircle, Lock } from "lucide-react";
import { NumericInput } from "../components/ui/NumericInput";
import { printAdvanceVoucher } from "../utils/generateVoucher";
import { todayIST } from "../utils/dateIST";
import { checkDayStatus } from "../services/api";
import { PAYMENT_METHODS } from "../utils/paymentMethods";
import { toast } from "sonner";

const GOLD = "#C6A75E";
const DARKGOLD = "#A8832D";

const statusMap: Record<string, { bg: string; text: string }> = {
  pending: { bg: "#fef9c3", text: "#854d0e" },
  linked: { bg: "#dbeafe", text: "#1e40af" },
  adjusted: { bg: "#dcfce7", text: "#166534" },
  refunded: { bg: "#f3e8ff", text: "#6b21a8" },
};

export function AdvancePayments() {
  const { user, currentHotelId, setCurrentHotelId, businessDay } = useAuth();
  const { advances, addAdvance, updateAdvance, bookings, hotels } = usePMS();
  const isAdmin = user?.role === "admin";

  const hotelFilter = isAdmin ? (currentHotelId || "all") : (user?.hotelId || "");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<AdvancePayment, "id">>({
    hotelId: isAdmin ? "" : user?.hotelId || "",
    guestName: "",
    amount: 0,
    paymentDate: businessDay ? businessDay.split("T")[0] : todayIST(),
    paymentMethod: "CASH",
    usedAmount: 0,
    status: "pending",
  });
  const [isDateClosed, setIsDateClosed] = useState(false);

  // Check if business day is closed
  useEffect(() => {
    const checkFormDate = async () => {
      const hotelId = form.hotelId || (isAdmin ? hotels[0]?.id : user?.hotelId);
      if (!hotelId || !form.paymentDate) return;
      const closed = await checkDayStatus(hotelId, form.paymentDate);
      setIsDateClosed(closed);
    };
    checkFormDate();
  }, [form.paymentDate, form.hotelId, isAdmin, hotels, user?.hotelId]);

  const [searchParams] = useSearchParams();
  const paramBookingId = searchParams.get("bookingId");

  useEffect(() => {
    if (paramBookingId && bookings.length > 0) {
      const booking = bookings.find((b: any) => b.id === paramBookingId);
      if (booking) {
        setShowForm(true);
        setForm((f) => ({
          ...f,
          bookingId: booking.id,
          guestName: booking.guestName,
          hotelId: booking.hotelId,
        }));
      }
    }
  }, [paramBookingId, bookings]);

  const filtered = advances.filter(
    (a) => hotelFilter === "all" || a.hotelId === hotelFilter,
  );
  const totalAdvance = filtered.reduce((s, a) => s + Number(a.amount || 0), 0);
  const totalUsed = filtered.reduce((s, a) => s + Number(a.usedAmount || 0), 0);

  const hotelBookings = bookings.filter(
    (b) => hotelFilter === "all" || b.hotelId === hotelFilter,
  );

  const openAdd = () => {
    setForm({
      hotelId: isAdmin ? "" : user?.hotelId || "",
      guestName: "",
      amount: 0,
      paymentDate: businessDay ? businessDay.split("T")[0] : todayIST(),
      paymentMethod: "CASH",
      usedAmount: 0,
      status: "pending",
    });
    setEditingId(null);
    setShowForm(true);
  };

  const openEdit = (adv: AdvancePayment) => {
    setForm({ ...adv });
    setEditingId(adv.id);
    setShowForm(true);
  };

  const handleSave = async () => {
    if (isDateClosed) {
      toast.error("Cannot save advance payment for a closed business day");
      return;
    }
    if (!form.guestName || Number(form.amount) <= 0) {
      toast.error("Please provide guest name and a valid amount");
      return;
    }
    if (editingId) {
      updateAdvance(editingId, form);
    } else {
      const newAdv = await addAdvance(form);
      if (newAdv) {
        const hotel = hotels.find(h => h.id === newAdv.hotelId);
        if (hotel) {
          printAdvanceVoucher({
            hotel,
            allAdvances: advances,
            payment: newAdv,
            receivedBy: user?.fullName || user?.username
          });
        }
      }
    }
    setShowForm(false);
  };

  return (
    <AppLayout title="Advance Payments">
      <div className="space-y-5 max-w-6xl">
        {/* Summary */}
        <div className="grid grid-cols-3 gap-4">
          {[
            {
              label: "Total Advances",
              value: formatCurrency(totalAdvance),
              sub: `${filtered.length} records`,
              color: GOLD,
            },
            {
              label: "Amount Used",
              value: formatCurrency(totalUsed),
              sub: "Adjusted against bills",
              color: "#16a34a",
            },
            {
              label: "Unused Balance",
              value: formatCurrency(totalAdvance - totalUsed),
              sub: "Available for adjustment",
              color: "#3b82f6",
            },
          ].map((s) => (
            <div
              key={s.label}
              className="rounded-xl p-5"
              style={{
                background: "white",
                border: "1px solid #E5E1DA",
                boxShadow: "0 2px 8px rgba(221, 215, 204,0.05)",
              }}
            >
              <p className="text-sm" style={{ color: "#6B7280" }}>
                {s.label}
              </p>
              <p
                className="text-2xl font-bold mt-1"
                style={{ color: s.color, fontFamily: "Times New Roman, serif" }}
              >
                {s.value}
              </p>
              <p className="text-xs mt-0.5" style={{ color: "#9CA3AF" }}>
                {s.sub}
              </p>
            </div>
          ))}
        </div>

        {/* Controls */}
        <div className="flex items-center gap-3">
          {isAdmin && (
            <select
              className="px-3 py-2 rounded-xl text-sm outline-none appearance-none"
              style={{
                border: "2px solid #E5E1DA",
                background: "white",
                color: DARKGOLD,
              }}
              value={currentHotelId || "all"}
              onChange={(e) => {
                const val = e.target.value;
                setCurrentHotelId(val === "all" ? null : val);
              }}
            >
              <option value="all">All Hotels</option>
              {hotels.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>
          )}
          <div className="flex-1" />
          <button
            onClick={() => {
              const csvData = filtered.map(adv => ({
                'Guest': adv.guestName,
                'Hotel': hotels.find(h => h.id === adv.hotelId)?.name || '-',
                'Date': formatDateForCSV(adv.paymentDate),
                'Amount': adv.amount,
                'Used': adv.usedAmount,
                'Balance': Number(adv.amount || 0) - Number(adv.usedAmount || 0),
                'Payment Method': adv.paymentMethod,
                'Status': adv.status
              }));
              exportToCSV(csvData, 'advance-payments');
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 16px',
              background: '#ffffff',
              border: '1px solid #B8860B',
              borderRadius: '8px',
              color: '#B8860B',
              fontSize: '13px',
              fontWeight: '500',
              cursor: 'pointer',
              marginRight: '8px'
            }}
          >
            📥 Export Excel
          </button>
          <button
            onClick={openAdd}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-white"
            style={{
              background: "linear-gradient(135deg, #C6A75E, #A8832D)",
              boxShadow: "0 2px 8px #E5E1DA",
            }}
          >
            <Plus className="w-4 h-4" /> Record Advance
          </button>
        </div>

        {/* Table */}
        <div
          className="rounded-2xl overflow-hidden"
          style={{
            background: "white",
            border: "1px solid #E5E1DA",
            boxShadow: "0 2px 12px rgba(184,134,11,0.06)",
          }}
        >
          <div
            className="px-6 py-4 flex items-center gap-2"
            style={{
              borderBottom: "2px solid #E5E1DA",
              background: "linear-gradient(135deg, #FFFFFF, #FFFFFF)",
            }}
          >
            <CreditCard className="w-5 h-5" style={{ color: GOLD }} />
            <h2
              className="font-semibold"
              style={{ fontFamily: "Times New Roman, serif", color: DARKGOLD }}
            >
              Advance Payments
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr style={{ background: "#FFFFFF" }}>
                  {[
                    "Guest",
                    "Hotel",
                    "Date",
                    "Amount",
                    "Used",
                    "Balance",
                    "Payment",
                    "Status",
                    "Actions",
                  ].map((col) => (
                    <th
                      key={col}
                      className="px-4 py-3 text-left text-xs font-semibold uppercase"
                      style={{
                        color: DARKGOLD,
                        borderBottom: "2px solid #E5E1DA",
                      }}
                    >
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((adv) => {
                  const { bg, text } = statusMap[adv.status];
                  const balance = Number(adv.amount || 0) - Number(adv.usedAmount || 0);
                  return (
                    <tr
                      key={adv.id}
                      style={{
                        borderBottom: "1px solid rgba(184,134,11,0.07)",
                      }}
                      className="hover:bg-slate-50 transition-colors"
                    >
                      <td
                        className="px-4 py-3 font-medium text-sm"
                        style={{ color: "#1F2937" }}
                      >
                        {adv.guestName}
                      </td>
                      <td
                        className="px-4 py-3 text-xs"
                        style={{ color: "#6B7280" }}
                      >
                        {hotels.find((h) => h.id === adv.hotelId)?.name}
                      </td>
                      <td className="px-4 py-3 text-sm">
                        {formatDate(adv.paymentDate)}
                      </td>
                      <td
                        className="px-4 py-3 font-bold text-sm"
                        style={{ color: GOLD }}
                      >
                        {formatCurrency(adv.amount)}
                      </td>
                      <td
                        className="px-4 py-3 text-sm"
                        style={{ color: "#16a34a" }}
                      >
                        {formatCurrency(adv.usedAmount)}
                      </td>
                      <td
                        className="px-4 py-3 font-semibold text-sm"
                        style={{ color: balance > 0 ? "#3b82f6" : "#6b7280" }}
                      >
                        {formatCurrency(balance)}
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 rounded-full text-xs bg-gray-100 text-gray-600 uppercase">
                          {adv.paymentMethod}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className="px-2 py-0.5 rounded-full text-xs font-medium"
                          style={{ background: bg, color: text }}
                        >
                          {adv.status}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => openEdit(adv)}
                            className="p-1.5 rounded-lg hover:bg-slate-100"
                            style={{ color: GOLD }}
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => {
                              const hotel = hotels.find(h => h.id === adv.hotelId);
                              if (hotel) {
                                printAdvanceVoucher({
                                  hotel,
                                  allAdvances: advances,
                                  payment: adv,
                                  receivedBy: user?.fullName || user?.username
                                });
                              }
                            }}
                            className="p-1.5 rounded-lg text-gray-500 hover:text-blue-600"
                            title="Print Voucher"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td
                      colSpan={9}
                      className="py-12 text-center text-sm"
                      style={{ color: "#9CA3AF" }}
                    >
                      No advance payments found
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Form Modal */}
        {showForm && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            style={{ background: "rgba(0,0,0,0.5)" }}
          >
            <div
              className="w-full max-w-md rounded-2xl overflow-hidden shadow-2xl"
              style={{ background: "white" }}
            >
              <div
                className="px-6 py-4 flex items-center justify-between"
                style={{
                  borderBottom: "2px solid #E5E1DA",
                  background: "#FFFFFF",
                }}
              >
                <div className="flex items-center gap-2">
                  {isDateClosed && <Lock className="w-4 h-4 text-red-500" />}
                  <h2
                    className="font-bold"
                    style={{
                      fontFamily: "Times New Roman, serif",
                      color: DARKGOLD,
                    }}
                  >
                    {editingId ? "Edit Advance" : "Record Advance"}
                  </h2>
                </div>
                <button
                  onClick={() => setShowForm(false)}
                  className="text-gray-500 hover:text-red-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {isDateClosed && (
                <div className="px-6 py-3 bg-red-50 border-b border-red-100 flex items-center gap-3 text-red-700">
                  <AlertCircle className="w-5 h-5 flex-shrink-0" />
                  <p className="text-xs font-bold uppercase">This business day is CLOSED. Modifications are disabled.</p>
                </div>
              )}

              <div className={`p-6 space-y-4 ${isDateClosed ? 'opacity-60 pointer-events-none' : ''}`}>
                {isAdmin && (
                  <div>
                    <label
                      className="block text-sm font-bold mb-1 uppercase tracking-tight"
                      style={{ color: DARKGOLD }}
                    >
                      Hotel <span className="text-red-500">*</span>
                    </label>
                    <select
                      className="w-full px-3 py-2.5 rounded-lg outline-none"
                      style={{ border: "2px solid #E5E1DA" }}
                      value={form.hotelId}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, hotelId: e.target.value }))
                      }
                    >
                      <option value="">Select hotel</option>
                      {hotels.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div>
                  <label
                    className="block text-sm font-bold mb-1 uppercase tracking-tight"
                    style={{ color: DARKGOLD }}
                  >
                    Guest Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    className="w-full px-3 py-2.5 rounded-lg outline-none"
                    style={{ border: "2px solid #E5E1DA" }}
                    value={form.guestName}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, guestName: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <label
                    className="block text-sm font-bold mb-1 uppercase tracking-tight"
                    style={{ color: DARKGOLD }}
                  >
                    Link to Booking (optional)
                  </label>
                  <select
                    className="w-full px-3 py-2.5 rounded-lg outline-none"
                    style={{ border: "2px solid #E5E1DA" }}
                    value={form.bookingId || ""}
                    onChange={(e) => {
                      const bId = e.target.value;
                      const booking = hotelBookings.find((b) => b.id === bId);
                      setForm((f) => ({
                        ...f,
                        bookingId: bId || undefined,
                        guestName: booking ? booking.guestName : f.guestName,
                        hotelId: booking ? booking.hotelId : f.hotelId,
                      }));
                    }}
                  >
                    <option value="">-- Walk-in / Unlinked --</option>
                    {hotelBookings.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.guestName} — Room {b.roomNumber}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      className="block text-sm font-bold mb-1 uppercase tracking-tight"
                      style={{ color: DARKGOLD }}
                    >
                      Amount (₹) <span className="text-red-500">*</span>
                    </label>
                    <NumericInput
                      className="w-full px-3 py-2.5 rounded-lg outline-none"
                      style={{ border: "2px solid #E5E1DA" }}
                      value={form.amount}
                      onChange={(val) =>
                        setForm((f) => ({
                          ...f,
                          amount: val,
                        }))
                      }
                    />
                  </div>
                  <div>
                    <label
                      className="block text-sm font-bold mb-1 uppercase tracking-tight"
                      style={{ color: DARKGOLD }}
                    >
                      Payment Method
                    </label>
                    <select
                      className="w-full px-3 py-2.5 rounded-lg outline-none font-bold"
                      style={{ border: "2px solid #E5E1DA" }}
                      value={form.paymentMethod}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          paymentMethod: e.target.value as any,
                        }))
                      }
                    >
                      {PAYMENT_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      className="block text-sm font-bold mb-1 uppercase tracking-tight"
                      style={{ color: DARKGOLD }}
                    >
                      Date
                    </label>
                    <input
                      type="date"
                      className="w-full px-3 py-2.5 rounded-lg outline-none"
                      style={{ border: "2px solid #E5E1DA" }}
                      value={form.paymentDate}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, paymentDate: e.target.value }))
                      }
                    />
                  </div>
                  <div>
                    <label
                      className="block text-sm font-bold mb-1 uppercase tracking-tight"
                      style={{ color: DARKGOLD }}
                    >
                      Status
                    </label>
                    <select
                      className="w-full px-3 py-2.5 rounded-lg outline-none"
                      style={{ border: "2px solid #E5E1DA" }}
                      value={form.status}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          status: e.target.value as AdvancePayment["status"],
                        }))
                      }
                    >
                      <option value="pending">Pending</option>
                      <option value="linked">Linked</option>
                      <option value="adjusted">Adjusted</option>
                      <option value="refunded">Refunded</option>
                    </select>
                  </div>
                </div>
              </div>
              
              <div className="px-6 py-4 flex justify-end gap-3 bg-slate-50 border-t border-gray-100">
                <button
                  onClick={() => setShowForm(false)}
                  className="px-6 py-2 rounded-lg text-sm font-bold text-gray-500 hover:bg-gray-100"
                >
                  Cancel
                </button>
                {!isDateClosed && (
                  <button
                    onClick={handleSave}
                    className="flex items-center gap-2 px-8 py-2 rounded-lg text-sm font-bold text-white shadow-lg shadow-yellow-200"
                    style={{
                      background: "linear-gradient(135deg, #C6A75E, #A8832D)",
                    }}
                  >
                    <Save className="w-4 h-4" />{" "}
                    {editingId ? "Update" : "Record"}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
