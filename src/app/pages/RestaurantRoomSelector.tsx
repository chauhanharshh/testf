import { useNavigate } from "react-router";
import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { AppLayout } from "../layouts/AppLayout";
import { useAuth } from "../contexts/AuthContext";
import { usePMS, Hotel } from "../contexts/PMSContext";
import api from "../services/api";
import { AlertCircle, Building2, ChevronDown, RefreshCw, ClipboardPlus, HandCoins, X, CheckCircle, Printer, PlusCircle } from "lucide-react";


const readStoredList = (key: string) => {
    try {
        const raw = localStorage.getItem(key) || "[]";
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed.filter((id) => typeof id === "string") : [];
    } catch {
        return [];
    }
};

export function RestaurantRoomSelector() {
    const { user, currentHotelId, setCurrentHotelId } = useAuth();
    const { getCheckedInRooms, getKOTs, hotels, updateHotel, systemSettings, rooms, clearRestaurantKOTsForRoom, restaurantTables } = usePMS();

    const navigate = useNavigate();
    const [checkedInRooms, setCheckedInRooms] = useState<any[]>([]);
    const [allHotelsRooms, setAllHotelsRooms] = useState<any[]>([]);
    const [isRoomsLoading, setIsRoomsLoading] = useState(false);
    const [allKOTs, setAllKOTs] = useState<any[]>([]);
    const [roomsWithOpenKOT, setRoomsWithOpenKOT] = useState<Set<string>>(new Set());
    const [tablesWithOpenKOT, setTablesWithOpenKOT] = useState<Set<string>>(new Set());
    const [kotRooms, setKotRooms] = useState<string[]>(() => readStoredList("kotRooms"));
    const [billedRooms, setBilledRooms] = useState<string[]>(() => readStoredList("billedRooms"));
    const [billedItems, setBilledItems] = useState<Record<string, boolean>>({});
    const [showCleanConfirm, setShowCleanConfirm] = useState(false);
    const [roomToClean, setRoomToClean] = useState<any | null>(null);
    const [contextMenu, setContextMenu] = useState<{ x: number; y: number; item: any } | null>(null);
    const [refreshTick, setRefreshTick] = useState(0);
    const clickTimersRef = useRef<Record<string, number>>({});
    // Fixed: ref guards to stop infinite polling loop on network failure
    const isFetchingRef = useRef(false);
    const hasFetchErrorRef = useRef(false);
    const [roomStatuses, setRoomStatuses] = useState<Record<string, 'FREE' | 'ACTIVE_KOT' | 'BILLED'>>({});
    const pollingTimerRef = useRef<NodeJS.Timeout | null>(null);
    const userAssignedHotelId = user?.hotelId || "";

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
        // Keep local state in sync with the toggle on RestaurantPOS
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

    // Fixed: Restaurant Staff now gets all admin hotels (same as Boss Mode)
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
                const rawStatuses = response.data.data || {};
                
                // Filter statuses based on manual cleaning timestamps
                const cleanedRaw = localStorage.getItem("restaurant_cleaned_rooms_v2") || "{}";
                let cleanedMap: Record<string, number> = {};
                try { cleanedMap = JSON.parse(cleanedRaw); } catch { cleanedMap = {}; }

                const filteredStatuses: Record<string, 'FREE' | 'ACTIVE_KOT' | 'BILLED'> = { ...rawStatuses };
                
                Object.keys(cleanedMap).forEach(roomId => {
                    // If backend says BILLED or ACTIVE_KOT but room was cleaned, force FREE
                    if (filteredStatuses[roomId] === 'BILLED' || filteredStatuses[roomId] === 'ACTIVE_KOT') {
                        filteredStatuses[roomId] = 'FREE';
                    }
                });

                setRoomStatuses(filteredStatuses);
            }
        } catch (err) {
            console.error('Polling room statuses failed:', err);
        }
    }, [currentHotelId, availableHotels.length, user]);

    const handleRefresh = () => {
        hasFetchErrorRef.current = false;
        setRefreshTick((prev) => prev + 1);
        setKotRooms(readStoredList("kotRooms"));
        setBilledRooms(readStoredList("billedRooms"));
        fetchRoomStatuses();
    };

    const handleToggleShowAllRooms = async (newValue: boolean) => {
        if (!currentHotelId || isUpdatingShowRooms) return;
        setIsUpdatingShowRooms(true);
        try {
            await updateHotel(currentHotelId, { showAllRooms: newValue });
            // Refresh parent state or just reload data
            handleRefresh();
        } catch (err) {
            console.error("Failed to update showAllRooms setting:", err);
            alert("Failed to update setting. Please try again.");
        } finally {
            setIsUpdatingShowRooms(false);
        }
    };

    // Auto-select first hotel only on initial mount if state is null
    const hasAutoSelected = useRef(false);
    useEffect(() => {
        if (!hasAutoSelected.current && currentHotelId === null) {
            hasAutoSelected.current = true;
            // If user has a specific assigned hotel, use that
            if (user?.hotelId) {
                setCurrentHotelId(user.hotelId);
            }
            // Otherwise, if they are in a multi-hotel environment, pick the first one
            else if (availableHotels.length > 0 && (systemSettings?.enableRestaurantMultiHotel || isBossAdmin)) {
                setCurrentHotelId(availableHotels[0].id);
            }
        }
    }, [availableHotels, systemSettings, user?.hotelId, isBossAdmin, currentHotelId, setCurrentHotelId]);

    // When boss-mode view toggle changes EXPLICITLY, update selection
    const prevBossModeRef = useRef(bossModeViewEnabled);
    useEffect(() => {
        if (!isH4U) return;
        if (prevBossModeRef.current !== bossModeViewEnabled) {
            prevBossModeRef.current = bossModeViewEnabled;
            if (bossModeViewEnabled && adminHasPosBossMode) {
                setCurrentHotelId(null);
            } else {
                setCurrentHotelId(user?.hotelId || null);
            }
        }
    }, [isH4U, bossModeViewEnabled, adminHasPosBossMode, user?.hotelId, setCurrentHotelId]);

    // Derived active hotel details
    const activeHotel = currentHotelId
        ? availableHotels.find((h) => String(h.id) === String(currentHotelId))
        : { name: isBossAdmin ? "All Hotels (Consolidated)" : "Unknown Hotel", showAllRooms: false } as Hotel;


    const currentHotelRooms = useMemo(() => {
        return rooms
            .filter((r: any) => !currentHotelId || r.hotelId === currentHotelId)
            .map((r: any) => ({
                id: r.id,
                roomNumber: r.roomNumber,
                bookings: r.bookings || [],
                status: r.status,
                hotelId: r.hotelId,
            }));
    }, [rooms, currentHotelId]);

    const getRestaurantRooms = useCallback(() => {
        // Use allHotelsRooms if it has data, otherwise fallback to context rooms
        const roomsToFilter = allHotelsRooms.length > 0 ? allHotelsRooms : currentHotelRooms;

        return roomsToFilter.filter((r: any) => {
            // BUG 2 FIX: Look up the showAllRooms setting for THIS room's hotel
            const hotelIdStr = String(r.hotelId || "");
            const roomHotel = availableHotels.find(h => String(h.id) === hotelIdStr);
            const hotelShowAll = roomHotel ? roomHotel.showAllRooms === true : false;

            // IF showAllRooms is enabled for this hotel -> show all rooms
            if (hotelShowAll) return true;



            // IF showAllRooms is disabled -> ONLY show checked-in/occupied rooms
            const roomStatus = String(r?.status || "").toLowerCase();
            const hasCheckedInBooking = r.bookings?.some((b: any) => {
                const bStatus = String(b.status || "").toLowerCase();
                return bStatus === "checked_in" || bStatus === "checked-in" || bStatus === "occupied";
            });

            // If it has a checked-in booking, it must be visible
            if (hasCheckedInBooking) return true;

            // Otherwise, only show if status itself is occupied/checked-in
            return roomStatus === "occupied" || roomStatus === "checked-in" || roomStatus === "checked_in";
        });

    }, [allHotelsRooms, currentHotelRooms, visibleHotels]);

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

        // Consolidated View - Group by Hotel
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

    // Fixed: useCallback so fetchRoomAndKotData identity is stable across renders
    const fetchRoomAndKotData = useCallback(async () => {
        // Fixed: skip if a request is already in-flight
        if (isFetchingRef.current) return;
        // Fixed: halt loop on network failure; only manual Refresh resets this
        if (hasFetchErrorRef.current) return;

        // Fixed: added adminId support to prevent 500 on multi-hotel fetch
        const safeHotelId = currentHotelId && currentHotelId !== 'all' ? currentHotelId : null;
        const safeAdminId = user?.hotel?.adminId || (user as any)?.adminId;

        if (!safeHotelId && !safeAdminId) {
            return;
        }

        isFetchingRef.current = true;
        setIsRoomsLoading(true);
        let isMounted = true;

        try {
            // Fixed: use 'all' sentinel for consolidated view
            const fetchHotelId = currentHotelId || 'all';
            const params = fetchHotelId === 'all'
                ? { hotelId: 'all', adminId: safeAdminId }
                : { hotelId: fetchHotelId };

            // Fixed: separated fetches — room display works even if KOT fetch fails
            try {
                const roomData = await getCheckedInRooms(fetchHotelId);
                if (isMounted) setCheckedInRooms(roomData);
            } catch (err) {
                console.error('Room fetch failed:', err);
                hasFetchErrorRef.current = true; // stop re-triggering on failure
            }

            try {
                // Fetch all rooms from all hotels if 'all' is selected
                const response = await api.get("/restaurant/rooms", { params });
                if (isMounted) {
                    const selectedHotelRooms = (response?.data?.data || []).map((r: any) => ({
                        id: r.id,
                        roomNumber: r.roomNumber,
                        bookings: r.bookings || [],
                        status: r.status,
                        hotelId: r.hotelId || r.hotel?.id || (currentHotelId || r.hotelId),
                    }));
                    setAllHotelsRooms(selectedHotelRooms);
                }
            } catch (err) {
                console.error('Hotel rooms fetch failed:', err);
            }

            try {
                // Fixed: use selectedHotelId for KOT matching, show red for OPEN KOTs
                const openKots = await getKOTs("OPEN", fetchHotelId);
                if (!isMounted) return;

                const relevantKots = (openKots || []).filter((kot: any) => {
                    return !currentHotelId || kot.hotelId === currentHotelId;
                });

                setAllKOTs(relevantKots);

                const roomIdsWithOpenKOT = new Set<string>(
                    relevantKots
                        .map((kot: any) => kot.order?.roomId)
                        .filter((roomId: unknown): roomId is string => typeof roomId === "string" && roomId.length > 0)
                );
                const tableNumbersWithOpenKOT = new Set<string>(
                    relevantKots
                        .map((kot: any) => {
                            const tableNo = String(kot.order?.tableNumber || "").trim();
                            const hotelId = String(kot.hotelId || "").trim();
                            return tableNo && hotelId ? `${hotelId}:${tableNo}` : "";
                        })
                        .filter((tableNo: string) => tableNo.length > 0)
                );

                setRoomsWithOpenKOT(roomIdsWithOpenKOT);
                setTablesWithOpenKOT(tableNumbersWithOpenKOT);

                const kotTokens = [
                    ...Array.from(roomIdsWithOpenKOT),
                    ...Array.from(tableNumbersWithOpenKOT).map((tableToken) => `table:${tableToken}`),
                ];
                localStorage.setItem("kotRooms", JSON.stringify(kotTokens));
                setKotRooms(kotTokens);
            } catch (err) {
                console.error('KOT fetch failed:', err);
                hasFetchErrorRef.current = true; // stop re-triggering on failure
            }
        } finally {
            isFetchingRef.current = false;
            if (isMounted) setIsRoomsLoading(false);
            isMounted = false;
        }
    }, [currentHotelId, getCheckedInRooms, getKOTs]);

    useEffect(() => {
        // Fixed: reset error guard when hotel changes or user manually refreshes (refreshTick)
        hasFetchErrorRef.current = false;
        fetchRoomAndKotData();
    }, [currentHotelId, refreshTick, fetchRoomAndKotData]);


    useEffect(() => {
        fetchRoomStatuses();
    }, [fetchRoomStatuses]);

    // Handle Optimistic Updates from Event
    useEffect(() => {
        const handleStatusUpdate = (evt: any) => {
            const { roomId, status } = evt.detail || {};
            if (roomId && status) {
                setRoomStatuses(prev => ({ ...prev, [roomId]: status }));
            }
        };
        window.addEventListener('restaurant:room-status-optimistic', handleStatusUpdate);
        return () => window.removeEventListener('restaurant:room-status-optimistic', handleStatusUpdate);
    }, []);

    useEffect(() => {
        const syncKotRooms = async () => {
            try {
                const openKots = await getKOTs("OPEN");
                const relevantKots = (openKots || []).filter((kot: any) => {
                    return !currentHotelId || kot.hotelId === currentHotelId;
                });

                const roomTokens = relevantKots
                    .map((kot: any) => String(kot.order?.roomId || "").trim())
                    .filter((id: string) => id.length > 0);

                const tableTokens = relevantKots
                    .map((kot: any) => {
                        const tableNo = String(kot.order?.tableNumber || "").trim();
                        const hotelId = String(kot.hotelId || "").trim();
                        return tableNo && hotelId ? `table:${hotelId}:${tableNo}` : "";
                    })
                    .filter((id: string) => id.length > 0);

                const merged = Array.from(new Set([...roomTokens, ...tableTokens]));
                localStorage.setItem("kotRooms", JSON.stringify(merged));
                setKotRooms(merged);
            } catch {
                setKotRooms(readStoredList("kotRooms"));
            }
        };

        const handleKotsUpdated = () => {
            syncKotRooms();
        };

        syncKotRooms();
        window.addEventListener("restaurant:kots-updated", handleKotsUpdated as EventListener);
        return () => {
            window.removeEventListener("restaurant:kots-updated", handleKotsUpdated as EventListener);
        };
        // Fixed: removed showAllRooms — it doesn't affect which KOTs are fetched, only UI filtering
    }, [currentHotelId, getKOTs]);

    useEffect(() => {
        const loadBilledRooms = () => {
            const raw = localStorage.getItem("billedRooms") || "[]";
            const rawItems = localStorage.getItem("billedItems") || "{}";
            try {
                const parsed = JSON.parse(raw);
                const next = Array.isArray(parsed) ? parsed.filter((id) => typeof id === "string") : [];
                setBilledRooms([...next]);
            } catch {
                setBilledRooms([]);
            }

            try {
                const parsedItems = JSON.parse(rawItems);
                const nextItems = Object.entries(parsedItems || {}).reduce<Record<string, boolean>>((acc, [key, value]) => {
                    if (typeof key === "string" && Boolean(value)) {
                        acc[key] = true;
                    }
                    return acc;
                }, {});
                setBilledItems(nextItems);
            } catch {
                setBilledItems({});
            }
        };

        loadBilledRooms();
        window.addEventListener("restaurant:billed-rooms-updated", loadBilledRooms as EventListener);
        return () => {
            window.removeEventListener("restaurant:billed-rooms-updated", loadBilledRooms as EventListener);
        };
    }, []);

    useEffect(() => {
        if (import.meta.env?.DEV) {
            const tableCount = tableHotelGroups.reduce((acc, g) => acc + g.tables.length, 0);
            console.log("Hotel Rooms:", filteredRooms);
            console.log("Tables:", tableCount);
        }
    }, [filteredRooms, tableHotelGroups]);

    // Create a base path depending on the user role to redirect correctly
    const getPosPath = () => {
        return user?.role === "admin" ? "/admin/restaurant/pos" : "/hotel/restaurant/pos";
    };

    const handleRoomSelect = (item: any) => {
        const params = new URLSearchParams();
        const targetHotelId = String(item?.hotelId || currentHotelId || "");
        if (targetHotelId) params.set("hotelId", targetHotelId);

        if (item?.isTable) {
            params.set("tableId", String(item?.tableId || item?.roomNumber || "").trim());
        } else {
            params.set("roomId", String(item?.id || ""));
        }

        navigate(`${getPosPath()}?${params.toString()}`, {
            state: {
                hotelId: targetHotelId,
                roomId: item?.isTable ? undefined : String(item?.id || ""),
                roomNumber: String(item?.tableId || item?.roomNumber || "").trim(),
            }
        });
    };


    // Get the cleaning timestamp for an item (0 = never cleaned)
    const getCleanedAt = (itemId: string): number => {
        try {
            const cleanedMap: Record<string, number> = JSON.parse(localStorage.getItem("restaurant_cleaned_rooms_v2") || "{}");
            return cleanedMap[itemId] || 0;
        } catch { return 0; }
    };

    // Unified card status: 'ACTIVE_KOT' | 'BILLED' | 'FREE'
    // Single source of truth for card color. Backend polledStatus is highest priority.
    const getCardStatus = (item: any, polledStatus?: string): 'ACTIVE_KOT' | 'BILLED' | 'FREE' => {
        const itemId = String(item?.id || "");
        const itemNumber = String(item?.tableId || item?.roomNumber || "").trim();
        const hotelId = String(item?.hotelId || currentHotelId || "").trim();
        const tableToken = item?.isTable ? `table:${hotelId}:${itemNumber}` : "";
        const tableTokenSimple = `table:${itemNumber}`;
        const cleanedAt = getCleanedAt(itemId);

        // Backend polledStatus is the most reliable — use it directly
        // (fetchRoomStatuses already filters BILLED/ACTIVE_KOT based on cleanedAt)
        if (polledStatus === 'ACTIVE_KOT') return 'ACTIVE_KOT';
        if (polledStatus === 'BILLED') return 'BILLED';
        if (polledStatus === 'FREE') return 'FREE';

        // No backend status yet — use local optimistic state
        // Check if any server KOT was created AFTER the room was last cleaned
        const hasActiveKOTAfterClean = allKOTs.some(k => {
            const kotTime = k.createdAt ? new Date(k.createdAt).getTime() : 0;
            const isMatch = (String(k.order?.roomId) === itemId || String(k.order?.roomNumber) === itemNumber) &&
                String(k.hotelId) === hotelId &&
                String(k.status).toUpperCase() === 'OPEN';
            return isMatch && kotTime > cleanedAt;
        });

        // Local kotRooms (optimistic) — only count if it's a fresh state (no prior cleaning)
        // After cleaning, we rely on server KOTs only to prevent stale cache showing Red
        const isInKotRooms = (kotRooms.includes(itemId) || (tableToken && kotRooms.includes(tableToken))) && cleanedAt === 0;

        // Billed state (from localStorage events when POS generates a bill)
        const isBilled = item?.isTable
            ? (billedRooms.includes(itemId) || billedRooms.includes(tableToken) || billedRooms.includes(tableTokenSimple) ||
               Boolean(billedItems[itemId]) || Boolean(billedItems[tableToken]) || Boolean(billedItems[itemNumber]))
            : (billedRooms.includes(itemId) || Boolean(billedItems[itemId]));

        // Priority: ACTIVE_KOT > BILLED > FREE
        if (hasActiveKOTAfterClean || isInKotRooms) return 'ACTIVE_KOT';
        if (isBilled) return 'BILLED';
        return 'FREE';
    };

    const isCardBilled = (item: any) => getCardStatus(item) === 'BILLED';
    const isCardKotCut = (item: any) => getCardStatus(item) === 'ACTIVE_KOT';

    const getKOTWallPath = () => {
        return user?.role === "admin" ? "/admin/restaurant/kot-wall" : "/hotel/restaurant/kot-wall";
    };

    const handleRoomCardClick = (room: any) => {
        const roomId = room.id;
        const polledStatus = roomStatuses[roomId] || roomStatuses[`room:${room.roomNumber}`] || roomStatuses[`table:${currentHotelId}:${room.roomNumber}`] || roomStatuses[room.tableId];
        const cardStatus = getCardStatus(room, polledStatus);

        // Yellow card (Billed) → show cleaning confirmation
        if (cardStatus === 'BILLED') {
            setRoomToClean(room);
            setShowCleanConfirm(true);
            return;
        }

        // Blue (Free) or Red (Active KOT) → navigate to POS
        if (clickTimersRef.current[roomId]) {
            window.clearTimeout(clickTimersRef.current[roomId]);
        }

        clickTimersRef.current[roomId] = window.setTimeout(() => {
            handleRoomSelect(room);
            delete clickTimersRef.current[roomId];
        }, 220);
    };

    const handleContextMenu = (event: React.MouseEvent, item: any) => {
        event.preventDefault();
        setContextMenu({ x: event.clientX, y: event.clientY, item });
    };

    const handleConfirmCleaned = () => {
        const roomId = roomToClean?.id;
        if (!roomId) {
            setShowCleanConfirm(false);
            setRoomToClean(null);
            return;
        }

        const raw = localStorage.getItem("billedRooms") || "[]";
        let nextBilled: string[] = [];
        try {
            const parsed = JSON.parse(raw);
            nextBilled = Array.isArray(parsed) ? parsed.filter((id) => typeof id === "string") : [];
        } catch {
            nextBilled = [];
        }

        const itemNumber = String(roomToClean?.tableId || roomToClean?.roomNumber || "").trim();
        const hotelId = String(roomToClean?.hotelId || currentHotelId || "").trim();
        const roomToken = `room:${itemNumber}`;
        const tableToken = roomToClean?.isTable ? `table:${hotelId}:${itemNumber}` : `table:${itemNumber}`;
        const legacyTableToken = `table:${itemNumber}`;

        const updated = nextBilled.filter((id) => 
            id !== roomId && 
            id !== roomToken && 
            id !== tableToken && 
            id !== legacyTableToken && 
            id !== itemNumber
        );
        localStorage.setItem("billedRooms", JSON.stringify(updated));
        setBilledRooms([...updated]);

        // Clear ALL references to this room/table from kotRooms
        const itemNum = String(roomToClean?.tableId || roomToClean?.roomNumber || "").trim();
        const nextKotRooms = readStoredList("kotRooms").filter((id) => 
            id !== roomId && 
            id !== tableToken && 
            id !== legacyTableToken &&
            id !== itemNum &&
            !id.endsWith(`:${itemNum}`) // catch table:hotelId:tableNum tokens
        );
        localStorage.setItem("kotRooms", JSON.stringify(nextKotRooms));
        setKotRooms(nextKotRooms);

        const rawBilledItems = localStorage.getItem("billedItems") || "{}";
        let parsedBilledItems: Record<string, boolean> = {};
        try {
            parsedBilledItems = JSON.parse(rawBilledItems) || {};
        } catch {
            parsedBilledItems = {};
        }
        delete parsedBilledItems[roomId];
        delete parsedBilledItems[itemNumber];
        delete parsedBilledItems[roomToken];
        delete parsedBilledItems[tableToken];
        delete parsedBilledItems[legacyTableToken];
        localStorage.setItem("billedItems", JSON.stringify(parsedBilledItems));
        setBilledItems({ ...parsedBilledItems });

        if (!roomToClean?.isTable) {
            clearRestaurantKOTsForRoom(roomId);
        }

        // Optimistic UI: Mark as FREE immediately
        setRoomStatuses(prev => ({ ...prev, [roomId]: 'FREE' }));

        // Mark as cleaned in localStorage (used by POS to clear stale drafts)
        // We use a map with timestamps to correctly identify "new" orders vs "old" ones
        const cleanedRaw = localStorage.getItem("restaurant_cleaned_rooms_v2") || "{}";
        let cleanedMap: Record<string, number> = {};
        try {
            cleanedMap = JSON.parse(cleanedRaw);
        } catch {
            cleanedMap = {};
        }
        
        const now = Date.now();
        cleanedMap[roomId] = now;
        if (roomToClean?.isTable) {
            cleanedMap[tableToken] = now;
        }
        
        localStorage.setItem("restaurant_cleaned_rooms_v2", JSON.stringify(cleanedMap));

        window.dispatchEvent(new CustomEvent("restaurant:kots-updated", {
            detail: {
                roomId: roomToClean?.isTable ? undefined : roomId,
                roomNumber: roomToClean?.isTable ? "" : String(roomToClean?.roomNumber || ""),
                tableNumber: roomToClean?.isTable ? itemNumber : undefined,
            }
        }));
        window.dispatchEvent(new CustomEvent("restaurant:billed-rooms-updated"));
        
        // Final fallback: also dispatch optimistic FREE to ensure color turns blue instantly
        window.dispatchEvent(new CustomEvent('restaurant:room-status-optimistic', { 
            detail: { roomId: roomId, status: 'FREE' } 
        }));
        setShowCleanConfirm(false);
        setRoomToClean(null);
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
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                {Array.from({ length: count }).map((_, i) => (
                    <div key={i} className="h-32 bg-white rounded-2xl border border-slate-200 p-4 animate-pulse">
                        <div className="flex justify-between items-start mb-4">
                            <div className="h-8 w-12 bg-slate-100 rounded-lg" />
                            <div className="h-4 w-4 bg-slate-100 rounded-full" />
                        </div>
                        <div className="h-4 w-24 bg-slate-50 rounded-md mb-2" />
                        <div className="h-3 w-16 bg-slate-50 rounded-md" />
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
                                    {activeHotel ? activeHotel.name : "Select Room for POS"}
                                </h1>
                                <p className="text-sm text-slate-500 font-medium">Choose a currently checked-in room to associate with the new order.</p>
                            </div>
                        </div>

                        {/* Multi-Hotel Selection Dropdown + Show All Rooms toggle */}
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
                                className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 text-slate-700 text-sm rounded-xl font-medium hover:border-[#C6A75E] transition-colors focus:outline-none focus:ring-2 focus:ring-[#C6A75E]/20"
                            >
                                <RefreshCw className="w-4 h-4" />
                                Refresh
                            </button>

                            {(isBossAdmin || systemSettings?.enableRestaurantMultiHotel) && availableHotels.length > 0 && (
                                <div className="relative group">
                                    <select
                                        value={currentHotelId || ""}
                                        onChange={(e) => setCurrentHotelId(e.target.value === "" ? null : e.target.value)}
                                        className="appearance-none pl-4 pr-10 py-2.5 bg-white border border-slate-200 text-slate-700 text-sm rounded-xl font-medium cursor-pointer hover:border-[#C6A75E] transition-colors focus:outline-none focus:ring-2 focus:ring-[#C6A75E]/20"
                                    >
                                        {!isRestaurantAdmin && isBossAdmin && <option value="">All Hotels (Consolidated)</option>}
                                        {(!isBossAdmin && !systemSettings?.enableRestaurantMultiHotel) && <option value="" disabled>Select Hotel</option>}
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

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-6">
                    <div className="max-w-7xl mx-auto">

                        {isRoomsLoading && filteredRooms.length === 0 ? (
                            <div className="space-y-8">
                                <section>
                                    <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 mb-4 h-4 w-24 bg-slate-100 rounded" />
                                    <SkeletonGrid count={5} />
                                </section>
                                <section>
                                    <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 mb-4 h-4 w-24 bg-slate-100 rounded" />
                                    <SkeletonGrid count={10} />
                                </section>
                            </div>
                        ) : (
                            <div className="space-y-8">
                                {/* Tables Section */}
                                {tableHotelGroups.length > 0 && (
                                    <section>
                                        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 mb-4">Tables</h2>
                                        {tableHotelGroups.map((hotelGroup) => (
                                            <div key={`tables-${hotelGroup.hotelId}`} className="mb-6 last:mb-0">
                                                {!currentHotelId && (
                                                    <div className="flex items-center gap-2 mb-3">
                                                        <div className="h-4 w-1 bg-[#C6A75E] rounded-full" />
                                                        <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">{hotelGroup.hotelName}</h3>
                                                    </div>
                                                )}
                                                <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                                                    {hotelGroup.tables.map((t: any) => {
                                                        const table = {
                                                            id: `table:${hotelGroup.hotelId}:${t.name}`,
                                                            tableId: t.name,
                                                            roomNumber: t.name,
                                                            isTable: true,
                                                            hotelId: hotelGroup.hotelId,
                                                        };

                                                        const hasOpenKOT = allKOTs.some(k =>
                                                            String(k.order?.tableNumber) === String(t.name) &&
                                                            String(k.hotelId) === String(hotelGroup.hotelId) &&
                                                            k.status === 'OPEN'
                                                        );
                                                        const polledStatus = roomStatuses[table.id] || roomStatuses[table.tableId];

                                                        let finalBg = "#3B82F6"; // Default Blue
                                                        let finalText = "#ffffff";

                                                        // Unified status: backend polledStatus takes priority, then local state
                                                        const cardStatus = getCardStatus(table, polledStatus);
                                                        if (cardStatus === 'ACTIVE_KOT') {
                                                            finalBg = "#EF4444"; // Red
                                                            finalText = "#ffffff";
                                                        } else if (cardStatus === 'BILLED') {
                                                            finalBg = "#F59E0B"; // Yellow
                                                            finalText = "#ffffff";
                                                        } else {
                                                            finalBg = "#3B82F6"; // Blue
                                                            finalText = "#ffffff";
                                                        }

                                                        return (
                                                            <button
                                                                key={table.id}
                                                                onClick={() => handleRoomCardClick(table)}
                                                                onDoubleClick={() => handleRoomCardDoubleClick(table)}
                                                                onContextMenu={(e) => handleContextMenu(e, table)}
                                                                style={{ backgroundColor: finalBg, color: finalText }}
                                                                className="p-5 rounded-xl border-none shadow-sm hover:shadow-md transition-all text-left flex flex-col gap-3 relative overflow-hidden"
                                                            >
                                                                <p className="text-2xl font-bold">Table {table.roomNumber}</p>
                                                                <div className="mt-2 pt-3 border-t border-white/10">
                                                                    <p className="text-sm font-semibold opacity-90 truncate">Guest: Walk-in</p>
                                                                </div>
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        ))}
                                    </section>
                                )}

                                {/* Rooms Section */}
                                <section>
                                    <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 mb-4">Rooms</h2>
                                    {roomGroups.map((group) => (
                                        <div key={`rooms-${group.hotelId}`} className="mb-6 last:mb-0">
                                            {!currentHotelId && (
                                                <div className="flex items-center gap-2 mb-3">
                                                    <div className="h-4 w-1 bg-[#C6A75E] rounded-full" />
                                                    <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">{group.hotelName}</h3>
                                                </div>
                                            )}
                                            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                                                {group.rooms.map((room: any) => {
                                                    const hasOpenKOT = allKOTs.some(k =>
                                                        (String(k.order?.roomId) === String(room.id) || String(k.order?.roomNumber) === String(room.roomNumber)) &&
                                                        String(k.hotelId) === String(group.hotelId) &&
                                                        k.status === 'OPEN'
                                                    );
                                                    const polledStatus = roomStatuses[room.id] || roomStatuses[`room:${room.roomNumber}`];

                                                    let finalBg = "#3B82F6"; // Default Blue
                                                    let finalText = "#ffffff";

                                                    // Unified status: backend polledStatus takes priority, then local state
                                                    const cardStatus = getCardStatus(room, polledStatus);
                                                    if (cardStatus === 'ACTIVE_KOT') {
                                                        finalBg = "#EF4444"; // Red
                                                        finalText = "#ffffff";
                                                    } else if (cardStatus === 'BILLED') {
                                                        finalBg = "#F59E0B"; // Yellow
                                                        finalText = "#ffffff";
                                                    } else {
                                                        finalBg = "#3B82F6"; // Blue
                                                        finalText = "#ffffff";
                                                    }

                                                    return (
                                                        <button
                                                            key={room.id}
                                                            onClick={() => handleRoomCardClick(room)}
                                                            onDoubleClick={() => handleRoomCardDoubleClick(room)}
                                                            onContextMenu={(e) => handleContextMenu(e, room)}
                                                            style={{ backgroundColor: finalBg, color: finalText }}
                                                            className="p-5 rounded-xl border-none shadow-sm hover:shadow-md transition-all text-left flex flex-col gap-3 relative overflow-hidden"
                                                        >
                                                            <p className="text-2xl font-bold">Room {room.roomNumber}</p>
                                                            <div className="mt-2 pt-3 border-t border-white/10">
                                                                <p className="text-sm font-semibold opacity-90 truncate">
                                                                    Guest: {room.bookings?.[0]?.guestName || room.bookings?.[0]?.guest?.name || "No Guest"}
                                                                </p>
                                                            </div>
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    ))}
                                    {roomGroups.length === 0 && !isRoomsLoading && (
                                        <div className="py-12 bg-white rounded-xl border border-dashed border-slate-200 text-center">
                                            <p className="text-slate-400 font-medium">No checked-in rooms found.</p>
                                        </div>
                                    )}
                                </section>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Context Menu */}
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

            {/* Clear Confirm Modal */}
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
        </AppLayout>
    );
}
