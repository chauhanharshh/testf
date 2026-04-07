import { useEffect, useState, useMemo } from "react";
import { check } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";
import { isTauri } from "@tauri-apps/api/core";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogDescription, 
  DialogFooter 
} from "./ui/dialog";
import { Button } from "./ui/button";
import { Progress } from "./ui/progress";
import { Download, RefreshCw, AlertCircle } from "lucide-react";

export default function AutoUpdater() {
  const isDesktop = useMemo(() => isTauri(), []);
  const [update, setUpdate] = useState<any>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [status, setStatus] = useState<"idle" | "checking" | "available" | "downloading" | "downloaded" | "error">("idle");
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [contentLength, setContentLength] = useState<number | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Check for updates on mount
    checkForUpdates();
  }, []);

  const checkForUpdates = async () => {
    // Only check for updates if running in Tauri
    if (!isDesktop) {
      console.log("Not running in Tauri environment, skipping update check.");
      return;
    }

    try {
      setStatus("checking");
      const manifest = await check();
      
      if (manifest) {
        setUpdate(manifest);
        setStatus("available");
        setIsOpen(true);
      } else {
        setStatus("idle");
      }
    } catch (err) {
      console.error("Failed to check for updates:", err);
      setStatus("error");
      setError("Failed to check for updates");
    }
  };

  const handleInstall = async () => {
    if (!update) return;

    try {
      setStatus("downloading");
      let downloaded = 0;
      await update.downloadAndInstall((event: any) => {
        switch (event.event) {
          case "Started":
            setContentLength(event.data.contentLength);
            console.log(`Started downloading ${event.data.contentLength} bytes`);
            break;
          case "Progress":
            downloaded += event.data.chunkLength;
            if (contentLength) {
              const progress = Math.round((downloaded / contentLength) * 100);
              setDownloadProgress(progress);
            }
            break;
          case "Finished":
            console.log("Download finished");
            break;
        }
      });

      setStatus("downloaded");
    } catch (err) {
      console.error("Failed to install update:", err);
      setStatus("error");
      setError("Failed to download and install update");
    }
  };

  const handleRestart = async () => {
    await relaunch();
  };

  if (status === "idle" && !isOpen) return null;

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {status === "error" ? (
              <AlertCircle className="w-5 h-5 text-red-500" />
            ) : status === "downloaded" ? (
              <Download className="w-5 h-5 text-green-500" />
            ) : (
              <RefreshCw className="w-5 h-5 text-blue-500 animate-spin-slow" />
            )}
            Update Available
          </DialogTitle>
          <DialogDescription>
            {status === "available" && `A new version (${update?.version}) is available. Do you want to download and install it?`}
            {status === "downloading" && `Downloading update... ${downloadProgress}%`}
            {status === "downloaded" && "The update has been downloaded and is ready to install."}
            {status === "error" && error}
          </DialogDescription>
        </DialogHeader>

        {status === "downloading" && (
          <div className="py-4">
            <Progress value={downloadProgress} className="h-2" />
          </div>
        )}

        <DialogFooter className="flex flex-col sm:flex-row gap-2">
          {status === "available" && (
            <>
              <Button variant="outline" onClick={() => setIsOpen(false)}>
                Later
              </Button>
              <Button onClick={handleInstall}>
                Install Now
              </Button>
            </>
          )}
          {status === "downloaded" && (
            <Button onClick={handleRestart} className="w-full">
              Restart to Update
            </Button>
          )}
          {status === "error" && (
            <Button onClick={() => setIsOpen(false)} className="w-full">
              Close
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
