import { useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { isTauri } from "@tauri-apps/api/core";
export default function TitleBar() {
  const isDesktop = useMemo(() => isTauri(), []);
  const [isMaximized, setIsMaximized] = useState(false);
  const [currentPath, setCurrentPath] = useState(getCurrentPathname());

  const isLoginPage = currentPath === "/" || currentPath === "/login";
  const iconColor = isLoginPage ? "rgba(0,0,0,0.45)" : "rgba(60,60,60,0.7)";
  const hoverBg = isLoginPage ? "rgba(0,0,0,0.08)" : "rgba(0,0,0,0.06)";

  useEffect(() => {
    let mounted = true;

    const syncMaximizedState = async () => {
      try {
        if (!isDesktop) return;
        const appWindow = getCurrentWindow();
        const value = await appWindow.isMaximized();
        if (mounted) {
          setIsMaximized(Boolean(value));
        }
      } catch {
        if (mounted) {
          setIsMaximized(false);
        }
      }
    };

    syncMaximizedState();
    
    let unlisten: () => void;
    if (isDesktop) {
      getCurrentWindow().onResized(() => {
        syncMaximizedState();
      }).then(u => { unlisten = u; });
    } else {
      window.addEventListener("resize", syncMaximizedState);
    }

    return () => {
      mounted = false;
      if (unlisten) unlisten();
      window.removeEventListener("resize", syncMaximizedState);
    };
  }, [isDesktop]);

  useEffect(() => {
    const syncPath = () => {
      setCurrentPath(getCurrentPathname());
    };

    window.addEventListener("hashchange", syncPath);
    window.addEventListener("popstate", syncPath);

    return () => {
      window.removeEventListener("hashchange", syncPath);
      window.removeEventListener("popstate", syncPath);
    };
  }, []);

  const handleMinimize = async () => {
    try {
      if (isDesktop) {
        await getCurrentWindow().minimize();
      }
    } catch (e) {
      console.warn("Tauri API not available or error:", e);
    }
  };

  const handleMaximize = async () => {
    try {
      if (!isDesktop) return;
      const appWindow = getCurrentWindow();
      
      // Check current state
      const isCurrentlyMaximized = await appWindow.isMaximized();
      const isCurrentlyFullscreen = await appWindow.isFullscreen();

      // Toggle based on either maximized or fullscreen state
      if (isCurrentlyMaximized || isCurrentlyFullscreen) {
        await appWindow.unmaximize();
        await appWindow.setFullscreen(false);
        setIsMaximized(false);
      } else {
        // According to user request: "make it full screen". We trigger both maximize and fullscreen to be safe
        // (usually maximize is what users mean by "full screen" for desktop apps, but we do both just in case)
        await appWindow.maximize();
        setIsMaximized(true);
      }
    } catch (e) {
      console.error("Tauri API not available or error:", e);
    }
  };

  const handleClose = async () => {
    try {
      if (isDesktop) {
        await getCurrentWindow().close();
      }
    } catch (e) {
      console.warn("Tauri API not available or error:", e);
    }
  };

  if (!isDesktop) {
    return null;
  }

  return (
    <>
      <div
        data-tauri-drag-region
        className="drag-region"
        onDoubleClick={() => {
          void handleMaximize();
        }}
        style={{
          position: "fixed",
          top: 0,
          left: isLoginPage ? 0 : "260px",
          right: "138px",
          height: "38px",
          zIndex: 9998,
          background: "transparent",
          pointerEvents: "auto",
        }}
      />

      <div
        style={{
          position: "fixed",
          top: 0,
          right: 0,
          height: "38px",
          zIndex: 99999,
          display: "flex",
          alignItems: "center",
          background: "transparent",
        }}
      >
        <button
          type="button"
          onClick={handleMinimize}
          title="Minimize"
          aria-label="Minimize window"
          style={buttonStyle(iconColor)}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = hoverBg;
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = "transparent";
            e.currentTarget.style.color = iconColor;
          }}
        >
          <span
            style={{
              width: "10px",
              height: "1.5px",
              background: "currentColor",
              display: "block",
            }}
          />
        </button>

        <button
          type="button"
          onClick={handleMaximize}
          title={isMaximized ? "Restore" : "Maximize"}
          aria-label={isMaximized ? "Restore window" : "Maximize window"}
          style={buttonStyle(iconColor)}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = hoverBg;
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = "transparent";
            e.currentTarget.style.color = iconColor;
          }}
        >
          {isMaximized ? (
            <span
              style={{
                width: "11px",
                height: "10px",
                position: "relative",
                display: "inline-block",
              }}
            >
              <span
                style={{
                  position: "absolute",
                  top: 0,
                  right: 0,
                  width: "8px",
                  height: "8px",
                  border: "1.5px solid currentColor",
                  boxSizing: "border-box",
                }}
              />
              <span
                style={{
                  position: "absolute",
                  left: 0,
                  bottom: 0,
                  width: "8px",
                  height: "8px",
                  border: "1.5px solid currentColor",
                  boxSizing: "border-box",
                }}
              />
            </span>
          ) : (
            <span
              style={{
                width: "10px",
                height: "10px",
                border: "1.5px solid currentColor",
                boxSizing: "border-box",
                display: "block",
              }}
            />
          )}
        </button>

        <button
          type="button"
          onClick={handleClose}
          title="Close"
          aria-label="Close window"
          style={buttonStyle(iconColor)}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = "#e81123";
            e.currentTarget.style.color = "#ffffff";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = "transparent";
            e.currentTarget.style.color = iconColor;
          }}
        >
          <span
            style={{
              fontSize: "11px",
              lineHeight: 1,
              transform: "translateY(-0.5px)",
            }}
          >
            x
          </span>
        </button>
      </div>
    </>
  );
}

function getCurrentPathname(): string {
  if (typeof window === "undefined") {
    return "/";
  }

  try {
    const hash = window.location.hash;
    if (hash.startsWith("#/")) {
      const hashPath = hash.slice(1);
      return hashPath || "/";
    }

    return window.location.pathname || "/";
  } catch {
    return "/";
  }
}

const buttonStyle = (iconColor: string): CSSProperties => ({
  width: "46px",
  height: "38px",
  border: "none",
  outline: "none",
  background: "transparent",
  color: iconColor,
  cursor: "pointer",
  fontSize: "12px",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  transition: "background 120ms ease",
});
