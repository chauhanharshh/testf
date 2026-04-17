import { useState, useEffect } from "react";
import { useSearchParams } from "react-router";
import { AppLayout } from "../layouts/AppLayout";
import { useAuth } from "../contexts/AuthContext";
import { usePMS } from "../contexts/PMSContext";
import { formatCurrency } from "../utils/format";
import {
  BarChart as RechartsBarChart,
  Bar as RechartsBar,
  XAxis as RechartsXAxis,
  YAxis as RechartsYAxis,
  Tooltip as RechartsTooltip,
  ResponsiveContainer as RechartsResponsiveContainer,
  PieChart as RechartsPieChart,
  Pie as RechartsPie,
  Cell as RechartsCell,
  LineChart as RechartsLineChart,
  Line as RechartsLine,
  AreaChart as RechartsAreaChart,
  Area as RechartsArea,
  CartesianGrid as RechartsCartesianGrid,
  Legend as RechartsLegend,
} from "recharts";
import { BarChart3, Printer } from "lucide-react";

// Fix for Recharts TS/JSX type mismatches
const BarChart = RechartsBarChart as any;
const Bar = RechartsBar as any;
const XAxis = RechartsXAxis as any;
const YAxis = RechartsYAxis as any;
const Tooltip = RechartsTooltip as any;
const ResponsiveContainer = RechartsResponsiveContainer as any;
const PieChart = RechartsPieChart as any;
const Pie = RechartsPie as any;
const Cell = RechartsCell as any;
const LineChart = RechartsLineChart as any;
const Line = RechartsLine as any;
const AreaChart = RechartsAreaChart as any;
const Area = RechartsArea as any;
const CartesianGrid = RechartsCartesianGrid as any;
const Legend = RechartsLegend as any;

const GOLD = "#C6A75E";
const DARKGOLD = "#A8832D";
const CHART_COLORS = ["#C6A75E", "#3b82f6", "#16a34a", "#dc2626", "#8b5cf6"];

export function Reports() {
  const { user, isPMSUser } = useAuth();
  const isPMSApp = isPMSUser;
  const { hotels, bookings, expenses, restaurantOrders, rooms } = usePMS();
  const isAdmin = user?.role === "admin";
  const [filterHotel, setFilterHotel] = useState(
    isAdmin ? "all" : user?.hotelId || "",
  );
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get("tab") as "revenue" | "occupancy" | "expense" | "restaurant" | null;
  const [activeTab, setActiveTab] = useState<
    "revenue" | "occupancy" | "expense" | "restaurant"
  >(initialTab || "revenue");

  useEffect(() => {
    if (initialTab && initialTab !== activeTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  const handleTabChange = (tab: "revenue" | "occupancy" | "expense" | "restaurant") => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  const displayHotels =
    filterHotel === "all"
      ? hotels
      : hotels.filter((h) => h.id === filterHotel);

  // Revenue Data
  const revenueData = displayHotels.map((h) => {
    const hBookings = bookings.filter(
      (b) =>
        b.hotelId === h.id &&
        (b.status === "checked_in" || b.status === "checked_out"),
    );
    const restRevenue = restaurantOrders
      .filter((o) => o.hotelId === h.id && o.status === "billed")
      .reduce((s, o) => s + Number(o.totalAmount || 0), 0);
    const roomRevenue = hBookings.reduce((s, b) => s + Number(b.totalAmount || 0), 0);
    return {
      hotel: h.name.split(" ")[0],
      "Room Revenue": roomRevenue,
      Restaurant: restRevenue,
    };
  });

  // Occupancy Data
  const occupancyData = displayHotels.map((h) => {
    const hRooms = rooms.filter((r) => r.hotelId === h.id);
    const occupied = hRooms.filter((r) => r.status === "occupied").length;
    return {
      hotel: h.name.split(" ")[0],
      Occupancy: Math.round((occupied / hRooms.length) * 100),
      Rooms: hRooms.length,
    };
  });

  // Expense Data by Category
  const expData =
    filterHotel === "all"
      ? (
        [
          "Utilities",
          "Maintenance",
          "Staff",
          "Marketing",
          "Supplies",
          "Other",
        ] as const
      )
        .map((cat) => ({
          name: cat,
          value: expenses
            .filter((e) => e.category === cat)
            .reduce((s, e) => s + Number(e.amount || 0), 0),
        }))
        .filter((d) => d.value > 0)
      : (
        [
          "Utilities",
          "Maintenance",
          "Staff",
          "Marketing",
          "Supplies",
          "Other",
        ] as const
      )
        .map((cat) => ({
          name: cat,
          value: expenses
            .filter((e) => e.category === cat && e.hotelId === filterHotel)
            .reduce((s, e) => s + Number(e.amount || 0), 0),
        }))
        .filter((d) => d.value > 0);

  // Restaurant Data
  const restaurantData = displayHotels.map((h) => {
    const orders = restaurantOrders.filter(
      (o) => o.hotelId === h.id && o.status === "billed",
    );
    return {
      hotel: h.name.split(" ")[0],
      Revenue: orders.reduce((s, o) => s + Number(o.totalAmount || 0), 0),
      Orders: orders.length,
    };
  });

  const totalRoomRevenue = displayHotels.reduce(
    (s, h) =>
      s +
      bookings
        .filter(
          (b) =>
            b.hotelId === h.id &&
            (b.status === "checked_in" || b.status === "checked_out"),
        )
        .reduce((ss, b) => ss + Number(b.totalAmount || 0), 0),
    0,
  );
  const totalRestRevenue = restaurantOrders
    .filter(
      (o) =>
        (filterHotel === "all" || o.hotelId === filterHotel) &&
        o.status === "billed",
    )
    .reduce((s, o) => s + Number(o.totalAmount || 0), 0);
  const totalExpenses = expenses
    .filter((e) => filterHotel === "all" || e.hotelId === filterHotel)
    .reduce((s, e) => s + Number(e.amount || 0), 0);

  // --- New Visualizations Data ---

  // 1. Revenue Mix (Room vs Restaurant)
  const revenueMixData = [
    { name: "Room Revenue", value: totalRoomRevenue, color: GOLD },
    { name: "Restaurant", value: totalRestRevenue, color: "#16a34a" },
  ].filter(d => d.value > 0);

  // 2. Revenue Trend (Daily - Last 15 Days)
  const last15Days = Array.from({ length: 15 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (14 - i));
    return d.toISOString().split("T")[0];
  });

  const trendData = last15Days.map(date => {
    const dayBookings = bookings.filter(b => {
      const bDate = new Date(b.checkOutDate || b.createdAt).toISOString().split("T")[0];
      return bDate === date && (filterHotel === "all" || b.hotelId === filterHotel);
    });
    const dayOrders = restaurantOrders.filter(o => {
      const oDate = new Date(o.createdAt).toISOString().split("T")[0];
      return oDate === date && (filterHotel === "all" || o.hotelId === filterHotel) && o.status === "billed";
    });

    return {
      date: date.split("-").slice(1).join("/"),
      "Room": dayBookings.reduce((s, b) => s + Number(b.totalAmount || 0), 0),
      "Rest": dayOrders.reduce((s, o) => s + Number(o.totalAmount || 0), 0),
    };
  });

  // 3. Booking Duration Distribution (Histogram)
  const durationMap = new Map<string, number>();
  bookings
    .filter(b => (filterHotel === "all" || b.hotelId === filterHotel) && (b.status === "checked_in" || b.status === "checked_out"))
    .forEach(b => {
      const ci = new Date(b.checkInDate);
      const co = new Date(b.checkOutDate || new Date());
      const nights = Math.max(1, Math.round((co.getTime() - ci.getTime()) / (1000 * 60 * 60 * 24)));
      const label = nights === 1 ? "1 Night" : nights <= 3 ? "2-3 Nights" : nights <= 7 ? "4-7 Nights" : "8+ Nights";
      durationMap.set(label, (durationMap.get(label) || 0) + 1);
    });
  
  const durationData = ["1 Night", "2-3 Nights", "4-7 Nights", "8+ Nights"].map(label => ({
    name: label,
    count: durationMap.get(label) || 0
  })).filter(d => d.count > 0);

  const handlePrint = () => window.print();

  const tabs = [
    { key: "revenue", label: "Revenue" },
    { key: "occupancy", label: "Occupancy" },
    { key: "expense", label: "Expenses" },
    ...(!isPMSApp ? [{ key: "restaurant", label: "Restaurant" }] : []),
  ] as const;

  return (
    <AppLayout title="Reports & Analytics">
      <div className="space-y-5 max-w-6xl">
        {/* Controls */}
        <div className="flex items-center gap-3">
          {isAdmin && (
            <select
              className="px-3 py-2 rounded-xl text-sm outline-none appearance-none"
              style={{
                border: "2px solid #E5E1DA",
                background: "white",
                color: DARKGOLD,
              }}
              value={filterHotel}
              onChange={(e) => setFilterHotel(e.target.value)}
            >
              <option value="all">All Hotels</option>
              {hotels.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>
          )}
          <div className="flex-1" />
          <button
            onClick={handlePrint}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm"
            style={{
              border: "2px solid #E5E1DA",
              color: DARKGOLD,
            }}
          >
            <Printer className="w-4 h-4" /> Print Report
          </button>
        </div>

        {/* Summary Cards */}
        <div className={`grid ${isPMSApp ? 'grid-cols-2' : 'grid-cols-3'} gap-4`}>
          {[
            {
              label: "Total Room Revenue",
              value: formatCurrency(totalRoomRevenue),
              color: GOLD,
            },
            ...(!isPMSApp ? [{
              label: "Restaurant Revenue",
              value: formatCurrency(totalRestRevenue),
              color: "#16a34a",
            }] : []),
            {
              label: "Total Expenses",
              value: formatCurrency(totalExpenses),
              color: "#dc2626",
            },
          ].map((s) => (
            <div
              key={s.label}
              className="rounded-xl p-5 text-center"
              style={{
                background: "white",
                border: "1px solid #E5E1DA",
                boxShadow: "0 2px 8px rgba(221, 215, 204,0.05)",
              }}
            >
              <div
                className="text-2xl font-bold"
                style={{ color: s.color, fontFamily: "Times New Roman, serif" }}
              >
                {s.value}
              </div>
              <div className="text-sm mt-1" style={{ color: "#6B7280" }}>
                {s.label}
              </div>
            </div>
          ))}
        </div>

        {/* Tab Navigation */}
        <div
          className="flex gap-1 p-1 rounded-xl"
          style={{ background: "rgba(229,225,218,0.5)" }}
        >
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => handleTabChange(tab.key as any)}
              className="flex-1 py-2 rounded-lg text-sm font-medium transition-all"
              style={{
                background: activeTab === tab.key ? "white" : "transparent",
                color: activeTab === tab.key ? DARKGOLD : "#9CA3AF",
                boxShadow:
                  activeTab === tab.key
                    ? "0 1px 4px #E5E1DA"
                    : "none",
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Charts */}
        <div
          className="rounded-2xl p-6"
          style={{
            background: "white",
            border: "1px solid #E5E1DA",
            boxShadow: "0 2px 12px rgba(184,134,11,0.06)",
          }}
        >
          {activeTab === "revenue" && (
            <div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div 
                  className="rounded-2xl p-6"
                  style={{ border: "1px solid #E5E1DA", background: "#F9F8F6" }}
                >
                  <h3 className="font-semibold mb-6 text-sm" style={{ color: DARKGOLD }}>Revenue Trend (Last 15 Days)</h3>
                  <ResponsiveContainer width="100%" height={250}>
                    <AreaChart data={trendData}>
                      <defs>
                        <linearGradient id="colorRoom" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={GOLD} stopOpacity={0.1}/>
                          <stop offset="95%" stopColor={GOLD} stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E1DA" vertical={false} />
                      <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 10 }} tickFormatter={(v: any) => `₹${v}`} />
                      <Tooltip />
                      <Area type="monotone" dataKey="Room" stroke={GOLD} fillOpacity={1} fill="url(#colorRoom)" />
                      {!isPMSApp && <Area type="monotone" dataKey="Rest" stroke="#16a34a" fill="#16a34a" fillOpacity={0.05} />}
                    </AreaChart>
                  </ResponsiveContainer>
                </div>

                <div 
                  className="rounded-2xl p-6"
                  style={{ border: "1px solid #E5E1DA", background: "#F9F8F6" }}
                >
                  <h3 className="font-semibold mb-6 text-sm" style={{ color: DARKGOLD }}>Revenue Mix</h3>
                  <ResponsiveContainer width="100%" height={250}>
                    <PieChart>
                      <Pie
                        data={revenueMixData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={80}
                        paddingAngle={5}
                      >
                        {revenueMixData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v: number) => formatCurrency(v)} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="mt-8 overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr style={{ background: "#FFFFFF" }}>
                      {[
                        "Hotel",
                        "Room Revenue",
                        ...(!isPMSApp ? ["Restaurant"] : []),
                        "Expenses",
                        "Net",
                      ].map((col) => (
                        <th
                          key={col}
                          className="px-4 py-2 text-left text-xs font-semibold uppercase"
                          style={{ color: DARKGOLD }}
                        >
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {displayHotels.map((h) => {
                      const hBookings = bookings.filter((b) => b.hotelId === h.id);
                      const hOrders = restaurantOrders.filter((o) => o.hotelId === h.id && o.status === "billed");
                      const totalRevenue = hBookings
                        .filter((b) => b.status === "checked_in" || b.status === "checked_out")
                        .reduce((s, b) => s + Number(b.totalAmount || 0), 0);
                      const restaurantRevenue = hOrders.reduce((s, o) => s + Number(o.totalAmount || 0), 0);
                      const exp = expenses
                        .filter((e) => e.hotelId === h.id)
                        .reduce((s, e) => s + Number(e.amount || 0), 0);
                      const net = totalRevenue + restaurantRevenue - exp;
                      return (
                        <tr
                          key={h.id}
                          style={{
                            borderTop: "1px solid rgba(221, 215, 204,0.1)",
                          }}
                        >
                          <td className="px-4 py-2 font-medium text-sm">
                            {h.name}
                          </td>
                          <td
                            className="px-4 py-2 text-sm"
                            style={{ color: GOLD }}
                          >
                            {formatCurrency(totalRevenue)}
                          </td>
                          {!isPMSApp && (
                            <td
                              className="px-4 py-2 text-sm"
                              style={{ color: "#16a34a" }}
                            >
                              {formatCurrency(restaurantRevenue)}
                            </td>
                          )}
                          <td
                            className="px-4 py-2 text-sm"
                            style={{ color: "#dc2626" }}
                          >
                            {formatCurrency(exp)}
                          </td>
                          <td
                            className="px-4 py-2 font-bold text-sm"
                            style={{ color: net >= 0 ? "#16a34a" : "#dc2626" }}
                          >
                            {formatCurrency(net)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === "occupancy" && (
            <div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div>
                  <h3 className="font-semibold mb-6 text-sm" style={{ color: DARKGOLD }}>Occupancy Trend</h3>
                  <ResponsiveContainer width="100%" height={250}>
                    <BarChart data={occupancyData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E1DA" vertical={false} />
                      <XAxis dataKey="hotel" tick={{ fontSize: 11 }} />
                      <YAxis tickFormatter={(v: any) => `${v}%`} domain={[0, 100]} />
                      <Tooltip />
                      <Bar dataKey="Occupancy" fill={GOLD} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                
                <div 
                  className="rounded-2xl p-6"
                  style={{ border: "1px solid #E5E1DA", background: "#F9F8F6" }}
                >
                  <h3 className="font-semibold mb-6 text-sm" style={{ color: DARKGOLD }}>Stay Duration Distribution</h3>
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={durationData} layout="vertical">
                      <XAxis type="number" hide />
                      <YAxis dataKey="name" type="category" width={80} tick={{ fontSize: 10 }} />
                      <Tooltip />
                      <Bar dataKey="count" fill={DARKGOLD} radius={[0, 4, 4, 0]} barSize={20} />
                    </BarChart>
                  </ResponsiveContainer>
                  <p className="text-[10px] text-gray-500 mt-2 italic text-center">Breakdown of bookings by number of nights</p>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-4">
                {occupancyData.map((d) => (
                  <div
                    key={d.hotel}
                    className="rounded-xl p-4 text-center"
                    style={{
                      background: "#FFFFFF",
                      border: "1px solid #E5E1DA",
                    }}
                  >
                    <div className="text-3xl font-bold" style={{ color: GOLD }}>
                      {d.Occupancy}%
                    </div>
                    <div className="text-sm mt-1" style={{ color: "#6B7280" }}>
                      {d.hotel}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === "expense" && (
            <div className="flex gap-8 items-start">
              <div className="flex-1">
                <h3
                  className="font-semibold mb-6"
                  style={{
                    fontFamily: "Times New Roman, serif",
                    color: DARKGOLD,
                  }}
                >
                  Expenses by Category
                </h3>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={expData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={120}
                      label={({ name, percent }: { name: string; percent: number }) =>
                        `${name} ${(percent * 100).toFixed(0)}%`
                      }
                    >
                      {expData.map((_, idx) => (
                        <Cell
                          key={idx}
                          fill={CHART_COLORS[idx % CHART_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v: number) => formatCurrency(v)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="w-64">
                <h3
                  className="font-semibold mb-3 text-sm"
                  style={{ color: DARKGOLD }}
                >
                  Category Breakdown
                </h3>
                {expData.map((d, idx) => (
                  <div
                    key={d.name}
                    className="flex items-center justify-between py-2"
                    style={{ borderBottom: "1px solid rgba(221, 215, 204,0.1)" }}
                  >
                    <div className="flex items-center gap-2">
                      <div
                        className="w-3 h-3 rounded-full"
                        style={{
                          background: CHART_COLORS[idx % CHART_COLORS.length],
                        }}
                      />
                      <span className="text-sm" style={{ color: "#1F2937" }}>
                        {d.name}
                      </span>
                    </div>
                    <span
                      className="text-sm font-semibold"
                      style={{ color: "#dc2626" }}
                    >
                      {formatCurrency(d.value)}
                    </span>
                  </div>
                ))}
                <div
                  className="flex justify-between pt-2 font-bold"
                  style={{ color: DARKGOLD }}
                >
                  <span>Total</span>
                  <span>
                    {formatCurrency(expData.reduce((s, d) => s + d.value, 0))}
                  </span>
                </div>
              </div>
            </div>
          )}

          {activeTab === "restaurant" && (
            <div>
              <h3
                className="font-semibold mb-6"
                style={{
                  fontFamily: "Times New Roman, serif",
                  color: DARKGOLD,
                }}
              >
                Restaurant Performance
              </h3>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={restaurantData}>
                  <XAxis
                    dataKey="hotel"
                    tick={{ fill: "#6B7280", fontSize: 12 }}
                  />
                  <YAxis
                    tick={{ fill: "#6B7280", fontSize: 11 }}
                    tickFormatter={(v: any) => `₹${(v / 1000).toFixed(0)}K`}
                  />
                  <Tooltip formatter={(v: number) => formatCurrency(v)} />
                  <Bar dataKey="Revenue" fill="#16a34a" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr style={{ background: "#FFFFFF" }}>
                      {["Hotel", "Orders", "Revenue"].map((col) => (
                        <th
                          key={col}
                          className="px-4 py-2 text-left text-xs font-semibold uppercase"
                          style={{ color: DARKGOLD }}
                        >
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {restaurantData.map((d) => (
                      <tr
                        key={d.hotel}
                        style={{ borderTop: "1px solid rgba(221, 215, 204,0.1)" }}
                      >
                        <td className="px-4 py-2 font-medium text-sm">
                          {d.hotel}
                        </td>
                        <td className="px-4 py-2 text-sm">{d.Orders}</td>
                        <td
                          className="px-4 py-2 font-bold text-sm"
                          style={{ color: "#16a34a" }}
                        >
                          {formatCurrency(d.Revenue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
