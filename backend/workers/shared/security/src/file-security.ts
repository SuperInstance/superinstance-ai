/**
 * Secure File Upload/Download Handlers
 *
 * Production-grade file security for SuperInstance.AI
 */

import * as path from 'path';
import * as crypto from 'crypto';
import { InputValidator, ALLOWED_FILE_TYPES, ALLOWED_EXTENSIONS, SECURITY_LIMITS } from './input-validation';

export interface SecureFileUploadOptions {
  maxSize?: number;
  allowedTypes?: string[];
  allowedExtensions?: string[];
  sanitizeFilename?: boolean;
  virusScan?: boolean;
  storageDirectory: string;
}

export interface SecureFileDownloadOptions {
  validatePath?: boolean;
  allowDirectories?: string[];
  contentType?: string;
  contentDisposition?: 'inline' | 'attachment';
}

export interface UploadedFile {
  originalName: string;
  safeName: string;
  path: string;
  size: number;
  mimeType: string;
  checksum: string;
  uploadedAt: Date;
}

/**
 * Secure File Upload Handler
 */
export class SecureFileUpload {
  private config: Required<SecureFileUploadOptions>;

  constructor(options: SecureFileUploadOptions) {
    this.config = {
      maxSize: options.maxSize || 50 * 1024 * 1024, // 50MB
      allowedTypes: options.allowedTypes || [],
      allowedExtensions: options.allowedExtensions || [],
      sanitizeFilename: options.sanitizeFilename !== false,
      virusScan: options.virusScan || false,
      storageDirectory: options.storageDirectory,
    };
  }

  /**
   * Handle file upload with security checks
   */
  async uploadFile(
    file: {
      name: string;
      data: Buffer | Uint8Array;
      mimetype?: string;
    },
    userId?: string
  ): Promise<UploadedFile> {
    // Step 1: Validate file metadata
    const validation = this.validateFile(file);
    if (!validation.valid) {
      throw new Error(`File validation failed: ${validation.errors.join(', ')}`);
    }

    // Step 2: Sanitize filename
    const safeName = this.sanitizeFilename(file.name);

    // Step 3: Generate unique filename
    const uniqueFilename = this.generateUniqueFilename(safeName, userId);
    const filePath = path.join(this.config.storageDirectory, uniqueFilename);

    // Step 4: Validate file path
    const pathValidation = InputValidator.validatePath(filePath, [this.config.storageDirectory]);
    if (!pathValidation.valid) {
      throw new Error(`Path validation failed: ${pathValidation.errors.join(', ')}`);
    }

    // Step 5: Calculate checksum
    const checksum = crypto.createHash('sha256').update(file.data).digest('hex');

    // Step 6: Scan for malware (if enabled)
    if (this.config.virusScan) {
      const isClean = await this.scanForMalware(file.data);
      if (!isClean) {
        throw new Error('File rejected: Potential malware detected');
      }
    }

    // Step 7: Write file with restricted permissions
    await this.writeFileSecure(filePath, file.data);

    return {
      originalName: file.name,
      safeName: uniqueFilename,
      path: filePath,
      size: file.data.length,
      mimeType: file.mimetype || 'application/octet-stream',
      checksum,
      uploadedAt: new Date(),
    };
  }

  /**
   * Validate file before upload
   */
  private validateFile(file: {
    name: string;
    data: Buffer | Uint8Array;
    mimetype?: string;
  }): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    // Check file size
    if (file.data.length > this.config.maxSize) {
      errors.push(`File size ${file.data.length} exceeds maximum ${this.config.maxSize}`);
    }

    // Check file extension
    const ext = path.extname(file.name).toLowerCase();
    if (this.config.allowedExtensions.length > 0) {
      if (!this.config.allowedExtensions.includes(ext)) {
        errors.push(`File extension ${ext} is not allowed`);
      }
    }

    // Check MIME type
    if (this.config.allowedTypes.length > 0 && file.mimetype) {
      if (!this.config.allowedTypes.includes(file.mimetype)) {
        errors.push(`MIME type ${file.mimetype} is not allowed`);
      }
    }

    // Check for suspicious file names
    const suspiciousPatterns = [
      /\.php\d*$/i,
      /\.phtml$/i,
      /\.exe$/i,
      /\.bat$/i,
      /\.sh$/i,
      /\.cmd$/i,
      /\.scr$/i,
      /\.vb$/i,
      /\.js$/i,
    ];

    for (const pattern of suspiciousPatterns) {
      if (pattern.test(file.name)) {
        errors.push('Suspicious file type detected');
        break;
      }
    }

    // Validate magic bytes (file signature)
    const magicByteValidation = this.validateMagicBytes(file.data, ext);
    if (!magicByteValidation.valid) {
      errors.push(...magicByteValidation.errors);
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * Sanitize filename
   */
  private sanitizeFilename(filename: string): string {
    // Remove path separators
    let safe = filename.replace(/[\/\\]/g, '');

    // Remove control characters
    safe = safe.replace(/[\x00-\x1F\x7F]/g, '');

    // Remove dangerous characters
    safe = safe.replace(/[<>:"|?*]/g, '');

    // Replace multiple spaces with single space
    safe = safe.replace(/\s+/g, ' ');

    // Trim whitespace
    safe = safe.trim();

    // Limit length
    if (safe.length > 255) {
      const ext = path.extname(safe);
      const nameWithoutExt = path.basename(safe, ext);
      safe = nameWithoutExt.slice(0, 255 - ext.length) + ext;
    }

    return safe || 'unnamed';
  }

  /**
   * Generate unique filename
   */
  private generateUniqueFilename(safeName: string, userId?: string): string {
    const ext = path.extname(safeName);
    const baseName = path.basename(safeName, ext);

    const timestamp = Date.now();
    const random = crypto.randomBytes(8).toString('hex');
    const userSuffix = userId ? `_${userId.slice(0, 8)}` : '';

    return `${baseName}_${timestamp}_${random}${userSuffix}${ext}`;
  }

  /**
   * Validate file magic bytes
   */
  private validateMagicBytes(data: Buffer, ext: string): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (data.length < 4) {
      errors.push('File too small to validate');
      return { valid: false, errors };
    }

    const magicBytes = data.slice(0, 12);
    const valid = true;

    // Common file signatures
    const signatures: Record<string, number[]> = {
      '.jpg': [0xFF, 0xD8, 0xFF],
      '.jpeg': [0xFF, 0xD8, 0xFF],
      '.png': [0x89, 0x50, 0x4E, 0x47],
      '.gif': [0x47, 0x49, 0x46],
      '.pdf': [0x25, 0x50, 0x44, 0x46],
      '.zip': [0x50, 0x4B, 0x03, 0x04],
      '.mp3': [0x49, 0x44, 0x33],
      '.wav': [0x52, 0x49, 0x46, 0x46],
      '.ogg': [0x4F, 0x67, 0x67, 0x53],
      '.webp': [0x52, 0x49, 0x46, 0x46],
      '.glb': [0x67, 0x6C, 0x54, 0x46],
      '.gltf': [], // JSON based
    };

    const extLower = ext.toLowerCase();
    if (signatures[extLower]) {
      const expected = signatures[extLower];
      if (expected.length > 0) {
        for (let i = 0; i < expected.length; i++) {
          if (magicBytes[i] !== expected[i]) {
            errors.push(`File signature does not match extension ${ext}`);
            break;
          }
        }
      }
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * Scan for malware (placeholder)
   */
  private async scanForMalware(data: Buffer): Promise<boolean> {
    // In production, integrate with ClamAV or similar
    // For now, just do basic checks

    // Check for suspicious patterns
    const suspiciousPatterns = [
      /<script/i,
      /eval\s*\(/i,
      /base64_decode/i,
      /shell_exec/i,
      /system\s*\(/i,
    ];

    const content = data.toString('utf-8', 0, Math.min(1024, data.length));
    for (const pattern of suspiciousPatterns) {
      if (pattern.test(content)) {
        return false;
      }
    }

    return true;
  }

  /**
   * Write file with secure permissions
   */
  private async writeFileSecure(filePath: string, data: Buffer | Uint8Array): Promise<void> {
    const fs = await import('fs/promises');

    // Write with restricted permissions (owner read/write only)
    await fs.writeFile(filePath, data, { mode: 0o600 });
  }

  /**
   * Clean up old files
   */
  async cleanupOldFiles(maxAge: number = 7 * 24 * 60 * 60 * 1000): Promise<number> {
    const fs = await import('fs/promises');
    let cleanedCount = 0;

    try {
      const files = await fs.readdir(this.config.storageDirectory);

      for (const file of files) {
        const filePath = path.join(this.config.storageDirectory, file);
        const stats = await fs.stat(filePath);
        const age = Date.now() - stats.mtimeMs;

        if (age > maxAge) {
          await fs.unlink(filePath);
          cleanedCount++;
        }
      }
    } catch (error) {
      console.error('Error cleaning up old files:', error);
    }

    return cleanedCount;
  }
}

/**
 * Secure File Download Handler
 */
export class SecureFileDownload {
  private config: Required<SecureFileDownloadOptions>;

  constructor(options: SecureFileDownloadOptions = {}) {
    this.config = {
      validatePath: options.validatePath !== false,
      allowDirectories: options.allowDirectories || [],
      contentType: options.contentType || 'application/octet-stream',
      contentDisposition: options.contentDisposition || 'attachment',
    };
  }

  /**
   * Handle file download with security checks
   */
  async downloadFile(filePath: string): Promise<{
    data: Buffer;
    contentType: string;
    contentDisposition: string;
    filename: string;
  }> {
    // Step 1: Validate path
    if (this.config.validatePath) {
      const validation = InputValidator.validatePath(filePath, this.config.allowDirectories);
      if (!validation.valid) {
        throw new Error(`Path validation failed: ${validation.errors.join(', ')}`);
      }
    }

    // Step 2: Check file exists
    const fs = await import('fs/promises');
    let stats;
    try {
      stats = await fs.stat(filePath);
    } catch {
      throw new Error('File not found');
    }

    // Step 3: Check it's a file (not directory)
    if (!stats.isFile()) {
      throw new Error('Not a file');
    }

    // Step 4: Check file size
    if (stats.size > SECURITY_LIMITS.MAX_FILE_SIZE) {
      throw new Error('File too large');
    }

    // Step 5: Read file
    const data = await fs.readFile(filePath);

    // Step 6: Determine content type
    const contentType = this.getContentType(filePath);

    // Step 7: Generate content disposition
    const filename = path.basename(filePath);
    const contentDisposition = `${this.config.contentDisposition}; filename="${filename}"`;

    return {
      data,
      contentType,
      contentDisposition,
      filename,
    };
  }

  /**
   * Get content type based on file extension
   */
  private getContentType(filePath: string): string {
    const ext = path.extname(filePath).toLowerCase();
    const contentTypes: Record<string, string> = {
      '.html': 'text/html',
      '.css': 'text/css',
      '.js': 'application/javascript',
      '.json': 'application/json',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.gif': 'image/gif',
      '.webp': 'image/webp',
      '.svg': 'image/svg+xml',
      '.pdf': 'application/pdf',
      '.txt': 'text/plain',
      '.md': 'text/markdown',
      '.mp3': 'audio/mpeg',
      '.wav': 'audio/wav',
      '.ogg': 'audio/ogg',
      '.mp4': 'video/mp4',
      '.webm': 'video/webm',
      '.glb': 'model/gltf-binary',
      '.gltf': 'model/gltf+json',
      '.obj': 'model/obj',
      '.gdshader': 'text/x-gdshader',
    };

    return contentTypes[ext] || this.config.contentType;
  }

  /**
   * Create download response headers
   */
  createDownloadHeaders(fileInfo: {
    contentType: string;
    contentDisposition: string;
    filename: string;
    size: number;
  }): Record<string, string> {
    return {
      'Content-Type': fileInfo.contentType,
      'Content-Disposition': fileInfo.contentDisposition,
      'Content-Length': fileInfo.size.toString(),
      'Cache-Control': 'public, max-age=31536000',
      'X-Content-Type-Options': 'nosniff',
    };
  }
}

/**
 * Secure file storage utilities
 */
export class SecureFileStorage {
  /**
   * Create secure storage directory
   */
  static async createSecureStorage(basePath: string, subdirectory: string): Promise<string> {
    const fs = await import('fs/promises');
    const storagePath = path.join(basePath, subdirectory);

    try {
      // Create directory with restricted permissions
      await fs.mkdir(storagePath, { mode: 0o700, recursive: true });

      // Verify permissions
      const stats = await fs.stat(storagePath);

      // Ensure only owner has access
      if ((stats.mode & 0o777) !== 0o700) {
        await fs.chmod(storagePath, 0o700);
      }

      return storagePath;
    } catch (error) {
      throw new Error(`Failed to create secure storage: ${error}`);
    }
  }

  /**
   * Validate storage directory
   */
  static async validateStorageDirectory(dirPath: string): Promise<boolean> {
    const fs = await import('fs/promises');

    try {
      const stats = await fs.stat(dirPath);

      // Must be a directory
      if (!stats.isDirectory()) {
        return false;
      }

      // Should have restricted permissions
      const mode = stats.mode & 0o777;
      return mode === 0o700 || mode === 0o750;
    } catch {
      return false;
    }
  }

  /**
   * Calculate file hash
   */
  static async calculateFileHash(filePath: string, algorithm: 'sha256' | 'md5' = 'sha256'): Promise<string> {
    const fs = await import('fs/promises');
    const data = await fs.readFile(filePath);
    return crypto.createHash(algorithm).update(data).digest('hex');
  }

  /**
   * Verify file integrity
   */
  static async verifyFileIntegrity(filePath: string, expectedHash: string): Promise<boolean> {
    const actualHash = await this.calculateFileHash(filePath);
    return actualHash === expectedHash;
  }
}

/**
 * File security utilities
 */
export const FileSecurityUtils = {
  /**
   * Check if filename is safe
   */
  isFilenameSafe(filename: string): boolean {
    // Check for null bytes
    if (filename.includes('\0')) {
      return false;
    }

    // Check for path traversal
    if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
      return false;
    }

    // Check for dangerous characters
    if (/[<>:"|?*]/.test(filename)) {
      return false;
    }

    // Check length
    if (filename.length > 255) {
      return false;
    }

    return true;
  },

  /**
   * Generate safe filename
   */
  generateSafeFilename(originalName: string): string {
    const ext = path.extname(originalName);
    const baseName = path.basename(originalName, ext);

    // Remove dangerous characters
    const safeBaseName = baseName
      .replace(/[<>:"|?*\/\\]/g, '')
      .replace(/\s+/g, '_')
      .toLowerCase();

    // Add timestamp and random string
    const timestamp = Date.now();
    const random = crypto.randomBytes(4).toString('hex');

    return `${safeBaseName}_${timestamp}_${random}${ext}`;
  },

  /**
   * Get file category
   */
  getFileCategory(filename: string): string {
    const ext = path.extname(filename).toLowerCase();

    const categories: Record<string, string> = {
      '.jpg': 'image',
      '.jpeg': 'image',
      '.png': 'image',
      '.gif': 'image',
      '.webp': 'image',
      '.svg': 'image',
      '.mp3': 'audio',
      '.wav': 'audio',
      '.ogg': 'audio',
      '.mp4': 'video',
      '.webm': 'video',
      '.pdf': 'document',
      '.txt': 'document',
      '.md': 'document',
      '.glb': 'model',
      '.gltf': 'model',
      '.obj': 'model',
      '.gdshader': 'shader',
      '.ts': 'code',
      '.js': 'code',
      '.py': 'code',
    };

    return categories[ext] || 'unknown';
  },
};
