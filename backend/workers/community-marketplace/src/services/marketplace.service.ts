/**
 * Marketplace Service - Core marketplace functionality
 */

import type { MarketplaceItem, Review, SearchResult, SearchQuery, User } from '../types';

export class MarketplaceService {
  constructor(private db: D1Database, private storage: R2Bucket) {}

  /**
   * Search marketplace items with filters and sorting
   */
  async searchItems(query: SearchQuery): Promise<SearchResult> {
    const {
      query: searchQuery,
      type,
      category,
      tags,
      creator,
      priceRange,
      rating,
      godotVersion,
      license,
      sortBy = 'relevance',
      page = 1,
      pageSize = 20,
    } = query;

    const offset = (page - 1) * pageSize;

    // Build WHERE clause
    const conditions: string[] = ['status = ?', 'mi.status = ?'];
    const params: any[] = ['approved', 'approved'];

    if (searchQuery) {
      conditions.push('(mi.title LIKE ? OR mi.description LIKE ? OR mi.search_vector LIKE ?)');
      const searchTerm = `%${searchQuery}%`;
      params.push(searchTerm, searchTerm, searchTerm);
    }

    if (type && type.length > 0) {
      conditions.push(`mi.type IN (${type.map(() => '?').join(', ')})`);
      params.push(...type);
    }

    if (category && category.length > 0) {
      conditions.push(`mi.category IN (${category.map(() => '?').join(', ')})`);
      params.push(...category);
    }

    if (tags && tags.length > 0) {
      conditions.push(`mi.tags LIKE ?`);
      params.push(`%"${tags.join('%')}%"%`); // Simplified JSON search
    }

    if (creator) {
      conditions.push('u.username = ?');
      params.push(creator);
    }

    if (priceRange?.freeOnly) {
      conditions.push('mi.free = ?');
      params.push(1);
    } else if (priceRange?.min !== undefined || priceRange?.max !== undefined) {
      if (priceRange.min !== undefined) {
        conditions.push('mi.price >= ?');
        params.push(priceRange.min);
      }
      if (priceRange.max !== undefined) {
        conditions.push('mi.price <= ?');
        params.push(priceRange.max);
      }
    }

    if (rating) {
      conditions.push('mi.rating >= ?');
      params.push(rating);
    }

    if (godotVersion) {
      conditions.push(`JSON_EXTRACT(mi.godot_versions, '$') LIKE ?`);
      params.push(`%${godotVersion}%`);
    }

    if (license) {
      conditions.push('mi.license = ?');
      params.push(license);
    }

    // Build ORDER BY clause
    const orderByMap: Record<string, string> = {
      relevance: 'mi.rating DESC, mi.downloads DESC',
      newest: 'mi.created_at DESC',
      oldest: 'mi.created_at ASC',
      most_downloaded: 'mi.downloads DESC',
      highest_rated: 'mi.rating DESC',
      most_reviewed: 'mi.review_count DESC',
      price_low: 'mi.price ASC',
      price_high: 'mi.price DESC',
      recently_updated: 'mi.updated_at DESC',
    };

    const orderBy = orderByMap[sortBy] || orderByMap.relevance;

    // Count total
    const countQuery = `
      SELECT COUNT(DISTINCT mi.id) as total
      FROM marketplace_items mi
      LEFT JOIN users u ON mi.creator_id = u.id
      WHERE ${conditions.join(' AND ')}
    `;

    const countResult = await this.db.prepare(countQuery).bind(...params).first<{ total: number }>();
    const total = countResult?.total || 0;

    // Fetch items
    const itemsQuery = `
      SELECT
        mi.*,
        u.id as creator_id, u.username, u.display_name, u.avatar_url, u.verified
      FROM marketplace_items mi
      LEFT JOIN users u ON mi.creator_id = u.id
      WHERE ${conditions.join(' AND ')}
      ORDER BY ${orderBy}
      LIMIT ? OFFSET ?
    `;

    const itemsResult = await this.db
      .prepare(itemsQuery)
      .bind(...params, pageSize, offset)
      .all();

    const items: MarketplaceItem[] = itemsResult.results.map((row: any) => ({
      id: row.id,
      slug: row.slug,
      title: row.title,
      description: row.description,
      longDescription: row.long_description,

      type: row.type,
      category: row.category,
      tags: JSON.parse(row.tags || '[]'),

      creatorId: row.creator_id,
      creator: {
        id: row.creator_id,
        username: row.username,
        displayName: row.display_name,
        avatarUrl: row.avatar_url,
        verified: row.verified,
      } as User,

      thumbnailUrl: row.thumbnail_url,
      screenshots: JSON.parse(row.screenshots || '[]'),
      videos: JSON.parse(row.videos || '[]'),
      demoUrl: row.demo_url,

      rating: row.rating,
      reviewCount: row.review_count,
      downloads: row.downloads,
      views: row.views,
      likes: row.likes,
      bookmarks: row.bookmarks,

      price: row.price,
      currency: row.currency,
      free: Boolean(row.free),

      version: row.version,
      godotVersions: JSON.parse(row.godot_versions || '[]'),
      minGodotVersion: row.min_godot_version,

      fileSize: row.file_size,
      fileCount: row.file_count,
      storageKey: row.storage_key,
      dependencies: JSON.parse(row.dependencies || '[]'),

      license: row.license,
      commercialUse: Boolean(row.commercial_use),
      redistributionAllowed: Boolean(row.redistribution_allowed),

      status: row.status,
      featured: Boolean(row.featured),
      curated: Boolean(row.curated),

      createdAt: row.created_at,
      updatedAt: row.updated_at,
      publishedAt: row.published_at,
      lastDownloadedAt: row.last_downloaded_at,
    }));

    // Fetch facets
    const facets = await this.fetchFacets(conditions, params);

    return {
      items,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
      facets,
    };
  }

  /**
   * Get marketplace item by ID
   */
  async getItemById(itemId: string): Promise<MarketplaceItem | null> {
    const query = `
      SELECT
        mi.*,
        u.id as creator_id, u.username, u.display_name, u.avatar_url,
        u.bio, u.website, u.github, u.twitter, u.verified
      FROM marketplace_items mi
      LEFT JOIN users u ON mi.creator_id = u.id
      WHERE mi.id = ? AND mi.status = 'approved'
    `;

    const result = await this.db.prepare(query).bind(itemId).first<any>();

    if (!result) return null;

    // Increment view count
    await this.db
      .prepare('UPDATE marketplace_items SET views = views + 1 WHERE id = ?')
      .bind(itemId)
      .run();

    return this.mapItemFromDb(result);
  }

  /**
   * Get marketplace item by slug
   */
  async getItemBySlug(slug: string): Promise<MarketplaceItem | null> {
    const query = `
      SELECT
        mi.*,
        u.id as creator_id, u.username, u.display_name, u.avatar_url,
        u.bio, u.website, u.github, u.twitter, u.verified
      FROM marketplace_items mi
      LEFT JOIN users u ON mi.creator_id = u.id
      WHERE mi.slug = ? AND mi.status = 'approved'
    `;

    const result = await this.db.prepare(query).bind(slug).first<any>();

    if (!result) return null;

    return this.mapItemFromDb(result);
  }

  /**
   * Create new marketplace item
   */
  async createItem(userId: string, item: Partial<MarketplaceItem>): Promise<MarketplaceItem> {
    const id = crypto.randomUUID();
    const slug = this.generateSlug(item.title!);
    const now = Date.now();

    const query = `
      INSERT INTO marketplace_items (
        id, slug, title, description, long_description,
        type, category, tags, creator_id,
        thumbnail_url, screenshots, videos, demo_url,
        price, currency, free,
        version, godot_versions, min_godot_version,
        file_size, file_count, storage_key, dependencies,
        license, commercial_use, redistribution_allowed,
        status, created_at, updated_at, published_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    await this.db.prepare(query).bind(
      id, slug, item.title, item.description, item.longDescription,
      item.type, item.category, JSON.stringify(item.tags || []), userId,
      item.thumbnailUrl, JSON.stringify(item.screenshots || []), JSON.stringify(item.videos || []), item.demoUrl,
      item.price || 0, item.currency || 'USD', item.free !== false,
      item.version || '1.0.0', JSON.stringify(item.godotVersions || []), item.minGodotVersion,
      item.fileSize || 0, item.fileCount || 0, item.storageKey || '', JSON.stringify(item.dependencies || []),
      item.license || 'MIT', item.commercialUse !== false, item.redistributionAllowed !== false,
      item.status || 'pending', now, now, item.status === 'approved' ? now : null,
    ).run();

    return this.getItemById(id)!;
  }

  /**
   * Update marketplace item
   */
  async updateItem(itemId: string, userId: string, updates: Partial<MarketplaceItem>): Promise<MarketplaceItem | null> {
    const existing = await this.getItemById(itemId);
    if (!existing || existing.creatorId !== userId) {
      return null;
    }

    const fields: string[] = [];
    const values: any[] = [];

    if (updates.title) {
      fields.push('title = ?, slug = ?');
      values.push(updates.title, this.generateSlug(updates.title));
    }
    if (updates.description) {
      fields.push('description = ?');
      values.push(updates.description);
    }
    if (updates.longDescription !== undefined) {
      fields.push('long_description = ?');
      values.push(updates.longDescription);
    }
    if (updates.tags) {
      fields.push('tags = ?');
      values.push(JSON.stringify(updates.tags));
    }
    if (updates.price !== undefined) {
      fields.push('price = ?, free = ?');
      values.push(updates.price, updates.price === 0);
    }
    if (updates.license) {
      fields.push('license = ?');
      values.push(updates.license);
    }
    if (updates.version) {
      fields.push('version = ?');
      values.push(updates.version);
    }

    if (fields.length === 0) return existing;

    fields.push('updated_at = ?');
    values.push(Date.now());
    values.push(itemId);

    await this.db
      .prepare(`UPDATE marketplace_items SET ${fields.join(', ')} WHERE id = ?`)
      .bind(...values)
      .run();

    return this.getItemById(itemId);
  }

  /**
   * Delete marketplace item
   */
  async deleteItem(itemId: string, userId: string): Promise<boolean> {
    const item = await this.getItemById(itemId);
    if (!item || item.creatorId !== userId) {
      return false;
    }

    await this.db.prepare('DELETE FROM marketplace_items WHERE id = ?').bind(itemId).run();
    return true;
  }

  /**
   * Record download
   */
  async recordDownload(itemId: string, userId: string, version: string): Promise<void> {
    const now = Date.now();

    // Check if already downloaded
    const existing = await this.db
      .prepare('SELECT * FROM downloads WHERE item_id = ? AND user_id = ?')
      .bind(itemId, userId)
      .first();

    if (existing) {
      await this.db
        .prepare('UPDATE downloads SET download_count = download_count + 1, last_downloaded_at = ? WHERE item_id = ? AND user_id = ?')
        .bind(now, itemId, userId)
        .run();
    } else {
      const id = crypto.randomUUID();
      await this.db
        .prepare('INSERT INTO downloads (id, item_id, user_id, version, file_size, created_at, last_downloaded_at) VALUES (?, ?, ?, ?, 0, ?, ?)')
        .bind(id, itemId, userId, version, now, now)
        .run();
    }

    // Update item stats
    await this.db
      .prepare('UPDATE marketplace_items SET downloads = downloads + 1, last_downloaded_at = ? WHERE id = ?')
      .bind(now, itemId)
      .run();
  }

  /**
   * Add review
   */
  async addReview(itemId: string, userId: string, review: Omit<Review, 'id' | 'itemId' | 'userId' | 'createdAt' | 'updatedAt' | 'verifiedPurchase'>): Promise<Review> {
    const id = crypto.randomUUID();
    const now = Date.now();

    const query = `
      INSERT INTO reviews (id, item_id, user_id, rating, title, content, helpful, not_helpful, verified_purchase, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    await this.db.prepare(query).bind(
      id, itemId, userId, review.rating, review.title, review.content,
      0, 0, review.verifiedPurchase, now, now
    ).run();

    // Update item rating stats
    await this.updateItemRatingStats(itemId);

    return {
      id,
      itemId,
      userId,
      ...review,
      helpful: 0,
      notHelpful: 0,
      createdAt: now,
      updatedAt: now,
    };
  }

  /**
   * Update item rating statistics
   */
  private async updateItemRatingStats(itemId: string): Promise<void> {
    const stats = await this.db
      .prepare('SELECT AVG(rating) as avg_rating, COUNT(*) as count FROM reviews WHERE item_id = ?')
      .bind(itemId)
      .first<{ avg_rating: number; count: number }>();

    await this.db
      .prepare('UPDATE marketplace_items SET rating = ?, review_count = ? WHERE id = ?')
      .bind(Math.round((stats?.avg_rating || 0) * 10) / 10, stats?.count || 0, itemId)
      .run();
  }

  /**
   * Fetch search facets
   */
  private async fetchFacets(conditions: string[], params: any[]): Promise<any> {
    // Simplified facet fetching - in production, use separate queries
    return {
      types: [],
      categories: [],
      tags: [],
      godotVersions: [],
      licenses: [],
      priceRanges: [],
    };
  }

  /**
   * Map database row to MarketplaceItem
   */
  private mapItemFromDb(row: any): MarketplaceItem {
    return {
      id: row.id,
      slug: row.slug,
      title: row.title,
      description: row.description,
      longDescription: row.long_description,

      type: row.type,
      category: row.category,
      tags: JSON.parse(row.tags || '[]'),

      creatorId: row.creator_id,
      creator: {
        id: row.creator_id,
        username: row.username,
        displayName: row.display_name,
        avatarUrl: row.avatar_url,
        bio: row.bio,
        website: row.website,
        github: row.github,
        twitter: row.twitter,
        verified: row.verified,
      } as User,

      thumbnailUrl: row.thumbnail_url,
      screenshots: JSON.parse(row.screenshots || '[]'),
      videos: JSON.parse(row.videos || '[]'),
      demoUrl: row.demo_url,

      rating: row.rating,
      reviewCount: row.review_count,
      downloads: row.downloads,
      views: row.views,
      likes: row.likes,
      bookmarks: row.bookmarks,

      price: row.price,
      currency: row.currency,
      free: Boolean(row.free),

      version: row.version,
      godotVersions: JSON.parse(row.godot_versions || '[]'),
      minGodotVersion: row.min_godot_version,

      fileSize: row.file_size,
      fileCount: row.file_count,
      storageKey: row.storage_key,
      dependencies: JSON.parse(row.dependencies || '[]'),

      license: row.license,
      commercialUse: Boolean(row.commercial_use),
      redistributionAllowed: Boolean(row.redistribution_allowed),

      status: row.status,
      featured: Boolean(row.featured),
      curated: Boolean(row.curated),

      createdAt: row.created_at,
      updatedAt: row.updated_at,
      publishedAt: row.published_at,
      lastDownloadedAt: row.last_downloaded_at,
    };
  }

  /**
   * Generate URL-friendly slug
   */
  private generateSlug(title: string): string {
    return title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .substring(0, 100);
  }
}
