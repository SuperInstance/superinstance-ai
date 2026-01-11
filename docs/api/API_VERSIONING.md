# SuperInstance.AI API Versioning Strategy

**Version:** 1.0.0
**Effective:** January 11, 2026
**Status:** Active

This document defines the API versioning strategy for all SuperInstance.AI backend workers and services.

---

## Table of Contents

- [Overview](#overview)
- [Versioning Approach](#versioning-approach)
- [Version Identification](#version-identification)
- [Backward Compatibility Policy](#backward-compatibility-policy)
- [Deprecation Timeline](#deprecation-timeline)
- [Breaking Changes](#breaking-changes)
- [Version Lifecycle](#version-lifecycle)
- [Implementation Guidelines](#implementation-guidelines)

---

## Overview

SuperInstance.AI uses **semantic versioning with URL-based versioning** for its worker APIs. This strategy ensures:

- Clear communication of changes to API consumers
- Backward compatibility guarantees
- Predictable deprecation timelines
- Easy migration paths

### Principles

1. **Stability:** Once released, APIs remain stable for at least 6 months
2. **Transparency:** All changes are documented in the changelog
3. **Gradual Migration:** Consumers have adequate time to migrate
4. **No Surprise Breaking Changes:** Breaking changes require version increments

---

## Versioning Approach

### URL-Based Versioning

All API versions are explicitly specified in the URL path:

```
https://<worker>.workers.superinstance.ai/api/v1/<endpoint>
https://<worker>.workers.superinstance.ai/api/v2/<endpoint>
```

**Examples:**
- `https://langgraph.workers.superinstance.ai/api/v1/workflows`
- `https://lora-training.workers.superinstance.ai/api/v2/training/jobs`

### Semantic Versioning

We use **Semantic Versioning 2.0.0** for all APIs:

```
MAJOR.MINOR.PATCH
```

| Component | Description | Example |
|-----------|-------------|---------|
| MAJOR | Breaking changes | 2.0.0 |
| MINOR | New features, backward compatible | 1.1.0 |
| PATCH | Bug fixes, backward compatible | 1.0.1 |

### Version Per Worker

Each worker maintains its own version:

| Worker | Current Version | Base Path |
|--------|----------------|-----------|
| langgraph | 1.0.0 | `/api/v1` |
| lora-training | 1.0.0 | `/api/v1` |
| character-context | 1.0.0 | `/api/v1` |
| semantic-memory | 1.0.0 | `/api/v1` |
| preference-learning | 1.0.0 | `/api/preference` |
| playtesting-agents | 1.0.0 | N/A (SDK) |
| mcp-server | 1.0.0 | `/mcp`, `/ide`, `/api` |
| asset-audio | 1.0.0 | `/api/v1` |

---

## Version Identification

### Response Headers

All API responses include version information:

```
API-Version: 1.0.0
API-Stability: stable
```

### Service Info Endpoint

Each worker provides version information at its root:

```bash
GET https://langgraph.workers.superinstance.ai/

Response:
{
  "service": "langgraph-worker",
  "version": "1.0.0",
  "status": "healthy",
  "timestamp": 1234567890
}
```

### Deprecated Version Warning

When a version is deprecated, responses include:

```
API-Version: 1.0.0
API-Stability: deprecated
API-Sunset: 2026-07-01
API-Alternatives: /api/v2/
```

---

## Backward Compatibility Policy

### What Is Backward Compatible?

**Changes that ARE backward compatible:**
- Adding new optional query parameters
- Adding new optional request body fields
- Adding new response fields
- Adding new headers
- Fixing bugs without changing behavior
- Improving performance
- Adding new endpoints

**Changes that ARE NOT backward compatible:**
- Removing or renaming endpoints
- Removing or renaming request parameters
- Removing or renaming response fields
- Changing data types
- Changing validation rules
- Changing authentication requirements
- Changing error codes

### Guarantees

| Commitment | Duration |
|------------|----------|
| API Stability | 6 months minimum |
| Deprecation Notice | 90 days minimum |
| Breaking Change Notice | 90 days minimum |
| Security Patch Support | Until version sunset |

---

## Deprecation Timeline

### Deprecation Stages

```
Announced (Day 0)
       |
       v
Warning Period (Days 1-60) - Header warnings on all requests
       |
       v
Deprecation (Day 61) - No new features, bug fixes only
       |
       v
Sunset (Day 180+) - Endpoint may be discontinued
```

### Timeline Diagram

```
|---- 90 Days Notice ----|---- 60 Days Warning ----|---- 30 Days Final ----|
                         |                        |                       |
                    Announcement              Deprecation              Sunset
```

### Example

| Date | Stage | Action |
|------|-------|--------|
| 2026-01-11 | Announcement | `/api/v1/workflows` marked for deprecation |
| 2026-01-11 - 2026-03-10 | Warning Period | Response headers include deprecation warning |
| 2026-03-11 | Deprecation | No new features, bug fixes only |
| 2026-07-10 | Sunset | `/api/v1/workflows` may be discontinued |

---

## Breaking Changes

### When to Increment Major Version

Increment the MAJOR version when:

1. **Removing or renaming endpoints**
   - Old: `GET /api/v1/workflows`
   - New: `GET /api/v2/workflow-definitions`

2. **Changing request structure**
   - Old: `{ "character_id": "..." }`
   - New: `{ "characterId": "..." }`

3. **Changing response structure**
   - Old: `{ "workflow_id": "..." }`
   - New: `{ "workflow": { "id": "..." } }`

4. **Changing authentication**
   - Old: API Key
   - New: OAuth 2.0

### Migration Path

When introducing a breaking change:

1. **Introduce new field alongside old field** (MINOR version)
   ```json
   {
     "character_id": "...",  // Old (deprecated)
     "characterId": "..."     // New (recommended)
   }
   ```

2. **Announce deprecation of old field** (90 days notice)

3. **Remove old field in next MAJOR version**

---

## Version Lifecycle

### Version States

| State | Description | Actions Allowed |
|-------|-------------|-----------------|
| **Development** | Pre-release | No guarantees |
| **Stable** | Production-ready | Full support |
| **Deprecated** | Superseded by newer version | Bug fixes only |
| **Sunset** | End of life | No support |

### Support Matrix

| Version | Status | Supported Until | Migration To |
|---------|--------|-----------------|--------------|
| 1.0.0 | Stable | 2026-07-11 | N/A |
| 2.0.0 | Future | TBD | N/A |

---

## Implementation Guidelines

### For API Developers

#### 1. Version Your Endpoints

```typescript
// ✅ Good - Explicit version
router.get('/api/v1/workflows', handleGetWorkflows)

// ❌ Bad - Unversioned
router.get('/api/workflows', handleGetWorkflows)
```

#### 2. Return Version Headers

```typescript
function jsonResponse(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: {
      'Content-Type': 'application/json',
      'API-Version': '1.0.0',
      'API-Stability': 'stable',
    },
  });
}
```

#### 3. Document Breaking Changes

```typescript
/**
 * GET /api/v2/workflows
 *
 * @breaking Changes from v1:
 * - `character_id` renamed to `characterId`
 * - `phase` query parameter now required
 * - Response format changed to include `metadata`
 */
```

#### 4. Support Multiple Versions

```typescript
// v1 endpoint (deprecated)
router.get('/api/v1/workflows', handleGetWorkflowsV1)

// v2 endpoint (current)
router.get('/api/v2/workflows', handleGetWorkflowsV2)
```

### For API Consumers

#### 1. Pin Your API Version

```typescript
// ✅ Good - Explicit version
const API_BASE = 'https://langgraph.workers.superinstance.ai/api/v1'

// ❌ Bad - Relies on default (may change)
const API_BASE = 'https://langgraph.workers.superinstance.ai/api'
```

#### 2. Handle Version Headers

```typescript
const response = await fetch(url)
const apiVersion = response.headers.get('API-Version')
const apiStability = response.headers.get('API-Stability')

if (apiStability === 'deprecated') {
  console.warn('API version deprecated. Migration required.')
}
```

#### 3. Watch for Deprecation Notices

```typescript
const sunset = response.headers.get('API-Sunset')
if (sunset) {
  console.warn(`API will be sunset on ${new Date(sunset).toISOString()}`)
}
```

---

## Version Bump Examples

### Patch Release (1.0.0 -> 1.0.1)

**Changes:**
- Fixed bug in workflow execution status calculation
- Fixed memory leak in long-running workflows

**Action:** No migration needed

### Minor Release (1.0.0 -> 1.1.0)

**Changes:**
- Added optional `priority` parameter to workflow creation
- Added `progress` field to execution responses
- Added `/api/v1/workflows/templates` endpoint

**Action:** Optional adoption of new features

### Major Release (1.0.0 -> 2.0.0)

**Changes:**
- Renamed `character_id` to `characterId` (breaking)
- Changed response format for workflow definitions (breaking)
- Removed deprecated `/api/v1/workflows/execute-simple` endpoint (breaking)

**Action:** Required migration to v2 endpoints

---

## Rollout Strategy

### Blue-Green Deployment

New versions are deployed using blue-green deployment:

1. Deploy new version alongside old version
2. Route test traffic to new version
3. Monitor for issues
4. Gradually shift traffic
5. Old version remains available for grace period

### Feature Flags

Use feature flags for gradual rollout:

```typescript
const USE_V2_ENDPOINTS = env.FEATURE_FLAG_V2_ENDPOINTS === 'true'

if (USE_V2_ENDPOINTS) {
  return handleGetWorkflowsV2(request)
} else {
  return handleGetWorkflowsV1(request)
}
```

---

## Migration Guides

When breaking changes are introduced, a migration guide will be provided:

```
docs/api/migration/v1-to-v2.md
```

Migration guides include:
- Side-by-side comparison of old and new endpoints
- Code examples for migration
- Expected behavior changes
- Testing recommendations

---

## References

- [API Changelog](./API_CHANGELOG.md)
- [OpenAPI Specifications](./openapi/)
- [Testing Guide](./testing-guide.md)

---

**Document Version:** 1.0.0
**Last Updated:** 2026-01-11
**Maintained By:** SuperInstance.AI Platform Team
