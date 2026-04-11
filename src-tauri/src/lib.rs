mod printer;

use printer::{ThermalPrinter, PrinterConfig};
use escposify::printer::Printer;
use serde::Deserialize;

#[derive(Debug, Deserialize)]
pub struct PrintItem {
    pub name: String,
    pub quantity: f64,
    pub price: Option<f64>,
    pub amount: Option<f64>,
    pub special_note: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct KOTData {
    pub hotel_name: String,
    pub kot_number: String,
    pub date: String,
    pub table_number: String,
    pub room_number: Option<String>,
    pub steward: String,
    pub items: Vec<PrintItem>,
    pub printer_config: PrinterConfig,
}

#[derive(Debug, Deserialize)]
pub struct BillData {
    pub hotel_name: String,
    pub hotel_address: String,
    pub hotel_phone: String,
    pub gst_number: Option<String>,
    pub bill_number: String,
    pub bill_date: String,
    pub table_number: String,
    pub room_number: Option<String>,
    pub steward: String,
    pub subtotal: f64,
    pub gst: f64,
    pub service_charge: f64,
    pub net_amount: f64,
    pub items: Vec<PrintItem>,
    pub printer_config: PrinterConfig,
}

#[tauri::command]
async fn print_thermal_kot(data: KOTData) -> bool {
    let mut buffer = Vec::new();
    {
        let mut printer = Printer::new(&mut buffer, None, None);
        
        printer
            .align("ct")
            .style("b")
            .size(1, 1)
            .text(&data.hotel_name)
            .text("New GUEST KOT")
            .text("------------------------------------------")
            .size(2, 2)
            .text(&format!("{} / {}", data.room_number.clone().unwrap_or("-".to_string()), data.table_number))
            .size(1, 1)
            .style("normal")
            .text("------------------------------------------")
            .align("lt")
            .text(&format!("KOT Number : {}", data.kot_number))
            .text(&format!("KOT Date   : {}", data.date))
            .text(&format!("Steward    : {}", data.steward))
            .text("------------------------------------------");

        for item in data.items {
            printer.text(&format!("{} - {}", item.quantity, item.name));
            if let Some(note) = item.special_note {
                if !note.is_empty() {
                    printer.text(&format!("   * {}", note));
                }
            }
        }

        printer
            .text("------------------------------------------")
            .cut(false);
    }

    match ThermalPrinter::print(&data.printer_config, &buffer) {
        Ok(_) => true,
        Err(e) => {
            eprintln!("KOT Print Error: {}", e);
            false
        }
    }
}

#[tauri::command]
async fn print_thermal_bill(data: BillData) -> bool {
    let mut buffer = Vec::new();
    {
        let mut printer = Printer::new(&mut buffer, None, None);
        
        printer
            .align("ct")
            .style("b")
            .size(1, 1)
            .text(&data.hotel_name)
            .style("normal")
            .text(&data.hotel_address)
            .text(&format!("Contact: {}", data.hotel_phone));
        
        if let Some(gst) = data.gst_number {
            printer.text(&format!("GSTIN: {}", gst));
        }

        printer
            .text("------------------------------------------")
            .style("b")
            .text("TAX INVOICE")
            .style("normal")
            .text("------------------------------------------")
            .align("lt")
            .text(&format!("Bill No.  : {}", data.bill_number))
            .text(&format!("Bill Date : {}", data.bill_date))
            .text(&format!("Table No. : {}", data.table_number));

        if let Some(room) = data.room_number {
            if !room.is_empty() {
                printer.text(&format!("Room No.  : {}", room));
            }
        }

        printer
            .text(&format!("Steward   : {}", data.steward))
            .text("------------------------------------------")
            .text("Item          Qty  Price  Amount")
            .text("------------------------------------------");

        for item in data.items {
            let name = if item.name.len() > 13 { &item.name[..13] } else { &item.name };
            printer.text(&format!("{:<13} {:>3} {:>6} {:>7}", 
                name, 
                item.quantity, 
                item.price.unwrap_or(0.0).format_fixed(),
                item.amount.unwrap_or(0.0).format_fixed()
            ));
        }

        printer
            .text("------------------------------------------")
            .align("rt")
            .text(&format!("Subtotal     : {:.2}", data.subtotal));

        if data.gst > 0.0 {
            printer.text(&format!("GST (5%)     : {:.2}", data.gst));
        }
        if data.service_charge > 0.0 {
            printer.text(&format!("S.C. (10%)   : {:.2}", data.service_charge));
        }

        printer
            .text("------------------------------------------")
            .style("b")
            .text(&format!("NET AMOUNT   : {:.2}", data.net_amount))
            .style("normal")
            .align("ct")
            .text("------------------------------------------")
            .text("Thank you for your visit")
            .text("------------------------------------------")
            .text("HSN/SAC Code: 996332")
            .cut(false);
    }

    match ThermalPrinter::print(&data.printer_config, &buffer) {
        Ok(_) => true,
        Err(e) => {
            eprintln!("Bill Print Error: {}", e);
            false
        }
    }
}

trait FloatFormat {
    fn format_fixed(&self) -> String;
}

impl FloatFormat for f64 {
    fn format_fixed(&self) -> String {
        format!("{:.2}", self)
    }
}

#[tauri::command]
async fn get_printer_list() -> Vec<String> {
    ThermalPrinter::list_printers()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_http::init()) // Fixed: HTTP and HTTPS both allowed
        .plugin(tauri_plugin_printer_v2::init())
        .setup(|app| {
            app.handle().plugin(
                tauri_plugin_log::Builder::default()
                    .level(log::LevelFilter::Info)
                    .build(),
            )?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            print_thermal_kot,
            print_thermal_bill,
            get_printer_list
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
