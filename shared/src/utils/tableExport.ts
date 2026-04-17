import { todayIST } from "./dateIST";
// src/app/utils/tableExport.ts

import * as XLSX from 'xlsx';

/**
 * Standardizes date strings to DD-MM-YYYY format for CSV/Excel export.
 */
export const formatDateForCSV = (dateStr: any): string => {
  if (!dateStr) return '-';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return String(dateStr);
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}-${month}-${year}`;
  } catch {
    return String(dateStr);
  }
};

/**
 * Exports data to an Excel file (.xlsx) using SheetJS.
 * Automatically fits column widths based on the data.
 */
export const exportToExcel = (data: any[], fileName: string) => {
  if (!data || data.length === 0) {
    alert('No data to export');
    return;
  }

  // Create worksheet from JSON data
  const ws = XLSX.utils.json_to_sheet(data);

  // Auto-calculate column widths
  const colWidths = Object.keys(data[0]).map(key => ({
    wch: Math.max(
      key.length,
      ...data.map(row => String(row[key] ?? '').length)
    ) + 2
  }));
  ws['!cols'] = colWidths;

  // Create workbook and append the worksheet
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Report');

  // Generate and download the .xlsx file
  const dateSuffix = todayIST();
  XLSX.writeFile(wb, `${fileName}-${dateSuffix}.xlsx`);
};

/**
 * Alias for exportToExcel to maintain backward compatibility with existing components.
 */
export const exportToCSV = exportToExcel;

// Print table:
export const printTable = (tableId: string, title: string) => {
  const tableEl = document.getElementById(tableId);
  if (!tableEl) return;

  // 1. Clone the table to avoid modifying the live UI
  const clone = tableEl.cloneNode(true) as HTMLElement;
  
  // 2. Identify the "Actions" column index by checking the header
  const headerCells = clone.querySelectorAll('th');
  let actionColIndex = -1;
  headerCells.forEach((th, idx) => {
    const text = (th.textContent || "").toLowerCase().trim();
    if (text === 'actions' || text === 'action') {
      actionColIndex = idx;
      th.remove();
    }
  });

  // 3. Remove corresponding "Actions" cells from all body rows
  if (actionColIndex !== -1) {
    const rows = clone.querySelectorAll('tr');
    rows.forEach(row => {
      const cells = row.querySelectorAll('td');
      if (cells[actionColIndex]) {
        cells[actionColIndex].remove();
      }
    });
  }

  // 4. Strip all buttons, SVGs (icons), and interactive elements from the cloned table
  const interactiveTags = ['button', 'svg', 'a', 'input', 'select'];
  interactiveTags.forEach(tagName => {
    clone.querySelectorAll(tagName).forEach(el => el.remove());
  });

  // 5. Build the print window
  const printWindow = window.open('', '_blank');
  if (!printWindow) return;

  printWindow.document.write(`
    <html>
      <head>
        <title>${title}</title>
        <style>
          @page { size: A4; margin: 15mm; }
          body { 
            font-family: 'Inter', Calibri, Helvetica, sans-serif; 
            padding: 0; 
            margin: 0; 
            color: #1F2937;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          header { margin-bottom: 24px; border-bottom: 2px solid #B8860B; padding-bottom: 12px; }
          h2 { color: #B8860B; margin: 0; text-transform: uppercase; font-weight: 800; font-size: 22px; }
          .meta { color: #6B7280; font-size: 11px; margin-top: 4px; font-weight: 500; }
          
          table { width: 100%; border-collapse: collapse; margin-top: 10px; table-layout: auto; }
          thead { display: table-header-group; } /* Ensures header repeats on every page */
          tfoot { display: table-row-group; }    /* Prevents totals from repeating on every page */
          
          th { 
            background: #F8F5EE; 
            color: #A8832D; 
            padding: 10px 8px; 
            text-align: left; 
            font-size: 10px; 
            font-weight: 700; 
            text-transform: uppercase;
            border-bottom: 2px solid #E5E1DA; 
            white-space: nowrap;
          }
          td { 
            padding: 8px; 
            font-size: 11px; 
            border-bottom: 1px solid #F3F4F6; 
            word-break: break-word; 
            color: #374151;
            font-weight: 500;
          }
          tr:nth-child(even) { background: #FAFAF9; }
          
          footer { 
            position: fixed; 
            bottom: 0; 
            width: 100%; 
            font-size: 8px; 
            color: #9CA3AF; 
            text-align: center; 
            padding: 10px 0; 
          }
          
          /* Force table cell content formatting */
          .text-right { text-align: right; }
          .font-bold { font-weight: 700; }
          .text-amber-700 { color: #B45309; }
        </style>
      </head>
      <body>
        <header>
          <h2>${title}</h2>
          <div class="meta">Report Generated: ${new Date().toLocaleString('en-IN', { dateStyle: 'full', timeStyle: 'short' })}</div>
        </header>
        ${clone.outerHTML}
        <footer>
          Copyright &copy; ${new Date().getFullYear()} Uttarakhand Hotels4U Management System. Page Generated via System Print Utility.
        </footer>
      </body>
    </html>
  `);
  
  printWindow.document.close();
  
  // Wait for images or external loads if any (though we removed icons)
  setTimeout(() => {
    printWindow.print();
    // Some browsers close the window automatically after print, but we handle it manually if needed
    // printWindow.close();
  }, 500);
};
