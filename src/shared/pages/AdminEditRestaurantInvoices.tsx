import { useState, useEffect, useCallback } from "react";
import { AppLayout } from "../layouts/AppLayout";
import { useAuth } from "../contexts/AuthContext";
import { usePMS } from "../contexts/PMSContext";
import api from "../services/api";
import { useNavigate } from "react-router";
import {
    Search,
    Filter,
    Calendar,
    Edit3,
    Trash2,
    RefreshCw,
    X,
    CheckCircle,
    XCircle,
    Clock,
    Receipt,
    User,
    Table as TableIcon,
    AlertCircle
} from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";

export default function AdminEditRestaurantInvoices() {
    const { user } = useAuth();
    const { hotels } = usePMS();
    const navigate = useNavigate();

    const [invoices, setInvoices] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [isDeleting, setIsDeleting] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedHotelFilter, setSelectedHotelFilter] = useState("all");
    const [statusFilter, setStatusFilter] = useState("all");
    const [startDate, setStartDate] = useState(() => {
        const d = new Date();
        d.setMonth(d.getMonth() - 1); // Default to last 1 month
        return d.toISOString().split('T')[0];
    });
    const [endDate, setEndDate] = useState(format(new Date(), "yyyy-MM-dd"));

    const GOLD = "#C6A75E";
    const DARKGOLD = "#A8832D";

    const fetchInvoices = useCallback(async () => {
        try {
            setLoading(true);
            const params: any = {
                startDate,
                endDate,
                adminId: user?.hotel?.adminId || (user as any)?.adminId
            };

            if (selectedHotelFilter !== "all") {
                params.hotelId = selectedHotelFilter;
            }

            const res = await api.get("/restaurant/invoices", { params });
            // Sort by date descending
            const sorted = (res.data.data || []).sort((a: any, b: any) => 
                new Date(b.billDate || b.createdAt).getTime() - new Date(a.billDate || a.createdAt).getTime()
            );
            setInvoices(sorted);
        } catch (err) {
            console.error("Failed to fetch invoices:", err);
            toast.error("Failed to load invoices");
        } finally {
            setLoading(false);
        }
    }, [user, selectedHotelFilter, startDate, endDate]);

    useEffect(() => {
        fetchInvoices();
    }, [fetchInvoices]);

    const handleDelete = async (invoice: any) => {
        if (!window.confirm(`Are you sure you want to PERMANENTLY delete Invoice ${invoice.invoiceNumber}? This will also delete the associated Order and KOTs and reset the table/room status. This action CANNOT be undone.`)) {
            return;
        }

        setIsDeleting(invoice.id);
        try {
            await api.delete(`/restaurant/invoices/${invoice.id}`, { 
                params: { hotelId: invoice.hotelId } 
            });
            toast.success("Invoice deleted successfully");
            fetchInvoices();
        } catch (err) {
            console.error("Deletion failed:", err);
            toast.error("Failed to delete invoice");
        } finally {
            setIsDeleting(null);
        }
    };

    const filteredInvoices = invoices.filter((inv) => {
        const query = searchQuery.toLowerCase().trim();
        const matchesSearch =
            !query ||
            String(inv.invoiceNumber || "").toLowerCase().includes(query) ||
            String(inv.guestName || inv.restaurantOrder?.guestName || "").toLowerCase().includes(query) ||
            String(inv.restaurantOrder?.stewardName || "").toLowerCase().includes(query) ||
            String(inv.restaurantOrder?.tableNumber || "").toLowerCase().includes(query) ||
            String(inv.restaurantOrder?.room?.roomNumber || "").toLowerCase().includes(query);
        
        const matchesStatus = statusFilter === "all" || inv.status === statusFilter;
        return matchesSearch && matchesStatus;
    });

    const getStatusBadge = (status: string) => {
        switch (status.toLowerCase()) {
            case 'paid':
                return <span className="px-2 py-0.5 bg-emerald-100 text-emerald-700 rounded text-[10px] font-bold uppercase flex items-center gap-1"><CheckCircle className="w-3 h-3" /> PAID</span>;
            case 'cancelled':
                return <span className="px-2 py-0.5 bg-red-100 text-red-700 rounded text-[10px] font-bold uppercase flex items-center gap-1"><XCircle className="w-3 h-3" /> CANCELLED</span>;
            case 'issued':
                return <span className="px-2 py-0.5 bg-amber-100 text-amber-700 rounded text-[10px] font-bold uppercase flex items-center gap-1"><Clock className="w-3 h-3" /> ISSUED</span>;
            default:
                return <span className="px-2 py-0.5 bg-gray-100 text-gray-700 rounded text-[10px] font-bold uppercase flex items-center gap-1">{status}</span>;
        }
    };

    return (
        <AppLayout title="Admin: Restaurant Invoice Management">
            <div className="space-y-6 max-w-7xl mx-auto">
                {/* Admin Alert */}
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-amber-600 mt-0.5 shrink-0" />
                    <div>
                        <h4 className="text-sm font-bold text-amber-900">Admin Control Panel</h4>
                        <p className="text-xs text-amber-700 mt-0.5">
                            Use this page to edit or delete any generated restaurant invoice. Deleting an invoice will permanently remove it and all associated KOTs, and reset the table/room status to vacant.
                        </p>
                    </div>
                </div>

                {/* Management Toolbar */}
                <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 space-y-4">
                    <div className="flex flex-col md:flex-row gap-4 items-center">
                        <div className="relative flex-1 w-full">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                            <input
                                type="text"
                                placeholder="Search by Invoice #, Guest, Table, Room..."
                                className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none text-sm"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                        </div>

                        <div className="flex items-center gap-2 w-full md:w-auto">
                            <select
                                className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none text-sm cursor-pointer min-w-[140px]"
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value)}
                            >
                                <option value="all">All Status</option>
                                <option value="paid">Paid Only</option>
                                <option value="issued">Issued Only</option>
                                <option value="cancelled">Cancelled Only</option>
                            </select>

                            <select
                                className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none text-sm cursor-pointer min-w-[140px]"
                                value={selectedHotelFilter}
                                onChange={(e) => setSelectedHotelFilter(e.target.value)}
                            >
                                <option value="all">All Hotels</option>
                                {hotels.map(h => (
                                    <option key={h.id} value={h.id}>{h.name}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-4 items-center justify-between pt-2 border-t border-gray-50">
                        <div className="flex items-center gap-4 w-full sm:w-auto">
                            <div className="flex items-center gap-2 bg-gray-50 px-3 py-2 rounded-lg border border-gray-100">
                                <Calendar className="w-4 h-4 text-gray-400" />
                                <input
                                    type="date"
                                    className="bg-transparent text-xs font-medium outline-none"
                                    value={startDate}
                                    onChange={(e) => setStartDate(e.target.value)}
                                />
                                <span className="text-gray-300 text-xs">to</span>
                                <input
                                    type="date"
                                    className="bg-transparent text-xs font-medium outline-none"
                                    value={endDate}
                                    onChange={(e) => setEndDate(e.target.value)}
                                />
                            </div>
                        </div>

                        <button
                            onClick={fetchInvoices}
                            className="flex items-center gap-2 px-4 py-2 text-gray-600 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-all text-sm font-medium"
                        >
                            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                            Refresh Records
                        </button>
                    </div>
                </div>

                {/* Records Table */}
                <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-gray-50 border-b border-gray-100">
                                    <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-widest">Bill Details</th>
                                    <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-widest">Source / Hotel</th>
                                    <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-widest">Customer / Table</th>
                                    <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-widest">Amount</th>
                                    <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-widest">Status</th>
                                    <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-widest text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {loading ? (
                                    <tr>
                                        <td colSpan={6} className="px-6 py-20 text-center">
                                            <div className="flex flex-col items-center gap-2">
                                                <div className="w-8 h-8 border-4 border-[#C6A75E] border-t-transparent rounded-full animate-spin"></div>
                                                <p className="text-sm text-gray-400">Fetching records...</p>
                                            </div>
                                        </td>
                                    </tr>
                                ) : filteredInvoices.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="px-6 py-20 text-center">
                                            <p className="text-sm text-gray-400">No records found matching your filters.</p>
                                        </td>
                                    </tr>
                                ) : (
                                    filteredInvoices.map((inv) => (
                                        <tr key={inv.id} className="hover:bg-gray-50/50 transition-colors">
                                            <td className="px-6 py-4">
                                                <div className="flex flex-col">
                                                    <span className="font-bold text-gray-900 flex items-center gap-2">
                                                        <Receipt className="w-3.5 h-3.5 text-amber-500" />
                                                        {inv.invoiceNumber}
                                                    </span>
                                                    <span className="text-[10px] text-gray-400 font-mono mt-0.5">
                                                        {format(new Date(inv.billDate || inv.createdAt), "dd MMM yyyy, hh:mm a")}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex flex-col">
                                                    <span className="text-xs font-bold text-gray-700">{inv.hotel?.name || "N/A"}</span>
                                                    <span className="text-[10px] text-gray-400 uppercase tracking-widest">{inv.source || "POS"}</span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex flex-col">
                                                    <span className="text-xs font-bold text-gray-800 flex items-center gap-1.5">
                                                        <User className="w-3 h-3" />
                                                        {inv.guestName || inv.restaurantOrder?.guestName || "Walk-in"}
                                                    </span>
                                                    <span className="text-[10px] text-gray-500 flex items-center gap-1.5 mt-0.5">
                                                        <TableIcon className="w-3 h-3" />
                                                        Table {inv.restaurantOrder?.tableNumber || "N/A"}
                                                        {inv.restaurantOrder?.room?.roomNumber && ` • Room ${inv.restaurantOrder.room.roomNumber}`}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className="font-black text-gray-900 text-sm">₹{Number(inv.totalAmount).toLocaleString()}</span>
                                            </td>
                                            <td className="px-6 py-4">
                                                {getStatusBadge(inv.status)}
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-2 justify-end">
                                                    <button
                                                        onClick={() => navigate(`/admin/restaurant/invoices/${inv.id}/edit`)}
                                                        className="p-2 text-amber-600 hover:bg-amber-50 rounded-lg border border-amber-100 shadow-sm transition-all"
                                                        title="Edit Invoice"
                                                    >
                                                        <Edit3 className="w-4 h-4" />
                                                    </button>
                                                    <button
                                                        onClick={() => handleDelete(inv)}
                                                        disabled={isDeleting === inv.id}
                                                        className="p-2 text-red-600 hover:bg-red-50 rounded-lg border border-red-100 shadow-sm transition-all disabled:opacity-50"
                                                        title="Delete Invoice"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                    {filteredInvoices.length > 0 && !loading && (
                        <div className="px-6 py-3 bg-gray-50 border-t border-gray-100 text-[10px] text-gray-400 font-bold uppercase tracking-widest text-right">
                            Total Records: {filteredInvoices.length}
                        </div>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
