import React, { useState, useEffect, useMemo } from "react";
import { 
    TrendingUp, 
    Calendar, 
    Filter, 
    Download, 
    Search, 
    UtensilsCrossed, 
    RefreshCw,
    FileText
} from "lucide-react";
import { format, parseISO } from "date-fns";
import { AppLayout } from "../layouts/AppLayout";
import { useAuth } from "../contexts/AuthContext";
import { usePMS } from "../contexts/PMSContext";
import api from "../services/api";
import { printTable } from "../utils/tableExport";

// Safe date formatting helper
const safeFormatDate = (dateStr: string | undefined, formatStr: string) => {
    if (!dateStr) return "-";
    try {
        return format(parseISO(dateStr), formatStr);
    } catch (err) {
        console.warn("Invalid date encountered:", dateStr);
        return "-";
    }
};

export default function RestaurantSalesReport() {
    const { user } = useAuth();
    const { hotels } = usePMS();
    
    // Filters
    const [startDate, setStartDate] = useState(format(new Date(), "yyyy-MM-dd"));
    const [endDate, setEndDate] = useState(format(new Date(), "yyyy-MM-dd"));
    const [selectedHotelId, setSelectedHotelId] = useState<string>("all");
    
    // Data State
    const [loading, setLoading] = useState(false);
    const [kots, setKots] = useState<any[]>([]);
    const [invoices, setInvoices] = useState<any[]>([]);

    // Role Logic
    const isRestrictedRole = user?.role === ("kitchen_staff" as any) || user?.role === "restaurant_staff";
    
    useEffect(() => {
        if (isRestrictedRole && user?.hotelId) {
            setSelectedHotelId(user.hotelId);
        } else if (user?.role === "restaurant_admin") {
            setSelectedHotelId("all");
        }
    }, [user, isRestrictedRole]);

    const handleSearch = async () => {
        setLoading(true);
        try {
            const params: any = {
                hotelId: selectedHotelId,
                startDate,
                endDate,
                limit: 1000
            };

            const [kotsRes, invoicesRes] = await Promise.all([
                api.get("/restaurant/kots", { params }),
                api.get("/restaurant/invoices", { params })
            ]);

            setKots(kotsRes.data.data || []);
            setInvoices(invoicesRes.data.data || []);
        } catch (error) {
            console.error("Failed to fetch report data:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        handleSearch();
    }, [selectedHotelId, startDate, endDate]);

    const detailedData = useMemo(() => ({
        kots,
        invoices
    }), [kots, invoices]);

    const handleExport = () => {
        const csvRows = [
            ["Date", "Invoice #", "Hotel", "Table/Room", "Guest/Steward", "Payment", "Status", "Amount"],
            ...detailedData.invoices.map(inv => [
                safeFormatDate(inv.billDate || inv.invoiceDate || inv.createdAt, "dd-MM-yyyy"),
                inv.invoiceNumber,
                inv.hotel?.name || hotels.find(h => h.id === inv.hotelId)?.name || "N/A",
                inv.restaurantOrder?.tableNumber ? `Table: ${inv.restaurantOrder.tableNumber}` : `Room: ${inv.restaurantOrder?.room?.roomNumber || '-'}`,
                inv.restaurantOrder?.guestName || inv.restaurantOrder?.stewardName || 'Walk-in',
                inv.paymentMethod || 'Credit',
                inv.status,
                inv.totalAmount
            ])
        ];
        
        const csvContent = csvRows.map(e => e.join(",")).join("\n");
        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const link = document.createElement("a");
        const url = URL.createObjectURL(blob);
        link.setAttribute("href", url);
        link.setAttribute("download", `restaurant_sales_report_${startDate}_to_${endDate}.csv`);
        link.style.visibility = "hidden";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    return (
        <AppLayout title="Restaurant Sales Report">
            <div className="space-y-6 max-w-[1600px] mx-auto p-4 sm:p-6">
                
                {/* Header Section */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 bg-white p-6 rounded-lg shadow-sm border border-gray-100 animate-in fade-in slide-in-from-top-4 duration-500">
                    <div className="flex items-center gap-4">
                        <div className="w-14 h-14 bg-[#F9F5EB] rounded-lg flex items-center justify-center shadow-inner">
                            <TrendingUp className="w-8 h-8 text-[#C6A75E]" />
                        </div>
                        <div>
                            <h2 className="text-3xl font-bold text-gray-900 tracking-tight">Sales Report</h2>
                            <p className="text-gray-500 text-sm font-semibold tracking-wide uppercase mt-0.5">Comprehensive Sales Records</p>
                        </div>
                    </div>

                    <button 
                        onClick={handleExport}
                        className="flex items-center gap-2.5 px-5 py-2.5 bg-[#C6A75E] text-white rounded-lg hover:bg-[#A8832D] active:scale-95 transition-all font-bold text-sm shadow-sm"
                    >
                        <Download className="w-4 h-4" />
                        Export Excel
                    </button>
                </div>

                {/* Filters Section */}
                <div className="bg-white p-5 rounded-lg shadow-sm border border-gray-100 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
                    <div className="space-y-1.5">
                        <label className="text-[10px] uppercase font-black text-gray-400 ml-1 tracking-widest">Select Hotel</label>
                        {isRestrictedRole ? (
                            <div className="w-full pl-4 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-lg text-sm font-bold text-gray-700 flex items-center gap-2">
                                <Filter className="w-4 h-4 text-gray-400" />
                                {hotels.find(h => h.id === selectedHotelId)?.name || "Assigned Hotel"}
                            </div>
                        ) : (
                            <div className="relative group">
                                <Filter className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[#C6A75E] w-4 h-4 pointer-events-none transition-colors" />
                                <select
                                    className="w-full pl-11 pr-8 py-3 bg-gray-50 border border-gray-200 rounded-lg focus:bg-white focus:ring-4 focus:ring-[#C6A75E]/10 focus:border-[#C6A75E] outline-none text-sm cursor-pointer font-bold transition-all appearance-none"
                                    value={selectedHotelId}
                                    onChange={(e) => setSelectedHotelId(e.target.value)}
                                >
                                    <option value="all">All Hotels</option>
                                    {hotels.map(h => <option key={h.id} value={h.id}>{h.name}</option>)}
                                </select>
                            </div>
                        )}
                    </div>

                    <div className="space-y-1.5">
                        <label className="text-[10px] uppercase font-black text-gray-400 ml-1 tracking-widest">From Date</label>
                        <div className="relative group">
                            <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[#C6A75E] w-4 h-4 pointer-events-none transition-colors" />
                            <input
                                type="date"
                                className="w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-lg focus:bg-white focus:ring-4 focus:ring-[#C6A75E]/10 focus:border-[#C6A75E] outline-none text-sm cursor-pointer font-bold transition-all"
                                value={startDate}
                                onChange={(e) => setStartDate(e.target.value)}
                            />
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <label className="text-[10px] uppercase font-black text-gray-400 ml-1 tracking-widest">To Date</label>
                        <div className="relative group">
                            <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[#C6A75E] w-4 h-4 pointer-events-none transition-colors" />
                            <input
                                type="date"
                                className="w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-lg focus:bg-white focus:ring-4 focus:ring-[#C6A75E]/10 focus:border-[#C6A75E] outline-none text-sm cursor-pointer font-bold transition-all"
                                value={endDate}
                                onChange={(e) => setEndDate(e.target.value)}
                            />
                        </div>
                    </div>

                    <button
                        onClick={handleSearch}
                        disabled={loading}
                        className="h-[48px] flex items-center justify-center gap-2 bg-[#C6A75E] text-white rounded-lg hover:bg-[#A8832D] active:scale-[0.98] transition-all font-bold text-sm shadow-sm disabled:opacity-50"
                    >
                        {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                        Generate Report
                    </button>
                </div>

                {/* Main Content Area */}
                <div className="animate-in fade-in slide-in-from-bottom-2 duration-700">
                    {loading ? (
                        <div className="bg-white rounded-lg border border-gray-100 p-20 flex flex-col items-center justify-center space-y-6">
                            <div className="w-20 h-20 border-8 border-[#F9F5EB] border-t-[#C6A75E] rounded-full animate-spin shadow-inner" />
                            <p className="text-gray-400 font-bold uppercase tracking-widest text-xs animate-pulse">Fetching Sales Records...</p>
                        </div>
                    ) : (
                        <div className="space-y-12">
                            {/* Invoices Table */}
                            <div className="bg-white rounded-lg shadow-sm border border-gray-100 overflow-hidden">
                                <div className="p-6 border-b border-gray-50 flex flex-col sm:flex-row items-center justify-between gap-4">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 bg-emerald-50 rounded-lg flex items-center justify-center text-emerald-600 shadow-sm">
                                            <FileText className="w-5 h-5" />
                                        </div>
                                        <div>
                                            <h3 className="font-black text-gray-900 uppercase tracking-wide text-sm">Detailed Invoices</h3>
                                            <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">{`Records from ${startDate} to ${endDate}`}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <span className="bg-emerald-100 text-emerald-700 px-3 py-1.5 rounded-lg text-[11px] font-black uppercase tracking-widest">
                                            {detailedData.invoices.length} Bills
                                        </span>
                                        <button
                                            onClick={() => printTable('detailed-invoices-table', `Detailed Invoices: ${startDate} to ${endDate}`)}
                                            className="p-2.5 bg-gray-50 text-gray-400 hover:text-[#B8860B] hover:bg-white rounded-lg border border-transparent hover:border-gray-100 transition-all shadow-sm"
                                        >
                                            <Download className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                                <div className="overflow-x-auto">
                                    <table className="w-full border-collapse" id="detailed-invoices-table">
                                        <thead>
                                            <tr className="bg-gray-50/50 border-b border-gray-100">
                                                <th className="px-6 py-4 text-left text-[10px] font-black text-gray-400 uppercase tracking-widest">Date & Time</th>
                                                <th className="px-6 py-4 text-left text-[10px] font-black text-gray-400 uppercase tracking-widest">Invoice #</th>
                                                {selectedHotelId === 'all' && <th className="px-6 py-4 text-left text-[10px] font-black text-gray-400 uppercase tracking-widest">Hotel</th>}
                                                <th className="px-6 py-4 text-left text-[10px] font-black text-gray-400 uppercase tracking-widest">Table / Room</th>
                                                <th className="px-6 py-4 text-left text-[10px] font-black text-gray-400 uppercase tracking-widest">Guest / Steward</th>
                                                <th className="px-6 py-4 text-left text-[10px] font-black text-gray-400 uppercase tracking-widest">Payment</th>
                                                <th className="px-6 py-4 text-left text-[10px] font-black text-gray-400 uppercase tracking-widest">Status</th>
                                                <th className="px-6 py-4 text-right text-[10px] font-black text-gray-400 uppercase tracking-widest">Amount</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-50">
                                            {detailedData.invoices.map((inv, idx) => (
                                                <tr key={idx} className="hover:bg-gray-50/50 transition-colors">
                                                    <td className="px-6 py-4 whitespace-nowrap">
                                                        <div className="flex flex-col">
                                                            <span className="text-xs font-bold text-gray-900">{safeFormatDate(inv.billDate || inv.invoiceDate || inv.createdAt, "dd MMM yyyy")}</span>
                                                            <span className="text-[10px] text-gray-400 font-semibold uppercase">{safeFormatDate(inv.createdAt, "hh:mm aa")}</span>
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-4 font-bold text-gray-600 text-xs">{inv.invoiceNumber}</td>
                                                    {selectedHotelId === 'all' && (
                                                        <td className="px-6 py-4 text-xs font-black text-[#C6A75E] uppercase italic">
                                                            {inv.hotel?.name || hotels.find(h => h.id === inv.hotelId)?.name || "N/A"}
                                                        </td>
                                                    )}
                                                    <td className="px-6 py-4 text-xs font-bold text-gray-700">
                                                        {inv.restaurantOrder?.tableNumber ? `Table: ${inv.restaurantOrder.tableNumber}` : `Room: ${inv.restaurantOrder?.room?.roomNumber || '-'}`}
                                                    </td>
                                                    <td className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-tight">
                                                        {inv.restaurantOrder?.guestName || inv.restaurantOrder?.stewardName || 'Walk-in'}
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <span className="text-[10px] font-black uppercase text-gray-400">{inv.paymentMethod || 'Credit'}</span>
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-tighter ${inv.status === 'paid' ? 'bg-emerald-100 text-emerald-600' : 'bg-gray-100 text-gray-400'}`}>
                                                            {inv.status}
                                                        </span>
                                                    </td>
                                                    <td className="px-6 py-4 text-right font-black text-gray-900">
                                                        <span className="text-[#C6A75E] text-[10px] mr-1">₹</span>
                                                        {(Number(inv.totalAmount) || 0).toLocaleString('en-IN')}
                                                    </td>
                                                </tr>
                                            ))}
                                            {detailedData.invoices.length === 0 && (
                                                <tr>
                                                    <td colSpan={selectedHotelId === 'all' ? 8 : 7} className="px-6 py-20 text-center text-gray-400 italic">No invoices found.</td>
                                                </tr>
                                            )}
                                        </tbody>
                                        {detailedData.invoices.length > 0 && (
                                            <tfoot className="bg-gray-50/50 border-t border-gray-100">
                                                <tr className="font-black text-gray-900">
                                                    <td colSpan={selectedHotelId === 'all' ? 7 : 6} className="px-6 py-4 text-right text-[10px] uppercase tracking-widest text-gray-400">Total Revenue</td>
                                                    <td className="px-6 py-4 text-right text-sm">
                                                        <span className="text-[#C6A75E] mr-1">₹</span>
                                                        {detailedData.invoices.reduce((acc, curr) => acc + (Number(curr.totalAmount) || 0), 0).toLocaleString('en-IN')}
                                                    </td>
                                                </tr>
                                            </tfoot>
                                        )}
                                    </table>
                                </div>
                            </div>

                            {/* KOTs Table */}
                            <div className="bg-white rounded-lg shadow-sm border border-gray-100 overflow-hidden">
                                <div className="p-6 border-b border-gray-50 flex flex-col sm:flex-row items-center justify-between gap-4">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 bg-[#F9F5EB] rounded-lg flex items-center justify-center text-[#C6A75E] shadow-sm">
                                            <UtensilsCrossed className="w-5 h-5" />
                                        </div>
                                        <div>
                                            <h3 className="font-black text-gray-900 uppercase tracking-wide text-sm">Detailed KOTs</h3>
                                            <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">{`Records from ${startDate} to ${endDate}`}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <span className="bg-[#F9F5EB] text-[#C6A75E] px-3 py-1.5 rounded-lg text-[11px] font-black uppercase tracking-widest">
                                            {detailedData.kots.length} KOTs
                                        </span>
                                        <button
                                            onClick={() => printTable('detailed-kots-table', `Detailed KOTs: ${startDate} to ${endDate}`)}
                                            className="p-2.5 bg-gray-50 text-gray-400 hover:text-[#B8860B] hover:bg-white rounded-lg border border-transparent hover:border-gray-100 transition-all shadow-sm"
                                        >
                                            <Download className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                                <div className="overflow-x-auto">
                                    <table className="w-full border-collapse" id="detailed-kots-table">
                                        <thead>
                                            <tr className="bg-gray-50/50 border-b border-gray-100">
                                                <th className="px-6 py-4 text-left text-[10px] font-black text-gray-400 uppercase tracking-widest">Date & Time</th>
                                                <th className="px-6 py-4 text-left text-[10px] font-black text-gray-400 uppercase tracking-widest">KOT #</th>
                                                {selectedHotelId === 'all' && <th className="px-6 py-4 text-left text-[10px] font-black text-gray-400 uppercase tracking-widest">Hotel</th>}
                                                <th className="px-6 py-4 text-left text-[10px] font-black text-gray-400 uppercase tracking-widest">Table / Room</th>
                                                <th className="px-6 py-4 text-left text-[10px] font-black text-gray-400 uppercase tracking-widest">Steward</th>
                                                <th className="px-6 py-4 text-center text-[10px] font-black text-gray-400 uppercase tracking-widest">Items</th>
                                                <th className="px-6 py-4 text-right text-[10px] font-black text-gray-400 uppercase tracking-widest">Status</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-50">
                                            {detailedData.kots.map((k, idx) => (
                                                <tr key={idx} className="hover:bg-gray-50/50 transition-colors">
                                                    <td className="px-6 py-4 whitespace-nowrap">
                                                        <div className="flex flex-col">
                                                            <span className="text-xs font-bold text-gray-900">{safeFormatDate(k.printedAt || k.createdAt, "dd MMM yyyy")}</span>
                                                            <span className="text-[10px] text-gray-400 font-semibold uppercase">{safeFormatDate(k.printedAt || k.createdAt, "hh:mm aa")}</span>
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-4 font-bold text-gray-600 text-xs">{k.kotNumber}</td>
                                                    {selectedHotelId === 'all' && (
                                                        <td className="px-6 py-4 text-xs font-black text-[#C6A75E] uppercase italic">
                                                            {k.hotel?.name || hotels.find(h => h.id === k.hotelId)?.name || k.hotelName || "N/A"}
                                                        </td>
                                                    )}
                                                    <td className="px-6 py-4">
                                                        <div className="flex flex-col text-xs">
                                                            <span className="font-bold text-gray-700">Table: {k.order?.tableNumber || k.tableNumber || "N/A"}</span>
                                                            {(k.order?.room?.roomNumber || k.room?.roomNumber) && (
                                                                <span className="text-gray-500 font-semibold">Room: {k.order?.room?.roomNumber || k.room?.roomNumber}</span>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-tight">
                                                        {k.order?.stewardName || k.order?.guestName || k.stewardName || "Walk-in"}
                                                    </td>
                                                    <td className="px-6 py-4 text-center">
                                                        <span className="text-[10px] font-black text-gray-400">{k.items?.length || 0} ITEMS</span>
                                                    </td>
                                                    <td className="px-6 py-4 text-right">
                                                        <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-tighter ${k.status === 'CONVERTED' ? 'bg-emerald-100 text-emerald-600' : 'bg-[#F9F5EB] text-[#C6A75E]'}`}>
                                                            {k.status}
                                                        </span>
                                                    </td>
                                                </tr>
                                            ))}
                                            {detailedData.kots.length === 0 && (
                                                <tr>
                                                    <td colSpan={selectedHotelId === 'all' ? 7 : 6} className="px-6 py-20 text-center text-gray-400 italic">No KOTs found.</td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
