# Architecture Diagrams

This directory contains auto-generated Mermaid diagrams for the SuperInstance.AI system architecture.

## Diagrams

| Diagram | Type | Description |
|---------|------|-------------|
| [system-overview](system-overview.md) | flowchart | Complete system overview showing all layers |
| [worker-architecture](worker-architecture.md) | flowchart | Cloudflare Worker internal architecture |
| [data-flow](data-flow.md) | flowchart | System data flow patterns |
| [deployment](deployment.md) | flowchart | Deployment architecture across Cloudflare |
| [sequence-session](sequence-session.md) | sequenceDiagram | Session lifecycle sequence |
| [sequence-escalation](sequence-escalation.md) | sequenceDiagram | Escalation flow sequence |
| [sequence-memory](sequence-memory.md) | sequenceDiagram | Memory consolidation sequence |
| [class-hierarchy](class-hierarchy.md) | classDiagram | Core class hierarchy |
| [state-machine](state-machine.md) | stateDiagram | Session state machine |
| [er-diagram](er-diagram.md) | erDiagram | Database entity relationships |
| [biological-agents](biological-agents.md) | flowchart | Biological agent mapping |
| [product-integration](product-integration.md) | flowchart | Product integration architecture |
| [godot-integration](godot-integration.md) | flowchart | Godot integration architecture |
| [ci-cd-pipeline](ci-cd-pipeline.md) | flowchart | CI/CD pipeline architecture |

## Viewing

Diagrams are rendered as Markdown with Mermaid code blocks. They can be viewed:

- **GitHub/GitLab**: Automatically rendered in markdown files
- **VS Code**: Install the Mermaid Preview extension
- **Online**: Paste code into [Mermaid Live Editor](https://mermaid.live)
- **CLI**: Render to SVG/PNG using `--render` flag

## Rendering

To render diagrams as images:

```bash
pnpm tsx scripts/docs/generate-architecture.ts --render
```

To render specific format:

```bash
pnpm tsx scripts/docs/generate-architecture.ts --render --format svg
pnpm tsx scripts/docs/generate-architecture.ts --render --format png
```

## Regenerating

To regenerate all diagrams:

```bash
pnpm docs:generate:architecture
```

To generate a specific diagram:

```bash
pnpm tsx scripts/docs/generate-architecture.ts --diagram system-overview
```

---

*Last updated: 2026-01-11*
