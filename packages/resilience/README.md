# @superinstance/resilience

> Circuit Breaker pattern implementation for preventing cascading failures in distributed systems

## Overview

`@superinstance/resilience` provides production-ready circuit breakers for TypeScript/JavaScript applications. It prevents cascading failures by automatically detecting when external services are failing and blocking requests until they recover.

## Features

- **Three-state circuit breaker**: CLOSED, OPEN, HALF-OPEN
- **Multiple trip strategies**: Consecutive failures, sliding window, failure rate
- **Automatic recovery**: Detects service recovery and resumes normal operation
- **Fallback support**: Graceful degradation when services are unavailable
- **Real-time monitoring**: Metrics collection and state tracking
- **Alert system**: Configurable alert rules with multiple action types
- **Prometheus integration**: Export metrics for monitoring systems
- **Zero dependencies**: Lightweight and fast

## Installation

```bash
pnpm add @superinstance/resilience
```

## Quick Start

```typescript
import { createAPIBreaker } from '@superinstance/resilience';

// Create a circuit breaker for an external API
const breaker = createAPIBreaker('my-api-service');

// Use the breaker to wrap API calls
async function callExternalAPI() {
  return breaker.execute(async () => {
    const response = await fetch('https://api.example.com/data');
    if (!response.ok) throw new Error('API error');
    return response.json();
  });
}
```

## Documentation

- [Usage Guide](../../docs/resilience/CIRCUIT_BREAKER_GUIDE.md)
- [Architecture](../../docs/resilience/CIRCUIT_BREAKER_ARCHITECTURE.md)

## License

MIT

## Author

SuperInstance.AI
