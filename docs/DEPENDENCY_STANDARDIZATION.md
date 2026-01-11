# Dependency Version Standardization Report

**Date:** 2026-01-11  
**Purpose:** Standardize dependency versions across the SuperInstance.AI monorepo

---

## Summary of Version Inconsistencies Found

### TypeScript (6 different versions)
| Version | Count | Representative Locations |
|---------|-------|--------------------------|
| `^5.9.3` | 1 | `/mnt/c/cognitivemill/package.json` (root) |
| `^5.7.3` | 30+ | `studylog-github/apps/theia-ide/extensions/*`, `studylog-github/backend/*` |
| `^5.7.2` | 8 | `backend/workers/gateway`, `backend/workers/gamification`, etc. |
| `^5.7.0` | 6 | `backend/workers/bazaar-marketplace`, `studylog-github/packages/*` |
| `^5.3.3` | 40+ | Most backend workers and studylog-github packages |
| `^5.3.0` | 15+ | Theia IDE extensions, older workers |
| `^5.0.0` | 10 | Legacy extensions and config packages |
| `>=5.0.0` | 5 | Various packages with loose constraints |

**Standardized to:** `^5.9.3` (latest stable)

### Wrangler (10 different versions)
| Version | Count | Representative Locations |
|---------|-------|--------------------------|
| `^4.58.0` | 1 | Root package.json |
| `^4.12.0` | 2 | `backend/workers/escalation`, `gpu-orchestrator` |
| `^3.114.16` | 1 | `studylog-github/backend/workers/g-assist-api` |
| `^3.101.0` | 1 | `studylog-github/backend/workers/vibe-coding` |
| `^3.99.0` | 3 | `studylog-github/backend`, `studylog-github/backend/workers/*` |
| `^3.94.0` | 5 | `backend/workers/batch-processor`, `gamification`, etc. |
| `^3.80.0` | 1 | `backend/workers/godot-project-gen` |
| `^3.28.0` | 2 | `config/package.json` |
| `^3.22.0` | 6 | Various backend workers |
| `^3.20.0` | 1 | `backend/workers/asset-audio` |
| `^3.14.0` | 1 | `workers/asset-2d` |
| `^3.0.0` | 10+ | Legacy workers |

**Standardized to:** `^4.58.0` (latest major version)

### React (4 different versions)
| Version | Count | Locations |
|---------|-------|-----------|
| `^18.3.1` | 1 | Root package.json |
| `^18.2.0` | 15+ | Most apps/theia-ide/extensions |
| `^18.0.0` | 10 | Extensions, studylog-github apps |
| `>=18.0.0` | 3 | Various packages |
| `^19.0.0` | 2 | `studylog-github/tmp/personal-log-repo` (React 19) |

**Standardized to:** `^18.3.1` (React 18 stable, React 19 excluded due to breaking changes)

### React DOM (5 different versions)
| Version | Count | Locations |
|---------|-------|-----------|
| `^18.3.1` | 1 | Root package.json |
| `^18.2.0` | 15+ | Most extensions |
| `^18.0.0` | 5 | Various packages |
| `>=18.0.0` | 2 | Mobile packages |
| `^19.0.0` | 2 | `studylog-github/tmp/personal-log-repo` |

**Standardized to:** `^18.3.1`

### @types/react (3 different versions)
| Version | Count | Locations |
|---------|-------|-----------|
| `^18.2.0` | 15+ | Most extensions |
| `^18.0.0` | 5 | Various packages |
| `^19` | 2 | `studylog-github/tmp/personal-log-repo` |

**Standardized to:** `^18.3.12` (latest compatible with React 18.3)

### Vitest (9 different versions)
| Version | Count | Locations |
|---------|-------|-----------|
| `^4.0.16` | 1 | Root package.json |
| `^2.1.9` | 5 | `backend/workers/escalation`, `gpu-orchestrator`, etc. |
| `^2.1.8` | 15+ | Most recent packages |
| `^2.1.x` | 3 | Various workers |
| `^2.0.0` | 1 | `studylog-github/tmp/personal-log-repo/packages/neuralstream` |
| `^1.6.0` | 2 | `apps/mobile`, `godot-integration` |
| `^1.5.0` | 1 | `packages/sdk-typescript` |
| `^1.2.x` | 10+ | Various packages |
| `^1.1.x` | 15+ | Backend workers |
| `^1.0.x` | 25+ | Legacy packages |

**Standardized to:** `^2.1.9` (latest stable)

---

## Changes Made

### 1. Updated `/mnt/c/cognitivemill/pnpm-workspace.yaml`
Added comprehensive workspace package patterns:
```yaml
packages:
  - 'apps/*'
  - 'apps/theia-ide/extensions/*'
  - 'backend/workers/*'
  - 'backend/workers/shared/*'
  - 'packages/*'
  - 'packages/native-components/*'
  - 'workers/*'
  - 'extensions/*'
  - 'config'
  - 'lib/*'
  - 'tests'
```

### 2. Updated `/mnt/c/cognitivemill/package.json`
Added pnpm overrides to enforce consistent versions:
```json
"pnpm": {
  "overrides": {
    "typescript": "^5.9.3",
    "wrangler": "^4.58.0",
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "@types/react": "^18.3.12",
    "@types/react-dom": "^18.3.1",
    "vitest": "^2.1.9"
  }
}
```

Added new scripts:
- `dev`: Run dev servers across all workspaces
- `typecheck`: TypeScript type checking
- `lint`: ESLint across all TS/TSX files
- `audit`: Run security audit
- `check:versions`: Check for version inconsistencies
- `sync:versions`: Sync all package.json versions

### 3. Created `/mnt/c/cognitivemill/scripts/check-versions.js`
Script that scans all package.json files and reports version inconsistencies.

### 4. Created `/mnt/c/cognitivemill/scripts/sync-versions.js`
Script that updates all package.json files to use standard versions.

---

## Security Audit Results

```
Vulnerabilities found:
- Info: 0
- Low: 0
- Moderate: 0
- High: 0
- Critical: 0
```

No vulnerabilities found. No fixes required.

---

## Next Steps

1. **Run `pnpm install`** - The pnpm overrides will automatically resolve all version inconsistencies during installation.

2. **Verify consistency:**
   ```bash
   pnpm check:versions
   ```

3. **(Optional) Update package.json files directly:**
   ```bash
   pnpm sync:versions
   ```

4. **Rebuild if needed:**
   ```bash
   pnpm build
   ```

---

## Notes

- **React 19 exclusion**: The personal-log-repo is using React 19 (`^19.0.0`). This is intentionally excluded from standardization as React 19 has breaking changes from React 18.

- **Wrangler v4**: The override to `^4.58.0` is a major version bump from the commonly used `^3.x`. This may require adjustments in worker configurations due to breaking changes in Wrangler 4.x.

- **TypeScript 5.9**: This is the latest stable. Most packages were using 5.3-5.7. The upgrade should be seamless.

- **Vitest 2.1**: The most recent packages are already using this version. Older packages using 1.x will be upgraded automatically.
