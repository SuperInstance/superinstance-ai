# SuperInstance.AI Setup Wizard Extension

A Theia IDE extension that guides users through setting up free AI/ML services to achieve significant cost savings through intelligent routing.

## Overview

The Setup Wizard Extension helps users configure free-tier AI services from multiple providers, enabling cost savings of up to 94% ($32/month → $2/month per user) through intelligent routing and batching.

## Supported Services

### AI Inference
- **Cloudflare Workers AI** - 10K requests/day free, edge inference
- **Groq** - High rate limits, ultra-fast inference
- **DeepSeek** - $5 free credits, excellent for coding
- **Grok (xAI)** - Limited free with X Premium
- **Hugging Face Inference** - 30K tokens/month free
- **Ollama** - 100% free local models

### Search & Knowledge
- **Wikipedia MCP** - Completely free, no API key
- **Brave Search MCP** - 2K requests/month free

### Cloudflare Platform
- **R2** - 10GB storage free, zero egress fees
- **D1** - 5GB storage, 5M rows read/day free
- **Vectorize** - 1M vector indexes free

## Features

### Step-by-Step Wizard
1. **Welcome** - Overview of benefits and services
2. **Service Selection** - Choose which services to configure
3. **API Keys** - Enter credentials with auto-detection
4. **Test** - Verify all service connections
5. **Cost Estimator** - See projected savings
6. **Completion** - Export configuration and next steps

### Auto-Detection
- Automatically detects Cloudflare configuration from `wrangler.toml`
- Reads environment variables from `.env` files
- Prefills credentials where possible

### Cost Analysis
- Real-time cost estimation based on usage
- Side-by-side comparison with premium providers
- Projected annual savings calculation

### Configuration Export
- Export as `.env` file for deployment
- Export as JSON for sharing with team
- One-click copy to clipboard

## Installation

This extension is part of the SuperInstance.AI Theia IDE. To install:

```bash
cd apps/theia-ide/extensions/si-setup-wizard
npm install
npm run build
```

## Usage

### Opening the Setup Wizard

1. **First Run** - The wizard opens automatically on first launch
2. **Manual Open** - Go to `File > Settings > Configure AI Services...`
3. **Keyboard Shortcut** - Press `Ctrl+Shift+S` (or `Cmd+Shift+S` on Mac)

### Commands

| Command | ID | Description |
|---------|-----|-------------|
| Open Setup Wizard | `superinstance.setup-wizard.open` | Opens the full setup wizard |
| Configure AI Services | `superinstance.setup-wizard.quick` | Quick access to service configuration |
| Auto-Detect Configuration | `superinstance.setup-wizard.auto-detect` | Auto-detect Cloudflare settings |
| Reset Setup Wizard | `superinstance.setup-wizard.reset` | Reset wizard to initial state |

## Development

### Project Structure

```
si-setup-wizard/
├── src/
│   └── browser/
│       ├── SetupWizardExtension.ts    # Frontend module registration
│       ├── SetupWizardPanel.tsx       # Main wizard component
│       ├── WelcomeStep.tsx            # Welcome screen
│       ├── ServiceSelector.tsx        # Service selection
│       ├── ApiKeyInput.tsx            # API key input
│       ├── ConnectionTest.tsx         # Connection testing
│       ├── CostEstimator.tsx          # Cost analysis
│       ├── CompletionStep.tsx         # Completion summary
│       ├── service-definitions.ts     # All service configurations
│       ├── cloudflare-detect.ts       # Auto-detection utilities
│       └── style/
│           └── setup-wizard.css       # Complete styling
├── package.json
└── README.md
```

### Adding a New Service

To add a new service, update `src/browser/service-definitions.ts`:

```typescript
export const myNewService: ServiceConfig = {
  id: 'my-new-service',
  name: 'My New Service',
  description: 'Description of the service',
  category: 'inference',
  freeTier: 'Free tier details',
  setupComplexity: 'low',
  icon: 'fa-star',
  color: '#FF0000',
  requiresApiKey: true,
  documentationUrl: 'https://example.com/docs',
  environmentKeys: ['MY_SERVICE_API_KEY'],
  setupInstructions: [
    'Step 1: Go to https://example.com',
    'Step 2: Create an API key',
  ],
  testConnection: async (apiKey: string): Promise<TestResult> => {
    // Test implementation
  },
};

// Add to ALL_SERVICES array
export const ALL_SERVICES: ServiceConfig[] = [
  // ... existing services
  myNewService,
];
```

### Key Interfaces

```typescript
interface ServiceConfig {
  id: string;                      // Unique identifier
  name: string;                    // Display name
  description: string;             // Short description
  category: ServiceCategory;       // Service category
  freeTier: string;                // Free tier description
  setupComplexity: SetupComplexity; // low | medium | high
  icon: string;                    // FontAwesome icon class
  color: string;                   // Theme color
  requiresApiKey: boolean;         // Whether API key is needed
  documentationUrl: string;        // Documentation link
  environmentKeys: string[];       // Expected env variable names
  setupInstructions: string[];     // Setup steps
  testConnection?: (key: string) => Promise<TestResult>;
  models?: string[];               // Available models
  pricing?: { free: string; paid?: string; };
  features?: string[];             // Key features
}

interface TestResult {
  success: boolean;
  latency?: number;
  error?: string;
  message?: string;
  timestamp: number;
}
```

## Styling

The extension uses CSS custom properties (CSS variables) to match Theia's theme:

```css
/* Key variables */
--theia-editor-background
--theia-sideBar-background
--theia-accent-color3
--theia-ui-font-color1
--theia-ui-font-color2
```

All component styles are in `src/browser/style/setup-wizard.css`.

## Configuration Storage

The extension stores configuration in Theia's preference service:

```typescript
// Preference keys
superinstance.aiServices          // Selected service IDs
superinstance.setupWizard.completed // First-run flag
```

**Security Note**: API keys are stored locally and never transmitted to SuperInstance servers. They are sent directly to the respective service providers only.

## Cost Savings Example

For a team project with 100K requests/month:

| Without SuperInstance | With SuperInstance |
|---------------------|-------------------|
| GPT-4: $50/month | Cloudflare Workers AI: $0 |
| OpenAI Embeddings: $10/month | Hugging Face: $0 |
| Pinecone: $20/month | Cloudflare Vectorize: $0 |
| **Total: $80/month** | **Total: $0/month** |

**Savings: $80/month ($960/year)**

## Contributing

Contributions are welcome! Please:

1. Follow the existing code style
2. Add TypeScript types for all new code
3. Update documentation for new features
4. Test with multiple Theia themes

## License

MIT License - see LICENSE file for details.

## Support

- **Documentation**: https://docs.superinstance.ai
- **GitHub**: https://github.com/SuperInstance
- **Discord**: https://discord.gg/superinstance
- **Issues**: https://github.com/SuperInstance/theia-ide-extensions/issues

## Roadmap

- [ ] Add more free service providers
- [ ] OAuth flow for services that support it
- [ ] Batch configuration import/export
- [ ] Service health monitoring dashboard
- [ ] Automated optimization suggestions
- [ ] Cost alerts and usage notifications

---

**SuperInstance.AI** - *Every layer is a mill. Every agent is a millwright.*
