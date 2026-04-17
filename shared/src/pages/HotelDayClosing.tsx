import { useEffect, useState } from "react";
import { AppLayout } from "../layouts/AppLayout";
import { useAuth } from "../contexts/AuthContext";
import { usePMS } from "../contexts/PMSContext";
import { formatCurrency, formatDate } from "../utils/format";
import { Calendar, CheckCircle2, CircleDashed, RefreshCcw, Lock, Trash2, Eye, RotateCcw } from "lucide-react";
import api from "../services/api";
import { toast } from "sonner";
import { HotelDayClosingPreviewModal } from "../components/HotelDayClosingPreviewModal";
import { todayIST } from "../utils/dateIST";

const GOLD = "var(--accent-color, #C6A75E)";
const DARKGOLD = "var(--primary, #A8832D)";

interface DayClosingRecord {
  id: string;
  date: string;
  hotelId: string;
  isLive?: boolean;
  status: "OPEN" | "CLOSED";
  closedAt: string | null;
  closedBy: { fullName: string; username: string } | null;
  cashRcvd: number;
  bankRcvd: number;
  cashPaid: number;
  bankPaid: number;
  creditSale: number;
}

export default function HotelDayClosing() {
  const { user, currentHotelId, businessDay, refreshBusinessDay } = useAuth();
  const { hotels } = usePMS();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<DayClosingRecord[]>([]);
  const [isClosing, setIsClosing] = useState(false);

  // Modal State
  const [showPreview, setShowPreview] = useState(false);
  const [recordToPreview, setRecordToPreview] = useState<DayClosingRecord | null>(null);
  const [isPreviewModeOnly, setIsPreviewModeOnly] = useState(false);

  // Bulk Close State
  const [showBulkCloseModal, setShowBulkCloseModal] = useState(false);
  const [bulkDateFrom, setBulkDateFrom] = useState("");
  const [bulkDateTo, setBulkDateTo] = useState("");

  useEffect(() => {
    if (businessDay) {
      const bDate = businessDay.split('T')[0];
      setBulkDateFrom(bDate);
      setBulkDateTo(bDate);
    } else {
      const today = todayIST();
      setBulkDateFrom(today);
      setBulkDateTo(today);
    }
  }, [businessDay]);

  const fetchDayClosingData = async () => {
    if (!currentHotelId) return;
    setLoading(true);
    try {
      const response = await api.get(`/hotel/day-closing?hotelId=${currentHotelId}`);
      if (response.data.status === "success") {
        setData(response.data.data);
      }
    } catch (error: any) {
      console.error("Error fetching day closing records:", error);
      if (error.response?.status === 404) {
        toast.error("The selected hotel could not be found. Returning to dashboard.");
      } else {
        toast.error("Failed to load day closing data");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDayClosingData();
  }, [currentHotelId]);

  const handleCloseDayClick = (record: DayClosingRecord) => {
    setRecordToPreview(record);
    setIsPreviewModeOnly(false);
    setShowPreview(true);
  };

  const handlePreviewClick = (record: DayClosingRecord) => {
    setRecordToPreview(record);
    setIsPreviewModeOnly(true);
    setShowPreview(true);
  };

  const confirmCloseDay = async () => {
    if (!recordToPreview) return;
    
    setIsClosing(true);
    try {
      const response = await api.post("/hotel/day-closing/close", {
        hotelId: currentHotelId,
        date: new Date(recordToPreview.date).toISOString().split('T')[0]
      });

      if (response.data.status === "success") {
        toast.success("Day closed successfully!");
        setShowPreview(false);
        setRecordToPreview(null);
        fetchDayClosingData();
        refreshBusinessDay();
      }
    } catch (error) {
      console.error("Error closing day:", error);
      toast.error("Failed to close day");
    } finally {
      setIsClosing(false);
    }
  };

  const handleBulkClose = async () => {
    if (!currentHotelId) return;
    if (!window.confirm(`Are you sure you want to BULK CLOSE all days from ${bulkDateFrom} to ${bulkDateTo}?`)) {
      return;
    }

    setIsClosing(true);
    try {
      const response = await api.post(`/hotel/day-closing/bulk-close?hotelId=${currentHotelId}&dateFrom=${bulkDateFrom}&dateTo=${bulkDateTo}`);
      if (response.data.status === "success") {
        toast.success(`Successfully closed ${response.data.count} days!`);
        setShowBulkCloseModal(false);
        fetchDayClosingData();
        refreshBusinessDay();
      }
    } catch (error) {
      console.error("Error in bulk closing:", error);
      toast.error("Failed to perform bulk closing");
    } finally {
      setIsClosing(false);
    }
  };

  const handleCloseOpenDate = async () => {
    const openRecord = data.find(r => r.status === "OPEN" || r.isLive);
    if (!openRecord) {
      toast.error("No open date found to close.");
      return;
    }
    const dateLabel = formatDate(openRecord.date);
    if (!window.confirm(`Are you sure you want to close the day for ${dateLabel}?`)) {
      return;
    }
    setIsClosing(true);
    try {
      const response = await api.post("/hotel/day-closing/close", {
        hotelId: currentHotelId,
        date: new Date(openRecord.date).toISOString().split('T')[0]
      });
      if (response.data.status === "success") {
        toast.success(`Day closed successfully for ${dateLabel}!`);
        fetchDayClosingData();
        refreshBusinessDay();
      }
    } catch (error) {
      console.error("Error closing open date:", error);
      toast.error("Failed to close the open date");
    } finally {
      setIsClosing(false);
    }
  };

  const handleReopenDay = async (id: string) => {
    if (!window.confirm("Are you sure you want to REOPEN this day? This will allow you to make changes to this date again.")) {
      return;
    }

    try {
      const response = await api.patch(`/hotel/day-closing/${id}/reopen?hotelId=${currentHotelId}`);
      if (response.data.status === "success") {
        toast.success("Day reopened successfully");
        fetchDayClosingData();
        refreshBusinessDay();
      }
    } catch (error) {
      console.error("Error reopening day:", error);
      toast.error("Failed to reopen day");
    }
  };

  const hotelName = hotels.find(h => h.id === currentHotelId)?.name || "Hotel";

  // Filter & Sort Logic:
  // 1. Show all OPEN records at the top.
  // 2. Show CLOSED records below them.
  // 3. Hide records that are strictly after the latest OPEN date (preventing future noise).
  const filteredData = (() => {
    const allOpen = data.filter(r => r.status !== "CLOSED").sort((a, b) => b.date.localeCompare(a.date));
    const allClosed = data.filter(r => r.status === "CLOSED").sort((a, b) => b.date.localeCompare(a.date));

    // Boundary: Hiding future dates (anything after the latest open day)
    const latestOpen = allOpen[0];
    const visibleClosed = latestOpen 
      ? allClosed.filter(r => r.date <= latestOpen.date)
      : allClosed;

    return [...allOpen, ...visibleClosed];
  })();

  return (
    <AppLayout title="Hotel Day Closing">
      <div className="space-y-6 max-w-7xl mx-auto">
        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-[#E5E1DA] shadow-sm">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2" style={{ fontFamily: "Times New Roman, serif" }}>
              <Lock className="w-6 h-6 text-amber-600" />
              Day Closing — <span style={{ color: DARKGOLD }}>{hotelName}</span>
            </h1>
            <p className="text-gray-500 text-sm mt-1">Finalize and record daily Room-only financial metrics</p>
          </div>
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setShowBulkCloseModal(true)}
              className="flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl shadow-sm transition-all active:scale-95"
            >
              <CheckCircle2 className="w-4 h-4" />
              Bulk Close
            </button>
            <button
              onClick={handleCloseOpenDate}
              disabled={isClosing || loading}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-sm transition-all active:scale-95 disabled:opacity-50"
            >
              <Lock className="w-4 h-4" />
              Close Open Date
            </button>
            <button 
              onClick={fetchDayClosingData}
              disabled={loading}
              className="flex items-center gap-2 px-4 py-2 bg-gray-50 hover:bg-gray-100 text-gray-700 rounded-xl border border-gray-200 transition-all active:scale-95"
            >
              <RefreshCcw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh Data
            </button>
          </div>
        </div>

        {/* Info Alert */}
        <div className="bg-amber-50 border-l-4 border-amber-400 p-4 rounded-r-xl">
          <div className="flex items-start gap-3">
            <CircleDashed className="w-5 h-5 text-amber-600 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-amber-800">Rooms Only Metrics</p>
              <p className="text-xs text-amber-700 mt-0.5">
                These calculations exclude Restaurant data. Totals include Invoices (Room) and Expenses (Hotel).
              </p>
            </div>
          </div>
        </div>

        {/* Table Container */}
        <div className="bg-white rounded-3xl border border-[#E5E1DA] shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50/50" style={{ borderBottom: "2px solid #E5E1DA" }}>
                  {[
                    "Working Date",
                    "Cash Rcvd",
                    "Bank Rcvd",
                    "Cash Paid",
                    "Bank Paid",
                    "Credit Sale",
                    "Closed By",
                    "Status",
                    "Actions"
                  ].map((header) => (
                    <th key={header} className="px-6 py-4 text-[11px] font-bold uppercase tracking-wider text-gray-500">
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {loading ? (
                  Array(3).fill(0).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td colSpan={9} className="px-6 py-8 text-center text-gray-300">Loading data...</td>
                    </tr>
                  ))
                ) : filteredData.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-6 py-12 text-center text-gray-400 italic">No records found</td>
                  </tr>
                ) : filteredData.map((record) => {
                  const isLive = record.isLive || record.status === "OPEN";
                  return (
                    <tr 
                      key={record.id} 
                      className={`transition-colors hver:bg-gray-50/50 ${isLive ? 'bg-amber-50/20' : ''}`}
                    >
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <Calendar className={`w-4 h-4 ${isLive ? 'text-amber-600' : 'text-gray-400'}`} />
                          <span className={`${isLive ? 'font-bold text-gray-900 text-base' : 'text-sm text-gray-600'}`}>
                            {formatDate(record.date)}
                          </span>
                          {record.isLive && (
                            <span style={{
                              background: '#22c55e', color: '#fff',
                              fontSize: '10px', padding: '2px 6px',
                              borderRadius: '4px', marginLeft: '6px',
                              fontWeight: 'bold'
                            }}>
                              LIVE
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm font-semibold text-green-700">{formatCurrency(record.cashRcvd)}</td>
                      <td className="px-6 py-4 text-sm font-semibold text-blue-700">{formatCurrency(record.bankRcvd)}</td>
                      <td className="px-6 py-4 text-sm font-semibold text-red-700">{formatCurrency(record.cashPaid)}</td>
                      <td className="px-6 py-4 text-sm font-semibold text-red-500">{formatCurrency(record.bankPaid)}</td>
                      <td className="px-6 py-4 text-sm font-semibold text-amber-900">{formatCurrency(record.creditSale)}</td>
                      <td className="px-6 py-4 text-sm text-gray-600">
                        {record.closedBy?.fullName || record.closedBy?.username || "—"}
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase ${
                          record.status === 'CLOSED' 
                            ? 'bg-green-100 text-green-700' 
                            : 'bg-amber-100 text-amber-700 animate-pulse'
                        }`}>
                          {record.status}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <button 
                            onClick={() => handlePreviewClick(record)}
                            className="p-1.5 rounded-lg border border-[#E5E1DA] hover:bg-gray-100 transition-colors text-gray-500"
                            title="View Preview"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          {record.status === "OPEN" ? (
                            <button
                              onClick={() => handleCloseDayClick(record)}
                              disabled={isClosing}
                              className="flex items-center gap-2 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-[10px] font-bold rounded-lg shadow-sm transition-all active:scale-95 disabled:opacity-50 uppercase tracking-wide"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {isClosing ? 'Closing...' : 'Close Day'}
                            </button>
                          ) : (
                            <div className="flex items-center gap-3 ml-2">
                              <span className="text-[10px] font-medium text-gray-400 flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3 text-green-500" /> Finalized
                              </span>
                              <button
                                onClick={() => handleReopenDay(record.id)}
                                className="p-1.5 text-amber-600 hover:text-amber-700 hover:bg-amber-50 rounded-md transition-colors"
                                title="Reopen Day"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="bg-gray-50/50">
                <tr>
                  <td colSpan={9} className="px-6 py-4 text-[10px] text-gray-400 font-medium">
                    * Cash Rcvd includes Cash Invoices. Bank Rcvd includes UPI/Bank/Card. Credit Sale includes Company/Credit methods.
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>

      {/* Preview Modal */}
      {showPreview && recordToPreview && (
        <HotelDayClosingPreviewModal 
          record={recordToPreview}
          hotelName={hotelName}
          loading={isClosing}
          onClose={() => {
            setShowPreview(false);
            setRecordToPreview(null);
          }}
          onConfirm={!isPreviewModeOnly ? confirmCloseDay : undefined}
        />
      )}
      {/* Bulk Close Modal */}
      {showBulkCloseModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-[#E5E1DA]">
            <div className="p-6 border-b border-gray-100 bg-amber-50/30">
              <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                <CheckCircle2 className="w-6 h-6 text-amber-600" />
                Bulk Close Days
              </h2>
              <p className="text-sm text-gray-500 mt-1">Select a range of dates to calculate and finalize closings collectively.</p>
            </div>
            
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">Date From</label>
                  <input 
                    type="date" 
                    value={bulkDateFrom}
                    onChange={(e) => setBulkDateFrom(e.target.value)}
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">Date To</label>
                  <input 
                    type="date" 
                    value={bulkDateTo}
                    onChange={(e) => setBulkDateTo(e.target.value)}
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none"
                  />
                </div>
              </div>

              <div className="bg-blue-50 border-l-4 border-blue-400 p-3 rounded-r-lg">
                <p className="text-[11px] text-blue-700 leading-relaxed font-medium">
                  This action will process calculations for each day in the selected range and save them as finalized records.
                </p>
              </div>
            </div>

            <div className="p-6 bg-gray-50 flex items-center justify-end gap-3 border-t border-gray-100">
              <button 
                onClick={() => setShowBulkCloseModal(false)}
                className="px-4 py-2 text-sm font-bold text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-xl transition-all"
              >
                Cancel
              </button>
              <button 
                onClick={handleBulkClose}
                disabled={isClosing}
                className="px-6 py-2 bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold rounded-xl shadow-lg shadow-amber-600/20 transition-all active:scale-95 disabled:opacity-50"
              >
                {isClosing ? 'Processing...' : 'Confirm Bulk Close'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
