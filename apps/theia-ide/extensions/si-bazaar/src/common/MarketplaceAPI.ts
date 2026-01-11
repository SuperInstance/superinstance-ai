/**
 * StudyLoG.AI - Bazaar Marketplace API Client
 *
 * API client for interacting with the community marketplace backend.
 */

import {
  MarketplaceItem,
  SearchResult,
  SearchQuery,
  Review,
  ReviewStats,
  PublishRequest,
  PublishProgress,
  InstalledItem,
  DownloadHistory,
  DownloadEntry,
  ItemVersion,
  MarketplaceNotification,
  UserProfile,
  Creator,
  CreatorStats,
  FeaturedSection,
  CuratedCollection,
  MarketplaceApiResponse,
  PaginatedResponse,
  ContentType,
  Tag,
} from './MarketplaceTypes';

// ============================================================================
// Configuration
// ============================================================================

const API_BASE_URL = '/api/bazaar';
const API_VERSION = 'v1';

// ============================================================================
// API Client Class
// ============================================================================

export class MarketplaceAPI {
  private baseUrl: string;
  private authToken?: string;
  private activeRequests: Map<string, XMLHttpRequest> = new Map();

  constructor(baseUrl: string = API_BASE_URL, authToken?: string) {
    this.baseUrl = `${baseUrl}/${API_VERSION}`;
    this.authToken = authToken;
  }

  setAuthToken(token: string): void {
    this.authToken = token;
  }

  clearAuthToken(): void {
    this.authToken = undefined;
  }

  /**
   * Abort all active requests
   */
  abortAllRequests(): void {
    this.activeRequests.forEach((xhr) => {
      xhr.abort();
    });
    this.activeRequests.clear();
  }

  /**
   * Abort a specific request by ID
   */
  abortRequest(requestId: string): void {
    const xhr = this.activeRequests.get(requestId);
    if (xhr) {
      xhr.abort();
      this.activeRequests.delete(requestId);
    }
  }

  private get headers(): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    if (this.authToken) {
      headers['Authorization'] = `Bearer ${this.authToken}`;
    }

    return headers;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<MarketplaceApiResponse<T>> {
    try {
      const url = `${this.baseUrl}${endpoint}`;
      const response = await fetch(url, {
        ...options,
        headers: { ...this.headers, ...options.headers },
      });

      const data = await response.json();

      if (!response.ok) {
        return {
          success: false,
          error: data.message || data.error || 'Request failed',
          errors: data.errors,
        };
      }

      return {
        success: true,
        data,
        metadata: {
          timestamp: Date.now(),
          requestId: response.headers.get('x-request-id') || '',
        },
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  // ========================================================================
  // Search and Browse
  // ========================================================================

  async search(query: SearchQuery): Promise<MarketplaceApiResponse<SearchResult>> {
    const params = new URLSearchParams();

    if (query.query) params.append('q', query.query);
    if (query.type) params.append('type', query.type.join(','));
    if (query.category) params.append('category', query.category.join(','));
    if (query.tags) params.append('tags', query.tags.join(','));
    if (query.creator) params.append('creator', query.creator);
    if (query.rating) params.append('rating', query.rating.toString());
    if (query.godotVersion) params.append('godot', query.godotVersion);
    if (query.license) params.append('license', query.license);
    if (query.sortBy) params.append('sort', query.sortBy);
    if (query.priceRange?.freeOnly) params.append('free', 'true');
    if (query.priceRange?.min !== undefined) params.append('minPrice', query.priceRange.min.toString());
    if (query.priceRange?.max !== undefined) params.append('maxPrice', query.priceRange.max.toString());
    params.append('page', (query.page || 1).toString());
    params.append('pageSize', (query.pageSize || 20).toString());

    return this.request<SearchResult>(`/search?${params.toString()}`);
  }

  async getFeatured(): Promise<MarketplaceApiResponse<FeaturedSection[]>> {
    return this.request<FeaturedSection[]>('/featured');
  }

  async getTrending(limit: number = 10): Promise<MarketplaceApiResponse<MarketplaceItem[]>> {
    return this.request<MarketplaceItem[]>(`/trending?limit=${limit}`);
  }

  async getNewReleases(limit: number = 10): Promise<MarketplaceApiResponse<MarketplaceItem[]>> {
    return this.request<MarketplaceItem[]>(`/new?limit=${limit}`);
  }

  async getFreeItems(limit: number = 10): Promise<MarketplaceApiResponse<MarketplaceItem[]>> {
    return this.request<MarketplaceItem[]>(`/free?limit=${limit}`);
  }

  async getItemById(id: string): Promise<MarketplaceApiResponse<MarketplaceItem>> {
    return this.request<MarketplaceItem>(`/items/${id}`);
  }

  async getItemBySlug(slug: string): Promise<MarketplaceApiResponse<MarketplaceItem>> {
    return this.request<MarketplaceItem>(`/items/slug/${slug}`);
  }

  async getRelatedItems(id: string, limit: number = 6): Promise<MarketplaceApiResponse<MarketplaceItem[]>> {
    return this.request<MarketplaceItem[]>(`/items/${id}/related?limit=${limit}`);
  }

  // ========================================================================
  // Collections
  // ========================================================================

  async getCollections(): Promise<MarketplaceApiResponse<CuratedCollection[]>> {
    return this.request<CuratedCollection[]>('/collections');
  }

  async getCollectionById(id: string): Promise<MarketplaceApiResponse<CuratedCollection>> {
    return this.request<CuratedCollection>(`/collections/${id}`);
  }

  // ========================================================================
  // Tags
  // ========================================================================

  async getPopularTags(limit: number = 50): Promise<MarketplaceApiResponse<Tag[]>> {
    return this.request<Tag[]>(`/tags/popular?limit=${limit}`);
  }

  async getTagsByType(type: string): Promise<MarketplaceApiResponse<Tag[]>> {
    return this.request<Tag[]>(`/tags?type=${type}`);
  }

  // ========================================================================
  // Reviews and Ratings
  // ========================================================================

  async getItemReviews(
    itemId: string,
    page: number = 1,
    pageSize: number = 10
  ): Promise<MarketplaceApiResponse<PaginatedResponse<Review>>> {
    return this.request<PaginatedResponse<Review>>(
      `/items/${itemId}/reviews?page=${page}&pageSize=${pageSize}`
    );
  }

  async getReviewStats(itemId: string): Promise<MarketplaceApiResponse<ReviewStats>> {
    return this.request<ReviewStats>(`/items/${itemId}/reviews/stats`);
  }

  async submitReview(
    itemId: string,
    review: Omit<Review, 'id' | 'itemId' | 'userId' | 'createdAt' | 'updatedAt' | 'helpful' | 'notHelpful'>
  ): Promise<MarketplaceApiResponse<Review>> {
    return this.request<Review>(`/items/${itemId}/reviews`, {
      method: 'POST',
      body: JSON.stringify(review),
    });
  }

  async updateReview(
    reviewId: string,
    updates: Partial<Review>
  ): Promise<MarketplaceApiResponse<Review>> {
    return this.request<Review>(`/reviews/${reviewId}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  }

  async deleteReview(reviewId: string): Promise<MarketplaceApiResponse<void>> {
    return this.request<void>(`/reviews/${reviewId}`, {
      method: 'DELETE',
    });
  }

  async markReviewHelpful(reviewId: string, helpful: boolean): Promise<MarketplaceApiResponse<void>> {
    return this.request<void>(`/reviews/${reviewId}/helpful`, {
      method: 'POST',
      body: JSON.stringify({ helpful }),
    });
  }

  // ========================================================================
  // Creators
  // ========================================================================

  async getCreatorById(id: string): Promise<MarketplaceApiResponse<Creator>> {
    return this.request<Creator>(`/creators/${id}`);
  }

  async getCreatorByUsername(username: string): Promise<MarketplaceApiResponse<Creator>> {
    return this.request<Creator>(`/creators/username/${username}`);
  }

  async getCreatorStats(id: string): Promise<MarketplaceApiResponse<CreatorStats>> {
    return this.request<CreatorStats>(`/creators/${id}/stats`);
  }

  async getCreatorItems(
    id: string,
    page: number = 1,
    pageSize: number = 12
  ): Promise<MarketplaceApiResponse<PaginatedResponse<MarketplaceItem>>> {
    return this.request<PaginatedResponse<MarketplaceItem>>(
      `/creators/${id}/items?page=${page}&pageSize=${pageSize}`
    );
  }

  async followCreator(id: string): Promise<MarketplaceApiResponse<void>> {
    return this.request<void>(`/creators/${id}/follow`, {
      method: 'POST',
    });
  }

  async unfollowCreator(id: string): Promise<MarketplaceApiResponse<void>> {
    return this.request<void>(`/creators/${id}/follow`, {
      method: 'DELETE',
    });
  }

  // ========================================================================
  // Publishing
  // ========================================================================

  async publishItem(
    request: PublishRequest,
    onProgress?: (progress: PublishProgress) => void
  ): Promise<MarketplaceApiResponse<MarketplaceItem>> {
    // For file uploads, we need to use FormData
    const formData = new FormData();

    // Add metadata
    formData.append('metadata', JSON.stringify({
      itemType: request.itemType,
      title: request.title,
      description: request.description,
      longDescription: request.longDescription,
      category: request.category,
      tags: request.tags,
      pricing: request.pricing,
      license: request.license,
      godotVersion: request.godotVersion,
      dependencies: request.dependencies,
      commercialUse: request.commercialUse,
      redistributionAllowed: request.redistributionAllowed,
      draft: request.draft,
    }));

    // Add files
    request.files.forEach((file, index) => {
      formData.append(`file_${index}`, file as unknown as Blob);
    });

    // Add screenshots
    request.screenshots.forEach((screenshot, index) => {
      formData.append(`screenshot_${index}`, screenshot as unknown as Blob);
    });

    if (request.thumbnail) {
      formData.append('thumbnail', request.thumbnail as unknown as Blob);
    }

    try {
      const xhr = new XMLHttpRequest();
      const requestId = `publish-${Date.now()}-${Math.random()}`;

      // Track this request
      this.activeRequests.set(requestId, xhr);

      return new Promise((resolve) => {
        xhr.upload.addEventListener('progress', (e) => {
          if (e.lengthComputable && onProgress) {
            onProgress({
              stage: 'upload',
              progress: (e.loaded / e.total) * 100,
              message: 'Uploading files...',
            });
          }
        });

        xhr.addEventListener('load', () => {
          // Remove from tracking when done
          this.activeRequests.delete(requestId);

          if (xhr.status >= 200 && xhr.status < 300) {
            const data = JSON.parse(xhr.responseText);
            resolve({
              success: true,
              data,
              metadata: {
                timestamp: Date.now(),
                requestId: xhr.getResponseHeader('x-request-id') || '',
              },
            });
          } else {
            const error = JSON.parse(xhr.responseText);
            resolve({
              success: false,
              error: error.message || 'Upload failed',
              errors: error.errors,
            });
          }
        });

        xhr.addEventListener('error', () => {
          // Remove from tracking on error
          this.activeRequests.delete(requestId);

          resolve({
            success: false,
            error: 'Network error during upload',
          });
        });

        xhr.addEventListener('abort', () => {
          // Remove from tracking on abort
          this.activeRequests.delete(requestId);

          resolve({
            success: false,
            error: 'Upload aborted',
          });
        });

        xhr.open('POST', `${this.baseUrl}/items/publish`);
        if (this.authToken) {
          xhr.setRequestHeader('Authorization', `Bearer ${this.authToken}`);
        }
        xhr.send(formData);
      });
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  async updateItem(
    id: string,
    updates: Partial<PublishRequest>
  ): Promise<MarketplaceApiResponse<MarketplaceItem>> {
    return this.request<MarketplaceItem>(`/items/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  }

  async deleteItem(id: string): Promise<MarketplaceApiResponse<void>> {
    return this.request<void>(`/items/${id}`, {
      method: 'DELETE',
    });
  }

  // ========================================================================
  // Installation and Downloads
  // ========================================================================

  async installItem(
    id: string,
    version?: string,
    installPath?: string
  ): Promise<MarketplaceApiResponse<InstalledItem>> {
    return this.request<InstalledItem>(`/items/${id}/install`, {
      method: 'POST',
      body: JSON.stringify({ version, installPath }),
    });
  }

  async getInstalledItems(): Promise<MarketplaceApiResponse<InstalledItem[]>> {
    return this.request<InstalledItem[]>('/installed');
  }

  async uninstallItem(id: string): Promise<MarketplaceApiResponse<void>> {
    return this.request<void>(`/installed/${id}`, {
      method: 'DELETE',
    });
  }

  async updateInstalledItem(id: string): Promise<MarketplaceApiResponse<InstalledItem>> {
    return this.request<InstalledItem>(`/installed/${id}/update`, {
      method: 'POST',
    });
  }

  async checkForUpdates(): Promise<MarketplaceApiResponse<InstalledItem[]>> {
    return this.request<InstalledItem[]>('/installed/updates');
  }

  async getDownloadHistory(): Promise<MarketplaceApiResponse<DownloadHistory>> {
    return this.request<DownloadHistory>('/downloads/history');
  }

  async retryDownload(downloadId: string): Promise<MarketplaceApiResponse<DownloadEntry>> {
    return this.request<DownloadEntry>(`/downloads/${downloadId}/retry`, {
      method: 'POST',
    });
  }

  // ========================================================================
  // Version Management
  // ========================================================================

  async getItemVersions(id: string): Promise<MarketplaceApiResponse<ItemVersion[]>> {
    return this.request<ItemVersion[]>(`/items/${id}/versions`);
  }

  async getLatestVersion(id: string): Promise<MarketplaceApiResponse<ItemVersion>> {
    return this.request<ItemVersion>(`/items/${id}/versions/latest`);
  }

  async compareVersions(id: string, currentVersion: string): Promise<MarketplaceApiResponse<ItemVersion>> {
    return this.request<ItemVersion>(`/items/${id}/versions/compare?current=${currentVersion}`);
  }

  // ========================================================================
  // User Profile
  // ========================================================================

  async getUserProfile(): Promise<MarketplaceApiResponse<UserProfile>> {
    return this.request<UserProfile>('/profile');
  }

  async updateUserProfile(updates: Partial<UserProfile>): Promise<MarketplaceApiResponse<UserProfile>> {
    return this.request<UserProfile>('/profile', {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  }

  async getUserLibrary(): Promise<MarketplaceApiResponse<MarketplaceItem[]>> {
    return this.request<MarketplaceItem[]>('/profile/library');
  }

  async getUserWishlist(): Promise<MarketplaceApiResponse<MarketplaceItem[]>> {
    return this.request<MarketplaceItem[]>('/profile/wishlist');
  }

  async addToWishlist(itemId: string): Promise<MarketplaceApiResponse<void>> {
    return this.request<void>(`/profile/wishlist/${itemId}`, {
      method: 'POST',
    });
  }

  async removeFromWishlist(itemId: string): Promise<MarketplaceApiResponse<void>> {
    return this.request<void>(`/profile/wishlist/${itemId}`, {
      method: 'DELETE',
    });
  }

  // ========================================================================
  // Notifications
  // ========================================================================

  async getNotifications(): Promise<MarketplaceApiResponse<MarketplaceNotification[]>> {
    return this.request<MarketplaceNotification[]>('/notifications');
  }

  async markNotificationRead(id: string): Promise<MarketplaceApiResponse<void>> {
    return this.request<void>(`/notifications/${id}/read`, {
      method: 'POST',
    });
  }

  async markAllNotificationsRead(): Promise<MarketplaceApiResponse<void>> {
    return this.request<void>('/notifications/read-all', {
      method: 'POST',
    });
  }

  async dismissNotification(id: string): Promise<MarketplaceApiResponse<void>> {
    return this.request<void>(`/notifications/${id}`, {
      method: 'DELETE',
    });
  }

  // ========================================================================
  // Analytics (for creators)
  // ========================================================================

  async getItemAnalytics(itemId: string, period: '7d' | '30d' | '90d' | 'all' = '30d'): Promise<MarketplaceApiResponse<{
    downloads: number;
    views: number;
    revenue: number;
    rating: number;
    dailyData: Array<{ date: string; downloads: number; views: number; revenue: number }>;
  }>> {
    return this.request(`/items/${itemId}/analytics?period=${period}`);
  }

  async getCreatorAnalytics(period: '7d' | '30d' | '90d' | 'all' = '30d'): Promise<MarketplaceApiResponse<{
    totalItems: number;
    totalDownloads: number;
    totalRevenue: number;
    averageRating: number;
    topItems: Array<{ itemId: string; title: string; downloads: number; revenue: number }>;
    dailyData: Array<{ date: string; downloads: number; revenue: number }>;
  }>> {
    return this.request(`/creators/analytics?period=${period}`);
  }
}

// ============================================================================
// Mock Data Generator (for development)
// ============================================================================

export function generateMockItems(count: number = 20): MarketplaceItem[] {
  const types: ContentType[] = ['godot_scene', 'gdscript', 'shader', 'asset_3d', 'audio', 'tutorial', 'agent_config'];
  const creators: Creator[] = [
    {
      id: 'c1',
      username: 'gamedev_pro',
      displayName: 'GameDev Pro',
      avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=gamedev',
      verified: true,
      followers: 1234,
      rating: 4.8,
      totalItems: 15,
      totalDownloads: 45000,
      joinedAt: Date.now() - 365 * 24 * 60 * 60 * 1000,
    },
    {
      id: 'c2',
      username: 'shader_wizard',
      displayName: 'Shader Wizard',
      avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=shader',
      verified: true,
      followers: 892,
      rating: 4.9,
      totalItems: 22,
      totalDownloads: 32000,
      joinedAt: Date.now() - 180 * 24 * 60 * 60 * 1000,
    },
  ];

  const titles = [
    'Advanced Water Shader',
    'Character Controller System',
    'AI Pathfinding Grid',
    'Procedural Terrain Generator',
    'Inventory System',
    'Dialogue System',
    'Save/Load Framework',
    'Particle Effects Library',
    'UI Components Pack',
    'Audio Manager',
    'Day/Night Cycle',
    'Vehicle Physics',
    'Networking Framework',
    'Achievement System',
    'Crafting System',
  ];

  const descriptions = [
    'A comprehensive solution for your game development needs.',
    'Easy to integrate and customize for your project.',
    'Production-ready with clean, documented code.',
    'Optimized for performance with extensive configuration options.',
  ];

  return Array.from({ length: count }, (_, i) => {
    const type = types[Math.floor(Math.random() * types.length)];
    const creator = creators[Math.floor(Math.random() * creators.length)];
    const free = Math.random() > 0.6;

    return {
      id: `item_${i + 1}`,
      slug: `${titles[i % titles.length].toLowerCase().replace(/\s+/g, '-')}-${i + 1}`,
      title: titles[i % titles.length],
      description: descriptions[Math.floor(Math.random() * descriptions.length)],
      type,
      category: type === 'shader' ? 'shaders' : type === 'tutorial' ? 'education' : 'tools',
      tags: ['godot4', 'production-ready', Math.random() > 0.5 ? 'multiplayer' : 'singleplayer'].slice(0, Math.floor(Math.random() * 4) + 2),
      creator,
      thumbnail: `https://picsum.photos/400/300?random=${i}`,
      screenshots: Array.from({ length: Math.floor(Math.random() * 4) + 1 }, (_, j) =>
        `https://picsum.photos/800/600?random=${i}-${j}`
      ),
      rating: 3.5 + Math.random() * 1.5,
      reviewCount: Math.floor(Math.random() * 200) + 5,
      downloads: Math.floor(Math.random() * 10000) + 100,
      viewCount: Math.floor(Math.random() * 50000) + 500,
      likeCount: Math.floor(Math.random() * 1000) + 10,
      price: free ? 0 : Math.floor(Math.random() * 50) + 5,
      currency: 'USD',
      free,
      version: '1.0.0',
      godotVersion: ['4.2', '4.3'],
      lastUpdated: Date.now() - Math.floor(Math.random() * 90) * 24 * 60 * 60 * 1000,
      publishedAt: Date.now() - Math.floor(Math.random() * 365) * 24 * 60 * 60 * 1000,
      fileSize: Math.floor(Math.random() * 50) + 1,
      fileCount: Math.floor(Math.random() * 20) + 1,
      license: 'MIT',
      commercialUse: true,
      redistributionAllowed: true,
      status: 'approved',
      featured: Math.random() > 0.9,
      curated: Math.random() > 0.85,
      compatibility: {
        godotVersions: ['4.2', '4.3'],
        platforms: ['windows', 'linux', 'macos'],
        fileFormats: ['.tscn', '.gd'],
      },
    };
  });
}

export function generateMockReviews(count: number = 10): Review[] {
  const usernames = ['indie_dev', 'godot_fan', 'game_designer', 'artist_pro', 'music_maker'];
  const titles = ['Great asset!', 'Exactly what I needed', 'Well documented', 'Some issues but good', 'Highly recommend'];
  const contents = [
    'This saved me hours of work. The code is clean and easy to understand.',
    'Works perfectly with my project. Good job!',
    'Could use more documentation but overall solid.',
    'Excellent support from the creator.',
    'Would like to see more features in future updates.',
  ];

  return Array.from({ length: count }, (_, i) => ({
    id: `review_${i + 1}`,
    itemId: 'item_1',
    userId: `user_${i + 1}`,
    username: usernames[i % usernames.length],
    avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${i}`,
    rating: 3 + Math.floor(Math.random() * 3),
    title: titles[i % titles.length],
    content: contents[i % contents.length],
    helpful: Math.floor(Math.random() * 20),
    notHelpful: Math.floor(Math.random() * 5),
    createdAt: Date.now() - Math.floor(Math.random() * 60) * 24 * 60 * 60 * 1000,
    updatedAt: Date.now() - Math.floor(Math.random() * 60) * 24 * 60 * 60 * 1000,
    verifiedPurchase: Math.random() > 0.2,
  }));
}

export function generateMockCollections(): CuratedCollection[] {
  return [
    {
      id: 'col_1',
      title: 'Essential Godot 4 Plugins',
      description: 'Must-have plugins for any Godot 4 project',
      thumbnail: 'https://picsum.photos/600/300?random=coll1',
      creator: {
        id: 'staff',
        username: 'bazaar_curator',
        displayName: 'Bazaar Curator',
        verified: true,
        followers: 5000,
        rating: 5,
        totalItems: 100,
        totalDownloads: 500000,
        joinedAt: Date.now() - 365 * 24 * 60 * 60 * 1000,
      },
      itemCount: 12,
      items: [],
      featured: true,
      updatedAt: Date.now() - 7 * 24 * 60 * 60 * 1000,
    },
    {
      id: 'col_2',
      title: 'Starter Kits for Beginners',
      description: 'Perfect collections for those just starting with Godot',
      thumbnail: 'https://picsum.photos/600/300?random=coll2',
      creator: {
        id: 'staff',
        username: 'bazaar_curator',
        displayName: 'Bazaar Curator',
        verified: true,
        followers: 5000,
        rating: 5,
        totalItems: 100,
        totalDownloads: 500000,
        joinedAt: Date.now() - 365 * 24 * 60 * 60 * 1000,
      },
      itemCount: 8,
      items: [],
      featured: true,
      updatedAt: Date.now() - 3 * 24 * 60 * 60 * 1000,
    },
  ];
}
