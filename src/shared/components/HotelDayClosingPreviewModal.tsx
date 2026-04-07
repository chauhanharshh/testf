import React from 'react';
import { X, CheckCircle, Info, Banknote, CreditCard, Wallet, TrendingDown, AlertTriangle } from 'lucide-react';
import { formatCurrency, formatDate } from '../utils/format';

interface DayClosingRecord {
  id: string;
  date: string;
  hotelId: string;
  isLive?: boolean;
  status: "OPEN" | "CLOSED";
  closedAt: string | null;
  closedBy: { fullName: string; username: string } | null;
  cashRcvd: number;
  bankRcvd: number;
  cashPaid: number;
  bankPaid: number;
  creditSale: number;
}

interface HotelDayClosingPreviewModalProps {
  record: DayClosingRecord;
  hotelName: string;
  onClose: () => void;
  onConfirm?: () => void; // Optional: If provided, shows the Confirm button. If not, it's just a view mode.
  loading?: boolean;
}

export function HotelDayClosingPreviewModal({ record, hotelName, onClose, onConfirm, loading }: HotelDayClosingPreviewModalProps) {
  const isViewMode = !onConfirm;
  
  const receivedStats = [
    { label: "Cash Received", value: record.cashRcvd, icon: Banknote, color: "text-green-600" },
    { label: "Bank/Online Received", value: record.bankRcvd, icon: CreditCard, color: "text-blue-600" },
  ];

  const paidStats = [
    { label: "Cash Paid (Expenses)", value: record.cashPaid, icon: TrendingDown, color: "text-red-600" },
    { label: "Bank Paid", value: record.bankPaid, icon: Wallet, color: "text-red-500" },
  ];

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm transition-all animate-in fade-in duration-200">
      <div 
        className="w-full max-w-lg max-h-[90vh] bg-[#FAF7F2] rounded-3xl shadow-2xl border border-[#E5E1DA] overflow-hidden flex flex-col scale-100 animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 bg-[#DDD7CC] border-b border-[#E5E1DA] flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-[#1F2937]" style={{ fontFamily: "Times New Roman, serif" }}>
              {isViewMode ? 'Day Closing Details' : 'Day Closing Preview'}
            </h2>
            <p className="text-[10px] uppercase tracking-widest text-[#6B7280] font-bold mt-1">
              Final Summary for {formatDate(record.date)}
            </p>
          </div>
          <button 
            onClick={onClose}
            className="p-2 hover:bg-black/5 rounded-xl transition-colors text-[#6B7280]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Hotel & Date Badge */}
          <div className="flex items-center justify-between px-4 py-3 bg-white border border-[#E5E1DA] rounded-2xl shadow-sm">
             <div className="flex flex-col">
                <span className="text-[10px] font-bold text-[#9CA3AF] uppercase">Hotel</span>
                <span className="text-sm font-bold text-[#1F2937]">{hotelName}</span>
             </div>
             <div className="text-right flex flex-col">
                <span className="text-[10px] font-bold text-[#9CA3AF] uppercase">Working Date</span>
                <span className="text-sm font-bold text-[#C6A75E]">{formatDate(record.date)}</span>
             </div>
          </div>

          {/* Received Summary */}
          <div className="space-y-3">
             <h3 className="text-xs font-bold text-[#9CA3AF] uppercase tracking-widest px-1">Amount Received</h3>
             <div className="grid grid-cols-2 gap-3">
                {receivedStats.map((stat, i) => (
                  <div key={i} className="flex flex-col gap-2 p-4 bg-white border border-[#E5E1DA] rounded-xl shadow-sm">
                    <div className={`p-2 w-fit rounded-lg bg-gray-50 ${stat.color}`}>
                       <stat.icon className="w-5 h-5" />
                    </div>
                    <div className="flex flex-col">
                       <span className="text-[10px] font-semibold text-[#6B7280]">{stat.label}</span>
                       <span className="text-xl font-black text-[#1F2937]">{formatCurrency(stat.value)}</span>
                    </div>
                  </div>
                ))}
             </div>
          </div>

          {/* Paid Summary */}
          <div className="space-y-3">
             <h3 className="text-xs font-bold text-[#9CA3AF] uppercase tracking-widest px-1">Amount Paid</h3>
             <div className="grid grid-cols-2 gap-3">
                {paidStats.map((stat, i) => (
                  <div key={i} className="flex flex-col gap-2 p-4 bg-white border border-[#E5E1DA] rounded-xl shadow-sm">
                    <div className={`p-2 w-fit rounded-lg bg-gray-50 ${stat.color}`}>
                       <stat.icon className="w-5 h-5" />
                    </div>
                    <div className="flex flex-col">
                       <span className="text-[10px] font-semibold text-[#6B7280]">{stat.label}</span>
                       <span className="text-xl font-black text-[#1F2937]">{formatCurrency(stat.value)}</span>
                    </div>
                  </div>
                ))}
             </div>
          </div>

          {/* Credit Sale Summary */}
          <div className="space-y-3">
             <h3 className="text-xs font-bold text-[#9CA3AF] uppercase tracking-widest px-1">Credit / Company Settlements</h3>
             <div className="p-4 bg-white border border-[#E5E1DA] rounded-2xl shadow-sm flex items-center justify-between">
                <div className="flex items-center gap-3">
                   <div className="p-2 rounded-lg bg-gray-50 text-amber-900">
                     <Info className="w-5 h-5" />
                   </div>
                   <span className="text-xs font-semibold text-[#6B7280]">Credit Sale</span>
                </div>
                <span className="font-black text-xl text-amber-700">
                   {formatCurrency(record.creditSale)}
                </span>
             </div>
          </div>

          {/* Alert / Warning */}
          {!isViewMode && (
            <div className="p-4 bg-[#FFF9F0] border border-[#FFE7C1] rounded-2xl flex gap-3 items-start">
               <AlertTriangle className="w-5 h-5 text-orange-500 shrink-0 mt-0.5" />
               <div className="flex flex-col gap-1">
                  <span className="text-sm font-bold text-orange-800">Final Confirmation Required</span>
                  <p className="text-[11px] text-orange-700 leading-relaxed font-medium">
                    Once closed, this will finalize all room-related cash and bank totals for today. Ensure all invoices and expenses are correctly recorded before proceeding.
                  </p>
               </div>
            </div>
          )}
          
          {isViewMode && record.closedBy && (
            <div className="flex items-center gap-2 justify-center text-xs text-gray-500 mt-2">
              <CheckCircle className="w-4 h-4 text-green-500" /> Finalized by <span className="font-bold text-gray-700">{record.closedBy.fullName || record.closedBy.username}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-5 bg-[#F9FAFB] border-t border-[#E5E1DA] flex items-center justify-end gap-3">
           <button 
             onClick={onClose}
             className="px-4 py-2 rounded-xl text-sm font-bold text-[#6B7280] hover:bg-gray-100 transition-colors"
           >
             {isViewMode ? 'Close' : 'Go Back'}
           </button>
           {!isViewMode && (
             <button 
               onClick={onConfirm}
               disabled={loading}
               className="flex items-center gap-2 px-6 py-2 rounded-xl bg-amber-600 text-white text-sm font-bold shadow-md hover:opacity-90 disabled:opacity-50 transition-all"
             >
                {loading ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                ) : (
                  <CheckCircle className="w-4 h-4" />
                )}
                Confirm & Close Day
             </button>
           )}
        </div>
      </div>
    </div>
  );
}
