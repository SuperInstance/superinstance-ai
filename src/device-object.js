export class DeviceSimulation {
    constructor(state, env) {
        this.state = state;
        this.env = env;
        this.simulation = {
            id: '',
            entities: {},
            lastUpdate: Date.now(),
            connectedClients: 0
        };
        this.connectedSockets = new Set();
        this.initialize();
    }

    async initialize() {
        await this.state.blockConcurrencyWhile(async () => {
            let stored = await this.state.storage.get('simulation');
            if (stored) {
                this.simulation = { ...this.simulation, ...stored };
            }
        });
    }

    async fetch(request) {
        const url = new URL(request.url);
        const method = request.method;

        try {
            if (method === 'GET') {
                return await this.handleGet(request, url);
            } else if (method === 'POST') {
                return await this.handlePost(request, url);
            } else if (method === 'DELETE') {
                return await this.handleDelete(request, url);
            }
        } catch (error) {
            return new Response(JSON.stringify({ error: error.message }), {
                status: 500,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        return new Response('Method not allowed', { status: 405 });
    }

    async handleGet(request, url) {
        const path = url.pathname;

        if (path === '/state') {
            return new Response(JSON.stringify(this.getDeviceState()), {
                headers: { 'Content-Type': 'application/json' }
            });
        }

        if (path === '/health') {
            return new Response(JSON.stringify(this.getHealthStatus()), {
                headers: { 'Content-Type': 'application/json' }
            });
        }

        return new Response('Not found', { status: 404 });
    }

    async handlePost(request, url) {
        const path = url.pathname;

        if (path === '/connect') {
            return this.handleWebSocketConnection();
        }

        if (path === '/init') {
            const config = await request.json();
            await this.initializeDevice(config);
            return new Response(JSON.stringify({ success: true }), {
                headers: { 'Content-Type': 'application/json' }
            });
        }

        if (path === '/update-entity') {
            const { entityId, component, value } = await request.json();
            const result = await this.updateEntity(entityId, component, value);
            return new Response(JSON.stringify(result), {
                headers: { 'Content-Type': 'application/json' }
            });
        }

        return new Response('Not found', { status: 404 });
    }

    async handleDelete(request, url) {
        const path = url.pathname;

        if (path === '/entity') {
            const { entityId } = new URLSearchParams(url.search);
            const result = await this.deleteEntity(entityId);
            return new Response(JSON.stringify(result), {
                headers: { 'Content-Type': 'application/json' }
            });
        }

        return new Response('Not found', { status: 404 });
    }

    handleWebSocketConnection() {
        const [client, server] = Object.values(new WebSocketPair());

        this.connectedSockets.add(server);
        this.simulation.connectedClients = this.connectedSockets.size;

        server.accept();

        // Send initial state
        server.send(JSON.stringify({
            type: 'STATE_SYNC',
            data: this.getDeviceState(),
            timestamp: Date.now()
        }));

        server.addEventListener('message', (event) => {
            try {
                const message = JSON.parse(event.data);
                this.handleWebSocketMessage(message, server);
            } catch (error) {
                server.send(JSON.stringify({
                    type: 'ERROR',
                    message: 'Invalid message format'
                }));
            }
        });

        server.addEventListener('close', () => {
            this.connectedSockets.delete(server);
            this.simulation.connectedClients = this.connectedSockets.size;
        });

        return new Response(null, { status: 101, webSocket: client });
    }

    async handleWebSocketMessage(message, socket) {
        switch (message.type) {
            case 'ENTITY_QUERY':
                const entity = this.simulation.entities[message.entityId];
                if (entity) {
                    socket.send(JSON.stringify({
                        type: 'ENTITY_RESPONSE',
                        entityId: message.entityId,
                        entity
                    }));
                }
                break;
            case 'PING':
                socket.send(JSON.stringify({
                    type: 'PONG',
                    timestamp: Date.now()
                }));
                break;
        }
    }

    async initializeDevice(config) {
        this.simulation.id = this.state.id.toString();
        this.simulation.config = config;

        if (config.defaultEntities) {
            for (const entity of config.defaultEntities) {
                this.simulation.entities[entity.id] = entity;
            }
        }

        await this.state.storage.put('simulation', this.simulation);
    }

    async updateEntity(entityId, component, value) {
        const entity = this.simulation.entities[entityId];
        if (!entity) {
            return { success: false, error: `Entity ${entityId} not found` };
        }

        entity[component] = value;
        this.simulation.lastUpdate = Date.now();

        await this.state.storage.put('simulation', this.simulation);

        // Broadcast update
        const updateMessage = {
            type: 'ENTITY_UPDATED',
            entityId,
            component,
            value,
            timestamp: this.simulation.lastUpdate
        };

        this.simulation.connectedSockets.forEach(socket => {
            try { socket.send(JSON.stringify(updateMessage)); } catch(e) {}
        });

        return {
            success: true,
            latency: Date.now() - this.simulation.lastUpdate,
            entityId,
            component
        };
    }

    async deleteEntity(entityId) {
        if (!this.simulation.entities[entityId]) {
            return { success: false, error: `Entity ${entityId} not found` };
        }

        delete this.simulation.entities[entityId];
        this.simulation.lastUpdate = Date.now();

        await this.state.storage.put('simulation', this.simulation);

        return { success: true, deletedEntity: entityId };
    }

    getDeviceState() {
        return {
            id: this.simulation.id,
            entities: this.simulation.entities,
            connectedClients: this.simulation.connectedClients,
            lastUpdate: this.simulation.lastUpdate,
            config: this.simulation.config
        };
    }

    getHealthStatus() {
        return {
            status: 'healthy',
            connectedClients: this.simulation.connectedClients,
            entityCount: Object.keys(this.simulation.entities).length,
            uptime: Date.now() - this.simulation.lastUpdate
        };
    }
}