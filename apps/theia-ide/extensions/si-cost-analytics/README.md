# Cost Analytics Dashboard Extension

Theia IDE extension showing real-time cost analytics and savings across all AI providers for SuperInstance.AI.

## Overview

The Cost Analytics Dashboard provides comprehensive visibility into AI API costs across all providers (OpenAI, Anthropic, DeepSeek, Cloudflare, Ollama, etc.) with intelligent optimization recommendations to achieve the target **94% cost savings** ($32/month to $2/month per user).

## Features

### Real-Time Cost Tracking
- **Current Month Cost**: Live cost accumulation for the current billing period
- **Projected Cost**: AI-powered projection based on usage patterns
- **Cost Per Request**: Average cost per API request
- **Cost Per User**: Per-student/user cost breakdown
- **Budget Tracking**: Visual progress bar against monthly budget targets

### Provider Comparison
- **Multi-Provider Support**: Tracks costs across 11+ AI providers
  - OpenAI (GPT-4, o1)
  - Anthropic (Claude 3.5/4)
  - Zhipu AI (GLM-4.7)
  - DeepSeek (V3/Reasoner)
  - Cloudflare Workers AI (free tier)
  - Ollama (local)
  - Groq (fast inference)
  - xAI (Grok)
  - Hugging Face Inference
  - Vast.ai (spot instances)
  - Manus AI (coding)

- **Visual Charts**: Bar chart, donut chart, and table views
- **Provider Categories**: Premium, Standard, Economy, Free, Local
- **Performance Metrics**: Latency, success rate, cache hit rate per provider

### Decision Type Breakdown (Escalation Engine)
- **BOT**: Fully automated requests (90% savings vs premium)
- **BRAIN**: AI-assisted requests (50% savings)
- **HUMAN**: Manual review (no savings)
- **Cache Hit**: Cached responses (100% savings)
- **Batch**: Batched requests (70% savings)
- **Fallback**: Provider fallback (30% savings)
- **Spot GPU**: Spot instance usage (80% savings)

### Time Series Visualization
- **Cost Over Time**: Daily, weekly, monthly, or hourly granularity
- **Provider Breakdown**: See which providers contribute to costs over time
- **Multi-Metric View**: Toggle between cost, requests, tokens, and latency
- **Interactive Tooltips**: Detailed information on hover

### Optimization Recommendations
AI-powered recommendations for cost savings:

| Recommendation Type | Description | Potential Savings |
|-------------------|-------------|-------------------|
| Switch Provider | Use cheaper alternatives for non-critical requests | 30-60% |
| Enable Batching | Batch non-urgent requests | 20-40% |
| Increase Cache | Improve cache hit rate | 15-30% |
| Use Spot GPU | Queue for spot instances | 70-90% |
| Adjust Model Tier | Use lower tier models for simple queries | 60-80% |
| Enable Local | Run models locally via Ollama | 100% |

### Budget & Alert Management
- **Monthly Budget**: Set spending targets per user/project
- **Threshold Alerts**: Warning (70%) and critical (90%) alerts
- **Spike Detection**: Detect unusual cost increases
- **Configurable Notifications**: Choose which alerts to receive

### Report Export
- **CSV**: Spreadsheet-compatible format for further analysis
- **JSON**: Machine-readable format for integrations
- **PDF/HTML**: Beautiful reports for sharing with stakeholders

## Installation

```bash
cd apps/theia-ide/extensions/si-cost-analytics
pnpm install
pnpm build
```

## Usage

### Opening the Dashboard

1. In Theia IDE, use the command palette: `Ctrl+Shift+P` (Windows/Linux) or `Cmd+Shift+P` (Mac)
2. Search for: "Open Cost Analytics"
3. The dashboard will open in the bottom panel

### Keyboard Shortcuts

| Command | Shortcut |
|---------|----------|
| Open Cost Analytics | `Ctrl+Shift+P` -> "Open Cost Analytics" |
| Export Cost Report | `Ctrl+Shift+P` -> "Export Cost Report" |
| Refresh Cost Data | `Ctrl+Shift+P` -> "Refresh Cost Data" |

## Architecture

### Frontend Components

```
src/browser/
├── CostDashboardPanel.tsx       # Main dashboard widget
├── CostOverviewCard.tsx         # Overview metrics cards
├── ProviderChart.tsx            # Provider comparison charts
├── DecisionBreakdown.tsx        # Escalation engine visualization
├── TimeSeriesGraph.tsx          # Cost over time charts
├── Recommendations.tsx          # Optimization suggestions
├── CostSettings.tsx             # Settings panel
├── analytics.ts                 # Calculation engine
├── export.ts                    # Report export
├── cost-analytics-frontend-service.ts  # Frontend API client
├── cost-analytics-frontend-module.ts    # Theia module registration
└── style/
    └── cost-analytics.css       # Dashboard styles
```

### Backend Components

```
src/node/
├── cost-analytics-backend-module.ts   # Theia backend module
└── cost-analytics-backend-service.ts  # Backend API service
```

### Common Types

```
src/common/
└── index.ts                   # Shared TypeScript interfaces
```

## API Integration

The extension connects to the Cost Analytics Worker API:

```
GET  /api/v1/cost-analytics/dashboard     # Get dashboard data
GET  /api/v1/cost-analytics/records       # Get cost records
POST /api/v1/cost-analytics/records       # Add cost record
GET  /api/v1/cost-analytics/recommendations  # Get recommendations
POST /api/v1/cost-analytics/recommendations/:id/dismiss
GET  /api/v1/cost-analytics/alerts        # Get alerts
POST /api/v1/cost-analytics/alerts/:id/acknowledge
GET  /api/v1/cost-analytics/settings      # Get settings
PATCH /api/v1/cost-analytics/settings      # Update settings
GET  /api/v1/cost-analytics/export/:format  # Export report
WS   /api/v1/cost-analytics/ws            # WebSocket for real-time updates
```

## Cost Savings Strategy

The dashboard supports the SuperInstance.AI goal of **94% cost savings** ($32/month to $2/month):

1. **Escalation Engine**: Route requests through BOT → BRAIN → HUMAN tiers
   - BOT handles 40% of requests (fully automated, near-zero cost)
   - BRAIN handles 30% (AI assistance with economy providers)
   - HUMAN handles 5% (complex cases requiring review)

2. **Provider Optimization**:
   - 50%+ requests to free/local providers (Cloudflare, Ollama)
   - 30% to economy providers (DeepSeek, Groq)
   - <20% to premium providers (OpenAI, Anthropic)

3. **Caching Strategy**:
   - Target 50%+ cache hit rate for repeated queries
   - Semantic caching for similar but not identical queries

4. **Batch Processing**:
   - Queue non-urgent requests
   - Process during off-peak hours with spot pricing

## Configuration

### Settings

Access settings via the "Settings" tab in the dashboard:

- **Budget**: Set monthly cost targets per user/project
- **Alert Thresholds**: Configure warning (default: 70%) and critical (default: 90%) levels
- **Currency**: Choose USD, EUR, or GBP
- **Granularity**: Set default time series granularity (hour/day/week/month)
- **Privacy**: Toggle per-user and per-session tracking
- **Anonymization**: Remove user IDs from exported reports

### Baseline Configuration

Configure the premium baseline for comparison:

```typescript
{
  premiumOnlyCost: 32.00,    // Cost if all used premium APIs
  optimizedCost: 2.00,       // Target with optimization
  savingsPercentage: 93.75,  // Target savings percentage
  monthlyBudget: 5.00        // Monthly budget target
}
```

## Development

### Building

```bash
pnpm build
```

### Watching for Changes

```bash
pnpm watch
```

### Type Checking

```bash
pnpm typecheck
```

### Linting

```bash
pnpm lint
```

## Contributing

When contributing to the Cost Analytics Dashboard:

1. **Follow Patterns**: Match existing component structure and styling
2. **Type Safety**: Ensure all interfaces are properly typed in `src/common/index.ts`
3. **Testing**: Include mock data for development/testing
4. **Performance**: Use React.memo for expensive components
5. **Accessibility**: Include proper ARIA labels and keyboard navigation

## Related Extensions

- **si-multi-model**: Multi-model router for provider selection
- **si-agent-director**: Agent orchestration dashboard
- **si-setup-wizard**: First-time setup for free APIs

## License

MIT

## Author

SuperInstance.AI - Team 5 (Optimization Agents)
