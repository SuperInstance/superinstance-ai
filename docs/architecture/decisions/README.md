# Architecture Decision Records

This directory contains Architecture Decision Records (ADRs) for the SuperInstance.AI platform.

## What are ADRs?

ADRs document significant architectural decisions. Each ADR describes:
- The context and problem
- The decision that was made
- The consequences of that decision
- Alternatives that were considered

## Quick Reference

```bash
# List all ADRs
pnpm tsx scripts/docs/generate-adrs.ts list

# Create a new ADR
pnpm tsx scripts/docs/generate-adrs.ts new "Title of decision"

# Accept a proposed ADR
pnpm tsx scripts/docs/generate-adrs.ts accept 0001

# Reject a proposed ADR
pnpm tsx scripts/docs/generate-adrs.ts reject 0001

# Mark an ADR as superseded
pnpm tsx scripts/docs/generate-adrs.ts supersede 0001 0002
```

## ADR Index

Run the following to generate the index:

```bash
pnpm tsx scripts/docs/generate-adrs.ts index
```

## ADR Template

```markdown
# Number. Title

**Status:** [Proposed | Accepted | Rejected | Superseded | Deprecated]
**Date:** YYYY-MM-DD
**Authors:** [Author names]
**Tags:** [tag1, tag2]

## Context

[Describe the context and problem statement]

## Decision

[Describe the decision that was made]

## Consequences

### Positive
- [Benefit 1]
- [Benefit 2]

### Negative
- [Consequence 1]
- [Consequence 2]

## Alternatives Considered

1. **Alternative 1:** [Description]
2. **Alternative 2:** [Description]

## References

- [Link 1]
- [Link 2]
```

---

*Last updated: 2026-01-11*
