# SLM Swarm Worker

**Small Language Model Swarm orchestration with hypergraph topology for SuperInstance.AI**

## Overview

The SLM Swarm Worker enables orchestrating multiple small language models (phi-3, llama-3.2, gemma-2, etc.) using a hypergraph topology where hyperedges connect N-to-N nodes (not just DAG structures). This enables complex orchestration patterns with consensus voting for collective intelligence.

## Features

### Multi-SLM Orchestration
- Spawn many SLM agents (Ollama, Cloudflare, HuggingFace, Together)
- Support for phi-3-mini, llama-3.2-1b/3b, gemma-2-2b/9b, qwen-2.5, tinyllama
- Parallel execution with configurable concurrency limits
- Adaptive weight learning based on performance

### Hypergraph Topology
- N-to-N hyperedge connections (not limited to pairwise DAG)
- Sequential, parallel, broadcast, merge, and feedback edges
- Dynamic graph building and modification
- Path optimization for cost/latency balancing

### Consensus Mechanisms
- Majority voting
- Weighted voting (by model quality/performance)
- Quadratic voting
- Confidence-weighted aggregation
- Multi-round debate support

### Path Optimization
- A* search for optimal paths
- Dijkstra's algorithm for single-objective optimization
- Multi-objective Pareto frontier analysis
- Adaptive weight learning based on query patterns

## Architecture

```
slm-swarm/
├── src/
│   ├── index.ts                    # Main Cloudflare Worker entry
│   ├── types.ts                    # TypeScript type definitions
│   ├── swarm/
│   │   └── SLMSwarm.ts            # Swarm orchestration
│   ├── hypergraph/
│   │   ├── HypergraphOrchestrator.ts  # Hypergraph topology
│   │   └── types.ts               # Hypergraph types
│   ├── consensus/
│   │   ├── ConsensusEngine.ts     # Voting mechanisms
│   │   ├── strategies/            # Consensus strategies
│   │   └── types.ts
│   └── optimizer/
│       ├── PathOptimizer.ts       # Path optimization
│       ├── algorithms/            # A*, Dijkstra, etc.
│       ├── cost/                  # Cost modeling
│       └── types.ts
├── wrangler.toml                  # Cloudflare Worker config
└── package.json
```

## API Endpoints

### Swarm Management
- `POST /api/swarm/create` - Create a new swarm
- `GET /api/swarm` - List all swarms
- `GET /api/swarm/:id` - Get swarm details
- `PATCH /api/swarm/:id` - Update swarm
- `DELETE /api/swarm/:id` - Delete swarm
- `GET /api/swarm/:id/status` - Get swarm status
- `GET /api/swarm/:id/history` - Get query history

### Query Execution
- `POST /api/swarm/query` - Query a swarm with consensus
- `POST /api/swarm/:id/query` - Query specific swarm

### Path Optimization
- `POST /api/swarm/optimize` - Optimize paths through hypergraph

### Agent Management
- `GET /api/agents` - List all agents
- `GET /api/agents/:id` - Get agent details
- `POST /api/agents/register` - Register a new agent
- `DELETE /api/agents/:id` - Unregister agent

### Health & Monitoring
- `GET /api/health` - Health check
- `POST /api/health/agents` - Run health checks on all agents

### Hypergraph
- `GET /api/hypergraph/:id` - Get hypergraph for swarm
- `GET /api/hypergraph/:id/metrics` - Get hypergraph metrics

## Usage

### Creating a Swarm

```typescript
const swarm = slmSwarm.createSwarm({
  name: 'Code Generation Squad',
  agentIds: ['phi-3-mini-1', 'llama-3.2-1', 'gemma-2-2b'],
  consensus: {
    type: ConsensusType.WEIGHTED,
    minAgreementRatio: 0.5,
    adaptiveWeights: true,
  },
  optimization: {
    cost: 0.3,
    latency: 0.3,
    quality: 0.25,
    reliability: 0.15,
  },
  maxParallelAgents: 5,
});
```

### Querying a Swarm

```typescript
const result = await slmSwarm.query({
  swarmId: 'swarm_id',
  query: 'Write a function to sort an array',
  systemPrompt: 'You are a coding assistant.',
  maxAgents: 3,
});
```

### Path Optimization

```typescript
const result = await orchestrator.findOptimalPath('graph_id', {
  startNode: 'input',
  targetNodes: new Set(['output']),
  objective: 'balanced',
  weights: { cost: 0.3, latency: 0.3, quality: 0.25, reliability: 0.15 },
});
```

## Deployment

```bash
# Development
wrangler dev

# Deploy to Cloudflare
wrangler publish
```

## Configuration

Environment variables (set in `wrangler.toml`):
- `OLLAMA_ENDPOINT` - Ollama API endpoint
- `CLOUDFLARE_API_KEY` - Cloudflare AI API key
- `HUGGINGFACE_API_KEY` - HuggingFace API key
- `TOGETHER_API_KEY` - Together AI API key
- `DEFAULT_TIMEOUT_MS` - Default request timeout
- `MAX_PARALLEL_AGENTS` - Maximum parallel agents per swarm

## Integration with LangGraph

The SLM Swarm integrates with the LangGraph worker for complex workflow orchestration. Swarms can be used as nodes in LangGraph workflows, enabling hybrid patterns where:
1. LangGraph manages high-level workflow
2. SLM Swarm handles consensus-based decisions
3. Hypergraph optimization routes through available models

## License

MIT
