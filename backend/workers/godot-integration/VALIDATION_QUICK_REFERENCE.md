# Input Validation - Quick Reference Card

**For Developers**: How to use the validation system in your code

---

## Quick Import

```typescript
import {
	InputValidator,
	PathValidator,
	MessageSizeValidator
} from './bridge/InputValidator.js';
```

---

## Common Use Cases

### 1. Validate a Property Value

```typescript
const result = InputValidator.validateProperty('voltage', userValue);
if (!result.valid) {
	console.error('Invalid voltage:', result.error);
	return;
}
const safeValue = result.sanitized;
```

### 2. Sanitize a String

```typescript
const safeString = InputValidator.sanitizeString(userInput, 256);
```

### 3. Validate a Component ID

```typescript
const result = InputValidator.validateComponentId(componentId);
if (!result.valid) {
	throw new Error(result.error);
}
const safeId = result.sanitized;
```

### 4. Validate a File Path

```typescript
const result = PathValidator.validatePath(userPath, projectRoot);
if (!result.valid) {
	throw new Error(result.error);
}
const safePath = result.sanitized;
```

### 5. Validate Multiple Paths

```typescript
const result = PathValidator.validatePaths(paths, projectRoot);
if (!result.valid) {
	throw new Error(result.error);
}
const safePaths = result.sanitized;
```

### 6. Sanitize Properties Object

```typescript
const safeProps = InputValidator.sanitizeProperties(userProperties);
```

---

## Property Schemas

### Predefined Properties

**String Properties**:
- `name`, `component_type`, `component_id`, `pin_name`, `wire_id`, `scene_path`

**Numeric Properties**:
- `voltage` (-1000 to 1000), `current` (-100 to 100), `temperature` (-273.15 to 1000)
- `frequency` (0 to 10MHz), `duty_cycle` (0 to 100), `angle` (-360 to 360)

**Boolean Properties**:
- `enabled`, `active`, `visible`, `readonly`

### Using Custom Schemas

```typescript
const customSchema = {
	type: 'number',
	min: 0,
	max: 100
};

const result = InputValidator.validateProperty(
	'custom_property',
	userValue,
	customSchema
);
```

---

## Validation Results

### Check Validation Result

```typescript
const result = InputValidator.validateProperty('voltage', value);

if (result.valid) {
	// Use result.sanitized
	console.log('Valid value:', result.sanitized);
} else {
	// Handle error
	console.error('Validation failed:', result.error);
}
```

### Result Interface

```typescript
interface ValidationResult {
	valid: boolean;
	error?: string;        // Error message if invalid
	sanitized?: unknown;   // Sanitized value if valid
}
```

---

## Error Handling

### Common Error Messages

- `"Property 'X' must be at most N characters"` - String too long
- `"Property 'X' must be at least N"` - Number out of range
- `"Property 'X' contains invalid characters"` - Pattern mismatch
- `"Invalid component ID"` - ID format error
- `"Path traversal detected"` - Security issue
- `"Message too large"` - DoS prevention

### Best Practice

```typescript
function safe SetProperty(componentId: string, propName: string, value: unknown) {
	// Validate component ID
	const idResult = InputValidator.validateComponentId(componentId);
	if (!idResult.valid) {
		throw new Error(`Invalid component ID: ${idResult.error}`);
	}

	// Validate property name
	const sanitizedName = InputValidator.sanitizeString(propName, 100);

	// Validate property value
	const valueResult = InputValidator.validateProperty(sanitizedName, value);
	if (!valueResult.valid) {
		throw new Error(`Invalid value for '${sanitizedName}': ${valueResult.error}`);
	}

	// Use sanitized values
	applyProperty(idResult.sanitized, sanitizedName, valueResult.sanitized);
}
```

---

## Path Validation

### Validate Single Path

```typescript
const result = PathValidator.validatePath(
	'res://scenes/level1.tscn',
	'/home/user/my-game'
);

if (result.valid) {
	// Use result.sanitized
	console.log('Safe path:', result.sanitized);
}
```

### Validate Multiple Paths

```typescript
const paths = ['scene1.tscn', 'scene2.tscn'];
const result = PathValidator.validatePaths(paths, projectRoot);

if (result.valid) {
	const safePaths = result.sanitized as string[];
	// Use safePaths
}
```

### Check File Type

```typescript
const fileType = PathValidator.detectFileType('script.gd');
// Returns: 'script', 'scene', 'resource', 'shader', or 'other'
```

### Validate Extension

```typescript
const result = PathValidator.validateFileExtension(
	'test.gd',
	['.gd', '.tscn']
);

if (!result.valid) {
	console.error('Invalid extension:', result.error);
}
```

---

## Message Validation

### Validate Message Size

```typescript
const message = JSON.stringify(data);
const result = MessageSizeValidator.validateMessageSize(message);

if (!result.valid) {
	console.error('Message too large:', result.error);
}
```

### Validate Object Structure

```typescript
const result = MessageSizeValidator.validateObjectStructure(obj);

if (!result.valid) {
	console.error('Invalid structure:', result.error);
	// Possible errors:
	// - "Object nesting too deep"
	// - "Object has too many properties"
	// - "Array too large"
}
```

---

## Security Best Practices

### DO ✅
1. **Always validate** user input before use
2. **Use predefined schemas** when available
3. **Sanitize all strings** before displaying/storing
4. **Validate file paths** even from trusted sources
5. **Check validation results** before using values
6. **Log validation failures** for security monitoring

### DON'T ❌
1. **Don't skip validation** for "trusted" sources
2. **Don't use validation errors** directly in UI (may leak info)
3. **Don't allow unknown properties** without sanitization
4. **Don't bypass validation** for performance
5. **Don't ignore validation errors**

---

## Debugging

### Enable Debug Logging

```typescript
// Validation errors are logged automatically
// Check console for:
// [InputValidator] Skipping invalid property 'X': error message
// [PathValidator] Path validation failed: error message
```

### Test Invalid Inputs

```typescript
// Test path traversal
PathValidator.validatePath('../../../etc/passwd', projectRoot);
// Should fail with "Path traversal detected"

// Test oversized message
MessageSizeValidator.validateMessageSize('x'.repeat(11 * 1024 * 1024));
// Should fail with "Message too large"
```

---

## Common Patterns

### Pattern 1: Validate and Use

```typescript
const result = InputValidator.validateProperty(name, value);
if (!result.valid) {
	throw new Error(result.error);
}
useValue(result.sanitized);
```

### Pattern 2: Validate or Default

```typescript
const result = InputValidator.validateProperty(name, value);
const safeValue = result.valid ? result.sanitized : defaultValue;
```

### Pattern 3: Bulk Validation

```typescript
const safeProps = InputValidator.sanitizeProperties(userProps);
// All invalid properties are removed with warnings
```

### Pattern 4: Path Validation

```typescript
const result = PathValidator.validatePath(userPath, projectRoot);
if (!result.valid) {
	throw new Error(`Invalid path: ${result.error}`);
}
const safePath = result.sanitized as string;
```

---

## Getting Help

### Documentation
- `VALIDATION_RULES.md` - Complete validation rules
- `SECURITY_VALIDATION_REPORT.md` - Implementation details
- `InputValidator.test.ts` - Example usage

### Source Code
- `src/bridge/InputValidator.ts` - Validation utilities
- `src/bridge/SimulationBridgeServer.ts` - Usage examples

### Error Messages
All validation errors include descriptive messages explaining what went wrong and how to fix it.

---

**Version**: 1.0
**Last Updated**: 2026-01-15
**Quick Reference**: Keep this bookmarked! 🚀
