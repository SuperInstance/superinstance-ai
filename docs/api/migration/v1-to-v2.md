# API Migration Guide: v1 to v2 (Future)

**Status:** Draft - For Future Use
**Target Audience:** API Consumers
**Last Updated:** 2026-01-11

> **Note:** This is a template migration guide for future use. All current APIs are at v1.0.0 with no breaking changes planned. This guide will be populated when v2.0.0 endpoints are introduced.

---

## Overview

This guide helps you migrate from SuperInstance.AI API v1 to v2.

### What's Changing

| Category | Change | Impact |
|----------|--------|--------|
| TBD | TBD | TBD |

### Migration Timeline

| Milestone | Date |
|-----------|------|
| v2 Announcement | TBD |
| v1 Deprecation Begins | TBD |
| v1 Sunset | TBD |

---

## Breaking Changes

*(To be populated when v2 is announced)*

---

## Migration Steps

### Step 1: Update Base URLs

```typescript
// Before (v1)
const BASE_URL = 'https://langgraph.workers.superinstance.ai/api/v1'

// After (v2)
const BASE_URL = 'https://langgraph.workers.superinstance.ai/api/v2'
```

### Step 2: Update Request Parameters

*(Examples to be added)*

### Step 3: Update Response Handling

*(Examples to be added)*

---

## Code Examples

### Example: Creating a Workflow

#### v1 Request

```typescript
const response = await fetch('https://langgraph.workers.superinstance.ai/api/v1/workflows', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${API_KEY}`
  },
  body: JSON.stringify({
    // v1 parameters
  })
})
```

#### v2 Request

```typescript
const response = await fetch('https://langgraph.workers.superinstance.ai/api/v2/workflows', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${API_KEY}`
  },
  body: JSON.stringify({
    // v2 parameters
  })
})
```

---

## Testing Your Migration

### 1. Use the Test Environment

Before migrating production traffic, test against the staging environment:

```bash
export API_BASE=https://langgraph-staging.workers.superinstance.ai/api/v2
npm test
```

### 2. Run the Migration Test Suite

```bash
# Run all tests
npm run test:migration

# Run specific worker tests
npm run test:langgraph
npm run test:lora-training
```

### 3. Validate Against OpenAPI Spec

```bash
# Validate requests against v2 OpenAPI spec
npm run validate:openapi -- --spec openapi/v2.yaml
```

---

## Rollback Plan

If issues arise during migration:

1. **Immediate Rollback:** Switch back to v1 endpoints
2. **Report Issues:** Open GitHub issue with details
3. **Patch Release:** Watch for patch releases

### Rollback Code

```typescript
// Feature flag for quick rollback
const USE_V2_API = process.env.USE_V2_API === 'true'

const BASE_URL = USE_V2_API
  ? 'https://langgraph.workers.superinstance.ai/api/v2'
  : 'https://langgraph.workers.superinstance.ai/api/v1'
```

---

## Getting Help

### Resources

- [API Changelog](../API_CHANGELOG.md)
- [Versioning Strategy](../API_VERSIONING.md)
- [OpenAPI Specifications](../openapi/)

### Support

- **Documentation:** https://docs.superinstance.ai
- **GitHub Issues:** https://github.com/SuperInstance/api/issues
- **Discord:** https://discord.gg/superinstance

---

## Checklist

Use this checklist to ensure complete migration:

- [ ] Update base URLs to v2
- [ ] Update request parameters
- [ ] Update response handling
- [ ] Update authentication (if changed)
- [ ] Test in staging environment
- [ ] Run migration test suite
- [ ] Monitor error rates
- [ ] Update API documentation
- [ ] Train team on v2 changes
- [ ] Plan rollback procedure

---

**Document Version:** 1.0.0 (Draft)
**For:** Future v1 to v2 Migration
**Maintained By:** SuperInstance.AI Platform Team
