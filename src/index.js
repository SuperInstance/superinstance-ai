export default {
    async fetch(request, env) {
        const url = new URL(request.url);
        const pathname = url.pathname;

        // Device simulation routes
        if (pathname.startsWith('/device/')) {
            return this.handleDeviceRequest(request, env);
        }

        // Agent routes
        if (pathname.startsWith('/agent/')) {
            return this.handleAgentRequest(request, env);
        }

        // Health check
        if (pathname === '/health') {
            return new Response(JSON.stringify({
                status: 'healthy',
                timestamp: Date.now(),
                environment: env.ENVIRONMENT || 'staging'
            }), {
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // API documentation
        if (pathname === '/api') {
            return new Response(JSON.stringify({
                endpoints: {
                    device: '/device/{deviceId}/action',
                    agent: '/agent/{agentName}',
                    health: '/health'
                },
                documentation: 'SuperInstance.AI Cloudflare-native API'
            }), {
                headers: { 'Content-Type': 'application/json' }
            });
        }

        return new Response('Not Found', { status: 404 });
    },

    async handleDeviceRequest(request, env) {
        // Forward to device router
        const deviceRouter = await import('./device-router.js');
        return deviceRouter.default.fetch(request, env);
    },

    async handleAgentRequest(request, env) {
        const url = new URL(request.url);
        const agentPath = url.pathname.split('/agent/')[1];

        if (agentPath === 'vibe-coding-architect') {
            const agent = await import('./agents/vibe-coding-architect.js');
            return agent.default.fetch(request, env);
        }

        return new Response('Agent not found', { status: 404 });
    }
};