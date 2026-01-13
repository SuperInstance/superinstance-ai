/**
 * Recommendation Service - Content discovery and recommendations
 */

import type { Recommendation, MarketplaceItem, SearchQuery, SearchResult } from '../types';

export class RecommendationService {
  constructor(
    private db: D1Database,
    private vectorIndex: VectorizeIndex
  ) {}

  /**
   * Get personalized recommendations for user
   */
  async getRecommendations(userId: string, limit = 20): Promise<Recommendation[]> {
    const algorithms = ['collaborative', 'content_based', 'trending', 'similar'];
    const recommendations: Recommendation[] = [];

    for (const algorithm of algorithms) {
      const algoRecs = await this.getRecommendationsByAlgorithm(userId, algorithm, Math.ceil(limit / algorithms.length));
      recommendations.push(...algoRecs);
    }

    // Sort by combined score and deduplicate
    const uniqueRecs = this.deduplicateAndSort(recommendations, limit);

    // Log recommendation events
    await this.logRecommendationEvents(userId, uniqueRecs);

    return uniqueRecs;
  }

  /**
   * Get recommendations by algorithm
   */
  private async getRecommendationsByAlgorithm(userId: string, algorithm: string, limit: number): Promise<Recommendation[]> {
    switch (algorithm) {
      case 'collaborative':
        return this.getCollaborativeRecommendations(userId, limit);
      case 'content_based':
        return this.getContentBasedRecommendations(userId, limit);
      case 'trending':
        return this.getTrendingRecommendations(limit);
      case 'similar':
        return this.getSimilarItemsRecommendations(userId, limit);
      default:
        return [];
    }
  }

  /**
   * Collaborative filtering recommendations
   */
  private async getCollaborativeRecommendations(userId: string, limit: number): Promise<Recommendation[]> {
    // Find users with similar download patterns
    const similarUsersQuery = `
      SELECT
        d2.user_id,
        COUNT(*) as common_items
      FROM downloads d1
      JOIN downloads d2 ON d1.item_id = d2.item_id
      WHERE d1.user_id = ? AND d2.user_id != ?
      GROUP BY d2.user_id
      ORDER BY common_items DESC
      LIMIT 20
    `;

    const similarUsers = await this.db
      .prepare(similarUsersQuery)
      .bind(userId, userId)
      .all<{ user_id: string; common_items: number }>();

    if (!similarUsers.results || similarUsers.results.length === 0) {
      return [];
    }

    const similarUserIds = similarUsers.results.map((u) => u.user_id);

    // Get items downloaded by similar users but not by current user
    const itemsQuery = `
      SELECT
        mi.*,
        COUNT(*) as download_count
      FROM downloads d
      JOIN marketplace_items mi ON d.item_id = mi.id
      WHERE d.user_id IN (${similarUserIds.map(() => '?').join(', ')})
        AND mi.status = 'approved'
        AND d.item_id NOT IN (SELECT item_id FROM downloads WHERE user_id = ?)
      GROUP BY mi.id
      ORDER BY download_count DESC, mi.rating DESC
      LIMIT ?
    `;

    const itemsResult = await this.db
      .prepare(itemsQuery)
      .bind(...similarUserIds, userId, limit)
      .all();

    const recommendations: Recommendation[] = (itemsResult.results || []).map((item: any) => ({
      itemId: item.id,
      item: this.mapItemFromDb(item),
      score: item.download_count,
      reason: 'Users with similar interests downloaded this',
      algorithm: 'collaborative',
    }));

    return recommendations;
  }

  /**
   * Content-based recommendations
   */
  private async getContentBasedRecommendations(userId: string, limit: number): Promise<Recommendation[]> {
    // Get user's download history
    const historyQuery = `
      SELECT
        mi.type,
        mi.category,
        mi.tags,
        mi.godot_versions
      FROM downloads d
      JOIN marketplace_items mi ON d.item_id = mi.id
      WHERE d.user_id = ?
      ORDER BY d.created_at DESC
      LIMIT 50
    `;

    const history = await this.db.prepare(historyQuery).bind(userId).all();

    if (!history.results || history.results.length === 0) {
      return [];
    }

    // Analyze preferences
    const typeCounts: Record<string, number> = {};
    const categoryCounts: Record<string, number> = {};
    const tagCounts: Record<string, number> = {};

    for (const item of history.results) {
      typeCounts[item.type] = (typeCounts[item.type] || 0) + 1;
      categoryCounts[item.category] = (categoryCounts[item.category] || 0) + 1;

      const tags = JSON.parse(item.tags || '[]');
      for (const tag of tags) {
        tagCounts[tag] = (tagCounts[tag] || 0) + 1;
      }
    }

    const preferredTypes = Object.keys(typeCounts).sort((a, b) => typeCounts[b] - typeCounts[a]).slice(0, 3);
    const preferredCategories = Object.keys(categoryCounts).sort((a, b) => categoryCounts[b] - categoryCounts[a]).slice(0, 3);
    const preferredTags = Object.keys(tagCounts).sort((a, b) => tagCounts[b] - tagCounts[a]).slice(0, 5);

    // Find matching items
    const itemsQuery = `
      SELECT mi.*
      FROM marketplace_items mi
      WHERE mi.status = 'approved'
        AND mi.id NOT IN (SELECT item_id FROM downloads WHERE user_id = ?)
        AND (
          mi.type IN (${preferredTypes.map(() => '?').join(', ')})
          OR mi.category IN (${preferredCategories.map(() => '?').join(', ')})
        )
      ORDER BY mi.rating DESC, mi.downloads DESC
      LIMIT ?
    `;

    const itemsResult = await this.db
      .prepare(itemsQuery)
      .bind(userId, ...preferredTypes, ...preferredCategories, limit)
      .all();

    const recommendations: Recommendation[] = (itemsResult.results || []).map((item: any) => {
      let matchScore = 0;
      if (preferredTypes.includes(item.type)) matchScore += 3;
      if (preferredCategories.includes(item.category)) matchScore += 2;

      const tags = JSON.parse(item.tags || '[]');
      for (const tag of tags) {
        if (preferredTags.includes(tag)) matchScore += 1;
      }

      return {
        itemId: item.id,
        item: this.mapItemFromDb(item),
        score: matchScore,
        reason: 'Matches your interests',
        algorithm: 'content_based',
      };
    });

    return recommendations.sort((a, b) => b.score - a.score);
  }

  /**
   * Trending recommendations
   */
  private async getTrendingRecommendations(limit: number): Promise<Recommendation[]> {
    const itemsQuery = `
      SELECT mi.*
      FROM marketplace_items mi
      WHERE mi.status = 'approved'
        AND mi.created_at > ?
      ORDER BY mi.downloads DESC, mi.rating DESC
      LIMIT ?
    `;

    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

    const itemsResult = await this.db.prepare(itemsQuery).bind(weekAgo, limit).all();

    const recommendations: Recommendation[] = (itemsResult.results || []).map((item: any) => ({
      itemId: item.id,
      item: this.mapItemFromDb(item),
      score: item.downloads,
      reason: 'Trending this week',
      algorithm: 'trending',
    }));

    return recommendations;
  }

  /**
   * Similar items recommendations
   */
  private async getSimilarItemsRecommendations(userId: string, limit: number): Promise<Recommendation[]> {
    // Get user's recently downloaded items
    const recentDownloadsQuery = `
      SELECT d.item_id, mi.type, mi.category, mi.tags
      FROM downloads d
      JOIN marketplace_items mi ON d.item_id = mi.id
      WHERE d.user_id = ?
      ORDER BY d.created_at DESC
      LIMIT 5
    `;

    const recentDownloads = await this.db.prepare(recentDownloadsQuery).bind(userId).all();

    if (!recentDownloads.results || recentDownloads.results.length === 0) {
      return [];
    }

    const recommendations: Recommendation[] = [];

    for (const download of recentDownloads.results) {
      const tags = JSON.parse(download.tags || '[]');

      // Find similar items
      const similarQuery = `
        SELECT mi.*
        FROM marketplace_items mi
        WHERE mi.status = 'approved'
          AND mi.id != ?
          AND mi.id NOT IN (SELECT item_id FROM downloads WHERE user_id = ?)
          AND (mi.type = ? OR mi.category = ?)
        ORDER BY mi.rating DESC, mi.downloads DESC
        LIMIT 3
      `;

      const similarResult = await this.db
        .prepare(similarQuery)
        .bind(download.item_id, userId, download.type, download.category)
        .all();

      for (const item of similarResult.results || []) {
        recommendations.push({
          itemId: item.id,
          item: this.mapItemFromDb(item),
          score: 0.8,
          reason: `Similar to ${download.item_id}`,
          algorithm: 'similar',
          sourceItemId: download.item_id,
        });
      }
    }

    return recommendations.slice(0, limit);
  }

  /**
   * Get "more like this" recommendations
   */
  async getMoreLikeThis(itemId: string, limit = 10): Promise<Recommendation[]> {
    // Get item details
    const item = await this.db
      .prepare('SELECT type, category, tags FROM marketplace_items WHERE id = ?')
      .bind(itemId)
      .first<{ type: string; category: string; tags: string }>();

    if (!item) return [];

    const tags = JSON.parse(item.tags || '[]');

    // Find similar items
    const similarQuery = `
      SELECT mi.*
      FROM marketplace_items mi
      WHERE mi.status = 'approved'
        AND mi.id != ?
        AND (
          mi.type = ?
          OR mi.category = ?
          OR mi.tags LIKE ?
        )
      ORDER BY mi.rating DESC, mi.downloads DESC
      LIMIT ?
    `;

    const tagPattern = tags.length > 0 ? `%"${tags[0]}"%` : '%';

    const similarResult = await this.db
      .prepare(similarQuery)
      .bind(itemId, item.type, item.category, tagPattern, limit)
      .all();

    const recommendations: Recommendation[] = (similarResult.results || []).map((row: any) => ({
      itemId: row.id,
      item: this.mapItemFromDb(row),
      score: 0.9,
      reason: 'Similar to this item',
      algorithm: 'similar',
      sourceItemId: itemId,
    }));

    return recommendations;
  }

  /**
   * Deduplicate and sort recommendations
   */
  private deduplicateAndSort(recommendations: Recommendation[], limit: number): Recommendation[] {
    const seen = new Set<string>();
    const unique: Recommendation[] = [];

    for (const rec of recommendations) {
      if (!seen.has(rec.itemId)) {
        seen.add(rec.itemId);
        unique.push(rec);
      }
    }

    return unique.sort((a, b) => b.score - a.score).slice(0, limit);
  }

  /**
   * Log recommendation events for analytics
   */
  private async logRecommendationEvents(userId: string, recommendations: Recommendation[]): Promise<void> {
    const now = Date.now();

    for (const rec of recommendations) {
      const eventId = crypto.randomUUID();
      await this.db
        .prepare(
          'INSERT INTO recommendation_events (id, user_id, item_id, algorithm, score, reason, shown_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
        )
        .bind(eventId, userId, rec.itemId, rec.algorithm, rec.score, rec.reason, now)
        .run();
    }
  }

  /**
   * Track recommendation click
   */
  async trackClick(userId: string, itemId: string): Promise<void> {
    const now = Date.now();

    await this.db
      .prepare('UPDATE recommendation_events SET clicked = ?, clicked_at = ? WHERE user_id = ? AND item_id = ? AND clicked = 0')
      .bind(true, now, userId, itemId)
      .run();
  }

  /**
   * Track recommendation install
   */
  async trackInstall(userId: string, itemId: string): Promise<void> {
    const now = Date.now();

    await this.db
      .prepare('UPDATE recommendation_events SET installed = ?, installed_at = ? WHERE user_id = ? AND item_id = ? AND installed = 0')
      .bind(true, now, userId, itemId)
      .run();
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
      type: row.type,
      category: row.category,
      tags: JSON.parse(row.tags || '[]'),
      creatorId: row.creator_id,
      thumbnailUrl: row.thumbnail_url,
      screenshots: JSON.parse(row.screenshots || '[]'),
      videos: JSON.parse(row.videos || '[]'),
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
    };
  }
}
