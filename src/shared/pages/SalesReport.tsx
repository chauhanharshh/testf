import React, { useState, useEffect, useMemo } from "react";
import { 
    TrendingUp, 
    Calendar, 
    Filter, 
    Download, 
    Search, 
    IndianRupee, 
    UtensilsCrossed, 
    ArrowRight,
    RefreshCw,
    CheckCircle2,
    Clock,
    FileText,
    CreditCard
} from "lucide-react";
import { format, parseISO, isSameDay } from "date-fns";
import { AppLayout } from "../layouts/AppLayout";
import { useAuth } from "../contexts/AuthContext";
import { usePMS } from "../contexts/PMSContext";
import api from "../services/api";

// Safe date formatting helper (moved outside to fix initialization errors)
const safeFormatDate = (dateStr: string | undefined, formatStr: string) => {
    if (!dateStr) return "-";
    try {
        return format(parseISO(dateStr), formatStr);
    } catch (err) {
        console.warn("Invalid date encountered:", dateStr);
        return "-";
    }
};

type ViewMode = "summary" | "detailed";

export default function RestaurantSalesReport() {
    const { user } = useAuth();
    const { hotels } = usePMS();
    


    // Filters
    const [startDate, setStartDate] = useState(format(new Date(), "yyyy-MM-dd"));
    const [endDate, setEndDate] = useState(format(new Date(), "yyyy-MM-dd"));
    const [selectedHotelId, setSelectedHotelId] = useState<string>("all");
    const [viewMode, setViewMode] = useState<ViewMode>("summary");
    const [selectedDate, setSelectedDate] = useState<string | null>(null);
    
    // Data State
    const [loading, setLoading] = useState(false);
    const [kots, setKots] = useState<any[]>([]);
    const [invoices, setInvoices] = useState<any[]>([]);

    // Role Logic: restaurant_admin (all), restaurant_staff (lock to own hotel)
    const isRestrictedRole = user?.role === ("kitchen_staff" as any) || user?.role === "restaurant_staff";
    
    useEffect(() => {
        if (isRestrictedRole && user?.hotelId) {
            setSelectedHotelId(user.hotelId);
        } else if (user?.role === "restaurant_admin") {
            setSelectedHotelId("all");
        }
    }, [user]);

    const handleSearch = async () => {
        setLoading(true);
        try {
            const params: any = {
                hotelId: selectedHotelId,
                startDate,
                endDate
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
    }, [selectedHotelId, startDate, endDate]); // Added startDate/endDate to deps for auto-refresh on picker change

    // Data Aggregation Logic
    const aggregatedData = useMemo(() => {
        const dailyMap: { [date: string]: { 
            date: string, 
            totalKots: number, 
            openKots: number, 
            billedKots: number, 
            totalSales: number, 
            serviceCharge: number,
            rawDate: string 
        } } = {};

        // Process KOTs
        kots.forEach(kot => {
            if (!kot.createdAt) return;
            const dateStr = safeFormatDate(kot.createdAt, "dd-MM-yyyy");
            if (dateStr === "-") return;
            if (!dailyMap[dateStr]) {
                dailyMap[dateStr] = { date: dateStr, totalKots: 0, openKots: 0, billedKots: 0, totalSales: 0, serviceCharge: 0, rawDate: kot.createdAt };
            }
            dailyMap[dateStr].totalKots++;
            if (kot.status === 'OPEN') dailyMap[dateStr].openKots++;
            if (kot.status === 'CONVERTED' || kot.invoiceId) dailyMap[dateStr].billedKots++;
        });

        // Process Invoices
        invoices.forEach(inv => {
            if (!inv.billDate && !inv.invoiceDate && !inv.createdAt) return;
            // Only count 'paid' invoices for Total Sales
            if (inv.status !== 'paid') return;
            
            const dateStr = safeFormatDate(inv.billDate || inv.invoiceDate || inv.createdAt, "dd-MM-yyyy");
            if (dateStr === "-") return;
            if (!dailyMap[dateStr]) {
                dailyMap[dateStr] = { date: dateStr, totalKots: 0, openKots: 0, billedKots: 0, totalSales: 0, serviceCharge: 0, rawDate: inv.billDate || inv.invoiceDate || inv.createdAt };
            }
            dailyMap[dateStr].totalSales += (Number(inv.totalAmount) || 0);
            dailyMap[dateStr].serviceCharge += (Number(inv.serviceCharge) || 0);
        });

        // Convert to sorted array (newest first)
        return Object.values(dailyMap).sort((a, b) => 
            new Date(b.rawDate).getTime() - new Date(a.rawDate).getTime()
        );
    }, [kots, invoices]);

    const grandTotals = useMemo(() => {
        return aggregatedData.reduce((acc, curr) => ({
            totalKots: acc.totalKots + curr.totalKots,
            openKots: acc.openKots + curr.openKots,
            billedKots: acc.billedKots + curr.billedKots,
            totalSales: acc.totalSales + curr.totalSales,
            serviceCharge: acc.serviceCharge + curr.serviceCharge
        }), { totalKots: 0, openKots: 0, billedKots: 0, totalSales: 0, serviceCharge: 0 });
    }, [aggregatedData]);

    const handleExport = () => {
        const csvRows = [
            ["Date", "Total KOTs", "Open KOTs", "Billed KOTs", "Food Item Bill", "Service Charge", "Total Revenue"],
            ...aggregatedData.map(d => [d.date, d.totalKots, d.openKots, d.billedKots, (d.totalSales - d.serviceCharge), d.serviceCharge, d.totalSales]),
            ["TOTAL", grandTotals.totalKots, grandTotals.openKots, grandTotals.billedKots, (grandTotals.totalSales - grandTotals.serviceCharge), grandTotals.serviceCharge, grandTotals.totalSales]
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


    const handleDateClick = (dateStr: string) => {
        setSelectedDate(dateStr);
        setViewMode("detailed");
    };

    // Filtered data for detailed view
    const detailedData = useMemo(() => {
        if (!selectedDate) return { kots: [], invoices: [] };
        return {
            kots: kots.filter(k => safeFormatDate(k.createdAt, "dd-MM-yyyy") === selectedDate),
            invoices: invoices.filter(i => safeFormatDate(i.billDate || i.invoiceDate || i.createdAt, "dd-MM-yyyy") === selectedDate)
        };
    }, [selectedDate, kots, invoices]);

    return (
        <AppLayout title="Restaurant Sales Report">
            <div className="space-y-6 max-w-[1600px] mx-auto p-4 sm:p-6">
                
                {/* Header Section */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 bg-white p-6 rounded-lg shadow-sm border border-gray-100 animate-in fade-in slide-in-from-top-4 duration-500">
                    <div className="flex items-center gap-4">
                        <div className="w-14 h-14 bg-indigo-50 rounded-lg flex items-center justify-center shadow-inner">
                            <TrendingUp className="w-8 h-8 text-indigo-600" />
                        </div>
                        <div>
                            <h2 className="text-3xl font-bold text-gray-900 tracking-tight">
                                {viewMode === 'summary' ? 'Sales Report' : `Details: ${selectedDate}`}
                            </h2>
                            <p className="text-gray-500 text-sm font-semibold tracking-wide uppercase mt-0.5">
                                {viewMode === 'summary' ? 'Performance Summary' : 'Daily Record Drill-down'}
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        {/* Summary/Detailed View Toggle */}
                        <div className="flex p-1 bg-gray-100 rounded-lg">
                            <button 
                                onClick={() => { setViewMode("summary"); setSelectedDate(null); }}
                                className={`px-4 py-2 text-xs font-black uppercase tracking-widest rounded-md transition-all ${viewMode === 'summary' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}
                            >
                                Summary
                            </button>
                            <button 
                                onClick={() => setViewMode("detailed")}
                                className={`px-4 py-2 text-xs font-black uppercase tracking-widest rounded-md transition-all ${viewMode === 'detailed' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}
                            >
                                Detailed
                            </button>
                        </div>

                        <button 
                            onClick={handleExport}
                            className="flex items-center gap-2.5 px-5 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 active:scale-95 transition-all font-bold text-sm shadow-sm"
                        >
                            <Download className="w-4 h-4" />
                            Export Excel
                        </button>
                    </div>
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
                                <Filter className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-indigo-600 w-4 h-4 pointer-events-none transition-colors" />
                                <select
                                    className="w-full pl-11 pr-8 py-3 bg-gray-50 border border-gray-200 rounded-lg focus:bg-white focus:ring-4 focus:ring-indigo-600/10 focus:border-indigo-600 outline-none text-sm cursor-pointer font-bold transition-all appearance-none"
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
                            <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-indigo-600 w-4 h-4 pointer-events-none transition-colors" />
                            <input
                                type="date"
                                className="w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-lg focus:bg-white focus:ring-4 focus:ring-indigo-600/10 focus:border-indigo-600 outline-none text-sm cursor-pointer font-bold transition-all"
                                value={startDate}
                                onChange={(e) => setStartDate(e.target.value)}
                            />
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <label className="text-[10px] uppercase font-black text-gray-400 ml-1 tracking-widest">To Date</label>
                        <div className="relative group">
                            <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-indigo-600 w-4 h-4 pointer-events-none transition-colors" />
                            <input
                                type="date"
                                className="w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-lg focus:bg-white focus:ring-4 focus:ring-indigo-600/10 focus:border-indigo-600 outline-none text-sm cursor-pointer font-bold transition-all"
                                value={endDate}
                                onChange={(e) => setEndDate(e.target.value)}
                            />
                        </div>
                    </div>

                    <div className="flex gap-2">
                        <button
                            onClick={handleSearch}
                            disabled={loading}
                            className="flex-1 h-[48px] flex items-center justify-center gap-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 active:scale-[0.98] transition-all font-bold text-sm shadow-sm disabled:opacity-50"
                        >
                            {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                            Generate Report
                        </button>
                    </div>
                </div>

                {/* Main Content Area */}
                <div className="animate-in fade-in slide-in-from-bottom-2 duration-700">
                    {loading ? (
                        <div className="bg-white rounded-lg border border-gray-100 p-20 flex flex-col items-center justify-center space-y-6">
                            <div className="w-20 h-20 border-8 border-indigo-50 border-t-indigo-600 rounded-full animate-spin shadow-inner" />
                            <p className="text-gray-400 font-bold uppercase tracking-widest text-xs animate-pulse">Aggregating Sales Records...</p>
                        </div>
                    ) : (
                        <>
                            {viewMode === "summary" ? (
                                <div className="bg-white rounded-lg shadow-sm border border-gray-100 overflow-hidden">
                                    <div className="overflow-x-auto">
                                        <table className="w-full border-collapse">
                                            <thead>
                                                <tr className="bg-gray-50 border-b border-gray-100">
                                                    <th className="px-6 py-5 text-left text-[10px] font-black text-gray-400 uppercase tracking-widest">Date</th>
                                                    <th className="px-6 py-5 text-center text-[10px] font-black text-gray-400 uppercase tracking-widest">Total KOTs</th>
                                                    <th className="px-6 py-5 text-center text-[10px] font-black text-gray-400 uppercase tracking-widest">Open KOTs</th>
                                                    <th className="px-6 py-5 text-center text-[10px] font-black text-gray-400 uppercase tracking-widest text-emerald-600">Billed KOTs</th>
                                                    <th className="px-6 py-5 text-right text-[10px] font-black text-gray-400 uppercase tracking-widest">Food Item Bill</th>
                                                    <th className="px-6 py-5 text-right text-[10px] font-black text-gray-400 uppercase tracking-widest">Service Charge</th>
                                                    <th className="px-6 py-5 text-right text-[10px] font-black text-gray-400 uppercase tracking-widest text-indigo-600">Total Revenue</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-gray-50">
                                                {aggregatedData.map((row, idx) => {
                                                    const isToday = isSameDay(parseISO(row.rawDate), new Date());
                                                    return (
                                                        <tr 
                                                            key={idx} 
                                                            className={`group transition-all hover:bg-indigo-50/30 ${isToday ? 'bg-indigo-50/20' : ''}`}
                                                        >
                                                            <td className="px-6 py-5">
                                                                <button 
                                                                    onClick={() => handleDateClick(row.date)}
                                                                    className="flex items-center gap-2.5 font-bold text-gray-900 group-hover:text-indigo-600 transition-colors"
                                                                >
                                                                    <Calendar className="w-4 h-4 text-indigo-600" />
                                                                    {row.date}
                                                                    <ArrowRight className="w-3 h-3 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all text-indigo-600" />
                                                                </button>
                                                            </td>
                                                            <td className="px-6 py-5 text-center font-bold text-gray-600">{row.totalKots}</td>
                                                            <td className="px-6 py-5 text-center">
                                                                <span className={`px-2.5 py-1 rounded-full text-[11px] font-black uppercase ${row.openKots > 0 ? 'bg-indigo-100 text-indigo-700' : 'bg-gray-100 text-gray-400'}`}>
                                                                    {row.openKots}
                                                                </span>
                                                            </td>
                                                            <td className="px-6 py-5 text-center font-bold text-emerald-600">{row.billedKots}</td>
                                                            <td className="px-6 py-5 text-right font-bold text-gray-600">
                                                                <span className="text-gray-400 mr-0.5 text-xs">₹</span>
                                                                {(row.totalSales - row.serviceCharge).toLocaleString('en-IN')}
                                                            </td>
                                                            <td className="px-6 py-5 text-right font-bold text-gray-400">
                                                                <span className="text-gray-300 mr-0.5 text-xs">₹</span>
                                                                {row.serviceCharge.toLocaleString('en-IN')}
                                                            </td>
                                                            <td className="px-6 py-5 text-right font-black text-gray-900">
                                                                <span className="text-indigo-600 mr-0.5 text-xs">₹</span>
                                                                {row.totalSales.toLocaleString('en-IN')}
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                                {aggregatedData.length === 0 && (
                                                    <tr>
                                                        <td colSpan={5} className="px-6 py-20 text-center text-gray-400 italic">
                                                            No records found for the selected range.
                                                        </td>
                                                    </tr>
                                                )}
                                            </tbody>
                                            {aggregatedData.length > 0 && (
                                             <tfoot>
                                                 <tr className="bg-gray-50 border-t border-gray-200">
                                                     <td className="px-6 py-5 font-bold uppercase tracking-widest text-[11px] text-gray-500">Grand Total</td>
                                                     <td className="px-6 py-5 text-center font-bold text-lg text-gray-700">{grandTotals.totalKots}</td>
                                                     <td className="px-6 py-5 text-center font-bold text-lg text-indigo-400">{grandTotals.openKots}</td>
                                                     <td className="px-6 py-5 text-center font-bold text-lg text-emerald-600">{grandTotals.billedKots}</td>
                                                     <td className="px-6 py-5 text-right font-bold text-lg text-gray-600">
                                                         <span className="text-gray-400 mr-1.5 font-bold">₹</span>
                                                         {(grandTotals.totalSales - grandTotals.serviceCharge).toLocaleString('en-IN')}
                                                     </td>
                                                     <td className="px-6 py-5 text-right font-bold text-lg text-gray-400">
                                                         <span className="text-gray-400 mr-1.5 font-bold">₹</span>
                                                         {grandTotals.serviceCharge.toLocaleString('en-IN')}
                                                     </td>
                                                     <td className="px-6 py-5 text-right font-black text-xl text-indigo-600">
                                                         <span className="text-indigo-400 mr-1.5 font-bold">₹</span>
                                                         {grandTotals.totalSales.toLocaleString('en-IN')}
                                                     </td>
                                                 </tr>
                                             </tfoot>
                                            )}
                                        </table>
                                    </div>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                    {/* KOT Detailed List */}
                                    <div className="bg-white rounded-lg shadow-sm border border-gray-100 overflow-hidden">
                                        <div className="p-6 border-b border-gray-50 flex items-center justify-between">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 bg-indigo-50 rounded-lg flex items-center justify-center text-indigo-600">
                                                    <UtensilsCrossed className="w-5 h-5" />
                                                </div>
                                                <h3 className="font-black text-gray-900 uppercase tracking-wide text-sm">Detailed KOTs</h3>
                                            </div>
                                            <span className="bg-indigo-100 text-indigo-700 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest">
                                                {detailedData.kots.length} KOTs
                                            </span>
                                        </div>
                                        <div className="divide-y divide-gray-50 max-h-[600px] overflow-y-auto">
                                            {detailedData.kots.map((k, idx) => (
                                                <div key={idx} className="p-4 hover:bg-gray-50 transition-colors">
                                                    <div className="flex justify-between items-start mb-2">
                                                        <div className="font-bold text-gray-900 flex items-center gap-2">
                                                            <div className="w-2 h-2 rounded-full bg-indigo-600" />
                                                            KOT #{k.kotNumber || '-'}
                                                        </div>
                                                        <span className={`px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-tighter ${k.status === 'CONVERTED' ? 'bg-emerald-100 text-emerald-600' : 'bg-indigo-100 text-indigo-600'}`}>
                                                            {k.status}
                                                        </span>
                                                    </div>
                                                    <div className="grid grid-cols-2 gap-2 text-[11px] text-gray-500 mb-1">
                                                        <div className="flex items-center gap-1.5 font-semibold">
                                                            <Clock className="w-3.5 h-3.5" />
                                                            {safeFormatDate(k.createdAt, "hh:mm aa")}
                                                        </div>
                                                        <div className="flex items-center gap-1.5 font-semibold">
                                                            <UtensilsCrossed className="w-3.5 h-3.5" />
                                                            {k.tableNumber ? `Table ${k.tableNumber}` : `Room ${k.room?.roomNumber || '-'}`}
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                            {detailedData.kots.length === 0 && (
                                                <div className="p-20 text-center text-gray-400 italic font-medium">No KOTs for this day.</div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Invoice Detailed List */}
                                    <div className="bg-white rounded-lg shadow-sm border border-gray-100 overflow-hidden">
                                        <div className="p-6 border-b border-gray-50 flex items-center justify-between">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 bg-emerald-50 rounded-lg flex items-center justify-center text-emerald-600">
                                                    <FileText className="w-5 h-5" />
                                                </div>
                                                <h3 className="font-black text-gray-900 uppercase tracking-wide text-sm">Detailed Invoices</h3>
                                            </div>
                                            <span className="bg-emerald-100 text-emerald-700 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest">
                                                {detailedData.invoices.length} Bills
                                            </span>
                                        </div>
                                        <div className="divide-y divide-gray-50 max-h-[600px] overflow-y-auto">
                                            {detailedData.invoices.map((inv, idx) => (
                                                <div key={idx} className="p-4 hover:bg-gray-50 transition-colors">
                                                    <div className="flex justify-between items-start mb-2">
                                                        <div className="font-bold text-gray-900 flex items-center gap-2">
                                                            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                                                            INV #{inv.invoiceNumber || '-'}
                                                        </div>
                                                        <div className="text-lg font-black text-gray-900">
                                                            <span className="text-indigo-600 text-xs font-bold mr-0.5">₹</span>
                                                            {(Number(inv.totalAmount) || 0).toLocaleString('en-IN')}
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center justify-between">
                                                        <div className="text-[11px] text-gray-500 flex items-center gap-1.5 font-semibold uppercase tracking-tight">
                                                            <CreditCard className="w-3.5 h-3.5" />
                                                            {inv.status} • {inv.paymentMethod || 'Credit'}
                                                        </div>
                                                        <div className="text-[10px] text-gray-400 font-semibold">{safeFormatDate(inv.createdAt, "hh:mm aa")}</div>
                                                    </div>
                                                </div>
                                            ))}
                                            {detailedData.invoices.length === 0 && (
                                                <div className="p-20 text-center text-gray-400 italic font-medium">No Invoices for this day.</div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
