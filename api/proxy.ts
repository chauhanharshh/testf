import axios from 'axios';

// Vercel Serverless Proxy — routes /api/* from HTTPS frontend to HTTP backend
// This prevents Mixed Content browser security errors
const TARGET_BASE_URL = 'https://pms-backend-1j4y.onrender.com';

export default async function handler(req: any, res: any) {
    const fullUrl = req.url || '';
    const apiPath = fullUrl.replace(/^\/api/, '');
    const targetUrl = `${TARGET_BASE_URL}/api${apiPath}`;

    console.log(`[Proxy] ${req.method} ${fullUrl} -> ${targetUrl}`);

    try {
        // Clean headers — remove hop-by-hop headers that break proxying
        const headers: Record<string, string> = {};
        for (const [key, value] of Object.entries(req.headers || {})) {
            if (!['host', 'connection', 'content-length', 'transfer-encoding'].includes(key.toLowerCase())) {
                headers[key] = Array.isArray(value) ? value.join(', ') : (value as string);
            }
        }

        const response = await axios({
            method: req.method || 'GET',
            url: targetUrl,
            data: req.body,
            headers,
            params: req.query,
            validateStatus: () => true, // forward all HTTP status codes
            responseType: 'arraybuffer', // handles JSON, images, PDFs etc.
        });

        // Forward response headers
        for (const [key, value] of Object.entries(response.headers)) {
            if (value !== undefined && !['transfer-encoding', 'connection'].includes(key.toLowerCase())) {
                res.setHeader(key, value as string);
            }
        }

        res.status(response.status).send(response.data);
    } catch (error: any) {
        console.error('[Proxy] Error:', error.message);
        res.status(502).json({
            status: 'error',
            message: 'Proxy failed to reach backend',
            details: error.message,
            target: targetUrl,
        });
    }
}
