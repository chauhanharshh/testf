import type { VercelRequest, VercelResponse } from '@vercel/node';
import axios from 'axios';

export default async function handler(req: VercelRequest, res: VercelResponse) {
    // The target backend base URL
    const TARGET_BASE_URL = 'http://187.127.141.56';
    
    // Get the path from the query (Vercel routes /api/proxy/[...path] to this)
    // Or if we use direct calling, we might need to extract it from req.url
    const fullUrl = req.url || '';
    const apiPath = fullUrl.replace(/^\/api/, '');
    
    const targetUrl = `${TARGET_BASE_URL}/api${apiPath}`;

    // Debugging (visible in Vercel logs)
    console.log(`Proxying ${req.method} ${fullUrl} -> ${targetUrl}`);

    try {
        // Prepare headers - remove host to allow axios to set it correctly for the target
        const headers = { ...req.headers };
        delete headers.host;
        delete headers.connection;
        delete headers['content-length'];

        const response = await axios({
            method: req.method,
            url: targetUrl,
            data: req.body,
            headers: headers,
            params: req.query,
            validateStatus: () => true, // Forward all status codes (404, 500, etc.)
            responseType: 'arraybuffer', // Handle potential binary data (images, reports)
        });

        // Forward headers from target response
        Object.entries(response.headers).forEach(([key, value]) => {
            if (value) res.setHeader(key, value);
        });

        res.status(response.status).send(response.data);
    } catch (error: any) {
        console.error('Proxy Error:', error.message);
        res.status(500).json({
            status: 'error',
            message: 'Vercel Proxy Error',
            details: error.message,
            target: targetUrl
        });
    }
}
