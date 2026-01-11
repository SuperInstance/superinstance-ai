# Migration Guides - SuperInstance.AI

This directory contains comprehensive migration guides for developers adopting the new systems and patterns in SuperInstance.AI.

## Available Guides

| Guide | Description | Est. Effort |
|-------|-------------|-------------|
| [MIGRATING_TO_LANGGRAPH.md](./MIGRATING_TO_LANGGRAPH.md) | From custom workflows to LangGraph orchestration | 1-2 days |
| [MIGRATING_TO_FLECS.md](./MIGRATING_TO_FLECS.md) | From Godot nodes to Flecs ECS for game logic | 1-2 weeks |
| [MIGRATING_TO_OPENHANDS.md](./MIGRATING_TO_OPENHANDS.md) | From direct LLM calls to OpenHands MCP | 1-2 days |
| [MIGRATING_TO_CREATOR_MODE.md](./MIGRATING_TO_CREATOR_MODE.md) | Layout changes for 3-column Creator Mode | 1-2 days |
| [MIGRATING_TO_LORA.md](./MIGRATING_TO_LORA.md) | Character evolution with LoRA training | 1-2 weeks |
| [MIGRATION_CHECKLIST.md](./MIGRATION_CHECKLIST.md) | Comprehensive migration checklist | - |

## Migration Scripts

Automated migration scripts are available in `/scripts/migrate/`:

```bash
# LangGraph migration
./scripts/migrate/migrate-langgraph.sh --dry-run

# Flecs ECS migration
./scripts/migrate/migrate-flecs.sh --analyze-only

# LoRA migration
node scripts/migrate/migrate-lora.ts --dry-run
```

## Quick Start

1. **Read the relevant migration guide(s)**
2. **Run the migration script (if available) with --dry-run**
3. **Complete the pre-migration checklist**
4. **Execute the migration**
5. **Validate with post-migration checks**

## Support

For questions or issues:
- Create a GitHub issue with the `migration` label
- Join the weekly migration sync
- Contact the migration team

---

*Last Updated: 2026-01-11*
