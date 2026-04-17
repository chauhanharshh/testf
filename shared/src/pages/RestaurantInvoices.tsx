import { useState, useEffect, useCallback } from "react";
import { invoke } from "@tauri-apps/api/core";
import { exportToCSV, printTable, formatDateForCSV } from '../utils/tableExport';
import { AppLayout } from "../layouts/AppLayout";
import { usePMS } from "../contexts/PMSContext";
import { handleLogoImageError, resolveBrandName, resolveLogoUrl } from "../utils/branding";
import {
    Search,
    Filter,
    Calendar,
    FileText,
    Printer,
    Edit,
    Eye,
    CheckCircle,
    XCircle,
    Clock,
    MoreVertical,
    ChevronRight,
    CreditCard,
    DollarSign,
    Smartphone,
    X,
    Star,
    RefreshCw,
    Send
} from "lucide-react";
import { format } from "date-fns";
import api from "../services/api";
import { useNavigate } from "react-router";
import { useAuth } from "../contexts/AuthContext";
import { useMediaQuery } from "../hooks/useMediaQuery";

export default function RestaurantInvoices() {
    // 1. Context Hooks First
    const { user } = useAuth();
    const { payRestaurantInvoice, hotels } = usePMS();
    const { isLoading: pmsLoading } = usePMS();
    const navigate = useNavigate();
    const isMobile = useMediaQuery("(max-width: 1024px)");

    // 2. State Declarations that depend on Context
    const [selectedHotelFilter, setSelectedHotelFilter] = useState(
        user?.role === "restaurant_staff" ? user?.hotelId || "" : "all"
    );

    // 3. Other State
    const [invoices, setInvoices] = useState<any[]>([]);
    const [stats, setStats] = useState<any>({ totalBills: 0, collected: 0, pending: 0, cancelled: 0 });
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [startDate, setStartDate] = useState(() => {
        const d = new Date('2024-04-01'); // Fixed: Default to start of FY to capture old imported records
        return d.toISOString().split('T')[0];
    });
    const [endDate, setEndDate] = useState(format(new Date(), "yyyy-MM-dd"));
    const [showPayModal, setShowPayModal] = useState<any>(null);
    const [showPayAllModal, setShowPayAllModal] = useState(false);
    const [showPreviewModal, setShowPreviewModal] = useState(false);
    const [invoiceToPreview, setInvoiceToPreview] = useState<any>(null);
    const [paymentMethod, setPaymentMethod] = useState("cash");
    const [isPaying, setIsPaying] = useState(false);
    const [isPrinting, setIsPrinting] = useState(false);
    const [isDeleting, setIsDeleting] = useState<string | null>(null);

    // Native Printer Settings (Shared with POS)
    const BILL_PRINTER_KEY = "preferred_bill_printer";
    const [selectedBillPrinter, setSelectedBillPrinter] = useState<string>(() => {
        try { return localStorage.getItem(BILL_PRINTER_KEY) || ""; } catch { return ""; }
    });

    const invoicesPath = user?.role === "admin" ? "/admin/restaurant/invoices" : "/hotel/restaurant/invoices";
    const GOLD = "var(--accent-color, #C6A75E)";
    const DARKGOLD = "var(--primary, #A8832D)";
    const RECEIPT_DASH = "- ".repeat(21).trim();

    const fetchInvoices = useCallback(async () => {
        try {
            setLoading(true);
            const adminId = user?.hotel?.adminId || (user as any)?.adminId;
            const params: any = {};
            if (adminId) params.adminId = adminId;

            if (selectedHotelFilter && selectedHotelFilter !== "all") {
                params.hotelId = selectedHotelFilter;
            }

            if (startDate) params.startDate = startDate;
            if (endDate) params.endDate = endDate;

            // Parallel fetch for invoices and stats
            const [invoicesRes, statsRes] = await Promise.all([
                api.get("/restaurant/invoices", { params }),
                api.get("/restaurant/invoices/stats", { params })
            ]);

            setInvoices(invoicesRes.data.data || []);
            setStats(statsRes.data.data || { totalBills: 0, collected: 0, pending: 0, cancelled: 0 });
        } catch (err) {
            console.error("Failed to fetch restaurant invoices:", err);
            setInvoices([]);
        } finally {
            setLoading(false);
        }
    }, [user, selectedHotelFilter, startDate, endDate]);

    useEffect(() => {
        fetchInvoices();
    }, [fetchInvoices, statusFilter]);

    useEffect(() => {
        const handleInvoiceGenerated = () => {
            fetchInvoices();
        };

        window.addEventListener("restaurant:invoice-generated", handleInvoiceGenerated as EventListener);
        return () => {
            window.removeEventListener("restaurant:invoice-generated", handleInvoiceGenerated as EventListener);
        };
    }, [fetchInvoices]);

    useEffect(() => {
        const handleAfterPrint = () => setIsPrinting(false);
        window.addEventListener("afterprint", handleAfterPrint);
        return () => window.removeEventListener("afterprint", handleAfterPrint);
    }, []);

    const safeDateSearchText = (value?: string) => {
        const raw = String(value || "").toLowerCase();
        const dt = value ? new Date(value) : null;
        if (!dt || Number.isNaN(dt.getTime())) return raw;
        const dd = String(dt.getDate()).padStart(2, "0");
        const mm = String(dt.getMonth() + 1).padStart(2, "0");
        const yyyy = String(dt.getFullYear());
        return `${raw} ${dd}-${mm}-${yyyy} ${dd}/${mm}/${yyyy}`;
    };

    const filteredInvoices = invoices.filter((inv) => {
        const query = searchQuery.toLowerCase().trim();
        const matchesSearch =
            !query ||
            String(inv?.guestName || inv?.restaurantOrder?.guestName || "").toLowerCase().includes(query) ||
            String(inv?.companyName || inv?.restaurantOrder?.companyName || "").toLowerCase().includes(query) ||
            String(inv?.invoiceNumber || "").toLowerCase().includes(query) ||
            String(inv?.billNo || "").toLowerCase().includes(query) ||
            String(inv?.restaurantOrder?.room?.roomNumber || "").toLowerCase().includes(query) ||
            String(inv?.restaurantOrder?.tableNumber || "").toLowerCase().includes(query) ||
            safeDateSearchText(inv?.billDate).includes(query) ||
            safeDateSearchText(inv?.createdAt).includes(query);
        const matchesStatus = statusFilter === "all" || inv.status === statusFilter;
        const matchesHotel = selectedHotelFilter === "all" || String(inv.hotelId) === String(selectedHotelFilter);
        return matchesSearch && matchesStatus && matchesHotel;
    });

    const derivedStats = {
        totalBills: filteredInvoices.length,
        collected: filteredInvoices.filter(inv => inv.status === 'paid').reduce((sum, inv) => sum + (Number(inv.amount) || Number(inv.totalAmount) || 0), 0),
        pending: filteredInvoices.filter(inv => inv.status !== 'paid' && inv.status !== 'cancelled').reduce((sum, inv) => sum + (Number(inv.amount) || Number(inv.totalAmount) || 0), 0),
        cancelled: filteredInvoices.filter(inv => inv.status === 'cancelled').length
    };

    const getStatusStyle = (status: string) => {
        switch (status.toLowerCase()) {
            case "paid":
                return { bg: "#ECFDF5", text: "#059669", icon: <CheckCircle className="w-3 h-3" /> };
            case "cancelled":
                return { bg: "#FEF2F2", text: "#DC2626", icon: <XCircle className="w-3 h-3" /> };
            case "issued":
            case "kot_printed":
                return { bg: "#FFF7ED", text: "#C6A75E", icon: <FileText className="w-3 h-3" /> };
            default:
                return { bg: "#F3F4F6", text: "#6B7280", icon: <Clock className="w-3 h-3" /> };
        }
    };

    const handlePay = async () => {
        if (!showPayModal) return;
        setIsPaying(true);
        try {
            await payRestaurantInvoice(showPayModal.id, paymentMethod, showPayModal.hotelId);
            setShowPayModal(null);
            fetchInvoices();
        } catch (err) {
            console.error("Payment failed:", err);
        } finally {
            setIsPaying(false);
        }
    };

    const handlePayAll = async () => {
        setIsPaying(true);
        try {
            const issuedInvoices = filteredInvoices.filter(inv => inv.status === 'issued');
            for (const inv of issuedInvoices) {
                await payRestaurantInvoice(inv.id, paymentMethod, inv.hotelId);
            }
            setShowPayAllModal(false);
            fetchInvoices();
        } catch (err) {
            console.error("Bulk payment failed:", err);
        } finally {
            setIsPaying(false);
        }
    };

    const handlePrintClick = (invoice: any) => {
        setInvoiceToPreview(invoice);
        setShowPreviewModal(true);
    };

    const handleDeleteInvoice = async (invoiceId: string, hotelId: string) => {
        if (!window.confirm("Are you sure you want to permanently delete this invoice and its associated order? This action cannot be undone.")) return;
        
        setIsDeleting(invoiceId);
        try {
            await api.delete(`/restaurant/invoices/${invoiceId}`, { params: { hotelId } });
            fetchInvoices();
        } catch (err) {
            console.error("Failed to delete invoice:", err);
            alert("Failed to delete invoice. Please try again.");
        } finally {
            setIsDeleting(null);
        }
    };

    const handlePreviewPrint = async () => {
        setIsPrinting(true);
        
        try {
            const inv = invoiceToPreview;
            const selectedHotel = hotels.find(h => h.id === inv.hotelId);
            const subtotal = Number(inv.subtotal || 0);
            
            // Re-calculate or use existing fields
            const data = {
                hotel_name: selectedHotel?.name || "HOTEL RESTAURANT",
                invoice_number: inv.invoiceNumber || "-",
                date: formatReceiptDateTime(inv.billDate || inv.invoiceDate || inv.createdAt),
                table_number: getNonEmptyValue(
                    inv.restaurantOrder?.tableNumber,
                    inv.tableNumber,
                    inv.order?.tableNumber
                ) || "-",
                room_number: inv.restaurantOrder?.room?.roomNumber || null,
                steward: inv.restaurantOrder?.stewardName || "Staff",
                subtotal: subtotal,
                discount: 0,
                misc_charge: Number(inv.miscCharge || 0),
                tax_amount: selectedHotel?.restaurantGstEnabled ? subtotal * 0.05 : 0,
                service_charge: (selectedHotel?.restaurantServiceChargeEnabled ?? true) ? subtotal * 0.10 : 0,
                total_amount: Number(inv.totalAmount || 0),
                items: (inv.restaurantOrder?.orderItems || []).map((item: any) => ({
                    name: item.menuItem?.itemName || "Item",
                    quantity: Number(item.quantity || 0),
                    price: Number(item.price || 0),
                    amount: Number(item.itemTotal || (Number(item.quantity) * Number(item.price)))
                })),
                printer_config: {
                    connection_type: "USB",
                    printer_name: selectedBillPrinter || ""
                }
            };

            const success = await invoke("print_thermal_bill", { data });
            if (success) {
                // success
            } else {
                // Fallback to browser print if native fails
                window.print();
            }
        } catch (err) {
            console.error("Native print failed, falling back to browser:", err);
            window.print();
        } finally {
            setIsPrinting(false);
        }
    };

    const getNonEmptyValue = (...values: any[]) => {
        for (const value of values) {
            if (value === 0) return "0";
            const text = String(value ?? "").trim();
            if (text) return text;
        }
        return "";
    };

    const getShortBillNumber = (invoiceNumber?: string) => {
        const full = String(invoiceNumber || "").trim();
        if (!full) return "-";
        const parts = full.split("-").filter(Boolean);
        if (parts.length === 0) return full;
        const last = parts[parts.length - 1];
        if (/^\d+$/.test(last)) return last;
        if (parts.length >= 2) {
            return `${parts[parts.length - 2]}-${parts[parts.length - 1]}`;
        }
        return full;
    };

    const formatReceiptDateTime = (value?: string) => {
        const timestamp = value || new Date().toISOString();
        const dt = new Date(timestamp);
        if (Number.isNaN(dt.getTime())) return "-";
        const dd = String(dt.getDate()).padStart(2, "0");
        const mm = String(dt.getMonth() + 1).padStart(2, "0");
        const yy = String(dt.getFullYear()).slice(-2);
        const hh = String(dt.getHours()).padStart(2, "0");
        const min = String(dt.getMinutes()).padStart(2, "0");
        const ss = String(dt.getSeconds()).padStart(2, "0");
        return `${dd}-${mm}-${yy} ${hh}:${min}:${ss}`;
    };

    const splitAddressLines = (address?: string) => {
        const chunks = String(address || "")
            .split(",")
            .map((part) => part.trim())
            .filter(Boolean);

        return {
            line1: chunks[0] || "",
            line2: chunks[1] || "",
            cityState: chunks.slice(2).join(", ") || "",
        };
    };

    const formatReceiptItemLine = (itemName: string, qty: number, price: number, amount: number) => {
        const nameLimit = 16;
        const qtyText = String(qty).padStart(4, " ");
        const priceText = price.toFixed(2).padStart(8, " ");
        const amountText = amount.toFixed(2).padStart(8, " ");
        const numbers = ` ${qtyText} ${priceText} ${amountText}`;
        
        // Split itemName into chunks of nameLimit
        const nameChars = String(itemName || "").split("");
        const nameLines: string[] = [];
        let currentLine = "";
        
        nameChars.forEach(char => {
            if (currentLine.length < nameLimit) {
                currentLine += char;
            } else {
                nameLines.push(currentLine);
                currentLine = char;
            }
        });
        if (currentLine) {
            nameLines.push(currentLine.padEnd(nameLimit, " "));
        }
        
        if (nameLines.length === 0) nameLines.push("".padEnd(nameLimit, " "));

        // Build the multi-line result
        return nameLines.map((line, i) => {
            if (i === 0) return `${line} ${numbers}`;
            return line;
        }).join("\n");
    };

    const formatReceiptMetaLine = (label: string, value: string) => {
        return `${label.padEnd(9, " ")} : ${value}`;
    };

    const formatReceiptTotalLine = (label: string, amount: number) => {
        const amountColEnd = 35;
        const valuePart = amount.toFixed(2).padStart(8, " ");
        const combined = `${label} : ${valuePart}`;
        return combined.padStart(amountColEnd, " ");
    };

    const renderThermalReceipt = (inv: any) => {
        const selectedHotel = hotels.find(h => h.id === inv.hotelId);
        const subtotal = Number(inv.subtotal || 0);
        const gst = selectedHotel?.restaurantGstEnabled ? subtotal * 0.05 : 0;
        const serviceCharge = (selectedHotel?.restaurantServiceChargeEnabled ?? true) ? subtotal * 0.10 : 0;
        const miscCharge = Number(inv.miscCharge || 0);
        const netPayable = subtotal + gst + serviceCharge + miscCharge;
        const tableNo = getNonEmptyValue(
            inv.restaurantOrder?.tableNumber,
            inv.tableNumber,
            inv.order?.tableNumber,
            inv.restaurantOrder?.order?.tableNumber,
        ) || "-";
        const roomNo = inv.restaurantOrder?.room?.roomNumber || "";
        const steward = inv.restaurantOrder?.stewardName || "Staff";
        const lines = splitAddressLines(selectedHotel?.address);
        const contactNo = (selectedHotel as any)?.phone || (selectedHotel as any)?.mobile || (selectedHotel as any)?.contactNumber || "-";
        const items = (inv.restaurantOrder?.orderItems || []).map((item: any) => {
            const qty = Number(item.quantity || 0);
            const price = Number(item.price || 0);
            const amount = Number(item.itemTotal || qty * price);
            return {
                itemName: item.menuItem?.itemName || "Item",
                qty,
                price,
                amount,
            };
        });

        return (
            <div
                className="mx-auto bg-white text-black"
                style={{ width: "76mm", fontFamily: "'Courier New', monospace", fontSize: "12px", fontWeight: 700, lineHeight: 1.35 }}
            >
                {/* Added: center align restaurant invoice heading */}
                <div style={{ textAlign: "center" }}>
                    {selectedHotel?.logoUrl && (
                        <div className="flex justify-center mb-2">
                            <img
                                src={resolveLogoUrl(selectedHotel.logoUrl)}
                                alt="Logo"
                                style={{ maxHeight: "50px", width: "auto", objectFit: "contain" }}
                                onError={handleLogoImageError}
                            />
                        </div>
                    )}
                    <div className="font-extrabold text-[18px] leading-tight" style={{ color: selectedHotel?.invoiceHotelNameColor || "#000000", textTransform: "uppercase" }}>{selectedHotel?.name || "HOTEL RESTAURANT"}</div>
                    {/* Removed: custom lines from restaurant invoice as requested */}
                    {lines.line1 && <div className="leading-tight" style={{ color: selectedHotel?.invoiceHeaderColor || "#000000" }}>{lines.line1}</div>}
                    {lines.line2 && <div className="leading-tight" style={{ color: selectedHotel?.invoiceHeaderColor || "#000000" }}>{lines.line2}</div>}
                    {lines.cityState && <div className="leading-tight" style={{ color: selectedHotel?.invoiceHeaderColor || "#000000" }}>{lines.cityState}</div>}
                    <div className="leading-tight" style={{ color: selectedHotel?.invoiceHeaderColor || "#000000" }}>Contact No: {contactNo}</div>
                    {selectedHotel?.restaurantGstEnabled && selectedHotel?.gstNumber && (
                        <div className="leading-tight" style={{ color: selectedHotel?.invoiceHeaderColor || "#000000" }}>GSTIN: {selectedHotel.gstNumber}</div>
                    )}
                    <div className="leading-tight">{RECEIPT_DASH}</div>
                    <div className="font-extrabold leading-tight text-[15px]" style={{ color: selectedHotel?.invoiceHeaderColor || "#000000" }}>TAX INVOICE</div>
                </div>
                <div className="text-center leading-tight">{RECEIPT_DASH}</div>
                <pre className="m-0 whitespace-pre leading-tight">
                    {formatReceiptMetaLine("Bill Date", formatReceiptDateTime(inv.billDate || inv.invoiceDate || inv.createdAt))}
                    {"\n"}{formatReceiptMetaLine("Bill No.", getShortBillNumber(inv.invoiceNumber))}
                    {"\n"}{formatReceiptMetaLine("Table No.", tableNo || "-")}
                    {"\n"}{formatReceiptMetaLine("Room No.", roomNo || "-")}
                    {"\n"}{formatReceiptMetaLine("Steward", steward)}
                </pre>
                <div className="text-center leading-tight">{RECEIPT_DASH}</div>
                <pre className="m-0 whitespace-pre leading-tight">Item             Qty  Price Amount</pre>
                <div className="text-center leading-tight">{RECEIPT_DASH}</div>
                <pre className="m-0 whitespace-pre leading-tight">{items.map((item: any) => formatReceiptItemLine(item.itemName, item.qty, item.price, item.amount)).join("\n")}</pre>
                <div className="text-center leading-tight">{RECEIPT_DASH}</div>
                <pre className="m-0 whitespace-pre leading-tight">
                    {formatReceiptTotalLine("Total Amount", subtotal)}
                    {"\n"}{formatReceiptTotalLine("Gross Amount", subtotal)}
                    {gst > 0 ? `\n${formatReceiptTotalLine("GST (5%)", gst)}` : ""}
                    {serviceCharge > 0 ? `\n${formatReceiptTotalLine("S.C.(10%)", serviceCharge)}` : ""}
                    {Number(inv.miscCharge || 0) > 0 ? `\n${formatReceiptTotalLine("Misc. Charge", Number(inv.miscCharge))}` : ""}
                </pre>
                <div className="text-center leading-tight">{RECEIPT_DASH}</div>
                <div className="text-center font-black text-[18px] leading-tight border-t border-b border-black py-1 my-1">
                    NET PAYABLE : {netPayable.toFixed(2)}
                </div>
                <div className="text-center leading-tight">{RECEIPT_DASH}</div>
                <div className="leading-tight">Cashier : {steward}</div>
                <div className="text-center leading-tight">{RECEIPT_DASH}</div>
                <div className="text-center leading-tight">Thank you for your visit</div>
                <div className="text-center leading-tight">{RECEIPT_DASH}</div>
                <div className="text-center leading-tight">HSN/SAC Code: 996332</div>
            </div>
        );
    };

    const buildThermalReceiptHtml = (inv: any) => {
        const selectedHotel = hotels.find(h => h.id === inv.hotelId);
        const subtotal = Number(inv.subtotal || 0);
        const gst = selectedHotel?.restaurantGstEnabled ? subtotal * 0.05 : 0;
        const serviceCharge = (selectedHotel?.restaurantServiceChargeEnabled ?? true) ? subtotal * 0.10 : 0;
        const miscCharge = Number(inv.miscCharge || 0);
        const netPayable = subtotal + gst + serviceCharge + miscCharge;
        const tableNo = getNonEmptyValue(
            inv.restaurantOrder?.tableNumber,
            inv.tableNumber,
            inv.order?.tableNumber,
            inv.restaurantOrder?.order?.tableNumber,
        ) || "-";
        const roomNo = inv.restaurantOrder?.room?.roomNumber || "";
        const steward = inv.restaurantOrder?.stewardName || "Staff";
        const lines = splitAddressLines(selectedHotel?.address);
        const contactNo = (selectedHotel as any)?.phone || (selectedHotel as any)?.mobile || (selectedHotel as any)?.contactNumber || "-";
        const items = (inv.restaurantOrder?.orderItems || []).map((item: any) => {
            const qty = Number(item.quantity || 0);
            const price = Number(item.price || 0);
            const amount = Number(item.itemTotal || qty * price);
            return formatReceiptItemLine(item.menuItem?.itemName || "Item", qty, price, amount);
        }).join("\n");

        return `
                <html>
                    <head>
                        <title>Invoice ${getShortBillNumber(inv.invoiceNumber)}</title>
                        <style>
                            @page { size: 80mm auto; margin: 2mm; }
                            body {
                                width: 76mm;
                                margin: 0;
                                color: #000;
                                background: #fff;
                                font-family: 'Courier New', monospace;
                                font-size: 12px;
                                line-height: 1.35;
                                font-weight: bold;
                            }
                            .center { text-align: center; }
                            .bold { font-weight: bold; }
                            .big { font-size: 14px; }
                            pre { margin: 0; white-space: pre; font-family: inherit; }
                        </style>
                    </head>
                    <body>
                        <!-- Added: center align restaurant invoice heading -->
                        <div class="center">
                            ${selectedHotel?.logoUrl ? `<div><img src="${resolveLogoUrl(selectedHotel.logoUrl)}" style="max-height: 50px; width: auto; object-fit: contain; margin-bottom: 8px;" alt="Logo" onerror="handleLogoError(this)" /></div>` : ""}
                            <div class="bold big" style="line-height:1.2; color:${selectedHotel?.invoiceHotelNameColor || "#000000"};">${selectedHotel?.name || "HOTEL RESTAURANT"}</div>
                            <!-- Removed: custom lines from restaurant invoice as requested -->
                            ${lines.line1 ? `<div style="line-height:1.2; color:${selectedHotel?.invoiceHeaderColor || "#000000"};">${lines.line1}</div>` : ""}
                            ${lines.line2 ? `<div style="line-height:1.2; color:${selectedHotel?.invoiceHeaderColor || "#000000"};">${lines.line2}</div>` : ""}
                            ${lines.cityState ? `<div style="line-height:1.2; color:${selectedHotel?.invoiceHeaderColor || "#000000"};">${lines.cityState}</div>` : ""}
                            <div style="line-height:1.2; color:${selectedHotel?.invoiceHeaderColor || "#000000"};">Contact No: ${contactNo}</div>
                            ${selectedHotel?.restaurantGstEnabled && selectedHotel?.gstNumber ? `<div style="line-height:1.2; color:${selectedHotel?.invoiceHeaderColor || "#000000"};">GSTIN: ${selectedHotel.gstNumber}</div>` : ""}
                            <div style="line-height:1.2;">${RECEIPT_DASH}</div>
                            <div class="bold" style="line-height:1.2; color:${selectedHotel?.invoiceHeaderColor || "#000000"};">TAX INVOICE</div>
                        </div>
                        <div class="center" style="line-height:1.2;">${RECEIPT_DASH}</div>
                        <pre style="line-height:1.2;">${formatReceiptMetaLine("Bill Date", formatReceiptDateTime(inv.billDate || inv.invoiceDate || inv.createdAt))}
${formatReceiptMetaLine("Bill No.", getShortBillNumber(inv.invoiceNumber))}
${formatReceiptMetaLine("Table No.", tableNo || "-")}
${formatReceiptMetaLine("Room No.", roomNo || "-")}
${formatReceiptMetaLine("Steward", steward)}</pre>
                        <div class="center" style="line-height:1.2;">${RECEIPT_DASH}</div>
                        <pre style="line-height:1.2;">Item             Qty  Price Amount</pre>
                        <div class="center" style="line-height:1.2;">${RECEIPT_DASH}</div>
                        <pre>${items}</pre>
                        <div class="center" style="line-height:1.2;">${RECEIPT_DASH}</div>
                        <pre style="line-height:1.2;">${formatReceiptTotalLine("Total Amount", subtotal)}
${formatReceiptTotalLine("Gross Amount", subtotal)}
${gst > 0 ? formatReceiptTotalLine("GST (5%)", gst) : ""}
${serviceCharge > 0 ? formatReceiptTotalLine("S.C.(10%)", serviceCharge) : ""}
${miscCharge > 0 ? formatReceiptTotalLine("Misc. Charge", miscCharge) : ""}</pre>
                        <div class="center" style="line-height:1.2;">${RECEIPT_DASH}</div>
                        <div class="center bold big" style="line-height:1.2;">NET AMOUNT : ${netPayable.toFixed(2)}</div>
                        <div class="center" style="line-height:1.2;">${RECEIPT_DASH}</div>
                        <div style="line-height:1.2;">Cashier : ${steward}</div>
                        <div class="center" style="line-height:1.2;">${RECEIPT_DASH}</div>
                        <div class="center" style="line-height:1.2;">Thank you for your visit</div>
                        <div class="center" style="line-height:1.2;">${RECEIPT_DASH}</div>
                        <div class="center" style="line-height:1.2;">HSN/SAC Code: 996332</div>
                    </body>
                </html>
                `;
    };

    return (
        <AppLayout title="Restaurant Invoices">
            <div className="space-y-6">
                {/* Stats Summary */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div className="bg-white p-3 sm:p-4 rounded-xl shadow-sm border border-gray-100">
                        <p className="text-gray-500 text-[11px] sm:text-sm uppercase tracking-wider font-semibold">Total Bills</p>
                        <h3 className="text-lg sm:text-2xl font-bold text-gray-900 mt-1">{derivedStats.totalBills}</h3>
                    </div>
                    <div className="bg-white p-3 sm:p-4 rounded-xl shadow-sm border border-gray-100">
                        <p className="text-gray-500 text-[11px] sm:text-sm uppercase tracking-wider font-semibold">Collected</p>
                        <h3 className="text-lg sm:text-2xl font-bold text-emerald-600 mt-1">
                            ₹{derivedStats.collected.toLocaleString('en-IN')}
                        </h3>
                    </div>
                    <div className="bg-white p-3 sm:p-4 rounded-xl shadow-sm border border-gray-100">
                        <p className="text-gray-500 text-[11px] sm:text-sm uppercase tracking-wider font-semibold">Pending</p>
                        <h3 className="text-lg sm:text-2xl font-bold text-amber-600 mt-1">
                            ₹{derivedStats.pending.toLocaleString('en-IN')}
                        </h3>
                    </div>
                    <div className="bg-white p-3 sm:p-4 rounded-xl shadow-sm border border-gray-100">
                        <p className="text-gray-500 text-[11px] sm:text-sm uppercase tracking-wider font-semibold">Cancelled</p>
                        <h3 className="text-lg sm:text-2xl font-bold text-red-600 mt-1">{derivedStats.cancelled}</h3>
                    </div>
                </div>

                {/* Filters */}
                <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-col gap-4">
                    <div className="flex flex-col sm:flex-row gap-3">
                        <div className="relative flex-1">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                            <input
                                type="text"
                                placeholder="Search guest, bill, KOT…"
                                className="w-full pl-10 pr-10 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none text-sm transition-all"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                            {searchQuery.trim() && (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery("")}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 p-1"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            )}
                        </div>
                        <div className="flex items-center gap-2">
                            <div className="relative flex-1 sm:w-40">
                                <Filter className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4 pointer-events-none" />
                                <select
                                    className="w-full pl-10 pr-8 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none text-sm appearance-none cursor-pointer"
                                    value={statusFilter}
                                    onChange={(e) => setStatusFilter(e.target.value)}
                                >
                                    <option value="all">All Status</option>
                                    <option value="paid">Paid</option>
                                    <option value="issued">Issued</option>
                                    <option value="cancelled">Cancelled</option>
                                </select>
                            </div>
                            {/* Added: Hotel column and hotel filter for Restaurant Invoices */}
                            <div className="relative flex-1 sm:w-44">
                                <Filter className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4 pointer-events-none" />
                                <select
                                    className="w-full pl-10 pr-8 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none text-sm appearance-none cursor-pointer"
                                    value={selectedHotelFilter}
                                    onChange={(e) => setSelectedHotelFilter(e.target.value)}
                                >
                                    {user?.role !== "restaurant_staff" && <option value="all">All Hotels</option>}
                                    {hotels.map(hotel => (
                                        <option key={hotel.id} value={hotel.id}>
                                            {hotel.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="relative flex-1 sm:w-40">
                                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4 pointer-events-none" />
                                <input
                                    type="date"
                                    className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none text-sm cursor-pointer"
                                    value={startDate}
                                    onChange={(e) => setStartDate(e.target.value)}
                                />
                            </div>
                            <div className="relative flex-1 sm:w-40">
                                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4 pointer-events-none" />
                                <input
                                    type="date"
                                    className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none text-sm cursor-pointer"
                                    value={endDate}
                                    onChange={(e) => setEndDate(e.target.value)}
                                />
                            </div>
                            {!isMobile && (
                                <button
                                    onClick={fetchInvoices}
                                    className="flex items-center gap-2 px-4 py-2.5 border border-gray-200 rounded-xl hover:bg-gray-50 text-gray-600 transition-all font-medium text-sm whitespace-nowrap"
                                >
                                    <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                                    Refresh
                                </button>
                            )}
                        </div>
                    </div>
                    {isMobile && (
                        <button
                            onClick={fetchInvoices}
                            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 border border-gray-200 rounded-xl hover:bg-gray-50 text-gray-600 transition-all font-medium text-sm"
                        >
                            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                            Refresh Invoices
                        </button>
                    )}
                </div>

                {/* Invoices Table */}
                <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                    {!isMobile && (
                        <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', marginBottom: '12px', marginTop: '8px', paddingRight: '16px' }}>
                            {filteredInvoices.some(inv => inv.status === 'issued') && (
                                <button
                                    onClick={() => setShowPayAllModal(true)}
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '6px',
                                        padding: '8px 16px',
                                        background: `linear-gradient(135deg, ${GOLD}, ${DARKGOLD})`,
                                        border: 'none',
                                        borderRadius: '8px',
                                        color: '#ffffff',
                                        fontSize: '13px',
                                        fontWeight: 'bold',
                                        cursor: 'pointer',
                                    }}
                                >
                                    💰 Pay All
                                </button>
                            )}
                            <button
                                onClick={() => {
                                    const csvData = invoices.map(inv => ({
                                        'Invoice No': inv.invoiceNumber || '-',
                                        'Date': formatDateForCSV(inv.billDate || inv.invoiceDate || inv.createdAt),
                                        'Steward/Guest': inv.restaurantOrder?.stewardName || inv.restaurantOrder?.guestName || 'Walk-in',
                                        'Table': inv.restaurantOrder?.tableNumber || inv.tableNumber || '-',
                                        'Room': inv.restaurantOrder?.room?.roomNumber || '-',
                                        'Subtotal': inv.subtotal || 0,
                                        'Total': inv.totalAmount || 0,
                                        'Status': inv.status || '-'
                                    }));
                                    exportToCSV(csvData, 'restaurant-invoices');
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
                                }}
                            >
                                📥 Export Excel
                            </button>
                            <button
                                onClick={() => printTable('restaurant-invoices-table', 'Restaurant Invoices')}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                    padding: '8px 16px',
                                    background: '#B8860B',
                                    border: 'none',
                                    borderRadius: '8px',
                                    color: '#ffffff',
                                    fontSize: '13px',
                                    fontWeight: '500',
                                    cursor: 'pointer',
                                }}
                            >
                                🖨️ Print
                            </button>
                        </div>
                    )}
                    <div className="overflow-x-auto">
                        {isMobile ? (
                            <div className="divide-y divide-gray-100">
                                {loading ? (
                                    <div className="py-12 text-center text-sm text-gray-400">
                                        Loading invoices...
                                    </div>
                                ) : filteredInvoices.length === 0 ? (
                                    <div className="py-12 text-center text-sm text-gray-400">
                                        No invoices found
                                    </div>
                                ) : (
                                    filteredInvoices.map((inv) => {
                                        const status = getStatusStyle(inv.status);
                                        const isLinked = !!inv.restaurantOrder?.bookingId;
                                        return (
                                            <div key={inv.id} className="p-4 active:bg-gray-50 transition-colors">
                                                <div className="flex items-start justify-between mb-3">
                                                    <div>
                                                        <div className="font-bold text-gray-900">{inv.restaurantOrder?.stewardName || inv.restaurantOrder?.guestName || "Walk-in Guest"}</div>
                                                        <div className="text-[11px] text-gray-500 mt-0.5 font-mono uppercase tracking-wider">
                                                            {inv.invoiceNumber} · Table {inv.restaurantOrder?.tableNumber || "N/A"}
                                                        </div>
                                                    </div>
                                                    <div
                                                        className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase flex items-center gap-1"
                                                        style={{ backgroundColor: status.bg, color: status.text }}
                                                    >
                                                        {status.icon}
                                                        {inv.status}
                                                    </div>
                                                </div>

                                                <div className="grid grid-cols-2 gap-4 mb-4">
                                                    <div className="bg-gray-50 p-2 rounded-lg">
                                                        <div className="text-[10px] text-gray-400 font-medium uppercase mb-1">Bill Date & Time</div>
                                                        <div className="text-[11px] text-gray-700 font-bold">
                                                            {format(new Date(inv.billDate || inv.invoiceDate || inv.createdAt), 'dd MMM yyyy, hh:mm a')}
                                                        </div>
                                                    </div>
                                                    <div className="bg-amber-50/50 p-2 rounded-lg text-right">
                                                        <div className="text-[10px] text-amber-600/70 font-medium uppercase mb-1">Amount</div>
                                                        <div className="text-[13px] text-amber-700 font-bold">
                                                            ₹{Number(inv.totalAmount).toLocaleString()}
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-50">
                                                    <button
                                                        onClick={() => handlePrintClick(inv)}
                                                        className="p-3 text-gray-500 hover:text-primary transition-colors hover:bg-white rounded-xl border border-gray-200 shadow-sm" // Removed: active scale animation for instant click response
                                                    >
                                                        <Printer className="w-5 h-5" />
                                                    </button>
                                                    {inv.status !== 'paid' && inv.status !== 'cancelled' && (
                                                        <button
                                                            onClick={() => setShowPayModal(inv)}
                                                            className="px-5 py-3 text-white rounded-xl text-sm font-bold transition-all shadow-md flex items-center gap-2" // Removed: active scale animation for instant click response
                                                            style={{ background: `linear-gradient(135deg, ${GOLD}, ${DARKGOLD})` }}
                                                        >
                                                            <CreditCard className="w-4 h-4" /> PAY NOW
                                                        </button>
                                                    )}
                                                    {inv.status !== 'paid' && inv.status !== 'cancelled' && (
                                                        <button
                                                            onClick={() => navigate(`${invoicesPath}/${inv.id}/edit`)}
                                                            className="p-3 text-amber-600 hover:bg-amber-50 rounded-xl border border-amber-100 shadow-sm transition-all" // Removed: active scale animation for instant click response
                                                        >
                                                            <Edit className="w-5 h-5" />
                                                        </button>
                                                    )}
                                                    {user?.role === 'admin' && (
                                                        <>
                                                            {(inv.status === 'paid' || inv.status === 'cancelled') && (
                                                                <button
                                                                    onClick={() => navigate(`${invoicesPath}/${inv.id}/edit`)}
                                                                    className="p-3 text-amber-600 hover:bg-amber-50 rounded-xl border border-amber-100 shadow-sm transition-all"
                                                                    title="Admin Edit"
                                                                >
                                                                    <Edit className="w-5 h-5" />
                                                                </button>
                                                            )}
                                                            <button
                                                                onClick={() => handleDeleteInvoice(inv.id, inv.hotelId)}
                                                                disabled={isDeleting === inv.id}
                                                                className="p-3 text-red-600 hover:bg-red-50 rounded-xl border border-red-100 shadow-sm transition-all disabled:opacity-50"
                                                                title="Delete Invoice"
                                                            >
                                                                <XCircle className="w-5 h-5" />
                                                            </button>
                                                        </>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                                {filteredInvoices.length > 0 && !loading && (
                                    <div className="p-4 bg-gray-50 border-t border-gray-100 flex items-center justify-between">
                                        <span className="text-xs font-bold text-gray-500 uppercase tracking-widest">Total Amount</span>
                                        <span className="text-sm font-black text-gray-900">
                                            ₹{(derivedStats.collected + derivedStats.pending).toLocaleString('en-IN')}
                                        </span>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <table className="w-full text-left border-collapse" id="restaurant-invoices-table">
                                <thead>
                                    <tr className="bg-gray-50/50 border-b border-gray-100">
                                        <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Invoice No</th>
                                        <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">KOT No</th>
                                        <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Date</th>
                                        {/* Added: Hotel column and hotel filter for Restaurant Invoices */}
                                        <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Hotel</th>
                                        <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Steward</th>
                                        <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Amount</th>
                                        <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                                        <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50">
                                    {loading ? (
                                        <tr>
                                            <td colSpan={8} className="px-6 py-12 text-center">
                                                <div className="flex flex-col items-center justify-center space-y-3">
                                                    <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
                                                    <p className="text-gray-500 text-sm">Loading invoices...</p>
                                                </div>
                                            </td>
                                        </tr>
                                    ) : filteredInvoices.length === 0 ? (
                                        <tr>
                                            <td colSpan={8} className="px-6 py-12 text-center">
                                                <div className="flex flex-col items-center justify-center space-y-3">
                                                    <div className="bg-gray-100 p-4 rounded-full">
                                                        <FileText className="w-8 h-8 text-gray-400" />
                                                    </div>
                                                    <p className="text-gray-500">{searchQuery.trim() ? "No invoices found for your search" : "No invoices found"}</p>
                                                </div>
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredInvoices.map((inv) => {
                                            const status = getStatusStyle(inv.status);
                                            const isLinked = !!inv.restaurantOrder?.bookingId;

                                            return (
                                                <tr
                                                    key={inv.id}
                                                    className="hover:bg-gray-50/50 transition-colors group"
                                                >
                                                    <td className="px-6 py-4">
                                                        <div className="flex flex-col">
                                                            <span className="font-semibold text-gray-900">{inv.invoiceNumber}</span>
                                                            <span className="text-[10px] text-gray-400 uppercase tracking-tighter">Source: {inv.source || 'POS'}</span>
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <span className="text-sm font-medium text-gray-600">
                                                            {inv.restaurantOrder?.kotHistory?.[0]?.kotNumber || 'N/A'}
                                                        </span>
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <div className="flex flex-col">
                                                            <span className="text-sm font-bold text-gray-900">{format(new Date(inv.billDate || inv.invoiceDate || inv.createdAt), 'dd MMM yyyy, hh:mm a')}</span>
                                                            <span className="text-[10px] text-gray-400 italic">ID: {inv.id.slice(0, 8)}</span>
                                                        </div>
                                                    </td>
                                                    {/* Added: Hotel column and hotel filter for Restaurant Invoices */}
                                                    <td className="px-6 py-4">
                                                        <span className="text-sm font-medium text-gray-700">
                                                            {inv.hotel?.name || inv.hotelName || 'N/A'}
                                                        </span>
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <div className="flex flex-col">
                                                            <div className="flex items-center gap-2">
                                                                <span className="font-medium text-gray-900">{inv.restaurantOrder?.stewardName || inv.restaurantOrder?.guestName || "N/A"}</span>
                                                                {isLinked && (
                                                                    <span className="bg-blue-50 text-blue-600 text-[10px] px-1.5 py-0.5 rounded font-bold uppercase tracking-tight">Linked</span>
                                                                )}
                                                            </div>
                                                            <span className="text-xs text-gray-500">
                                                                Table: {inv.restaurantOrder?.tableNumber || "N/A"}
                                                                {/* Prioritize mapped roomNumber for R-ORD records (imported as text) */}
                                                                {inv.invoiceNumber?.includes('R-ORD') 
                                                                    ? (inv.roomNumber && ` • Room: ${inv.roomNumber}`) 
                                                                    : (inv.restaurantOrder?.room?.roomNumber && ` • Room: ${inv.restaurantOrder.room.roomNumber}`)
                                                                }
                                                            </span>
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <span className="font-bold text-gray-900">₹{Number(inv.totalAmount).toLocaleString()}</span>
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <div
                                                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium"
                                                            style={{ backgroundColor: status.bg, color: status.text }}
                                                        >
                                                            {status.icon}
                                                            {inv.status.toUpperCase()}
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <div className="flex items-center gap-2 justify-end">
                                                            <button
                                                                onClick={() => handlePrintClick(inv)}
                                                                className="p-2 text-gray-400 hover:text-primary transition-colors hover:bg-white rounded-lg border border-transparent hover:border-gray-100"
                                                                title="Print Invoice"
                                                            >
                                                                <Printer className="w-4 h-4" />
                                                            </button>
                                                            {inv.status !== 'paid' && inv.status !== 'cancelled' && (
                                                                <button
                                                                    onClick={() => setShowPayModal(inv)}
                                                                    className="px-3 py-1.5 text-white rounded text-xs font-bold transition-all shadow-sm"
                                                                    style={{ background: `linear-gradient(135deg, ${GOLD}, ${DARKGOLD})` }}
                                                                >
                                                                    PAY
                                                                </button>
                                                            )}
                                                            {inv.status !== 'paid' && inv.status !== 'cancelled' && (
                                                                <button
                                                                    onClick={() => navigate(`${invoicesPath}/${inv.id}/edit`)}
                                                                    className="p-2 text-gray-400 hover:text-amber-600 transition-colors hover:bg-white rounded-lg border border-transparent hover:border-gray-100"
                                                                    title="Edit Invoice"
                                                                >
                                                                    <Edit className="w-4 h-4" />
                                                                </button>
                                                            )}
                                                            {user?.role === 'admin' && (
                                                                <>
                                                                    {(inv.status === 'paid' || inv.status === 'cancelled') && (
                                                                        <button
                                                                            onClick={() => navigate(`${invoicesPath}/${inv.id}/edit`)}
                                                                            className="p-2 text-gray-400 hover:text-amber-600 transition-colors hover:bg-white rounded-lg border border-transparent hover:border-gray-100"
                                                                            title="Admin Edit"
                                                                        >
                                                                            <Edit className="w-4 h-4" />
                                                                        </button>
                                                                    )}
                                                                    <button
                                                                        onClick={() => handleDeleteInvoice(inv.id, inv.hotelId)}
                                                                        disabled={isDeleting === inv.id}
                                                                        className="p-2 text-gray-400 hover:text-red-600 transition-colors hover:bg-white rounded-lg border border-transparent hover:border-gray-100 disabled:opacity-50"
                                                                        title="Delete Invoice"
                                                                    >
                                                                        <XCircle className="w-4 h-4" />
                                                                    </button>
                                                                </>
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                                {filteredInvoices.length > 0 && !loading && (
                                    <tfoot className="bg-gray-50 font-bold border-t-2 border-gray-100">
                                        <tr>
                                            <td colSpan={5} className="px-6 py-4 text-right text-xs uppercase tracking-wider text-gray-500">Totals</td>
                                            <td className="px-6 py-4 text-sm font-black text-gray-900">
                                                ₹{(derivedStats.collected + derivedStats.pending).toLocaleString('en-IN')}
                                            </td>
                                            <td colSpan={2} className="px-6 py-4"></td>
                                        </tr>
                                    </tfoot>
                                )}
                            </table>
                        )}
                    </div>
                </div>
            </div>

            {/* Payment Modal */}
            {showPayModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-gray-900/40 backdrop-blur-sm animate-in fade-in transition-all">
                    <div className="bg-white w-full max-w-md rounded-xl shadow-2xl overflow-hidden animate-in zoom-in-95 border border-gray-200">
                        <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
                            <div>
                                <h2 className="text-lg font-bold text-gray-800">Settle Invoice</h2>
                                <p className="text-xs text-gray-400 font-medium mt-0.5">{showPayModal.invoiceNumber}</p>
                            </div>
                            <button onClick={() => setShowPayModal(null)} className="p-2 hover:bg-white rounded-lg transition-colors shadow-sm border border-transparent hover:border-gray-100">
                                <XCircle className="w-5 h-5 text-gray-400" />
                            </button>
                        </div>
                        <div className="p-8 space-y-6">
                            <div className="flex flex-col items-center justify-center py-4 bg-gray-50 rounded-xl border border-gray-100">
                                <span className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">Total Amount</span>
                                <span className="text-4xl font-black text-gray-900">₹{Number(showPayModal.totalAmount).toLocaleString()}</span>
                            </div>

                            <div className="space-y-3">
                                <p className="text-xs font-bold text-gray-500 uppercase tracking-widest px-1">Payment Method</p>
                                <div className="grid grid-cols-4 gap-3">
                                    {[
                                        { id: 'cash', label: 'Cash', icon: <DollarSign className="w-4 h-4" /> },
                                        { id: 'upi', label: 'UPI', icon: <Smartphone className="w-4 h-4" /> },
                                        { id: 'card', label: 'Card', icon: <CreditCard className="w-4 h-4" /> },
                                        { id: 'room', label: 'Room Bill', icon: <FileText className="w-4 h-4" /> }
                                    ].map(method => (
                                        <button
                                            key={method.id}
                                            onClick={() => setPaymentMethod(method.id)}
                                            className={`flex flex-col items-center justify-center p-3 rounded-xl border transition-all gap-2 ${paymentMethod === method.id ? 'border-[#C6A75E] bg-[#C6A75E]/5 text-[#C6A75E] ring-1 ring-[#C6A75E]' : 'border-gray-200 hover:border-gray-300 text-gray-500'}`}
                                        >
                                            {method.icon}
                                            <span className="text-[10px] whitespace-nowrap font-bold uppercase">{method.label}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <button
                                disabled={isPaying}
                                onClick={handlePay}
                                className="w-full py-4 rounded-xl text-white font-black text-sm uppercase tracking-widest shadow-lg transition-all disabled:opacity-50"
                                style={{ background: `linear-gradient(135deg, ${GOLD}, ${DARKGOLD})` }}
                            >
                                {isPaying ? 'Processing...' : 'Complete Settlement'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Pay All Modal */}
            {showPayAllModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-gray-900/40 backdrop-blur-sm animate-in fade-in transition-all">
                    <div className="bg-white w-full max-w-md rounded-xl shadow-2xl overflow-hidden animate-in zoom-in-95 border border-gray-200">
                        <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
                            <div>
                                <h2 className="text-lg font-bold text-gray-800">Settle All Pending Invoices</h2>
                                <p className="text-xs text-gray-400 font-medium mt-0.5">{filteredInvoices.filter(i => i.status === 'issued').length} Invoices selected</p>
                            </div>
                            <button onClick={() => setShowPayAllModal(false)} className="p-2 hover:bg-white rounded-lg transition-colors shadow-sm border border-transparent hover:border-gray-100">
                                <XCircle className="w-5 h-5 text-gray-400" />
                            </button>
                        </div>
                        <div className="p-8 space-y-6">
                            <div className="flex flex-col items-center justify-center py-4 bg-gray-50 rounded-xl border border-gray-100">
                                <span className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">Total Collection Amount</span>
                                <span className="text-4xl font-black text-gray-900">₹{Number(filteredInvoices.filter(i => i.status === 'issued').reduce((acc, curr) => acc + Number(curr.totalAmount || 0), 0)).toLocaleString()}</span>
                            </div>

                            <div className="space-y-3">
                                <p className="text-xs font-bold text-gray-500 uppercase tracking-widest px-1">Payment Method</p>
                                <div className="grid grid-cols-4 gap-3">
                                    {[
                                        { id: 'cash', label: 'Cash', icon: <DollarSign className="w-4 h-4" /> },
                                        { id: 'upi', label: 'UPI', icon: <Smartphone className="w-4 h-4" /> },
                                        { id: 'card', label: 'Card', icon: <CreditCard className="w-4 h-4" /> },
                                        { id: 'room', label: 'Room Bill', icon: <FileText className="w-4 h-4" /> }
                                    ].map(method => (
                                        <button
                                            key={method.id}
                                            onClick={() => setPaymentMethod(method.id)}
                                            className={`flex flex-col items-center justify-center p-3 rounded-xl border transition-all gap-2 ${paymentMethod === method.id ? 'border-[#C6A75E] bg-[#C6A75E]/5 text-[#C6A75E] ring-1 ring-[#C6A75E]' : 'border-gray-200 hover:border-gray-300 text-gray-500'}`}
                                        >
                                            {method.icon}
                                            <span className="text-[10px] whitespace-nowrap font-bold uppercase">{method.label}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <button
                                disabled={isPaying}
                                onClick={handlePayAll}
                                className="w-full py-4 rounded-xl text-white font-black text-sm uppercase tracking-widest shadow-lg transition-all disabled:opacity-50"
                                style={{ background: `linear-gradient(135deg, ${GOLD}, ${DARKGOLD})` }}
                            >
                                {isPaying ? 'Processing...' : 'Settle All Now'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Preview Modal */}
            {showPreviewModal && invoiceToPreview && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm animate-in fade-in thermal-print-modal">
                    <div className="bg-white w-full max-w-3xl rounded-xl shadow-2xl overflow-hidden flex flex-col thermal-print-shell">
                        {/* Modal Header */}
                        <div className="bg-[#C6A75E] px-6 py-4 flex items-center justify-between text-white no-thermal-print">
                            <h2 className="text-xl font-bold">Invoice Preview</h2>
                            <button
                                onClick={() => setShowPreviewModal(false)}
                                className="p-1 hover:bg-white/20 rounded-full transition-colors"
                            >
                                <X className="w-6 h-6" />
                            </button>
                        </div>

                        {/* Bill Content Area */}
                        <div className="flex-1 overflow-y-auto p-6 bg-white max-h-[70vh] no-thermal-print">
                            {renderThermalReceipt(invoiceToPreview)}
                        </div>

                        <div id="invoice-print-area" className="thermal-print-area" aria-hidden>
                            {renderThermalReceipt(invoiceToPreview)}
                        </div>

                        {/* Action Buttons */}
                        <div className="p-6 bg-white border-t border-[#e2e8f0] flex gap-4 no-thermal-print">
                            <button
                                onClick={() => setShowPreviewModal(false)}
                                className="flex-1 py-3 border border-gray-200 rounded-lg font-bold text-base hover:bg-gray-50 transition-colors"
                            >
                                Close
                            </button>
                            <button
                                onClick={handlePreviewPrint}
                                className="flex-1 py-3 bg-[#C6A75E] hover:bg-[#A8832D] text-white rounded-lg font-bold text-base transition-colors flex items-center justify-center gap-2"
                            >
                                <Printer className="w-5 h-5" />
                                {isPrinting ? "Printing..." : "Print"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
            <style>{`
                .thermal-print-area {
                    display: none;
                }
                @media print {
                    @page { size: 80mm auto; margin: 2mm; }
                    body * { visibility: hidden !important; }
                    #invoice-print-area, #invoice-print-area * { visibility: visible !important; }
                    #invoice-print-area {
                        position: fixed !important;
                        top: 0 !important;
                        left: 0 !important;
                        width: 80mm !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        display: block !important;
                        background: #fff !important;
                        z-index: 9999 !important;
                    }
                }
            `}</style>
        </AppLayout>
    );
}
