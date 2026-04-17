import { nightsBetween } from "../utils/dateIST";
import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { useAuth } from "../contexts/AuthContext";
import { usePMS } from "../contexts/PMSContext";
import { formatActualCheckInDateTime, formatCheckOutDateTime } from "../utils/format";
import {
  ArrowLeft,
  Search,
  LogOut,
  AlertTriangle,
  FileText,
  CheckCircle2,
  Building,
  User,
  Calendar
} from "lucide-react";

export function CheckOut() {
  const { currentHotelId, isAdmin } = useAuth();
  const { bookings } = usePMS();
  const navigate = useNavigate();

  const [loading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [lastCheckoutInfo, setLastCheckoutInfo] = useState<{room: string, id: string} | null>(null);

  const [searchParams] = useSearchParams();
  const paramBookingId = searchParams.get("bookingId");

  useEffect(() => {
    if (paramBookingId && bookings.length > 0) {
      const booking = bookings.find((b: any) => b.id === paramBookingId);
      if (booking && booking.status === "checked_in") {
        handleInitiateCheckout(booking);
      }
    }
  }, [paramBookingId, bookings]);

  const handleInitiateCheckout = (booking: any) => {
    const routePrefix = isAdmin ? "/admin" : "/hotel";
    navigate(`${routePrefix}/settle/${booking.id}`);
  };

  const calculateDays = (checkIn: string, checkOut: string, checkInTime?: string, checkOutTime?: string) => {
    if (!checkIn || !checkOut) return 1;
    return nightsBetween(
      `${checkIn}T${checkInTime || "14:00"}`,
      `${checkOut}T${checkOutTime || "12:00"}`,
    );
  };

  const getFilteredBookings = () => {
    const activeBookings = bookings.filter((b: any) => {
      const isCheckedIn = b?.status === "checked_in";
      const matchHotel = !currentHotelId || b?.hotelId === currentHotelId;
      return isCheckedIn && matchHotel;
    });

    if (!searchQuery) return activeBookings;
    const query = searchQuery.toLowerCase();
    return activeBookings.filter((b: any) =>
      b.guestName?.toLowerCase().includes(query) ||
      b.room?.roomNumber?.toLowerCase().includes(query)
    );
  };

  const filteredBookings = getFilteredBookings();

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 shadow-sm flex-shrink-0">
        <div className="px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate(isAdmin ? "/admin/dashboard" : "/hotel/dashboard")}
              className="p-2 hover:bg-gray-100 rounded-lg transition"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-xl font-bold text-gray-900">Check Out Guests</h1>
              <p className="text-sm text-gray-500">Manage departures and generate final bills</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search guest or room..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 pr-4 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500 outline-none w-64"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 p-6 overflow-hidden flex flex-col">
        {loading ? (
          <div className="flex items-center justify-center p-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-600"></div>
          </div>
        ) : (
          <div className="bg-white rounded-xl shadow border border-gray-200 flex-1 flex flex-col overflow-hidden">
            <div className="overflow-x-auto flex-1">
              <table className="w-full text-left border-collapse">
                <thead className="bg-gray-50 sticky top-0 z-10 border-b border-gray-200">
                  <tr>
                    <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Guest & Room</th>
                    <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Stay Details</th>
                    <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Billing</th>
                    <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {filteredBookings.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-6 py-12 text-center text-gray-500">
                        <LogOut className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                        <p className="text-lg font-medium text-gray-900">No rooms checked in</p>
                        <p className="text-sm">There are currently no active check-ins for this hotel.</p>
                      </td>
                    </tr>
                  ) : (
                    filteredBookings.map((booking) => {
                      const balanceDue = Number(booking.bill?.balanceDue || 0);
                      const hasBalance = balanceDue > 0;
                      const totalAmount = Number(booking.bill?.totalAmount || booking.totalAmount || 0);

                      return (
                        <tr key={booking.id} className="hover:bg-gray-50 transition-colors">
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex items-start gap-4">
                              <div className="h-10 w-10 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0 text-red-600 font-bold">
                                {booking.room?.roomNumber || "?"}
                              </div>
                              <div>
                                <div className="font-medium text-gray-900 flex items-center gap-2">
                                  <User className="w-4 h-4 text-gray-400" />
                                  {booking.guestName}
                                </div>
                                <div className="text-xs text-gray-500 flex items-center gap-2 mt-1">
                                  <Building className="w-3 h-3" />
                                  {booking.room?.roomType?.name || "Standard Room"}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex flex-col gap-1 text-sm">
                              <div className="flex items-center gap-2 text-gray-700">
                                <Calendar className="w-4 h-4 text-gray-400" />
                                Check In: <span className="font-medium text-gray-900">{formatActualCheckInDateTime(booking, booking?.reservation, booking?.checkInDate)}</span>
                              </div>
                              <div className="flex items-center gap-2 text-gray-700">
                                <LogOut className="w-4 h-4 text-gray-400" />
                                Expected: <span className="font-medium text-gray-900">{formatCheckOutDateTime(booking, booking?.reservation, booking?.checkOutDate)}</span>
                              </div>
                              <div className="text-xs text-gray-500 mt-1">
                                Stay Duration: {calculateDays(booking.checkInDate, booking.checkOutDate, booking.checkInTime, booking.checkOutTime)} Night(s)
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex flex-col gap-1.5">
                              <div className="flex items-center justify-between text-sm w-32">
                                <span className="text-gray-500">Total:</span>
                                <span className="font-medium text-gray-900">₹{totalAmount.toLocaleString()}</span>
                              </div>
                              <div className={`flex items-center justify-between text-sm w-32 font-medium ${hasBalance ? 'text-red-600' : 'text-green-600'}`}>
                                <span>Action:</span>
                                {hasBalance ? (
                                  <span className="flex items-center gap-1">Bal ₹{balanceDue.toLocaleString()}</span>
                                ) : (
                                  <span className="flex items-center gap-1"><CheckCircle2 className="w-4 h-4" /> Settled</span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-right">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={() => navigate(isAdmin ? `/admin/invoices` : `/hotel/invoices`)}
                                className="p-2 text-gray-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition"
                                title="View Invoice"
                              >
                                <FileText className="w-5 h-5" />
                              </button>
                              <button
                                onClick={() => handleInitiateCheckout(booking)}
                                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-medium rounded-lg flex items-center gap-2 shadow-sm transition"
                              >
                                <LogOut className="w-4 h-4" />
                                Checkout
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Success Modal */}
      {showSuccessModal && lastCheckoutInfo && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden p-8 text-center animate-in zoom-in duration-300">
            <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6 text-green-600">
              <CheckCircle2 className="w-12 h-12" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Check-out Successful!</h2>
            <p className="text-gray-600 mb-8">
              Room {lastCheckoutInfo.room} has been successfully checked out. You can now view or print the final invoice.
            </p>
            <div className="flex flex-col gap-3">
              <button
                onClick={() => {
                  setShowSuccessModal(false);
                  navigate(isAdmin ? `/admin/invoices?bookingId=${lastCheckoutInfo.id}` : `/hotel/invoices?bookingId=${lastCheckoutInfo.id}`);
                }}
                className="w-full py-3 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl transition-all shadow-lg"
              >
                View Invoice
              </button>
              <button
                onClick={() => setShowSuccessModal(false)}
                className="w-full py-3 border border-gray-200 text-gray-600 hover:bg-gray-50 rounded-xl transition-all font-medium"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
