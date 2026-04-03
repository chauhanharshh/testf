import axios from 'axios';
import config from "../../config";

// ──────────────────────────────────────────────────────────
// Dynamic API Base URL — reads from Electron config injection
// Falls back to VITE_API_BASE_URL env var or localhost for dev
// ──────────────────────────────────────────────────────────
// Old Render URL: https://pms-backend-1j4y.onrender.com
// New VPS URL: https://187.127.141.56
// Updated: API URL changed from Render to VPS
function normalizeBaseUrl(url: string): string {
    // avoid trailing slash which can break some reverse proxies
    return String(url || "").trim().replace(/\/+$/, "");
}

function resolveApiBaseUrl(): string {
    const envUrl =
        import.meta.env.VITE_API_URL ||
        import.meta.env.VITE_API_BASE_URL ||
        "";

    if (envUrl) return normalizeBaseUrl(envUrl);

    // Tauri-specific production fallback
    if (!!(window as any).__TAURI__) {
        return "https://187.127.141.56/api/v1";
    }

    // Web dev/prod behind same origin proxy.
    return "/api";
}

const BASE_URL = resolveApiBaseUrl();

export const API_BASE_URL = BASE_URL;

const api = axios.create({
    baseURL: BASE_URL,
    timeout: 60000,  // 60 second timeout for heavy restaurant data
    headers: {
        'Content-Type': 'application/json',
    },
});




// Attach JWT token to every request — re-read from localStorage for latest value
api.interceptors.request.use((config) => {
    // Re-check token on every request to avoid stale closure issues during initial mount
    const token = localStorage.getItem('pms_token');
    if (token) {
        config.headers.Authorization = `Bearer ${token.trim()}`;
    }

    // Attach hotel context header for admin switching
    const hotelId = localStorage.getItem('pms_hotel_ctx');
    if (hotelId && !config.headers['X-Hotel-ID']) {
        config.headers['X-Hotel-ID'] = hotelId;
    }
    return config;
}, (error) => {
    return Promise.reject(error);
});

// Handle 401 globally (token expired)
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            localStorage.removeItem('pms_token');
            localStorage.removeItem('pms_user');
            localStorage.removeItem('pms_hotel_ctx');
            window.location.hash = '#/';
        }
        if (error.response?.status === 500) {
            console.error('[API 500]', error.config?.url, error.response?.data);
            // Don't crash the app — return empty data
            return Promise.resolve({ data: { status: 'success', data: [] } });
        }
        return Promise.reject(error);
    }
);

export default api;
