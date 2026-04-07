import { useRef, useEffect, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { QrCode, X, Camera, Image as ImageIcon, Loader2 } from "lucide-react";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { toast } from "sonner";

export function QRScannerModal({
  isOpen,
  onClose,
  onScanSuccess,
}: {
  isOpen: boolean;
  onClose: () => void;
  onScanSuccess: (data: string) => void;
}) {
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isScanningFile, setIsScanningFile] = useState(false);
  const isMobile = useMediaQuery("(max-width: 768px)");

  useEffect(() => {
    let scanner: Html5Qrcode | null = null;

    if (isOpen) {
      const startScanner = async () => {
        try {
          // Adjust QR box size based on device
          const qrBoxSize = isMobile ? 220 : 250;

          scanner = new Html5Qrcode("qr-reader");
          scannerRef.current = scanner;

          await scanner.start(
            { facingMode: "environment" },
            {
              fps: 15, // Slightly higher FPS for smoother scanning
              qrbox: { width: qrBoxSize, height: qrBoxSize },
              aspectRatio: 1.0,
            },
            (decodedText) => {
              if (scanner) {
                scanner.stop().then(() => {
                  onScanSuccess(decodedText);
                }).catch(err => {
                  console.error("Failed to stop scanner after success", err);
                  onScanSuccess(decodedText);
                });
              }
            },
            () => {}
          );
        } catch (err) {
          console.error("Failed to start scanner:", err);
        }
      };

      const timer = setTimeout(startScanner, 300);

      return () => {
        clearTimeout(timer);
        if (scannerRef.current && scannerRef.current.isScanning) {
          scannerRef.current.stop().catch(e => console.error("Failed to stop scanner on cleanup", e));
        }
      };
    }
  }, [isOpen, onScanSuccess, isMobile]);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsScanningFile(true);
    try {
      // Create a temporary scanner if camera isn't running, or use the current one
      let scanner = scannerRef.current;
      if (!scanner) {
        // Just for file scanning, we don't need a DOM container necessarily if second arg is false
        // However, Html5Qrcode constructor still requires an element ID.
        // We'll use the existing "qr-reader" if available.
        scanner = new Html5Qrcode("qr-reader");
      }

      const decodedText = await scanner.scanFileV2(file, false);
      if (decodedText) {
        // Success! Stop camera if active and signal success
        if (scanner.isScanning) {
          await scanner.stop();
        }
        onScanSuccess(decodedText.decodedText);
      }
    } catch (err) {
      console.error("File scanning failed:", err);
      toast.error("Could not find a valid QR code in this image.");
    } finally {
      setIsScanningFile(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  if (!isOpen) return null;

  return (
    <div className={`fixed inset-0 z-[100] flex items-center justify-center bg-black/90 ${isMobile ? '' : 'p-4'}`}>
      <div className={`bg-white overflow-y-auto relative shadow-2xl transition-all duration-300 scrollbar-thin scrollbar-thumb-amber-500 scrollbar-track-transparent ${isMobile ? 'w-full h-full' : 'rounded-2xl w-full max-w-md max-h-[90vh]'}`}>
        {/* Header */}
        <div className={`p-4 border-b flex items-center justify-between ${isMobile ? 'pt-10' : ''}`} style={{ background: "#F9FAFB" }}>
          <div className="flex items-center gap-2">
            <div className="bg-amber-100 p-2 rounded-lg">
              <QrCode className="w-5 h-5 text-amber-600" />
            </div>
            <div>
              <h3 className="font-bold text-gray-900 leading-none">QR Scanner</h3>
              <p className="text-[10px] text-gray-500 mt-1 uppercase tracking-tighter">Scan Check-In Code</p>
            </div>
          </div>
          <button 
            onClick={onClose} 
            className="p-2 hover:bg-gray-100 rounded-full transition-colors" // Removed: active scale animation for instant click response
          >
            <X className="w-6 h-6 text-gray-400" />
          </button>
        </div>

        {/* Scanner View */}
        <div className={`flex flex-col items-center justify-center ${isMobile ? 'h-[calc(100%-180px)]' : 'p-8'}`}>
          <div className="relative w-full max-w-[300px] aspect-square">
             {/* Corner Accents */}
             <div className="absolute -top-1 -left-1 w-8 h-8 border-t-4 border-l-4 border-amber-500 rounded-tl-lg z-10"></div>
             <div className="absolute -top-1 -right-1 w-8 h-8 border-t-4 border-r-4 border-amber-500 rounded-tr-lg z-10"></div>
             <div className="absolute -bottom-1 -left-1 w-8 h-8 border-b-4 border-l-4 border-amber-500 rounded-bl-lg z-10"></div>
             <div className="absolute -bottom-1 -right-1 w-8 h-8 border-b-4 border-r-4 border-amber-500 rounded-br-lg z-10"></div>

             <div id="qr-reader" className="w-full h-full overflow-hidden rounded-xl bg-black border-2 border-amber-100/20 shadow-inner" />
          </div>
          
          <div className="mt-8 px-6 text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-amber-50 text-amber-700 rounded-full text-[10px] font-bold uppercase mb-3">
              <Camera className="w-3 h-3" />
              Live Scanner Enabled
            </div>
            <p className="text-sm text-gray-600 font-medium">
              Align the QR code within the frame
            </p>
            <p className="text-xs text-gray-400 mt-1">
              Check-in will start automatically upon successful scan
            </p>
          </div>
        </div>

        {/* Footer/Action */}
        <div className={`p-6 bg-white border-t flex flex-col gap-3 ${isMobile ? 'pb-10' : ''}`}>
          <input
            type="file"
            ref={fileInputRef}
            className="hidden"
            accept="image/*"
            onChange={handleFileSelect}
          />
          <button 
            onClick={() => fileInputRef.current?.click()}
            disabled={isScanningFile}
            className="w-full py-3.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {isScanningFile ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                READING IMAGE...
              </>
            ) : (
              <>
                <ImageIcon className="w-4 h-4" />
                SELECT FROM GALLERY
              </>
            )}
          </button>
          <button 
            onClick={onClose}
            className="w-full py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-bold text-sm shadow-sm transition-all"
          >
            CLOSE SCANNER
          </button>
        </div>
      </div>
    </div>
  );
}
