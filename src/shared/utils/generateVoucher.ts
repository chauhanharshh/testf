// Added: printAdvanceVoucher and printLiabilityVoucher utilities

/**
 * Helper to convert number to Indian Rupee Words
 */
const convertToWords = (amount: number): string => {
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const numToWords = (n: number): string => {
    if (n === 0) return '';
    if (n < 20) return ones[n] + ' ';
    if (n < 100) return tens[Math.floor(n / 10)] + ' ' + ones[n % 10] + ' ';
    if (n < 1000) return ones[Math.floor(n / 100)] + ' Hundred ' + numToWords(n % 100);
    if (n < 100000) return numToWords(Math.floor(n / 1000)) + ' Thousand ' + numToWords(n % 1000);
    if (n < 10000000) return numToWords(Math.floor(n / 100000)) + ' Lakh ' + numToWords(n % 100000);
    return numToWords(Math.floor(n / 10000000)) + ' Crore ' + numToWords(n % 10000000);
  };

  const rupees = Math.floor(amount);
  const paise = Math.round((amount - rupees) * 100);

  let result = numToWords(rupees).trim() + ' Rupees';
  if (paise > 0) result += ' and ' + numToWords(paise).trim() + ' Paise';
  return result + ' Only';
};

/**
 * Calculate Financial Year Start Date for a given date string
 */
const getFYStart = (dateStr: string) => {
  const d = new Date(dateStr);
  const month = d.getMonth() + 1; // 1-12
  const year = d.getFullYear();
  const fyYear = month >= 4 ? year : year - 1;
  return new Date(`${fyYear}-04-01T00:00:00`);
};

/**
 * Get Sequence Number for a record within its Financial Year
 */
const getSequenceNumber = (recordId: string, allRecords: any[], hotelId: string, dateField: string) => {
  const record = allRecords.find(r => r.id === recordId);
  if (!record) return '01';

  const fyStart = getFYStart(record[dateField] || new Date().toISOString());
  
  const fyRecords = allRecords
    .filter(r => 
      r.hotelId === hotelId && 
      new Date(r[dateField] || new Date()) >= fyStart
    )
    .sort((a, b) => {
      const dateA = new Date(a[dateField] || 0).getTime();
      const dateB = new Date(b[dateField] || 0).getTime();
      if (dateA !== dateB) return dateA - dateB;
      return a.id.localeCompare(b.id);
    });

  const index = fyRecords.findIndex(r => r.id === recordId);
  return String(index + 1).padStart(2, '0');
};

// ── ADVANCE PAYMENT VOUCHER ──
export const printAdvanceVoucher = (data: {
  hotel: {
    name: string;
    brandName?: string | null;
    address?: string;
    phone?: string;
    gstNumber?: string;
  };
  allAdvances: any[];
  payment: any;
  receivedBy?: string;
}) => {
  const { payment, hotel, allAdvances } = data;
  const seq = getSequenceNumber(payment.id, allAdvances, payment.hotelId, 'paymentDate');
  const dateObj = new Date(payment.paymentDate || new Date());
  const dateStr = dateObj.toLocaleDateString('en-GB').replace(/\//g, '-');
  const dateStamp = dateObj.toISOString().split('T')[0].replace(/-/g, '');
  const receiptNo = `ADV-${dateStamp}-${seq}`;
  
  const amountInWords = convertToWords(Number(payment.amount || 0));

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <title>Advance Receipt - ${receiptNo}</title>
      <style>
        @page { size: A5; margin: 10mm; }
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; font-size: 11px; color: #333; line-height: 1.4; }
        .container { border: 1px solid #000; padding: 15px; min-height: 100%; position: relative; }
        .header { text-align: center; margin-bottom: 15px; border-bottom: 2px solid #333; padding-bottom: 10px; }
        .hotel-name { font-size: 18px; font-weight: bold; text-transform: uppercase; color: #000; }
        .brand-name { font-size: 10px; color: #666; margin-top: 2px; }
        .hotel-info { font-size: 9px; margin-top: 4px; }
        .voucher-title { text-align: center; font-size: 14px; font-weight: bold; margin: 15px 0; text-transform: uppercase; text-decoration: underline; background: #f0f0f0; padding: 5px; }
        .meta { display: flex; justify-content: space-between; margin-bottom: 15px; font-weight: bold; border-bottom: 1px dashed #ccc; padding-bottom: 5px; }
        .section-title { font-size: 10px; font-weight: bold; color: #000; text-transform: uppercase; margin-top: 10px; margin-bottom: 5px; border-left: 3px solid #333; padding-left: 5px; }
        .row { display: flex; justify-content: space-between; margin: 4px 0; }
        .label { color: #555; width: 140px; }
        .value { color: #000; font-weight: 500; text-align: right; flex: 1; }
        .divider { border-top: 1px solid #333; margin: 10px 0; }
        .amount-box { margin: 15px 0; border: 2px solid #000; padding: 10px; display: flex; justify-content: space-between; align-items: center; }
        .amount-label { font-size: 12px; font-weight: bold; }
        .amount-value { font-size: 16px; font-weight: bold; }
        .amount-words { font-style: italic; font-size: 10px; margin-bottom: 20px; border-bottom: 1px dashed #ccc; padding-bottom: 5px; }
        .footer { display: flex; justify-content: space-between; margin-top: 40px; }
        .sig-box { border-top: 1px solid #000; padding-top: 5px; width: 150px; text-align: center; font-size: 10px; }
        .disclaimer { font-size: 8px; text-align: center; color: #777; margin-top: 20px; position: absolute; bottom: 15px; width: calc(100% - 30px); }
      </style>
    </head>
    <body onload="window.print(); window.close();">
      <div class="container">
        <div class="header">
          <div class="hotel-name">${hotel.name}</div>
          ${hotel.brandName ? `<div class="brand-name">A UNIT OF ${hotel.brandName}</div>` : ''}
          <div class="hotel-info">
            ${hotel.address || ''}<br/>
            ${hotel.phone ? `Tel: ${hotel.phone}` : ''} ${hotel.gstNumber ? ` | GST: ${hotel.gstNumber}` : ''}
          </div>
        </div>

        <div class="voucher-title">Advance Payment Receipt</div>

        <div class="meta">
          <span>Receipt No: ${receiptNo}</span>
          <span>Date: ${dateStr}</span>
        </div>

        <div class="section-title">Guest / Booking Details</div>
        <div class="row">
          <span class="label">Received From:</span>
          <span class="value">${payment.guestName}</span>
        </div>
        ${payment.booking?.room?.roomNumber ? `
        <div class="row">
          <span class="label">Room No:</span>
          <span class="value">${payment.booking.room.roomNumber}</span>
        </div>` : ''}
        ${payment.bookingId ? `
        <div class="row">
          <span class="label">Booking Ref:</span>
          <span class="value">${payment.bookingId.slice(-8).toUpperCase()}</span>
        </div>` : ''}

        <div class="divider"></div>

        <div class="section-title">Payment Details</div>
        <div class="row">
          <span class="label">Payment Mode:</span>
          <span class="value" style="text-transform: uppercase;">${payment.paymentMethod}</span>
        </div>
        ${payment.remarks ? `
        <div class="row">
          <span class="label">Remarks:</span>
          <span class="value">${payment.remarks}</span>
        </div>` : ''}

        <div class="amount-box">
          <span class="amount-label">TOTAL RECEIVED</span>
          <span class="amount-value">₹ ${Number(payment.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
        </div>

        <div class="amount-words">
          Amount in Words: <strong>${amountInWords}</strong>
        </div>

        <div class="footer">
          <div class="sig-box">
            Received By<br/>
            <strong>${data.receivedBy || '-'}</strong>
          </div>
          <div class="sig-box">
            Authorized Signatory
          </div>
        </div>

        <div class="disclaimer">
          * This is a computer generated receipt and does not require a physical signature.
        </div>
      </div>
    </body>
    </html>
  `;

  const win = window.open('', '_blank', 'width=600,height=700');
  if (!win) return;
  win.document.write(html);
  win.document.close();
};

// ── LIABILITY VOUCHER ──
export const printLiabilityVoucher = (data: {
  hotel: {
    name: string;
    brandName?: string | null;
    address?: string;
    phone?: string;
    gstNumber?: string;
  };
  allLiabilities: any[];
  liability: any;
  authorizedBy?: string;
}) => {
  const { liability, hotel, allLiabilities } = data;
  const seq = getSequenceNumber(liability.id, allLiabilities, liability.hotelId, 'createdAt');
  const dateObj = new Date(liability.createdAt || new Date());
  const dateStr = dateObj.toLocaleDateString('en-GB').replace(/\//g, '-');
  const dateStamp = dateObj.toISOString().split('T')[0].replace(/-/g, '');
  const voucherNo = `LIB-${dateStamp}-${seq}`;
  
  const balanceDue = Number(liability.amount || 0) - Number(liability.paidAmount || 0);
  const amountInWords = convertToWords(balanceDue);
  
  const statusColors: any = {
    pending: '#dc2626',
    partial: '#d97706',
    paid: '#16a34a'
  };

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <title>Liability Voucher - ${voucherNo}</title>
      <style>
        @page { size: A5; margin: 10mm; }
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; font-size: 11px; color: #333; line-height: 1.4; }
        .container { border: 1px solid #000; padding: 15px; min-height: 100%; position: relative; }
        .header { text-align: center; margin-bottom: 15px; border-bottom: 2px solid #333; padding-bottom: 10px; }
        .hotel-name { font-size: 18px; font-weight: bold; text-transform: uppercase; color: #000; }
        .brand-name { font-size: 10px; color: #666; margin-top: 2px; }
        .hotel-info { font-size: 9px; margin-top: 4px; }
        .voucher-title { text-align: center; font-size: 14px; font-weight: bold; margin: 15px 0; text-transform: uppercase; text-decoration: underline; background: #f0f0f0; padding: 5px; }
        .meta { display: flex; justify-content: space-between; margin-bottom: 15px; font-weight: bold; border-bottom: 1px dashed #ccc; padding-bottom: 5px; }
        .section-title { font-size: 10px; font-weight: bold; color: #000; text-transform: uppercase; margin-top: 10px; margin-bottom: 5px; border-left: 3px solid #333; padding-left: 5px; }
        .row { display: flex; justify-content: space-between; margin: 4px 0; }
        .label { color: #555; width: 140px; }
        .value { color: #000; font-weight: 500; text-align: right; flex: 1; }
        .divider { border-top: 1px solid #333; margin: 10px 0; }
        .status-badge { background: ${statusColors[liability.status] || '#666'}; color: #fff; padding: 2px 8px; border-radius: 4px; text-transform: uppercase; font-size: 9px; }
        .balance-box { margin: 15px 0; border: 2px solid #000; padding: 10px; display: flex; justify-content: space-between; align-items: center; background: #fffcf0; }
        .balance-label { font-size: 12px; font-weight: bold; color: #dc2626; }
        .balance-value { font-size: 16px; font-weight: bold; color: #dc2626; }
        .amount-words { font-style: italic; font-size: 10px; margin-bottom: 20px; border-bottom: 1px dashed #ccc; padding-bottom: 5px; }
        .footer { display: flex; justify-content: space-between; margin-top: 40px; }
        .sig-box { border-top: 1px solid #000; padding-top: 5px; width: 150px; text-align: center; font-size: 10px; }
        .disclaimer { font-size: 8px; text-align: center; color: #777; margin-top: 20px; position: absolute; bottom: 15px; width: calc(100% - 30px); }
      </style>
    </head>
    <body onload="window.print(); window.close();">
      <div class="container">
        <div class="header">
          <div class="hotel-name">${hotel.name}</div>
          ${hotel.brandName ? `<div class="brand-name">A UNIT OF ${hotel.brandName}</div>` : ''}
          <div class="hotel-info">
            ${hotel.address || ''}<br/>
            ${hotel.phone ? `Tel: ${hotel.phone}` : ''} ${hotel.gstNumber ? ` | GST: ${hotel.gstNumber}` : ''}
          </div>
        </div>

        <div class="voucher-title">Liability Voucher</div>

        <div class="meta">
          <span>Voucher No: ${voucherNo}</span>
          <span>Date: ${dateStr}</span>
        </div>

        <div class="section-title">Party / Vendor Details</div>
        <div class="row">
          <span class="label">Party Name:</span>
          <span class="value">${liability.vendorName}</span>
        </div>
        <div class="row">
          <span class="label">Type:</span>
          <span class="value">${liability.vendorType}</span>
        </div>

        <div class="divider"></div>

        <div class="section-title">Liability Details</div>
        <div class="row">
          <span class="label">Description:</span>
          <span class="value">${liability.description || '-'}</span>
        </div>
        <div class="row">
          <span class="label">Total Amount:</span>
          <span class="value">₹ ${Number(liability.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
        </div>
        <div class="row">
          <span class="label">Amount Paid:</span>
          <span class="value">₹ ${Number(liability.paidAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
        </div>
        <div class="row">
          <span class="label">Due Date:</span>
          <span class="value">${liability.dueDate || '-'}</span>
        </div>
        <div class="row">
          <span class="label">Status:</span>
          <span class="value"><span class="status-badge">${liability.status}</span></span>
        </div>

        <div class="balance-box">
          <span class="balance-label">BALANCE DUE</span>
          <span class="balance-value">₹ ${balanceDue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
        </div>

        <div class="amount-words">
          Balance in Words: <strong>${amountInWords}</strong>
        </div>

        <div class="footer">
          <div class="sig-box">
            Authorized By<br/>
            <strong>${data.authorizedBy || '-'}</strong>
          </div>
          <div class="sig-box">
            Authorized Signatory
          </div>
        </div>

        <div class="disclaimer">
          * This is a computer generated voucher and does not require a physical signature.
        </div>
      </div>
    </body>
    </html>
  `;

  const win = window.open('', '_blank', 'width=600,height=700');
  if (!win) return;
  win.document.write(html);
  win.document.close();
};
