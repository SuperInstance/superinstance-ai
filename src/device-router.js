export default {
    async fetch(request, env) {
        const url = new URL(request.url);
        const pathSegments = url.pathname.split('/').filter(p => p);

        if (pathSegments[0] === 'device' && pathSegments[2]) {
            const deviceId = env.DEVICE_SIMULATION.idFromString(pathSegments[1]);
            const deviceObj = env.DEVICE_SIMULATION.get(deviceId);
            const action = pathSegments[2];

            return deviceObj.fetch(request);
        }

        return new Response('Not Found', { status: 404 });
    }
};