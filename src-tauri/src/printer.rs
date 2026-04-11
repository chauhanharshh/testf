use std::net::TcpStream;
use std::io::Write;
use serde::{Deserialize, Serialize};

#[cfg(windows)]
use winapi::um::winspool::*;
#[cfg(windows)]
use std::ptr;
#[cfg(windows)]
use std::ffi::OsStr;
#[cfg(windows)]
use std::os::windows::ffi::OsStrExt;

#[derive(Debug, Serialize, Deserialize)]
pub struct PrinterConfig {
    pub connection_type: String, // "USB" or "LAN"
    pub printer_name: String,   // Name for USB, IP address for LAN
}

pub struct ThermalPrinter;

impl ThermalPrinter {
    pub fn print(config: &PrinterConfig, data: &[u8]) -> Result<(), String> {
        match config.connection_type.to_uppercase().as_str() {
            "LAN" => Self::print_to_lan(&config.printer_name, data),
            "USB" => Self::print_to_usb(&config.printer_name, data),
            _ => Err("Invalid connection type. Use 'LAN' or 'USB'.".to_string()),
        }
    }

    fn print_to_lan(address: &str, data: &[u8]) -> Result<(), String> {
        let mut stream = TcpStream::connect(address)
            .map_err(|e| format!("Failed to connect to LAN printer at {}: {}", address, e))?;
        stream.write_all(data)
            .map_err(|e| format!("Failed to send data to LAN printer: {}", e))?;
        stream.flush().ok();
        Ok(())
    }

    #[cfg(windows)]
    fn get_default_printer() -> Result<String, String> {
        unsafe {
            let mut len: u32 = 0;
            // Determine required buffer size
            GetDefaultPrinterW(ptr::null_mut(), &mut len);
            if len == 0 {
                return Err("No default printer is set in Windows.".to_string());
            }

            let mut buffer: Vec<u16> = vec![0; len as usize];
            if GetDefaultPrinterW(buffer.as_mut_ptr(), &mut len) == 0 {
                return Err("Failed to retrieve default printer name from Windows.".to_string());
            }

            // Remove null terminator (len includes null terminator)
            Ok(String::from_utf16_lossy(&buffer[..len as usize - 1]))
        }
    }

    #[cfg(windows)]
    fn print_to_usb(printer_name: &str, data: &[u8]) -> Result<(), String> {
        unsafe {
            let name_to_use = if printer_name.trim().is_empty() || printer_name.to_uppercase() == "DEFAULT" {
                Self::get_default_printer()?
            } else {
                printer_name.to_string()
            };

            let mut h_printer: winapi::um::winnt::HANDLE = ptr::null_mut();
            let printer_name_wide: Vec<u16> = OsStr::new(&name_to_use)
                .encode_wide()
                .chain(std::iter::once(0))
                .collect();

            if OpenPrinterW(printer_name_wide.as_ptr() as *mut _, &mut h_printer, ptr::null_mut()) == 0 {
                return Err(format!("Could not open printer '{}'. Make sure it is installed and set as default if no name is provided.", name_to_use));
            }

            let doc_name_wide: Vec<u16> = OsStr::new("Tauri Printing")
                .encode_wide()
                .chain(std::iter::once(0))
                .collect();
            let datatype_wide: Vec<u16> = OsStr::new("RAW")
                .encode_wide()
                .chain(std::iter::once(0))
                .collect();

            let mut doc_info = DOC_INFO_1W {
                pDocName: doc_name_wide.as_ptr() as *mut _,
                pOutputFile: ptr::null_mut(),
                pDatatype: datatype_wide.as_ptr() as *mut _,
            };

            if StartDocPrinterW(h_printer, 1, &mut doc_info as *mut _ as *mut _) == 0 {
                ClosePrinter(h_printer);
                return Err("Failed to start document on printer.".to_string());
            }

            if StartPagePrinter(h_printer) == 0 {
                EndDocPrinter(h_printer);
                ClosePrinter(h_printer);
                return Err("Failed to start page on printer.".to_string());
            }

            let mut bytes_written: u32 = 0;
            if WritePrinter(h_printer, data.as_ptr() as *mut _, data.len() as u32, &mut bytes_written) == 0 {
                EndPagePrinter(h_printer);
                EndDocPrinter(h_printer);
                ClosePrinter(h_printer);
                return Err("Failed to write data to printer.".to_string());
            }

            EndPagePrinter(h_printer);
            EndDocPrinter(h_printer);
            ClosePrinter(h_printer);
            Ok(())
        }
    }

    #[cfg(windows)]
    pub fn list_printers() -> Vec<String> {
        let mut printers = Vec::new();
        unsafe {
            let mut bytes_needed: u32 = 0;
            let mut count: u32 = 0;

            // First call to get the required buffer size
            EnumPrintersW(PRINTER_ENUM_LOCAL | PRINTER_ENUM_CONNECTIONS, ptr::null_mut(), 2, ptr::null_mut(), 0, &mut bytes_needed, &mut count);
            
            if bytes_needed == 0 {
                return printers;
            }

            let mut buffer = vec![0u8; bytes_needed as usize];
            if EnumPrintersW(
                PRINTER_ENUM_LOCAL | PRINTER_ENUM_CONNECTIONS,
                ptr::null_mut(),
                2,
                buffer.as_mut_ptr(),
                bytes_needed,
                &mut bytes_needed,
                &mut count,
            ) != 0
            {
                let p_info = buffer.as_ptr() as *const PRINTER_INFO_2W;
                for i in 0..count {
                    let info = *p_info.add(i as usize);
                    if !info.pPrinterName.is_null() {
                        let mut len = 0;
                        while *info.pPrinterName.add(len) != 0 {
                            len += 1;
                        }
                        let name = String::from_utf16_lossy(
                            std::slice::from_raw_parts(info.pPrinterName, len)
                        );
                        printers.push(name);
                    }
                }
            }
        }
        printers
    }

    #[cfg(not(windows))]
    pub fn list_printers() -> Vec<String> {
        vec![]
    }
}
