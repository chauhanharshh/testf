import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import { AppLayout } from "../layouts/AppLayout";
import { useAuth } from "../contexts/AuthContext";
import { usePMS } from "../contexts/PMSContext";
import { formatCurrency } from "../utils/format";
import { resolveLogoUrl, handleLogoImageError } from "../utils/branding";
import { toast } from "sonner";
import { Printer, X, AlertCircle } from "lucide-react";
import { getKotWallColors } from "../utils/kotWallColors";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "../components/ui/dialog";
import { Textarea } from "../components/ui/textarea";
import { Button } from "../components/ui/button";

type SearchMode = "serial" | "table-room";
const KOT_DASH = "- - - - - - - - - - - - - - - -";
const RECEIPT_DASH = "- ".repeat(21).trim();

function formatDateTime(value: string | undefined) {
  if (!value) return "-";
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return "-";
  const dd = String(dt.getDate()).padStart(2, "0");
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const yy = String(dt.getFullYear()).slice(-2);
  const hh = String(dt.getHours()).padStart(2, "0");
  const min = String(dt.getMinutes()).padStart(2, "0");
  const ss = String(dt.getSeconds()).padStart(2, "0");
  return `${dd}-${mm}-${yy} ${hh}:${min}:${ss}`;
}

function formatKotDateTime(value: string | undefined) {
  if (!value) return "-";
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return "-";
  const dd = String(dt.getDate()).padStart(2, "0");
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const yy = String(dt.getFullYear()).slice(-2);
  const hh = String(dt.getHours()).padStart(2, "0");
  const min = String(dt.getMinutes()).padStart(2, "0");
  return `${dd}-${mm}-${yy} ${hh}:${min}`;
}

export function RoomKOTWall() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { refreshRestaurantKOTs, deleteKOT, generateOrderInvoice, hotels, systemSettings } = usePMS();
  const isAdmin = user?.role === "admin" || user?.role === "super_admin";

  const queryRoomNumber = (searchParams.get("roomNumber") || "").trim();
  const querySourceType = (searchParams.get("sourceType") || "").trim().toLowerCase();
  const isTableSource = querySourceType === "table";
  const queryTableNumber = (searchParams.get("tableNumber") || queryRoomNumber).trim();
  const queryHotelId = (searchParams.get("hotelId") || user?.hotelId || "").trim();
  const queryReturnTo = searchParams.get("returnTo") || "";

  const defaultExitPath = user?.role === "admin" ? "/admin/restaurant/rooms" : "/hotel/restaurant/rooms";
  const exitPath = queryReturnTo || defaultExitPath;

  const [loading, setLoading] = useState(false);
  const [kots, setKots] = useState<any[]>([]);
  const [tableNumberFilter, setTableNumberFilter] = useState(queryTableNumber || queryRoomNumber);
  const [roomNumberFilter, setRoomNumberFilter] = useState(queryRoomNumber);
  const [searchMode, setSearchMode] = useState<SearchMode>("table-room");
  const [selectedKotIds, setSelectedKotIds] = useState<Set<string>>(new Set());
  const [activeKotId, setActiveKotId] = useState<string | null>(null);
  const [showBillPreview, setShowBillPreview] = useState(false);
  const [invoiceToPreview, setInvoiceToPreview] = useState<any>(null);
  const [isGeneratingBill, setIsGeneratingBill] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [printMode, setPrintMode] = useState<"kot" | null>(null);
  const [printingKotId, setPrintingKotId] = useState<string | null>(null);
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [kotToCancel, setKotToCancel] = useState<any>(null);

  // Native Printer Configs
  const KOT_PRINTER_KEY = "preferred_kot_printer";
  const BILL_PRINTER_KEY = "preferred_bill_printer";
  const [selectedKotPrinter, setSelectedKotPrinter] = useState<string>(() => {
    try { return localStorage.getItem(KOT_PRINTER_KEY) || ""; } catch { return ""; }
  });
  const [selectedBillPrinter, setSelectedBillPrinter] = useState<string>(() => {
    try { return localStorage.getItem(BILL_PRINTER_KEY) || ""; } catch { return ""; }
  });

  const roleBase = user?.role === "admin" ? "/admin" : "/hotel";
  const isKotOpen = (kot: any) => String(kot?.status || "").toUpperCase() === "OPEN";
  const [kotWallColors, setKotWallColors] = useState(() => getKotWallColors());

  const markRoomAsBilled = (roomId?: string, roomNumber?: string, tableNumber?: string) => {
    if (!roomId && !roomNumber && !tableNumber) return;

    // Fix 4.1: Removing brittle localStorage persistence. 
    // The backend now marks rooms as BILLED when invoices are generated.
    // We simply notify other components (like the Room Selector) to refresh their state.
    window.dispatchEvent(new CustomEvent("restaurant:billed-rooms-updated", {
      detail: {
        roomId,
        roomNumber: roomNumber ? String(roomNumber).trim() : "",
        tableNumber: tableNumber ? String(tableNumber).trim() : ""
      }
    }));
    window.dispatchEvent(new CustomEvent("restaurant:kots-updated"));
  };

  const lastFetchRef = useRef<number>(0);
  const loadKOTs = async (force = false) => {
    // Throttle: prevent multiple calls within 500ms
    const now = Date.now();
    if (!force && now - lastFetchRef.current < 500) return;
    lastFetchRef.current = now;

    try {
      // Only set loading if we don't have any KOTs yet to avoid UI flicker
      if (kots.length === 0) setLoading(true);

      const all = await refreshRestaurantKOTs("OPEN", queryHotelId);

      const normalizedSerialOrTable = tableNumberFilter.trim().toLowerCase();
      const normalizedRoom = roomNumberFilter.trim().toLowerCase();

      const filtered = (all || []).filter((kot: any) => {
        if (String(kot?.status || "").toUpperCase() !== "OPEN") return false;
        if (queryHotelId && kot.hotelId && kot.hotelId !== queryHotelId) return false;

        const kotNo = String(kot.kotNumber || "").toLowerCase();
        const tableNo = String(kot.order?.tableNumber || "").toLowerCase();
        const roomNo = String(kot.order?.room?.roomNumber || "").toLowerCase();
        const kotRoomId = String(kot.order?.roomId || "").toLowerCase();

        if (searchMode === "serial") {
          return normalizedSerialOrTable ? kotNo.includes(normalizedSerialOrTable) : true;
        }

        // Improved matching: check roomNumber, roomId, and tableNumber with fallback
        const tableOrRoomMatch = normalizedSerialOrTable
          ? (
            tableNo.includes(normalizedSerialOrTable) ||
            roomNo.includes(normalizedSerialOrTable) ||
            kotRoomId.includes(normalizedSerialOrTable) ||
            // Check for table token match: table:hotelId:tableNo
            (isTableSource && normalizedSerialOrTable.includes(tableNo) && tableNo.length > 0)
          )
          : false;

        const roomFieldMatch = normalizedRoom
          ? (roomNo.includes(normalizedRoom) || kotRoomId.includes(normalizedRoom))
          : false;

        if (!normalizedSerialOrTable && !normalizedRoom) return true;
        return tableOrRoomMatch || roomFieldMatch;
      });

      setKots(filtered);

      setSelectedKotIds((prev) => {
        const valid = new Set(filtered.map((kot: any) => kot.id));
        return new Set(Array.from(prev).filter((id) => valid.has(id)));
      });

      setActiveKotId((prev) => {
        if (filtered.length === 0) return null;
        if (prev && filtered.some((kot: any) => kot.id === prev)) return prev;
        return filtered[0].id;
      });
    } catch (error) {
      console.error(error);
      toast.error("Failed to load KOTs");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadKOTs();
    // Fix 3.2: add 30-second background polling so KOT Wall updates from other sessions/devices
    const pollInterval = setInterval(() => {
      loadKOTs();
    }, 30000);
    return () => clearInterval(pollInterval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const handleAfterPrint = () => {
      setPrintMode(null);
      setPrintingKotId(null);
      setIsPrinting(false);
    };

    window.addEventListener("afterprint", handleAfterPrint);
    return () => window.removeEventListener("afterprint", handleAfterPrint);
  }, []);

  useEffect(() => {
    setKotWallColors(getKotWallColors());
  }, []);

  useEffect(() => {
    const handleKotsUpdated = (event: Event) => {
      const custom = event as CustomEvent;
      if (custom?.detail?.source === "kot-wall-bill-generated") {
        return;
      }
      const roomId = custom?.detail?.roomId;
      const roomNumber = String(custom?.detail?.roomNumber || "").trim();
      const tableNumber = String(custom?.detail?.tableNumber || "").trim();
      const targetRoom = String(queryRoomNumber || "").trim();
      const targetTable = String(queryTableNumber || "").trim();

      if ((roomId || roomNumber) && targetRoom && (String(roomId) === targetRoom || roomNumber === targetRoom)) {
        setKots([]);
        setSelectedKotIds(new Set());
        setActiveKotId(null);
        return;
      }

      if (isTableSource && tableNumber && targetTable && tableNumber === targetTable) {
        setKots([]);
        setSelectedKotIds(new Set());
        setActiveKotId(null);
        return;
      }

      loadKOTs();
    };
    window.addEventListener("restaurant:kots-updated", handleKotsUpdated as EventListener);
    return () => {
      window.removeEventListener("restaurant:kots-updated", handleKotsUpdated as EventListener);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleKotSelection = (kotId: string, force?: boolean) => {
    const kot = kots.find((item) => item.id === kotId);
    if (!kot || !isKotOpen(kot)) {
      toast.error("Only OPEN KOTs can be selected for billing");
      return;
    }

    setSelectedKotIds((prev) => {
      const next = new Set(prev);
      const shouldSelect = typeof force === "boolean" ? force : !next.has(kotId);
      if (shouldSelect) next.add(kotId);
      else next.delete(kotId);
      return next;
    });
  };

  const handleSelectAllOpen = () => {
    if (kots.length === 0) {
      toast.error("No KOTs available to select");
      return;
    }
    setSelectedKotIds(new Set(kots.map((kot) => kot.id)));
  };

  const triggerPrintWhenReady = () => {
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        window.print();
      });
    });
  };

  const handleClearSelection = () => {
    setSelectedKotIds(new Set());
  };

  const handleGenerateBill = async () => {
    const selectedKots = kots.filter((kot) => selectedKotIds.has(kot.id) && isKotOpen(kot));
    const baseKot = selectedKots[0];
    const hotelIdForInvoice = baseKot?.hotelId || queryHotelId || user?.hotelId;

    if (selectedKots.length === 0) {
      toast.error("Please select at least one OPEN KOT to generate bill");
      return;
    }

    const normalize = (value: any) => String(value || "").trim().toLowerCase();
    const baseTable = normalize(baseKot?.order?.tableNumber);
    const baseRoom = normalize(baseKot?.order?.room?.roomNumber);
    const sameContext = selectedKots.every((kot) => {
      const tableNo = normalize(kot?.order?.tableNumber);
      const roomNo = normalize(kot?.order?.room?.roomNumber);
      if (baseTable) return tableNo === baseTable;
      if (baseRoom) return roomNo === baseRoom;
      return tableNo === baseTable && roomNo === baseRoom;
    });
    if (!sameContext) {
      toast.error("Please select KOTs from the same room/table to generate a single bill");
      return;
    }

    const allItems = selectedKots.flatMap((kot) => (Array.isArray(kot.items) ? kot.items : []));
    const mergedItems = allItems.reduce((acc: any[], item: any) => {
      const itemId = item?.menuItemId || item?.itemId || item?.id || item?.itemName;
      const price = Number(item?.price || 0);
      const existing = acc.find((i) => {
        const existingId = i?.menuItemId || i?.itemId || i?.id || i?.itemName;
        return String(existingId) === String(itemId) && Number(i?.price || 0) === price;
      });

      const quantity = Number(item?.quantity || 0);
      const amount = Number(item?.itemTotal || item?.amount || quantity * price);

      if (existing) {
        existing.quantity += quantity;
        existing.itemTotal += amount;
      } else {
        acc.push({
          menuItemId: item?.menuItemId || item?.itemId || null,
          itemName: item?.itemName || item?.name || "Item",
          quantity,
          price,
          itemTotal: amount,
        });
      }

      return acc;
    }, []);

    const subtotal = mergedItems.reduce((sum, item) => sum + Number(item.itemTotal || 0), 0);
    // Fix 1.2: respect hotel service charge config instead of hardcoding 10%
    const hotelForSC = hotels.find((h) => h.id === (baseKot?.hotelId || queryHotelId || user?.hotelId));
    const scEnabled = (hotelForSC as any)?.restaurantServiceChargeEnabled ?? true;
    const serviceCharge = scEnabled ? subtotal * 0.10 : 0;
    const netPayable = subtotal + serviceCharge;

    try {
      const roomIdForBilledState = baseKot?.order?.roomId || baseKot?.order?.room?.id;
      const roomNumberForBilledState = baseKot?.order?.room?.roomNumber || queryRoomNumber;
      const tableNumberForBilledState = baseKot?.order?.tableNumber || queryTableNumber || tableNumberFilter;
      const generatedInvoice = await generateOrderInvoice({
        hotelId: hotelIdForInvoice,
        roomId: baseKot?.order?.roomId || baseKot?.order?.room?.id || undefined,
        tableNumber: baseKot?.order?.tableNumber || "",
        roomNumber: baseKot?.order?.room?.roomNumber || "",
        steward: baseKot?.order?.stewardName || "Staff",
        items: mergedItems,
        subtotal,
        serviceCharge,
        netPayable,
        kotIds: selectedKots.map((kot) => kot.id),
      }, hotelIdForInvoice);

      const previewInvoice = {
        ...generatedInvoice,
        hotelId: generatedInvoice?.hotelId || hotelIdForInvoice,
        subtotal,
        totalAmount: netPayable,
        serviceCharge,
        restaurantOrder: {
          ...(generatedInvoice as any)?.restaurantOrder,
          tableNumber: (generatedInvoice as any)?.restaurantOrder?.tableNumber || baseKot?.order?.tableNumber || "-",
          stewardName: (generatedInvoice as any)?.restaurantOrder?.stewardName || baseKot?.order?.stewardName || "Staff",
          room: (generatedInvoice as any)?.restaurantOrder?.room || baseKot?.order?.room,
          orderItems: mergedItems.map((item: any) => ({
            quantity: Number(item.quantity || 0),
            price: Number(item.price || 0),
            itemTotal: Number(item.itemTotal || 0),
            menuItem: {
              itemName: item.itemName || "Item",
            },
          })),
        },
      };

      setInvoiceToPreview(previewInvoice);
      setShowBillPreview(true);
      setKots([]);
      setSelectedKotIds(new Set());
      setActiveKotId(null);
      window.dispatchEvent(new CustomEvent("restaurant:kots-updated", { detail: { source: "kot-wall-bill-generated" } }));
      window.dispatchEvent(new CustomEvent("restaurant:invoice-generated"));
      markRoomAsBilled(roomIdForBilledState, roomNumberForBilledState, tableNumberForBilledState);
      toast.success("Bill generated successfully");
    } catch (error: any) {
      const status = error?.response?.status;
      const apiMessage = error?.response?.data?.message;
      console.error("Generate bill failed", {
        status,
        data: error?.response?.data,
        selectedKotIds: selectedKots.map((kot) => kot.id),
        hotelIdForInvoice,
      });

      if (status === 400) {
        toast.error(apiMessage || "Invalid bill request. Please verify selected KOTs are OPEN and from one table/room.");
      } else {
        toast.error(apiMessage || error?.message || "Failed to generate bill");
      }
    } finally {
      // isGeneratingBill removed for speed/UX preference
    }
  };

  const handleCancelKot = (kotId: string) => {
    const kot = kots.find((item) => item.id === kotId);
    if (!kot || !isKotOpen(kot)) {
      toast.error("Only OPEN KOTs can be cancelled");
      return;
    }

    setKotToCancel(kot);
    setCancelReason("");
    setShowCancelDialog(true);
  };

  const confirmCancelKot = async () => {
    if (!kotToCancel) return;
    if (cancelReason.trim().length < 3) {
      toast.error("Please provide a valid reason for cancellation (min 3 chars)");
      return;
    }

    try {
      setLoading(true);
      await deleteKOT(kotToCancel.id, kotToCancel.hotelId, cancelReason);
      toast.success("KOT cancelled successfully");
      setShowCancelDialog(false);
      setKotToCancel(null);
      await loadKOTs();
    } catch (error) {
      console.error(error);
      toast.error("Failed to cancel KOT");
    } finally {
      setLoading(false);
    }
  };

  const handlePrintKot = async (kot: any) => {
    setPrintingKotId(kot.id);
    setPrintMode("kot");
    
    try {
      const hotelId = kot.hotelId || user?.hotelId || "";
      const hotelName = hotels.find(h => h.id === hotelId)?.name || "HOTEL RESTAURANT";
      
      const data = {
        hotel_name: hotelName,
        kot_number: kot.kotNumber || "-",
        date: formatKotDateTime(kot.printedAt || kot.createdAt),
        table_number: String(kot.order?.room?.roomNumber || kot.order?.tableNumber || "-"),
        room_number: kot.order?.room?.roomNumber || null,
        steward: kot.order?.stewardName || "Staff",
        items: (kot.items || []).map((i: any) => ({
          name: i.itemName,
          quantity: Number(i.quantity),
          special_note: i.specialNote || null
        })),
        printer_config: {
          connection_type: "USB",
          printer_name: selectedKotPrinter || ""
        }
      };

      const success = await invoke("print_thermal_kot", { data });
      if (!success) {
        triggerPrintWhenReady();
      }
    } catch (err) {
      console.error("Native KOT print failed:", err);
      triggerPrintWhenReady();
    }
  };

  const handlePreviewPrint = async () => {
    setIsPrinting(true);
    
    try {
      const inv = invoiceToPreview;
      if (!inv) throw new Error("No invoice to preview");
      
      const selectedHotel = hotels.find(h => h.id === inv.hotelId);
      const subtotal = Number(inv.subtotal || 0);
      
      const data = {
        hotel_name: selectedHotel?.name || "HOTEL RESTAURANT",
        invoice_number: inv.invoiceNumber || "-",
        date: formatDateTime(inv.invoiceDate || inv.createdAt),
        table_number: String(inv.restaurantOrder?.tableNumber || inv.tableNumber || "-"),
        room_number: inv.restaurantOrder?.room?.roomNumber || null,
        steward: inv.restaurantOrder?.stewardName || "Staff",
        subtotal: subtotal,
        discount: 0,
        misc_charge: 0,
        tax_amount: (selectedHotel as any)?.restaurantGstEnabled ? subtotal * 0.05 : 0,
        service_charge: ((selectedHotel as any)?.restaurantServiceChargeEnabled ?? true) ? subtotal * 0.10 : 0,
        total_amount: inv.totalAmount || 0,
        items: (inv.restaurantOrder?.orderItems || []).map((item: any) => ({
          name: item.menuItem?.itemName || item.itemName || "Item",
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
        setIsPrinting(false);
      } else {
        triggerPrintWhenReady();
      }
    } catch (err) {
      console.error("Native bill print failed:", err);
      triggerPrintWhenReady();
    }
  };

  const handleModifyKot = (kotId: string) => {
    const kot = kots.find((item) => item.id === kotId);
    if (!kot || !isKotOpen(kot)) {
      toast.error("Only OPEN KOTs can be modified");
      return;
    }

    // Fix 4.5: include restaurant_admin and restaurant_staff role paths
    const posPath = (user?.role === 'admin' || user?.role === 'super_admin')
      ? '/admin/restaurant/pos'
      : '/hotel/restaurant/pos';
    navigate(posPath, {
      state: {
        mode: 'modify',
        kotId: kot.id,
        hotelId: kot.hotelId,
        tableNumber: kot.order?.tableNumber,
        roomId: kot.order?.roomId,
        stewardId: kot.order?.stewardId,
        bookingId: kot.order?.bookingId,
        guestName: kot.order?.guestName,
        stewardName: kot.order?.stewardName,
        items: (kot.items || []).map((it: any) => ({
          menuItemId: it.menuItemId,
          itemName: it.itemName,
          quantity: it.quantity,
          price: it.price,
          itemTotal: Number(it.quantity || 0) * Number(it.price || 0),
          specialNote: it.specialNote || ""
        }))
      }
    });
  };

  const selectedKots = useMemo(
    () => kots.filter((kot) => selectedKotIds.has(kot.id)),
    [kots, selectedKotIds],
  );

  const selectedOpenKotCount = useMemo(
    () => selectedKots.filter((kot) => isKotOpen(kot)).length,
    [selectedKots],
  );

  const combinedBill = useMemo(() => {
    const itemMap = new Map<string, any>();

    for (const kot of selectedKots) {
      const items = Array.isArray(kot.items) ? kot.items : [];
      for (const item of items) {
        const qty = Number(item.quantity || 0);
        const rate = Number(item.price || 0);
        const key = `${item.menuItemId || item.itemName}-${rate}`;
        const existing = itemMap.get(key);

        if (existing) {
          existing.quantity += qty;
          existing.itemTotal = existing.quantity * existing.price;
        } else {
          itemMap.set(key, {
            menuItemId: item.menuItemId,
            itemName: item.itemName || "-",
            unit: item.unit || "Nos",
            price: rate,
            quantity: qty,
            itemTotal: Number(item.itemTotal || qty * rate),
          });
        }
      }
    }

    const items = Array.from(itemMap.values());
    const subtotal = items.reduce((sum, item) => sum + Number(item.itemTotal || 0), 0);
    // Fix: respect hotel service charge config for combined bill preview
    const hotelForSC = hotels.find((h) => selectedKots.some((k: any) => k.hotelId === h.id));
    const scEnabled = (hotelForSC as any)?.restaurantServiceChargeEnabled ?? true;
    const serviceCharge = scEnabled ? subtotal * 0.1 : 0;
    const netPayable = subtotal + serviceCharge;

    return {
      items,
      subtotal,
      serviceCharge,
      netPayable,
      kotNumbers: selectedKots.map((kot) => kot.kotNumber || "-").join(", "),
    };
  }, [selectedKots]);

  const printingKot = useMemo(
    () => kots.find((kot) => kot.id === printingKotId) || null,
    [kots, printingKotId],
  );

  const printingKotHotelName = useMemo(() => {
    const hotelId = printingKot?.hotelId || queryHotelId || user?.hotelId || "";
    return hotels.find((hotel) => hotel.id === hotelId)?.name || "HOTEL RESTAURANT";
  }, [hotels, printingKot, queryHotelId, user?.hotelId]);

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
    const name = String(itemName || "").slice(0, 16).padEnd(16, " ");
    const qtyText = String(qty).padStart(4, " ");
    const priceText = Number(price || 0).toFixed(2).padStart(6, " ");
    const amountText = Number(amount || 0).toFixed(2).padStart(6, " ");
    return `${name} ${qtyText} ${priceText} ${amountText}`;
  };

  const formatReceiptMetaLine = (label: string, value: string) => {
    return `${label.padEnd(9, " ")} : ${value}`;
  };

  const formatReceiptTotalLine = (label: string, amount: number) => {
    const amountColEnd = 35;
    const valuePart = Number(amount || 0).toFixed(2).padStart(8, " ");
    const combined = `${label} : ${valuePart}`;
    return combined.padStart(amountColEnd, " ");
  };

  const renderThermalReceipt = (inv: any) => {
    const selectedHotel = hotels.find((h) => h.id === inv.hotelId);
    const subtotal = Number(inv.subtotal || 0);
    // Fix 1.2: respect hotel config for service charge and GST in receipt
    const scEnabled = (selectedHotel as any)?.restaurantServiceChargeEnabled ?? true;
    const gstEnabled = (selectedHotel as any)?.restaurantGstEnabled ?? false;
    const serviceCharge = scEnabled ? subtotal * 0.10 : 0;
    const billGst = gstEnabled ? subtotal * 0.05 : 0;
    const netPayable = subtotal + serviceCharge + billGst;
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
        itemName: item.menuItem?.itemName || item.itemName || "Item",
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
        {/* Fix 2.4: removed duplicate logo — only render inside center-aligned header */}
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
          <div className="leading-tight">{RECEIPT_DASH}</div>
          <div className="font-extrabold leading-tight text-[15px]" style={{ color: selectedHotel?.invoiceHeaderColor || "#000000" }}>TAX INVOICE</div>
        </div>
        <div className="text-center leading-tight">{RECEIPT_DASH}</div>
        <pre className="m-0 whitespace-pre leading-tight">
          {formatReceiptMetaLine("Bill Date", formatDateTime(inv.invoiceDate || inv.createdAt))}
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
          {formatReceiptTotalLine("Gross Amount", subtotal)}
          {"\n"}{formatReceiptTotalLine("Total Amount", subtotal)}
          {billGst > 0 ? `\n${formatReceiptTotalLine("GST (5%)", billGst)}` : ""}
          {serviceCharge > 0 ? `\n${formatReceiptTotalLine("S.C.(10%)", serviceCharge)}` : ""}
        </pre>
        <div className="text-center leading-tight">{RECEIPT_DASH}</div>
        <div className="text-center font-black text-[18px] leading-tight border-t border-b border-black py-1 my-1">NET AMOUNT : {netPayable.toFixed(2)}</div>
        <div className="text-center leading-tight">{RECEIPT_DASH}</div>
        <div className="leading-tight">Cashier : {steward}</div>
        <div className="text-center leading-tight">{RECEIPT_DASH}</div>
        <div className="text-center leading-tight">Thank you for your visit</div>
        <div className="text-center leading-tight">{RECEIPT_DASH}</div>
        <div className="text-center leading-tight">HSN/SAC Code: 996332</div>
      </div>
    );
  };

  const handleExit = () => {
    if (window.history.length > 1) {
      navigate(-1);
      return;
    }
    navigate(exitPath);
  };

  return (
    <AppLayout title="KOT Wall">
      <style>{`
        .kot-print-only { display: none; }
        .thermal-print-area { display: none; }
        .kot-print-receipt {
          font-family: 'Calibri', sans-serif;
          width: 76mm;
          margin: 0 auto;
          padding: 0;
          font-size: 13px;
          line-height: 1.25;
          color: #000;
          background: #fff;
          font-weight: bold;
        }
        .kot-section-line {
          white-space: nowrap;
          margin: 2px 0;
        }
        .kot-title {
          text-align: center;
          font-weight: 800;
          font-size: 18px;
          margin: 4px 0;
          text-transform: uppercase;
        }
        .kot-table-room {
          text-align: center;
          font-weight: 900;
          font-size: 28px;
          line-height: 1.1;
          margin: 5px 0;
          border: 2px solid #000;
          padding: 5px 0;
        }
        .kot-meta-row {
          display: flex;
          align-items: baseline;
          margin: 1px 0;
        }
        .kot-meta-label { width: 58px; }
        .kot-meta-colon { width: 10px; }
        .kot-meta-value {
          flex: 1;
          min-width: 0;
          word-break: break-word;
        }
        .kot-item-row {
          padding-left: 4px;
          margin: 1px 0;
          word-break: break-word;
        }
        .kot-item-prefix { font-weight: 400; }
        .kot-item-name { font-weight: 700; }
        @media print {
          @page { size: 80mm auto; margin: 2mm; }
          body * { visibility: hidden !important; }
          #kot-print-area, #kot-print-area * { visibility: visible !important; }
          #invoice-print-area, #invoice-print-area * { visibility: visible !important; }
          #kot-print-area {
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

      <div id="kot-print-area" className={`kot-print-only ${printMode === "kot" && printingKot ? "kot-print-active" : ""}`}>
        {printingKot && (
          <div className="kot-print-receipt">
            <hr style={{ border: "none", borderTop: "1px dashed #000", width: "100%", margin: "3px 0" }} />
            <div className="kot-title">{printingKotHotelName}</div>
            <hr style={{ border: "none", borderTop: "1px dashed #000", width: "100%", margin: "3px 0" }} />
            <div className="kot-title">New GUEST KOT</div>
            <hr style={{ border: "none", borderTop: "1px dashed #000", width: "100%", margin: "3px 0" }} />
            <div className="kot-table-room">{printingKot.order?.room?.roomNumber || printingKot.order?.roomNumber || printingKot.order?.tableNumber || printingKot.tableNumber || "-"}</div>
            <hr style={{ border: "none", borderTop: "1px dashed #000", width: "100%", margin: "3px 0" }} />
            <div className="kot-meta-row"><span className="kot-meta-label">KOT Date</span><span className="kot-meta-colon">:</span><span className="kot-meta-value">{formatKotDateTime(printingKot.printedAt || printingKot.createdAt)}</span></div>
            <div className="kot-meta-row"><span className="kot-meta-label">Steward</span><span className="kot-meta-colon">:</span><span className="kot-meta-value">{printingKot.order?.stewardName || "-"}</span></div>
            <hr style={{ border: "none", borderTop: "1px dashed #000", width: "100%", margin: "3px 0" }} />
            {(Array.isArray(printingKot.items) ? printingKot.items : []).map((item: any, index: number) => (
              <div key={`print-kot-${index}`} className="kot-item-row">
                <span className="kot-item-prefix">{`${Number(item.quantity || 0)} - `}</span>
                <span className="kot-item-name">{item.itemName || "-"}</span>
              </div>
            ))}
            <hr style={{ border: "none", borderTop: "1px dashed #000", width: "100%", margin: "3px 0" }} />
          </div>
        )}
      </div>

      <div
        className="kot-wall-screen h-full flex flex-col text-white rounded-xl overflow-hidden"
        style={{ backgroundColor: kotWallColors.wallBackgroundColor }}
      >
        <div
          className="px-4 py-3 border-b border-[#d6cfbd] text-black"
          style={{ backgroundColor: kotWallColors.headerBackgroundColor }}
        >
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <h1 className="text-xl font-bold tracking-wide">KOT Wall</h1>
              <button
                onClick={() => loadKOTs(true)}
                disabled={loading}
                className="h-9 px-4 border border-[#8f846d] bg-[#f5efe2] hover:bg-[#efe6d6] text-[13px] font-semibold disabled:opacity-60"
              >
                Load KOTs
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
              <div>
                <label className="block text-[11px] font-semibold mb-1 uppercase tracking-wide text-[#5b513f]">
                  Table Number
                </label>
                <input
                  value={tableNumberFilter}
                  onChange={(e) => setTableNumberFilter(e.target.value)}
                  placeholder={searchMode === "serial" ? "KOT Serial Number" : "Table Number"}
                  className="w-full h-9 px-3 border border-[#b4aa96] bg-white text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1 uppercase tracking-wide text-[#5b513f]">
                  Room Number
                </label>
                <input
                  value={roomNumberFilter}
                  onChange={(e) => setRoomNumberFilter(e.target.value)}
                  placeholder="Room Number"
                  className="w-full h-9 px-3 border border-[#b4aa96] bg-white text-[13px]"
                />
              </div>
              <div className="md:col-span-2 flex flex-wrap gap-4 h-9 items-center px-1">
                <label className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#4f4637]">
                  <input
                    type="radio"
                    name="kot-search-mode"
                    checked={searchMode === "serial"}
                    onChange={() => setSearchMode("serial")}
                  />
                  KOT Serial Number
                </label>
                <label className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#4f4637]">
                  <input
                    type="radio"
                    name="kot-search-mode"
                    checked={searchMode === "table-room"}
                    onChange={() => setSearchMode("table-room")}
                  />
                  Table/Room Number
                </label>
              </div>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-4">
          {loading && kots.length === 0 ? null : kots.length === 0 ? (
            <div className="h-full flex items-center justify-center text-slate-300 text-sm">No KOTs found for the selected filters.</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {kots.map((kot) => {
                const items = Array.isArray(kot.items) ? kot.items : [];
                const totalItems = items.reduce((sum: number, item: any) => sum + Number(item.quantity || 0), 0);
                const totalAmount = items.reduce((sum: number, item: any) => {
                  const qty = Number(item.quantity || 0);
                  const rate = Number(item.price || 0);
                  const lineTotal = Number(item.itemTotal || qty * rate);
                  return sum + lineTotal;
                }, 0);
                const isSelected = selectedKotIds.has(kot.id);
                const isActive = activeKotId === kot.id;
                const isOpen = isKotOpen(kot);

                return (
                  <div
                    key={kot.id}
                    onClick={() => {
                      setActiveKotId(kot.id);
                      if (isOpen) {
                        toggleKotSelection(kot.id);
                      }
                    }}
                    className={`rounded-md border-2 cursor-pointer transition-all ${isSelected || isActive ? "shadow-[0_0_0_2px_rgba(244,63,94,0.25)]" : "border-slate-300"}`}
                    style={{
                      backgroundColor: kotWallColors.cardBackgroundColor,
                      color: kotWallColors.cardTextColor,
                      borderColor: kotWallColors.cardBorderColor,
                    }}
                  >
                    <div className="p-2 border-b border-slate-200 bg-slate-50 flex items-center gap-2 justify-end">
                      {!isOpen && (
                        <span className="h-7 px-2 inline-flex items-center border border-emerald-300 bg-emerald-50 text-emerald-700 text-[11px] font-semibold">
                          CONVERTED
                        </span>
                      )}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleKotSelection(kot.id);
                        }}
                        disabled={!isOpen}
                        className="h-7 px-2 border border-slate-300 text-[11px] font-semibold hover:bg-slate-100"
                      >
                        {isSelected ? "De-Select" : "Select"}
                      </button>
                      {(isAdmin || (systemSettings?.enableRestaurantModifyKOT ?? false)) && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleModifyKot(kot.id);
                          }}
                          disabled={!isOpen}
                          className="h-7 px-2 border border-slate-300 text-[11px] font-semibold hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          Modify
                        </button>
                      )}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handlePrintKot(kot);
                        }}
                        className="h-7 px-2 border border-slate-300 text-[11px] font-semibold hover:bg-slate-100"
                      >
                        Print
                      </button>
                      {(isAdmin || (systemSettings?.enableRestaurantCancelKOT ?? false)) && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCancelKot(kot.id);
                          }}
                          disabled={!isOpen}
                          className="h-7 px-2 border border-rose-300 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          Cancel
                        </button>
                      )}
                    </div>

                    <div className="p-3 space-y-2">
                      <div
                        className="font-mono text-[12px] border border-slate-300 p-2"
                        style={{
                          backgroundColor: kotWallColors.cardBackgroundColor,
                          color: kotWallColors.cardTextColor,
                        }}
                      >
                        <div className="text-center">{KOT_DASH}</div>
                        <h3 className="text-center text-[15px] font-bold">GUEST KOT</h3>
                        <div className="text-center">{KOT_DASH}</div>
                        <div>KOT No : {kot.kotNumber || "-"}</div>
                        <div>Status : {String(kot.status || "-").toUpperCase()}</div>
                        <div>Date   : {formatDateTime(kot.printedAt || kot.createdAt)}</div>
                        <div>Table  : {kot.order?.tableNumber || "-"}</div>
                        <div>Steward: {kot.order?.stewardName || "-"}</div>
                        <div className="text-center">{KOT_DASH}</div>
                        <div className="max-h-40 overflow-auto space-y-1">
                          {items.map((item: any, index: number) => (
                            <div key={`${kot.id}-item-${index}`} className="leading-tight break-words">
                              {`${Number(item.quantity || 0)} - ${item.itemName || "-"}`}
                            </div>
                          ))}
                        </div>
                        <div className="text-center">{KOT_DASH}</div>
                        <div>Total Items : {items.length}</div>
                        <div className="text-center">{KOT_DASH}</div>
                        <div className="text-center">Thank You</div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-[11px]">
                        <div><span className="font-bold">Steward:</span> {kot.order?.stewardName || "-"}</div>
                        <div><span className="font-bold">Remarks:</span> {kot.order?.remarks || "-"}</div>
                        <div><span className="font-bold">Guest:</span> {kot.order?.guestName || "-"}</div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="px-4 py-3 border-t border-slate-700 bg-[#050505] flex items-center justify-end gap-3">
          <div className="flex items-center gap-2">
            <button
              onClick={handleSelectAllOpen}
              disabled={loading || kots.length === 0}
              className="h-9 px-4 border border-slate-500 bg-slate-700 hover:bg-slate-600 text-[13px] font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Select All
            </button>
            <button
              onClick={handleClearSelection}
              disabled={selectedKotIds.size === 0}
              className="h-9 px-4 border border-slate-500 bg-slate-800 hover:bg-slate-700 text-[13px] font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Clear
            </button>
            <button
              onClick={handleGenerateBill}
              disabled={selectedOpenKotCount === 0}
              className="h-9 px-4 bg-[#d9c58f] hover:bg-[#ceb97f] text-black text-[13px] font-bold"
            >
              Generate Bill
            </button>
            <button
              onClick={handleExit}
              className="h-9 px-4 border border-slate-500 bg-slate-800 hover:bg-slate-700 text-[13px] font-semibold"
            >
              Exit
            </button>
          </div>
        </div>
      </div>

      {showBillPreview && invoiceToPreview && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm animate-in fade-in thermal-print-modal">
          <div className="bg-white w-full max-w-3xl rounded-xl shadow-2xl overflow-hidden flex flex-col thermal-print-shell">
            <div className="bg-[#C6A75E] px-6 py-4 flex items-center justify-between text-white no-thermal-print">
              <h2 className="text-xl font-bold">Invoice Preview</h2>
              <button
                onClick={() => setShowBillPreview(false)}
                className="p-1 hover:bg-white/20 rounded-full transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 bg-white max-h-[70vh] no-thermal-print">
              {renderThermalReceipt(invoiceToPreview)}
            </div>

            <div id="invoice-print-area" className="thermal-print-area" aria-hidden>
              {renderThermalReceipt(invoiceToPreview)}
            </div>

            <div className="p-6 bg-white border-t border-[#e2e8f0] flex gap-4 no-thermal-print">
              <button
                onClick={() => setShowBillPreview(false)}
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

      <Dialog open={showCancelDialog} onOpenChange={setShowCancelDialog}>
        <DialogContent className="sm:max-w-[425px] bg-[#fcfaf2] border-[#d6cfbd] p-0 overflow-hidden">
          <DialogHeader className="bg-[#b4aa96] px-6 py-4">
            <DialogTitle className="text-white flex items-center gap-2 text-lg">
              <AlertCircle className="w-5 h-5 text-red-200" />
              Cancel KOT
            </DialogTitle>
            <DialogDescription className="text-red-100 text-[13px]">
              This action will permanently remove the KOT.
            </DialogDescription>
          </DialogHeader>

          <div className="px-6 py-4 space-y-4">
            {kotToCancel && (
              <div className="bg-white border border-[#d6cfbd] p-3 rounded shadow-sm text-[13px] text-gray-700">
                <div className="flex justify-between border-b border-gray-100 pb-2 mb-2 font-semibold">
                  <span>No: {kotToCancel.kotNumber}</span>
                  <span>{formatKotDateTime(kotToCancel.createdAt)}</span>
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between">
                    <span className="text-gray-500">Table/Room:</span>
                    <span className="font-medium">{kotToCancel.order?.room?.roomNumber || kotToCancel.order?.tableNumber || "-"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Steward:</span>
                    <span className="font-medium">{kotToCancel.order?.stewardName || "-"}</span>
                  </div>
                  <div className="mt-2 pt-2 border-t border-gray-100">
                    <div className="text-gray-500 mb-1">Items:</div>
                    <div className="max-h-32 overflow-y-auto space-y-1">
                      {(kotToCancel.items || []).map((it: any, idx: number) => (
                        <div key={idx} className="flex justify-between text-xs">
                          <span>{it.quantity} x {it.itemName}</span>
                          <span>{formatCurrency(Number(it.price || 0) * Number(it.quantity || 0))}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <label className="text-[12px] font-bold text-gray-600 uppercase tracking-tight">
                Reason for Cancellation <span className="text-red-500">*</span>
              </label>
              <Textarea
                placeholder="e.g. Order changed, incorrect table, customer cancelled..."
                className="min-h-[100px] bg-white border-[#b4aa96] focus-visible:ring-[#8f846d] text-[13px] resize-none"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
              />
            </div>
          </div>

          <DialogFooter className="bg-gray-50 px-6 py-4 gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setShowCancelDialog(false)}
              className="bg-white border border-gray-300 hover:bg-gray-100 text-gray-700 text-[13px] h-9 px-4 rounded-md"
            >
              Close
            </Button>
            <Button
              onClick={confirmCancelKot}
              disabled={loading || cancelReason.trim().length < 3}
              className="bg-red-600 hover:bg-red-700 text-white font-bold text-[13px] h-9 px-6 rounded-md shadow-sm disabled:opacity-50"
            >
              {loading ? "Cancelling..." : "Cancel KOT"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}

export default RoomKOTWall;
