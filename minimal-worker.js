export default {
    async fetch(request) {
        const url = new URL(request.url);
        const pathname = url.pathname;

        if (pathname === '/health') {
            return new Response(JSON.stringify({
                status: 'healthy',
                timestamp: Date.now(),
                service: 'superinstance-cloudflare-native'
            }), {
                headers: { 'Content-Type': 'application/json' }
            });
        }

        return new Response('SuperInstance.AI Cloudflare Native Worker\n\nVisit /health for status', {
            headers: {
                'Content-Type': 'text/plain',
                'X-SuperInstance': 'cloudflare-native'
            }
        });
    }
};