import React from 'react';
import { X, CheckCircle, Info, Receipt, TrendingUp, Clock, AlertTriangle } from 'lucide-react';
import { formatCurrency } from '../utils/format';

interface DayClosingRecord {
  date: string;
  hotelId: string;
  hotelName?: string;
  hotel?: { name: string };
  totalKOTs?: number;
  totalKotsToday?: number;
  open?: number;
  openKots?: number;
  converted?: number;
  convertedKots?: number;
  cancelled?: number;
  cancelledKots?: number;
  totalAmount?: number;
  totalOrdersAmount?: number;
  serviceCharge?: number;
  serviceChargeAmount?: number;
  totalRevenue?: number;
  totalRevenueToday?: number;
  totalInvoices?: number;
  totalInvoicesToday?: number;
  isLive?: boolean;
}

interface DayClosingPreviewModalProps {
  record: DayClosingRecord;
  onClose: () => void;
  onConfirm: () => void;
  loading?: boolean;
}

const GOLD = "#C6A75E";
const DARKGOLD = "#A8832D";
const BORDER = "#E5E1DA";

export function DayClosingPreviewModal({ record, onClose, onConfirm, loading }: DayClosingPreviewModalProps) {
  const hotelName = record.hotelName || record.hotel?.name || "Specified Hotel";
  
  const stats = [
    { label: "Total KOTs", value: record.totalKOTs ?? record.totalKotsToday ?? 0, icon: Clock, color: "text-blue-600" },
    { label: "Open KOTs", value: record.open ?? record.openKots ?? 0, icon: Info, color: "text-orange-500" },
    { label: "Converted KOTs", value: record.converted ?? record.convertedKots ?? 0, icon: CheckCircle, color: "text-green-600" },
    { label: "Cancelled KOTs", value: record.cancelled ?? record.cancelledKots ?? 0, icon: AlertTriangle, color: "text-red-500" },
  ];

  const financials = [
    { label: "Orders Amount", value: record.totalAmount ?? record.totalOrdersAmount ?? 0, icon: TrendingUp },
    { label: "Service Charge", value: record.serviceCharge ?? record.serviceChargeAmount ?? 0, icon: Info },
    { label: "Total Revenue", value: record.totalRevenue ?? record.totalRevenueToday ?? 0, icon: TrendingUp, highlight: true },
    { label: "Total Invoices", value: record.totalInvoices ?? record.totalInvoicesToday ?? 0, icon: Receipt },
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
              Day Closing Preview
            </h2>
            <p className="text-[10px] uppercase tracking-widest text-[#6B7280] font-bold mt-1">
              Final Summary for {record.date}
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
                <span className="text-[10px] font-bold text-[#9CA3AF] uppercase">Closing Date</span>
                <span className="text-sm font-bold text-[#C6A75E]">{record.date}</span>
             </div>
          </div>

          {/* Operational KOT Summary */}
          <div className="space-y-3">
             <h3 className="text-xs font-bold text-[#9CA3AF] uppercase tracking-widest px-1">KOT Summary</h3>
             <div className="grid grid-cols-2 gap-3">
                {stats.map((stat, i) => (
                  <div key={i} className="flex items-center gap-3 p-3 bg-white border border-[#E5E1DA] rounded-xl">
                    <div className={`p-2 rounded-lg bg-gray-50 ${stat.color}`}>
                       <stat.icon className="w-4 h-4" />
                    </div>
                    <div className="flex flex-col">
                       <span className="text-[10px] font-semibold text-[#6B7280]">{stat.label}</span>
                       <span className="text-lg font-black text-[#1F2937]">{stat.value}</span>
                    </div>
                  </div>
                ))}
             </div>
          </div>

          {/* Financial Summary */}
          <div className="space-y-3">
             <h3 className="text-xs font-bold text-[#9CA3AF] uppercase tracking-widest px-1">Financial Summary</h3>
             <div className="p-4 bg-white border border-[#E5E1DA] rounded-2xl shadow-sm space-y-4">
                {financials.map((fin, i) => (
                  <div key={i} className={`flex items-center justify-between ${fin.highlight ? "pt-3 border-t border-[#E5E1DA]" : ""}`}>
                    <div className="flex items-center gap-2">
                       <fin.icon className={`w-4 h-4 ${fin.highlight ? "text-[#C6A75E]" : "text-[#9CA3AF]"}`} />
                       <span className={`text-xs font-semibold ${fin.highlight ? "text-[#1F2937]" : "text-[#6B7280]"}`}>{fin.label}</span>
                    </div>
                    <span className={`font-bold ${fin.highlight ? "text-xl text-[#C6A75E]" : "text-sm text-[#1F2937]"}`}>
                       {typeof fin.value === 'number' && fin.label !== 'Total Invoices' ? formatCurrency(fin.value) : fin.value}
                    </span>
                  </div>
                ))}
             </div>
          </div>

          {/* Alert / Warning */}
          <div className="p-4 bg-[#FFF9F0] border border-[#FFE7C1] rounded-2xl flex gap-3 items-start">
             <AlertTriangle className="w-5 h-5 text-orange-500 shrink-0 mt-0.5" />
             <div className="flex flex-col gap-1">
                <span className="text-sm font-bold text-orange-800">Final Confirmation Required</span>
                <p className="text-[11px] text-orange-700 leading-relaxed font-medium">
                  Once closed, you cannot modify today's KOTs or Invoices. This action will finalize the financial records for the selected hotel and date.
                </p>
             </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-5 bg-[#F9FAFB] border-t border-[#E5E1DA] flex items-center justify-end gap-3">
           <button 
             onClick={onClose}
             className="px-4 py-2 rounded-xl text-sm font-bold text-[#6B7280] hover:bg-gray-100 transition-colors"
           >
             Go Back
           </button>
           <button 
             onClick={onConfirm}
             disabled={loading}
             className="flex items-center gap-2 px-6 py-2 rounded-xl bg-[#22c55e] text-white text-sm font-bold shadow-md hover:opacity-90 disabled:opacity-50 transition-all"
           >
              {loading ? (
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
              ) : (
                <CheckCircle className="w-4 h-4" />
              )}
              Confirm & Close Day
           </button>
        </div>
      </div>
    </div>
  );
}
