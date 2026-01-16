# Input Validation Rules - Reference Guide

**Purpose**: Quick reference for all validation rules implemented in the Godot integration system.

---

## Property Validation Schemas

### String Properties

| Property | Min Length | Max Length | Pattern | Description |
|----------|------------|------------|---------|-------------|
| `name` | 1 | 256 | `/^[a-zA-Z0-9_\-\s]+$/` | Display names |
| `component_type` | 1 | 100 | `/^[a-zA-Z0-9_]+$/` | Component type identifiers |
| `component_id` | 1 | 100 | `/^[a-zA-Z0-9_\-]+$/` | Component IDs |
| `pin_name` | 1 | 100 | `/^[a-zA-Z0-9_]+$/` | Pin names |
| `wire_id` | 1 | 100 | `/^[a-zA-Z0-9_\-]+$/` | Wire IDs |
| `scene_path` | 1 | 512 | `/^[a-zA-Z0-9_\-\/\.]+\.tscn$/` | Scene file paths |

### Numeric Properties

| Property | Min | Max | Unit | Description |
|----------|-----|-----|------|-------------|
| `voltage` | -1000 | 1000 | Volts | Voltage levels |
| `current` | -100 | 100 | Amps | Current flow |
| `temperature` | -273.15 | 1000 | Celsius | Temperature |
| `frequency` | 0 | 10000000 | Hz | Frequency |
| `duty_cycle` | 0 | 100 | Percent | PWM duty cycle |
| `position` | -1000000 | 1000000 | Units | Position values |
| `velocity` | -1000000 | 1000000 | Units/s | Velocity values |
| `angle` | -360 | 360 | Degrees | Angle/rotation |
| `resistance` | 0 | 1000000 | Ohms | Electrical resistance |
| `capacitance` | 0 | 1000000 | Farads | Capacitance |
| `inductance` | 0 | 1000000 | Henrys | Inductance |

### Boolean Properties

- `enabled`: On/off state
- `active`: Active/inactive state
- `visible`: Visibility state
- `readonly`: Read-only flag

### Array Properties

| Property | Min Length | Max Length | Element Type | Description |
|----------|------------|------------|--------------|-------------|
| `pins` | 0 | 100 | Object | Pin collections |
| `components` | 0 | 1000 | Object | Component lists |

---

## Sanitization Rules

### String Sanitization

1. **Null Bytes**: All `\x00` characters removed
2. **Control Characters**: Most control characters removed (except `\t`, `\n`, `\r`)
3. **Trim**: Leading/trailing whitespace removed
4. **Truncation**: Strings truncated to maxLength if exceeded
5. **Pattern Validation**: Validated against RegExp pattern if schema provided

**Examples**:
```typescript
Input: "test\x00string"
Output: "teststring"

Input: "  hello world  "
Output: "hello world"

Input: "a".repeat(1000) // with maxLength=100
Output: "aaa...aaa" (100 characters)
```

### Number Sanitization

1. **Type Coercion**: Strings converted to numbers safely
2. **NaN Handling**: Invalid numbers return 0
3. **Range Clamping**: Values clamped to [min, max]
4. **Non-Numeric Characters**: Removed from strings before parsing

**Examples**:
```typescript
Input: "42.5"
Output: 42.5

Input: 500 // with min=0, max=100
Output: 100

Input: NaN
Output: 0

Input: "abc"
Output: 0
```

### Boolean Sanitization

1. **Type Coercion**: Converts various types to boolean
2. **String Values**: `"true"`, `"1"`, `"yes"` → `true`
3. **Number Values**: `0` → `false`, non-zero → `true`

**Examples**:
```typescript
Input: "true"
Output: true

Input: "false"
Output: false

Input: "1"
Output: true

Input: 0
Output: false

Input: 5
Output: true
```

---

## Path Validation Rules

### General Path Rules

1. **No Absolute Paths**: All paths must be relative
2. **No Path Traversal**: `..` sequences blocked
3. **Invalid Characters**: `< > : " | ? *` blocked
4. **Project Root**: Resolved paths must stay within project root
5. **Case Sensitivity**: Preserved (Linux) or normalized (Windows)

### File Extension Whitelist

| Extension | Type | Description |
|-----------|------|-------------|
| `.gd` | Script | GDScript files |
| `.tscn` | Scene | Scene files |
| `.tres` | Resource | Resource files |
| `.gdshader` | Shader | Shader files |
| `.glsl` | Shader | GLSL shader files |

### Path Validation Examples

**Valid Paths**:
```typescript
"res://scenes/level1.tscn"          // Valid
"user://data/savegame.json"         // Valid (if in project)
"scripts/player.gd"                 // Valid
"shaders/water.gdshader"            // Valid
```

**Invalid Paths**:
```typescript
"../../../etc/passwd"               // Path traversal
"/absolute/path/to/file.gd"         // Absolute path
"scripts/file.exe"                  // Invalid extension
"scripts/..\../external/file.gd"    // Path traversal
"scripts\x00hidden.gd"              // Null byte
```

---

## Message Validation Rules

### Message Size Limits

| Property | Limit | Description |
|----------|-------|-------------|
| Total Message Size | 10 MB | Maximum message size |
| Object Depth | 10 levels | Maximum nesting depth |
| Properties per Object | 1000 | Maximum property count |
| Array Size | 10,000 elements | Maximum array length |

### Message Type Validation

All messages must have a valid `type` field from the `BridgeMessageType` enum:

**Valid Types**:
- `handshake`
- `simulation_tick`
- `component_added`
- `component_updated`
- `component_removed`
- `wire_connected`
- `wire_disconnected`
- `simulation_state`
- `update_request`
- `add_component`
- `remove_component`
- `connect_wire`
- `disconnect_wire`
- `set_property`
- `start_simulation`
- `pause_simulation`
- `stop_simulation`
- `reset_simulation`
- `hot_reload`
- `error`

### Property Whitelist per Message Type

Each message type has an allowed property list. Properties not in the whitelist are rejected.

**Example**:
```typescript
// SET_PROPERTY message allows only these properties:
['type', 'component_id', 'property_name', 'value']

// Any other property will be rejected:
{
  type: 'set_property',
  component_id: 'arduino-1',
  property_name: 'voltage',
  value: 5.0,
  extra_prop: 'blocked'  // ❌ Rejected
}
```

---

## WebSocket Message Handler Validation

### Per-Handler Validation

| Handler | Validated Fields | Validation Rules |
|---------|-----------------|------------------|
| `handleAddComponent` | `component_type`, `component_id`, `properties` | Type check, ID format, property sanitization |
| `handleRemoveComponent` | `component_id` | Required, ID format |
| `handleConnectWire` | `from_component`, `from_pin`, `to_component`, `to_pin` | All required, ID/pin format |
| `handleDisconnectWire` | `wire_id` | Required, ID format |
| `handleSetProperty` | `component_id`, `property_name`, `value` | All required, ID format, schema validation |
| `handleHotReload` | `scene_path` | Optional, scene path format |

---

## Security Validation Rules

### Prototype Pollution Prevention

**Blocked Properties**:
```typescript
['__proto__', 'constructor', 'prototype', '__defineGetter__',
 '__defineSetter__', '__lookupGetter__', '__lookupSetter__',
 'toString', 'valueOf', 'hasOwnProperty', 'isPrototypeOf',
 'propertyIsEnumerable']
```

### Injection Attack Prevention

**Control Characters Removed**:
- Null bytes: `\x00`
- Control characters: `\x01-\x08`, `\x0B-\x0C`, `\x0E-\x1F`, `\x7F`
- **Allowed**: `\t` (tab), `\n` (newline), `\r` (carriage return)

### DoS Prevention

| Resource | Limit | Protection |
|----------|-------|------------|
| Message size | 10 MB | Prevents memory exhaustion |
| Object depth | 10 levels | Prevents stack overflow |
| Property count | 1000 | Prevents CPU exhaustion |
| Array size | 10,000 | Prevents memory exhaustion |
| Path count | 1000 | Prevents file system exhaustion |

---

## Error Messages

### Validation Error Format

All validation errors follow this format:
```typescript
{
  valid: false,
  error: "Human-readable error message"
}
```

### Common Error Messages

| Error | Cause | Example |
|-------|-------|---------|
| "Property 'X' must be at most N characters" | String too long | Property exceeds maxLength |
| "Property 'X' must be at least N characters" | String too short | Property below minLength |
| "Property 'X' contains invalid characters" | Pattern mismatch | Invalid characters in string |
| "Property 'X' must be at least N" | Number too small | Value below min |
| "Property 'X' must be at most N" | Number too large | Value above max |
| "Invalid component ID" | Format error | Invalid characters in ID |
| "Path traversal detected" | Security | `..` in path |
| "Absolute paths are not allowed" | Security | Absolute path provided |
| "Message too large" | DoS | Exceeds size limit |
| "Object nesting too deep" | DoS | Exceeds depth limit |

---

## Custom Validation Schemas

### Adding Custom Schemas

To add validation for a new property:

```typescript
// Add to PROPERTY_SCHEMAS in InputValidator.ts
export const PROPERTY_SCHEMAS: Record<string, PropertySchema> = {
  // ... existing schemas

  // New custom property
  'custom_property': {
    type: 'string',
    minLength: 1,
    maxLength: 50,
    pattern: /^[a-zA-Z0-9_]+$/,
    allowedValues: ['option1', 'option2', 'option3']
  },

  // Custom numeric property
  'custom_numeric': {
    type: 'number',
    min: -500,
    max: 500
  },

  // Custom object property
  'custom_object': {
    type: 'object',
    properties: {
      nested_prop: { type: 'string', minLength: 1, maxLength: 100 },
      nested_num: { type: 'number', min: 0, max: 100 }
    }
  }
};
```

---

## Testing Validation

### Unit Test Template

```typescript
import { InputValidator } from './InputValidator.js';

// Test property validation
const result = InputValidator.validateProperty('voltage', 5);
if (result.valid) {
  console.log('Valid:', result.sanitized);
} else {
  console.log('Error:', result.error);
}

// Test path validation
const pathResult = PathValidator.validatePath('res://test.tscn', projectRoot);
if (pathResult.valid) {
  console.log('Valid path:', pathResult.sanitized);
} else {
  console.log('Invalid:', pathResult.error);
}
```

---

## Best Practices

1. **Always validate user input** before use
2. **Use predefined schemas** when available
3. **Sanitize all strings** before displaying or storing
4. **Validate file paths** even from trusted sources
5. **Check validation results** before using values
6. **Log validation failures** for security monitoring
7. **Use whitelist validation** (allow known good) rather than blacklist
8. **Apply defense-in-depth** (validate at multiple layers)

---

## Maintenance

### Regular Tasks

- [ ] Review and update schemas as new properties are added
- [ ] Monitor validation failure rates for anomalies
- [ ] Update property ranges based on simulation requirements
- [ ] Audit validation rules quarterly
- [ ] Update documentation when adding new validators

### Escalation Triggers

- **High validation failure rate** (>10%): Possible attack
- **New property types added**: Add validation schemas
- **Simulation engine updates**: Update validation logic
- **Security vulnerabilities reported**: Audit validation

---

**Document Version**: 1.0
**Last Updated**: 2026-01-15
**Maintainer**: Security Team
