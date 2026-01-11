/**
 * Unit tests for Binary Protocol (binary-protocol.ts)
 *
 * Tests cover:
 * - Binary encoding/decoding
 * - Data type handling (numbers, strings, arrays, maps)
 * - Protocol manager
 * - Bandwidth tracker
 * - Message type constants
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  BinaryEncoder,
  BinaryDecoder,
  ProtocolManager,
  BandwidthTracker,
  MESSAGE_TYPES,
  DATA_TYPES,
  PROTOCOL_VERSION,
  type BinaryMessage,
} from './binary-protocol';

describe('Binary Protocol Constants', () => {
  it('should have correct protocol version', () => {
    expect(PROTOCOL_VERSION).toBe(2);
  });

  it('should have all message types defined', () => {
    expect(MESSAGE_TYPES.HANDSHAKE).toBe(0x00);
    expect(MESSAGE_TYPES.HEARTBEAT).toBe(0x01);
    expect(MESSAGE_TYPES.PONG).toBe(0x02);
    expect(MESSAGE_TYPES.PHASE_CHANGE).toBe(0x10);
    expect(MESSAGE_TYPES.STUDENT_JOIN).toBe(0x11);
    expect(MESSAGE_TYPES.STUDENT_LEAVE).toBe(0x12);
    expect(MESSAGE_TYPES.ATTEMPT).toBe(0x13);
    expect(MESSAGE_TYPES.ERROR).toBe(0x1F);
    expect(MESSAGE_TYPES.BATCH).toBe(0x20);
    expect(MESSAGE_TYPES.DELTA_UPDATE).toBe(0x21);
    expect(MESSAGE_TYPES.FULL_STATE).toBe(0x22);
    expect(MESSAGE_TYPES.RPC_CALL).toBe(0x30);
    expect(MESSAGE_TYPES.RPC_RESPONSE).toBe(0x31);
    expect(MESSAGE_TYPES.SCENE_UPDATE).toBe(0x32);
    expect(MESSAGE_TYPES.NODE_UPDATE).toBe(0x33);
    expect(MESSAGE_TYPES.HOT_RELOAD).toBe(0x34);
  });

  it('should have all data types defined', () => {
    expect(DATA_TYPES.NULL).toBe(0x00);
    expect(DATA_TYPES.FALSE).toBe(0x01);
    expect(DATA_TYPES.TRUE).toBe(0x02);
    expect(DATA_TYPES.UINT8).toBe(0xCC);
    expect(DATA_TYPES.UINT16).toBe(0xCD);
    expect(DATA_TYPES.UINT32).toBe(0xCE);
    expect(DATA_TYPES.INT8).toBe(0xD0);
    expect(DATA_TYPES.INT16).toBe(0xD1);
    expect(DATA_TYPES.INT32).toBe(0xD2);
    expect(DATA_TYPES.FLOAT32).toBe(0xCA);
    expect(DATA_TYPES.FLOAT64).toBe(0xCB);
  });
});

describe('BinaryEncoder', () => {
  let encoder: BinaryEncoder;

  beforeEach(() => {
    encoder = new BinaryEncoder();
  });

  describe('ensureCapacity', () => {
    it('should not resize when capacity is sufficient', () => {
      const initialLength = encoder['buffer'].length;
      encoder.ensureCapacity(10);
      expect(encoder['buffer'].length).toBe(initialLength);
    });

    it('should double buffer size when capacity exceeded', () => {
      const initialLength = encoder['buffer'].length;
      encoder.ensureCapacity(initialLength + 1);
      expect(encoder['buffer'].length).toBeGreaterThan(initialLength);
    });
  });

  describe('encodeMessage', () => {
    it('should encode a message with all header fields', () => {
      const msg: BinaryMessage = {
        type: MESSAGE_TYPES.HANDSHAKE,
        flags: 0x0F,
        messageId: 12345,
        timestamp: 1704067200000,
      };

      const encoded = encoder.encodeMessage(msg);

      expect(encoded).toBeInstanceOf(Uint8Array);
      expect(encoded.length).toBeGreaterThanOrEqual(14); // Header size
    });

    it('should encode message with data', () => {
      const msg: BinaryMessage = {
        type: MESSAGE_TYPES.PHASE_CHANGE,
        flags: 0,
        messageId: 1,
        timestamp: Date.now(),
        data: { phase: 'active', studentCount: 5 },
      };

      const encoded = encoder.encodeMessage(msg);
      expect(encoded.length).toBeGreaterThan(14);
    });
  });

  describe('encodeValue - primitive types', () => {
    it('should encode null', () => {
      encoder.encodeValue(null);
      const result = encoder.getResult();
      expect(result[0]).toBe(DATA_TYPES.NULL);
    });

    it('should encode false', () => {
      encoder.encodeValue(false);
      const result = encoder.getResult();
      expect(result[0]).toBe(DATA_TYPES.FALSE);
    });

    it('should encode true', () => {
      encoder.encodeValue(true);
      const result = encoder.getResult();
      expect(result[0]).toBe(DATA_TYPES.TRUE);
    });

    it('should encode small positive integers as fixint', () => {
      encoder.encodeValue(42);
      const result = encoder.getResult();
      expect(result[0]).toBe(42); // Fixint format: value itself
    });

    it('should encode small negative integers as fixint', () => {
      encoder.encodeValue(-5);
      const result = encoder.getResult();
      expect(result[0]).toBeGreaterThan(0xE0); // Negative fixint range
    });

    it('should encode float32', () => {
      encoder.encodeValue(3.14159);
      const result = encoder.getResult();
      expect(result[0]).toBe(DATA_TYPES.FLOAT32);
    });

    it('should encode string as fixstr', () => {
      const testStr = 'hello';
      encoder.encodeValue(testStr);
      const result = encoder.getResult();
      // Should be fixstr format (0xA0 + length)
      expect(result[0]).toBe(0xA0 + testStr.length);
    });
  });

  describe('encodeValue - complex types', () => {
    it('should encode array as fixarray', () => {
      const arr = [1, 2, 3];
      encoder.encodeValue(arr);
      const result = encoder.getResult();
      // Fixarray format: 0x90 + length
      expect(result[0]).toBe(0x90 + arr.length);
    });

    it('should encode map as fixmap', () => {
      const map = { key: 'value' };
      encoder.encodeValue(map);
      const result = encoder.getResult();
      // Fixmap format: 0x80 + length
      expect(result[0]).toBe(0x80 + 1);
    });

    it('should encode nested structures', () => {
      const nested = { arr: [1, 2, 3], obj: { nested: true } };
      encoder.encodeValue(nested);
      const result = encoder.getResult();
      expect(result.length).toBeGreaterThan(0);
    });
  });

  describe('reset', () => {
    it('should reset offset after encoding', () => {
      encoder.encodeValue(42);
      expect(encoder['offset']).toBeGreaterThan(0);

      encoder.reset();
      expect(encoder['offset']).toBe(0);
    });
  });

  describe('getResult', () => {
    it('should return encoded bytes up to current offset', () => {
      encoder.encodeValue(42);
      const result = encoder.getResult();
      expect(result.length).toBeLessThanOrEqual(encoder['buffer'].length);
    });
  });
});

describe('BinaryDecoder', () => {
  describe('decodeMessage', () => {
    it('should decode a valid message', () => {
      const encoder = new BinaryEncoder();
      const msg: BinaryMessage = {
        type: MESSAGE_TYPES.HANDSHAKE,
        flags: 0x0F,
        messageId: 12345,
        timestamp: 1704067200000,
        data: { version: 2 },
      };

      const encoded = encoder.encodeMessage(msg);
      const decoder = new BinaryDecoder(encoded);
      const decoded = decoder.decodeMessage();

      expect(decoded.type).toBe(msg.type);
      expect(decoded.flags).toBe(msg.flags & 0x0F);
      expect(decoded.messageId).toBe(msg.messageId);
      expect(decoded.timestamp).toBe(msg.timestamp);
      expect(decoded.data).toEqual({ version: 2 });
    });

    it('should decode message without data', () => {
      const encoder = new BinaryEncoder();
      const msg: BinaryMessage = {
        type: MESSAGE_TYPES.PONG,
        flags: 0,
        messageId: 1,
        timestamp: Date.now(),
      };

      const encoded = encoder.encodeMessage(msg);
      const decoder = new BinaryDecoder(encoded);
      const decoded = decoder.decodeMessage();

      expect(decoded.type).toBe(MESSAGE_TYPES.PONG);
      expect(decoded.data).toBeUndefined();
    });
  });

  describe('decodeValue - primitive types', () => {
    it('should decode fixint positive', () => {
      const encoder = new BinaryEncoder();
      encoder.encodeValue(42);
      const decoder = new BinaryDecoder(encoder.getResult());
      const decoded = decoder.decodeValue();
      expect(decoded).toBe(42);
    });

    it('should decode fixint negative', () => {
      const encoder = new BinaryEncoder();
      encoder.encodeValue(-5);
      const decoder = new BinaryDecoder(encoder.getResult());
      const decoded = decoder.decodeValue();
      expect(decoded).toBe(-5);
    });

    it('should decode null', () => {
      const encoder = new BinaryEncoder();
      encoder.encodeValue(null);
      const decoder = new BinaryDecoder(encoder.getResult());
      const decoded = decoder.decodeValue();
      expect(decoded).toBeNull();
    });

    it('should decode boolean', () => {
      const encoder = new BinaryEncoder();
      encoder.encodeValue(true);
      encoder.encodeValue(false);
      const decoder = new BinaryDecoder(encoder.getResult());

      expect(decoder.decodeValue()).toBe(true);
      expect(decoder.decodeValue()).toBe(false);
    });

    it('should decode float32', () => {
      const encoder = new BinaryEncoder();
      encoder.encodeValue(3.14159);
      const decoder = new BinaryDecoder(encoder.getResult());
      const decoded = decoder.decodeValue();
      expect(decoded).toBeCloseTo(3.14159, 4);
    });

    it('should decode string', () => {
      const encoder = new BinaryEncoder();
      encoder.encodeValue('hello world');
      const decoder = new BinaryDecoder(encoder.getResult());
      const decoded = decoder.decodeValue();
      expect(decoded).toBe('hello world');
    });
  });

  describe('decodeValue - complex types', () => {
    it('should decode array', () => {
      const encoder = new BinaryEncoder();
      encoder.encodeValue([1, 2, 3, 4, 5]);
      const decoder = new BinaryDecoder(encoder.getResult());
      const decoded = decoder.decodeValue();
      expect(decoded).toEqual([1, 2, 3, 4, 5]);
    });

    it('should decode map', () => {
      const encoder = new BinaryEncoder();
      encoder.encodeValue({ key: 'value', num: 42 });
      const decoder = new BinaryDecoder(encoder.getResult());
      const decoded = decoder.decodeValue();
      expect(decoded).toEqual({ key: 'value', num: 42 });
    });

    it('should decode nested structures', () => {
      const encoder = new BinaryEncoder();
      const nested = { arr: [1, 2], obj: { x: true }, str: 'test' };
      encoder.encodeValue(nested);
      const decoder = new BinaryDecoder(encoder.getResult());
      const decoded = decoder.decodeValue();
      expect(decoded).toEqual(nested);
    });
  });

  describe('edge cases', () => {
    it('should throw on unknown data type', () => {
      // Create an invalid byte sequence
      const invalidBytes = new Uint8Array([0xFF]); // Invalid type marker
      const decoder = new BinaryDecoder(invalidBytes);

      expect(() => decoder.decodeValue()).toThrow();
    });
  });

  describe('utility methods', () => {
    it('should report remaining bytes correctly', () => {
      const encoder = new BinaryEncoder();
      encoder.encodeValue(42);
      const decoder = new BinaryDecoder(encoder.getResult());

      expect(decoder.getRemainingBytes()).toBeGreaterThan(0);
      decoder.decodeValue();
      expect(decoder.isAtEnd()).toBe(true);
    });
  });
});

describe('ProtocolManager', () => {
  let manager: ProtocolManager;

  beforeEach(() => {
    manager = new ProtocolManager({ useBinary: true, compressionThreshold: 1024 });
  });

  describe('encode', () => {
    it('should encode message as binary', () => {
      const encoded = manager.encode(MESSAGE_TYPES.HANDSHAKE, { version: 2 });
      expect(encoded).toBeInstanceOf(Uint8Array);
    });

    it('should encode message as JSON when binary disabled', () => {
      const jsonManager = new ProtocolManager({ useBinary: false });
      const encoded = jsonManager.encode(MESSAGE_TYPES.HANDSHAKE, { version: 2 });
      expect(typeof encoded).toBe('string');
    });

    it('should increment messageId for each message', () => {
      const encoded1 = manager.encode(MESSAGE_TYPES.PING, {});
      const encoded2 = manager.encode(MESSAGE_TYPES.PING, {});

      // Different messageIds should result in different encoded data
      expect(encoded1).not.toEqual(encoded2);
    });
  });

  describe('decode', () => {
    it('should decode binary message', () => {
      const encoded = manager.encode(MESSAGE_TYPES.HANDSHAKE, { version: 2 });
      const decoded = manager.decode(encoded);

      expect(decoded.type).toBe(MESSAGE_TYPES.HANDSHAKE);
      expect(decoded.data).toEqual({ version: 2 });
    });

    it('should decode JSON message', () => {
      const jsonStr = JSON.stringify({
        type: 'handshake',
        id: '1',
        timestamp: Date.now(),
        data: { version: 2 },
      });

      const decoded = manager.decode(jsonStr);
      expect(decoded.type).toBe(MESSAGE_TYPES.HANDSHAKE);
    });

    it('should decode ArrayBuffer', () => {
      const encoded = manager.encode(MESSAGE_TYPES.PING, { timestamp: Date.now() });
      const arrayBuffer = encoded.buffer.slice(encoded.byteOffset, encoded.byteOffset + encoded.byteLength);

      const decoded = manager.decode(arrayBuffer);
      expect(decoded.type).toBe(MESSAGE_TYPES.PING);
    });
  });

  describe('createHandshake', () => {
    it('should create a handshake message', () => {
      const handshake = manager.createHandshake();

      expect(handshake).toBeInstanceOf(Uint8Array);
      expect(handshake.length).toBeGreaterThan(16);
    });
  });

  describe('estimateSize', () => {
    it('should estimate message size', () => {
      const estimate = manager.estimateSize({ key: 'value', arr: [1, 2, 3] });
      expect(estimate).toBeGreaterThan(0);
    });
  });

  describe('shouldCompress', () => {
    it('should return true for large messages', () => {
      const largeData = new Uint8Array(2048);
      expect(manager.shouldCompress(largeData)).toBe(true);
    });

    it('should return false for small messages', () => {
      const smallData = new Uint8Array(100);
      expect(manager.shouldCompress(smallData)).toBe(false);
    });
  });

  describe('getVersionInfo', () => {
    it('should return version information', () => {
      const info = manager.getVersionInfo();

      expect(info.version).toBe(PROTOCOL_VERSION);
      expect(info.minCompatibleVersion).toBeDefined();
      expect(info.binary).toBe(true);
    });
  });
});

describe('BandwidthTracker', () => {
  let tracker: BandwidthTracker;

  beforeEach(() => {
    tracker = new BandwidthTracker();
  });

  describe('trackSent', () => {
    it('should track sent bytes', () => {
      tracker.trackSent(100, 'binary');
      const stats = tracker.getStats();

      expect(stats.total.sent).toBe(100);
      expect(stats.formats.binary).toBe(100);
    });

    it('should track different formats separately', () => {
      tracker.trackSent(100, 'binary');
      tracker.trackSent(200, 'json');
      tracker.trackSent(50, 'compressed');

      const stats = tracker.getStats();
      expect(stats.formats.binary).toBe(100);
      expect(stats.formats.json).toBe(200);
      expect(stats.formats.compressed).toBe(50);
    });

    it('should track message count', () => {
      tracker.trackSent(100, 'binary');
      tracker.trackSent(200, 'json');

      const stats = tracker.getStats();
      expect(stats.total.messagesSent).toBe(2);
    });
  });

  describe('trackReceived', () => {
    it('should track received bytes', () => {
      tracker.trackReceived(150);
      const stats = tracker.getStats();

      expect(stats.total.received).toBe(150);
      expect(stats.total.messagesReceived).toBe(1);
    });
  });

  describe('getStats', () => {
    it('should calculate savings percentage', () => {
      tracker.trackSent(1000, 'json');
      tracker.trackSent(600, 'binary');

      const stats = tracker.getStats();
      expect(stats.performance.savingsPercent).toBeCloseTo(40, 0);
    });

    it('should calculate average message size', () => {
      tracker.trackSent(100, 'binary');
      tracker.trackSent(200, 'binary');

      const stats = tracker.getStats();
      expect(stats.performance.avgMessageSize).toBe(150);
    });

    it('should calculate throughput', () => {
      tracker.trackSent(1000, 'binary');

      const stats = tracker.getStats();
      expect(stats.performance.throughputbps).toBeGreaterThan(0);
    });

    it('should return zero savings when no json tracked', () => {
      tracker.trackSent(100, 'binary');

      const stats = tracker.getStats();
      expect(stats.performance.savingsPercent).toBe(0);
    });
  });

  describe('reset', () => {
    it('should reset all stats', () => {
      tracker.trackSent(100, 'binary');
      tracker.trackReceived(50);

      tracker.reset();

      const stats = tracker.getStats();
      expect(stats.total.sent).toBe(0);
      expect(stats.total.received).toBe(0);
      expect(stats.total.messagesSent).toBe(0);
      expect(stats.total.messagesReceived).toBe(0);
    });
  });
});
