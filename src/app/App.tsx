import { RouterProvider } from "react-router";
import { router } from "./routes";
import { AuthProvider } from "./contexts/AuthContext";
import { PMSProvider } from "./contexts/PMSContext";
import TitleBar from "./components/TitleBar";
import AutoUpdater from "./components/AutoUpdater";
import { Toaster } from "sonner";

export default function App() {
  return (
    <AuthProvider>
      <PMSProvider>
        <div className="flex flex-col h-screen overflow-hidden">
          <TitleBar />
          <AutoUpdater />
          <div className="flex-1 overflow-hidden relative">
            <Toaster position="top-right" richColors />
            <RouterProvider router={router} />
          </div>
        </div>
      </PMSProvider>
    </AuthProvider>
  );
}
