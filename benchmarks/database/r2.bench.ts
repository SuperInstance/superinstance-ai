/**
 * R2 Storage Benchmarks
 *
 * Measures R2 object storage performance including:
 * - Upload speeds for various file sizes
 * - Download speeds
 * - Metadata operations
 * - List operations
 * - Multipart upload performance
 *
 * Target: Upload > 5 MB/s, Download > 10 MB/s
 */

import { bench, describe } from 'vitest';
import { MockR2Bucket } from '../common';

/**
 * R2 Upload Performance Tests
 */
describe('R2 - Upload Performance', () => {
  const mockR2 = new MockR2Bucket();

  bench('PUT - small file (1KB)', async () => {
    const data = new ArrayBuffer(1024);
    await mockR2.put(`small-${Date.now()}.txt`, data);
  });

  bench('PUT - medium file (100KB)', async () => {
    const data = new ArrayBuffer(100 * 1024);
    await mockR2.put(`medium-${Date.now()}.txt`, data);
  });

  bench('PUT - large file (1MB)', async () => {
    const data = new ArrayBuffer(1024 * 1024);
    await mockR2.put(`large-${Date.now()}.bin`, data);
  });

  bench('PUT - very large file (5MB)', async () => {
    const data = new ArrayBuffer(5 * 1024 * 1024);
    await mockR2.put(`very-large-${Date.now()}.bin`, data);
  });

  bench('PUT - with metadata', async () => {
    const data = new ArrayBuffer(1024);
    await mockR2.put(`with-metadata-${Date.now()}.txt`, data, {
      customMetadata: {
        contentType: 'text/plain',
        uploadedBy: 'user-123',
        sessionId: 'session-456',
      },
    });
  });

  bench('PUT - with httpMetadata', async () => {
    const data = new ArrayBuffer(1024);
    await mockR2.put(`with-http-meta-${Date.now()}.json`, data, {
      httpMetadata: { contentType: 'application/json' },
    });
  });

  bench('PUT - string content', async () => {
    const content = 'x'.repeat(1024);
    await mockR2.put(`string-${Date.now()}.txt`, content);
  });

  bench('PUT - ReadableStream', async () => {
    const stream = new ReadableStream({
      start(controller) {
        const chunk = new Uint8Array(1024);
        controller.enqueue(chunk);
        controller.close();
      },
    });
    await mockR2.put(`stream-${Date.now()}.bin`, stream);
  });
});

/**
 * R2 Download Performance Tests
 */
describe('R2 - Download Performance', () => {
  const mockR2 = new MockR2Bucket();

  bench('GET - small file (1KB)', async () => {
    await mockR2.get('small-1kb.txt');
  });

  bench('GET - medium file (100KB)', async () => {
    await mockR2.get('medium-100kb.txt');
  });

  bench('GET - large file (1MB)', async () => {
    await mockR2.get('large-1mb.bin');
  });

  bench('GET - very large file (5MB)', async () => {
    await mockR2.get('very-large-5mb.bin');
  });

  bench('GET - non-existent key', async () => {
    await mockR2.get(`nonexistent-${Date.now()}.txt`);
  });
});

/**
 * R2 Metadata Operations
 */
describe('R2 - Metadata Operations', () => {
  const mockR2 = new MockR2Bucket();

  bench('HEAD - check object exists', async () => {
    const obj = await mockR2.get('existing-file.txt');
    return obj !== null;
  });

  bench('PUT - update metadata only', async () => {
    const data = new ArrayBuffer(1024);
    await mockR2.put(`meta-update-${Date.now()}.txt`, data, {
      customMetadata: { version: '2.0', updated: Date.now().toString() },
    });
  });
});

/**
 * R2 List Operations
 */
describe('R2 - List Operations', () => {
  const mockR2 = new MockR2Bucket();

  bench('LIST - all objects', async () => {
    await mockR2.list();
  });

  bench('LIST - with prefix', async () => {
    await mockR2.list({ prefix: 'sessions/' });
  });

  bench('LIST - with prefix and limit', async () => {
    await mockR2.list({ prefix: 'sessions/', limit: 50 });
  });

  bench('LIST - with limit only', async () => {
    await mockR2.list({ limit: 100 });
  });
});

/**
 * R2 Delete Operations
 */
describe('R2 - Delete Operations', () => {
  const mockR2 = new MockR2Bucket();

  bench('DELETE - single object', async () => {
    const key = `delete-${Date.now()}.txt`;
    await mockR2.put(key, new ArrayBuffer(1024));
    await mockR2.delete(key);
  });

  bench('DELETE - multiple objects (sequential)', async () => {
    const keys = Array.from({ length: 10 }, (_, i) => `multi-delete-${Date.now()}-${i}.txt`);
    await Promise.all(keys.map(key => mockR2.put(key, new ArrayBuffer(1024))));

    for (const key of keys) {
      await mockR2.delete(key);
    }
  });

  bench('DELETE - multiple objects (parallel)', async () => {
    const keys = Array.from({ length: 10 }, (_, i) => `parallel-delete-${Date.now()}-${i}.txt`);
    await Promise.all(keys.map(key => mockR2.put(key, new ArrayBuffer(1024))));

    await Promise.all(keys.map(key => mockR2.delete(key)));
  });
});

/**
 * R2 Asset Storage Patterns
 */
describe('R2 - Asset Storage Patterns', () => {
  const mockR2 = new MockR2Bucket();

  bench('store Godot scene file (.tscn)', async () => {
    const sceneData = `[gd_scene load_steps=2 format=3 uid="uid://xxxxxxxx"]
    [ext_resource type="Script" path="res://script.gd" id="1_xxxxx"]
    [node name="Node3D" type="Node3D"]
    `.repeat(100); // Simulate ~10KB scene file

    await mockR2.put(`scenes/scene-${Date.now()}.tscn`, sceneData, {
      customMetadata: { type: 'godot-scene', version: '4.3' },
    });
  });

  bench('store Godot script file (.gd)', async () => {
    const scriptData = `extends Node3D

func _ready():
    print("Hello from Godot!")

func _process(delta):
    rotation.y += delta
    `.repeat(50); // Simulate ~2KB script file

    await mockR2.put(`scripts/script-${Date.now()}.gd`, scriptData, {
      customMetadata: { type: 'gdscript' },
    });
  });

  bench('store 3D model (.glb)', async () => {
    // Simulate GLB binary data (typically 1-5MB)
    const modelData = new ArrayBuffer(1024 * 1024);
    await mockR2.put(`models/model-${Date.now()}.glb`, modelData, {
      customMetadata: { type: 'glb-model', compressed: 'true' },
    });
  });

  bench('store texture image (.png)', async () => {
    // Simulate PNG texture (typically 512KB-2MB)
    const textureData = new ArrayBuffer(512 * 1024);
    await mockR2.put(`textures/texture-${Date.now()}.png`, textureData, {
      httpMetadata: { contentType: 'image/png' },
    });
  });

  bench('store audio file (.ogg)', async () => {
    // Simulate OGG audio (typically 100KB-1MB)
    const audioData = new ArrayBuffer(256 * 1024);
    await mockR2.put(`audio/audio-${Date.now()}.ogg`, audioData, {
      httpMetadata: { contentType: 'audio/ogg' },
    });
  });
});

/**
 * R2 Training Data Storage
 */
describe('R2 - Training Data Storage', () => {
  const mockR2 = new MockR2Bucket();

  bench('store training batch JSON', async () => {
    const batchData = {
      batchId: `batch-${Date.now()}`,
      timestamp: Date.now(),
      decisions: Array.from({ length: 100 }, (_, i) => ({
        sessionId: `session-${i}`,
        agent: 'captain',
        input: `Question ${i}`,
        output: `Answer ${i}`,
        outcome: Math.random(),
      })),
    };

    await mockR2.put(
      `training/batches/${Date.now()}.json`,
      JSON.stringify(batchData),
      { httpMetadata: { contentType: 'application/json' } }
    );
  });

  bench('store training batch compressed', async () => {
    // Simulate compressed training data
    const compressedData = new ArrayBuffer(50 * 1024);
    await mockR2.put(
      `training/compressed/batch-${Date.now}.dat`,
      compressedData,
      { customMetadata: { compressed: 'gzip', originalSize: '500000' } }
    );
  });

  bench('append to training log', async () => {
    const logEntry = {
      timestamp: Date.now(),
      event: 'decision',
      agent: 'teacher',
      outcome: 0.85,
    };

    // In real R2, you'd need to read, modify, and write
    const key = `training/logs/session-${Date.now()}.jsonl`;
    const entry = JSON.stringify(logEntry) + '\n';
    await mockR2.put(key, entry);
  });
});

/**
 * R2 Bazaar Asset Storage
 */
describe('R2 - Bazaar Asset Storage', () => {
  const mockR2 = new MockR2Bucket();

  bench('publish creation to bazaar', async () => {
    const creation = {
      millfile: {
        meta: {
          title: 'Circuit Simulator',
          author: 'learner123',
          quality: 2,
        },
        simulation: {
          godotVersion: '4.3',
          scene: 'circuit_simulator.tscn',
        },
      },
      files: ['scene.tscn', 'script.gd', 'preview.png'],
    };

    await mockR2.put(
      `bazaar/creations/${Date.now()}/millfile.json`,
      JSON.stringify(creation),
      { httpMetadata: { contentType: 'application/json' } }
    );
  });

  bench('store creation preview image', async () => {
    const previewData = new ArrayBuffer(256 * 1024); // 256KB preview
    await mockR2.put(
      `bazaar/previews/creation-${Date.now()}.png`,
      previewData,
      { httpMetadata: { contentType: 'image/png' } }
    );
  });

  bench('download creation package', async () => {
    await mockR2.get('bazaar/packages/circuit-simulator-v1.zip');
  });
});

/**
 * R2 Concurrent Operations
 */
describe('R2 - Concurrent Operations', () => {
  const mockR2 = new MockR2Bucket();

  bench('concurrent uploads (10 parallel)', async () => {
    await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        mockR2.put(`concurrent-${Date.now()}-${i}.txt`, new ArrayBuffer(1024 * 1024))
      )
    );
  });

  bench('concurrent downloads (10 parallel)', async () => {
    await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        mockR2.get(`file-${i}.bin`)
      )
    );
  });

  bench('concurrent mixed operations', async () => {
    await Promise.all([
      ...Array.from({ length: 5 }, (_, i) =>
        mockR2.put(`upload-${Date.now()}-${i}.txt`, new ArrayBuffer(1024))
      ),
      ...Array.from({ length: 5 }, (_, i) =>
        mockR2.get(`existing-${i}.bin`)
      ),
      ...Array.from({ length: 3 }, (_, i) =>
        mockR2.delete(`delete-${i}.txt`)
      ),
    ]);
  });
});

/**
 * R2 Multipart Upload Simulation
 */
describe('R2 - Multipart Upload', () => {
  const mockR2 = new MockR2Bucket();

  bench('multipart upload - small file (100 parts of 10KB)', async () => {
    const totalSize = 100 * 10 * 1024;
    const parts = 100;

    // Simulate uploading parts
    await Promise.all(
      Array.from({ length: parts }, async (part) => {
        const partData = new ArrayBuffer(10 * 1024);
        // In real R2, you'd use createMultipartUpload and uploadPart
        return new Promise((resolve) => setTimeout(resolve, 10 + Math.random() * 20));
      })
    );

    // Simulate complete multipart upload
    const data = new ArrayBuffer(totalSize);
    await mockR2.put(`multipart-${Date.now()}.bin`, data);
  });

  bench('multipart upload - large file (500 parts of 10KB)', async () => {
    const totalSize = 500 * 10 * 1024;
    const parts = 500;

    // Simulate uploading parts in parallel batches
    const batchSize = 50;
    for (let batch = 0; batch < parts / batchSize; batch++) {
      await Promise.all(
        Array.from({ length: batchSize }, async () => {
          return new Promise((resolve) => setTimeout(resolve, 10 + Math.random() * 20));
        })
      );
    }

    const data = new ArrayBuffer(totalSize);
    await mockR2.put(`multipart-large-${Date.now()}.bin`, data);
  });
});

/**
 * R2 Throughput Tests
 */
describe('R2 - Throughput', () => {
  const mockR2 = new MockR2Bucket();

  bench('upload throughput - 10 files of 1MB each', async () => {
    await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        mockR2.put(`throughput-${Date.now()}-${i}.bin`, new ArrayBuffer(1024 * 1024))
      )
    );
  });

  bench('upload throughput - 50 files of 100KB each', async () => {
    await Promise.all(
      Array.from({ length: 50 }, (_, i) =>
        mockR2.put(`throughput-${Date.now()}-${i}.bin`, new ArrayBuffer(100 * 1024))
      )
    );
  });

  bench('download throughput - 10 files of 1MB each', async () => {
    await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        mockR2.get(`file-${i}.bin`)
      )
    );
  });

  bench('download throughput - 50 files of 100KB each', async () => {
    await Promise.all(
      Array.from({ length: 50 }, (_, i) =>
        mockR2.get(`file-${i}.bin`)
      )
    );
  });
});

/**
 * R2 Edge Case Tests
 */
describe('R2 - Edge Cases', () => {
  const mockR2 = new MockR2Bucket();

  bench('empty file upload', async () => {
    await mockR2.put(`empty-${Date.now()}.txt`, new ArrayBuffer(0));
  });

  bench('very long key name', async () => {
    const longKey = 'a'.repeat(500) + `-${Date.now()}.txt`;
    await mockR2.put(longKey, new ArrayBuffer(1024));
  });

  bench('special characters in key', async () => {
    await mockR2.put(`special-${Date.now()}/path/with/slashes/file name.txt`, new ArrayBuffer(1024));
  });

  bench('unicode characters in key', async () => {
    await mockR2.put(`unicode-${Date.now()}/path/\u4e2d\u6587/file-\u00e9.txt`, new ArrayBuffer(1024));
  });
});
