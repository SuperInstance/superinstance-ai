/**
 * StudyLoG.AI - Bazaar Frontend Service
 *
 * Service for managing Bazaar marketplace state and operations.
 */

import { injectable, inject } from '@theia/core/shared/inversify';
import { MessageService } from '@theia/core';
import { FrontendApplicationStateService } from '@theia/core/lib/browser/frontend-application-state';
import { MarketplaceAPI, generateMockItems, generateMockReviews, generateMockCollections } from '../common';

export interface BazaarState {
  view: 'browse' | 'installed' | 'downloads' | 'publish' | 'profile';
  selectedItem?: string;
  selectedCreator?: string;
  searchQuery: string;
  filters: BazaarFilters;
  viewMode: 'grid' | 'list';
}

export interface BazaarFilters {
  types?: string[];
  categories?: string[];
  tags?: string[];
  priceRange?: { min?: number; max?: number; freeOnly?: boolean };
  rating?: number;
  godotVersion?: string;
  sortBy: string;
}

export interface NotificationItem {
  id: string;
  type: 'update' | 'review' | 'sale' | 'info';
  title: string;
  message: string;
  itemId?: string;
  read: boolean;
  createdAt: number;
}

@injectable()
export class BazaarFrontendService {
  @inject(MessageService)
  protected readonly messageService!: MessageService;

  @inject(FrontendApplicationStateService)
  protected readonly appState!: FrontendApplicationStateService;

  private api: MarketplaceAPI;
  private state: BazaarState;
  private notifications: NotificationItem[];
  private installedItems: Set<string>;
  private wishlist: Set<string>;

  constructor() {
    this.api = new MarketplaceAPI();
    this.state = {
      view: 'browse',
      searchQuery: '',
      filters: {
        sortBy: 'relevance',
      },
      viewMode: 'grid',
    };
    this.notifications = [];
    this.installedItems = new Set();
    this.wishlist = new Set();

    this.loadPersistedState();
  }

  // ========================================================================
  // State Management
  // ========================================================================

  getState(): BazaarState {
    return { ...this.state };
  }

  setState(updates: Partial<BazaarState>): void {
    this.state = { ...this.state, ...updates };
    this.persistState();
  }

  private persistState(): void {
    try {
      localStorage.setItem('bazaar:state', JSON.stringify(this.state));
    } catch {
      // Ignore storage errors
    }
  }

  private loadPersistedState(): void {
    try {
      const saved = localStorage.getItem('bazaar:state');
      if (saved) {
        const parsed = JSON.parse(saved);
        this.state = { ...this.state, ...parsed };
      }

      const installed = localStorage.getItem('bazaar:installed');
      if (installed) {
        this.installedItems = new Set(JSON.parse(installed));
      }

      const wishlist = localStorage.getItem('bazaar:wishlist');
      if (wishlist) {
        this.wishlist = new Set(JSON.parse(wishlist));
      }
    } catch {
      // Use defaults if loading fails
    }
  }

  // ========================================================================
  // API Access
  // ========================================================================

  getAPI(): MarketplaceAPI {
    return this.api;
  }

  // ========================================================================
  // Item Actions
  // ========================================================================

  async installItem(itemId: string): Promise<boolean> {
    try {
      this.messageService.progress('Installing item...', 0);

      // Simulate installation
      await new Promise(resolve => setTimeout(resolve, 2000));

      this.installedItems.add(itemId);
      this.persistInstalled();

      this.messageService.info('Item installed successfully!');
      return true;
    } catch (error) {
      this.messageService.error(`Installation failed: ${error}`);
      return false;
    }
  }

  async uninstallItem(itemId: string): Promise<boolean> {
    try {
      this.messageService.progress('Uninstalling item...', 0);

      // Simulate uninstallation
      await new Promise(resolve => setTimeout(resolve, 1000));

      this.installedItems.delete(itemId);
      this.persistInstalled();

      this.messageService.info('Item uninstalled successfully!');
      return true;
    } catch (error) {
      this.messageService.error(`Uninstallation failed: ${error}`);
      return false;
    }
  }

  isInstalled(itemId: string): boolean {
    return this.installedItems.has(itemId);
  }

  getInstalledItems(): string[] {
    return Array.from(this.installedItems);
  }

  private persistInstalled(): void {
    try {
      localStorage.setItem('bazaar:installed', JSON.stringify(Array.from(this.installedItems)));
    } catch {
      // Ignore storage errors
    }
  }

  // ========================================================================
  // Wishlist
  // ========================================================================

  async addToWishlist(itemId: string): Promise<boolean> {
    try {
      this.wishlist.add(itemId);
      this.persistWishlist();
      this.messageService.info('Added to wishlist!');
      return true;
    } catch (error) {
      this.messageService.error(`Failed to add to wishlist: ${error}`);
      return false;
    }
  }

  async removeFromWishlist(itemId: string): Promise<boolean> {
    try {
      this.wishlist.delete(itemId);
      this.persistWishlist();
      this.messageService.info('Removed from wishlist');
      return true;
    } catch (error) {
      this.messageService.error(`Failed to remove from wishlist: ${error}`);
      return false;
    }
  }

  isInWishlist(itemId: string): boolean {
    return this.wishlist.has(itemId);
  }

  getWishlist(): string[] {
    return Array.from(this.wishlist);
  }

  private persistWishlist(): void {
    try {
      localStorage.setItem('bazaar:wishlist', JSON.stringify(Array.from(this.wishlist)));
    } catch {
      // Ignore storage errors
    }
  }

  // ========================================================================
  // Notifications
  // ========================================================================

  getNotifications(): NotificationItem[] {
    return [...this.notifications].sort((a, b) => b.createdAt - a.createdAt);
  }

  getUnreadCount(): number {
    return this.notifications.filter(n => !n.read).length;
  }

  markAsRead(notificationId: string): void {
    const notification = this.notifications.find(n => n.id === notificationId);
    if (notification) {
      notification.read = true;
    }
  }

  markAllAsRead(): void {
    this.notifications.forEach(n => n.read = true);
  }

  dismiss(notificationId: string): void {
    this.notifications = this.notifications.filter(n => n.id !== notificationId);
  }

  addNotification(notification: Omit<NotificationItem, 'id' | 'createdAt'>): void {
    this.notifications.push({
      ...notification,
      id: `notif_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      createdAt: Date.now(),
    });
  }

  // ========================================================================
  // Mock Data (for development)
  // ========================================================================

  async getMockItems(count: number = 20) {
    return generateMockItems(count);
  }

  async getMockReviews(count: number = 10) {
    return generateMockReviews(count);
  }

  async getMockCollections() {
    return generateMockCollections();
  }
}
