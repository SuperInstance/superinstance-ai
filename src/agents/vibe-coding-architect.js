export default {
    async fetch(request, env, ctx) {
        if (request.method !== 'POST') {
            return new Response('Method not allowed', { status: 405 });
        }

        const { userPrompt, gameContext, deviceId } = await request.json();

        try {
            // Generate embedding for the user prompt
            const queryVector = await this.generateEmbedding(userPrompt, env);

            // Retrieve conversation history
            const conversationHistory = await env.AGENT_MEMORIES_VECTORIZE.query(queryVector, {
                topK: 5,
                filter: { agentType: 'vibe-coding' }
            });

            // Build intelligent prompt
            const systemPrompt = this.buildSystemPrompt(gameContext, conversationHistory);

            // Call AI Gateway
            const aiResponse = await this.callAIGateway(systemPrompt, userPrompt, env);

            // Parse response
            const command = this.parseAIResponse(aiResponse);

            // Execute command
            const executionResult = await this.executeCommand(command, deviceId, env);

            // Store interaction
            ctx.waitUntil(this.storeInteraction(userPrompt, command, gameContext, env));

            return new Response(JSON.stringify({
                command,
                executionResult,
                feedback: `Applied "${command.command}" to entity ${command.entity}. ${command.explanation}`
            }), { headers: { 'Content-Type': 'application/json' } });
        } catch (error) {
            return new Response(JSON.stringify({ error: error.message }), {
                status: 500,
                headers: { 'Content-Type': 'application/json' }
            });
        }
    },

    async generateEmbedding(text, env) {
        if (!env.AI_GATEWAY_KEY) {
            // Fallback to simple hash if no AI Gateway key
            return this.simpleHash(text).split('').map(c => c.charCodeAt(0) / 255);
        }

        const response = await fetch('https://api.openai.com/v1/embeddings', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${env.AI_GATEWAY_KEY}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                input: text,
                model: 'text-embedding-3-small'
            })
        });

        const data = await response.json();
        return data.data[0].embedding;
    },

    simpleHash(str) {
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            const char = str.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash;
        }
        return hash.toString(36);
    },

    buildSystemPrompt(gameContext, conversationHistory) {
        return `You are a Vibe-Coding Architect. Translate the user's creative intent into precise game mechanics.
Previous context: ${JSON.stringify(conversationHistory.matches)}
Current game state: ${JSON.stringify(gameContext)}
Output JSON: { "command": "add|modify|remove", "entity": "string", "component": {}, "explanation": "string" }`;
    },

    async callAIGateway(systemPrompt, userPrompt, env) {
        if (!env.AI_GATEWAY_KEY) {
            // Fallback response if no AI Gateway key
            return JSON.stringify({
                command: "add",
                entity: "player",
                component: { color: "blue" },
                explanation: "Added blue player entity"
            });
        }

        const response = await fetch('https://gateway.ai.cloudflare.com/v1/your-account/openai/chat/completions', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${env.AI_GATEWAY_KEY}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                model: 'gpt-4-turbo-preview',
                messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: userPrompt }
                ],
                response_format: { type: 'json_object' }
            })
        });

        const data = await response.json();
        return data.choices[0].message.content;
    },

    parseAIResponse(response) {
        try {
            const parsed = JSON.parse(response);
            return {
                type: parsed.command,
                entity: parsed.entity,
                component: parsed.component,
                explanation: parsed.explanation || '',
                timestamp: Date.now()
            };
        } catch (error) {
            // Fallback command if parsing fails
            return {
                type: 'add',
                entity: 'player',
                component: { color: 'blue' },
                explanation: 'Default fallback command',
                timestamp: Date.now()
            };
        }
    },

    async executeCommand(command, deviceId, env) {
        const deviceStub = env.DEVICE_SIMULATION.idFromString(deviceId);
        const device = env.DEVICE_SIMULATION.get(deviceStub);

        const response = await device.fetch(new Request('http://localhost/update-entity', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                entityId: command.entity,
                component: Object.keys(command.component)[0],
                value: Object.values(command.component)[0]
            })
        }));

        return await response.json();
    },

    async storeInteraction(userPrompt, command, gameContext, env) {
        const interaction = {
            id: crypto.randomUUID(),
            userPrompt,
            command,
            gameContext,
            timestamp: Date.now(),
            agentType: 'vibe-coding'
        };

        try {
            const embedding = await this.generateEmbedding(
                `${userPrompt} ${command.explanation} ${JSON.stringify(gameContext)}`,
                env
            );

            await env.AGENT_MEMORIES_VECTORIZE.insert([{
                id: interaction.id,
                values: embedding,
                metadata: {
                    timestamp: interaction.timestamp.toString(),
                    agentType: interaction.agentType,
                    commandType: command.type,
                    entity: command.entity
                }
            }]);
        } catch (error) {
            console.log('Failed to store interaction:', error);
        }
    }
};