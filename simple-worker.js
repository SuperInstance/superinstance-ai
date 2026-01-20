export default {
    async fetch(request, env) {
        const url = new URL(request.url);
        const pathname = url.pathname;

        // Health check
        if (pathname === '/health') {
            return new Response(JSON.stringify({
                status: 'healthy',
                timestamp: Date.now(),
                environment: env.ENVIRONMENT || 'staging',
                service: 'superinstance-cloudflare-native'
            }), {
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // API documentation
        if (pathname === '/api') {
            return new Response(JSON.stringify({
                service: 'SuperInstance.AI Cloudflare Native',
                version: '1.0.0',
                endpoints: {
                    health: '/health - Health check',
                    device: '/device - Device simulation (coming soon)',
                    agent: '/agent - AI agents (coming soon)'
                },
                documentation: 'Cloudflare-native architecture for SuperInstance.AI'
            }), {
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Test device simulation endpoint
        if (pathname === '/device/test') {
            return new Response(JSON.stringify({
                message: 'Device simulation endpoint available',
                features: [
                    'WebSocket connections for real-time updates',
                    '<1ms state access with Durable Objects',
                    'Hot-reload capabilities',
                    'Scalable device simulation'
                ],
                status: 'ready_for_deployment'
            }), {
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Test agent endpoint
        if (pathname === '/agent/test') {
            return new Response(JSON.stringify({
                message: 'AI agent endpoint available',
                features: [
                    'Vibe-Coding Architect integration',
                    'AI Gateway with caching',
                    'Vectorize memory management',
                    'Real-time command execution'
                ],
                status: 'ready_for_deployment'
            }), {
                headers: { 'Content-Type': 'application/json' }
            });
        }

        return new Response('SuperInstance.AI Cloudflare Native Worker\n\nEndpoints:\n- /health\n- /api\n- /device/test\n- /agent/test', {
            headers: {
                'Content-Type': 'text/plain',
                'X-SuperInstance': 'cloudflare-native'
            }
        });
    }
};