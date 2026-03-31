import { useEffect, useState } from "react";
import { AppLayout } from "../layouts/AppLayout";
import { useAuth } from "../contexts/AuthContext";
import { usePMS } from "../contexts/PMSContext";
import { formatCurrency, formatDate } from "../utils/format";
import { Calendar, CheckCircle2, CircleDashed, RefreshCcw, Lock, Trash2 } from "lucide-react";
import api from "../services/api";
import { toast } from "sonner";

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
  const { user, currentHotelId } = useAuth();
  const { hotels } = usePMS();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<DayClosingRecord[]>([]);
  const [isClosing, setIsClosing] = useState(false);

  const fetchDayClosingData = async () => {
    if (!currentHotelId) return;
    setLoading(true);
    try {
      const response = await api.get(`/hotel/day-closing?hotelId=${currentHotelId}`);
      if (response.data.status === "success") {
        setData(response.data.data);
      }
    } catch (error) {
      console.error("Error fetching day closing records:", error);
      toast.error("Failed to load day closing data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDayClosingData();
  }, [currentHotelId]);

  const handleCloseDay = async (record: DayClosingRecord) => {
    if (!window.confirm("Are you sure you want to CLOSE the day? This will finalize all room-related cash and bank totals for today.")) {
      return;
    }

    setIsClosing(true);
    try {
      const response = await api.post("/hotel/day-closing/close", {
        hotelId: currentHotelId,
        date: new Date(record.date).toISOString().split('T')[0]
      });

      if (response.data.status === "success") {
        toast.success("Day closed successfully!");
        fetchDayClosingData();
      }
    } catch (error) {
      console.error("Error closing day:", error);
      toast.error("Failed to close day");
    } finally {
      setIsClosing(false);
    }
  };

  const handleDeleteClosing = async (id: string) => {
    if (!window.confirm("FATAL ACTION: Are you sure you want to DELETE this day closing record? This will reopen the day and is only recommended if the closing was recorded incorrectly.")) {
      return;
    }

    try {
      const response = await api.delete(`/hotel/day-closing/${id}?hotelId=${currentHotelId}`);
      if (response.data.status === "success") {
        toast.success("Record deleted successfully");
        fetchDayClosingData();
      }
    } catch (error) {
      console.error("Error deleting record:", error);
      toast.error("Failed to delete record");
    }
  };

  const hotelName = hotels.find(h => h.id === currentHotelId)?.name || "Hotel";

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
          <button 
            onClick={fetchDayClosingData}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 bg-gray-50 hover:bg-gray-100 text-gray-700 rounded-xl border border-gray-200 transition-all active:scale-95"
          >
            <RefreshCcw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh Data
          </button>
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
                ) : data.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-6 py-12 text-center text-gray-400 italic">No records found</td>
                  </tr>
                ) : data.map((record) => {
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
                        {record.status === "OPEN" ? (
                          <button
                            onClick={() => handleCloseDay(record)}
                            disabled={isClosing}
                            className="flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-lg shadow-sm transition-all active:scale-95 disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {isClosing ? 'Closing...' : 'Close Day'}
                          </button>
                        ) : (
                          <div className="flex items-center gap-3">
                            <span className="text-[10px] font-medium text-gray-400 flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" /> Finalized
                            </span>
                            <button
                              onClick={() => handleDeleteClosing(record.id)}
                              className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                              title="Delete Record"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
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
    </AppLayout>
  );
}
