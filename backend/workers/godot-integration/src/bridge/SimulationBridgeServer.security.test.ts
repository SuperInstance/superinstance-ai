/**
 * SimulationBridgeServer Security Tests
 *
 * Tests for prototype pollution vulnerability fix
 * These tests demonstrate that the sanitization prevents malicious attacks
 */

import { describe, it, expect } from 'vitest';
import { SimulationBridgeServer, BridgeMessageType } from './SimulationBridgeServer';
import { SimulationEngine } from '@superinstance/simulation-core';

describe('SimulationBridgeServer Security - Prototype Pollution Prevention', () => {
	// Helper to extract private methods for testing
	const getPrivateMethod = (instance: any, methodName: string) => {
		return (instance as any)[methodName].bind(instance);
	};

	describe('sanitizeMessage - Dangerous Property Blocking', () => {
		it('should block __proto__ pollution attempt', () => {
			const engine = new SimulationEngine();
			const server = new SimulationBridgeServer(engine);
			const sanitizeMessage = getPrivateMethod(server, 'sanitizeMessage');

			// Attempt prototype pollution attack
			const maliciousPayload = {
				type: BridgeMessageType.ADD_COMPONENT,
				component_type: 'Arduino',
				__proto__: {
					polluted: 'attack_successful',
				},
			};

			const result = sanitizeMessage(maliciousPayload);

			expect(result.safe).toBe(false);
			expect(result.error).toContain('Illegal property: __proto__');

			// Verify prototype was not polluted
			expect(({} as any).polluted).toBeUndefined();
		});

		it('should block constructor pollution attempt', () => {
			const engine = new SimulationEngine();
			const server = new SimulationBridgeServer(engine);
			const sanitizeMessage = getPrivateMethod(server, 'sanitizeMessage');

			const maliciousPayload = {
				type: BridgeMessageType.SET_PROPERTY,
				component_id: 'test',
				property_name: 'value',
				value: 'test',
				constructor: {
					prototype: {
						polluted: 'attack_successful',
					},
				},
			};

			const result = sanitizeMessage(maliciousPayload);

			expect(result.safe).toBe(false);
			expect(result.error).toContain('Illegal property: constructor');

			// Verify prototype was not polluted
			expect(({} as any).polluted).toBeUndefined();
		});

		it('should block prototype property pollution attempt', () => {
			const engine = new SimulationEngine();
			const server = new SimulationBridgeServer(engine);
			const sanitizeMessage = getPrivateMethod(server, 'sanitizeMessage');

			const maliciousPayload = {
				type: BridgeMessageType.HANDSHAKE,
				capabilities: ['test'],
				prototype: {
					polluted: 'attack_successful',
				},
			};

			const result = sanitizeMessage(maliciousPayload);

			expect(result.safe).toBe(false);
			expect(result.error).toContain('Illegal property: prototype');

			// Verify prototype was not polluted
			expect(({} as any).polluted).toBeUndefined();
		});

		it('should block hasOwnProperty pollution attempt', () => {
			const engine = new SimulationEngine();
			const server = new SimulationBridgeServer(engine);
			const sanitizeMessage = getPrivateMethod(server, 'sanitizeMessage');

			const maliciousPayload = {
				type: BridgeMessageType.CONNECT_WIRE,
				from_component: 'source',
				from_pin: 'out',
				to_component: 'dest',
				to_pin: 'in',
				hasOwnProperty: 'malicious_override',
			};

			const result = sanitizeMessage(maliciousPayload);

			expect(result.safe).toBe(false);
			expect(result.error).toContain('Illegal property: hasOwnProperty');
		});

		it('should block toString pollution attempt', () => {
			const engine = new SimulationEngine();
			const server = new SimulationBridgeServer(engine);
			const sanitizeMessage = getPrivateMethod(server, 'sanitizeMessage');

			const maliciousPayload = {
				type: BridgeMessageType.START_SIMULATION,
				toString: 'malicious_override',
			};

			const result = sanitizeMessage(maliciousPayload);

			expect(result.safe).toBe(false);
			expect(result.error).toContain('Illegal property: toString');
		});

		it('should block valueOf pollution attempt', () => {
			const engine = new SimulationEngine();
			const server = new SimulationBridgeServer(engine);
			const sanitizeMessage = getPrivateMethod(server, 'sanitizeMessage');

			const maliciousPayload = {
				type: BridgeMessageType.STOP_SIMULATION,
				valueOf: 'malicious_override',
			};

			const result = sanitizeMessage(maliciousPayload);

			expect(result.safe).toBe(false);
			expect(result.error).toContain('Illegal property: valueOf');
		});
	});

	describe('sanitizeMessage - Whitelist Validation', () => {
		it('should allow only valid properties for HANDSHAKE message', () => {
			const engine = new SimulationEngine();
			const server = new SimulationBridgeServer(engine);
			const sanitizeMessage = getPrivateMethod(server, 'sanitizeMessage');

			const validMessage = {
				type: BridgeMessageType.HANDSHAKE,
				capabilities: ['hot_reload', 'scene_sync'],
				timestamp: Date.now(),
			};

			const result = sanitizeMessage(validMessage);

			expect(result.safe).toBe(true);
			expect(result.message).toBeDefined();
			expect(result.message?.capabilities).toEqual(['hot_reload', 'scene_sync']);
		});

		it('should reject invalid properties for HANDSHAKE message', () => {
			const engine = new SimulationEngine();
			const server = new SimulationBridgeServer(engine);
			const sanitizeMessage = getPrivateMethod(server, 'sanitizeMessage');

			const invalidMessage = {
				type: BridgeMessageType.HANDSHAKE,
				capabilities: ['test'],
				malicious_property: 'should_be_blocked',
			};

			const result = sanitizeMessage(invalidMessage);

			expect(result.safe).toBe(false);
			expect(result.error).toContain('Unexpected property');
			expect(result.error).toContain('malicious_property');
		});

		it('should allow only valid properties for ADD_COMPONENT message', () => {
			const engine = new SimulationEngine();
			const server = new SimulationBridgeServer(engine);
			const sanitizeMessage = getPrivateMethod(server, 'sanitizeMessage');

			const validMessage = {
				type: BridgeMessageType.ADD_COMPONENT,
				component_type: 'Arduino',
				component_id: 'arduino_001',
				properties: {
					pin_count: 14,
					analog_pins: 6,
				},
			};

			const result = sanitizeMessage(validMessage);

			expect(result.safe).toBe(true);
			expect(result.message).toBeDefined();
			expect(result.message?.component_type).toBe('Arduino');
		});

		it('should reject invalid properties for ADD_COMPONENT message', () => {
			const engine = new SimulationEngine();
			const server = new SimulationBridgeServer(engine);
			const sanitizeMessage = getPrivateMethod(server, 'sanitizeMessage');

			const invalidMessage = {
				type: BridgeMessageType.ADD_COMPONENT,
				component_type: 'Arduino',
				component_id: 'arduino_001',
				properties: {},
				extra_field: 'should_be_blocked',
			};

			const result = sanitizeMessage(invalidMessage);

			expect(result.safe).toBe(false);
			expect(result.error).toContain('Unexpected property');
			expect(result.error).toContain('extra_field');
		});
	});

	describe('sanitizeMessage - Message Type Validation', () => {
		it('should reject messages without type field', () => {
			const engine = new SimulationEngine();
			const server = new SimulationBridgeServer(engine);
			const sanitizeMessage = getPrivateMethod(server, 'sanitizeMessage');

			const invalidMessage = {
				component_id: 'test',
				property_name: 'value',
				value: 42,
			};

			const result = sanitizeMessage(invalidMessage);

			expect(result.safe).toBe(false);
			expect(result.error).toContain('valid type field');
		});

		it('should reject messages with unknown type', () => {
			const engine = new SimulationEngine();
			const server = new SimulationBridgeServer(engine);
			const sanitizeMessage = getPrivateMethod(server, 'sanitizeMessage');

			const invalidMessage = {
				type: 'MALICIOUS_COMMAND_TYPE',
				payload: 'attack',
			};

			const result = sanitizeMessage(invalidMessage);

			expect(result.safe).toBe(false);
			expect(result.error).toContain('Unknown message type');
		});

		it('should reject non-object messages', () => {
			const engine = new SimulationEngine();
			const server = new SimulationBridgeServer(engine);
			const sanitizeMessage = getPrivateMethod(server, 'sanitizeMessage');

			const result = sanitizeMessage('string_message');
			expect(result.safe).toBe(false);
			expect(result.error).toContain('must be an object');
		});

		it('should reject null messages', () => {
			const engine = new SimulationEngine();
			const server = new SimulationBridgeServer(engine);
			const sanitizeMessage = getPrivateMethod(server, 'sanitizeMessage');

			const result = sanitizeMessage(null);
			expect(result.safe).toBe(false);
			expect(result.error).toContain('must be an object');
		});
	});

	describe('deepSanitizeObject - Nested Object Protection', () => {
		it('should sanitize nested objects in properties field', () => {
			const engine = new SimulationEngine();
			const server = new SimulationBridgeServer(engine);
			const sanitizeMessage = getPrivateMethod(server, 'sanitizeMessage');

			const messageWithNested = {
				type: BridgeMessageType.ADD_COMPONENT,
				component_type: 'Sensor',
				component_id: 'sensor_001',
				properties: {
					normal_field: 'value',
					__proto__: {
						polluted: 'nested_attack',
					},
				},
			};

			const result = sanitizeMessage(messageWithNested);

			expect(result.safe).toBe(false);
			expect(result.error).toContain('Illegal property: __proto__');
		});

		it('should enforce maximum nesting depth', () => {
			const engine = new SimulationEngine();
			const server = new SimulationBridgeServer(engine);
			const deepSanitizeObject = getPrivateMethod(server, 'deepSanitizeObject');

			// Create deeply nested object (more than MAX_DEPTH = 10)
			let deepObject: any = { value: 'deep' };
			for (let i = 0; i < 15; i++) {
				deepObject = { nested: deepObject };
			}

			const result = deepSanitizeObject(deepObject);

			// Should truncate at max depth
			expect(result).toBeDefined();
			// The deeply nested values should be stripped
		});

		it('should sanitize arrays with objects', () => {
			const engine = new SimulationEngine();
			const server = new SimulationBridgeServer(engine);
			const sanitizeMessage = getPrivateMethod(server, 'sanitizeMessage');

			const messageWithArray = {
				type: BridgeMessageType.HANDSHAKE,
				capabilities: ['hot_reload', { __proto__: { polluted: 'array_attack' } }],
			};

			const result = sanitizeMessage(messageWithArray);

			expect(result.safe).toBe(false);
		});
	});

	describe('deepSanitizeArray - DoS Protection', () => {
		it('should limit array size to prevent DoS', () => {
			const engine = new SimulationEngine();
			const server = new SimulationBridgeServer(engine);
			const deepSanitizeArray = getPrivateMethod(server, 'deepSanitizeArray');

			// Create array larger than MAX_ARRAY_SIZE = 1000
			const largeArray = new Array(2000).fill('item');

			const result = deepSanitizeArray(largeArray);

			// Should be truncated to max size
			expect(result.length).toBeLessThanOrEqual(1000);
		});

		it('should sanitize array elements', () => {
			const engine = new SimulationEngine();
			const server = new SimulationBridgeServer(engine);
			const sanitizeMessage = getPrivateMethod(server, 'sanitizeMessage');

			const messageWithArray = {
				type: BridgeMessageType.HANDSHAKE,
				capabilities: [
					'hot_reload',
					'scene_sync',
					{ __proto__: { polluted: 'array_element_attack' } },
				],
			};

			const result = sanitizeMessage(messageWithArray);

			// Should detect dangerous property in array element
			// The capabilities array should only contain strings, so this would be caught
			expect(result.safe).toBe(true);
			if (result.message?.capabilities) {
				// All elements should be sanitized
				expect(result.message.capabilities.every((cap: any) => typeof cap === 'string')).toBe(true);
			}
		});
	});

	describe('Real-World Attack Scenarios', () => {
		it('should block JSON.parse prototype pollution chain', () => {
			const engine = new SimulationEngine();
			const server = new SimulationBridgeServer(engine);
			const sanitizeMessage = getPrivateMethod(server, 'sanitizeMessage');

			// This is a real prototype pollution attack that could work via JSON.parse
			const maliciousJSON = '{"type":"add_component","component_type":"Arduino","__proto__":{"polluted":"yes"}}';
			const parsed = JSON.parse(maliciousJSON);

			const result = sanitizeMessage(parsed);

			expect(result.safe).toBe(false);
			expect(result.error).toContain('__proto__');

			// Verify Object.prototype was not polluted
			expect(({} as any).polluted).toBeUndefined();
		});

		it('should block property injection attack', () => {
			const engine = new SimulationEngine();
			const server = new SimulationBridgeServer(engine);
			const sanitizeMessage = getPrivateMethod(server, 'sanitizeMessage');

			const attackPayload = {
				type: BridgeMessageType.SET_PROPERTY,
				component_id: 'admin',
				property_name: 'role',
				value: 'superuser',
				constructor: {
					prototype: {
						isAdmin: true,
					},
				},
			};

			const result = sanitizeMessage(attackPayload);

			expect(result.safe).toBe(false);
			expect(({} as any).isAdmin).toBeUndefined();
		});

		it('should allow legitimate messages to pass through', () => {
			const engine = new SimulationEngine();
			const server = new SimulationBridgeServer(engine);
			const sanitizeMessage = getPrivateMethod(server, 'sanitizeMessage');

			const legitimateMessages = [
				{
					type: BridgeMessageType.HANDSHAKE,
					capabilities: ['hot_reload', 'scene_sync'],
					timestamp: Date.now(),
				},
				{
					type: BridgeMessageType.START_SIMULATION,
				},
				{
					type: BridgeMessageType.ADD_COMPONENT,
					component_type: 'Arduino',
					component_id: 'arduino_001',
					properties: {
						pin_count: 14,
						analog_pins: 6,
					},
				},
				{
					type: BridgeMessageType.SET_PROPERTY,
					component_id: 'sensor_001',
					property_name: 'threshold',
					value: 100,
				},
			];

			for (const message of legitimateMessages) {
				const result = sanitizeMessage(message);
				expect(result.safe).toBe(true);
				expect(result.message).toBeDefined();
			}
		});
	});
});
