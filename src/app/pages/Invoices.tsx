import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { AppLayout } from "../layouts/AppLayout";
import { useAuth } from "../contexts/AuthContext";
import { usePMS, Invoice } from "../contexts/PMSContext";
import { exportToCSV, formatDateForCSV } from '../utils/tableExport';
import { printReport, PrintConfig } from "../utils/printReport";
import {
  formatCurrency,
  formatDate,
  formatActualCheckInDateTime,
  formatCheckOutDateTime,
  toDateWithNoonDefault,
  formatDateTime,
} from "../utils/format";
import { Receipt, Plus, Eye, Printer, X, Check, CreditCard, Download, Search, Edit2 } from "lucide-react";
import { InvoiceModal } from "../components/InvoiceModal";
import { EditInvoiceModal } from "../components/EditInvoiceModal";
import { useMediaQuery } from "../hooks/useMediaQuery";

const GOLD = "var(--accent-color, #C6A75E)";
const DARKGOLD = "var(--primary, #A8832D)";

function PayInvoiceModal({
  invoice,
  onClose,
  onPay
}: {
  invoice: any;
  onClose: () => void;
  onPay: (invoiceId: string, paymentMode: string) => void;
}) {
  const [paymentMode, setPaymentMode] = useState<"cash" | "upi">("cash");
  const [isProcessing, setIsProcessing] = useState(false);

  const handlePay = async () => {
    setIsProcessing(true);
    try {
      await onPay(invoice.id, paymentMode);
    } finally {
      setIsProcessing(false);
    }
  };

  const outstanding = Number(invoice.bill?.balanceDue || 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.5)" }}
    >
      <div
        className="w-full max-w-sm rounded-2xl overflow-hidden"
        style={{ background: "white", boxShadow: "0 20px 60px rgba(0,0,0,0.3)" }}
      >
        <div
          className="px-5 py-4 flex items-center justify-between"
          style={{
            borderBottom: "2px solid #E5E1DA",
            background: "linear-gradient(135deg, #FFFFFF, #FFFFFF)",
          }}
        >
          <div className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-green-600" />
            <h2
              className="font-semibold text-lg"
              style={{ fontFamily: "Times New Roman, serif", color: DARKGOLD }}
            >
              Settle Invoice
            </h2>
          </div>
          <button
            onClick={onClose}
            disabled={isProcessing}
            className="p-1 rounded-lg hover:bg-red-50 text-red-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="text-center">
            <p className="text-sm font-medium" style={{ color: "#6B7280" }}>
              Outstanding Balance
            </p>
            <p className="text-3xl font-bold mt-1" style={{ color: GOLD }}>
              {formatCurrency(outstanding)}
            </p>
            <p className="text-sm mt-1" style={{ color: "#1F2937" }}>
              Invoice {invoice.invoiceNumber}
            </p>
          </div>

          <div>
            <label
              className="block text-sm font-medium mb-2"
              style={{ color: DARKGOLD }}
            >
              Select Payment Method
            </label>
            <div className="grid grid-cols-2 gap-3">
              {(["cash", "upi"] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setPaymentMode(mode)}
                  className="flex flex-col items-center justify-center py-3 rounded-xl border-2 transition-all"
                  style={{
                    borderColor: paymentMode === mode ? GOLD : "#E5E1DA",
                    background: paymentMode === mode ? "rgba(198, 167, 94, 0.05)" : "white",
                    color: paymentMode === mode ? DARKGOLD : "#6B7280",
                  }}
                >
                  <span className="font-semibold text-sm uppercase">
                    {mode}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={handlePay}
            disabled={isProcessing || outstanding <= 0}
            className="w-full py-3 rounded-xl font-medium text-white flex items-center justify-center gap-2 mt-2 transition-opacity"
            style={{
              background: "linear-gradient(135deg, #16a34a, #15803d)",
              opacity: isProcessing ? 0.7 : 1,
            }}
          >
            {isProcessing ? "Processing..." : `Mark as Paid (${formatCurrency(outstanding)})`}
          </button>
        </div>
      </div>
    </div>
  );
}

export function Invoices() {
  const { user, currentHotelId } = useAuth();
  const { invoices, addInvoice, updateInvoice, payInvoice, bills, bookings, hotels } = usePMS();
  const isAdmin = user?.role === "admin";
  const hotelFilter = isAdmin ? null : (currentHotelId || user?.hotelId || null);
  const [viewInvoice, setViewInvoice] = useState<Invoice | null>(null);
  const [payTarget, setPayTarget] = useState<Invoice | null>(null);
  const [showGenerate, setShowGenerate] = useState(false);
  const [genForm, setGenForm] = useState({ billId: "", guestAddress: "" });
  const [discountAmount, setDiscountAmount] = useState(0);
  const [discountType, setDiscountType] = useState<"flat" | "percent">("flat");
  const [searchQuery, setSearchQuery] = useState("");
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
  const isMobile = useMediaQuery("(max-width: 1024px)");

  const [searchParams] = useSearchParams();
  const paramBookingId = searchParams.get("bookingId");

  useEffect(() => {
    if (paramBookingId && invoices.length > 0) {
      const invoice = invoices.find((inv) => (inv as any).bookingId === paramBookingId);
      if (invoice) {
        setViewInvoice(invoice);
      }
    }
  }, [paramBookingId, invoices]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [hotelNameFilter, setHotelNameFilter] = useState("all");
  const [isStatusDropdownOpen, setIsStatusDropdownOpen] = useState(false);
  const statusDropdownRef = useRef<HTMLDivElement | null>(null);
  const statusOptions = [
    { label: "All Status", value: "all" },
    { label: "Unpaid", value: "unpaid" },
    { label: "Paid", value: "paid" },
  ];
  const selectedStatusLabel = statusOptions.find((opt) => opt.value === statusFilter)?.label || "All Status";

  useEffect(() => {
    if (invoices?.length) {
      console.log('First invoice full object:', JSON.stringify(invoices[0], null, 2));
    }
  }, [invoices]);

  useEffect(() => {
    console.log("Invoice statuses:", invoices.map((i: any) => i?.status));
  }, [invoices]);

  const formatInvoiceDateValue = (dateStr: any) => {
    if (!dateStr) return 'N/A';
    return formatDateTime(toDateWithNoonDefault(dateStr));
  };

  const getInvoiceDisplayFields = (invoice: any) => {
    const bookingFromInvoice = invoice?.booking || invoice?.bill?.booking || null;
    const bookingId = invoice?.bill?.bookingId || invoice?.bookingId || bookingFromInvoice?.id;
    const contextBooking = bookings.find((b: any) => String(b.id) === String(bookingId));
    const booking = bookingFromInvoice || contextBooking || null;

    const guestName =
      invoice?.guestName ||
      invoice?.guest?.name ||
      booking?.guestName ||
      booking?.guest?.name ||
      invoice?.customerName || '—';

    const roomNumber =
      invoice?.roomNumber ||
      invoice?.room?.number ||
      invoice?.room?.roomNumber ||
      invoice?.bill?.roomNumber ||
      invoice?.bill?.booking?.roomNumber ||
      invoice?.bill?.booking?.room?.number ||
      invoice?.bill?.booking?.room?.roomNumber ||
      booking?.roomNumber ||
      booking?.room?.number ||
      booking?.room?.roomNumber || '—';

    return {
      booking,
      guestName,
      roomNumber,
      checkIn: formatActualCheckInDateTime(booking as any, (booking as any)?.reservation, invoice?.checkIn || invoice?.checkInDate || booking?.checkInDate || booking?.checkIn),
      checkOut: formatCheckOutDateTime(booking || invoice),
    };
  };

  const filtered = invoices.filter(
    (inv) => (!hotelFilter || inv.hotelId === hotelFilter) && inv.type !== "RESTAURANT",
  );

  const uniqueHotels = Array.from(
    new Set(
      filtered
        .map((inv: any) => {
          const invoiceHotelName = String(inv?.hotelName || inv?.hotel?.name || "").trim();
          if (invoiceHotelName) return invoiceHotelName;
          return (
            hotels.find((h: any) =>
              String(h.id) === String(inv.hotelId) ||
              String((h as any)._id) === String(inv.hotelId)
            )?.name || ""
          );
        })
        .filter(Boolean)
    )
  );

  const filteredInvoices = filtered.filter((inv: any) => {
    const query = searchQuery.toLowerCase().trim();

    const displayFields = getInvoiceDisplayFields(inv);
    const hotelName = hotels.find((h: any) =>
      String(h.id) === String(inv.hotelId) ||
      String((h as any)._id) === String(inv.hotelId)
    )?.name || "";

    const guestName = String(displayFields.guestName || "").toLowerCase();
    const invoiceNumber = String(inv?.invoiceNumber || "").toLowerCase();
    const roomValue = String(displayFields.roomNumber || "").toLowerCase();
    const checkInValue = String(displayFields.checkIn || "").toLowerCase();
    const checkOutValue = String(displayFields.checkOut || "").toLowerCase();
    const statusValue = String(inv?.status === "paid" ? "PAID" : "UNPAID").toLowerCase();
    const rawStatusValues = [inv?.status, inv?.bill?.status, inv?.bill?.paymentStatus, inv?.bill?.billStatus]
      .map((value) => String(value || "").trim().toLowerCase())
      .filter(Boolean);
    const hotelDisplayName = String(inv?.hotelName || inv?.hotel?.name || hotelName || "").trim();
    const hotelValue = hotelDisplayName.toLowerCase();

    const matchesSearch = !query || (
      guestName.includes(query) ||
      invoiceNumber.includes(query) ||
      roomValue.includes(query) ||
      checkInValue.includes(query) ||
      checkOutValue.includes(query) ||
      statusValue.includes(query) ||
      hotelValue.includes(query)
    );

    const selectedStatus = String(statusFilter || "").trim().toLowerCase();
    const unpaidStatuses = ["pending", "unpaid", "due", "outstanding", "partial"];
    const paidStatuses = ["paid", "completed", "settled", "cleared"];

    const matchesStatus =
      selectedStatus === "all" ||
      (selectedStatus === "unpaid" &&
        rawStatusValues.some((value) => unpaidStatuses.includes(value))) ||
      (selectedStatus === "paid" &&
        rawStatusValues.some((value) => paidStatuses.includes(value)));
    const matchesHotel = hotelNameFilter === "all" || hotelDisplayName === hotelNameFilter;

    return matchesSearch && matchesStatus && matchesHotel;
  });

  const availableBills = bills.filter((b) => {
    const alreadyHasInvoice = invoices.some((inv) => inv.billId === b.id);
    return !alreadyHasInvoice && (isAdmin || b.hotelId === user?.hotelId);
  });

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (!statusDropdownRef.current?.contains(e.target as Node)) {
        setIsStatusDropdownOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleGenerate = async () => {
    if (!genForm.billId) return;

    // Added: discount field logic in Generate Invoice modal
    const selectedBill = bills.find(b => b.id === genForm.billId);
    const billTotal = Number(selectedBill?.totalAmount || 0);

    const calculateDiscount = () => {
      if (!discountAmount || discountAmount <= 0) return 0;
      if (discountType === 'percent') {
        return (billTotal * discountAmount) / 100;
      }
      return discountAmount; // flat amount
    };

    const finalDiscount = calculateDiscount();

    // Validation
    if (discountType === 'flat' && finalDiscount > billTotal) {
      alert('Discount cannot exceed bill amount');
      return;
    }
    if (discountType === 'percent' && discountAmount > 100) {
      alert('Percentage cannot exceed 100%');
      return;
    }

    try {
      const newInvoice = await addInvoice({
        billId: genForm.billId,
        guestAddress: genForm.guestAddress,
        discount: finalDiscount,
        discountType: discountType,
        discountValue: discountAmount,
      });
      setShowGenerate(false);
      setGenForm({ billId: "", guestAddress: "" });
      setDiscountAmount(0);
      setDiscountType("flat");

      // Instantly open the invoice preview
      if (newInvoice) {
        const matchedHotel = hotels.find((h: any) =>
          String(h.id) === String(newInvoice.hotelId) ||
          String(h._id) === String(newInvoice.hotelId)
        );
        const matchedBill = bills.find((b: any) => String(b.id) === String(newInvoice.billId));
        const matchedBooking = bookings.find(
          (b: any) =>
            String(b.id) === String(newInvoice.bill?.bookingId || matchedBill?.bookingId)
        );
        setViewInvoice({
          ...newInvoice,
          hotel: matchedHotel || null,
          guestAddress: (newInvoice as any)?.guestAddress || (matchedBooking as any)?.address || (matchedBooking as any)?.addressLine || "",
          bill: {
            ...(newInvoice as any)?.bill,
            booking: (newInvoice as any)?.bill?.booking || matchedBooking || null,
          },
        } as any);
      }
    } catch (err: any) {
      alert("Error generating invoice: " + (err.response?.data?.message || err.message));
    }
  };

  const handlePaySubmit = async (invoiceId: string, paymentMode: string) => {
    try {
      await payInvoice(invoiceId, paymentMode);
      setPayTarget(null);
    } catch (err: any) {
      alert("Error securely settling payment: " + (err.response?.data?.message || err.message));
    }
  };

  const handlePrint = () => {
    if (filteredInvoices.length === 0) return;

    const activeHotel = hotels.find(h => h.id === currentHotelId) || hotels[0];

    const config: PrintConfig = {
      title: "Sales Report (Invoices)",
      hotelName: activeHotel?.name || "Hotel Suvidha Deluxe",
      dateFrom: "N/A", // Invoices don't have a global date filter in the current UI state, though they could
      dateTo: "N/A",
      columns: [
        "Invoice No", "Guest", "Room", "Hotel", "Check-in", "Check-out", "Subtotal", "Tax", "Total", "Status"
      ],
      rows: filteredInvoices.map(inv => {
        const displayFields = getInvoiceDisplayFields(inv);
        const hotelName = hotels.find((h) => String(h.id) === String(inv.hotelId) || String((h as any)._id) === String(inv.hotelId))?.name || '—';
        const tax = Number(inv.cgst || 0) + Number(inv.sgst || 0) + Number((inv as any).igst || 0);
        
        return [
          inv.invoiceNumber || '-',
          displayFields.guestName,
          displayFields.roomNumber,
          hotelName,
          displayFields.checkIn,
          displayFields.checkOut,
          formatCurrency(Number(inv.subtotal || 0)),
          formatCurrency(tax),
          formatCurrency(Number(inv.totalAmount || 0)),
          inv.status.toUpperCase()
        ];
      }),
      totalsRow: [
        'TOTAL', '', '', '', '', '',
        formatCurrency(filteredInvoices.reduce((s, inv) => s + Number(inv.subtotal || 0), 0)),
        formatCurrency(filteredInvoices.reduce((s, inv) => s + (Number(inv.cgst || 0) + Number(inv.sgst || 0) + Number((inv as any).igst || 0)), 0)),
        formatCurrency(filteredInvoices.reduce((s, inv) => s + Number(inv.totalAmount || 0), 0)),
        ''
      ]
    };

    printReport(config);
  };

  return (
    <AppLayout title="Invoices">
      <div className="space-y-5 max-w-6xl">
        {/* Header: Only Generate Invoice button here */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '16px' }}>
          <button
            onClick={() => setShowGenerate(true)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 16px',
              background: 'linear-gradient(135deg, #C6A75E, #A8832D)',
              color: '#fff',
              border: 'none',
              borderRadius: '8px',
              fontWeight: 500,
              fontSize: '15px',
              boxShadow: '0 2px 8px #E5E1DA',
              cursor: 'pointer',
            }}
          >
            + Generate Invoice
          </button>
        </div>

        {/* Search and filter bar remains unchanged */}

        <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
                  {/* Export/Print buttons — above table only */}
                  {!isMobile && (
                    <div className="flex gap-2 justify-end mb-3 pr-6">
                      <button
                        onClick={() => {
                          const csvData = filteredInvoices.map(inv => {
                            const displayFields = getInvoiceDisplayFields(inv);
                            const hotelName = hotels.find((h) => String(h.id) === String(inv.hotelId) || String((h as any)._id) === String(inv.hotelId))?.name || '';
                            let tax = 0;
                            if (typeof inv.cgst === 'number' && typeof inv.sgst === 'number') {
                              tax = inv.cgst + inv.sgst;
                            } else if (!isNaN(Number(inv.cgst)) && !isNaN(Number(inv.sgst))) {
                              tax = Number(inv.cgst) + Number(inv.sgst);
                            }
                            return {
                              'Invoice No': inv.invoiceNumber || '-',
                              'Guest Name': displayFields.guestName || '-',
                              'Room No': displayFields.roomNumber || '-',
                              'Hotel': hotelName || '-',
                              'Check-In': formatDateForCSV((inv as any)?.booking?.checkInDate || displayFields.booking?.checkInDate),
                              'Check-Out': formatDateForCSV((inv as any)?.booking?.checkOutDate || displayFields.booking?.checkOutDate),
                              'Subtotal (₹)': inv.subtotal || 0,
                              'Tax (₹)': tax,
                              'Total (₹)': inv.totalAmount || 0,
                              'Status': inv.status || '-',
                              'Invoice Date': formatDateForCSV(inv.invoiceDate || inv.createdAt)
                            };
                          });
                          exportToCSV(csvData, 'invoices');
                        }}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-[13px] font-medium transition-colors"
                        style={{ background: '#ffffff', border: `1.5px solid ${GOLD}`, color: DARKGOLD }}
                      >
                        <Download className="w-4 h-4" /> Export CSV
                      </button>
                      <button
                        onClick={handlePrint}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-[13px] font-medium transition-colors text-white"
                        style={{ background: `linear-gradient(135deg, ${GOLD}, ${DARKGOLD})` }}
                      >
                        <Printer className="w-4 h-4" /> Print {/* Updated: uses printReport utility for proper landscape print */}
                      </button>
                    </div>                  )}

          <div className="relative flex-1 sm:max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              className="w-full pl-10 pr-10 py-2.5 rounded-xl text-sm outline-none shadow-sm transition-all focus:ring-2 focus:ring-amber-200"
              style={{ border: "2px solid #E5E1DA", background: "white" }}
              placeholder="Search guest, room, invoice…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2">
            <div ref={statusDropdownRef} className="relative flex-1 sm:w-[150px]">
              <button
                type="button"
                onClick={() => setIsStatusDropdownOpen((open) => !open)}
                className="w-full rounded-xl px-4 py-2.5 pr-9 text-sm text-gray-800 cursor-pointer shadow-sm border border-amber-600/30 bg-white flex items-center justify-between"
              >
                <span>{selectedStatusLabel}</span>
                <span className="text-amber-600 text-[10px]">▼</span>
              </button>
              {isStatusDropdownOpen && (
                <div className="absolute left-0 mt-1 w-full bg-white border border-amber-600/20 rounded-xl shadow-xl z-50 overflow-hidden">
                  {statusOptions.map((option) => (
                    <button
                      key={option.value}
                      onClick={() => {
                        setStatusFilter(option.value);
                        setIsStatusDropdownOpen(false);
                      }}
                      className={`w-full text-left px-4 py-2.5 text-sm ${statusFilter === option.value ? "bg-amber-600 text-white" : "hover:bg-amber-50"}`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {isAdmin && (
              <select
                className="px-3 py-2.5 rounded-xl text-sm outline-none flex-1 sm:w-[150px] border-2 border-[#E5E1DA] bg-white"
                value={hotelNameFilter}
                onChange={(e) => setHotelNameFilter(e.target.value)}
              >
                <option value="all">Hotels (All)</option>
                {uniqueHotels.map((hotelName) => (
                  <option key={hotelName} value={hotelName}>
                    {hotelName}
                  </option>
                ))}
              </select>
            )}
          </div>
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
            <Receipt className="w-5 h-5" style={{ color: GOLD }} />
            <h2
              className="font-semibold"
              style={{ fontFamily: "Times New Roman, serif", color: DARKGOLD }}
            >
              Invoice History ({filteredInvoices.length})
            </h2>
          </div>
          <div className="overflow-x-auto">
            {isMobile ? (
              <div className="divide-y divide-gray-100">
                {filteredInvoices.length === 0 ? (
                  <div className="py-12 text-center text-sm text-gray-400">
                    No invoices found
                  </div>
                ) : (
                  filteredInvoices.map((inv: any) => {
                    const displayFields = getInvoiceDisplayFields(inv);
                    return (
                      <div key={inv.id} className="p-4 active:bg-gray-50 transition-colors">
                        <div className="flex items-start justify-between mb-3">
                          <div>
                            <div className="font-bold text-gray-900">{displayFields.guestName}</div>
                            <div className="text-[11px] text-gray-500 mt-0.5 font-mono uppercase tracking-wider">
                              {inv.invoiceNumber} · Room {displayFields.roomNumber}
                            </div>
                          </div>
                          <div className="flex gap-2 items-center">
                            {inv.isModified && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-blue-100 text-blue-700">
                                Modified
                              </span>
                            )}
                            <span
                              className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase"
                              style={{
                                background: inv.status === "paid" ? "#dcfce7" : "#fef2f2",
                                color: inv.status === "paid" ? "#166534" : "#991b1b",
                              }}
                            >
                              {inv.status === "paid" ? "PAID" : "UNPAID"}
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4 mb-4">
                          <div className="bg-gray-50 p-2 rounded-lg">
                            <div className="text-[10px] text-gray-400 font-medium uppercase mb-1">Stay Duration</div>
                            <div className="text-[11px] text-gray-700 font-bold">
                              {displayFields.checkIn} - {displayFields.checkOut}
                            </div>
                          </div>
                          <div className="bg-amber-50/50 p-2 rounded-lg text-right">
                            <div className="text-[10px] text-amber-600/70 font-medium uppercase mb-1">Total Bill</div>
                            <div className="text-[13px] text-amber-700 font-bold">
                              {formatCurrency(Number(inv.totalAmount))}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-50">
                          {inv.status !== "paid" && (
                            <button
                              onClick={() => setPayTarget(inv)}
                              className="bg-green-600 px-5 py-3 rounded-xl text-sm font-bold text-white shadow-md flex items-center gap-2 transition-all" // Removed: active scale animation for instant click response
                            >
                              <CreditCard className="w-4 h-4" /> PAY NOW
                            </button>
                          )}
                          <button
                            onClick={() => {
                              const matchedHotel = hotels.find((h: any) =>
                                String(h.id) === String(inv.hotelId) ||
                                String(h._id) === String(inv.hotelId)
                              );
                              const matchedBill = bills.find((b: any) => String(b.id) === String(inv.billId));
                              const matchedBooking = bookings.find(
                                (b: any) =>
                                  String(b.id) === String((inv as any)?.bill?.bookingId || matchedBill?.bookingId || displayFields.booking?.id)
                              );

                              setViewInvoice({
                                ...inv,
                                hotel: matchedHotel || (inv as any).hotel || null,
                                guestAddress: (inv as any)?.guestAddress || (matchedBooking as any)?.address || (matchedBooking as any)?.addressLine || "",
                                bill: {
                                  ...(inv as any)?.bill,
                                  booking: (inv as any)?.bill?.booking || matchedBooking || null,
                                },
                              } as any);
                            }}
                            className="bg-white px-5 py-3 rounded-xl text-sm font-bold text-blue-600 border border-blue-100 shadow-sm flex items-center gap-2 transition-all" // Removed: active scale animation for instant click response
                          >
                            <Eye className="w-4 h-4" /> VIEW
                          </button>
                          {isAdmin && (
                            <button
                              onClick={() => setEditingInvoice(inv)}
                              className="bg-amber-600 px-5 py-3 rounded-xl text-sm font-bold text-white shadow-md flex items-center gap-2 transition-all"
                            >
                              <Edit2 className="w-4 h-4" /> EDIT
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            ) : (
              <table className="w-full" id="invoices-table">
                <thead>
                  <tr style={{ background: "#FFFFFF" }}>
                    {[
                      "Invoice No",
                      "Guest",
                      "Room",
                      "Hotel",
                      "Check-in",
                      "Check-out",
                      "Subtotal",
                      "Tax",
                      "Total",
                      "Status",
                      "Actions",
                    ].map((col) => (
                      <th
                        key={col}
                        className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider"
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
                  {filteredInvoices.map((inv: any) => {
                    const displayFields = getInvoiceDisplayFields(inv);
                    return (
                      <tr
                        key={inv.id}
                        style={{ borderBottom: "1px solid rgba(184,134,11,0.07)" }}
                        onMouseEnter={(e) =>
                          (e.currentTarget.style.background = "#FFFFFF")
                        }
                        onMouseLeave={(e) =>
                          (e.currentTarget.style.background = "white")
                        }
                      >
                        <td
                          className="px-4 py-3 text-sm font-mono font-semibold"
                          style={{ color: GOLD }}
                        >
                          {inv.invoiceNumber}
                        </td>
                        <td
                          className="px-4 py-3 text-sm font-medium"
                          style={{ color: "#1F2937" }}
                        >
                          {displayFields.guestName}
                        </td>
                        <td className="px-4 py-3 text-sm">{displayFields.roomNumber}</td>
                        <td
                          className="px-4 py-3 text-xs"
                          style={{ color: "#6B7280" }}
                        >
                          {hotels.find((h) =>
                            String(h.id) === String(inv.hotelId) ||
                            String((h as any)._id) === String(inv.hotelId)
                          )?.name || "—"}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {displayFields.checkIn}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {displayFields.checkOut}
                        </td>
                        <td className="px-4 py-3 text-sm">
                          {formatCurrency(Number(inv.subtotal))}
                        </td>
                        <td className="px-4 py-3 text-sm">
                          {formatCurrency(Number(inv.cgst) + Number(inv.sgst) + Number(inv.igst))}
                        </td>
                        <td
                          className="px-4 py-3 text-sm font-bold"
                          style={{ color: GOLD }}
                        >
                          {formatCurrency(Number(inv.totalAmount))}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className="px-2 py-0.5 rounded-full text-xs font-medium"
                            style={{
                              background:
                                inv.status === "paid" ? "#dcfce7" : "#fef2f2",
                              color:
                                inv.status === "paid" ? "#166534" : "#991b1b",
                            }}
                          >
                            {inv.status === "paid" ? "PAID" : "UNPAID"}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            {inv.status !== "paid" && (
                              <button
                                onClick={() => setPayTarget(inv)}
                                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-white transition-opacity hover:opacity-90"
                                style={{ background: "#16a34a" }}
                              >
                                Pay
                              </button>
                            )}
                            <button
                              onClick={() => {
                                const matchedHotel = hotels.find((h: any) =>
                                  String(h.id) === String(inv.hotelId) ||
                                  String(h._id) === String(inv.hotelId)
                                );
                                const matchedBill = bills.find((b: any) => String(b.id) === String(inv.billId));
                                const matchedBooking = bookings.find(
                                  (b: any) =>
                                    String(b.id) === String((inv as any)?.bill?.bookingId || matchedBill?.bookingId || displayFields.booking?.id)
                                );

                                setViewInvoice({
                                  ...inv,
                                  hotel: matchedHotel || (inv as any).hotel || null,
                                  guestAddress: (inv as any)?.guestAddress || (matchedBooking as any)?.address || (matchedBooking as any)?.addressLine || "",
                                  bill: {
                                    ...(inv as any)?.bill,
                                    booking: (inv as any)?.bill?.booking || matchedBooking || null,
                                  },
                                } as any);
                              }}
                              className="p-1.5 rounded-lg transition-colors hover:bg-blue-50"
                              style={{ color: "#3b82f6" }}
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            {isAdmin && (
                              <button
                                onClick={() => setEditingInvoice(inv)}
                                className="p-1.5 rounded-lg transition-colors hover:bg-amber-50"
                                style={{ color: "#d97706" }}
                                title="Edit Invoice"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredInvoices.length === 0 && (
                    <tr>
                      <td
                        colSpan={11}
                        className="py-12 text-center text-sm"
                        style={{ color: "#9CA3AF" }}
                      >
                        No invoices found
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Generate Modal */}
        {showGenerate && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center"
            style={{ background: "rgba(0,0,0,0.5)" }}
          >
            <div
              className="w-full max-w-md rounded-2xl"
              style={{ background: "white" }}
            >
              <div
                className="px-6 py-4 flex items-center justify-between"
                style={{
                  borderBottom: "2px solid #E5E1DA",
                  background: "#FFFFFF",
                }}
              >
                <h2
                  style={{
                    fontFamily: "Times New Roman, serif",
                    color: DARKGOLD,
                  }}
                >
                  Generate Invoice
                </h2>
                <button
                  onClick={() => setShowGenerate(false)}
                  className="text-gray-500 hover:text-red-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-6 space-y-4">
                <div>
                  <label
                    className="block text-sm font-medium mb-1"
                    style={{ color: DARKGOLD }}
                  >
                    Select Bill
                  </label>
                  <select
                    className="w-full px-3 py-2.5 rounded-lg outline-none"
                    style={{ border: "2px solid #E5E1DA" }}
                    value={genForm.billId}
                    onChange={(e) =>
                      setGenForm((f) => ({ ...f, billId: e.target.value }))
                    }
                  >
                    <option value="">-- Choose a bill --</option>
                    {availableBills.map((b: any) => {
                      const bk = bookings.find((bk) => bk.id === b.bookingId);
                      return (
                        <option key={b.id} value={b.id}>
                          {bk?.guestName || "Guest"} — Room {bk?.room?.roomNumber || "N/A"} (
                          {formatCurrency(Number(b.totalAmount))})
                        </option>
                      );
                    })}
                  </select>
                </div>
                <div>
                  <label
                    className="block text-sm font-medium mb-1"
                    style={{ color: DARKGOLD }}
                  >
                    Guest Address
                  </label>
                  <input
                    className="w-full px-3 py-2.5 rounded-lg outline-none"
                    style={{ border: "2px solid #E5E1DA" }}
                    placeholder="Guest billing address"
                    value={genForm.guestAddress}
                    onChange={(e) =>
                      setGenForm((f) => ({
                        ...f,
                        guestAddress: e.target.value,
                      }))
                    }
                  />
                </div>

                {/* Added: discount field in Generate Invoice modal */}
                <div>
                  <label
                    className="block text-sm font-medium mb-1"
                    style={{ color: DARKGOLD }}
                  >
                    Discount
                  </label>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <select
                      value={discountType}
                      onChange={e => setDiscountType(e.target.value as "flat" | "percent")}
                      className="px-2 py-2.5 rounded-lg outline-none border-2 border-[#E5E1DA] bg-white text-sm"
                    >
                      <option value="flat">₹ Flat</option>
                      <option value="percent">% Percent</option>
                    </select>
                    <input
                      type="number"
                      min="0"
                      className="flex-1 px-3 py-2.5 rounded-lg outline-none border-2 border-[#E5E1DA]"
                      placeholder="Enter discount..."
                      value={discountAmount || ""}
                      onChange={e => setDiscountAmount(Number(e.target.value))}
                    />
                  </div>
                  {discountAmount > 0 && genForm.billId && (
                    <div className="mt-1">
                      <small style={{ color: DARKGOLD }}>
                        Discount: ₹{
                          (() => {
                            const b = bills.find(b => b.id === genForm.billId);
                            const total = Number(b?.totalAmount || 0);
                            return discountType === 'percent'
                              ? ((total * discountAmount) / 100).toFixed(2)
                              : discountAmount.toFixed(2);
                          })()
                        }
                      </small>
                    </div>
                  )}
                </div>
                <button
                  onClick={handleGenerate}
                  disabled={!genForm.billId}
                  className="w-full py-2.5 rounded-lg font-medium text-white flex items-center justify-center gap-2"
                  style={{
                    background: genForm.billId
                      ? "linear-gradient(135deg, #C6A75E, #A8832D)"
                      : "#d1d5db",
                    cursor: genForm.billId ? "pointer" : "not-allowed",
                  }}
                >
                  <Check className="w-4 h-4" /> Generate Invoice
                </button>
              </div>
            </div>
          </div>
        )}

        {payTarget && (
          <PayInvoiceModal
            invoice={payTarget}
            onClose={() => setPayTarget(null)}
            onPay={handlePaySubmit}
          />
        )}

        {viewInvoice && (
          <InvoiceModal
            invoice={viewInvoice}
            onClose={() => setViewInvoice(null)}
          />
        )}

        {editingInvoice && (
          <EditInvoiceModal
            invoice={editingInvoice}
            onClose={() => setEditingInvoice(null)}
          />
        )}
      </div>
    </AppLayout>
  );
}
