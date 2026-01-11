# SuperInstance.AI - Test Coverage Targets

**Version**: 1.0
**Last Updated**: 2026-01-11
**Status**: Active

---

## Overview

This document defines the test coverage targets for all SuperInstance.AI code. Coverage targets are based on code criticality, change frequency, and risk assessment.

---

## Table of Contents

1. [Overall Coverage Targets](#overall-coverage-targets)
2. [Per-Component Targets](#per-component-targets)
3. [Critical Path Coverage](#critical-path-coverage)
4. [Coverage Measurement](#coverage-measurement)
5. [Gap Analysis](#gap-analysis)
6. [Exemptions and Waivers](#exemptions-and-waivers)

---

## Overall Coverage Targets

### Project-Wide Targets by Quarter

| Metric | Current | Q1 2026 | Q2 2026 | Q3 2026 | Q4 2026 |
|--------|---------|---------|---------|---------|---------|
| **Line Coverage** | 20% | 50% | 70% | 75% | 80% |
| **Branch Coverage** | 15% | 45% | 65% | 70% | 75% |
| **Function Coverage** | 25% | 55% | 70% | 80% | 85% |
| **Statement Coverage** | 20% | 50% | 70% | 75% | 80% |

### Minimum Thresholds by Code Type

| Code Type | Lines | Branches | Functions | Priority |
|-----------|-------|----------|-----------|----------|
| **Business Logic** | 90% | 85% | 95% | P0 |
| **Security/Critical** | 95% | 90% | 100% | P0 |
| **API Handlers** | 80% | 75% | 85% | P1 |
| **Worker Logic** | 75% | 70% | 80% | P1 |
| **Utilities** | 90% | 85% | 95% | P1 |
| **UI Components** | 60% | 50% | 70% | P2 |
| **Type Definitions** | 50% | N/A | 60% | P3 |
| **Configuration** | 70% | 60% | 80% | P2 |

---

## Per-Component Targets

### Backend Workers

| Worker | Current | Target | Lines | Branches | Functions |
|--------|---------|--------|-------|----------|-----------|
| **session** | 40% | 80% | 80% | 75% | 85% |
| **escalation** | 35% | 80% | 80% | 75% | 85% |
| **memory** | 30% | 75% | 75% | 70% | 80% |
| **agent-coordinator** | 25% | 75% | 75% | 70% | 80% |
| **langgraph** | 30% | 70% | 70% | 65% | 75% |
| **lora-training** | 25% | 65% | 65% | 60% | 70% |
| **preference-learning** | 35% | 65% | 65% | 60% | 70% |
| **mcp-server** | 20% | 65% | 65% | 60% | 70% |
| **multi-model-router** | 30% | 70% | 70% | 65% | 75% |
| **playtesting-agents** | 5% | 50% | 50% | 45% | 60% |
| **godot-integration** | 15% | 60% | 60% | 55% | 65% |
| **asset-audio** | 20% | 60% | 60% | 55% | 65% |
| **gateway** | 25% | 75% | 75% | 70% | 80% |
| **observability** | 20% | 65% | 65% | 60% | 70% |
| **security** | 30% | 90% | 90% | 85% | 95% |

### Packages

| Package | Current | Target | Lines | Branches | Functions |
|---------|---------|--------|-------|----------|-----------|
| **character-sdk** | 30% | 75% | 75% | 70% | 80% |
| **escalation** | 40% | 80% | 80% | 75% | 85% |
| **training-collector** | 25% | 70% | 70% | 65% | 75% |
| **hardware** | 20% | 70% | 70% | 65% | 75% |
| **ollama** | 15% | 65% | 65% | 60% | 70% |

### Theia IDE Extensions

| Extension | Current | Target | Lines | Branches | Functions |
|-----------|---------|--------|-------|----------|-----------|
| **si-openhands** | 20% | 65% | 65% | 60% | 70% |
| **si-creator-mode** | 10% | 60% | 60% | 55% | 65% |
| **si-asset-generator** | 15% | 60% | 60% | 55% | 65% |
| **si-workflow-editor** | 25% | 65% | 65% | 60% | 70% |
| **si-gassist** | 30% | 70% | 70% | 65% | 75% |
| **si-agent-director** | 20% | 60% | 60% | 55% | 65% |
| **si-multi-model** | 35% | 70% | 70% | 65% | 75% |
| **si-outcome-tracker** | 25% | 65% | 65% | 60% | 70% |
| **si-bazaar** | 20% | 60% | 60% | 55% | 65% |
| **si-digital-tutor** | 15% | 60% | 60% | 55% | 65% |
| **si-memory-viz** | 10% | 55% | 55% | 50% | 60% |
| **si-godot-embed** | 5% | 50% | 50% | 45% | 55% |

### Godot / Game Engine

| Component | Current | Target | Lines | Branches | Functions |
|-----------|---------|--------|-------|----------|-----------|
| **flecs-gdextension** | 0% | 70% | 70% | 65% | 75% |
| **godot-bridge** | 10% | 60% | 60% | 55% | 65% |
| **ace-animation** | 5% | 55% | 55% | 50% | 60% |

---

## Critical Path Coverage

### User Journey Coverage

| Journey | Current | Target | Priority |
|---------|---------|--------|----------|
| **User Registration** | 40% | 90% | P0 |
| **Cognitive Mill Learning** | 30% | 85% | P0 |
| **Agent Creation** | 20% | 80% | P1 |
| **Agent Training** | 15% | 75% | P1 |
| **Bazaar Publishing** | 25% | 75% | P1 |
| **Cross-Product Memory** | 10% | 70% | P1 |
| **Payment Processing** | 30% | 95% | P0 |
| **Session Management** | 40% | 90% | P0 |

### API Endpoint Coverage

| Endpoint Category | Current | Target | Notes |
|-------------------|---------|--------|-------|
| **Authentication** | 40% | 95% | Security critical |
| **Session CRUD** | 40% | 85% | Core workflow |
| **Agent Operations** | 20% | 75% | User-facing |
| **Training Jobs** | 25% | 70% | Async operations |
| **Asset Generation** | 15% | 65% | External deps |
| **Bazaar Operations** | 25% | 75% | Marketplace |
| **Memory Operations** | 30% | 75% | User data |
| **Escalation** | 35% | 85% | Routing logic |

---

## Coverage Measurement

### Tools Configuration

```typescript
// vitest.config.ts - Coverage configuration
export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html', 'lcov'],
      include: [
        'backend/**/*.ts',
        'packages/**/*.ts',
        'apps/**/*.ts',
      ],
      exclude: [
        '**/*.test.ts',
        '**/*.spec.ts',
        '**/node_modules/**',
        '**/dist/**',
        '**/*.d.ts',
        '**/types/**',
        '**/interface.ts',
        '**/index.ts',
        '**/mock*/**',
      ],
      // Global thresholds
      thresholds: {
        lines: 70,
        functions: 70,
        branches: 65,
        statements: 70,
      },
      // Per-file thresholds (enforced per file)
      perFile: true,
    },
  },
});
```

### CI/CD Coverage Gates

```yaml
# .github/workflows/coverage.yml
name: Coverage Check

on: [pull_request]

jobs:
  coverage:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - run: pnpm install
      - run: pnpm test:coverage

      - name: Check coverage thresholds
        run: |
          # Parse coverage report
          coverage=$(node scripts/check-coverage.js)

          # Enforce thresholds
          if (( $(echo "$coverage.lines < 70" | bc) )); then
            echo "Line coverage $coverage.lines% below 70% threshold"
            exit 1
          fi

      - name: Comment PR with coverage
        uses: codecov/codecov-action@v3
        with:
          files: ./coverage/lcov.info
          fail_ci_if_error: true
```

### Excluded from Coverage

The following are exempt from coverage requirements:

1. **Type definition files** (`.d.ts`)
2. **Configuration files** (unless validation logic)
3. **Interface declarations** (without implementations)
4. **Enum declarations** (unless with methods)
5. **Mock implementations** (test doubles)
6. **Generated code** (auto-generated files)
7. **Constants files** (unless with logic)

---

## Gap Analysis

### Current State (January 2026)

| Category | Total Files | Covered Files | Coverage % | Gap |
|----------|-------------|---------------|------------|-----|
| **Backend Workers** | 156 | 42 | 27% | 73% |
| **Packages** | 45 | 12 | 27% | 73% |
| **Theia Extensions** | 89 | 15 | 17% | 83% |
| **Godot Code** | 34 | 2 | 6% | 94% |
| **Shared Libraries** | 67 | 18 | 27% | 73% |
| **TOTAL** | 391 | 89 | 23% | 77% |

### Priority Implementation Plan

#### Phase 1: Critical Path (Weeks 1-4)

| Component | Current | Target | Effort |
|-----------|---------|--------|--------|
| Session Manager | 40% | 90% | 2 weeks |
| Escalation Engine | 35% | 85% | 2 weeks |
| Gateway | 25% | 80% | 1 week |
| Security | 30% | 90% | 1 week |

#### Phase 2: Core Workers (Weeks 5-8)

| Component | Current | Target | Effort |
|-----------|---------|--------|--------|
| Memory System | 30% | 75% | 2 weeks |
| Agent Coordinator | 25% | 75% | 2 weeks |
| Multi-Model Router | 30% | 70% | 1 week |
| LangGraph | 30% | 70% | 1 week |

#### Phase 3: Feature Workers (Weeks 9-12)

| Component | Current | Target | Effort |
|-----------|---------|--------|--------|
| LoRA Training | 25% | 65% | 2 weeks |
| Preference Learning | 35% | 65% | 1 week |
| MCP Server | 20% | 65% | 2 weeks |
| Godot Integration | 15% | 60% | 1 week |

#### Phase 4: UI & Extensions (Weeks 13-16)

| Component | Current | Target | Effort |
|-----------|---------|--------|--------|
| si-openhands | 20% | 65% | 2 weeks |
| si-creator-mode | 10% | 60% | 2 weeks |
| si-asset-generator | 15% | 60% | 2 weeks |
| si-workflow-editor | 25% | 65% | 1 week |

---

## Coverage by Risk Category

### High Risk (90%+ Required)

| Module | Current | Target | Rationale |
|--------|---------|--------|-----------|
| Payment Processing | 30% | 95% | Financial impact |
| Authentication | 40% | 95% | Security critical |
| Authorization | 35% | 90% | Access control |
| Data Encryption | 25% | 90% | Privacy/GDPR |
| Session State | 40% | 85% | User data |

### Medium Risk (70%+ Required)

| Module | Current | Target | Rationale |
|--------|---------|--------|-----------|
| Business Logic | 35% | 75% | Core functionality |
| API Handlers | 30% | 70% | User-facing |
| Worker Communication | 25% | 70% | System stability |
| Data Validation | 40% | 75% | Input integrity |
| Error Handling | 30% | 70% | Reliability |

### Standard Risk (60%+ Required)

| Module | Current | Target | Rationale |
|--------|---------|--------|-----------|
| UI Components | 15% | 60% | Visual testing |
| Utilities | 50% | 80% | Already good |
| Configuration | 30% | 70% | Operational |
| Logging | 20% | 60% | Observability |
| Analytics | 25% | 60% | Internal |

---

## Per-File Coverage Requirements

### Mandatory Minimums

No individual file should have less than:

| File Type | Lines | Branches | Functions |
|-----------|-------|----------|-----------|
| **Critical** | 80% | 70% | 90% |
| **Standard** | 60% | 50% | 70% |
| **UI/Visual** | 40% | 30% | 50% |

### Coverage Badges by File

Each file should display its coverage status:

```typescript
/**
 * @file session-manager.ts
 * @coverage 40% (target: 80%)
 * @status Needs improvement
 * @priority P0
 */
```

---

## Exemptions and Waivers

### Exemption Criteria

Coverage requirements may be waived for:

1. **Prototype/Experimental Code** - marked with `@experimental`
2. **Third-Party Integrations** - wrapper code only
3. **Generated Code** - auto-generated files
4. **Deprecated Code** - scheduled for removal

### Waiver Process

```typescript
/**
 * @coverage-exempt
 * @reason This is experimental code for the new playtesting agents feature.
 * @review-date 2026-04-01
 * @reviewer qa-team
 * @expires 2026-06-01
 */
```

### Waiver Template

To request a coverage waiver:

1. Create issue with `[Coverage Waiver]` prefix
2. Document:
   - File(s) affected
   - Reason for exemption
   - Risk assessment
   - Expiration date
   - Alternative quality measures

---

## Coverage Dashboard Metrics

### Weekly Reports

Track and report:

| Metric | Formula | Target |
|--------|---------|--------|
| Overall Coverage | Covered Lines / Total Lines | > 70% |
| Critical Coverage | Covered Critical / Total Critical | > 85% |
| Trend | Current - Previous | Increasing |
| Gap to Target | Target - Current | Decreasing |
| Files Below Threshold | Count of files < 60% | 0 |

### Coverage Debt

Track technical debt related to coverage:

| Category | Debt Items | Effort (days) | Priority |
|----------|------------|---------------|----------|
| **Critical** | 15 files < 50% | 30 | P0 |
| **High** | 45 files < 60% | 45 | P1 |
| **Medium** | 89 files < 70% | 60 | P2 |
| **Total** | 149 files | 135 days | - |

---

## Implementation Checklist

### For Developers

- [ ] Write tests for new code (minimum 80% coverage)
- [ ] Run coverage locally before committing
- [ ] Address coverage regression in PRs
- [ ] Mark experimental code appropriately
- [ ] Request waivers for exemptions

### For QA Team

- [ ] Review coverage reports weekly
- [ ] Identify low-coverage areas
- [ ] Prioritize critical path coverage
- [ ] Track coverage debt
- [ ] Update targets quarterly

### For Tech Leads

- [ ] Approve coverage waivers
- [ ] Allocate time for coverage improvement
- [ ] Enforce coverage gates in CI/CD
- [ ] Review and adjust targets
- [ ] Promote testing culture

---

## Document References

- [Testing Roadmap](./TESTING_2026_ROADMAP.md)
- [Testing Standards](./TESTING_STANDARDS.md)
- [ML Testing Guide](./ML_TESTING_GUIDE.md)

---

**Change History**

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-01-11 | QA Team | Initial coverage targets |

---

**Next Review**: 2026-04-01 (Quarterly)
