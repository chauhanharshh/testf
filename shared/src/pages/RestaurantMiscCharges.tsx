import { useState, useEffect, useCallback } from "react";
import { AppLayout } from "../layouts/AppLayout";
import { useAuth } from "../contexts/AuthContext";
import api from "../services/api";
import { 
    Tag, 
    Search, 
    Plus, 
    History, 
    Table as TableIcon, 
    BedDouble, 
    Clock, 
    CheckCircle2, 
    AlertCircle,
    Loader2,
    IndianRupee,
    ChevronRight,
    Filter
} from "lucide-react";
import { format } from "date-fns";

export function RestaurantMiscCharges() {
    const { user } = useAuth();
    const [orders, setOrders] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedOrder, setSelectedOrder] = useState<any>(null);
    const [amount, setAmount] = useState("");
    const [description, setDescription] = useState("");
    const [successMsg, setSuccessMsg] = useState("");
    const [errorMsg, setErrorMsg] = useState("");

    const GOLD = "#C6A75E";
    const LIGHT_GOLD = "#F9F5EB";

    const fetchActiveOrders = useCallback(async () => {
        try {
            setLoading(true);
            // Fetch orders that are not yet billed or cancelled
            const res = await api.get("/restaurant/orders", {
                params: {
                    hotelId: user?.hotelId,
                    status: "pending,kot_printed,served"
                }
            });
            setOrders(res.data.data || []);
        } catch (err) {
            console.error("Failed to fetch active orders:", err);
        } finally {
            setLoading(false);
        }
    }, [user?.hotelId]);

    useEffect(() => {
        fetchActiveOrders();
    }, [fetchActiveOrders]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedOrder || !amount || !description) return;

        setSubmitting(true);
        setErrorMsg("");
        setSuccessMsg("");

        try {
            const miscCharge = parseFloat(amount);
            if (isNaN(miscCharge) || miscCharge < 0) {
                throw new Error("Invalid amount");
            }

            // Update the order with the misc charge
            await api.put(`/restaurant/orders/${selectedOrder.id}`, {
                miscCharge: (selectedOrder.miscCharge || 0) + miscCharge,
                miscDescription: selectedOrder.miscDescription 
                    ? `${selectedOrder.miscDescription}, ${description}` 
                    : description,
                hotelId: user?.hotelId
            });

            setSuccessMsg(`Successfully added ₹${amount} to ${selectedOrder.tableNumber ? 'Table ' + selectedOrder.tableNumber : 'Room ' + (selectedOrder.room?.roomNumber || 'N/A')}`);
            setAmount("");
            setDescription("");
            setSelectedOrder(null);
            fetchActiveOrders();
        } catch (err: any) {
            setErrorMsg(err.message || "Failed to add charge");
        } finally {
            setSubmitting(false);
        }
    };

    const filteredOrders = orders.filter(o => {
        // Condition: Must have at least one OPEN KOT
        const hasOpenKOT = o.kots?.some((k: any) => k.status === 'OPEN');
        if (!hasOpenKOT) return false;

        const query = searchQuery.toLowerCase();
        return (
            (o.tableNumber?.toLowerCase().includes(query)) ||
            (o.room?.roomNumber?.toLowerCase().includes(query)) ||
            (o.orderNumber?.toLowerCase().includes(query)) ||
            (o.guestName?.toLowerCase().includes(query))
        );
    });

    return (
        <AppLayout title="Restaurant Misc. Charges">
            <div className="max-w-7xl mx-auto p-4 md:p-6 space-y-6">
                {/* Header Section */}
                <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <div className="p-3 rounded-xl" style={{ backgroundColor: LIGHT_GOLD }}>
                            <Tag className="w-6 h-6" style={{ color: GOLD }} />
                        </div>
                        <div>
                            <h1 className="text-xl font-bold text-gray-900">Miscellaneous Charges</h1>
                            <p className="text-sm text-gray-500">Add non-taxable charges (breakages, extra services) to active restaurant orders.</p>
                        </div>
                    </div>
                    <div className="flex gap-4">
                        <div className="text-right">
                            <p className="text-xs text-gray-400 uppercase font-bold tracking-wider">Active Orders</p>
                            <p className="text-2xl font-black" style={{ color: GOLD }}>{filteredOrders.length}</p>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Left: Orders List */}
                    <div className="lg:col-span-2 space-y-4">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                            <input
                                type="text"
                                placeholder="Search Table, Room, or Order No..."
                                className="w-full pl-10 pr-4 py-2.5 rounded-xl border-gray-200 focus:ring-1 focus:ring-[#C6A75E] focus:border-[#C6A75E] transition-all text-sm"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                        </div>

                        {loading ? (
                            <div className="flex flex-col items-center justify-center p-20 bg-white rounded-2xl border border-dashed border-gray-200">
                                <Loader2 className="w-8 h-8 animate-spin text-[#C6A75E] mb-2" />
                                <p className="text-sm text-gray-500">Loading active orders...</p>
                            </div>
                        ) : filteredOrders.length === 0 ? (
                            <div className="flex flex-col items-center justify-center p-20 bg-white rounded-2xl border border-dashed border-gray-200">
                                <AlertCircle className="w-8 h-8 text-gray-300 mb-2" />
                                <p className="text-sm text-gray-500">No active restaurant orders found.</p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {filteredOrders.map((order) => (
                                    <button
                                        key={order.id}
                                        onClick={() => setSelectedOrder(order)}
                                        className={`flex flex-col p-4 rounded-2xl border transition-all text-left ${
                                            selectedOrder?.id === order.id 
                                                ? "bg-[#F9F5EB] border-[#C6A75E] shadow-sm" 
                                                : "bg-white border-gray-100 hover:border-[#C6A75E] hover:shadow-md"
                                        }`}
                                    >
                                        <div className="flex items-start justify-between w-full mb-3">
                                            <div className="flex items-center gap-3">
                                                <div className={`p-2 rounded-lg ${selectedOrder?.id === order.id ? 'bg-white' : 'bg-gray-50'}`}>
                                                    {order.roomId ? (
                                                        <BedDouble className="w-4 h-4 text-gray-600" />
                                                    ) : (
                                                        <TableIcon className="w-4 h-4 text-gray-600" />
                                                    )}
                                                </div>
                                                <div>
                                                    <p className="font-bold text-gray-900">
                                                        {order.roomId ? `Room ${order.room?.roomNumber}` : `Table ${order.tableNumber}`}
                                                    </p>
                                                    <p className="text-[10px] text-gray-400 font-mono">{order.orderNumber}</p>
                                                </div>
                                            </div>
                                            <div className="text-right">
                                                <p className="text-xs font-bold text-[#C6A75E]">₹{Number(order.totalAmount).toLocaleString()}</p>
                                                <span className="text-[10px] bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full capitalize">
                                                    {order.status.replace("_", " ")}
                                                </span>
                                            </div>
                                        </div>
                                        
                                        <div className="mt-auto pt-3 border-t border-gray-50 flex items-center justify-between">
                                            <div className="flex items-center text-[11px] text-gray-400 gap-1">
                                                <Clock className="w-3 h-3" />
                                                {format(new Date(order.createdAt), "hh:mm a")}
                                            </div>
                                            {order.miscCharge > 0 && (
                                                <div className="flex items-center gap-1 text-[11px] text-orange-600 font-bold">
                                                    <Tag className="w-3 h-3" />
                                                    +₹{Number(order.miscCharge)}
                                                </div>
                                            )}
                                        </div>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Right: Entry Form */}
                    <div className="space-y-6">
                        <div className="bg-white rounded-2xl p-6 shadow-xl border border-gray-100 sticky top-6">
                            <h2 className="text-lg font-bold text-gray-900 mb-6 flex items-center gap-2">
                                <Plus className="w-5 h-5 text-[#C6A75E]" />
                                Add Misc. Charge
                            </h2>

                            {selectedOrder ? (
                                <form onSubmit={handleSubmit} className="space-y-4">
                                    <div className="p-4 rounded-xl bg-gray-50 border border-gray-100 mb-6">
                                        <p className="text-[10px] uppercase font-bold text-gray-400 mb-1">Selected Order</p>
                                        <p className="font-bold text-gray-900">
                                            {selectedOrder.roomId ? `Room ${selectedOrder.room?.roomNumber}` : `Table ${selectedOrder.tableNumber}`}
                                        </p>
                                        <p className="text-xs text-gray-500">{selectedOrder.guestName || "Walk-in Guest"}</p>
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-sm font-bold text-gray-700">Amount (₹)</label>
                                        <div className="relative">
                                            <IndianRupee className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                                            <input
                                                type="number"
                                                required
                                                placeholder="0.00"
                                                className="w-full pl-10 pr-4 py-2.5 rounded-xl border-gray-200 focus:ring-1 focus:ring-[#C6A75E] focus:border-[#C6A75E] transition-all"
                                                value={amount}
                                                onChange={(e) => setAmount(e.target.value)}
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-sm font-bold text-gray-700">Description</label>
                                        <textarea
                                            required
                                            rows={3}
                                            placeholder="e.g., Glass breakage, Extra laundry, Special setup..."
                                            className="w-full px-4 py-2.5 rounded-xl border-gray-200 focus:ring-1 focus:ring-[#C6A75E] focus:border-[#C6A75E] transition-all text-sm"
                                            value={description}
                                            onChange={(e) => setDescription(e.target.value)}
                                        />
                                    </div>

                                    {errorMsg && (
                                        <div className="p-3 rounded-lg bg-red-50 text-red-600 text-xs flex items-center gap-2">
                                            <AlertCircle className="w-4 h-4" />
                                            {errorMsg}
                                        </div>
                                    )}

                                    <button
                                        type="submit"
                                        disabled={submitting}
                                        className="w-full py-3 rounded-xl bg-[#C6A75E] hover:bg-[#A8832D] text-white font-bold transition-all flex items-center justify-center gap-2 shadow-lg shadow-[#C6A75E]/20"
                                    >
                                        {submitting ? (
                                            <Loader2 className="w-5 h-5 animate-spin" />
                                        ) : (
                                            <>
                                                <Plus className="w-5 h-5" />
                                                Add Charge
                                            </>
                                        )}
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => setSelectedOrder(null)}
                                        className="w-full py-2 text-sm text-gray-400 hover:text-gray-600 transition-colors"
                                    >
                                        Cancel
                                    </button>
                                </form>
                            ) : (
                                <div className="flex flex-col items-center justify-center py-20 text-center">
                                    <div className="w-16 h-16 rounded-full bg-gray-50 flex items-center justify-center mb-4">
                                        <ChevronRight className="w-8 h-8 text-gray-200" />
                                    </div>
                                    <p className="text-sm text-gray-400">Select an order from the list to add a miscellaneous charge.</p>
                                </div>
                            )}

                            {successMsg && (
                                <div className="mt-4 p-3 rounded-lg bg-green-50 text-green-600 text-xs flex items-center gap-2 animate-in fade-in slide-in-from-top-4">
                                    <CheckCircle2 className="w-4 h-4" />
                                    {successMsg}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}

export default RestaurantMiscCharges;
