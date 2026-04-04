import { useNavigate } from "react-router";
import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { AppLayout } from "../layouts/AppLayout";
import { useAuth } from "../contexts/AuthContext";
import { usePMS, Hotel } from "../contexts/PMSContext";
import api from "../services/api";
import { Building2, ChevronDown, RefreshCw, ClipboardPlus, HandCoins, X, CheckCircle, Printer, PlusCircle } from "lucide-react";
import { toast } from "sonner";

export function RestaurantRoomSelector() {
    const { user, currentHotelId, setCurrentHotelId } = useAuth();
    const { hotels, updateHotel, systemSettings, rooms, restaurantTables } = usePMS();


    const navigate = useNavigate();
    const [allHotelsRooms, setAllHotelsRooms] = useState<any[]>([]);
    const [isRoomsLoading, setIsRoomsLoading] = useState(false);
    const [allKOTs, setAllKOTs] = useState<any[]>([]);
    const [showCleanConfirm, setShowCleanConfirm] = useState(false);
    const [roomToClean, setRoomToClean] = useState<any | null>(null);
    const [contextMenu, setContextMenu] = useState<{ x: number; y: number; item: any } | null>(null);
    const clickTimersRef = useRef<Record<string, NodeJS.Timeout>>({});

    // Added: Shift KOT states
    const [showShiftModal, setShowShiftModal] = useState(false);
    const [shiftSource, setShiftSource] = useState<any>(null);
    const [destHotelId, setDestHotelId] = useState<string>(currentHotelId || "");
    const [destType, setDestType] = useState<'room' | 'table'>('room');
    const [destId, setDestId] = useState('');
    const [destRooms, setDestRooms] = useState<any[]>([]);
    const [destTables, setDestTables] = useState<any[]>([]);
    const [isShifting, setIsShifting] = useState(false);
    
    // Polling and Status State
    const [roomStatuses, setRoomStatuses] = useState<Record<string, 'FREE' | 'ACTIVE_KOT' | 'BILLED'>>({});
    const pollingTimerRef = useRef<NodeJS.Timeout | null>(null);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const CLEANED_TABLES_KEY = `restaurant_cleaned_tables_${user?.id || "anon"}`;
    const [cleanedTableKeys, setCleanedTableKeys] = useState<string[]>(() => {
        try {
            const raw = localStorage.getItem(CLEANED_TABLES_KEY);
            const parsed = raw ? JSON.parse(raw) : [];
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    });

    const getTableCleanKey = useCallback((hotelId: string, tableNumber: string) => {
        return `${String(hotelId || "all")}::${String(tableNumber || "").trim()}`;
    }, []);

    const saveCleanedTableKeys = useCallback((next: string[]) => {
        setCleanedTableKeys(next);
        try {
            localStorage.setItem(CLEANED_TABLES_KEY, JSON.stringify(next));
        } catch {
            // Ignore localStorage failures.
        }
    }, [CLEANED_TABLES_KEY]);

    useEffect(() => {
        try {
            const raw = localStorage.getItem(CLEANED_TABLES_KEY);
            const parsed = raw ? JSON.parse(raw) : [];
            setCleanedTableKeys(Array.isArray(parsed) ? parsed : []);
        } catch {
            setCleanedTableKeys([]);
        }
    }, [CLEANED_TABLES_KEY]);

    const isH4U = user?.role === "admin" || user?.role === "super_admin";
    const isRestaurantAdmin = user?.role === "restaurant_admin";
    const BOSS_MODE_VIEW_KEY = `pos_boss_mode_view_${user?.id || "anon"}`;
    const [bossModeViewEnabled, setBossModeViewEnabled] = useState<boolean>(() => {
        if (!isH4U) return false;
        try {
            return localStorage.getItem(BOSS_MODE_VIEW_KEY) === "true";
        } catch {
            return false;
        }
    });

    useEffect(() => {
        const handler = (evt: Event) => {
            const ce = evt as CustomEvent<{ enabled: boolean }>;
            if (!ce.detail || typeof ce.detail.enabled !== "boolean") return;
            setBossModeViewEnabled(ce.detail.enabled);
        };
        window.addEventListener("pos-boss-mode-view-change", handler as any);
        return () => window.removeEventListener("pos-boss-mode-view-change", handler as any);
    }, []);

    const visibleHotels = useMemo(() => {
        const role = String(user?.role || "");
        const currentUserId = String(user?.id || "");
        if (role !== "admin" || !currentUserId) {
            return hotels;
        }

        const owned = hotels.filter((hotel: any) => {
            const adminId = String(hotel?.adminId || "");
            const createdBy = String(hotel?.createdBy || "");
            if (adminId) return adminId === currentUserId;
            if (createdBy) return createdBy === currentUserId;
            return true;
        });

        return owned.length > 0 ? owned : hotels;
    }, [hotels, user?.id, user?.role]);

    const currentUserHotel = visibleHotels.find(h => h.id === currentHotelId);
    const isPosBossMode = currentUserHotel?.posBossMode === true;
    const adminHasPosBossMode = visibleHotels.some(h => h.posBossMode === true);
    const isBossAdmin = isH4U ? (bossModeViewEnabled && adminHasPosBossMode) : (user?.role === "admin" || isPosBossMode || isRestaurantAdmin);

    const availableHotels = visibleHotels;
    const [isUpdatingShowRooms, setIsUpdatingShowRooms] = useState(false);

    const fetchRoomStatuses = useCallback(async () => {
        if (!currentHotelId && !availableHotels.length) return;
        try {
            const fetchHotelId = currentHotelId || 'all';
            const adminId = user?.hotel?.adminId || (user as any)?.adminId;
            const params: any = fetchHotelId === 'all' ? { adminId, hotelId: 'all' } : { hotelId: fetchHotelId };

            const response = await api.get('/restaurant/room-statuses', { params });
            if (response.data?.status === 'success') {
                setRoomStatuses(response.data.data || {});
            }
        } catch (err) {
            console.error('Polling room statuses failed:', err);
        }
    }, [currentHotelId, availableHotels.length, user]);

    const handleRefresh = async () => {
        setIsRefreshing(true);
        await Promise.all([
            fetchRoomStatuses(),
            fetchRoomAndKotData()
        ]);
        setIsRefreshing(false);
    };

    useEffect(() => {
        fetchRoomStatuses();
        pollingTimerRef.current = setInterval(fetchRoomStatuses, 8000); // 8 second polling
        return () => {
            if (pollingTimerRef.current) clearInterval(pollingTimerRef.current);
        };
    }, [fetchRoomStatuses]);

    const handleToggleShowAllRooms = async (newValue: boolean) => {
        if (!currentHotelId || isUpdatingShowRooms) return;
        setIsUpdatingShowRooms(true);
        try {
            await updateHotel(currentHotelId, { showAllRooms: newValue });
            handleRefresh();
        } catch (err) {
            console.error("Failed to update showAllRooms setting:", err);
            toast.error("Failed to update setting");
        } finally {
            setIsUpdatingShowRooms(false);
        }
    };

    const hasAutoSelected = useRef(false);
    useEffect(() => {
        if (!hasAutoSelected.current && currentHotelId === null) {
            hasAutoSelected.current = true;
            if (user?.hotelId) {
                setCurrentHotelId(user.hotelId);
            }
            else if (availableHotels.length > 0 && (systemSettings?.enableRestaurantMultiHotel || isBossAdmin)) {
                setCurrentHotelId(availableHotels[0].id);
            }
        }
    }, [availableHotels, systemSettings, user?.hotelId, isBossAdmin, currentHotelId, setCurrentHotelId]);

    const activeHotel = currentHotelId
        ? availableHotels.find((h) => String(h.id) === String(currentHotelId))
        : { name: isBossAdmin ? "All Hotels (Consolidated)" : "Unknown Hotel", showAllRooms: false } as Hotel;

    const currentHotelRooms = useMemo(() => {
        return rooms
            .filter((r: any) => !currentHotelId || r.hotelId === currentHotelId)
            .map((r: any) => ({
                id: r.id,
                roomNumber: r.roomNumber,
                restaurantStatus: r.restaurantStatus,
                bookings: r.bookings || [],
                status: r.status,
                hotelId: r.hotelId,
            }));
    }, [rooms, currentHotelId]);

    const getRestaurantRooms = useCallback(() => {
        const roomsToFilter = allHotelsRooms.length > 0 ? allHotelsRooms : currentHotelRooms;

        return roomsToFilter.filter((r: any) => {
            const hotelIdStr = String(r.hotelId || "");
            const roomHotel = availableHotels.find(h => String(h.id) === hotelIdStr);
            const hotelShowAll = roomHotel ? roomHotel.showAllRooms === true : false;

            if (hotelShowAll) return true;

            const roomStatus = String(r?.status || "").toLowerCase();
            const hasCheckedInBooking = r.bookings?.some((b: any) => {
                const bStatus = String(b.status || "").toLowerCase();
                return bStatus === "checked_in" || bStatus === "checked-in" || bStatus === "occupied";
            });

            if (hasCheckedInBooking) return true;
            return roomStatus === "occupied" || roomStatus === "checked-in" || roomStatus === "checked_in";
        });

    }, [allHotelsRooms, currentHotelRooms, availableHotels]);

    const showAllRooms = activeHotel?.showAllRooms === true;
    const filteredRooms = useMemo(() => getRestaurantRooms(), [getRestaurantRooms]);

    const roomGroups = useMemo(() => {
        if (currentHotelId) {
            const hotelName = activeHotel?.name || "Rooms";
            const selectedHotelRooms = filteredRooms.filter(
                (room: any) => String(room.hotelId) === String(currentHotelId)
            );
            return [{ hotelId: currentHotelId, hotelName, rooms: selectedHotelRooms }];
        }

        const groups: any[] = [];
        availableHotels.forEach(hotel => {
            const hotelRooms = filteredRooms.filter(r => String(r.hotelId) === String(hotel.id));
            if (hotelRooms.length > 0) {
                groups.push({
                    hotelId: hotel.id,
                    hotelName: hotel.name,
                    rooms: hotelRooms
                });
            }
        });
        return groups;
    }, [activeHotel?.name, currentHotelId, filteredRooms, availableHotels]);

    const tableHotelGroups = useMemo(() => {
        const hotelsToProcess = currentHotelId
            ? availableHotels.filter(h => String(h.id) === String(currentHotelId))
            : availableHotels;

        return hotelsToProcess.map(h => ({
            hotelId: h.id,
            hotelName: h.name,
            tables: restaurantTables.filter(t => String(t.hotelId) === String(h.id) && t.isActive)
        })).filter(group => group.tables.length > 0);
    }, [currentHotelId, availableHotels, restaurantTables]);

    const fetchRoomAndKotData = useCallback(async () => {
        const safeHotelId = currentHotelId && currentHotelId !== 'all' ? currentHotelId : null;
        const safeAdminId = user?.hotel?.adminId || (user as any)?.adminId;

        if (!safeHotelId && !safeAdminId) return;

        setIsRoomsLoading(true);
        try {
            const fetchHotelId = currentHotelId || 'all';
            const params = fetchHotelId === 'all'
                ? { hotelId: 'all', adminId: safeAdminId }
                : { hotelId: fetchHotelId };

            try {
                const response = await api.get("/restaurant/rooms", { params });
                const selectedHotelRooms = (response?.data?.data || []).map((r: any) => ({
                    id: r.id,
                    roomNumber: r.roomNumber,
                    restaurantStatus: r.restaurantStatus,
                    bookings: r.bookings || [],
                    status: r.status,
                    hotelId: r.hotelId || r.hotel?.id || (currentHotelId || r.hotelId),
                }));
                setAllHotelsRooms(selectedHotelRooms);
            } catch (err) {
                console.error('Hotel rooms fetch failed:', err);
            }

            // Added: room card color based on KOT status
            // red=open KOT, yellow=bill done (CONVERTED), default=ready
            // Use direct api calls to avoid the isFetchingKOTsRef concurrency guard in getKOTs
            try {
                const adminId = user?.hotel?.adminId || (user as any)?.adminId;
                const kotParams: any = {};
                if (fetchHotelId !== 'all') kotParams.hotelId = fetchHotelId;
                if (adminId) kotParams.adminId = adminId;
                const kotHeader = fetchHotelId !== 'all'
                    ? { headers: { 'X-Hotel-ID': fetchHotelId } }
                    : { headers: { 'X-Hotel-ID': 'all' } };

                const [openRes, convertedRes] = await Promise.all([
                    api.get('/restaurant/kots', { params: { ...kotParams, status: 'OPEN' }, ...kotHeader }).catch(() => ({ data: { data: [] as any[] } })),
                    api.get('/restaurant/kots', { params: { ...kotParams, status: 'CONVERTED' }, ...kotHeader }).catch(() => ({ data: { data: [] as any[] } })),
                ]);

                const openKots = openRes.data?.data || [];
                const convertedKots = convertedRes.data?.data || [];
                const allFetched = [...openKots, ...convertedKots];
                const relevantKots = currentHotelId
                    ? allFetched.filter((kot: any) => kot.hotelId === currentHotelId)
                    : allFetched;
                setAllKOTs(relevantKots);
            } catch (err) {
                console.error('KOT fetch failed:', err);
            }

        } finally {
            setIsRoomsLoading(false);
        }
    }, [currentHotelId, user]);


    useEffect(() => {
        fetchRoomAndKotData();
    }, [currentHotelId, fetchRoomAndKotData]);

    // Added: listen for KOT/bill events to refresh room card colors immediately
    useEffect(() => {
        const refresh = () => {
            fetchRoomAndKotData();
            fetchRoomStatuses();
        };
        window.addEventListener('kot-created', refresh);
        window.addEventListener('restaurant:kots-updated', refresh);
        window.addEventListener('restaurant:billed-rooms-updated', refresh);
        return () => {
            window.removeEventListener('kot-created', refresh);
            window.removeEventListener('restaurant:kots-updated', refresh);
            window.removeEventListener('restaurant:billed-rooms-updated', refresh);
        };
    }, [fetchRoomAndKotData, fetchRoomStatuses]);

    // Fetch rooms/tables when dest hotel changes for Shift KOT modal
    useEffect(() => {
        if (!showShiftModal || !destHotelId) return;

        const fetchDestOptions = async () => {
            try {
                const [roomsRes, tablesRes] = await Promise.all([
                    api.get('/restaurant/rooms', { 
                        params: { hotelId: destHotelId } 
                    }),
                    api.get('/restaurant/tables', { 
                        params: { hotelId: destHotelId } 
                    })
                ]);
                setDestRooms(roomsRes.data?.data || []);
                setDestTables(tablesRes.data?.data || []);
            } catch (err) {
                console.error('Fetch dest options error:', err);
                toast.error("Failed to fetch destination options");
            }
        };

        fetchDestOptions();
    }, [destHotelId, showShiftModal]);

    const getPosPath = () => {
        return user?.role === "admin" ? "/admin/restaurant/pos" : "/hotel/restaurant/pos";
    };

    const handleRoomSelect = (item: any) => {
        const params = new URLSearchParams();
        const targetHotelId = String(item?.hotelId || currentHotelId || "");
        if (targetHotelId) params.set("hotelId", targetHotelId);

        if (item?.isTable) {
            // Starting a new table order should remove any previous cleaned marker.
            const tableNumber = String(item?.tableId || item?.roomNumber || "").trim();
            const cleanKey = getTableCleanKey(targetHotelId, tableNumber);
            if (cleanedTableKeys.includes(cleanKey)) {
                saveCleanedTableKeys(cleanedTableKeys.filter((k) => k !== cleanKey));
            }
            params.set("tableId", String(item?.tableId || item?.roomNumber || "").trim());
        } else {
            params.set("roomId", String(item?.id || ""));
        }

        const selectedRoomId = item?.isTable ? undefined : String(item?.id || "");
        const selectedTableId = item?.isTable ? String(item?.tableId || item?.roomNumber || "").trim() : undefined;
        const selectedRoomName = item?.isTable ? undefined : String(item?.roomNumber || "").trim();

        console.log("Navigating to POS from Room Selector:", {
            targetHotelId,
            params: params.toString(),
            state: {
                selectedRoomId,
                selectedTableId,
                selectedRoomName,
                hotelId: targetHotelId,
            }
        });

        navigate(`${getPosPath()}?${params.toString()}`, {
            state: {
                selectedRoomId,
                selectedTableId,
                selectedRoomName,
                hotelId: targetHotelId,
            }
        });
    };

    // Added: card color based on KOT status
    // red=open KOT, yellow=bill done (CONVERTED), default=ready
    const getItemKOTStatus = (item: any): 'ACTIVE_KOT' | 'BILLED' | 'FREE' => {
        const itemId = String(item?.id || "");
        const selectedHotelIdForFilter = String(currentHotelId || "");
        const itemHotelId = String(item?.hotelId || selectedHotelIdForFilter || "");

        const itemKOTs = allKOTs.filter((kot: any) => {
            const orderRoomId = String(kot?.order?.roomId || kot?.roomId || "");
            const kotTableNumber = String(kot?.order?.tableNumber || kot?.tableNumber || "").trim();
            const kotHotelId = String(kot?.hotelId || "");

            if (selectedHotelIdForFilter && kotHotelId !== selectedHotelIdForFilter) return false;
            if (itemHotelId && kotHotelId !== itemHotelId) return false;

            if (item?.isTable) {
                const itemTableNumber = String(item.tableId || item.roomNumber || "").trim();
                return kotTableNumber === itemTableNumber;
            }

            return orderRoomId === itemId;
        });

        const hasOpenKOT = itemKOTs.some((k: any) => String(k.status || '').toUpperCase() === 'OPEN');
        const hasConvertedKOT = itemKOTs.some((k: any) => String(k.status || '').toUpperCase() === 'CONVERTED');

        if (item?.isTable) {
            const tableNumber = String(item.tableId || item.roomNumber || "").trim();
            const tableHotelId = String(item.hotelId || selectedHotelIdForFilter || "");
            const cleanedKey = getTableCleanKey(tableHotelId, tableNumber);
            const isMarkedCleaned = cleanedTableKeys.includes(cleanedKey);
            if (isMarkedCleaned) return 'FREE';
            if (hasOpenKOT) return 'ACTIVE_KOT';
            if (!hasOpenKOT && hasConvertedKOT && !isMarkedCleaned) return 'BILLED';
            return 'FREE';
        }

        if (hasOpenKOT) return 'ACTIVE_KOT';
        if (!hasOpenKOT && hasConvertedKOT) return 'BILLED';
        return 'FREE';
    };

    const getCardStatus = (item: any, overrideStatus?: string): 'ACTIVE_KOT' | 'BILLED' | 'FREE' => {
        const itemId = String(item?.id || "");
        // Both room + table cards should strictly follow KOT lifecycle:
        // OPEN -> red, CONVERTED -> yellow, no KOT -> default.
        const kotStatus = getItemKOTStatus(item);
        if (item?.isTable) return kotStatus;
        if (kotStatus !== 'FREE') return kotStatus;

        // Fallback for room cards.
        return (overrideStatus || roomStatuses[itemId] || 'FREE') as 'ACTIVE_KOT' | 'BILLED' | 'FREE';
    };

    const isCardBilled = (item: any) => getCardStatus(item) === 'BILLED';
    const isCardKotCut = (item: any) => getCardStatus(item) === 'ACTIVE_KOT';

    const getKOTWallPath = () => {
        return user?.role === "admin" ? "/admin/restaurant/kot-wall" : "/hotel/restaurant/kot-wall";
    };

    const handleRoomCardClick = (room: any) => {
        const roomId = room.id;
        const polledStatus = roomStatuses[roomId];
        const cardStatus = getCardStatus(room, polledStatus);

        if (cardStatus === 'BILLED') {
            setRoomToClean(room);
            setShowCleanConfirm(true);
            return;
        }

        if (clickTimersRef.current[roomId]) {
            window.clearTimeout(clickTimersRef.current[roomId]);
        }

        clickTimersRef.current[roomId] = setTimeout(() => {
            handleRoomSelect(room);
            delete clickTimersRef.current[roomId];
        }, 220);
    };

    const handleShiftKOT = async () => {
        if (!destId) {
            toast.error('Please select destination room or table');
            return;
        }

        try {
            setIsShifting(true);

            await api.post('/restaurant/kots/shift', {
                sourceType: shiftSource.type,
                sourceId: shiftSource.type === 'room' ? shiftSource.item.id : shiftSource.item.roomNumber,
                sourceHotelId: shiftSource.item.hotelId,
                destType,
                destId,
                destHotelId,
            });

            toast.success('KOT(s) transferred successfully');
            setShowShiftModal(false);
            setShiftSource(null);
            setDestId('');

            // Refresh room and KOT data immediately
            await fetchRoomAndKotData();
            await fetchRoomStatuses();

        } catch (err: any) {
            toast.error('Failed to shift KOT: ' + (err.response?.data?.error || err.message));
        } finally {
            setIsShifting(false);
        }
    };

    const handleContextMenu = (event: React.MouseEvent, item: any) => {
        event.preventDefault();
        setContextMenu({ x: event.clientX, y: event.clientY, item });
    };

    const handleConfirmCleaned = async () => {
        const itemId = String(roomToClean?.id || "");
        if (!itemId) {
            setShowCleanConfirm(false);
            setRoomToClean(null);
            return;
        }

        const isTable = !!roomToClean?.isTable;
        const currentHotelIdForApi = roomToClean?.hotelId || currentHotelId;
        const tableNumber = String(roomToClean?.tableId || roomToClean?.roomNumber || "").trim();

        // Always reset UI state immediately so the card returns to default color.
        setRoomStatuses(prev => ({ ...prev, [itemId]: 'FREE' }));
        setAllKOTs(prev => prev.filter((k: any) => {
            const kotRoomId = String(k?.order?.roomId || k?.roomId || "");
            const kotTableNumber = String(k?.order?.tableNumber || k?.tableNumber || "").trim();
            const kotHotelId = String(k?.hotelId || "");
            const targetHotelId = String(currentHotelIdForApi || "");

            if (isTable) {
                return !(kotTableNumber === tableNumber && (!targetHotelId || kotHotelId === targetHotelId));
            }
            return kotRoomId !== itemId;
        }));

        try {
            if (!isTable) {
                // Clear room DB status for room cards only.
                await api.put(`/restaurant/rooms/${itemId}/clear-status`, { hotelId: currentHotelIdForApi });
                // Best-effort server cleanup of converted KOTs for this room.
                await api.patch('/restaurant/kots/clear-room', {
                    roomId: itemId,
                    hotelId: currentHotelIdForApi,
                }).catch((err) => {
                    console.warn('[clear-room KOTs]', err?.response?.data?.error || err.message);
                });
            } else {
                // Persist cleaned table state in local storage to survive refresh even if backend
                // does not support table clear for converted KOTs.
                const cleanKey = getTableCleanKey(String(currentHotelIdForApi || ""), tableNumber);
                if (!cleanedTableKeys.includes(cleanKey)) {
                    saveCleanedTableKeys([...cleanedTableKeys, cleanKey]);
                }

                // Cancel any OPEN KOTs for this table using DELETE (same as KOTs page "Cancel KOT").
                const targetHotelId = String(currentHotelIdForApi || "");
                const openTableKots = allKOTs.filter((k: any) => {
                    const kotTableNumber = String(k?.order?.tableNumber || k?.tableNumber || "").trim();
                    const kotHotelId = String(k?.hotelId || "");
                    const kotStatus = String(k?.status || "").toUpperCase();
                    const tableMatches = kotTableNumber === tableNumber;
                    const hotelMatches = !targetHotelId || kotHotelId === targetHotelId;
                    return kotStatus === "OPEN" && tableMatches && hotelMatches;
                });

                if (openTableKots.length > 0) {
                    const headers: any = {};
                    if (currentHotelIdForApi) headers["X-Hotel-ID"] = currentHotelIdForApi;
                    const results = await Promise.allSettled(
                        openTableKots.map((k: any) => api.delete(`/restaurant/kots/${k.id}`, { headers }))
                    );
                    const failed = results.filter((r) => r.status === "rejected").length;
                    if (failed > 0) console.warn(`[table-clean] failed to delete ${failed}/${openTableKots.length} OPEN KOTs`);
                }
            }
            // Sync with server after clean so status persists across refreshes.
            await Promise.all([fetchRoomAndKotData(), fetchRoomStatuses()]);
            toast.success(isTable ? "Table marked as cleaned" : "Room marked as cleaned");
        } catch (err) {
            console.error("Failed to clear room/table status:", err);
            // UI already reset to FREE to keep flow smooth; backend sync can recover on next refresh.
            toast.error("Cleaned locally, but server update failed");
        } finally {
            setShowCleanConfirm(false);
            setRoomToClean(null);
        }
    };


    const handleCancelCleaned = () => {
        setShowCleanConfirm(false);
        setRoomToClean(null);
    };

    const handleRoomCardDoubleClick = (room: any) => {
        if (isCardBilled(room)) {
            setRoomToClean(room);
            setShowCleanConfirm(true);
            return;
        }

        if (clickTimersRef.current[room.id]) {
            window.clearTimeout(clickTimersRef.current[room.id]);
            delete clickTimersRef.current[room.id];
        }

        const params = new URLSearchParams();
        const targetHotelId = String(room?.hotelId || currentHotelId || "");
        if (targetHotelId) params.set("hotelId", targetHotelId);
        if (room?.isTable) {
            params.set("sourceType", "table");
            params.set("tableNumber", String(room.tableId || room.roomNumber || ""));
        } else {
            params.set("roomNumber", String(room.roomNumber || ""));
            params.set("tableNumber", String(room.roomNumber || ""));
        }
        params.set("returnTo", user?.role === "admin" ? "/admin/restaurant/rooms" : "/hotel/restaurant/rooms");

        navigate(`${getKOTWallPath()}?${params.toString()}`);
    };

    const handleContextAction = (action: "add" | "bill" | "clean" | "modify" | "cancel") => {
        if (!contextMenu?.item) {
            setContextMenu(null);
            return;
        }

        const target = contextMenu.item;
        if (action === "add" || action === "modify") {
            handleRoomCardClick(target);
        } else if (action === "bill") {
            handleRoomCardDoubleClick(target);
        } else if (action === "clean") {
            setRoomToClean(target);
            setShowCleanConfirm(true);
        }

        setContextMenu(null);
    };

    useEffect(() => {
        return () => {
            Object.values(clickTimersRef.current).forEach((timerId) => {
                window.clearTimeout(timerId);
            });
            clickTimersRef.current = {};
        };
    }, []);

    useEffect(() => {
        const closeContextMenu = () => {
            setContextMenu(null);
        };
        if (contextMenu) {
            window.addEventListener("click", closeContextMenu);
        }
        return () => {
            window.removeEventListener("click", closeContextMenu);
        };
    }, [contextMenu]);

    const SkeletonGrid = ({ count = 10 }: { count?: number }) => {
        return (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-6">
                {Array.from({ length: count }).map((_, i) => (
                    <div key={i} className="aspect-square bg-white rounded-none border border-slate-200 p-3 sm:p-4 animate-pulse">
                        <div className="flex justify-between items-start mb-4">
                            <div className="h-6 w-10 bg-slate-100 rounded-sm" />
                            <div className="h-4 w-4 bg-slate-100 rounded-full" />
                        </div>
                        <div className="mt-auto">
                            <div className="h-5 w-20 bg-slate-50 rounded-sm mb-2" />
                            <div className="h-3 w-16 bg-slate-50 rounded-sm" />
                        </div>
                    </div>
                ))}
            </div>
        );
    };

    return (
        <AppLayout title="Room Selection">
            <div className="h-full flex flex-col bg-slate-50">
                {/* Header */}
                <div className="bg-white border-b border-slate-200 p-4 shrink-0 flex items-center justify-between">
                    <div className="flex z-[50] items-center justify-between w-full max-w-7xl mx-auto px-6">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-lg bg-[#C6A75E]/10 flex items-center justify-center">
                                <Building2 className="w-5 h-5 text-[#C6A75E]" />
                            </div>
                            <div>
                                <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                                    {activeHotel ? activeHotel.name : "All Hotels"}
                                </h1>
                                <p className="text-sm text-slate-500 font-medium">Choose a currently checked-in room to associate with the new order.</p>
                            </div>
                        </div>

                        <div className="flex items-center gap-2">
                            {["admin", "super_admin", "hotel_manager"].includes(String(user?.role || "").toLowerCase()) && (
                                <div className="flex items-center gap-2 mr-4 bg-slate-100 px-3 py-1.5 rounded-xl border border-slate-200">
                                    <span className="text-xs font-semibold text-slate-600 uppercase tracking-wider">Show All Rooms</span>
                                    <button
                                        onClick={() => handleToggleShowAllRooms(!showAllRooms)}
                                        disabled={isUpdatingShowRooms}
                                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${showAllRooms ? "bg-[#C6A75E]" : "bg-slate-300"} ${isUpdatingShowRooms ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
                                    >
                                        <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${showAllRooms ? "translate-x-6" : "translate-x-1"}`} />
                                    </button>
                                </div>
                            )}

                            <button
                                onClick={handleRefresh}
                                disabled={isRefreshing}
                                className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 text-slate-700 text-sm rounded-xl font-medium hover:border-[#C6A75E] transition-colors focus:outline-none focus:ring-2 focus:ring-[#C6A75E]/20"
                            >
                                <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                                Refresh
                            </button>

                            {(isBossAdmin || systemSettings?.enableRestaurantMultiHotel) && availableHotels.length > 0 && (
                                <div className="relative group">
                                    <select
                                        value={currentHotelId || ""}
                                        onChange={(e) => setCurrentHotelId(e.target.value === "" ? null : e.target.value)}
                                        className="appearance-none pl-4 pr-10 py-2.5 bg-white border border-slate-200 text-slate-700 text-sm rounded-xl font-medium cursor-pointer hover:border-[#C6A75E] transition-colors focus:outline-none focus:ring-2 focus:ring-[#C6A75E]/20"
                                    >
                                        <option value="">All Hotels</option>
                                        {availableHotels.map((hotel: Hotel) => (
                                            <option key={hotel.id} value={hotel.id}>{hotel.name}</option>
                                        ))}
                                    </select>
                                    <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none group-hover:text-[#C6A75E] transition-colors" />
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto p-6">
                    <div className="max-w-7xl mx-auto">
                        {isRoomsLoading && filteredRooms.length === 0 ? (
                            <SkeletonGrid />
                        ) : (
                            <div className="space-y-8">
                                {tableHotelGroups.length > 0 && (
                                    <section>
                                        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 mb-4">Tables</h2>
                                        {tableHotelGroups.map((hotelGroup) => (
                                            <div key={`tables-${hotelGroup.hotelId}`} className="mb-6 last:mb-0">
                                                {!currentHotelId && (
                                                    <div className="flex items-center gap-2 mb-3">
                                                        <div className="h-4 w-1 bg-[#C6A75E] rounded-full" />
                                                        <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider">{hotelGroup.hotelName}</h3>
                                                    </div>
                                                )}
                                                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-6">
                                                    {hotelGroup.tables.map((t: any) => {
                                                        const table = {
                                                            id: `table:${hotelGroup.hotelId}:${t.name}`,
                                                            tableId: t.name,
                                                            roomNumber: t.name,
                                                            isTable: true,
                                                            hotelId: hotelGroup.hotelId,
                                                        };
                                                        const cardStatus = getCardStatus(table);
                                                        const styles = cardStatus === 'ACTIVE_KOT' 
                                                            ? { bg: '#EF4444', text: '#ffffff' } 
                                                            : cardStatus === 'BILLED' 
                                                            ? { bg: '#F59E0B', text: '#ffffff' } 
                                                            : { bg: '#3B82F6', text: '#ffffff' };
 
                                                        return (
                                                            <button
                                                                key={table.id}
                                                                onClick={() => handleRoomCardClick(table)}
                                                                onDoubleClick={() => handleRoomCardDoubleClick(table)}
                                                                onContextMenu={(e) => handleContextMenu(e, table)}
                                                                style={{ backgroundColor: styles.bg, color: styles.text }}
                                                                className="aspect-square p-3 sm:p-5 rounded-none border-none shadow-sm hover:shadow-md transition-all text-left flex flex-col justify-between relative overflow-hidden group"
                                                            >
                                                                <p className="text-base sm:text-xl font-bold leading-tight">Table {table.roomNumber}</p>
                                                                <div className="pt-2 sm:pt-4 border-t border-white/20">
                                                                    <p className="text-xs sm:text-base font-semibold opacity-90 truncate">Walk-in</p>
                                                                </div>
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        ))}
                                    </section>
                                )}

                                <section>
                                    <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 mb-4">Rooms</h2>
                                    {roomGroups.map((group) => (
                                        <div key={`rooms-${group.hotelId}`} className="mb-6 last:mb-0">
                                            {!currentHotelId && (
                                                <div className="flex items-center gap-2 mb-3">
                                                    <div className="h-4 w-1 bg-[#C6A75E] rounded-full" />
                                                    <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider">{group.hotelName}</h3>
                                                </div>
                                            )}
                                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-6">
                                                {group.rooms.map((room: any) => {
                                                    const cardStatus = getCardStatus(room);
                                                    const styles = cardStatus === 'ACTIVE_KOT' 
                                                        ? { bg: '#EF4444', text: '#ffffff' } 
                                                        : cardStatus === 'BILLED' 
                                                        ? { bg: '#F59E0B', text: '#ffffff' } 
                                                        : { bg: '#3B82F6', text: '#ffffff' };
 
                                                    return (
                                                        <button
                                                            key={room.id}
                                                            onClick={() => handleRoomCardClick(room)}
                                                            onDoubleClick={() => handleRoomCardDoubleClick(room)}
                                                            onContextMenu={(e) => handleContextMenu(e, room)}
                                                            style={{ backgroundColor: styles.bg, color: styles.text }}
                                                            className="aspect-square p-3 sm:p-5 rounded-none border-none shadow-sm hover:shadow-md transition-all text-left flex flex-col justify-between relative overflow-hidden group"
                                                        >
                                                            <p className="text-base sm:text-xl font-bold leading-tight">Room {room.roomNumber}</p>
                                                            <div className="pt-2 sm:pt-4 border-t border-white/20">
                                                                <p className="text-xs sm:text-base font-semibold opacity-90 truncate">
                                                                    {room.bookings?.[0]?.guestName || room.bookings?.[0]?.guest?.name || "No Guest"}
                                                                </p>
                                                            </div>
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    ))}
                                </section>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {contextMenu && (
                <div
                    className="fixed z-[120] w-52 bg-white border border-slate-200 rounded-lg shadow-xl py-1"
                    style={{ left: contextMenu.x, top: contextMenu.y }}
                    onClick={(e) => e.stopPropagation()}
                >
                    {isCardBilled(contextMenu.item) ? (
                        <>
                            <button onClick={() => handleContextAction("clean")} className="w-full px-3 py-2 text-left text-sm text-green-600 hover:bg-green-50 flex items-center gap-2">
                                <CheckCircle className="w-4 h-4" /> Mark as Cleaned
                            </button>
                            <button onClick={() => handleContextAction("bill")} className="w-full px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2">
                                <Printer className="w-4 h-4" /> Re-print Bill
                            </button>
                        </>
                    ) : isCardKotCut(contextMenu.item) ? (
                        <>
                            <button onClick={() => handleContextAction("modify")} className="w-full px-3 py-2 text-left text-sm text-blue-600 hover:bg-blue-50 flex items-center gap-2">
                                <ClipboardPlus className="w-4 h-4" /> Modify KOT / Add Items
                            </button>
                            <button onClick={() => handleContextAction("bill")} className="w-full px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2">
                                <HandCoins className="w-4 h-4" /> Generate Bill
                            </button>
                            <button
                                onClick={() => {
                                    setShiftSource({
                                        item: contextMenu.item,
                                        type: contextMenu.item.isTable ? 'table' : 'room'
                                    });
                                    setDestHotelId(String(contextMenu.item.hotelId || currentHotelId || ""));
                                    setShowShiftModal(true);
                                    setContextMenu(null);
                                }}
                                className="w-full px-3 py-2 text-left text-sm text-[#3b82f6] hover:bg-blue-50 flex items-center gap-2"
                            >
                                <RefreshCw className="w-4 h-4" /> Shift KOT
                            </button>
                        </>
                    ) : (
                        <>
                            <button onClick={() => handleContextAction("add")} className="w-full px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2">
                                <PlusCircle className="w-4 h-4" /> Add KOT
                            </button>
                            <button onClick={() => handleContextAction("bill")} className="w-full px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2">
                                <HandCoins className="w-4 h-4" /> Quick Bill
                            </button>
                        </>
                    )}
                    <div className="border-t border-slate-100 my-1" />
                    <button onClick={() => setContextMenu(null)} className="w-full px-3 py-2 text-left text-sm text-slate-400 hover:bg-slate-50 flex items-center gap-2">
                        <X className="w-4 h-4" /> Cancel
                    </button>
                </div>
            )}

            {showCleanConfirm && roomToClean && (
                <div className="fixed inset-0 z-[100] bg-slate-900/50 flex items-center justify-center p-4">
                    <div className="w-full max-w-md bg-white rounded-xl shadow-2xl overflow-hidden">
                        <div className="p-6">
                            <h3 className="text-lg font-bold text-slate-900 mb-2">Clear Room Status</h3>
                            <p className="text-slate-600">Table/Room {roomToClean.roomNumber} has been billed. Mark as free/clean?</p>
                        </div>
                        <div className="p-4 bg-slate-50 flex justify-end gap-3">
                            <button onClick={handleCancelCleaned} className="px-4 py-2 text-sm font-semibold text-slate-600">Cancel</button>
                            <button onClick={handleConfirmCleaned} className="px-4 py-2 bg-[#C6A75E] text-white rounded-lg text-sm font-bold">Yes, Cleaned</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Added: Shift KOT Modal */}
            {showShiftModal && shiftSource && (
                <div className="fixed inset-0 z-[1000] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-200">
                        {/* Header */}
                        <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-blue-50 rounded-lg">
                                    <RefreshCw className="w-5 h-5 text-blue-600" />
                                </div>
                                <h3 className="text-xl font-bold text-slate-900">Shift KOT</h3>
                            </div>
                            <button 
                                onClick={() => setShowShiftModal(false)}
                                className="p-2 hover:bg-slate-100 rounded-full transition-colors"
                            >
                                <X className="w-5 h-5 text-slate-400" />
                            </button>
                        </div>

                        <div className="p-6 space-y-6">
                            {/* Source (read only) */}
                            <div>
                                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 block">
                                    From (Source)
                                </label>
                                <div className="px-4 py-3 bg-slate-100 rounded-xl border border-slate-200 text-slate-600 font-medium">
                                    {shiftSource.type === 'room' 
                                        ? `Room ${shiftSource.item.roomNumber}` 
                                        : `Table ${shiftSource.item.roomNumber}`}
                                </div>
                            </div>

                            {/* Destination Hotel */}
                            <div>
                                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 block">
                                    Destination Hotel
                                </label>
                                <select
                                    value={destHotelId}
                                    onChange={e => {
                                        setDestHotelId(e.target.value);
                                        setDestId('');
                                    }}
                                    className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all outline-none"
                                >
                                    <option value="">Select Hotel</option>
                                    {hotels.map(hotel => (
                                        <option key={hotel.id} value={hotel.id}>
                                            {hotel.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Destination Type Toggle */}
                            <div>
                                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 block">
                                    Transfer To
                                </label>
                                <div className="flex p-1 bg-slate-100 rounded-xl gap-1">
                                    <button
                                        onClick={() => { setDestType('room'); setDestId(''); }}
                                        className={`flex-1 py-2 rounded-lg text-sm font-bold transition-all ${destType === 'room' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                                    >
                                        🛏 Room
                                    </button>
                                    <button
                                        onClick={() => { setDestType('table'); setDestId(''); }}
                                        className={`flex-1 py-2 rounded-lg text-sm font-bold transition-all ${destType === 'table' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                                    >
                                        🪑 Table
                                    </button>
                                </div>
                            </div>

                            {/* Destination Room/Table Dropdown */}
                            <div>
                                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 block">
                                    Select {destType === 'room' ? 'Room' : 'Table'}
                                </label>
                                <select
                                    value={destId}
                                    onChange={e => setDestId(e.target.value)}
                                    className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all outline-none"
                                >
                                    <option value="">-- Select {destType === 'room' ? 'Room' : 'Table'} --</option>
                                    {destType === 'room' 
                                        ? destRooms
                                            .filter(r => r.id !== shiftSource.item.id) 
                                            .map(room => (
                                                <option key={room.id} value={room.id}>
                                                    Room {room.roomNumber} {room.bookings?.[0]?.guest?.name ? ` — ${room.bookings[0].guest.name}` : ''}
                                                </option>
                                            ))
                                        : destTables
                                            .filter(t => t.name !== shiftSource.item.roomNumber || destHotelId !== shiftSource.item.hotelId)
                                            .map(table => (
                                                <option key={table.id} value={table.name}>
                                                    Table {table.name}
                                                </option>
                                            ))
                                    }
                                </select>
                            </div>
                        </div>

                        {/* Action Buttons */}
                        <div className="p-6 bg-slate-50 border-t border-slate-100 flex gap-3">
                            <button
                                onClick={() => setShowShiftModal(false)}
                                className="flex-1 px-4 py-3 border border-slate-200 text-slate-600 font-bold rounded-xl hover:bg-white transition-all"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleShiftKOT}
                                disabled={!destId || isShifting}
                                className={`flex-1 px-4 py-3 rounded-xl font-bold text-white transition-all flex items-center justify-center gap-2 ${!destId || isShifting ? 'bg-slate-300 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700 shadow-lg shadow-blue-600/20'}`}
                            >
                                {isShifting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                                {isShifting ? 'Shifting...' : 'Transfer KOT'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </AppLayout>

    );
}
