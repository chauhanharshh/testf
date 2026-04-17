import { nightsBetween, todayIST } from "../utils/dateIST";
import { useState, useEffect, useMemo } from "react";
import { useParams, useNavigate } from "react-router";
import { usePMS } from "../contexts/PMSContext";
import { useAuth } from "../contexts/AuthContext";
import api from "../services/api";
import { AppLayout } from "../layouts/AppLayout";
import {
   ArrowLeft,
   Plus,
   Trash2,
   Save,
   IndianRupee,
   CreditCard,
   AlertTriangle,
   CheckCircle2,
   Calendar,
   Clock,
   User,
   Building,
   DollarSign,
   Tag,
   Phone,
   FileText,
   UserCheck,
   ChevronRight,
   Receipt,
   Wallet,
   Users,
   Briefcase
} from "lucide-react";
import { calculateRoomTax } from "../utils/tax";
import { } from "../utils/format";
import { toast } from "sonner";
import { InvoiceModal } from "../components/InvoiceModal";

const GroupBox = ({ title, children, className = "" }: { title: string, children: React.ReactNode, className?: string }) => (
   <div className={`relative border border-[#C6A75E]/40 rounded-sm p-6 pt-7 mb-6 ${className}`}>
      <label className="absolute -top-3 left-4 bg-[#FDFDFD] px-2 text-[#7a5c00] font-bold text-sm tracking-tight">
         {title}
      </label>
      {children}
   </div>
);

const FormItem = ({ label, children, className = "", labelWidth = "160px" }: { label: string, children: React.ReactNode, className?: string, labelWidth?: string }) => (
   <div className={`grid grid-cols-[var(--l-width)_1fr] items-center mb-3 last:mb-0 ${className}`} style={{ "--l-width": labelWidth } as any}>
      <label className="text-sm font-medium text-gray-600 leading-none">{label}</label>
      <div className="flex items-center">{children}</div>
   </div>
);

export function BillSettlement() {
   const { id } = useParams();
   const navigate = useNavigate();
   const { isAdmin, currentHotelId } = useAuth();
   const { updateBooking, addMiscCharge, deleteMiscCharge, bookings, addInvoice } = usePMS();

   const [loading, setLoading] = useState(true);
   const [error, setError] = useState<string | null>(null);
   const [bookingData, setBookingData] = useState<any>(null);
   const [rawBooking, setRawBooking] = useState<any>(null);
   const [miscCharges, setMiscCharges] = useState<any[]>([]);
   const [paymentMode, setPaymentMode] = useState<"cash" | "upi" | "">("cash");
   const [isProcessing, setIsProcessing] = useState(false);
   const [showSuccessModal, setShowSuccessModal] = useState(false);
   const [showInvoicePreview, setShowInvoicePreview] = useState(false);
   const [generatedInvoice, setGeneratedInvoice] = useState<any>(null);

   // Editable fields
   const [roomRate, setRoomRate] = useState<number>(0);
   const [nights, setNights] = useState<number>(1);
   const [discount, setDiscount] = useState<number>(0);
   const [guestName, setGuestName] = useState("");
   const [paxAdults, setPaxAdults] = useState<number>(0);
   const [paxChildren, setPaxChildren] = useState<number>(0);
   const [guestType, setGuestType] = useState("");
   const [mealPlan, setMealPlan] = useState("");
   const [advancePaid, setAdvancePaid] = useState<number>(0);
   const [regNum, setRegNum] = useState("");

   // Date/Time States
   const [checkInDate, setCheckInDate] = useState("");
   const [checkInTime, setCheckInTime] = useState("");
   const [checkOutDate, setCheckOutDate] = useState("");
   const [checkOutTime, setCheckOutTime] = useState("");

   // Misc charge form state
   const [newCharge, setNewCharge] = useState({ description: "", amount: 0, category: "extra" });

   useEffect(() => {
      fetchData();
   }, [id]);

   const fetchData = async () => {
      try {
         setLoading(true);
         const [bookingRes, previewRes] = await Promise.all([
            api.get(`/bookings/${id}`),
            api.get(`/bookings/${id}/checkout-preview`)
         ]);

         const booking = bookingRes.data.data;
         const preview = previewRes.data.data;

         setBookingData(preview);
         setRawBooking(booking);
         const calculatedNights = preview.nights || calculateDays(booking.checkInDate, booking.checkOutDate, booking.checkInTime, booking.checkOutTime);

         setRoomRate(preview.roomCharges / Math.max(1, calculatedNights));
         setNights(calculatedNights);
         setDiscount(preview.discount || 0);
         setMiscCharges(booking.miscCharges || []);
         
         // New editable states
         setGuestName(booking.guestName || "");
         setPaxAdults(booking.pax || 2);
         setPaxChildren(booking.children || 0);
         setGuestType(booking.type || "WALK-IN");
         setMealPlan(booking.mealPlan || "Room Only (EP)");
         setAdvancePaid(preview.paidAmount || 0);
         setRegNum(`REG-X${id?.slice(-6).toUpperCase()}`);

         // Initialize dates/times
         setCheckInDate(booking.checkInDate?.split('T')[0] || "");
         setCheckInTime(booking.checkInTime || "14:00");
         setCheckOutDate(booking.checkOutDate?.split('T')[0] || "");
         setCheckOutTime(booking.checkOutTime || "12:00");

      } catch (err: any) {
         console.error("Failed to fetch settlement data:", err);
         setError("Unable to load booking details.");
      } finally {
         setLoading(false);
      }
   };

   const calculateDays = (checkIn: string, checkOut: string, checkInTime?: string, checkOutTime?: string) => {
      if (!checkIn || !checkOut) return 1;
      return nightsBetween(
         `${checkIn}T${checkInTime || "14:00"}`,
         `${checkOut}T${checkOutTime || "12:00"}`,
      );
   };

   const round2 = (v: number) => Math.round((Number(v || 0) + Number.EPSILON) * 100) / 100;

   const roomTotal = round2(roomRate * nights);
   const miscTotal = miscCharges.reduce((sum, c) => sum + (Number(c.amount) * (c.quantity || 1)), 0);
   const subtotal = round2(roomTotal + miscTotal);

   const taxInfo = useMemo(() => calculateRoomTax(roomRate, nights), [roomRate, nights]);
   const taxAmount = taxInfo.amount;

   const grandTotal = round2(Math.max(0, subtotal - discount + taxAmount));
   const balanceDue = round2(Math.max(0, grandTotal - advancePaid));

   const handleAddMiscCharge = async () => {
      if (!newCharge.description || newCharge.amount <= 0) {
         toast.error("Please provide valid description and amount");
         return;
      }
      try {
         setIsProcessing(true);
         await addMiscCharge({
            bookingId: id,
            description: newCharge.description,
            amount: Number(newCharge.amount),
            quantity: 1,
            category: newCharge.category, 
            hotelId: currentHotelId,
            date: todayIST()
         });
         setNewCharge({ description: "", amount: 0, category: "extra" });
         toast.success("Charge added successfully");
         // Refresh from server to get official totals
         await fetchData();
      } catch (err) {
         toast.error("Failed to add charge");
      } finally {
         setIsProcessing(false);
      }
   };

   const handleDeleteCharge = async (chargeId: string) => {
      try {
         setIsProcessing(true);
         await deleteMiscCharge(chargeId);
         toast.success("Charge removed");
         await fetchData();
      } catch (err) {
         toast.error("Failed to remove charge");
      } finally {
         setIsProcessing(false);
      }
   };

   useEffect(() => {
      if (!checkInDate || !checkOutDate) return;
      const newNights = calculateDays(checkInDate, checkOutDate, checkInTime, checkOutTime);
      if (newNights !== nights) {
         setNights(newNights);
      }
   }, [checkInDate, checkOutDate, checkInTime, checkOutTime]);

   const handleProcessCheckout = async () => {
      if (balanceDue > 0 && !paymentMode) {
         toast.error("Please select a payment mode.");
         return;
      }
      
      const toastId = toast.loading("Starting checkout process...");
      
      try {
         setIsProcessing(true);
         setError(null);

         // PHASE 1: Sync all manual overrides to database
         toast.loading("Phase 1/3: Synchronizing guest details...", { id: toastId });
         await api.put(`/bookings/${id}`, {
            guestName,
            pax: Number(paxAdults),
            children: Number(paxChildren),
            type: guestType,
            mealPlan,
            roomPrice: roomRate,
            discount: discount,
            paidAmount: Number(advancePaid),
            checkInDate,
            checkInTime,
            checkOutDate,
            checkOutTime,
            nights,
            registrationNumber: regNum
         });

         // PHASE 2: Finalize settlement and room status
         toast.loading("Phase 2/3: Finalizing settlement & room status...", { id: toastId });
         // Use the server's exact balance to avoid rounding mismatch (e.g. 2619.75 vs 2620)
         const serverBalanceDue = Number(bookingData?.balanceDue ?? balanceDue);
         const checkoutRes = await api.put(`/bookings/${id}/check-out`, {
            finalPayment: serverBalanceDue,
            paymentMode: paymentMode || "cash",
         });

         const invoiceData = checkoutRes.data.data?.invoice;
         if (invoiceData) {
            setGeneratedInvoice(invoiceData);
         }

         // PHASE 3: No longer needed separately as backend does it in Phase 2
         toast.loading("Phase 3/3: Preparing invoice preview...", { id: toastId });

         toast.success("Checkout completed successfully!", { id: toastId });
         if (invoiceData) {
             setShowInvoicePreview(true);
             setShowSuccessModal(false); // Skip success modal for immediate preview
         } else {
             setShowSuccessModal(true);
         }
      } catch (err: any) {
         const msg = err.response?.data?.message || "Checkout failed. Please try again.";
         setError(msg);
         toast.error(msg, { id: toastId });
      } finally {
         setIsProcessing(false);
      }
   };

   if (loading) return (
      <AppLayout title="Billing & Settlement">
         <div className="flex items-center justify-center p-12 h-[80vh]">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
         </div>
      </AppLayout>
   );


   return (
      <AppLayout title="Billing & Settlement">
         <style>{`
            /* Hide spin-button for Chrome, Safari, Edge, Opera */
            input::-webkit-outer-spin-button,
            input::-webkit-inner-spin-button {
               -webkit-appearance: none;
               margin: 0;
            }

            /* Hide spin-button for Firefox */
            input[type=number] {
               -moz-appearance: textfield;
            }
         `}</style>
         <div className="min-h-screen bg-[#FDFDFD] pb-32" style={{ fontFamily: 'Calibri, sans-serif' }}>

            {/* Simple Page Header */}
            <div className="max-w-7xl mx-auto px-6 py-6 border-b border-gray-100 flex items-center justify-between mb-8">
               <div className="flex items-center gap-4">
                  <button onClick={() => navigate(-1)} className="p-2 border border-gray-200 text-gray-500 rounded-sm hover:bg-gray-50 transition-all">
                     <ArrowLeft className="w-5 h-5" />
                  </button>
                  <h1 className="text-xl font-bold text-gray-800 uppercase tracking-tight">Guest Billing & Settlement Form</h1>
               </div>
               <div className="flex items-center gap-6">
                  <div className="text-right">
                     <p className="text-[10px] font-black text-gray-400 uppercase leading-none">Checkout Mode</p>
                     <p className="text-lg font-bold text-red-600 leading-none mt-1">ROOM {bookingData?.roomNumber}</p>
                  </div>
               </div>
            </div>

            <div className="max-w-7xl mx-auto px-6">

               {/* Section 1: Guest Identity & Stay Information */}
               <GroupBox title="Guest Identity & Stay Details">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-1">
                     <div className="space-y-3">
                        <FormItem label="Entry Date">
                           <input type="date" value={checkInDate} onChange={e => setCheckInDate(e.target.value)} className="text-sm font-bold text-gray-900 bg-white px-3 py-1.5 rounded-sm border border-gray-300 focus:outline-none focus:ring-1 focus:ring-[#C6A75E] min-w-[200px]" />
                        </FormItem>
                        <FormItem label="Guest Name">
                           <input type="text" value={guestName} onChange={e => setGuestName(e.target.value)} className="text-sm font-bold text-gray-900 border border-gray-300 px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-[#C6A75E] min-w-[280px]" />
                        </FormItem>
                        <FormItem label="Registration Num">
                           <input type="text" value={regNum} onChange={e => setRegNum(e.target.value)} className="text-sm font-bold text-gray-500 border border-gray-100 px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-[#C6A75E] bg-gray-50/30" />
                        </FormItem>
                     </div>
                     <div className="space-y-3">
                        <FormItem label="Check-In Date/Time">
                           <div className="flex gap-1">
                              <input type="date" value={checkInDate} onChange={e => setCheckInDate(e.target.value)} className="text-xs font-bold border border-gray-300 px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-[#C6A75E]/50" />
                              <input type="time" value={checkInTime} onChange={e => setCheckInTime(e.target.value)} className="text-xs font-bold border border-gray-300 px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-[#C6A75E]/50" />
                           </div>
                        </FormItem>
                        <FormItem label="Check-Out Date/Time">
                           <div className="flex gap-1">
                              <input type="date" value={checkOutDate} onChange={e => setCheckOutDate(e.target.value)} className="text-xs font-bold border border-gray-300 px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-[#C6A75E]/50" />
                              <input type="time" value={checkOutTime} onChange={e => setCheckOutTime(e.target.value)} className="text-xs font-bold border border-gray-300 px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-[#C6A75E]/50" />
                           </div>
                        </FormItem>
                        <FormItem label="Period of Stay (Days)">
                           <input type="number" readOnly value={nights} className="text-xs font-bold border border-gray-300 bg-gray-50 px-2.5 py-1.5 w-20 text-center" />
                        </FormItem>
                     </div>
                  </div>
               </GroupBox>

               {/* Section 2: Guest Details Breakdown */}
               <GroupBox title="Enter Guest Details">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                     <FormItem label="Pax Adults" labelWidth="100px">
                        <input type="number" value={paxAdults} onChange={e => setPaxAdults(Number(e.target.value))} className="text-xs font-bold border border-gray-300 bg-white px-2.5 py-1.5 w-16 focus:outline-none focus:ring-1 focus:ring-[#C6A75E]" />
                     </FormItem>
                     <FormItem label="Pax Children" labelWidth="100px">
                        <input type="number" value={paxChildren} onChange={e => setPaxChildren(Number(e.target.value))} className="text-xs font-bold border border-gray-300 bg-white px-2.5 py-1.5 w-16 focus:outline-none focus:ring-1 focus:ring-[#C6A75E]" />
                     </FormItem>
                     <FormItem label="Guest Type" labelWidth="100px">
                        <select 
                           value={guestType} 
                           onChange={e => setGuestType(e.target.value)} 
                           className="text-xs font-bold text-[#A8832D] uppercase px-3 py-1.5 bg-[#FAF7ED] border border-[#C6A75E]/30 rounded-sm focus:outline-none focus:ring-1 focus:ring-[#C6A75E] cursor-pointer"
                        >
                           <option value="WALK-IN">WALK-IN</option>
                           <option value="RESERVATION">RESERVATION</option>
                           <option value="CORPORATE">CORPORATE</option>
                           <option value="OTA">OTA (ONLINE Agency)</option>
                        </select>
                     </FormItem>
                  </div>
                  <div className="mt-4 pt-4 border-t border-dotted border-gray-200">
                     <FormItem label="Meal Plan Type" labelWidth="120px">
                        <select 
                           value={mealPlan} 
                           onChange={e => setMealPlan(e.target.value)} 
                           className="text-xs font-bold text-gray-700 uppercase bg-yellow-50 px-4 py-1.5 border border-yellow-200 focus:outline-none focus:ring-1 focus:ring-[#C6A75E] cursor-pointer"
                        >
                           <option value="EP">EP - European Plan (Room Only)</option>
                           <option value="CP">CP - Continental Plan (Room + Breakfast)</option>
                           <option value="MAP">MAP - Modified American Plan (Breakfast + Dinner)</option>
                           <option value="AP">AP - American Plan (All Meals)</option>
                        </select>
                     </FormItem>
                  </div>
               </GroupBox>

               {/* Section 3: Billing Info table layout */}
               <GroupBox title="Booking Amount Details">
                  <div className="flex flex-col md:flex-row gap-12">
                     <div className="flex-1 space-y-4">
                        <FormItem label="Total Room Rent" labelWidth="200px">
                           <input 
                              type="number" 
                              value={roomTotal || 0} 
                              onChange={e => {
                                 const val = Number(e.target.value);
                                 setRoomRate(isNaN(val) ? 0 : val / Math.max(1, nights));
                              }} 
                              className="text-base font-bold text-gray-900 border border-gray-300 px-3 py-1 w-40 text-right focus:outline-none focus:ring-1 focus:ring-[#C6A75E]" 
                           />
                        </FormItem>
                        <FormItem label="Total Other Charges" labelWidth="200px">
                           <span className="text-base font-bold text-gray-900 border-b border-gray-200 min-w-[140px] text-right pb-1">₹{miscTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                        </FormItem>
                        <FormItem label="Applied Discount" labelWidth="200px">
                           <input type="number" value={discount || 0} onChange={e => setDiscount(Number(e.target.value) || 0)} className="text-base font-bold border border-gray-300 px-3 py-1 w-32 text-right text-red-600 focus:outline-none focus:ring-1 focus:ring-[#C6A75E]" />
                        </FormItem>
                     </div>
                     <div className="flex-1 space-y-4 border-l md:border-l border-dotted border-gray-300 pl-4 md:pl-12">
                        <FormItem label="Advance Payment (Paid)" labelWidth="200px">
                           <input type="number" value={advancePaid || 0} onChange={e => setAdvancePaid(Number(e.target.value) || 0)} className="text-base font-bold text-green-700 bg-green-50 px-4 py-1.5 border border-green-100 w-40 text-right focus:outline-none focus:ring-1 focus:ring-[#C6A75E]" />
                        </FormItem>
                        <FormItem label="Net Balance Due" labelWidth="200px">
                           <span className="text-2xl font-black text-red-600 bg-red-50 px-6 py-2 border-2 border-red-200 min-w-[140px] text-right shadow-sm tracking-tighter">
                              ₹{balanceDue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                           </span>
                        </FormItem>
                     </div>
                  </div>
               </GroupBox>

               {/* Section 4: POS Charges table */}
               <GroupBox title="Enter Additional Charges & POS Items">
                  <div className="max-w-4xl border border-gray-200 rounded-sm overflow-hidden mb-4">
                     <table className="w-full text-left bg-white border-collapse">
                        <thead>
                           <tr className="bg-gray-100 border-b border-gray-200 text-[11px] font-black uppercase text-gray-500 tracking-wider">
                              <th className="py-3 px-4 w-12 border-r border-gray-200 text-center">#</th>
                              <th className="py-3 px-4 w-40 border-r border-gray-200">Category</th>
                              <th className="py-3 px-4 border-r border-gray-200">Description</th>
                              <th className="py-3 px-4 w-32 border-r border-gray-200 text-right">Amount</th>
                              <th className="py-3 px-4 w-20 text-center">Delete</th>
                           </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                           {miscCharges.map((charge, idx) => (
                              <tr key={charge.id} className="text-sm border-b border-gray-100 hover:bg-gray-50/30 transition-colors">
                                 <td className="py-2.5 px-4 border-r border-gray-200 text-center font-medium text-gray-400">{String(idx + 1).padStart(2, '0')}</td>
                                 <td className="py-2.5 px-4 border-r border-gray-200">
                                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-gray-100 text-gray-500 uppercase tracking-tighter">
                                       {charge.category || 'misc'}
                                    </span>
                                 </td>
                                 <td className="py-2.5 px-4 border-r border-gray-200 font-bold text-gray-700 italic">{charge.description}</td>
                                 <td className="py-2.5 px-4 border-r border-gray-200 text-right font-black text-gray-900">₹{charge.amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                 <td className="py-2.5 px-4 text-center">
                                    <button 
                                       onClick={() => handleDeleteCharge(charge.id)} 
                                       className="p-1.5 text-gray-300 hover:text-red-600 hover:bg-red-50 rounded-sm transition-all"
                                       title="Remove Charge"
                                    >
                                       <Trash2 className="w-4 h-4" />
                                    </button>
                                 </td>
                              </tr>
                           ))}
                           {/* Input Row */}
                           <tr className="bg-amber-50/30">
                              <td className="py-3 px-4 border-r border-gray-200 text-center">
                                 <div className="w-2 h-2 rounded-full bg-[#C6A75E] mx-auto animate-pulse"></div>
                              </td>
                              <td className="py-3 px-4 border-r border-gray-200">
                                 <select 
                                    value={newCharge.category} 
                                    onChange={e => setNewCharge(v => ({ ...v, category: e.target.value }))} 
                                    className="w-full text-[10px] font-black border border-gray-300 px-2 py-1.5 bg-white uppercase focus:ring-1 focus:ring-[#C6A75E] outline-none"
                                 >
                                    <option value="extra">Extra</option>
                                    <option value="laundry">Laundry</option>
                                    <option value="food">Food & Bev</option>
                                    <option value="room_service">Room Service</option>
                                    <option value="other">Other</option>
                                 </select>
                              </td>
                              <td className="py-3 px-4 border-r border-gray-200">
                                 <input 
                                    placeholder="Describe the charge..." 
                                    value={newCharge.description} 
                                    onChange={e => setNewCharge(v => ({ ...v, description: e.target.value }))} 
                                    className="w-full text-xs font-bold border border-gray-300 px-3 py-1.5 bg-white focus:ring-1 focus:ring-[#C6A75E] outline-none" 
                                 />
                              </td>
                              <td className="py-3 px-4 border-r border-gray-200">
                                 <input 
                                    type="number" 
                                    placeholder="₹0" 
                                    value={newCharge.amount || ""} 
                                    onChange={e => setNewCharge(v => ({ ...v, amount: Number(e.target.value) }))} 
                                    className="w-full text-xs font-black border border-gray-300 px-3 py-1.5 bg-white text-right focus:ring-1 focus:ring-[#C6A75E] outline-none text-green-700" 
                                 />
                              </td>
                              <td className="py-3 px-4 text-center">
                                 <button onClick={handleAddMiscCharge} className="bg-gray-900 text-white p-2 rounded-sm hover:bg-black transition-all shadow-sm active:scale-95">
                                    <Plus className="w-4 h-4" />
                                 </button>
                              </td>
                           </tr>
                        </tbody>
                     </table>
                  </div>
               </GroupBox>

               {/* Content ends here */}
            </div>

            {/* Compact Integrated Sticky Footer (Sidebar Fix) */}
            <div 
               className="fixed bottom-0 right-0 bg-white border-t border-gray-200 shadow-[0_-15px_40px_rgba(0,0,0,0.12)] z-50 px-6 py-2.5 transition-all duration-300"
               style={{ left: "var(--sidebar-width, 260px)" }}
            >
               <div className="max-w-7xl mx-auto flex flex-row items-center justify-between gap-4">
                  {/* Left: Net Payable */}
                  <div className="flex items-center gap-6">
                     <div className="flex flex-col">
                        <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest leading-none mb-1">Net Folio Due</p>
                        <p className="text-xl font-black text-red-600 tracking-tighter leading-none">₹{balanceDue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                     </div>
                     <div className="h-8 w-px bg-gray-100 hidden sm:block"></div>

                     {/* Middle: Collector Mode */}
                     <div className="flex items-center gap-3">
                        <span className="text-[10px] font-bold text-gray-400 uppercase">Mode:</span>
                        <div className="flex border border-gray-200 p-0.5 rounded-sm bg-gray-50/50">
                           <button onClick={() => setPaymentMode("cash")} className={`px-4 py-1 text-[10px] font-black transition-all rounded-sm ${paymentMode === "cash" ? "bg-gray-800 text-white shadow-sm" : "text-gray-400 hover:text-gray-600"}`}>CASH</button>
                           <button onClick={() => setPaymentMode("upi")} className={`px-4 py-1 text-[10px] font-black transition-all rounded-sm ${paymentMode === "upi" ? "bg-gray-800 text-white shadow-sm" : "text-gray-400 hover:text-gray-600"}`}>UPI</button>
                        </div>
                     </div>
                  </div>

                  {/* Right: Authorize Button */}
                  <div className="flex items-center gap-4">
                     {error && (
                        <div className="hidden xl:flex items-center gap-1.5 px-3 py-1 bg-red-50 border border-red-100 text-red-600 text-[10px] font-bold rounded-sm">
                           <AlertTriangle className="w-3 h-3" /> {error}
                        </div>
                     )}
                     <button
                        onClick={handleProcessCheckout}
                        disabled={isProcessing || (balanceDue > 0 && !paymentMode)}
                        className="px-8 py-2.5 bg-[#A8832D] text-white font-black text-[10px] uppercase tracking-[0.2em] hover:bg-[#7a5c00] transition-all shadow-md active:scale-95 disabled:grayscale flex items-center justify-center gap-2"
                     >
                        {isProcessing ? (
                           <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        ) : (
                           <CheckCircle2 className="w-3 h-3" />
                        )}
                        {isProcessing ? "WAIT..." : "MARK AS PAID & CONFIRM CHECK OUT"}
                     </button>
                  </div>
               </div>
            </div>
         </div>

         {/* Persistence Modal (Success) */}
         {showSuccessModal && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/30 backdrop-blur-sm">
               <div className="bg-white rounded-sm shadow-2xl p-10 max-w-sm w-full text-center border-t-8 border-green-600">
                  <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-6">
                     <CheckCircle2 className="w-8 h-8" strokeWidth={3} />
                  </div>
                  <h2 className="text-xl font-bold text-gray-900 mb-1 uppercase tracking-tighter">Transaction Locked</h2>
                  <p className="text-gray-500 font-medium mb-8 text-xs leading-relaxed">Folio for Room {bookingData?.roomNumber} has been successfully registered and closed in the central database.</p>
                  <div className="space-y-2">
                     <button onClick={() => navigate(isAdmin ? `/admin/invoices?bookingId=${id}` : `/hotel/invoices?bookingId=${id}`)} className="w-full py-3 bg-gray-900 text-white font-bold text-xs uppercase tracking-widest hover:bg-black transition-all">Generate & Print Bill</button>
                     <button onClick={() => navigate("/hotel/checkout")} className="w-full py-3 bg-gray-100 text-gray-500 font-bold text-xs uppercase tracking-widest hover:bg-gray-200 transition-all">Return to Dashboard</button>
                  </div>
               </div>
            </div>
         )}

         {showInvoicePreview && generatedInvoice && (
            <InvoiceModal 
               invoice={generatedInvoice} 
               onClose={() => {
                  setShowInvoicePreview(false);
                  navigate(isAdmin ? "/admin/dashboard" : "/hotel/dashboard");
               }} 
            />
         )}
      </AppLayout>
   );
}
