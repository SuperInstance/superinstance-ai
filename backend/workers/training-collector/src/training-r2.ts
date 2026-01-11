/**
 * Training R2 Module
 *
 * R2 object storage for large dataset exports and archival.
 * Handles storage, retrieval, and management of exported training data.
 *
 * Use Cases:
 * - Store large exports (>10MB) instead of returning in response
 * - Archive historical training datasets
 * - Store model checkpoints and training artifacts
 */

import type { R2Bucket } from '@cloudflare/workers-types';

// ============================================================================
// Types
// ============================================================================

export interface R2UploadOptions {
  key: string;
  data: string | ArrayBuffer | ReadableStream;
  contentType?: string;
  metadata?: Record<string, string>;
  customTags?: Array<{ key: string; value: string }>;
}

export interface R2ObjectInfo {
  key: string;
  size: number;
  uploaded: Date;
  contentType?: string;
  metadata?: Record<string, string>;
}

export interface ExportMetadata {
  studentId: string;
  format: string;
  recordCount: number;
  exportTimestamp: string;
  filters?: {
    minQuality?: string;
    minConfidence?: number;
    decisionTypes?: string[];
  };
  anonymized?: boolean;
}

// ============================================================================
// Upload Functions
// ============================================================================

/**
 * Upload training data export to R2.
 *
 * @param bucket R2 bucket
 * @param options Upload options
 * @returns Object info with key and size
 */
export async function uploadExport(
  bucket: R2Bucket,
  options: R2UploadOptions & { metadata?: ExportMetadata }
): Promise<{ key: string; size: number }> {
  const httpMetadata: any = {};

  if (options.contentType) {
    httpMetadata.contentType = options.contentType;
  }

  // Add export metadata as custom metadata
  const metadata: Record<string, string> = {
    uploadedAt: new Date().toISOString(),
    ...options.metadata,
  };

  await bucket.put(options.key, options.data, {
    httpMetadata,
    customMetadata: metadata,
    customTags: options.customTags,
  });

  // Get object info to return size
  const object = await bucket.head(options.key);
  if (!object) {
    throw new Error(`Failed to upload object: ${options.key}`);
  }

  return {
    key: options.key,
    size: object.size,
  };
}

/**
 * Upload export with automatic key generation.
 */
export async function uploadExportWithKey(
  bucket: R2Bucket,
  studentId: string,
  format: string,
  data: string | ArrayBuffer | ReadableStream,
  metadata?: Partial<ExportMetadata>
): Promise<string> {
  const timestamp = Date.now();
  const extension = getFileExtension(format);
  const key = `exports/${studentId}/${format}/${timestamp}${extension}`;

  await uploadExport(bucket, {
    key,
    data,
    contentType: getContentType(format),
    metadata: {
      studentId,
      format,
      exportTimestamp: new Date().toISOString(),
      ...metadata,
    } as ExportMetadata,
  });

  return key;
}

// ============================================================================
// Download Functions
// ============================================================================

/**
 * Download training data export from R2.
 *
 * @param bucket R2 bucket
 * @param key Object key
 * @returns Object with data and metadata
 */
export async function downloadExport(
  bucket: R2Bucket,
  key: string
): Promise<{
  data: ReadableStream;
  metadata: ExportMetadata | null;
  size: number;
  contentType: string;
}> {
  const object = await bucket.get(key);

  if (!object) {
    throw new Error(`Object not found: ${key}`);
  }

  // Parse metadata
  let metadata: ExportMetadata | null = null;
  if (object.customMetadata) {
    try {
      metadata = {
        studentId: object.customMetadata.studentId || '',
        format: object.customMetadata.format || '',
        recordCount: parseInt(object.customMetadata.recordCount || '0'),
        exportTimestamp: object.customMetadata.uploadedAt || '',
        filters: object.customMetadata.filters
          ? JSON.parse(object.customMetadata.filters)
          : undefined,
        anonymized: object.customMetadata.anonymized === 'true',
      };
    } catch {
      // Metadata parse failed, use null
    }
  }

  return {
    data: object.body,
    metadata,
    size: object.size,
    contentType: object.httpMetadata?.contentType || 'application/octet-stream',
  };
}

/**
 * Download export as text (for JSON/JSONL/CSV).
 */
export async function downloadExportAsText(
  bucket: R2Bucket,
  key: string
): Promise<{
  text: string;
  metadata: ExportMetadata | null;
  size: number;
}> {
  const result = await downloadExport(bucket, key);
  const text = await streamToString(result.data);

  return {
    text,
    metadata: result.metadata,
    size: result.size,
  };
}

// ============================================================================
// List and Search Functions
// ============================================================================

/**
 * List all exports for a student.
 */
export async function listStudentExports(
  bucket: R2Bucket,
  studentId: string,
  limit = 100
): Promise<R2ObjectInfo[]> {
  const listed = await bucket.list({
    prefix: `exports/${studentId}/`,
    limit,
  });

  return (listed.objects || []).map(obj => ({
    key: obj.key,
    size: obj.size,
    uploaded: new Date(obj.uploaded),
    contentType: obj.httpMetadata?.contentType,
    metadata: obj.customMetadata as Record<string, string> | undefined,
  }));
}

/**
 * List all exports across all students.
 */
export async function listAllExports(
  bucket: R2Bucket,
  limit = 1000
): Promise<R2ObjectInfo[]> {
  const listed = await bucket.list({
    prefix: 'exports/',
    limit,
  });

  return (listed.objects || []).map(obj => ({
    key: obj.key,
    size: obj.size,
    uploaded: new Date(obj.uploaded),
    contentType: obj.httpMetadata?.contentType,
    metadata: obj.customMetadata as Record<string, string> | undefined,
  }));
}

/**
 * List exports by format.
 */
export async function listExportsByFormat(
  bucket: R2Bucket,
  format: string,
  limit = 100
): Promise<R2ObjectInfo[]> {
  const listed = await bucket.list({
    prefix: `exports/`,
    limit,
  });

  // Filter by format in key path
  return (listed.objects || [])
    .filter(obj => obj.key.includes(`/${format}/`))
    .map(obj => ({
      key: obj.key,
      size: obj.size,
      uploaded: new Date(obj.uploaded),
      contentType: obj.httpMetadata?.contentType,
      metadata: obj.customMetadata as Record<string, string> | undefined,
    }));
}

// ============================================================================
// Management Functions
// ============================================================================

/**
 * Delete an export from R2.
 */
export async function deleteExport(
  bucket: R2Bucket,
  key: string
): Promise<boolean> {
  await bucket.delete(key);
  return true;
}

/**
 * Delete all exports for a student.
 */
export async function deleteStudentExports(
  bucket: R2Bucket,
  studentId: string
): Promise<number> {
  const exports = await listStudentExports(bucket, studentId, 1000);

  if (exports.length === 0) {
    return 0;
  }

  const keys = exports.map(e => e.key);
  await bucket.delete(keys);

  return keys.length;
}

/**
 * Delete exports older than specified days.
 */
export async function deleteOldExports(
  bucket: R2Bucket,
  daysOld: number
): Promise<number> {
  const cutoff = Date.now() - (daysOld * 24 * 60 * 60 * 1000);
  const exports = await listAllExports(bucket, 10000);

  const toDelete = exports.filter(e => e.uploaded.getTime() < cutoff);

  if (toDelete.length === 0) {
    return 0;
  }

  const keys = toDelete.map(e => e.key);
  await bucket.delete(keys);

  return keys.length;
}

/**
 * Get storage usage statistics.
 */
export async function getStorageUsage(
  bucket: R2Bucket
): Promise<{
  totalObjects: number;
  totalBytes: number;
  byStudent: Record<string, { count: number; bytes: number }>;
  byFormat: Record<string, { count: number; bytes: number }>;
}> {
  const exports = await listAllExports(bucket, 10000);

  const byStudent: Record<string, { count: number; bytes: number }> = {};
  const byFormat: Record<string, { count: number; bytes: number }> = {};
  let totalBytes = 0;

  for (const exp of exports) {
    // Extract student ID from key
    const parts = exp.key.split('/');
    const studentId = parts[2] || 'unknown';

    if (!byStudent[studentId]) {
      byStudent[studentId] = { count: 0, bytes: 0 };
    }
    byStudent[studentId].count++;
    byStudent[studentId].bytes += exp.size;

    // Extract format from key
    const format = parts[3] || 'unknown';
    if (!byFormat[format]) {
      byFormat[format] = { count: 0, bytes: 0 };
    }
    byFormat[format].count++;
    byFormat[format].bytes += exp.size;

    totalBytes += exp.size;
  }

  return {
    totalObjects: exports.length,
    totalBytes,
    byStudent,
    byFormat,
  };
}

// ============================================================================
// Helper Functions
// ============================================================================

async function streamToString(stream: ReadableStream): Promise<string> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
  }

  const combined = new Uint8Array(chunks.reduce((acc, chunk) => acc + chunk.length, 0));
  let position = 0;
  for (const chunk of chunks) {
    combined.set(chunk, position);
    position += chunk.length;
  }

  return new TextDecoder().decode(combined);
}

function getFileExtension(format: string): string {
  switch (format.toLowerCase()) {
    case 'json':
      return '.json';
    case 'jsonl':
      return '.jsonl';
    case 'csv':
      return '.csv';
    case 'parquet':
      return '.parquet';
    default:
      return '.dat';
  }
}

function getContentType(format: string): string {
  switch (format.toLowerCase()) {
    case 'json':
      return 'application/json';
    case 'jsonl':
      return 'application/jsonl';
    case 'csv':
      return 'text/csv';
    case 'parquet':
      return 'application/octet-stream';
    default:
      return 'application/octet-stream';
  }
}
