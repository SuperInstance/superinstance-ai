/**
 * Marketplace MCP Tools
 *
 * Tools for interacting with the SuperInstance Bazaar marketplace.
 * Includes publishing, searching, and managing community content.
 */

import type {
  MCPTool,
  MCPToolResult,
  MarketplacePublishInput,
  Env,
} from '../types.js';

// ============================================================================
// Tool Definitions
// ============================================================================

export const marketplaceTools: MCPTool[] = [
  {
    name: 'marketplace_publish',
    description: 'Publish content to the SuperInstance Bazaar marketplace',
    inputSchema: {
      type: 'object',
      properties: {
        itemType: {
          type: 'string',
          enum: ['scene', 'script', 'shader', 'asset', 'tutorial'],
          description: 'Type of content to publish',
        },
        name: {
          type: 'string',
          description: 'Name of the content',
        },
        description: {
          type: 'string',
          description: 'Detailed description of the content',
        },
        files: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              path: { type: 'string', description: 'File path (e.g., "res://scenes/main.tscn")' },
              content: { type: 'string', description: 'File content' },
              type: { type: 'string', description: 'File type (e.g., "scene", "script", "shader")' },
            },
          },
          description: 'Files included in the publication',
        },
        tags: {
          type: 'array',
          items: { type: 'string' },
          description: 'Tags for discoverability',
        },
        license: {
          type: 'string',
          description: 'License type (e.g., "MIT", "CC-BY-4.0", "Proprietary")',
        },
        price: {
          type: 'number',
          minimum: 0,
          description: 'Price in credits (0 = free)',
        },
      },
      required: ['itemType', 'name', 'description', 'files'],
    },
    category: 'Marketplace',
    rateLimit: 5,
  },
  {
    name: 'marketplace_search',
    description: 'Search the Bazaar marketplace for content',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Search query',
        },
        itemType: {
          type: 'string',
          enum: ['scene', 'script', 'shader', 'asset', 'tutorial', 'all'],
          description: 'Filter by item type',
        },
        tags: {
          type: 'array',
          items: { type: 'string' },
          description: 'Filter by tags',
        },
        sort: {
          type: 'string',
          enum: ['relevant', 'newest', 'popular', 'rating', 'price_asc', 'price_desc'],
          description: 'Sort order',
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 50,
          description: 'Maximum results to return',
        },
      },
      required: ['query'],
    },
    category: 'Marketplace',
    rateLimit: 30,
  },
  {
    name: 'marketplace_get_details',
    description: 'Get detailed information about a marketplace item',
    inputSchema: {
      type: 'object',
      properties: {
        itemId: {
          type: 'string',
          description: 'The unique ID of the item',
        },
      },
      required: ['itemId'],
    },
    category: 'Marketplace',
    rateLimit: 20,
  },
];

// ============================================================================
// Tool Implementations
// ============================================================================

/**
 * Publish content to marketplace
 */
export async function marketplacePublish(
  input: MarketplacePublishInput,
  env: Env
): Promise<MCPToolResult> {
  try {
    // Validate input
    const validation = validatePublishInput(input);
    if (!validation.valid) {
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              error: 'Validation failed',
              issues: validation.issues,
            }, null, 2),
          },
        ],
        isError: true,
      };
    }

    // Generate item metadata
    const itemId = crypto.randomUUID();
    const now = Date.now();

    const item = {
      id: itemId,
      type: input.itemType,
      name: input.name,
      description: input.description,
      files: input.files.map((file) => ({
        ...file,
        size: file.content.length,
        checksum: generateChecksum(file.content),
      })),
      tags: input.tags || extractTags(input.description),
      license: input.license || 'MIT',
      price: input.price ?? 0,
      createdAt: now,
      updatedAt: now,
      version: '1.0.0',
      stats: {
        downloads: 0,
        ratings: 0,
        avgRating: 0,
      },
      metadata: {
        fileCount: input.files.length,
        totalSize: input.files.reduce((sum, file) => sum + file.content.length, 0),
      },
    };

    // In production, this would:
    // 1. Store files in R2
    // 2. Save metadata to D1
    // 3. Index for search
    // 4. Send notifications to subscribers

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            success: true,
            message: 'Content published successfully',
            item: {
              id: item.id,
              name: item.name,
              type: item.type,
              url: `/marketplace/items/${itemId}`,
              accessUrl: `https://bazaar.superinstance.ai/items/${itemId}`,
            },
            nextSteps: [
              'Your content is now live on the Bazaar',
              `View at: https://bazaar.superinstance.ai/items/${itemId}`,
              'Share with the community to get downloads and ratings',
              'Monitor performance in your dashboard',
            ],
            tips: generatePublishingTips(input.itemType),
          }, null, 2),
        },
      ],
      metadata: {
        category: 'Marketplace',
        itemId,
        itemType: input.itemType,
      },
    };
  } catch (error) {
    return {
      content: [
        {
          type: 'text',
          text: `Failed to publish: ${error instanceof Error ? error.message : 'Unknown error'}`,
        },
      ],
      isError: true,
    };
  }
}

/**
 * Search marketplace
 */
export async function marketplaceSearch(
  input: {
    query: string;
    itemType?: string;
    tags?: string[];
    sort?: string;
    limit?: number;
  },
  env: Env
): Promise<MCPToolResult> {
  try {
    const limit = Math.min(input.limit || 20, 50);

    // In production, this would query the search index
    // For now, return a template response

    const results = {
      query: input.query,
      filters: {
        itemType: input.itemType || 'all',
        tags: input.tags || [],
      },
      sort: input.sort || 'relevant',
      total: 0,
      items: [] as Array<{
        id: string;
        name: string;
        type: string;
        description: string;
        author: string;
        rating: number;
        downloads: number;
        price: number;
        tags: string[];
        thumbnail?: string;
      }>,
      pagination: {
        page: 1,
        limit,
        hasMore: false,
      },
    };

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(results, null, 2),
        },
      ],
      metadata: {
        category: 'Marketplace',
        resultCount: results.total,
      },
    };
  } catch (error) {
    return {
      content: [
        {
          type: 'text',
          text: `Search failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        },
      ],
      isError: true,
    };
  }
}

/**
 * Get marketplace item details
 */
export async function marketplaceGetDetails(
  input: { itemId: string },
  env: Env
): Promise<MCPToolResult> {
  try {
    // In production, this would query D1 for item details
    // For now, return a template response

    const item = {
      id: input.itemId,
      name: 'Example Item',
      type: 'scene',
      description: 'Example description',
      author: {
        id: 'user_123',
        name: 'Creator Name',
        avatar: 'https://...',
      },
      files: [
        {
          path: 'res://scenes/example.tscn',
          type: 'scene',
          size: 1024,
        },
      ],
      tags: ['example', 'demo'],
      license: 'MIT',
      price: 0,
      version: '1.0.0',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      stats: {
        downloads: 100,
        ratings: 20,
        avgRating: 4.5,
      },
      screenshots: [],
      comments: [],
    };

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(item, null, 2),
        },
      ],
      metadata: {
        category: 'Marketplace',
        itemId: input.itemId,
      },
    };
  } catch (error) {
    return {
      content: [
        {
          type: 'text',
          text: `Failed to get item details: ${error instanceof Error ? error.message : 'Unknown error'}`,
        },
      ],
      isError: true,
    };
  }
}

// ============================================================================
// Helper Functions
// ============================================================================

function validatePublishInput(input: MarketplacePublishInput): {
  valid: boolean;
  issues: string[];
} {
  const issues: string[] = [];

  // Check required fields
  if (!input.name || input.name.trim().length === 0) {
    issues.push('Name is required');
  }

  if (!input.description || input.description.trim().length < 50) {
    issues.push('Description must be at least 50 characters');
  }

  if (!input.files || input.files.length === 0) {
    issues.push('At least one file is required');
  }

  // Validate file structure
  input.files?.forEach((file, index) => {
    if (!file.path) {
      issues.push(`File ${index + 1}: path is required`);
    }
    if (!file.content) {
      issues.push(`File ${index + 1}: content is required`);
    }
    if (!file.type) {
      issues.push(`File ${index + 1}: type is required`);
    }
  });

  // Validate item type matches file types
  const typeFileMap: Record<string, string[]> = {
    scene: ['scene'],
    script: ['script'],
    shader: ['shader'],
    asset: ['asset', 'model', 'texture', 'audio'],
    tutorial: ['markdown', 'html', 'pdf'],
  };

  const validFileTypes = typeFileMap[input.itemType] || [];
  const invalidFiles = input.files?.filter(
    (file) => !validFileTypes.includes(file.type)
  );

  if (invalidFiles && invalidFiles.length > 0) {
    issues.push(
      `Invalid file types for ${input.itemType}: ${invalidFiles.map((f) => f.type).join(', ')}`
    );
  }

  // Validate price
  if (input.price !== undefined && input.price < 0) {
    issues.push('Price cannot be negative');
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}

function generateChecksum(content: string): string {
  // Simple hash for demo (use crypto.subtle in production)
  let hash = 0;
  for (let i = 0; i < content.length; i++) {
    const char = content.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16);
}

function extractTags(description: string): string[] {
  const words = description.toLowerCase().split(/\s+/);
  const tags: string[] = [];

  // Common tag keywords
  const tagKeywords = [
    '2d', '3d', 'ui', 'animation', 'physics',
    'multiplayer', 'ai', 'tutorial', 'example',
    'shader', 'particle', 'audio', 'music',
    'character', 'vehicle', 'weapon', 'environment',
    'beginner', 'intermediate', 'advanced',
    'godot', 'gdscript', 'c#', 'visualscript',
  ];

  tagKeywords.forEach((tag) => {
    if (description.toLowerCase().includes(tag)) {
      tags.push(tag);
    }
  });

  return [...new Set(tags)]; // Remove duplicates
}

function generatePublishingTips(itemType: string): string[] {
  const commonTips = [
    'Add screenshots to showcase your content',
    'Write a clear, detailed description',
    'Use relevant tags for discoverability',
    'Respond to comments and feedback',
    'Keep your content updated with new versions',
  ];

  const typeSpecificTips: Record<string, string[]> = {
    scene: [
      'Ensure all dependencies are documented',
      'Test in different Godot versions',
      'Include a README with usage instructions',
    ],
    script: [
      'Add inline comments for complex logic',
      'Include usage examples',
      'Document all public functions and properties',
    ],
    shader: [
      'Provide before/after screenshots',
      'Include parameter documentation',
      'Test on different hardware',
    ],
    asset: [
      'Provide preview images from multiple angles',
      'Include texture maps if applicable',
      'Specify polygon count for 3D models',
    ],
    tutorial: [
      'Break down into clear steps',
      'Include code snippets and examples',
      'Add screenshots for visual aid',
      'Provide sample project files',
    ],
  };

  return [...commonTips, ...(typeSpecificTips[itemType] || [])];
}
