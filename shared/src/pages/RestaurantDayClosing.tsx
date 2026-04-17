// Added: Restaurant Day Closing with live data from KOT/Invoice
import React, { useEffect, useState } from 'react';
import api from '../services/api';
import { format } from 'date-fns';
import { useAuth } from '../contexts/AuthContext';
import { usePMS, Hotel } from '../contexts/PMSContext';
import { AppLayout } from "../layouts/AppLayout";
import { formatCurrency, formatDate } from "../utils/format";
import { DayClosingPreviewModal } from "../components/DayClosingPreviewModal";
import { 
  Search, 
  RotateCcw, 
  Printer, 
  Download, 
  RefreshCw, 
  CheckCircle, 
  Calendar, 
  Hotel as HotelIcon, 
  Eye,
  TrendingUp,
  Receipt,
  Clock,
  Unlock
} from "lucide-react";

const GOLD = "var(--accent-color, #C6A75E)";
const DARKGOLD = "var(--primary, #A8832D)";
const BORDER = "#E5E1DA";

interface DayClosingRecord {
  date: string;
  hotelId: string;
  hotelName?: string;
  hotel?: { name: string };
  totalKOTs?: number;
  totalKotsToday?: number;
  open?: number;
  openKots?: number;
  converted?: number;
  convertedKots?: number;
  cancelled?: number;
  cancelledKots?: number;
  totalAmount?: number;
  totalOrdersAmount?: number;
  serviceCharge?: number;
  serviceChargeAmount?: number;
  totalRevenue?: number;
  totalRevenueToday?: number;
  totalInvoices?: number;
  totalInvoicesToday?: number;
  closedBy?: string;
  isLive?: boolean;
  closedAt?: string;
}

const columns = [
  'DATE', 'HOTEL', 'TOTAL KOTS', 'OPEN', 'CONVERTED', 'CANCELLED',
  'TOTAL AMOUNT', 'SERVICE CHARGE', 'TOTAL REVENUE', 'TOTAL INVOICES',
  'CLOSED BY', 'ACTIONS'
];

export default function RestaurantDayClosing() {
  const { user, isAdmin, isSuperAdmin, restaurantBusinessDay, refreshRestaurantBusinessDay } = useAuth();
  const { hotels } = usePMS();
  
  // Find current active hotel or default to the first one available
  const activeHotel = hotels.find(h => h.id === user?.hotelId) || hotels[0];

  const [records, setRecords] = useState<DayClosingRecord[]>([]);
  const [selectedHotel, setSelectedHotel] = useState<Hotel | undefined>(activeHotel);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [loading, setLoading] = useState(false);
  const [closingInProgress, setClosingInProgress] = useState(false);

  // Sync selectedHotel when hotels load
  useEffect(() => {
    if (!selectedHotel && activeHotel) {
      setSelectedHotel(activeHotel);
    }
  }, [hotels, activeHotel, selectedHotel]);

  // Modal State
  const [showPreview, setShowPreview] = useState(false);
  const [recordToClose, setRecordToClose] = useState<any>(null);

  const todayDate = format(new Date(), 'dd-MM-yyyy');

  useEffect(() => {
    if (selectedHotel || activeHotel) {
      fetchDayClosing();
    }
    // Fix 3.4: include date filters in deps so changing them auto-fetches
    // eslint-disable-next-line
  }, [selectedHotel?.id, activeHotel?.id, dateFrom, dateTo]);

  const fetchDayClosing = async () => {
    try {
      setLoading(true);
      const targetHotelId = selectedHotel?.id || activeHotel?.id || user?.hotelId;
      if (!targetHotelId) return;

      const token = localStorage.getItem('pms_token');
      if (!token) {
        console.warn('[RestaurantDayClosing] No token found during fetch, triggering logout redirect');
        localStorage.clear();
        window.location.reload();
        return;
      }

      const params: any = { hotelId: targetHotelId };
      if (dateFrom) params.dateFrom = dateFrom;
      if (dateTo) params.dateTo = dateTo;
      const response = await api.get('/restaurant/day-closing', { params });
      const rawData = response.data;
      const data = Array.isArray(rawData) ? rawData
        : Array.isArray(rawData?.data) ? rawData.data : [];
      setRecords(data);
    } catch (err) {
      console.error(err);
      setRecords([]);
    } finally {
      setLoading(false);
    }
  };

  const handleCloseDay = (record: any) => {
    setRecordToClose(record);
    setShowPreview(true);
  };

  const confirmCloseDay = async () => {
    if (!recordToClose) return;
    try {
      setClosingInProgress(true);
      const [dd, mm, yyyy] = recordToClose.date.split('-');
      const formattedDate = `${yyyy}-${mm}-${dd}`;
      
      await api.post('/restaurant/day-closing/close', {
        hotelId: recordToClose.hotelId,
        date: formattedDate
      });
      setShowPreview(false);
      setRecordToClose(null);
      fetchDayClosing();
      refreshRestaurantBusinessDay();
    } catch (err) {
      console.error(err);
      const errorMsg = (err as any).response?.data?.error || (err as any).response?.data?.message || 'Failed to close day.';
      alert(errorMsg);
    } finally {
      setClosingInProgress(false);
    }
  };

  const handleReopenDay = async (record: any) => {
    if (!window.confirm(`Are you sure you want to REOPEN the restaurant day for ${record.date}? This will make the day LIVE again and allow modifications.`)) {
      return;
    }

    try {
      setLoading(true);
      const [dd, mm, yyyy] = record.date.split('-');
      const formattedDate = `${yyyy}-${mm}-${dd}`;
      
      await api.post('/restaurant/day-closing/reopen', {
        hotelId: recordToClose?.hotelId || record.hotelId,
        date: formattedDate
      });
      fetchDayClosing();
      refreshRestaurantBusinessDay();
    } catch (err) {
      console.error(err);
      alert('Failed to reopen day.');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setDateFrom('');
    setDateTo('');
    setSelectedHotel(activeHotel);
    fetchDayClosing();
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadCSV = () => {
    const csvRows = [columns.join(',')];
    (records || []).forEach(record => {
      csvRows.push([
        record.date,
        record.hotelName || record.hotel?.name || selectedHotel?.name,
        record.totalKOTs ?? record.totalKotsToday ?? 0,
        record.open ?? record.openKots ?? 0,
        record.converted ?? record.convertedKots ?? 0,
        record.cancelled ?? record.cancelledKots ?? 0,
        record.totalAmount ?? record.totalOrdersAmount ?? 0,
        record.serviceCharge ?? record.serviceChargeAmount ?? 0,
        record.totalRevenue ?? record.totalRevenueToday ?? 0,
        record.totalInvoices ?? record.totalInvoicesToday ?? 0,
        record.closedBy || '-',
        record.isLive ? 'LIVE' : 'CLOSED'
      ].join(','));
    });
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'restaurant_day_closing.csv';
    a.click();
    window.URL.revokeObjectURL(url);
  };

  return (
    <AppLayout title="Restaurant Day Closing">
      <div className="space-y-6 max-w-7xl mx-auto p-4 md:p-6 mb-10">
        
        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-[#E5E1DA] shadow-sm">
          <div>
            <h1 className="text-2xl font-bold text-[#1F2937]" style={{ fontFamily: "Times New Roman, serif" }}>
              Restaurant Day Closing
            </h1>
            <div className="flex items-center gap-3 mt-1">
              <div className="flex items-center gap-2 px-3 py-2 bg-amber-50 rounded-xl border border-amber-200 text-amber-700 shadow-sm ring-4 ring-amber-50/50">
                <Clock className="w-5 h-5 text-amber-600" />
                <div>
                   <p className="text-[10px] font-bold text-amber-500 uppercase tracking-widest leading-none mb-1">Current Open Date</p>
                   <span className="text-lg font-black uppercase tracking-tight leading-none tabular-nums">
                     {records.find((r: any) => r.isLive)?.date || (restaurantBusinessDay && !isNaN(new Date(restaurantBusinessDay).getTime()) 
                       ? format(new Date(restaurantBusinessDay), 'dd-MM-yyyy') 
                       : 'Loading...')}
                   </span>
                </div>
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
             <button
              onClick={fetchDayClosing}
              disabled={loading}
              className="p-2 rounded-xl border border-[#E5E1DA] hover:bg-gray-50 transition-colors text-[#6B7280]"
              title="Refresh"
            >
              <RefreshCw className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              style={{ background: '#22c55e' }}
              disabled={loading || !records.some((r: any) => r.isLive)}
              onClick={() => {
                // Fix 2.5: find the live record dynamically, not always records[0]
                const liveRecord = records.find((r: any) => r.isLive);
                if (liveRecord) handleCloseDay(liveRecord);
              }}
              className="px-6 py-2.5 rounded-xl text-white font-bold shadow-sm hover:opacity-90 disabled:opacity-50 transition-all flex items-center gap-2"
            >
              <CheckCircle className="w-5 h-5" />
              CLOSE DAY
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="bg-white p-5 rounded-2xl border border-[#E5E1DA] shadow-sm flex flex-wrap items-center gap-4">
          {(isAdmin || isSuperAdmin || user?.role === 'restaurant_admin') && hotels.length > 0 && (
            <div className="flex items-center gap-2 px-3 py-2 bg-[#F9FAFB] rounded-xl border border-[#E5E1DA]">
              <HotelIcon className="w-4 h-4 text-[#9CA3AF]" />
              <select 
                value={selectedHotel?.id || ""} 
                onChange={e => {
                  const h = hotels.find((h: Hotel) => h.id === e.target.value);
                  setSelectedHotel(h);
                }}
                className="bg-transparent border-none outline-none text-sm font-medium text-[#374151] cursor-pointer"
              >
                <option value="" disabled>Select Hotel</option>
                {(hotels || []).map((h: Hotel) => (
                  <option key={h.id} value={h.id}>{h.name}</option>
                ))}
              </select>
            </div>
          )}

          <div className="flex items-center gap-2 px-3 py-2 bg-[#F9FAFB] rounded-xl border border-[#E5E1DA]">
            <span className="text-xs font-bold text-[#9CA3AF] uppercase">From</span>
            <input 
              type="date" 
              value={dateFrom} 
              onChange={e => setDateFrom(e.target.value)} 
              className="bg-transparent border-none outline-none text-sm font-medium text-[#374151] cursor-pointer"
            />
          </div>

          <div className="flex items-center gap-2 px-3 py-2 bg-[#F9FAFB] rounded-xl border border-[#E5E1DA]">
            <span className="text-xs font-bold text-[#9CA3AF] uppercase">To</span>
            <input 
              type="date" 
              value={dateTo} 
              onChange={e => setDateTo(e.target.value)} 
              className="bg-transparent border-none outline-none text-sm font-medium text-[#374151] cursor-pointer"
            />
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <button 
              onClick={fetchDayClosing}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gray-900 text-white text-sm font-bold shadow-sm hover:bg-gray-800 transition-all"
            >
              <Search className="w-4 h-4" /> Search
            </button>
            <button 
              onClick={handleReset}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-[#E5E1DA] text-gray-700 text-sm font-bold shadow-sm hover:bg-gray-50 transition-all"
            >
              <RotateCcw className="w-4 h-4" /> Reset
            </button>
            <button 
              onClick={handlePrint}
              className="p-2.5 rounded-xl border border-[#E5E1DA] hover:bg-gray-50 transition-colors text-[#6B7280]"
              title="Print"
            >
              <Printer className="w-5 h-5" />
            </button>
            <button 
              onClick={handleDownloadCSV}
              className="p-2.5 rounded-xl border border-[#E5E1DA] hover:bg-gray-50 transition-colors text-[#6B7280]"
              title="Download CSV"
            >
              <Download className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Table Container */}
        <div className="bg-white rounded-2xl border border-[#E5E1DA] shadow-sm overflow-hidden overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-[#F9FAFB] border-b border-[#E5E1DA]">
              <tr>
                {columns.map(col => (
                  <th key={col} className="px-4 py-4 text-[10px] font-bold text-[#9CA3AF] uppercase tracking-wider">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F4F6]">
              {(records || []).map(record => (
                <tr 
                  key={record.date + '-' + record.hotelId + '-' + (record.closedAt || 'live')} 
                  className={`hover:bg-gray-50 transition-colors ${record.isLive ? 'bg-green-50/30' : ''}`}
                >
                  <td className="px-4 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                       <span className="text-sm font-bold text-[#1F2937]">{record.date}</span>
                       {record.isLive && (
                        <span className="px-2 py-0.5 rounded-full bg-[#22c55e] text-white text-[9px] font-bold">LIVE</span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap text-xs font-semibold text-[#374151]">
                    {record.hotelName || record.hotel?.name || selectedHotel?.name}
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap text-sm font-medium text-[#1F2937]">
                    {record.totalKOTs ?? record.totalKotsToday ?? 0}
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap">
                    <span className="text-sm font-medium text-orange-600">
                      {record.open ?? record.openKots ?? 0}
                    </span>
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap">
                    <span className="text-sm font-medium text-blue-600">
                      {record.converted ?? record.convertedKots ?? 0}
                    </span>
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap">
                    <span className="text-sm font-medium text-red-500">
                      {record.cancelled ?? record.cancelledKots ?? 0}
                    </span>
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap font-bold text-[#1F2937]">
                    {formatCurrency(record.totalAmount ?? record.totalOrdersAmount ?? 0)}
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap text-sm text-[#4B5563]">
                    {formatCurrency(record.serviceCharge ?? record.serviceChargeAmount ?? 0)}
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap text-lg font-bold text-[#C6A75E]">
                    {formatCurrency(record.totalRevenue ?? record.totalRevenueToday ?? 0)}
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-1.5 text-blue-600 font-bold">
                       <Receipt className="w-3.5 h-3.5" />
                       {record.totalInvoices ?? record.totalInvoicesToday ?? 0}
                    </div>
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap text-xs text-[#6B7280]">
                    {record.closedBy || (record.isLive ? '-' : 'Unknown')}
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                       <button 
                        onClick={() => alert('Details coming soon')}
                        className="p-1.5 rounded-lg border border-[#E5E1DA] hover:bg-gray-100 transition-colors text-gray-500"
                        title="View Details"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      
                      {record.isLive ? (
                        <button
                          onClick={() => handleCloseDay(record)}
                          className="px-3 py-1.5 rounded-lg bg-[#22c55e] text-white text-[10px] font-bold shadow-sm hover:opacity-90 transition-all flex items-center gap-1"
                        >
                          <CheckCircle className="w-3 h-3" />
                          CLOSE DAY
                        </button>
                      ) : (
                        <div className="flex items-center gap-2">
                           <div className="flex items-center gap-1 text-[#22c55e] text-[10px] font-bold px-2 py-1 bg-green-50 rounded-lg">
                            <CheckCircle className="w-3 h-3" />
                            CLOSED
                          </div>
                          {(isAdmin || isSuperAdmin || user?.role === 'restaurant_admin') && (
                            <button
                              onClick={() => handleReopenDay(record)}
                              className="p-1.5 rounded-lg border border-orange-200 bg-orange-50/50 hover:bg-orange-100/50 text-orange-600 transition-colors"
                              title="Reopen Day"
                            >
                              <Unlock className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && records.length === 0 && (
                <tr>
                  <td colSpan={columns.length} className="px-4 py-20 text-center">
                    <div className="flex flex-col items-center gap-2 text-[#9CA3AF]">
                       <Clock className="w-10 h-10 opacity-20" />
                       <p className="text-sm">No closing records found</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          {loading && (
             <div className="flex items-center justify-center py-20 bg-white/50 backdrop-blur-[1px] absolute inset-0 z-10 rounded-2xl">
                <div className="flex flex-col items-center gap-3">
                   <RefreshCw className="w-8 h-8 text-[#C6A75E] animate-spin" />
                   <p className="text-xs font-medium text-[#1F2937]">Synchronizing day closing data...</p>
                </div>
             </div>
          )}
        </div>

        {/* Legend / Summary hint */}
        <div className="bg-[#FDFCFB] border border-[#E5E1DA] rounded-xl p-4 flex items-center gap-6">
           <div className="flex items-center gap-2 text-xs">
              <div className="w-3 h-3 rounded bg-green-50 border border-green-200"></div>
              <span className="text-[#6B7280] font-medium">Live (Active) Day</span>
           </div>
           <div className="flex items-center gap-2 text-xs">
              <div className="w-3 h-3 rounded bg-white border border-[#E5E1DA]"></div>
              <span className="text-[#6B7280] font-medium">Closed Records</span>
           </div>
           <div className="ml-auto text-[10px] text-[#9CA3AF] font-medium italic">
             * Live data is calculated in real-time from active KOTs and generated Invoices.
           </div>
        </div>
      </div>

      {/* Preview Modal */}
      {showPreview && recordToClose && (
        <DayClosingPreviewModal 
          record={recordToClose}
          loading={closingInProgress}
          onClose={() => {
            setShowPreview(false);
            setRecordToClose(null);
          }}
          onConfirm={confirmCloseDay}
        />
      )}
    </AppLayout>
  );
}


