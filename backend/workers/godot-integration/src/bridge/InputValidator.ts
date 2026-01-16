/**
 * InputValidator.ts
 *
 * Comprehensive input validation and sanitization for Godot integration
 * Prevents security vulnerabilities through strict input validation
 *
 * Features:
 * - Property value validation with schemas
 * - Type checking and coercion
 * - String sanitization (control chars, null bytes)
 * - Numeric range validation
 * - Path traversal prevention
 * - Path validation and normalization
 * - Length limits to prevent DoS
 *
 * Security improvements:
 * - Prevents injection attacks
 * - Prevents path traversal attacks
 * - Prevents resource exhaustion
 * - Sanitizes all user inputs
 * - Validates against known schemas
 */

import path from 'path';

// ============================================================================
// Type Definitions
// ============================================================================

/**
 * Validation result interface
 */
export interface ValidationResult {
	valid: boolean;
	error?: string;
	sanitized?: unknown;
}

/**
 * Property validation schema
 */
export interface PropertySchema {
	type: 'string' | 'number' | 'boolean' | 'object' | 'array';
	min?: number;
	max?: number;
	minLength?: number;
	maxLength?: number;
	pattern?: RegExp;
	allowedValues?: unknown[];
	// For nested objects
	properties?: Record<string, PropertySchema>;
}

// ============================================================================
// Property Validation Schemas
// ============================================================================

/**
 * Comprehensive property validation schemas for all known properties
 * Defines allowed types, ranges, patterns, and constraints
 */
export const PROPERTY_SCHEMAS: Record<string, PropertySchema> = {
	// String properties
	'name': {
		type: 'string',
		minLength: 1,
		maxLength: 256,
		pattern: /^[a-zA-Z0-9_\-\s]+$/
	},
	'component_type': {
		type: 'string',
		minLength: 1,
		maxLength: 100,
		pattern: /^[a-zA-Z0-9_]+$/
	},
	'component_id': {
		type: 'string',
		minLength: 1,
		maxLength: 100,
		pattern: /^[a-zA-Z0-9_\-]+$/
	},
	'pin_name': {
		type: 'string',
		minLength: 1,
		maxLength: 100,
		pattern: /^[a-zA-Z0-9_]+$/
	},
	'wire_id': {
		type: 'string',
		minLength: 1,
		maxLength: 100,
		pattern: /^[a-zA-Z0-9_\-]+$/
	},
	'scene_path': {
		type: 'string',
		minLength: 1,
		maxLength: 512,
		pattern: /^[a-zA-Z0-9_\-\/\.]+\.tscn$/
	},

	// Numeric properties
	'voltage': { type: 'number', min: -1000, max: 1000 },
	'current': { type: 'number', min: -100, max: 100 },
	'temperature': { type: 'number', min: -273.15, max: 1000 },
	'frequency': { type: 'number', min: 0, max: 10000000 },
	'duty_cycle': { type: 'number', min: 0, max: 100 },
	'position': { type: 'number', min: -1000000, max: 1000000 },
	'velocity': { type: 'number', min: -1000000, max: 1000000 },
	'angle': { type: 'number', min: -360, max: 360 },
	'resistance': { type: 'number', min: 0, max: 1000000 },
	'capacitance': { type: 'number', min: 0, max: 1000000 },
	'inductance': { type: 'number', min: 0, max: 1000000 },

	// Boolean properties
	'enabled': { type: 'boolean' },
	'active': { type: 'boolean' },
	'visible': { type: 'boolean' },
	'readonly': { type: 'boolean' },

	// Array properties
	'pins': {
		type: 'array',
		minLength: 0,
		maxLength: 100
	},
	'components': {
		type: 'array',
		minLength: 0,
		maxLength: 1000
	}
};

// ============================================================================
// Input Validator Class
// ============================================================================

/**
 * Input sanitization and validation utilities
 * Provides comprehensive validation for all input types
 */
export class InputValidator {
	/**
	 * Sanitize a string value
	 * Removes null bytes and control characters
	 */
	static sanitizeString(input: unknown, maxLength = 1000): string {
		if (typeof input !== 'string') {
			input = String(input);
		}

		// Remove null bytes and control characters (except tab, newline, carriage return)
		let sanitized = (input as string).replace(/[\x00-\x08\x0B-\x0C\x0E-\x1F\x7F]/g, '');

		// Truncate to max length
		if (sanitized.length > maxLength) {
			sanitized = sanitized.substring(0, maxLength);
		}

		return sanitized.trim();
	}

	/**
	 * Sanitize a numeric value
	 * Clamps to specified range and handles type coercion
	 */
	static sanitizeNumber(input: unknown, min = -Infinity, max = Infinity): number {
		let num: number;

		if (typeof input === 'number') {
			num = input;
		} else if (typeof input === 'string') {
			// Remove non-numeric characters except decimal point and minus
			const sanitized = input.replace(/[^\d.\-]/g, '');
			num = parseFloat(sanitized);
		} else {
			num = 0;
		}

		// Clamp to range
		if (isNaN(num)) {
			return 0;
		}

		return Math.max(min, Math.min(max, num));
	}

	/**
	 * Sanitize a boolean value
	 * Handles type coercion from various types
	 */
	static sanitizeBoolean(input: unknown): boolean {
		if (typeof input === 'boolean') {
			return input;
		}

		if (typeof input === 'string') {
			const lower = input.toLowerCase().trim();
			return lower === 'true' || lower === '1' || lower === 'yes';
		}

		if (typeof input === 'number') {
			return input !== 0;
		}

		return false;
	}

	/**
	 * Validate against a property schema
	 * Performs comprehensive validation including type checking, range validation, pattern matching
	 */
	static validateProperty(
		propertyName: string,
		value: unknown,
		customSchema?: PropertySchema
	): ValidationResult {
		const schema = customSchema || PROPERTY_SCHEMAS[propertyName];

		// If no schema found, apply basic sanitization
		if (!schema) {
			// Basic type checking and sanitization for unknown properties
			if (typeof value === 'string') {
				return {
					valid: true,
					sanitized: this.sanitizeString(value, 256)
				};
			} else if (typeof value === 'number') {
				return {
					valid: true,
					sanitized: this.sanitizeNumber(value)
				};
			} else if (typeof value === 'boolean') {
				return {
					valid: true,
					sanitized: value
				};
			}

			// Reject unknown complex types by default
			return {
				valid: false,
				error: `Unknown property '${propertyName}' and no schema provided`
			};
		}

		// Type validation
		if (schema.type === 'string') {
			if (typeof value !== 'string') {
				return {
					valid: false,
					error: `Property '${propertyName}' must be a string`
				};
			}

			const sanitized = this.sanitizeString(value, schema.maxLength || 256);

			// Length validation
			if (schema.minLength && sanitized.length < schema.minLength) {
				return {
					valid: false,
					error: `Property '${propertyName}' must be at least ${schema.minLength} characters`
				};
			}

			if (schema.maxLength && sanitized.length > schema.maxLength) {
				return {
					valid: false,
					error: `Property '${propertyName}' must be at most ${schema.maxLength} characters`
				};
			}

			// Pattern validation
			if (schema.pattern && !schema.pattern.test(sanitized)) {
				return {
					valid: false,
					error: `Property '${propertyName}' contains invalid characters`
				};
			}

			// Allowed values validation
			if (schema.allowedValues && !schema.allowedValues.includes(sanitized)) {
				return {
					valid: false,
					error: `Property '${propertyName}' has an invalid value`
				};
			}

			return { valid: true, sanitized };
		}

		if (schema.type === 'number') {
			const sanitized = this.sanitizeNumber(value, schema.min, schema.max);

			if (schema.min !== undefined && sanitized < schema.min) {
				return {
					valid: false,
					error: `Property '${propertyName}' must be at least ${schema.min}`
				};
			}

			if (schema.max !== undefined && sanitized > schema.max) {
				return {
					valid: false,
					error: `Property '${propertyName}' must be at most ${schema.max}`
				};
			}

			return { valid: true, sanitized };
		}

		if (schema.type === 'boolean') {
			const sanitized = this.sanitizeBoolean(value);
			return { valid: true, sanitized };
		}

		if (schema.type === 'array') {
			if (!Array.isArray(value)) {
				return {
					valid: false,
					error: `Property '${propertyName}' must be an array`
				};
			}

			// Length validation
			if (schema.minLength && value.length < schema.minLength) {
				return {
					valid: false,
					error: `Property '${propertyName}' must have at least ${schema.minLength} items`
				};
			}

			if (schema.maxLength && value.length > schema.maxLength) {
				return {
					valid: false,
					error: `Property '${propertyName}' must have at most ${schema.maxLength} items`
				};
			}

			return { valid: true, sanitized: value };
		}

		if (schema.type === 'object') {
			if (typeof value !== 'object' || value === null || Array.isArray(value)) {
				return {
					valid: false,
					error: `Property '${propertyName}' must be an object`
				};
			}

			// Validate nested properties if schema provided
			if (schema.properties) {
				const sanitizedObj: Record<string, unknown> = {};

				for (const [key, subValue] of Object.entries(value as Record<string, unknown>)) {
					const subSchema = schema.properties[key];
					if (subSchema) {
						const result = this.validateProperty(key, subValue, subSchema);
						if (!result.valid) {
							return {
								valid: false,
								error: `Invalid nested property '${propertyName}.${key}': ${result.error}`
							};
						}
						sanitizedObj[key] = result.sanitized;
					}
				}

				return { valid: true, sanitized: sanitizedObj };
			}

			return { valid: true, sanitized: value };
		}

		return {
			valid: false,
			error: `Unsupported property type: ${schema.type}`
		};
	}

	/**
	 * Validate component ID
	 */
	static validateComponentId(id: unknown): ValidationResult {
		const result = this.validateProperty('component_id', id);
		if (!result.valid) {
			return {
				valid: false,
				error: `Invalid component ID: ${result.error}`
			};
		}
		return result;
	}

	/**
	 * Validate pin name
	 */
	static validatePinName(name: unknown): ValidationResult {
		const result = this.validateProperty('pin_name', name);
		if (!result.valid) {
			return {
				valid: false,
				error: `Invalid pin name: ${result.error}`
			};
		}
		return result;
	}

	/**
	 * Validate wire ID
	 */
	static validateWireId(id: unknown): ValidationResult {
		const result = this.validateProperty('wire_id', id);
		if (!result.valid) {
			return {
				valid: false,
				error: `Invalid wire ID: ${result.error}`
			};
		}
		return result;
	}

	/**
	 * Validate scene path (basic validation, use PathValidator for full validation)
	 */
	static validateScenePath(scenePath: unknown): ValidationResult {
		const result = this.validateProperty('scene_path', scenePath);
		if (!result.valid) {
			return {
				valid: false,
				error: `Invalid scene path: ${result.error}`
			};
		}
		return result;
	}

	/**
	 * Sanitize all properties in an object
	 * Returns a new object with only valid, sanitized properties
	 */
	static sanitizeProperties(properties: Record<string, unknown>): Record<string, unknown> {
		const sanitized: Record<string, unknown> = {};

		for (const [key, value] of Object.entries(properties)) {
			const result = this.validateProperty(key, value);

			if (result.valid && result.sanitized !== undefined) {
				sanitized[key] = result.sanitized;
			} else {
				// Skip invalid properties with warning
				console.warn(`[InputValidator] Skipping invalid property '${key}': ${result.error}`);
			}
		}

		return sanitized;
	}

	/**
	 * Validate all message fields
	 * Comprehensive validation for BridgeMessage objects
	 */
	static validateMessage(message: Record<string, unknown>): ValidationResult {
		// Validate message type if present
		if (message.type && typeof message.type === 'string') {
			const sanitizedType = this.sanitizeString(message.type, 100);
			message.type = sanitizedType;
		}

		// Validate component_id if present
		if (message.component_id !== undefined) {
			const result = this.validateComponentId(message.component_id);
			if (!result.valid) {
				return result;
			}
			message.component_id = result.sanitized;
		}

		// Validate property_name if present
		if (message.property_name !== undefined) {
			const sanitized = this.sanitizeString(message.property_name, 100);
			message.property_name = sanitized;
		}

		// Validate value if present (will be validated per-property later)
		// Just ensure it's not a dangerous object
		if (message.value !== undefined && typeof message.value === 'object') {
			if (message.value === null || Array.isArray(message.value)) {
				// Allow null and arrays
			} else {
				// Deep sanitize object
				const sanitized = this.sanitizeProperties(message.value as Record<string, unknown>);
				message.value = sanitized;
			}
		}

		// Validate properties object if present
		if (message.properties && typeof message.properties === 'object') {
			const sanitized = this.sanitizeProperties(message.properties as Record<string, unknown>);
			message.properties = sanitized;
		}

		return { valid: true, sanitized: message };
	}
}

// ============================================================================
// Path Validator Class
// ============================================================================

/**
 * Path validation utilities
 * Prevents path traversal attacks and validates file paths
 */
export class PathValidator {
	/**
	 * Validate and sanitize a file path
	 * Prevents path traversal and ensures path is within project root
	 */
	static validatePath(inputPath: string, projectRoot: string): ValidationResult {
		// Sanitize input
		const sanitized = InputValidator.sanitizeString(inputPath, 512);

		// Check for path traversal attempts
		if (sanitized.includes('..')) {
			return {
				valid: false,
				error: 'Path traversal detected'
			};
		}

		// Check for absolute paths (should be relative)
		if (path.isAbsolute(sanitized)) {
			return {
				valid: false,
				error: 'Absolute paths are not allowed'
			};
		}

		// Check for invalid characters
		if (/[<>:"|?*\x00-\x1F]/.test(sanitized)) {
			return {
				valid: false,
				error: 'Path contains invalid characters'
			};
		}

		// Resolve the path
		const resolved = path.resolve(projectRoot, sanitized);

		// Ensure resolved path is within project root
		if (!resolved.startsWith(projectRoot)) {
			return {
				valid: false,
				error: 'Path is outside project directory'
			};
		}

		// Return relative path
		const relativePath = path.relative(projectRoot, resolved);

		return {
			valid: true,
			sanitized: relativePath
		};
	}

	/**
	 * Validate multiple paths
	 */
	static validatePaths(paths: string[], projectRoot: string): ValidationResult {
		// Limit number of paths to prevent DoS
		if (paths.length > 1000) {
			return {
				valid: false,
				error: 'Too many paths (max 1000)'
			};
		}

		const sanitized: string[] = [];

		for (const p of paths) {
			const result = this.validatePath(p, projectRoot);
			if (!result.valid) {
				return {
					valid: false,
					error: `Invalid path '${p}': ${result.error}`
				};
			}

			if (result.sanitized !== undefined) {
				sanitized.push(result.sanitized as string);
			}
		}

		return {
			valid: true,
			sanitized
		};
	}

	/**
	 * Validate file extension
	 */
	static validateFileExtension(filePath: string, allowedExtensions: string[]): ValidationResult {
		const ext = path.extname(filePath).toLowerCase();

		if (!allowedExtensions.includes(ext)) {
			return {
				valid: false,
				error: `Invalid file extension '${ext}'. Allowed: ${allowedExtensions.join(', ')}`
			};
		}

		return { valid: true, sanitized: filePath };
	}

	/**
	 * Detect file type from extension
	 */
	static detectFileType(filePath: string): 'script' | 'scene' | 'resource' | 'shader' | 'other' {
		const ext = path.extname(filePath).toLowerCase();

		switch (ext) {
			case '.gd':
				return 'script';
			case '.tscn':
				return 'scene';
			case '.tres':
				return 'resource';
			case '.gdshader':
			case '.glsl':
				return 'shader';
			default:
				return 'other';
		}
	}
}

// ============================================================================
// Message Size Validator
// ============================================================================

/**
 * Message size validation to prevent DoS attacks
 */
export class MessageSizeValidator {
	private static readonly MAX_MESSAGE_SIZE = 10 * 1024 * 1024; // 10MB
	private static readonly MAX_PROPERTY_COUNT = 1000;
	private static readonly MAX_NESTING_DEPTH = 10;

	/**
	 * Validate message size
	 */
	static validateMessageSize(data: string | Buffer | ArrayBuffer): ValidationResult {
		const size = typeof data === 'string' ? data.length : data.byteLength;

		if (size > this.MAX_MESSAGE_SIZE) {
			return {
				valid: false,
				error: `Message too large (${size} bytes, max ${this.MAX_MESSAGE_SIZE})`
			};
		}

		return { valid: true };
	}

	/**
	 * Validate object structure (depth and property count)
	 */
	static validateObjectStructure(obj: unknown, depth = 0): ValidationResult {
		if (depth > this.MAX_NESTING_DEPTH) {
			return {
				valid: false,
				error: `Object nesting too deep (max ${this.MAX_NESTING_DEPTH})`
			};
		}

		if (typeof obj !== 'object' || obj === null) {
			return { valid: true };
		}

		if (Array.isArray(obj)) {
			// Validate array length
			if (obj.length > 10000) {
				return {
					valid: false,
					error: `Array too large (${obj.length} elements, max 10000)`
				};
			}

			// Recursively validate array elements
			for (const item of obj) {
				const result = this.validateObjectStructure(item, depth + 1);
				if (!result.valid) {
					return result;
				}
			}

			return { valid: true };
		}

		// Validate object property count
		const keys = Object.keys(obj);
		if (keys.length > this.MAX_PROPERTY_COUNT) {
			return {
				valid: false,
				error: `Object has too many properties (${keys.length}, max ${this.MAX_PROPERTY_COUNT})`
			};
		}

		// Recursively validate object values
		for (const value of Object.values(obj)) {
			const result = this.validateObjectStructure(value, depth + 1);
			if (!result.valid) {
				return result;
			}
		}

		return { valid: true };
	}
}
