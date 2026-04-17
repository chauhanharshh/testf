import axios from 'axios';
import config from "../config";

// ──────────────────────────────────────────────────────────
// Dynamic API Base URL — reads from Electron config injection
// Falls back to VITE_API_BASE_URL env var or localhost for dev
// ──────────────────────────────────────────────────────────
// Render URL: https://pms-backend-1j4y.onrender.com
// Old VPS URL: https://api.budgetdomains.in
// Updated: API URL changed to Production Domain
import { API_BASE_URL as CONFIG_API_BASE_URL } from "../config";

function resolveApiBaseUrl(): string {
    // If we have an explicit absolute URL from config, use it.
    if (CONFIG_API_BASE_URL && CONFIG_API_BASE_URL.startsWith('http')) {
        return CONFIG_API_BASE_URL.replace(/\/+$/, "");
    }

    // Tauri-specific production fallback if config didn't provide one
    if (typeof window !== 'undefined' && !!(window as any).__TAURI__) {
        return "https://pms-backend-1j4y.onrender.com/api/v1";
    }

    // Default to /api for same-origin or proxied web requests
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
    // Add detailed request logging for debugging
    const fullUrl = `${config.baseURL || ''}${config.url || ''}`;
    console.log(`[API REQUEST] URL: ${fullUrl}`, 'Endpoint:', config.url, 'Method:', config.method?.toUpperCase());

    // Re-check token on every request
    const token = localStorage.getItem('pms_token');
    if (token) {
        config.headers.Authorization = `Bearer ${token.trim()}`;
        console.log(`[API AUTH] Token present (length: ${token.length})`);
    } else {
        console.warn(`[API AUTH] No token found in localStorage`);
    }

    // Attach hotel context header
    const hotelId = localStorage.getItem('pms_hotel_ctx');
    if (hotelId && !config.headers['X-Hotel-ID']) {
        config.headers['X-Hotel-ID'] = hotelId;
    }
    return config;
}, (error) => {
    console.error('[API REQUEST ERROR]', error);
    return Promise.reject(error);
});

// Handle 401 globally (token expired)
api.interceptors.response.use(
    (response) => {
        const fullUrl = `${response.config.baseURL || ''}${response.config.url || ''}`;
        console.log(`[API RESPONSE SUCCESS] Status: ${response.status} | URL: ${fullUrl}`);
        return response;
    },
    (error) => {
        const fullUrl = error.config ? `${error.config.baseURL || ''}${error.config.url || ''}` : 'Unknown URL';

        if (error.response?.status === 401) {
            console.error('[API 401 UNAUTHORIZED] Clearing session and redirecting to login...', fullUrl);
            localStorage.removeItem('pms_token');
            localStorage.removeItem('pms_user');
            localStorage.removeItem('pms_hotel_ctx');

            // Fix: ensure redirect works for both hash and browser routers
            if (window.location.hash) {
                window.location.hash = '#/';
            } else {
                window.location.pathname = '/';
            }
            // Trigger a hard reload to clear any stale state
            setTimeout(() => window.location.reload(), 100);
            return Promise.reject(error);
        }
        if (error.response?.status === 500) {
            console.error('[API 500]', error.config?.url, error.response?.data);
            // Don't crash the app — return empty data
            return Promise.resolve({ data: { status: 'success', data: [] } });
        }
        return Promise.reject(error);
    }
);

export const checkDayStatus = async (hotelId: string, date: string): Promise<boolean> => {
    try {
        const res = await api.get('/hotel/day-closing/check-status', {
            params: { hotelId, date }
        });
        return !!res.data?.isClosed;
    } catch (err) {
        console.error('[API CHECK-DAY-STATUS]', err);
        return false;
    }
};

export default api;
