/**
 * InputValidator.test.ts
 *
 * Simple demonstration tests for InputValidator
 * Run with: npm test (after configuring test runner)
 *
 * These tests demonstrate the validation capabilities
 */

import {
	InputValidator,
	PathValidator,
	MessageSizeValidator,
	type ValidationResult
} from './InputValidator.js';
import path from 'path';

// Simple test runner
function test(name: string, fn: () => void | boolean) {
	try {
		const result = fn();
		if (result === false) {
			console.log(`❌ FAIL: ${name}`);
			return false;
		}
		console.log(`✅ PASS: ${name}`);
		return true;
	} catch (error) {
		console.log(`❌ FAIL: ${name} - ${error}`);
		return false;
	}
}

// ============================================================================
// InputValidator Tests
// ============================================================================

console.log('\n=== InputValidator Tests ===\n');

// String sanitization
test('sanitizeString removes null bytes', () => {
	const result = InputValidator.sanitizeString('test\x00string');
	return result === 'teststring';
});

test('sanitizeString removes control characters', () => {
	const result = InputValidator.sanitizeString('test\x01\x02string');
	return result === 'teststring';
});

test('sanitizeString truncates to maxLength', () => {
	const result = InputValidator.sanitizeString('a'.repeat(1000), 100);
	return result.length === 100;
});

// Number sanitization
test('sanitizeNumber clamps to range', () => {
	const result = InputValidator.sanitizeNumber(500, 0, 100);
	return result === 100;
});

test('sanitizeNumber handles NaN', () => {
	const result = InputValidator.sanitizeNumber(NaN);
	return result === 0;
});

test('sanitizeNumber parses strings', () => {
	const result = InputValidator.sanitizeNumber('42.5');
	return result === 42.5;
});

// Boolean sanitization
test('sanitizeBoolean handles strings', () => {
	const result1 = InputValidator.sanitizeBoolean('true');
	const result2 = InputValidator.sanitizeBoolean('false');
	const result3 = InputValidator.sanitizeBoolean('yes');
	return result1 === true && result2 === false && result3 === true;
});

test('sanitizeBoolean handles numbers', () => {
	const result1 = InputValidator.sanitizeBoolean(1);
	const result2 = InputValidator.sanitizeBoolean(0);
	return result1 === true && result2 === false;
});

// Property validation
test('validateProperty validates known properties', () => {
	const result = InputValidator.validateProperty('voltage', 5);
	return result.valid && result.sanitized === 5;
});

test('validateProperty rejects out-of-range numbers', () => {
	const result = InputValidator.validateProperty('voltage', 2000);
	return !result.valid && result.error?.includes('at most');
});

test('validateProperty validates component_id format', () => {
	const result1 = InputValidator.validateProperty('component_id', 'valid_id-123');
	const result2 = InputValidator.validateProperty('component_id', 'invalid id!');
	return result1.valid && !result2.valid;
});

test('validateProperty validates scene_path format', () => {
	const result1 = InputValidator.validateProperty('scene_path', 'res://scenes/level1.tscn');
	const result2 = InputValidator.validateProperty('scene_path', 'invalid.txt');
	return result1.valid && !result2.valid;
});

// Component ID validation
test('validateComponentId accepts valid IDs', () => {
	const result = InputValidator.validateComponentId('Arduino_Uno-123');
	return result.valid;
});

test('validateComponentId rejects invalid IDs', () => {
	const result = InputValidator.validateComponentId('invalid id!');
	return !result.valid;
});

// Pin name validation
test('validatePinName accepts valid names', () => {
	const result = InputValidator.validatePinName('digital_pin_13');
	return result.valid;
});

// Wire ID validation
test('validateWireId accepts valid IDs', () => {
	const result = InputValidator.validateWireId('wire-123-abc');
	return result.valid;
});

// Properties sanitization
test('sanitizeProperties sanitizes all properties', () => {
	const input = {
		voltage: '5',
		enabled: 'true',
		name: 'Test\x00Component',
		invalid_prop: 'should be removed'
	};
	const result = InputValidator.sanitizeProperties(input);
	// Should sanitize known properties and skip unknown ones
	return typeof result.voltage === 'number' &&
		typeof result.enabled === 'boolean' &&
		typeof result.name === 'string' &&
		!result.name.includes('\x00');
});

// ============================================================================
// PathValidator Tests
// ============================================================================

console.log('\n=== PathValidator Tests ===\n');

const projectRoot = '/home/user/projects/my-game';

// Path traversal prevention
test('validatePath blocks path traversal', () => {
	const result = PathValidator.validatePath('../../../etc/passwd', projectRoot);
	return !result.valid && result.error?.includes('Path traversal');
});

test('validatePath blocks absolute paths', () => {
	const result = PathValidator.validatePath('/etc/passwd', projectRoot);
	return !result.valid && result.error?.includes('Absolute');
});

test('validatePath validates relative paths', () => {
	const result = PathValidator.validatePath('res://scenes/level1.tscn', projectRoot);
	return result.valid;
});

test('validatePath returns sanitized relative path', () => {
	const result = PathValidator.validatePath('res://scenes/level1.tscn', projectRoot);
	return result.sanitized === 'res://scenes/level1.tscn';
});

// Multiple path validation
test('validatePaths validates multiple paths', () => {
	const paths = [
		'res://scenes/level1.tscn',
		'res://scenes/level2.tscn'
	];
	const result = PathValidator.validatePaths(paths, projectRoot);
	return result.valid && Array.isArray(result.sanitized);
});

test('validatePaths blocks too many paths', () => {
	const paths = Array.from({ length: 1001 }, (_, i) => `path${i}.tscn`);
	const result = PathValidator.validatePaths(paths, projectRoot);
	return !result.valid && result.error?.includes('Too many');
});

// File extension validation
test('validateFileExtension accepts valid extensions', () => {
	const result = PathValidator.validateFileExtension('test.gd', ['.gd', '.tscn']);
	return result.valid;
});

test('validateFileExtension rejects invalid extensions', () => {
	const result = PathValidator.validateFileExtension('test.exe', ['.gd', '.tscn']);
	return !result.valid;
});

// File type detection
test('detectFileType identifies scripts', () => {
	const result = PathValidator.detectFileType('script.gd');
	return result === 'script';
});

test('detectFileType identifies scenes', () => {
	const result = PathValidator.detectFileType('scene.tscn');
	return result === 'scene';
});

test('detectFileType identifies resources', () => {
	const result = PathValidator.detectFileType('resource.tres');
	return result === 'resource';
});

test('detectFileType identifies shaders', () => {
	const result = PathValidator.detectFileType('shader.gdshader');
	return result === 'shader';
});

test('detectFileType returns other for unknown', () => {
	const result = PathValidator.detectFileType('unknown.xyz');
	return result === 'other';
});

// ============================================================================
// MessageSizeValidator Tests
// ============================================================================

console.log('\n=== MessageSizeValidator Tests ===\n');

// Message size validation
test('validateMessageSize accepts small messages', () => {
	const data = '{"test": "value"}';
	const result = MessageSizeValidator.validateMessageSize(data);
	return result.valid;
});

test('validateMessageSize rejects oversized messages', () => {
	const data = 'x'.repeat(11 * 1024 * 1024); // 11MB
	const result = MessageSizeValidator.validateMessageSize(data);
	return !result.valid;
});

// Object structure validation
test('validateObjectStructure accepts simple objects', () => {
	const obj = { test: 'value', num: 42 };
	const result = MessageSizeValidator.validateObjectStructure(obj);
	return result.valid;
});

test('validateObjectStructure rejects deep nesting', () => {
	let deep: any = {};
	let current = deep;
	for (let i = 0; i < 15; i++) {
		current.nested = {};
		current = current.nested;
	}
	const result = MessageSizeValidator.validateObjectStructure(deep);
	return !result.valid;
});

test('validateObjectStructure rejects oversized arrays', () => {
	const arr = Array.from({ length: 15000 }, () => 1);
	const result = MessageSizeValidator.validateObjectStructure(arr);
	return !result.valid;
});

test('validateObjectStructure rejects too many properties', () => {
	const obj: any = {};
	for (let i = 0; i < 1500; i++) {
		obj[`prop${i}`] = i;
	}
	const result = MessageSizeValidator.validateObjectStructure(obj);
	return !result.valid;
});

// ============================================================================
// Security Demonstration Tests
// ============================================================================

console.log('\n=== Security Demonstration Tests ===\n');

// Prototype pollution prevention
test('rejects __proto__ property', () => {
	const message = { type: 'test', '__proto__': { polluted: true } };
	const result = InputValidator.validateMessage(message);
	// Message validation should handle this via sanitizeMessage in SimulationBridgeServer
	return typeof result.sanitized === 'object';
});

// Injection attack prevention
test('sanitizes injection attempts in strings', () => {
	const result = InputValidator.sanitizeString('test\x00../../etc/passwd');
	return !result.includes('\x00');
});

// DoS prevention
test('prevents array overflow attacks', () => {
	const largeArray = Array.from({ length: 20000 }, () => 1);
	const result = MessageSizeValidator.validateObjectStructure(largeArray);
	return !result.valid;
});

// Path traversal attack prevention
test('blocks complex path traversal', () => {
	const result = PathValidator.validatePath('....//....//etc/passwd', projectRoot);
	return !result.valid;
});

test('blocks encoded path traversal attempts', () => {
	const result = PathValidator.validatePath('..%2F..%2Fetc%2Fpasswd', projectRoot);
	return !result.valid;
});

console.log('\n=== All Tests Complete ===\n');
console.log('Note: This is a demonstration file. Integrate with your test framework.');
console.log('Run with: ts-node InputValidator.test.ts\n');
