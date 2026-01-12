/**
 * Knowledge Extractor
 *
 * Extracts structured knowledge from various file types including
 * source code, documentation, configuration files, and Godot resources.
 *
 * @module spreader/KnowledgeExtractor
 */

import type {
  KnowledgeSourceType,
  ExtractedKnowledge,
  ExtractedSymbol,
  IndexingConfig,
  SpreaderSpreadData,
} from './types';

/**
 * Knowledge extractor configuration
 */
export interface KnowledgeExtractorConfig {
  /** Extract symbols from code */
  extractSymbols?: boolean;

  /** Follow import/dependency references */
  followDependencies?: boolean;

  /** Maximum depth for dependency following */
  maxDependencyDepth?: number;

  /** Enable debug logging */
  debug?: boolean;
}

/**
 * File scan result
 */
interface FileScanResult {
  path: string;
  type: KnowledgeSourceType;
  size: number;
  hash: string;
}

/**
 * Parsed file content
 */
interface ParsedContent {
  text: string;
  language: string;
  symbols?: ExtractedSymbol[];
  dependencies?: string[];
}

/**
 * Knowledge Extractor
 *
 * Extracts structured knowledge from files for vector indexing.
 */
export class KnowledgeExtractor {
  private config: Required<Omit<KnowledgeExtractorConfig, 'extractSymbols'>> & {
    extractSymbols: boolean;
  };

  // Symbol extraction patterns by language
  private readonly symbolPatterns = {
    typescript: {
      class: /export\s+(?:abstract\s+)?class\s+(\w+)/g,
      function: /export\s+(?:async\s+)?function\s+(\w+)/g,
      method: /(?:public|private|protected)?\s*(?:async\s+)?(\w+)\s*\(/g,
      interface: /export\s+interface\s+(\w+)/g,
      type: /export\s+type\s+(\w+)/g,
      enum: /export\s+enum\s+(\w+)/g,
      variable: /export\s+(?:const|let|var)\s+(\w+)/g,
    },
    javascript: {
      class: /class\s+(\w+)/g,
      function: /function\s+(\w+)/g,
      method: /(?:async\s+)?(\w+)\s*\(/g,
      variable: /(?:const|let|var)\s+(\w+)\s*=/g,
    },
    gdscript: {
      class: /class\s+(\w+)/g,
      function: /func\s+(\w+)/g,
      variable: /var\s+(\w+)/g,
      signal: /signal\s+(\w+)/g,
      enum: /enum\s+(\w+)/g,
    },
    python: {
      class: /class\s+(\w+)/g,
      function: /def\s+(\w+)/g,
      variable: /(\w+)\s*=/g,
    },
  };

  constructor(config: KnowledgeExtractorConfig = {}) {
    this.config = {
      extractSymbols: config.extractSymbols ?? true,
      followDependencies: config.followDependencies ?? true,
      maxDependencyDepth: config.maxDependencyDepth ?? 2,
      debug: config.debug ?? false,
    };
  }

  // ========================================================================
  // Project Scanning
  // ========================================================================

  /**
   * Scan a project directory for files to index
   *
   * @param projectPath - Path to project root
   * @param config - Indexing configuration
   * @returns Array of file scan results
   */
  async scanProject(
    projectPath: string,
    config: IndexingConfig
  ): Promise<FileScanResult[]> {
    const results: FileScanResult[] = [];
    const seen = new Set<string>();

    // In a real implementation, this would walk the filesystem
    // For Cloudflare Workers, we assume a pre-computed file list
    // or accept an array of file paths from the caller

    for (const includePattern of config.includePatterns) {
      // Pattern matching would happen here
      // For now, return empty - actual implementation depends on
      // the file system access available (Cloudflare R2, local, etc.)
    }

    return results;
  }

  /**
   * Scan from a pre-computed file list
   *
   * @param files - Array of file paths
   * @param config - Indexing configuration
   * @returns Array of file scan results
   */
  async scanFromList(
    files: string[],
    config: IndexingConfig
  ): Promise<FileScanResult[]> {
    const results: FileScanResult[] = [];

    for (const path of files) {
      const type = this.inferSourceType(path);

      // Check exclude patterns
      let excluded = false;
      for (const pattern of config.excludePatterns) {
        if (this.matchesGlob(path, pattern)) {
          excluded = true;
          break;
        }
      }

      if (!excluded) {
        results.push({
          path,
          type,
          size: 0, // Would be actual file size
          hash: this.hashPath(path),
        });
      }
    }

    return results;
  }

  // ========================================================================
  // Knowledge Extraction
  // ========================================================================

  /**
   * Extract knowledge from a single file
   *
   * @param filePath - Path to the file
   * @param sourceType - Type of source file
   * @param content - Optional file content (if already read)
   * @returns Array of extracted knowledge chunks
   */
  async extractFromFile(
    filePath: string,
    sourceType: KnowledgeSourceType,
    content?: string
  ): Promise<ExtractedKnowledge[]> {
    const language = this.getLanguageForType(sourceType);

    // In a real implementation, content would be read from file system
    // Here we assume it's passed in or would be fetched
    const text = content || '';

    // Parse the content
    const parsed = this.parseContent(text, language, sourceType);

    // Split into chunks
    const chunks = this.splitIntoChunks(
      text,
      filePath,
      sourceType,
      language,
      2000,
      200
    );

    // Extract symbols if enabled
    let symbols: ExtractedSymbol[] | undefined;
    if (this.config.extractSymbols && parsed.symbols) {
      symbols = parsed.symbols;
    }

    // Build knowledge chunks
    const knowledge: ExtractedKnowledge[] = chunks.map((chunk, idx) => ({
      id: this.generateKnowledgeId(filePath, idx),
      sourcePath: filePath,
      sourceType,
      language,
      content: chunk.content,
      summary: this.generateSummary(chunk, sourceType),
      symbols: idx === 0 ? symbols : undefined,
      tags: this.generateTags(filePath, sourceType, chunk),
      dependencies: parsed.dependencies,
      confidence: this.calculateConfidence(chunk, sourceType),
      extractedAt: Date.now(),
      sourceHash: this.hashContent(text),
    }));

    return knowledge;
  }

  /**
   * Extract knowledge from spreader-tool spread data
   *
   * @param spread - Spreader spread data
   * @returns Array of knowledge chunks
   */
  extractFromSpread(spread: SpreaderSpreadData): ExtractedKnowledge[] {
    const knowledge: ExtractedKnowledge[] = [];

    // Main summary as a knowledge chunk
    knowledge.push({
      id: `spread-${spread.spreadId}-summary`,
      sourcePath: `spreader://${spread.spreadId}/summary.md`,
      sourceType: 'markdown',
      language: 'markdown',
      content: spread.summary,
      summary: spread.request,
      tags: ['spreader', 'summary', 'synthesis', 'multi-agent'],
      dependencies: [],
      confidence: 0.9,
      extractedAt: spread.timestamp,
      sourceHash: this.hashContent(JSON.stringify(spread)),
    });

    // Each specialist result as a knowledge chunk
    for (const result of spread.results) {
      const role = result.role.toLowerCase().replace(/\s+/g, '-');

      knowledge.push({
        id: `spread-${spread.spreadId}-${result.specialistId}`,
        sourcePath: `spreader://${spread.spreadId}/${role}.md`,
        sourceType: 'markdown',
        language: 'markdown',
        content: result.content,
        summary: result.summary,
        tags: ['spreader', 'specialist', role, 'ai-research'],
        dependencies: this.extractReferences(result.content),
        confidence: 0.85,
        extractedAt: spread.timestamp,
        sourceHash: this.hashContent(result.content + result.specialistId),
      });
    }

    return knowledge;
  }

  /**
   * Extract knowledge from a code string directly
   *
   * @param code - Code content
   * @param language - Programming language
   * @param sourcePath - Virtual source path
   * @returns Extracted knowledge
   */
  extractFromCode(
    code: string,
    language: string,
    sourcePath = 'inline'
  ): ExtractedKnowledge[] {
    const sourceType = this.inferSourceTypeFromLanguage(language);

    const parsed = this.parseContent(code, language, sourceType);

    return [{
      id: this.generateKnowledgeId(sourcePath, 0),
      sourcePath,
      sourceType,
      language,
      content: code,
      summary: this.generateSummary({ content: code, header: '' }, sourceType),
      symbols: parsed.symbols,
      tags: ['code', language, 'inline'],
      dependencies: parsed.dependencies,
      confidence: 1.0,
      extractedAt: Date.now(),
      sourceHash: this.hashContent(code),
    }];
  }

  // ========================================================================
  // Content Parsing
  // ========================================================================

  /**
   * Parse content based on language and type
   */
  private parseContent(
    text: string,
    language: string,
    sourceType: KnowledgeSourceType
  ): ParsedContent {
    const symbols = this.extractSymbols ? this.extractSymbolsFromCode(text, language) : undefined;
    const dependencies = this.extractDependencies(text, language);

    return {
      text,
      language,
      symbols,
      dependencies,
    };
  }

  /**
   * Extract symbols from code
   */
  private extractSymbolsFromCode(
    code: string,
    language: string
  ): ExtractedSymbol[] | undefined {
    const patterns = this.symbolPatterns[language as keyof typeof this.symbolPatterns];
    if (!patterns) return undefined;

    const symbols: ExtractedSymbol[] = [];

    for (const [type, pattern] of Object.entries(patterns)) {
      let match;
      const regex = new RegExp(pattern.source, pattern.flags);

      while ((match = regex.exec(code)) !== null) {
        const name = match[1];
        const line = this.getLineNumber(code, match.index);

        symbols.push({
          name,
          type: type as ExtractedSymbol['type'],
          line,
          exported: code.includes('export'),
          visibility: this.inferVisibility(code, match.index),
        });
      }
    }

    return symbols;
  }

  /**
   * Extract dependencies/imports from code
   */
  private extractDependencies(code: string, language: string): string[] {
    const dependencies: string[] = [];

    switch (language) {
      case 'typescript':
      case 'javascript':
        const importMatches = code.matchAll(/import\s+.*?\s+from\s+['"]([^'"]+)['"]/g);
        for (const match of importMatches) {
          dependencies.push(match[1]);
        }
        break;

      case 'gdscript':
        const preloadMatches = code.matchAll(/preload\(['"]([^'"]+)['"]\)/g);
        for (const match of preloadMatches) {
          dependencies.push(match[1]);
        }
        break;

      case 'python':
        const fromMatches = code.matchAll(/from\s+(\S+)\s+import/g);
        for (const match of fromMatches) {
          dependencies.push(match[1]);
        }
        const importMatchesPy = code.matchAll(/import\s+(\S+)/g);
        for (const match of importMatchesPy) {
          dependencies.push(match[1]);
        }
        break;
    }

    return [...new Set(dependencies)];
  }

  /**
   * Extract file/code references from text
   */
  private extractReferences(content: string): string[] {
    const references: string[] = [];

    // Match file paths
    const filePathPattern = /(?:["'`]?)([\w\-./]+\.(?:ts|tsx|js|jsx|gd|tscn|md|json))\1?/g;
    let match;

    while ((match = filePathPattern.exec(content)) !== null) {
      const path = match[1];
      if (!references.includes(path)) {
        references.push(path);
      }
    }

    return references;
  }

  // ========================================================================
  // Chunking
  // ========================================================================

  /**
   * Split text into chunks for embedding
   */
  private splitIntoChunks(
    text: string,
    sourcePath: string,
    sourceType: KnowledgeSourceType,
    language: string,
    chunkSize: number,
    overlap: number
  ): Array<{ content: string; header: string }> {
    const chunks: Array<{ content: string; header: string }> = [];

    // For code files, try to split at logical boundaries
    if (['code', 'godot-script'].includes(sourceType)) {
      return this.splitCodeIntoChunks(text, sourcePath, language, chunkSize);
    }

    // For markdown, split at headers
    if (sourceType === 'markdown') {
      return this.splitMarkdownIntoChunks(text, sourcePath, chunkSize);
    }

    // Default: split by character count with overlap
    for (let i = 0; i < text.length; i += chunkSize - overlap) {
      const content = text.substring(i, i + chunkSize);
      const header = i === 0 ? sourcePath : `${sourcePath} (part ${Math.floor(i / (chunkSize - overlap)) + 1})`;
      chunks.push({ content, header });
    }

    return chunks;
  }

  /**
   * Split code at logical boundaries (functions, classes)
   */
  private splitCodeIntoChunks(
    code: string,
    sourcePath: string,
    language: string,
    chunkSize: number
  ): Array<{ content: string; header: string }> {
    const chunks: Array<{ content: string; header: string }> = [];

    // Try to split at class/function boundaries
    const boundaries = this.findCodeBoundaries(code, language);

    if (boundaries.length > 0) {
      let current = 0;
      let chunkNum = 1;

      for (let i = 0; i < boundaries.length; i++) {
        const end = boundaries[i].end;
        const size = end - current;

        if (size > chunkSize && chunks.length > 0) {
          // Start a new chunk if this one is too large
          chunks.push({
            content: code.substring(current, boundaries[i].start),
            header: `${sourcePath} (${boundaries[i].name})`,
          });
          current = boundaries[i].start;
          chunkNum++;
        }

        // If the remaining is small, include it
        if (i === boundaries.length - 1 || (boundaries[i + 1].end - current) > chunkSize) {
          chunks.push({
            content: code.substring(current, end),
            header: `${sourcePath} (${boundaries[i].name || `part ${chunkNum}`})`,
          });
          current = end;
          chunkNum++;
        }
      }

      // Add remaining code
      if (current < code.length) {
        chunks.push({
          content: code.substring(current),
          header: `${sourcePath} (remaining)`,
        });
      }
    }

    // Fallback: return whole file as one chunk
    if (chunks.length === 0) {
      chunks.push({ content: code, header: sourcePath });
    }

    return chunks;
  }

  /**
   * Find code boundaries (class/function definitions)
   */
  private findCodeBoundaries(
    code: string,
    language: string
  ): Array<{ start: number; end: number; name: string }> {
    const boundaries: Array<{ start: number; end: number; name: string }> = [];

    // Simplified boundary detection - would be more sophisticated in production
    const patterns = {
      typescript: /(?:export\s+)?(?:class|interface|type|function|const)\s+(\w+)/g,
      javascript: /(?:class|function)\s+(\w+)/g,
      gdscript: /class\s+(\w+)|func\s+(\w+)/g,
    };

    const pattern = patterns[language as keyof typeof patterns];
    if (!pattern) return boundaries;

    let match;
    while ((match = pattern.exec(code)) !== null) {
      boundaries.push({
        start: match.index,
        end: match.index + 500, // Approximate end
        name: match[1] || match[2] || '',
      });
    }

    return boundaries;
  }

  /**
   * Split markdown at headers
   */
  private splitMarkdownIntoChunks(
    markdown: string,
    sourcePath: string,
    chunkSize: number
  ): Array<{ content: string; header: string }> {
    const chunks: Array<{ content: string; header: string }> = [];

    // Split by headers
    const headerPattern = /^(#{1,6}\s+.+)$/gm;
    const sections = markdown.split(headerPattern);

    let currentChunk = '';
    let currentHeader = sourcePath;

    for (let i = 0; i < sections.length; i++) {
      const section = sections[i].trim();

      // Check if this is a header
      if (section.startsWith('#')) {
        if (currentChunk) {
          chunks.push({ content: currentChunk, header: currentHeader });
          currentChunk = '';
        }
        currentHeader = section;
      } else if (section) {
        if (currentChunk.length + section.length > chunkSize && currentChunk) {
          chunks.push({ content: currentChunk, header: currentHeader });
          currentChunk = section;
        } else {
          currentChunk += '\n\n' + section;
        }
      }
    }

    if (currentChunk) {
      chunks.push({ content: currentChunk, header: currentHeader });
    }

    return chunks.length > 0 ? chunks : [{ content: markdown, header: sourcePath }];
  }

  // ========================================================================
  // Helpers
  // ========================================================================

  /**
   * Infer source type from file path
   */
  private inferSourceType(path: string): KnowledgeSourceType {
    const ext = path.split('.').pop()?.toLowerCase();

    switch (ext) {
      case 'ts':
      case 'tsx':
      case 'js':
      case 'jsx':
        return 'code';
      case 'gd':
        return 'godot-script';
      case 'tscn':
        return 'godot-scene';
      case 'tres':
        return 'godot-resource';
      case 'md':
        return 'markdown';
      case 'json':
      case 'yaml':
      case 'yml':
        return 'config';
      case 'test.ts':
      case 'test.js':
      case 'spec.ts':
      case 'spec.js':
        return 'test';
      default:
        return 'documentation';
    }
  }

  /**
   * Infer source type from language name
   */
  private inferSourceTypeFromLanguage(language: string): KnowledgeSourceType {
    if (['typescript', 'javascript'].includes(language)) return 'code';
    if (language === 'gdscript') return 'godot-script';
    if (['json', 'yaml'].includes(language)) return 'config';
    return 'documentation';
  }

  /**
   * Get language name for source type
   */
  private getLanguageForType(sourceType: KnowledgeSourceType): string {
    switch (sourceType) {
      case 'code':
        return 'typescript';
      case 'godot-script':
        return 'gdscript';
      case 'godot-scene':
        return 'godot-scene';
      case 'godot-resource':
        return 'godot-resource';
      case 'markdown':
        return 'markdown';
      case 'config':
        return 'json';
      default:
        return 'text';
    }
  }

  /**
   * Generate tags for knowledge chunk
   */
  private generateTags(
    path: string,
    type: KnowledgeSourceType,
    chunk: { content: string; header: string }
  ): string[] {
    const tags: string[] = [type];

    // Add path components as tags
    const parts = path.split('/');
    for (const part of parts) {
      if (part && !part.startsWith('.')) {
        tags.push(part);
      }
    }

    // Add extension
    const ext = path.split('.').pop();
    if (ext) tags.push(ext);

    return tags;
  }

  /**
   * Generate summary for chunk
   */
  private generateSummary(
    chunk: { content: string; header: string },
    type: KnowledgeSourceType
  ): string {
    if (chunk.header && chunk.header !== chunk.content) {
      return chunk.header;
    }

    // Use first line as summary
    const firstLine = chunk.content.split('\n')[0];
    return firstLine.substring(0, 100) + (firstLine.length > 100 ? '...' : '');
  }

  /**
   * Calculate confidence score for knowledge
   */
  private calculateConfidence(
    chunk: { content: string; header: string },
    type: KnowledgeSourceType
  ): number {
    // Base confidence
    let confidence = 0.7;

    // Increase for code with symbols
    if (['code', 'godot-script'].includes(type)) {
      confidence += 0.2;
    }

    // Increase for longer, substantial chunks
    if (chunk.content.length > 500) {
      confidence += 0.1;
    }

    return Math.min(confidence, 1.0);
  }

  /**
   * Generate unique knowledge ID
   */
  private generateKnowledgeId(path: string, index: number): string {
    const hash = this.hashPath(path);
    return `${hash}-${index}`;
  }

  /**
   * Get line number for character position
   */
  private getLineNumber(text: string, position: number): number {
    return text.substring(0, position).split('\n').length;
  }

  /**
   * Infer visibility modifier from code
   */
  private inferVisibility(code: string, position: number): 'public' | 'private' | 'protected' {
    const before = code.substring(Math.max(0, position - 20), position);

    if (before.includes('private')) return 'private';
    if (before.includes('protected')) return 'protected';
    return 'public';
  }

  /**
   * Check if path matches glob pattern
   */
  private matchesGlob(path: string, pattern: string): boolean {
    // Simple glob matching - would use minimatch or similar in production
    const regexPattern = pattern
      .replace(/\*\*/g, '.*')
      .replace(/\*/g, '[^/]*')
      .replace(/\?/g, '[^/]');
    const regex = new RegExp(`^${regexPattern}$`);
    return regex.test(path);
  }

  /**
   * Generate hash for path
   */
  private hashPath(path: string): string {
    let hash = 0;
    for (let i = 0; i < path.length; i++) {
      const char = path.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(36);
  }

  /**
   * Generate hash for content
   */
  private hashContent(content: string): string {
    let hash = 0;
    for (let i = 0; i < Math.min(content.length, 1000); i++) {
      const char = content.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(36);
  }

  // ========================================================================
  // Public API
  // ========================================================================

  /**
   * Set configuration
   */
  setConfig(config: Partial<KnowledgeExtractorConfig>): void {
    if (config.extractSymbols !== undefined) {
      this.config.extractSymbols = config.extractSymbols;
    }
    if (config.followDependencies !== undefined) {
      this.config.followDependencies = config.followDependencies;
    }
    if (config.maxDependencyDepth !== undefined) {
      this.config.maxDependencyDepth = config.maxDependencyDepth;
    }
    if (config.debug !== undefined) {
      this.config.debug = config.debug;
    }
  }

  /**
   * Get current configuration
   */
  getConfig(): Required<Omit<KnowledgeExtractorConfig, 'extractSymbols'>> & {
    extractSymbols: boolean;
  } {
    return { ...this.config };
  }
}
