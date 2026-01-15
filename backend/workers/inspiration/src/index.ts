/**
 * Inspiration Worker - Community showcase and inspiration backend
 *
 * Provides:
 * - Community showcase of creations
 * - Personalized inspiration feeds
 * - Trending and featured content
 * - Social features (likes, forks, shares)
 * - Creator profiles and portfolios
 */

import type {
  ShowcaseItem,
  InspirationFeed,
  CreatorPersona,
} from '@superinstance/awakening';

// ============================================================================
// TYPES
// ============================================================================

interface Env {
  DB: D1Database;
  VECTORIZE: VectorizeIndex;
  R2: R2Bucket;
}

interface RequestContext {
  userId: string;
  userPersona?: CreatorPersona;
  userInterests?: string[];
}

// ============================================================================
// INSPIRATION ENGINE
// ============================================================================

class InspirationEngine {
  private db: D1Database;
  private vectorize: VectorizeIndex;
  private r2: R2Bucket;

  constructor(env: Env) {
    this.db = env.DB;
    this.vectorize = env.VECTORIZE;
    this.r2 = env.R2;
  }

  // ========================================================================
  // SHOWCASE MANAGEMENT
  // ========================================================================

  /**
   * Submit a creation to the showcase
   */
  async submitToShowcase(
    request: RequestContext,
    item: Omit<ShowcaseItem, 'id' | 'likes' | 'forks' | 'views' | 'createdAt' | 'updatedAt'>
  ): Promise<{ success: boolean; itemId?: string; error?: string }> {
    try {
      const itemId = `item_${Date.now()}_${request.userId}`;

      // Insert into database
      await this.db.prepare(`
        INSERT INTO showcase_items (
          id, creator_id, title, description, type,
          thumbnail, preview, tags, difficulty, featured,
          inspirational_score, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
        itemId,
        request.userId,
        item.title,
        item.description,
        item.type,
        item.thumbnail,
        item.preview || null,
        JSON.stringify(item.tags),
        item.difficulty,
        item.featured ? 1 : 0,
        this.calculateInspirationalScore(item),
        new Date().toISOString(),
        new Date().toISOString()
      ).run();

      // Upload assets to R2 if provided
      if (item.thumbnail) {
        const thumbnailKey = `showcase/${itemId}/thumbnail.png`;
        // Would upload base64 or URL data to R2
      }

      return { success: true, itemId };
    } catch (error) {
      console.error('Error submitting to showcase:', error);
      return { success: false, error: 'Failed to submit to showcase' };
    }
  }

  /**
   * Get showcase item by ID
   */
  async getShowcaseItem(itemId: string): Promise<ShowcaseItem | null> {
    try {
      const result = await this.db.prepare(`
        SELECT * FROM showcase_items WHERE id = ?
      `).bind(itemId).first();

      if (!result) return null;

      // Increment view count
      await this.db.prepare(`
        UPDATE showcase_items SET views = views + 1 WHERE id = ?
      `).bind(itemId).run();

      return this.mapDbItemToShowcaseItem(result);
    } catch (error) {
      console.error('Error getting showcase item:', error);
      return null;
    }
  }

  /**
   * Get inspiration feed
   */
  async getInspirationFeed(
    request: RequestContext,
    feedType: 'curated' | 'community' | 'trending' | 'personalized',
    limit: number = 20
  ): Promise<InspirationFeed> {
    const feedId = `feed_${feedType}_${Date.now()}`;
    let items: ShowcaseItem[] = [];

    switch (feedType) {
      case 'curated':
        items = await this.getCuratedFeed(limit);
        break;
      case 'community':
        items = await this.getCommunityFeed(limit);
        break;
      case 'trending':
        items = await this.getTrendingFeed(limit);
        break;
      case 'personalized':
        items = await this.getPersonalizedFeed(request, limit);
        break;
    }

    return {
      id: feedId,
      name: this.getFeedName(feedType),
      description: this.getFeedDescription(feedType),
      type: feedType,
      items,
      lastUpdated: new Date().toISOString(),
    };
  }

  // ========================================================================
  // FEED GENERATORS
  // ========================================================================

  /**
   * Get curated feed (hand-picked by team)
   */
  private async getCuratedFeed(limit: number): Promise<ShowcaseItem[]> {
    try {
      const results = await this.db.prepare(`
        SELECT * FROM showcase_items
        WHERE featured = 1
        ORDER BY inspirational_score DESC
        LIMIT ?
      `).bind(limit).all();

      return results.results.map(row => this.mapDbItemToShowcaseItem(row));
    } catch (error) {
      console.error('Error getting curated feed:', error);
      return [];
    }
  }

  /**
   * Get community feed (all submissions, sorted by recency)
   */
  private async getCommunityFeed(limit: number): Promise<ShowcaseItem[]> {
    try {
      const results = await this.db.prepare(`
        SELECT * FROM showcase_items
        ORDER BY created_at DESC
        LIMIT ?
      `).bind(limit).all();

      return results.results.map(row => this.mapDbItemToShowcaseItem(row));
    } catch (error) {
      console.error('Error getting community feed:', error);
      return [];
    }
  }

  /**
   * Get trending feed (most engagement in last 7 days)
   */
  private async getTrendingFeed(limit: number): Promise<ShowcaseItem[]> {
    try {
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

      const results = await this.db.prepare(`
        SELECT * FROM showcase_items
        WHERE updated_at > ?
        ORDER BY (likes + forks * 2 + views * 0.1) DESC
        LIMIT ?
      `).bind(sevenDaysAgo, limit).all();

      return results.results.map(row => this.mapDbItemToShowcaseItem(row));
    } catch (error) {
      console.error('Error getting trending feed:', error);
      return [];
    }
  }

  /**
   * Get personalized feed based on user interests and persona
   */
  private async getPersonalizedFeed(
    request: RequestContext,
    limit: number
  ): Promise<ShowcaseItem[]> {
    try {
      let query = `
        SELECT * FROM showcase_items
        WHERE 1=1
      `;
      const params: any[] = [];

      // Filter by persona-appropriate difficulty
      if (request.userPersona) {
        const difficulty = this.getDifficultyForPersona(request.userPersona);
        query += ` AND difficulty = ?`;
        params.push(difficulty);
      }

      // Filter by interests
      if (request.userInterests && request.userInterests.length > 0) {
        const interestPlaceholders = request.userInterests.map(() => '?').join(',');
        query += ` AND tags IN (${interestPlaceholders})`;
        params.push(...request.userInterests);
      }

      query += ` ORDER BY inspirational_score DESC LIMIT ?`;
      params.push(limit);

      const results = await this.db.prepare(query).bind(...params).all();

      return results.results.map(row => this.mapDbItemToShowcaseItem(row));
    } catch (error) {
      console.error('Error getting personalized feed:', error);
      return [];
    }
  }

  // ========================================================================
  // SOCIAL INTERACTIONS
  // ========================================================================

  /**
   * Like a showcase item
   */
  async likeItem(itemId: string, userId: string): Promise<{ success: boolean; newLikeCount?: number }> {
    try {
      // Check if already liked
      const existing = await this.db.prepare(`
        SELECT * FROM likes WHERE item_id = ? AND user_id = ?
      `).bind(itemId, userId).first();

      if (existing) {
        // Unlike
        await this.db.prepare(`
          DELETE FROM likes WHERE item_id = ? AND user_id = ?
        `).bind(itemId, userId).run();

        await this.db.prepare(`
          UPDATE showcase_items SET likes = likes - 1 WHERE id = ?
        `).bind(itemId).run();

        const item = await this.getShowcaseItem(itemId);
        return { success: true, newLikeCount: item?.likes };
      } else {
        // Like
        await this.db.prepare(`
          INSERT INTO likes (item_id, user_id, created_at) VALUES (?, ?, ?)
        `).bind(itemId, userId, new Date().toISOString()).run();

        await this.db.prepare(`
          UPDATE showcase_items SET likes = likes + 1 WHERE id = ?
        `).bind(itemId).run();

        const item = await this.getShowcaseItem(itemId);
        return { success: true, newLikeCount: item?.likes };
      }
    } catch (error) {
      console.error('Error liking item:', error);
      return { success: false };
    }
  }

  /**
   * Fork/remix a showcase item
   */
  async forkItem(itemId: string, userId: string): Promise<{ success: boolean; forkId?: string }> {
    try {
      const forkId = `fork_${Date.now()}_${userId}`;

      await this.db.prepare(`
        INSERT INTO forks (id, original_item_id, user_id, created_at)
        VALUES (?, ?, ?, ?)
      `).bind(forkId, itemId, userId, new Date().toISOString()).run();

      await this.db.prepare(`
        UPDATE showcase_items SET forks = forks + 1 WHERE id = ?
      `).bind(itemId).run();

      return { success: true, forkId };
    } catch (error) {
      console.error('Error forking item:', error);
      return { success: false };
    }
  }

  // ========================================================================
  // UTILITY METHODS
  // ========================================================================

  /**
   * Calculate inspirational score for an item
   */
  private calculateInspirationalScore(item: any): number {
    let score = 50; // Base score

    // Featured items get boost
    if (item.featured) score += 30;

    // Difficulty variety
    if (item.difficulty === 'beginner') score += 10;
    if (item.difficulty === 'intermediate') score += 15;
    if (item.difficulty === 'advanced') score += 20;

    // Tag relevance
    const inspirationalTags = ['creative', 'innovative', 'unique', 'experimental'];
    const hasInspirationalTags = item.tags?.some((tag: string) =>
      inspirationalTags.some(it => tag.toLowerCase().includes(it))
    );
    if (hasInspirationalTags) score += 10;

    return Math.min(100, score);
  }

  /**
   * Get difficulty level appropriate for user's persona
   */
  private getDifficultyForPersona(persona: CreatorPersona): string {
    switch (persona) {
      case 'novice':
      case 'explorer':
        return 'beginner';
      case 'builder':
      case 'artisan':
        return 'intermediate';
      case 'master':
      case 'mentor':
        return 'advanced';
      default:
        return 'beginner';
    }
  }

  /**
   * Get feed display name
   */
  private getFeedName(feedType: string): string {
    const names = {
      curated: 'Featured Creations',
      community: 'Community Showcase',
      trending: 'Trending Now',
      personalized: 'For You',
    };
    return names[feedType as keyof typeof names] || 'Showcase';
  }

  /**
   * Get feed description
   */
  private getFeedDescription(feedType: string): string {
    const descriptions = {
      curated: 'Hand-picked creations that inspire',
      community: 'Latest creations from the community',
      trending: 'Most popular creations this week',
      personalized: 'Creations matched to your interests',
    };
    return descriptions[feedType as keyof typeof descriptions] || '';
  }

  /**
   * Map database row to ShowcaseItem
   */
  private mapDbItemToShowcaseItem(row: any): ShowcaseItem {
    return {
      id: row.id,
      title: row.title,
      description: row.description,
      creatorId: row.creator_id,
      creatorName: row.creator_name || `Creator_${row.creator_id.slice(0, 8)}`,
      creatorPersona: row.creator_persona || 'builder',
      type: row.type,
      thumbnail: row.thumbnail,
      preview: row.preview,
      likes: row.likes,
      forks: row.forks,
      views: row.views,
      featured: row.featured === 1,
      inspirationalScore: row.inspirational_score,
      tags: JSON.parse(row.tags || '[]'),
      difficulty: row.difficulty,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}

// ============================================================================
// WORKER ENTRY POINT
// ============================================================================

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;

    const engine = new InspirationEngine(env);

    // Extract user context from headers
    const userId = request.headers.get('X-User-ID') || 'anonymous';
    const userPersona = request.headers.get('X-User-Persona') as CreatorPersona | undefined;
    const userInterests = request.headers.get('X-User-Interests')?.split(',');

    const requestContext: RequestContext = {
      userId,
      userPersona,
      userInterests,
    };

    try {
      // CORS headers
      const corsHeaders = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, X-User-ID, X-User-Persona, X-User-Interests',
      };

      if (request.method === 'OPTIONS') {
        return new Response(null, { headers: corsHeaders });
      }

      // GET /feed/:type
      if (path.startsWith('/feed/') && request.method === 'GET') {
        const feedType = path.split('/').pop();
        const limit = parseInt(url.searchParams.get('limit') || '20');

        if (!['curated', 'community', 'trending', 'personalized'].includes(feedType || '')) {
          return new Response('Invalid feed type', { status: 400, headers: corsHeaders });
        }

        const feed = await engine.getInspirationFeed(
          requestContext,
          feedType as any,
          limit
        );

        return Response.json(feed, { headers: corsHeaders });
      }

      // GET /item/:id
      if (path.startsWith('/item/') && request.method === 'GET') {
        const itemId = path.split('/').pop();
        const item = await engine.getShowcaseItem(itemId || '');

        if (!item) {
          return new Response('Item not found', { status: 404, headers: corsHeaders });
        }

        return Response.json(item, { headers: corsHeaders });
      }

      // POST /submit
      if (path === '/submit' && request.method === 'POST') {
        const item = await request.json();
        const result = await engine.submitToShowcase(requestContext, item);

        if (result.success) {
          return Response.json(result, { headers: corsHeaders });
        } else {
          return new Response(result.error || 'Failed to submit', { status: 400, headers: corsHeaders });
        }
      }

      // POST /like/:id
      if (path.startsWith('/like/') && request.method === 'POST') {
        const itemId = path.split('/').pop();
        const result = await engine.likeItem(itemId || '', userId);

        return Response.json(result, { headers: corsHeaders });
      }

      // POST /fork/:id
      if (path.startsWith('/fork/') && request.method === 'POST') {
        const itemId = path.split('/').pop();
        const result = await engine.forkItem(itemId || '', userId);

        return Response.json(result, { headers: corsHeaders });
      }

      return new Response('Not found', { status: 404, headers: corsHeaders });
    } catch (error) {
      console.error('Worker error:', error);
      return new Response('Internal server error', { status: 500, headers: {
        'Access-Control-Allow-Origin': '*',
      }});
    }
  },
};
