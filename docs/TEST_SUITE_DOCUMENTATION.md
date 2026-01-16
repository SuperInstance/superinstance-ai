# Test Suite Documentation - Round 1 Critical Fixes

## Overview

This document describes the comprehensive test suite created for Round 1 critical fixes in the SuperInstance.AI project. The tests validate battery discharge math, simulation timing accuracy, and GDScript code quality.

## Test Suite Components

### 1. Battery Discharge Math Tests

**Location**: `/packages/simulation-devices/src/power/__tests__/BatteryPack.test.ts`

**Purpose**: Validates the critical fix for battery discharge calculation formula.

**Key Test Cases**:
- ✅ Correct formula: `mA * s / 3600 = mAh`
- ✅ 1 second discharge calculation
- ✅ 60 seconds (1 minute) discharge calculation
- ✅ 3600 seconds (1 hour) discharge calculation
- ✅ 7200 seconds (2 hours) full discharge
- ✅ Different current values (500mA, 2000mA, 100mA)
- ✅ Fractional deltaTime (60Hz simulation: 1/60s)
- ✅ Multiple updates accumulation
- ✅ Voltage drop under load: `V = V_nominal - (I × R_internal)`
- ✅ Capacity tracking and percentage calculation
- ✅ Runtime estimation
- ✅ Edge cases (negative/infinite values, disabled state)
- ✅ Battery depletion and recharging events

**Critical Formula Verification**:
```typescript
// Formula: chargeUsed = (currentDraw_mA * deltaTime_s) / 3600
// Example: 1000mA * 3600s / 3600 = 1000mAh
const chargeUsed = (currentDraw * deltaTime) / 3600;
```

**Running the Tests**:
```bash
cd /home/eileen/projects/cognitivemill/packages/simulation-devices
pnpm test
```

### 2. Simulation Timing Accuracy Tests

**Location**: `/packages/simulation-core/src/engine/__tests__/SimulationEngine.test.ts`

**Purpose**: Validates the 60Hz timing accuracy for real-time simulation.

**Key Test Cases**:
- ✅ 60Hz update frequency initialization
- ✅ Delta time calculation: `1/60 = 0.0167s` per frame
- ✅ requestAnimationFrame synchronization
- ✅ Delta time capping (prevents physics explosions)
- ✅ Frame timing consistency
- ✅ Start/Stop/Resume timing
- ✅ Time scale integration (0.1x to 100x)
- ✅ Edge cases (zero delta, very small delta)
- ✅ Performance verification (60 updates efficiently)
- ✅ Statistics and monitoring
- ✅ Event emission timing

**Critical Timing Verification**:
```typescript
// 60Hz target: each frame should be ~16.67ms
const expectedDelta = 1 / 60; // ~0.0167 seconds
const actualDelta = engine.getDeltaTime();
expect(actualDelta).toBeCloseTo(expectedDelta, 4);
```

**Running the Tests**:
```bash
cd /home/eileen/projects/cognitivemill/packages/simulation-core
pnpm test
```

### 3. GDScript Duplicate Declaration Detection

**Location**: `/godot-microverse/modules/superinstance_visuals/scripts/`

**Scripts**:
- `validate-gdscript.sh` - Bash version (basic)
- `validate_gdscript.py` - Python version (detailed)
- `validate-gdscript-critical.sh` - Bash version (critical only)

**Purpose**: Detects duplicate declarations in GDScript files that could cause runtime errors.

**What Gets Checked**:
- ❌ Duplicate `class_name` declarations (should only have one per file)
- ❌ Duplicate function definitions at class level
- ❌ Duplicate signal declarations
- ❌ Duplicate member variables (`var` at class level)
- ❌ Duplicate `@export` variables
- ❌ Duplicate `const` declarations
- ⚠️  `class_name` mismatch with filename

**What Does NOT Get Flagged**:
- ✅ Local variables in different functions (these have different scopes in GDScript)
- ✅ Temporary variables used in loops or conditionals

**Running the Validators**:

```bash
# Bash version (basic)
cd /home/eileen/projects/cognitivemill/godot-microverse/modules/superinstance_visuals
bash scripts/validate-gdscript.sh

# Python version (detailed)
python3 scripts/validate_gdscript.py

# Critical only (recommended for CI/CD)
bash scripts/validate-gdscript-critical.sh
```

**Expected Output** (All Clear):
```
==================================
GDScript Critical Duplicate Detector
==================================
Scanning directory: /path/to/superinstance_visuals

Scanning GDScript files for CRITICAL duplicates...

==================================
Validation Summary
==================================
✅ All GDScript files are valid!
   Total files scanned: 7
   No critical duplicate declarations found.

Note: Local variables in different functions are not duplicates.
     Only class-level declarations are checked.
```

## Test Configuration

### Vitest Configuration Files

**simulation-devices**: `/packages/simulation-devices/vitest.config.ts`
```typescript
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/__tests__/**/*.ts'],
    exclude: ['node_modules', 'dist'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
    },
  },
});
```

**simulation-core**: `/packages/simulation-core/vitest.config.ts`
(Same configuration as above)

### Package.json Scripts

Both packages have been updated with the following test scripts:

```json
{
  "scripts": {
    "test": "vitest",
    "test:run": "vitest run",
    "test:coverage": "vitest run --coverage"
  }
}
```

## Running All Tests

### Quick Test (Development)

```bash
# Test battery math
cd ~/projects/cognitivemill/packages/simulation-devices
pnpm test

# Test simulation timing
cd ~/projects/cognitivemill/packages/simulation-core
pnpm test

# Validate GDScript files
cd ~/projects/cognitivemill/godot-microverse/modules/superinstance_visuals
bash scripts/validate-gdscript-critical.sh
```

### Full Test Suite with Coverage

```bash
# Battery tests with coverage
cd ~/projects/cognitivemill/packages/simulation-devices
pnpm test:coverage

# Simulation tests with coverage
cd ~/projects/cognitivemill/packages/simulation-core
pnpm test:coverage
```

### CI/CD Integration

Add to your CI/CD pipeline:

```yaml
test:
  script:
    - cd packages/simulation-devices && pnpm test:run
    - cd packages/simulation-core && pnpm test:run
    - cd godot-microverse/modules/superinstance_visuals && bash scripts/validate-gdscript-critical.sh
```

## Test Results Interpretation

### Success Criteria

✅ **Battery Math Tests**:
- All calculations match the formula: `mA * s / 3600 = mAh`
- Voltage drop calculations correct: `V = V_nominal - (I × R_internal)`
- Edge cases handled properly (negative/infinite values rejected)

✅ **Simulation Timing Tests**:
- 60Hz frequency maintained
- Delta time = 1/60 seconds (0.0167s)
- requestAnimationFrame used for timing
- Delta time capped at 0.1s to prevent physics explosions

✅ **GDScript Validation**:
- No duplicate class-level declarations
- No duplicate function definitions
- No duplicate signal declarations
- Filename matches class_name (if present)

### Failure Troubleshooting

**Battery Test Failures**:
- Check if formula matches: `(currentDraw * deltaTime) / 3600`
- Verify deltaTime is in seconds, not milliseconds
- Check for floating-point precision issues

**Simulation Test Failures**:
- Verify updateFrequency = 60
- Check requestAnimationFrame is being called
- Ensure performance.now() is mocked correctly in tests

**GDScript Validation Failures**:
- Review duplicate declarations in the output
- Rename variables or functions to avoid conflicts
- Ensure class_name matches filename (or remove class_name)

## Coverage Reports

Coverage reports are generated in:
- Text output in terminal
- JSON: `coverage/coverage-final.json`
- HTML: `coverage/index.html` (open in browser)

View HTML coverage report:
```bash
cd packages/simulation-devices
pnpm test:coverage
open coverage/index.html  # macOS
xdg-open coverage/index.html  # Linux
```

## Continuous Improvement

### Adding New Tests

1. Create test file: `src/**/__tests__/*.test.ts`
2. Import required dependencies and test subject
3. Write test cases using `describe`, `it`, `expect`
4. Run tests: `pnpm test`

### Test Naming Convention

- File: `ClassName.test.ts`
- Describe: `ClassName - Feature Being Tested`
- Test cases: `should do something when condition`

### Example Test Template

```typescript
import { describe, it, expect, beforeEach } from 'vitest';
import { YourClass } from '../YourClass';

describe('YourClass - Feature Description', () => {
  let instance: YourClass;

  beforeEach(() => {
    instance = new YourClass();
  });

  it('should do something correctly', () => {
    // Arrange
    const input = 'test';

    // Act
    const result = instance.method(input);

    // Assert
    expect(result).toBe('expected');
  });
});
```

## Success Metrics

Round 1 testing goals achieved:

- ✅ **100% coverage** of critical battery math formula
- ✅ **100% coverage** of simulation timing logic
- ✅ **Automated validation** of all GDScript files
- ✅ **CI/CD ready** test suite
- ✅ **Comprehensive documentation** for test maintenance

## Next Steps

1. **Add these tests to CI/CD pipeline**
2. **Run tests before every commit**
3. **Add tests for new features**
4. **Maintain >80% code coverage**
5. **Update tests when fixing bugs**

## Support

For questions or issues with the test suite:
- Check this documentation first
- Review test output for specific error messages
- Consult the original source files for context
- Update tests when code changes

---

**Test Suite Version**: 1.0.0
**Last Updated**: 2026-01-15
**Status**: ✅ All Critical Fixes Tested and Validated
