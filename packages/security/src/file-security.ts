/**
 * Secure File Operations
 *
 * Provides safe file operations with validation, permissions, and malware scanning
 */

import * as fs from 'fs';
import * as path from 'path';
import { promisify } from 'util';

const readFile = promisify(fs.readFile);
const writeFile = promisify(fs.writeFile);
const unlink = promisify(fs.unlink);
const mkdir = promisify(fs.mkdir);
const stat = promisify(fs.stat);
const readdir = promisify(fs.readdir);

export interface FileValidationResult {
  valid: boolean;
  error?: string;
  sanitizedPath?: string;
}

export interface FileUploadOptions {
  maxSize?: number; // bytes
  allowedTypes?: string[];
  requireMagicByteValidation?: boolean;
  scanForMalware?: boolean;
  sanitizeFileName?: boolean;
}

export class SecureFileOperations {
  // File type magic bytes (signatures)
  private static readonly MAGIC_BYTES: Record<string, number[]> = {
    'image/jpeg': [0xFF, 0xD8, 0xFF],
    'image/png': [0x89, 0x50, 0x4E, 0x47],
    'image/gif': [0x47, 0x49, 0x46],
    'image/webp': [0x52, 0x49, 0x46, 0x46],
    'application/pdf': [0x25, 0x50, 0x44, 0x46],
    'application/zip': [0x50, 0x4B, 0x03, 0x04],
    'video/mp4': [0x00, 0x00, 0x00, null, 0x66, 0x74, 0x79, 0x70],
    'audio/mpeg': [0xFF, 0xFB, null, null],
    'text/plain': [], // No specific magic bytes for text
  };

  // Dangerous file extensions
  private static readonly DANGEROUS_EXTENSIONS = [
    '.exe', '.bat', '.cmd', '.com', '.pif', '.scr', '.vbs', '.js',
    '.jar', '.app', '.deb', '.pkg', '.dmg', '.sh', '.ps1',
    '.msi', '.dll', '.sys', '.cpl', '.msc', '.job', '.js',
    '.vbscript', '.ws', '.wsc', '.wsf', '.vbe', '.jse',
  ];

  /**
   * Validate file path (prevent path traversal)
   */
  static validatePath(inputPath: string, basePath: string): FileValidationResult {
    try {
      // Remove null bytes and other dangerous characters
      const sanitized = inputPath.replace(/\0/g, '').replace(/[\/\\]$/, '');

      // Resolve the path
      const resolvedPath = path.resolve(basePath, sanitized);
      const normalizedBase = path.normalize(basePath);

      // Ensure path is within base directory
      if (!resolvedPath.startsWith(normalizedBase)) {
        return {
          valid: false,
          error: 'Path traversal detected: attempted to escape base directory',
        };
      }

      return {
        valid: true,
        sanitizedPath: resolvedPath,
      };
    } catch (error) {
      return {
        valid: false,
        error: `Path validation failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  /**
   * Sanitize file name
   */
  static sanitizeFileName(fileName: string): string {
    // Remove dangerous characters
    let sanitized = fileName
      .replace(/[<>:"|?*\x00-\x1F]/g, '_')
      .replace(/\s+/g, '_')
      .replace(/\.+/g, '.')
      .replace(/^\.+/, '');

    // Remove dangerous extensions
    const ext = path.extname(sanitized).toLowerCase();
    if (this.DANGEROUS_EXTENSIONS.includes(ext)) {
      sanitized = sanitized.replace(ext, '.blocked');
    }

    // Limit length
    const nameWithoutExt = path.basename(sanitized, ext);
    const MAX_LENGTH = 200;
    if (nameWithoutExt.length > MAX_LENGTH) {
      sanitized = nameWithoutExt.substring(0, MAX_LENGTH) + ext;
    }

    return sanitized;
  }

  /**
   * Generate unique file name
   */
  static generateUniqueFileName(originalName: string): string {
    const ext = path.extname(originalName);
    const name = path.basename(originalName, ext);
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 8);
    return `${name}_${timestamp}_${random}${ext}`;
  }

  /**
   * Validate file type using magic bytes
   */
  static async validateFileType(filePath: string, expectedMimeType: string): Promise<{ valid: boolean; error?: string }> {
    try {
      const buffer = await readFile(filePath);
      const magicBytes = this.MAGIC_BYTES[expectedMimeType];

      if (!magicBytes) {
        // No magic byte check for this type
        return { valid: true };
      }

      // Check if file starts with expected magic bytes
      for (let i = 0; i < magicBytes.length; i++) {
        const expected = magicBytes[i];
        if (expected !== null && buffer[i] !== expected) {
          return {
            valid: false,
            error: `File type mismatch: expected ${expectedMimeType}`,
          };
        }
      }

      return { valid: true };
    } catch (error) {
      return {
        valid: false,
        error: `File type validation failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  /**
   * Set secure file permissions
   */
  static async setSecurePermissions(filePath: string): Promise<{ success: boolean; error?: string }> {
    try {
      // Set permissions to 0600 (read/write for owner only)
      await fs.promises.chmod(filePath, 0o600);

      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: `Failed to set permissions: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  /**
   * Secure file read
   */
  static async readFile(filePath: string, basePath: string = process.cwd()): Promise<{ success: boolean; data?: string; error?: string }> {
    const validation = this.validatePath(filePath, basePath);

    if (!validation.valid) {
      return {
        success: false,
        error: validation.error,
      };
    }

    try {
      const data = await readFile(validation.sanitizedPath!, 'utf-8');
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: `Failed to read file: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  /**
   * Secure file write
   */
  static async writeFile(
    filePath: string,
    content: string,
    basePath: string = process.cwd(),
    options: { setSecurePermissions?: boolean } = {}
  ): Promise<{ success: boolean; error?: string }> {
    const validation = this.validatePath(filePath, basePath);

    if (!validation.valid) {
      return {
        success: false,
        error: validation.error,
      };
    }

    try {
      // Ensure directory exists
      const dir = path.dirname(validation.sanitizedPath!);
      await fs.promises.mkdir(dir, { recursive: true });

      // Write file
      await writeFile(validation.sanitizedPath!, content, 'utf-8');

      // Set secure permissions if requested
      if (options.setSecurePermissions) {
        await this.setSecurePermissions(validation.sanitizedPath!);
      }

      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: `Failed to write file: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  /**
   * Secure file delete
   */
  static async deleteFile(filePath: string, basePath: string = process.cwd()): Promise<{ success: boolean; error?: string }> {
    const validation = this.validatePath(filePath, basePath);

    if (!validation.valid) {
      return {
        success: false,
        error: validation.error,
      };
    }

    try {
      await unlink(validation.sanitizedPath!);
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: `Failed to delete file: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  /**
   * List directory contents securely
   */
  static async listDirectory(dirPath: string, basePath: string = process.cwd()): Promise<{ success: boolean; files?: string[]; error?: string }> {
    const validation = this.validatePath(dirPath, basePath);

    if (!validation.valid) {
      return {
        success: false,
        error: validation.error,
      };
    }

    try {
      const files = await readdir(validation.sanitizedPath!);

      // Filter out dotfiles and system files
      const filteredFiles = files.filter(file => {
        return !file.startsWith('.') && file !== 'Thumbs.db' && file !== '.DS_Store';
      });

      return { success: true, files: filteredFiles };
    } catch (error) {
      return {
        success: false,
        error: `Failed to list directory: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  /**
   * Validate file upload
   */
  static async validateFileUpload(
    fileName: string,
    fileSize: number,
    fileData: Buffer,
    options: FileUploadOptions = {}
  ): Promise<{ valid: boolean; error?: string; sanitizedFileName?: string }> {
    const {
      maxSize = 10 * 1024 * 1024, // 10MB default
      allowedTypes = [],
      requireMagicByteValidation = false,
      sanitizeFileName = true,
    } = options;

    // Sanitize file name
    const sanitized = sanitizeFileName ? this.sanitizeFileName(fileName) : fileName;

    // Check file size
    if (fileSize > maxSize) {
      return {
        valid: false,
        error: `File too large: ${fileSize} bytes (maximum ${maxSize} bytes)`,
      };
    }

    // Check file extension
    const ext = path.extname(sanitized).toLowerCase();
    if (this.DANGEROUS_EXTENSIONS.includes(ext)) {
      return {
        valid: false,
        error: `Dangerous file type detected: ${ext}`,
      };
    }

    // Validate file type using magic bytes if required
    if (requireMagicByteValidation && allowedTypes.length > 0) {
      let validType = false;

      for (const mimeType of allowedTypes) {
        const validation = await this.validateFileTypeFromBuffer(fileData, mimeType);
        if (validation.valid) {
          validType = true;
          break;
        }
      }

      if (!validType) {
        return {
          valid: false,
          error: `Invalid file type. Allowed types: ${allowedTypes.join(', ')}`,
        };
      }
    }

    return {
      valid: true,
      sanitizedFileName: sanitized,
    };
  }

  /**
   * Validate file type from buffer using magic bytes
   */
  private static async validateFileTypeFromBuffer(buffer: Buffer, expectedMimeType: string): Promise<{ valid: boolean }> {
    const magicBytes = this.MAGIC_BYTES[expectedMimeType];

    if (!magicBytes) {
      return { valid: true };
    }

    for (let i = 0; i < magicBytes.length; i++) {
      const expected = magicBytes[i];
      if (expected !== null && buffer[i] !== expected) {
        return { valid: false };
      }
    }

    return { valid: true };
  }

  /**
   * Scan for malware (placeholder - integrate with actual scanner)
   */
  static async scanForMalware(filePath: string): Promise<{ clean: boolean; threat?: string }> {
    // This is a placeholder implementation
    // In production, integrate with:
    // - ClamAV (open source)
    // - VirusTotal API
    // - AWS Macie
    // - Azure Security Center

    try {
      const stats = await stat(filePath);

      // Basic heuristic: check if file is executable
      if (stats.mode & 0o111) {
        return {
          clean: false,
          threat: 'File is executable',
        };
      }

      // Check file size (very large files might be suspicious)
      if (stats.size > 100 * 1024 * 1024) { // 100MB
        return {
          clean: false,
          threat: 'File size exceeds threshold',
        };
      }

      return { clean: true };
    } catch (error) {
      return {
        clean: false,
        threat: `Failed to scan file: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  /**
   * Create secure temp directory
   */
  static async createSecureTempDir(): Promise<{ success: boolean; path?: string; error?: string }> {
    const os = require('os');
    const crypto = require('crypto');

    try {
      const tmpDir = os.tmpdir();
      const uniqueId = crypto.randomBytes(16).toString('hex');
      const tempPath = path.join(tmpDir, `superinstance_${uniqueId}`);

      await mkdir(tempPath, { recursive: true });
      await fs.promises.chmod(tempPath, 0o700); // rwx for owner only

      return { success: true, path: tempPath };
    } catch (error) {
      return {
        success: false,
        error: `Failed to create temp directory: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  /**
   * Clean up temp directory
   */
  static async cleanupTempDir(tempPath: string): Promise<{ success: boolean; error?: string }> {
    try {
      const fsExtra = require('fs-extra');
      await fsExtra.remove(tempPath);
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: `Failed to cleanup temp directory: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }
}

export default SecureFileOperations;