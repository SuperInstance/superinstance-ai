# SuperInstance.AI API Standardization Plan

**Version:** 1.0.0
**Created:** January 11, 2026
**Target Completion:** Q2 2026

This document outlines the roadmap for standardizing all SuperInstance.AI worker APIs according to the principles defined in `API_DESIGN_PRINCIPLES.md`.

---

## Executive Summary

The current API landscape across SuperInstance.AI workers shows inconsistency in naming conventions, response formats, error handling, and documentation. This standardization plan addresses these issues through a phased approach targeting Q2 2026 completion.

### Current State Assessment

| Metric | Current | Target |
|--------|---------|--------|
| Workers with OpenAPI specs | 3 (18%) | 17 (100%) |
| Consistent response format | 8 (47%) | 17 (100%) |
| Standard error codes | 5 (29%) | 17 (100%) |
| Rate limit headers | 6 (35%) | 17 (100%) |
| Version headers | 4 (24%) | 17 (100%) |

---

## Phase 1: Foundation (Weeks 1-4)

### Objective

Establish common infrastructure for all workers to leverage.

### Deliverables

#### 1.1 Shared API Library Package

Create `@superinstance/api-common` npm package with:

- **Response builders** - Standardized response helpers
- **Error classes** - Predefined error types
- **Middleware** - Rate limiting, authentication, validation
- **Pagination helpers** - Cursor and offset-based pagination

**File Structure:**

```
packages/api-common/
├── src/
│   ├── responses/
│   │   ├── success.ts
│   │   ├── error.ts
│   │   ├── list.ts
│   │   └── index.ts
│   ├── errors/
│   │   ├── ApiError.ts
│   │   ├── ValidationError.ts
│   │   ├── index.ts
│   │   └── codes.ts
│   ├── middleware/
│   │   ├── auth.ts
│   │   ├── rateLimit.ts
│   │   ├── cors.ts
│   │   └── validation.ts
│   ├── pagination/
│   │   ├── cursor.ts
│   │   ├── offset.ts
│   │   └── index.ts
│   └── index.ts
├── package.json
└── README.md
```

**Implementation Timeline:** 2 weeks

#### 1.2 Error Code Registry

Create centralized error code definitions:

```
docs/api/error-codes.md
packages/api-common/src/errors/codes.ts
```

**Standard Error Codes:**

| Code | HTTP | Description |
|------|------|-------------|
| `validation_required_field` | 400 | Required field missing |
| `validation_invalid_format` | 400 | Field format invalid |
| `auth_invalid_token` | 401 | Token validation failed |
| `auth_insufficient_permissions` | 403 | Permission denied |
| `resource_not_found` | 404 | Resource doesn't exist |
| `resource_already_exists` | 409 | Resource already exists |
| `rate_limit_exceeded` | 429 | Rate limit exceeded |
| `state_invalid_transition` | 422 | Invalid state change |

**Implementation Timeline:** 1 week

#### 1.3 OpenAPI Template

Create reusable OpenAPI 3.1 template:

```
docs/api/templates/openapi-template.yaml
```

**Components Included:**

- Standard schemas (SuccessResponse, ErrorResponse, ListResponse)
- Common parameters (pagination, filtering)
- Security schemes (Bearer auth, API key)
- Reusable response codes

**Implementation Timeline:** 1 week

---

## Phase 2: Critical Workers (Weeks 5-8)

### Objective

Standardize the most critical/high-traffic workers first.

### Priority Workers

| Worker | Priority | Rationale |
|--------|----------|-----------|
| langgraph | P0 | Core orchestration, high traffic |
| lora-training | P0 | Training pipeline, business critical |
| mcp-server | P0 | IDE integrations, developer-facing |
| session | P1 | All sessions flow through |
| character-context | P1 | Training data source |

### Standardization Tasks Per Worker

#### 2.1 Update Response Format

**Current (Inconsistent):**

```typescript
// langgraph
{ workflows: [...], total: 42 }

// lora-training
{ success: true, data: { jobs: [...] } }

// mcp-server
{ tools: [...] }
```

**Target (Standardized):**

```typescript
{
  data: [...],
  meta: {
    requestId: "req_abc123",
    version: "1.0.0",
    total: 42
  }
}
```

**Implementation Checklist:**

- [ ] Update all endpoints to use `success()` helper
- [ ] Add `meta.requestId` to all responses
- [ ] Add `meta.version` header
- [ ] Update documentation examples

#### 2.2 Implement Error Handling

**Current (Inconsistent):**

```typescript
// langgraph
{ error: "Workflow not found", id: "123" }

// lora-training
{ success: false, error: "Character not found" }

// mcp-server
{ jsonrpc: "2.0", error: { code: -32601, message: "Method not found" } }
```

**Target (Standardized):**

```typescript
{
  error: {
    code: "workflow_not_found",
    message: "Workflow with ID 'wf_123' not found",
    docs: "https://docs.superinstance.ai/api/errors/workflow-not-found",
    requestId: "req_abc123",
    details: { workflowId: "wf_123" }
  }
}
```

**Implementation Checklist:**

- [ ] Import error classes from `@superinstance/api-common`
- [ ] Map internal errors to standard error codes
- [ ] Add documentation links for each error
- [ ] Include request ID in all errors

#### 2.3 Add Rate Limit Headers

**Current:** Only 6/17 workers implement rate limit headers

**Target:** All workers return:

```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1704960600
```

**Implementation Checklist:**

- [ ] Add rate limiting middleware
- [ ] Configure per-endpoint limits
- [ ] Add rate limit headers to responses
- [ ] Document rate limits in OpenAPI specs

#### 2.4 Create OpenAPI Specifications

**Current:** Only 3/17 workers have OpenAPI specs

**Target:** All priority workers have complete OpenAPI 3.1 specs

**Implementation Checklist:**

- [ ] Generate OpenAPI spec from existing endpoints
- [ ] Add descriptions and examples
- [ ] Include error response schemas
- [ ] Publish to `/openapi.yaml` endpoint

---

## Phase 3: Secondary Workers (Weeks 9-12)

### Objective

Standardize remaining workers.

### Remaining Workers

| Worker | Current Issues |
|--------|----------------|
| memory | Inconsistent naming (`/memory` vs `/memories`) |
| escalation | Missing error codes |
| training-collector | No pagination |
| godot-integration | WebSocket only, no REST |
| gamification | Incomplete documentation |
| bazaar-marketplace | Non-standard filters |
| semantic-memory | Missing rate limits |
| preference-learning | Non-standard response format |
| playtesting-agents | No HTTP endpoints |
| asset-audio | Incomplete OpenAPI spec |
| session | Missing version header |

### Standardization Tasks

Same as Phase 2, plus:

#### 3.1 Address Special Cases

**Playtesting Agents:**

- Currently: SDK/library only
- Add: REST API wrapper for job management

**Godot Integration:**

- Currently: WebSocket only
- Add: REST endpoints for non-real-time operations

**Asset Audio:**

- Complete OpenAPI specification
- Add missing endpoints (batch operations)

---

## Phase 4: Quality Assurance (Weeks 13-14)

### Objective

Validate standardization across all workers.

### QA Tasks

#### 4.1 Automated Testing

Create test suite that validates:

```typescript
// tests/api/standardization.test.ts
describe('API Standardization', () => {
  for (const worker of workers) {
    describe(worker.name, () => {
      it('returns standardized success response', async () => {
        const response = await worker.get('/test');
        expect(response.data).toBeDefined();
        expect(response.meta).toBeDefined();
        expect(response.meta.requestId).toMatch(/^req_/);
      });

      it('returns standardized error response', async () => {
        const response = await worker.get('/nonexistent');
        expect(response.error).toBeDefined();
        expect(response.error.code).toBeDefined();
        expect(response.error.message).toBeDefined();
      });

      it('includes rate limit headers', async () => {
        const response = await worker.get('/test');
        expect(response.headers['x-ratelimit-limit']).toBeDefined();
        expect(response.headers['x-ratelimit-remaining']).toBeDefined();
      });

      it('returns version header', async () => {
        const response = await worker.get('/test');
        expect(response.headers['api-version']).toBeDefined();
      });
    });
  }
});
```

#### 4.2 OpenAPI Validation

- Validate all specs against OpenAPI 3.1 schema
- Ensure specs match actual implementation
- Check for missing/incorrect documentation

#### 4.3 Documentation Review

- Verify all workers have complete README.md
- Check examples in documentation work
- Ensure error codes are documented

---

## Phase 5: Migration & Deprecation (Weeks 15-16)

### Objective

Smooth transition to standardized APIs.

### Migration Strategy

#### 5.1 Dual-Run Period

Run both old and new response formats for 30 days:

```
// Header-based toggle
Response: { data: {...}, meta: {...} }
X-API-Response-Format: standardized
X-API-Deprecated-Format: supported-until=2026-03-15
```

#### 5.2 Client Migration

Update example clients:

- TypeScript (`packages/api-client/`)
- Python (`examples/python/`)
- cURL scripts (`docs/api/examples/curl/`)

#### 5.3 Deprecation Notices

Add deprecation headers to old endpoints:

```
X-API-Deprecated: true
X-API-Sunset: 2026-04-15
X-API-Alternatives: /api/v2/
Link: <https://docs.superinstance.ai/api/migration/v1-to-v2>; rel="migration-guide"
```

---

## Progress Tracking

### Weekly Checkpoints

| Week | Milestone | Status |
|------|-----------|--------|
| 1 | `@superinstance/api-common` package created | |
| 2 | Error code registry complete | |
| 3 | OpenAPI template finalized | |
| 4 | Foundation phase complete | |
| 5 | langgraph worker standardized | |
| 6 | lora-training worker standardized | |
| 7 | mcp-server worker standardized | |
| 8 | session & character-context standardized | |
| 9-10 | Secondary workers batch 1 | |
| 11-12 | Secondary workers batch 2 | |
| 13 | Automated test suite complete | |
| 14 | OpenAPI specs validated | |
| 15 | Dual-run period starts | |
| 16 | Migration complete, old formats deprecated | |

### Success Metrics

| Metric | Target | Current |
|--------|--------|---------|
| OpenAPI specs coverage | 100% | 18% |
| Standardized response format | 100% | 47% |
| Standardized error codes | 100% | 29% |
| Rate limit headers | 100% | 35% |
| Version headers | 100% | 24% |

---

## Implementation Guidelines

### Worker-Specific Notes

#### LangGraph Worker

**Issues:**
- Response format: `{ workflows: [...], total: 42 }`
- Missing pagination for `/workflows`
- Inconsistent error format

**Changes Required:**
- Wrap responses in `{ data, meta }`
- Add cursor-based pagination to `/workflows`
- Standardize error responses

#### LoRA Training Worker

**Issues:**
- Already has good OpenAPI spec
- Missing `meta.requestId` in responses
- No rate limit headers

**Changes Required:**
- Add request ID generation
- Add rate limit middleware
- Include version header

#### MCP Server Worker

**Issues:**
- JSON-RPC 2.0 format conflicts with REST standards
- Different error response format
- No pagination support

**Changes Required:**
- Keep JSON-RPC for MCP protocol endpoints
- Apply standard REST format to `/api/*` endpoints
- Document protocol differences clearly

#### Preference Learning Worker

**Issues:**
- Non-standard base path: `/api/preference/*`
- Response format varies by endpoint

**Changes Required:**
- Consider moving to `/api/v1/preferences/*`
- Standardize all response formats

---

## Rollback Plan

If critical issues arise during standardization:

1. **Pause rollout** - Stop deploying to additional workers
2. **Assess impact** - Measure error rates, performance regression
3. **Quick fix** - Apply hotfix to common package
4. **Rollback if needed** - Revert to previous worker version

**Rollback Triggers:**

- Error rate increase > 1%
- P95 latency increase > 100ms
- Client integration failures > 0.5%

---

## References

- [API Design Principles](./API_DESIGN_PRINCIPLES.md)
- [API Versioning Strategy](./API_VERSIONING.md)
- [Error Codes Registry](./error-codes.md) - To be created
- [OpenAPI Templates](./templates/) - To be created

---

## Appendix: Quick Reference

### Standard Response Builder Usage

```typescript
import { success, error, list } from '@superinstance/api-common';

// Success response
return success({ id: 'char_123', name: 'Bot' });

// List response with pagination
return list(characters, { total: 42, hasMore: true });

// Error response
return error('resource_not_found', 'Character not found', {
  characterId: 'char_123'
});
```

### Standard Error Throwing

```typescript
import { ValidationError, NotFoundError } from '@superinstance/api-common';

// Validation error (400)
throw new ValidationError('characterId', 'Character ID is required');

// Not found (404)
throw new NotFoundError('Character', 'char_123');
```

### Middleware Setup

```typescript
import { auth, rateLimit, cors } from '@superinstance/api-common';

router.use(cors());
router.use(auth({ required: true }));
router.use(rateLimit({ limit: 100, window: 60 }));
```

---

**Document Version:** 1.0.0
**Last Updated:** 2026-01-11
**Maintained By:** SuperInstance.AI Platform Team
