import { Page, Locator, expect } from '@playwright/test';

/**
 * Bazaar Page Object Model
 *
 * Encapsulates interactions with the Bazaar marketplace interface
 */
export class BazaarPage {
  readonly page: Page;

  // Locators
  readonly pageContainer: Locator;
  readonly navigation: Locator;

  // Search and filter locators
  readonly searchInput: Locator;
  readonly searchButton: Locator;
  readonly filterButton: Locator;
  readonly filterModal: Locator;
  readonly categoryFilters: Locator;
  readonly priceFilter: Locator;
  readonly ratingFilter: Locator;
  readonly sortSelect: Locator;
  readonly applyFiltersButton: Locator;
  readonly clearFiltersButton: Locator;

  // Asset list locators
  readonly assetsGrid: Locator;
  readonly assetCard: (assetId: string) => Locator;
  readonly assetName: Locator;
  readonly assetCategory: Locator;
  readonly assetAuthor: Locator;
  readonly assetRating: Locator;
  readonly assetDownloads: Locator;
  readonly assetPrice: Locator;
  readonly freeBadge: Locator;

  // Asset preview locators
  readonly assetPreviewModal: Locator;
  readonly previewImage: Locator;
  readonly previewDescription: Locator;
  readonly previewStats: Locator;
  readonly previewTabs: Locator;
  readonly reviewsTab: Locator;
  readonly versionsTab: Locator;
  readonly authorTab: Locator;

  // Installation locators
  readonly installButton: Locator;
  readonly versionSelect: Locator;
  readonly installProgress: Locator;
  readonly installComplete: Locator;
  readonly installedBadge: Locator;

  // Publishing locators
  readonly publishButton: Locator;
  readonly publishWizard: Locator;
  readonly publishStep1: Locator;
  readonly publishStep2: Locator;
  readonly publishStep3: Locator;
  readonly publishStep4: Locator;
  readonly assetNameInput: Locator;
  readonly assetDescriptionInput: Locator;
  readonly assetCategorySelect: Locator;
  readonly assetTypeSelect: Locator;
  readonly assetPriceInput: Locator;
  readonly assetFileUpload: Locator;
  readonly assetPreviewImageUpload: Locator;
  readonly publishSubmit: Locator;
  readonly cancelPublish: Locator;

  // Review locators
  readonly reviewsSection: Locator;
  readonly reviewCard: Locator;
  readonly reviewAuthor: Locator;
  readonly reviewRating: Locator;
  readonly reviewComment: Locator;
  readonly reviewDate: Locator;
  readonly addReviewButton: Locator;
  readonly reviewModal: Locator;
  readonly ratingStars: Locator;
  readonly reviewCommentInput: Locator;
  readonly submitReviewButton: Locator;

  // Creator profile locators
  readonly creatorProfile: Locator;
  readonly creatorName: Locator;
  readonly creatorBio: Locator;
  readonly creatorAssets: Locator;
  readonly creatorStats: Locator;
  readonly followCreatorButton: Locator;

  // Download history locators
  readonly downloadHistoryButton: Locator;
  readonly downloadHistoryModal: Locator;
  readonly downloadHistoryList: Locator;
  readonly downloadHistoryItem: Locator;

  // Cart locators
  readonly cartButton: Locator;
  readonly cartBadge: Locator;
  readonly cartModal: Locator;
  readonly cartItems: Locator;
  readonly cartTotal: Locator;
  readonly checkoutButton: Locator;

  // Categories sidebar
  readonly categoriesSidebar: Locator;
  readonly categoryItem: (categoryId: string) => Locator;
  readonly featuredCategory: Locator;
  readonly newReleasesCategory: Locator;
  readonly popularCategory: Locator;

  // Featured content
  readonly featuredBanner: Locator;
  readonly featuredTitle: Locator;
  readonly featuredDescription: Locator;
  readonly featuredAction: Locator;

  // Navigation
  readonly homeButton: Locator;
  readonly cognitiveMillButton: Locator;
  readonly agentsButton: Locator;
  readonly settingsButton: Locator;

  constructor(page: Page) {
    this.page = page;

    // Page containers
    this.pageContainer = page.locator('[data-testid="bazaar-page"]');
    this.navigation = page.locator('[data-testid="bazaar-nav"]');

    // Search and filter
    this.searchInput = page.locator('[data-testid="bazaar-search-input"]');
    this.searchButton = page.locator('[data-testid="bazaar-search-btn"]');
    this.filterButton = page.locator('[data-testid="bazaar-filter-btn"]');
    this.filterModal = page.locator('[data-testid="filter-modal"]');
    this.categoryFilters = page.locator('[data-testid="category-filters"]');
    this.priceFilter = page.locator('[data-testid="price-filter"]');
    this.ratingFilter = page.locator('[data-testid="rating-filter"]');
    this.sortSelect = page.locator('[data-testid="sort-select"]');
    this.applyFiltersButton = page.locator('[data-testid="apply-filters-btn"]');
    this.clearFiltersButton = page.locator('[data-testid="clear-filters-btn"]');

    // Asset list
    this.assetsGrid = page.locator('[data-testid="assets-grid"]');
    this.assetCard = (assetId: string) =>
      page.locator(`[data-testid="asset-card-${assetId}"]`);
    this.assetName = page.locator('[data-testid="asset-name"]');
    this.assetCategory = page.locator('[data-testid="asset-category"]');
    this.assetAuthor = page.locator('[data-testid="asset-author"]');
    this.assetRating = page.locator('[data-testid="asset-rating"]');
    this.assetDownloads = page.locator('[data-testid="asset-downloads"]');
    this.assetPrice = page.locator('[data-testid="asset-price"]');
    this.freeBadge = page.locator('[data-testid="free-badge"]');

    // Asset preview
    this.assetPreviewModal = page.locator('[data-testid="asset-preview-modal"]');
    this.previewImage = page.locator('[data-testid="preview-image"]');
    this.previewDescription = page.locator('[data-testid="preview-description"]');
    this.previewStats = page.locator('[data-testid="preview-stats"]');
    this.previewTabs = page.locator('[data-testid="preview-tabs"]');
    this.reviewsTab = page.locator('[data-testid="reviews-tab"]');
    this.versionsTab = page.locator('[data-testid="versions-tab"]');
    this.authorTab = page.locator('[data-testid="author-tab"]');

    // Installation
    this.installButton = page.locator('[data-testid="install-asset-btn"]');
    this.versionSelect = page.locator('[data-testid="version-select"]');
    this.installProgress = page.locator('[data-testid="install-progress"]');
    this.installComplete = page.locator('[data-testid="install-complete"]');
    this.installedBadge = page.locator('[data-testid="installed-badge"]');

    // Publishing
    this.publishButton = page.locator('[data-testid="publish-btn"]');
    this.publishWizard = page.locator('[data-testid="publish-wizard"]');
    this.publishStep1 = page.locator('[data-testid="publish-step-1"]');
    this.publishStep2 = page.locator('[data-testid="publish-step-2"]');
    this.publishStep3 = page.locator('[data-testid="publish-step-3"]');
    this.publishStep4 = page.locator('[data-testid="publish-step-4"]');
    this.assetNameInput = page.locator('[data-testid="asset-name-input"]');
    this.assetDescriptionInput = page.locator('[data-testid="asset-description-input"]');
    this.assetCategorySelect = page.locator('[data-testid="asset-category-select"]');
    this.assetTypeSelect = page.locator('[data-testid="asset-type-select"]');
    this.assetPriceInput = page.locator('[data-testid="asset-price-input"]');
    this.assetFileUpload = page.locator('[data-testid="asset-file-upload"]');
    this.assetPreviewImageUpload = page.locator(
      '[data-testid="asset-preview-image-upload"]'
    );
    this.publishSubmit = page.locator('[data-testid="publish-submit"]');
    this.cancelPublish = page.locator('[data-testid="cancel-publish"]');

    // Reviews
    this.reviewsSection = page.locator('[data-testid="reviews-section"]');
    this.reviewCard = page.locator('[data-testid="review-card"]');
    this.reviewAuthor = page.locator('[data-testid="review-author"]');
    this.reviewRating = page.locator('[data-testid="review-rating"]');
    this.reviewComment = page.locator('[data-testid="review-comment"]');
    this.reviewDate = page.locator('[data-testid="review-date"]');
    this.addReviewButton = page.locator('[data-testid="add-review-btn"]');
    this.reviewModal = page.locator('[data-testid="review-modal"]');
    this.ratingStars = page.locator('[data-testid="rating-stars"]');
    this.reviewCommentInput = page.locator('[data-testid="review-comment-input"]');
    this.submitReviewButton = page.locator('[data-testid="submit-review-btn"]');

    // Creator profile
    this.creatorProfile = page.locator('[data-testid="creator-profile"]');
    this.creatorName = page.locator('[data-testid="creator-name"]');
    this.creatorBio = page.locator('[data-testid="creator-bio"]');
    this.creatorAssets = page.locator('[data-testid="creator-assets"]');
    this.creatorStats = page.locator('[data-testid="creator-stats"]');
    this.followCreatorButton = page.locator('[data-testid="follow-creator-btn"]');

    // Download history
    this.downloadHistoryButton = page.locator('[data-testid="download-history-btn"]');
    this.downloadHistoryModal = page.locator('[data-testid="download-history-modal"]');
    this.downloadHistoryList = page.locator('[data-testid="download-history-list"]');
    this.downloadHistoryItem = page.locator('[data-testid="download-history-item"]');

    // Cart
    this.cartButton = page.locator('[data-testid="cart-btn"]');
    this.cartBadge = page.locator('[data-testid="cart-badge"]');
    this.cartModal = page.locator('[data-testid="cart-modal"]');
    this.cartItems = page.locator('[data-testid="cart-items"]');
    this.cartTotal = page.locator('[data-testid="cart-total"]');
    this.checkoutButton = page.locator('[data-testid="checkout-btn"]');

    // Categories
    this.categoriesSidebar = page.locator('[data-testid="categories-sidebar"]');
    this.categoryItem = (categoryId: string) =>
      page.locator(`[data-testid="category-${categoryId}"]`);
    this.featuredCategory = page.locator('[data-testid="category-featured"]');
    this.newReleasesCategory = page.locator('[data-testid="category-new"]');
    this.popularCategory = page.locator('[data-testid="category-popular"]');

    // Featured
    this.featuredBanner = page.locator('[data-testid="featured-banner"]');
    this.featuredTitle = page.locator('[data-testid="featured-title"]');
    this.featuredDescription = page.locator('[data-testid="featured-description"]');
    this.featuredAction = page.locator('[data-testid="featured-action"]');

    // Navigation
    this.homeButton = page.locator('[data-testid="nav-home"]');
    this.cognitiveMillButton = page.locator('[data-testid="nav-cognitive-mill"]');
    this.agentsButton = page.locator('[data-testid="nav-agents"]');
    this.settingsButton = page.locator('[data-testid="nav-settings"]');
  }

  // ============================================================================
  // Navigation
  // ============================================================================

  /**
   * Navigate to Bazaar
   */
  async goto(): Promise<void> {
    await this.page.goto('/bazaar');
    await this.waitForPageLoad();
  }

  /**
   * Wait for page to load
   */
  async waitForPageLoad(): Promise<void> {
    await expect(this.pageContainer).toBeVisible({ timeout: 10000 });
  }

  // ============================================================================
  // Search and Filter
  // ============================================================================

  /**
   * Search for assets
   */
  async search(query: string): Promise<void> {
    await this.searchInput.fill(query);
    await this.searchButton.click();
    await this.page.waitForLoadState('networkidle');
  }

  /**
   * Open filter modal
   */
  async openFilters(): Promise<void> {
    await this.filterButton.click();
    await expect(this.filterModal).toBeVisible();
  }

  /**
   * Filter by category
   */
  async filterByCategory(category: string): Promise<void> {
    await this.openFilters();
    await this.categoryFilters.locator(`[data-category="${category}"]`).click();
    await this.applyFiltersButton.click();
  }

  /**
   * Filter by price range
   */
  async filterByPrice(minPrice: number, maxPrice: number): Promise<void> {
    await this.openFilters();
    await this.priceFilter.locator('[data-testid="min-price"]').fill(minPrice.toString());
    await this.priceFilter.locator('[data-testid="max-price"]').fill(maxPrice.toString());
    await this.applyFiltersButton.click();
  }

  /**
   * Filter by minimum rating
   */
  async filterByRating(minRating: number): Promise<void> {
    await this.openFilters();
    await this.ratingRatingStars(minRating);
    await this.applyFiltersButton.click();
  }

  /**
   * Click rating stars for filter
   */
  async ratingRatingStars(count: number): Promise<void> {
    for (let i = 0; i < count; i++) {
      await this.ratingFilter.locator(`[data-star-index="${i}"]`).click();
    }
  }

  /**
   * Sort results
   */
  async sortBy(sortOption: string): Promise<void> {
    await this.sortSelect.selectOption(sortOption);
    await this.page.waitForLoadState('networkidle');
  }

  /**
   * Clear all filters
   */
  async clearFilters(): Promise<void> {
    await this.openFilters();
    await this.clearFiltersButton.click();
  }

  // ============================================================================
  // Assets
  // ============================================================================

  /**
   * Get list of displayed assets
   */
  async getAssets(): Promise<
    Array<{ id: string; name: string; category: string; price: string }>
  > {
    const cards = await this.assetsGrid.locator('[data-asset-id]').all();
    const assets: Array<{ id: string; name: string; category: string; price: string }> = [];

    for (const card of cards) {
      const id = await card.getAttribute('data-asset-id');
      const name = await card.locator('[data-testid="asset-name"]').textContent();
      const category = await card.locator('[data-testid="asset-category"]').textContent();
      const price = await card.locator('[data-testid="asset-price"]').textContent();

      if (id && name && category && price) {
        assets.push({ id, name, category, price });
      }
    }

    return assets;
  }

  /**
   * Get asset count
   */
  async getAssetCount(): Promise<number> {
    return await this.assetsGrid.locator('[data-asset-id]').count();
  }

  /**
   * Open asset preview
   */
  async openAssetPreview(assetId: string): Promise<void> {
    await this.assetCard(assetId).click();
    await expect(this.assetPreviewModal).toBeVisible();
  }

  /**
   * Close asset preview
   */
  async closeAssetPreview(): Promise<void> {
    await this.page.click('[data-testid="close-preview"]');
    await expect(this.assetPreviewModal).not.toBeVisible();
  }

  // ============================================================================
  // Installation
  // ============================================================================

  /**
   * Install asset
   */
  async installAsset(assetId: string, version?: string): Promise<void> {
    await this.openAssetPreview(assetId);

    if (version) {
      await this.versionsTab.click();
      await this.versionSelect.selectOption(version);
    }

    await this.installButton.click();
    await expect(this.installProgress).toBeVisible();

    // Wait for installation to complete
    await expect(this.installComplete).toBeVisible({ timeout: 60000 });
  }

  /**
   * Check if asset is installed
   */
  async isAssetInstalled(assetId: string): Promise<boolean> {
    const card = this.assetCard(assetId);
    return await card.locator('[data-testid="installed-badge"]').isVisible().catch(() => false);
  }

  // ============================================================================
  // Publishing
  // ============================================================================

  /**
   * Open publish wizard
   */
  async openPublishWizard(): Promise<void> {
    await this.publishButton.click();
    await expect(this.publishWizard).toBeVisible();
    await expect(this.publishStep1).toBeVisible();
  }

  /**
   * Publish new asset
   */
  async publishAsset(config: {
    name: string;
    description: string;
    category: string;
    type: string;
    price: number;
    file: string;
    previewImage?: string;
  }): Promise<void> {
    await this.openPublishWizard();

    // Step 1: Basic info
    await this.assetNameInput.fill(config.name);
    await this.assetDescriptionInput.fill(config.description);
    await this.assetCategorySelect.selectOption(config.category);
    await this.page.click('[data-testid="publish-next"]');

    // Step 2: Type and pricing
    await expect(this.publishStep2).toBeVisible();
    await this.assetTypeSelect.selectOption(config.type);
    if (config.price > 0) {
      await this.page.click('[data-testid="paid-toggle"]');
      await this.assetPriceInput.fill(config.price.toString());
    }
    await this.page.click('[data-testid="publish-next"]');

    // Step 3: Upload files
    await expect(this.publishStep3).toBeVisible();
    const fileInput = await this.assetFileUpload.elementHandle();
    await fileInput?.setInputFiles(config.file);

    if (config.previewImage) {
      const previewInput = await this.assetPreviewImageUpload.elementHandle();
      await previewInput?.setInputFiles(config.previewImage);
    }
    await this.page.click('[data-testid="publish-next"]');

    // Step 4: Review and publish
    await expect(this.publishStep4).toBeVisible();
    await this.publishSubmit.click();

    // Wait for success
    await expect(this.page.locator('[data-testid="publish-success-toast"]')).toBeVisible();
  }

  // ============================================================================
  // Reviews
  // ============================================================================

  /**
   * Get reviews for asset
   */
  async getReviews(assetId: string): Promise<
    Array<{ author: string; rating: number; comment: string; date: string }>
  > {
    await this.openAssetPreview(assetId);
    await this.reviewsTab.click();

    const reviews: Array<{ author: string; rating: number; comment: string; date: string }> = [];
    const reviewCards = await this.reviewCard.all();

    for (const card of reviewCards) {
      const author = await card.locator('[data-testid="review-author"]').textContent();
      const ratingText = await card.locator('[data-testid="review-rating"]').textContent();
      const comment = await card.locator('[data-testid="review-comment"]').textContent();
      const date = await card.locator('[data-testid="review-date"]').textContent();

      const rating = ratingText ? parseInt(ratingText, 10) : 0;

      if (author && comment && date) {
        reviews.push({ author, rating, comment, date });
      }
    }

    return reviews;
  }

  /**
   * Add review for asset
   */
  async addReview(assetId: string, rating: number, comment: string): Promise<void> {
    await this.openAssetPreview(assetId);
    await this.reviewsTab.click();
    await this.addReviewButton.click();

    await expect(this.reviewModal).toBeVisible();

    // Click rating stars
    for (let i = 0; i < rating; i++) {
      await this.ratingStars.locator(`[data-star-index="${i}"]`).click();
    }

    await this.reviewCommentInput.fill(comment);
    await this.submitReviewButton.click();

    await expect(this.page.locator('[data-testid="review-submitted-toast"]')).toBeVisible();
  }

  // ============================================================================
  // Creator Profile
  // ============================================================================

  /**
   * Open creator profile
   */
  async openCreatorProfile(creatorId: string): Promise<void> {
    await this.page.click(`[data-creator-id="${creatorId}"]`);
    await expect(this.creatorProfile).toBeVisible();
  }

  /**
   * Get creator stats
   */
  async getCreatorStats(creatorId: string): Promise<{
    assets: number;
    downloads: number;
    rating: number;
  }> {
    await this.openCreatorProfile(creatorId);

    const assets = await this.creatorStats.locator('[data-testid="creator-assets-count"]').textContent();
    const downloads = await this.creatorStats.locator('[data-testid="creator-downloads"]').textContent();
    const rating = await this.creatorStats.locator('[data-testid="creator-rating"]').textContent();

    return {
      assets: assets ? parseInt(assets, 10) : 0,
      downloads: downloads ? parseInt(downloads, 10) : 0,
      rating: rating ? parseFloat(rating) : 0,
    };
  }

  /**
   * Follow creator
   */
  async followCreator(creatorId: string): Promise<void> {
    await this.openCreatorProfile(creatorId);
    await this.followCreatorButton.click();

    await expect(this.page.locator('[data-testid="following-toast"]')).toBeVisible();
  }

  // ============================================================================
  // Download History
  // ============================================================================

  /**
   * Open download history
   */
  async openDownloadHistory(): Promise<void> {
    await this.downloadHistoryButton.click();
    await expect(this.downloadHistoryModal).toBeVisible();
  }

  /**
   * Get download history
   */
  async getDownloadHistory(): Promise<Array<{ assetName: string; date: string }>> {
    await this.openDownloadHistory();

    const items = await this.downloadHistoryItem.all();
    const history: Array<{ assetName: string; date: string }> = [];

    for (const item of items) {
      const assetName = await item.locator('[data-testid="download-asset-name"]').textContent();
      const date = await item.locator('[data-testid="download-date"]').textContent();

      if (assetName && date) {
        history.push({ assetName, date });
      }
    }

    return history;
  }

  // ============================================================================
  // Cart
  // ============================================================================

  /**
   * Open cart
   */
  async openCart(): Promise<void> {
    await this.cartButton.click();
    await expect(this.cartModal).toBeVisible();
  }

  /**
   * Get cart item count
   */
  async getCartItemCount(): Promise<number> {
    const badgeText = await this.cartBadge.textContent();
    return badgeText ? parseInt(badgeText, 10) : 0;
  }

  /**
   * Add asset to cart
   */
  async addToCart(assetId: string): Promise<void> {
    await this.assetCard(assetId).locator('[data-testid="add-to-cart-btn"]').click();
    await expect(this.page.locator('[data-testid="added-to-cart-toast"]')).toBeVisible();
  }

  /**
   * Get cart total
   */
  async getCartTotal(): Promise<number> {
    const totalText = await this.cartTotal.textContent();
    return totalText ? parseFloat(totalText.replace(/[^0-9.]/g, '')) : 0;
  }

  /**
   * Checkout
   */
  async checkout(): Promise<void> {
    await this.openCart();
    await this.checkoutButton.click();
    await expect(this.page.locator('[data-testid="checkout-modal"]')).toBeVisible();
  }

  // ============================================================================
  // Navigation
  // ============================================================================

  /**
   * Navigate to Cognitive Mill
   */
  async goToCognitiveMill(): Promise<void> {
    await this.cognitiveMillButton.click();
  }

  /**
   * Navigate to Agents
   */
  async goToAgents(): Promise<void> {
    await this.agentsButton.click();
  }

  /**
   * Navigate to Settings
   */
  async goToSettings(): Promise<void> {
    await this.settingsButton.click();
  }

  // ============================================================================
  // Assertions
  // ============================================================================

  /**
   * Assert asset count
   */
  async assertAssetCount(count: number): Promise<void> {
    await expect(this.assetsGrid.locator('[data-asset-id]')).toHaveCount(count);
  }

  /**
   * Assert search results contain query
   */
  async assertSearchResultsContain(query: string): Promise<void> {
    const assets = await this.getAssets();
    const normalizedQuery = query.toLowerCase();
    const containsQuery = assets.some(
      (asset) =>
        asset.name.toLowerCase().includes(normalizedQuery) ||
        asset.category.toLowerCase().includes(normalizedQuery)
    );
    expect(containsQuery).toBe(true);
  }
}
