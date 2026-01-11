/**
 * StudyLoG.AI - Bazaar Marketplace Browser Panel
 *
 * Main marketplace browser component with grid/list views, search, and filtering.
 */

import * as React from 'react';
import { injectable, postConstruct, inject } from '@theia/core/shared/inversify';
import { ReactWidget } from '@theia/core/lib/browser/widgets/react-widget';
import { MessageService } from '@theia/core';
import { BazaarFrontendService } from './bazaar-frontend-service';
import { MarketplaceItem, Creator, ContentType, ContentCategory, SORT_OPTIONS } from '../common';
import { SearchPanel } from './SearchPanel';
import { ContentPreview } from './ContentPreview';
import { InstallDialog } from './InstallDialog';
import { PublishWizard } from './PublishWizard';
import { ReviewsPanel } from './ReviewsPanel';
import { CreatorProfile } from './CreatorProfile';
import { DownloadHistory } from './DownloadHistory';
import { VersionManager } from './VersionManager';
import './style/bazaar.css';

// ============================================================================
// Types
// ============================================================================

interface BazaarViewProps {
  service: BazaarFrontendService;
  onBack: () => void;
  onViewChange: (view: BazaarViewType) => void;
}

type BazaarViewType = 'browse' | 'installed' | 'downloads' | 'publish' | 'profile' | 'item' | 'creator';

// ============================================================================
// Loading Component
// ============================================================================

const LoadingSpinner: React.FC = () => (
  <div className="bazaar-loading">
    <i className="fa fa-spinner fa-spin fa-2x" />
    <p>Loading marketplace...</p>
  </div>
);

// ============================================================================
// Empty State Component
// ============================================================================

interface EmptyStateProps {
  icon: string;
  title: string;
  message: string;
  action?: { label: string; onClick: () => void };
}

const EmptyState: React.FC<EmptyStateProps> = ({ icon, title, message, action }) => (
  <div className="bazaar-empty-state">
    <i className={`fa ${icon} fa-3x`} />
    <h3>{title}</h3>
    <p>{message}</p>
    {action && <button className="bazaar-btn-primary" onClick={action.onClick}>{action.label}</button>}
  </div>
);

// ============================================================================
// Marketplace Grid Item Component
// ============================================================================

interface GridItemProps {
  item: MarketplaceItem;
  isInstalled: boolean;
  isInWishlist: boolean;
  onClick: () => void;
  onInstall: (e: React.MouseEvent) => void;
  onWishlist: (e: React.MouseEvent) => void;
}

const MarketplaceGridItem: React.FC<GridItemProps> = ({
  item,
  isInstalled,
  isInWishlist,
  onClick,
  onInstall,
  onWishlist,
}) => {
  const [imageError, setImageError] = React.useState(false);

  return (
    <div className="bazaar-grid-item" onClick={onClick}>
      <div className="item-thumbnail">
        {!imageError ? (
          <img src={item.thumbnail} alt={item.title} onError={() => setImageError(true)} />
        ) : (
          <div className="thumbnail-placeholder">
            <i className={`fa ${getContentIcon(item.type)} fa-2x`} />
          </div>
        )}
        {item.featured && <span className="item-badge featured">Featured</span>}
        {item.free && <span className="item-badge free">Free</span>}
        {item.curated && <span className="item-badge curated">Curated</span>}
        <div className="item-overlay">
          <button
            className="btn-install"
            onClick={onInstall}
            title={isInstalled ? 'Installed' : 'Install'}
          >
            <i className={`fa ${isInstalled ? 'fa-check' : 'fa-download'}`} />
          </button>
          <button
            className={`btn-wishlist ${isInWishlist ? 'active' : ''}`}
            onClick={onWishlist}
            title={isInWishlist ? 'Remove from wishlist' : 'Add to wishlist'}
          >
            <i className={`fa ${isInWishlist ? 'fa-heart' : 'fa-heart-o'}`} />
          </button>
        </div>
      </div>
      <div className="item-info">
        <h4 className="item-title">{item.title}</h4>
        <p className="item-description">{item.description}</p>
        <div className="item-meta">
          <span className="item-rating">
            <i className="fa fa-star" />
            {item.rating.toFixed(1)}
          </span>
          <span className="item-downloads">
            <i className="fa fa-download" />
            {formatNumber(item.downloads)}
          </span>
          <span className="item-price">
            {item.free ? 'Free' : `$${item.price}`}
          </span>
        </div>
        <div className="item-footer">
          <span className="item-creator">
            <img src={item.creator.avatar} alt="" className="creator-avatar" />
            {item.creator.displayName}
          </span>
          <span className="item-type">
            <i className={`fa ${getContentIcon(item.type)}`} />
          </span>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Marketplace List Item Component
// ============================================================================

interface ListItemProps {
  item: MarketplaceItem;
  isInstalled: boolean;
  isInWishlist: boolean;
  onClick: () => void;
  onInstall: (e: React.MouseEvent) => void;
  onWishlist: (e: React.MouseEvent) => void;
}

const MarketplaceListItem: React.FC<ListItemProps> = ({
  item,
  isInstalled,
  isInWishlist,
  onClick,
  onInstall,
  onWishlist,
}) => {
  const [imageError, setImageError] = React.useState(false);

  return (
    <div className="bazaar-list-item" onClick={onClick}>
      <div className="list-thumbnail">
        {!imageError ? (
          <img src={item.thumbnail} alt={item.title} onError={() => setImageError(true)} />
        ) : (
          <div className="thumbnail-placeholder">
            <i className={`fa ${getContentIcon(item.type)} fa-2x`} />
          </div>
        )}
      </div>
      <div className="list-info">
        <div className="list-header">
          <h4 className="list-title">{item.title}</h4>
          <span className="list-price">{item.free ? 'Free' : `$${item.price}`}</span>
        </div>
        <p className="list-description">{item.description}</p>
        <div className="list-meta">
          <span className="list-rating">
            {[...Array(5)].map((_, i) => (
              <i
                key={i}
                className={`fa fa-star${i < Math.floor(item.rating) ? '' : '-o'}`}
              />
            ))}
            <span>({item.reviewCount})</span>
          </span>
          <span className="list-downloads">
            <i className="fa fa-download" />
            {formatNumber(item.downloads)} downloads
          </span>
          <span className="list-updated">
            <i className="fa fa-clock" />
            {formatDate(item.lastUpdated)}
          </span>
          <span className="list-version">v{item.version}</span>
        </div>
        <div className="list-tags">
          {item.tags.slice(0, 4).map(tag => (
            <span key={tag} className="tag">#{tag}</span>
          ))}
        </div>
      </div>
      <div className="list-actions">
        <button
          className={`btn-install ${isInstalled ? 'installed' : ''}`}
          onClick={onInstall}
        >
          <i className={`fa ${isInstalled ? 'fa-check' : 'fa-download'}`} />
          {isInstalled ? 'Installed' : 'Install'}
        </button>
        <button
          className={`btn-wishlist ${isInWishlist ? 'active' : ''}`}
          onClick={onWishlist}
          title={isInWishlist ? 'Remove from wishlist' : 'Add to wishlist'}
        >
          <i className={`fa ${isInWishlist ? 'fa-heart' : 'fa-heart-o'}`} />
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// Browse View Component
// ============================================================================

interface BrowseViewProps {
  service: BazaarFrontendService;
  onViewChange: (view: BazaarViewType, data?: any) => void;
}

const BrowseView: React.FC<BrowseViewProps> = ({ service, onViewChange }) => {
  const [items, setItems] = React.useState<MarketplaceItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [viewMode, setViewMode] = React.useState<'grid' | 'list'>('grid');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [selectedItem, setSelectedItem] = React.useState<MarketplaceItem | null>(null);
  const [showInstallDialog, setShowInstallDialog] = React.useState(false);
  const [showPublishWizard, setShowPublishWizard] = React.useState(false);
  const [installedItems, setInstalledItems] = React.useState<Set<string>>(new Set());
  const [wishlist, setWishlist] = React.useState<Set<string>>(new Set());

  // Load initial data
  React.useEffect(() => {
    loadItems();
    loadUserData();
  }, []);

  const loadItems = async () => {
    setLoading(true);
    try {
      const mockItems = await service.getMockItems(24);
      setItems(mockItems);
    } catch (error) {
      console.error('Failed to load items:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadUserData = () => {
    setInstalledItems(new Set(service.getInstalledItems()));
    setWishlist(new Set(service.getWishlist()));
  };

  const handleItemClick = (item: MarketplaceItem) => {
    setSelectedItem(item);
  };

  const handleInstall = async (e: React.MouseEvent, item: MarketplaceItem) => {
    e.stopPropagation();
    setSelectedItem(item);
    setShowInstallDialog(true);
  };

  const handleWishlist = async (e: React.MouseEvent, item: MarketplaceItem) => {
    e.stopPropagation();
    const newWishlist = new Set(wishlist);
    if (newWishlist.has(item.id)) {
      await service.removeFromWishlist(item.id);
      newWishlist.delete(item.id);
    } else {
      await service.addToWishlist(item.id);
      newWishlist.add(item.id);
    }
    setWishlist(newWishlist);
  };

  const handleSearch = (query: string, filters: any) => {
    setSearchQuery(query);
    // In real implementation, this would call the API
  };

  const handleInstallConfirm = async () => {
    if (selectedItem) {
      const success = await service.installItem(selectedItem.id);
      if (success) {
        const newInstalled = new Set(installedItems);
        newInstalled.add(selectedItem.id);
        setInstalledItems(newInstalled);
      }
    }
    setShowInstallDialog(false);
  };

  const filteredItems = items.filter(item =>
    item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.tags.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="bazaar-browse-view">
      <div className="bazaar-header">
        <div className="header-left">
          <h1>Bazaar Marketplace</h1>
          <p className="header-subtitle">Discover community-created assets, scripts, and tutorials</p>
        </div>
        <div className="header-actions">
          <button
            className="btn-publish"
            onClick={() => setShowPublishWizard(true)}
          >
            <i className="fa fa-upload" />
            Publish
          </button>
        </div>
      </div>

      <div className="bazaar-content">
        <SearchPanel
          service={service}
          onSearch={handleSearch}
          onViewChange={onViewChange}
        />

        <div className="bazaar-main">
          <div className="bazaar-toolbar">
            <div className="toolbar-results">
              <span>{filteredItems.length} results</span>
            </div>
            <div className="toolbar-actions">
              <div className="view-toggle">
                <button
                  className={viewMode === 'grid' ? 'active' : ''}
                  onClick={() => setViewMode('grid')}
                  title="Grid view"
                >
                  <i className="fa fa-th" />
                </button>
                <button
                  className={viewMode === 'list' ? 'active' : ''}
                  onClick={() => setViewMode('list')}
                  title="List view"
                >
                  <i className="fa fa-list" />
                </button>
              </div>
              <select className="sort-select">
                {SORT_OPTIONS.map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {loading ? (
            <LoadingSpinner />
          ) : filteredItems.length === 0 ? (
            <EmptyState
              icon="fa-search"
              title="No results found"
              message="Try adjusting your search or filters"
            />
          ) : viewMode === 'grid' ? (
            <div className="bazaar-grid">
              {filteredItems.map(item => (
                <MarketplaceGridItem
                  key={item.id}
                  item={item}
                  isInstalled={installedItems.has(item.id)}
                  isInWishlist={wishlist.has(item.id)}
                  onClick={() => handleItemClick(item)}
                  onInstall={(e) => handleInstall(e, item)}
                  onWishlist={(e) => handleWishlist(e, item)}
                />
              ))}
            </div>
          ) : (
            <div className="bazaar-list">
              {filteredItems.map(item => (
                <MarketplaceListItem
                  key={item.id}
                  item={item}
                  isInstalled={installedItems.has(item.id)}
                  isInWishlist={wishlist.has(item.id)}
                  onClick={() => handleItemClick(item)}
                  onInstall={(e) => handleInstall(e, item)}
                  onWishlist={(e) => handleWishlist(e, item)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {selectedItem && !showInstallDialog && (
        <ContentPreview
          item={selectedItem}
          isInstalled={installedItems.has(selectedItem.id)}
          isInWishlist={wishlist.has(selectedItem.id)}
          onClose={() => setSelectedItem(null)}
          onInstall={() => setShowInstallDialog(true)}
          onWishlist={handleWishlist}
          onCreatorClick={() => onViewChange('creator', selectedItem.creator)}
        />
      )}

      {showInstallDialog && selectedItem && (
        <InstallDialog
          item={selectedItem}
          onConfirm={handleInstallConfirm}
          onCancel={() => setShowInstallDialog(false)}
        />
      )}

      {showPublishWizard && (
        <PublishWizard
          onClose={() => setShowPublishWizard(false)}
          onPublish={async (data) => {
            // Handle publishing
            console.log('Publish:', data);
            setShowPublishWizard(false);
          }}
        />
      )}
    </div>
  );
};

// ============================================================================
// Installed Items View
// ============================================================================

const InstalledView: React.FC<BazaarViewProps> = ({ service, onViewChange }) => {
  const [items, setItems] = React.useState<MarketplaceItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const installedIds = service.getInstalledItems();
  const [selectedItem, setSelectedItem] = React.useState<MarketplaceItem | null>(null);
  const [showVersionManager, setShowVersionManager] = React.useState(false);

  React.useEffect(() => {
    loadInstalledItems();
  }, []);

  const loadInstalledItems = async () => {
    setLoading(true);
    try {
      const allItems = await service.getMockItems(50);
      const installed = allItems.filter(item => installedIds.includes(item.id));
      setItems(installed);
    } finally {
      setLoading(false);
    }
  };

  const handleUninstall = async (item: MarketplaceItem) => {
    const success = await service.uninstallItem(item.id);
    if (success) {
      setItems(items.filter(i => i.id !== item.id));
      setSelectedItem(null);
    }
  };

  const handleUpdate = (item: MarketplaceItem) => {
    setSelectedItem(item);
    setShowVersionManager(true);
  };

  return (
    <div className="bazaar-installed-view">
      <div className="bazaar-header">
        <button className="btn-back" onClick={() => onViewChange('browse')}>
          <i className="fa fa-arrow-left" />
          Back to Marketplace
        </button>
        <h1>Installed Items</h1>
        <span className="item-count">{items.length} items installed</span>
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : items.length === 0 ? (
        <EmptyState
          icon="fa-download"
          title="No installed items"
          message="Browse the marketplace to find and install content"
          action={{ label: 'Browse Marketplace', onClick: () => onViewChange('browse') }}
        />
      ) : (
        <div className="installed-list">
          {items.map(item => (
            <div key={item.id} className="installed-item-card">
              <img src={item.thumbnail} alt={item.title} className="installed-thumbnail" />
              <div className="installed-info">
                <h4>{item.title}</h4>
                <p>v{item.version}</p>
                <span className="installed-size">{item.fileSize} MB</span>
              </div>
              <div className="installed-actions">
                <button
                  className="btn-update"
                  onClick={() => handleUpdate(item)}
                  title="Check for updates"
                >
                  <i className="fa fa-refresh" />
                </button>
                <button
                  className="btn-uninstall"
                  onClick={() => handleUninstall(item)}
                  title="Uninstall"
                >
                  <i className="fa fa-trash" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showVersionManager && selectedItem && (
        <VersionManager
          item={selectedItem}
          onClose={() => setShowVersionManager(false)}
          onUpdate={() => {
            setShowVersionManager(false);
            loadInstalledItems();
          }}
        />
      )}
    </div>
  );
};

// ============================================================================
// Downloads History View
// ============================================================================

const DownloadsView: React.FC<BazaarViewProps> = ({ service }) => {
  return (
    <div className="bazaar-downloads-view">
      <div className="bazaar-header">
        <h1>Download History</h1>
      </div>
      <DownloadHistory service={service} />
    </div>
  );
};

// ============================================================================
// Main Panel Content
// ============================================================================

interface PanelContentProps {
  service: BazaarFrontendService;
  currentView: BazaarViewType;
  onViewChange: (view: BazaarViewType, data?: any) => void;
}

const PanelContent: React.FC<PanelContentProps> = ({ service, currentView, onViewChange }) => {
  switch (currentView) {
    case 'browse':
      return <BrowseView service={service} onViewChange={onViewChange} />;
    case 'installed':
      return <InstalledView service={service} onViewChange={onViewChange} />;
    case 'downloads':
      return <DownloadsView service={service} onViewChange={onViewChange} />;
    default:
      return <BrowseView service={service} onViewChange={onViewChange} />;
  }
};

// ============================================================================
// Helper Functions
// ============================================================================

function getContentIcon(type: ContentType): string {
  const icons: Record<ContentType, string> = {
    godot_scene: 'fa-cube',
    gdscript: 'fa-code',
    shader: 'fa-palette',
    asset_3d: 'fa-shapes',
    audio: 'fa-music',
    texture: 'fa-image',
    tutorial: 'fa-graduation-cap',
    agent_config: 'fa-robot',
    learning_module: 'fa-book-open',
    project_template: 'fa-folder-open',
    plugin: 'fa-plug',
  };
  return icons[type] || 'fa-file';
}

function formatNumber(num: number): string {
  if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
  if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
  return num.toString();
}

function formatDate(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  if (days < 30) return `${Math.floor(days / 7)} weeks ago`;
  if (days < 365) return `${Math.floor(days / 30)} months ago`;
  return `${Math.floor(days / 365)} years ago`;
}

// ============================================================================
// Main Widget
// ============================================================================

@injectable()
export class MarketplaceBrowserPanel extends ReactWidget {
  static readonly ID = 'si-bazaar:browser';
  static readonly LABEL = 'Bazaar Marketplace';

  @inject(MessageService)
  protected readonly messageService!: MessageService;

  @inject(BazaarFrontendService)
  protected readonly service!: BazaarFrontendService;

  private currentView: BazaarViewType = 'browse';

  @postConstruct()
  protected async init(): Promise<void> {
    this.id = MarketplaceBrowserPanel.ID;
    this.title.label = MarketplaceBrowserPanel.LABEL;
    this.title.caption = 'Community marketplace for Godot assets and educational content';
    this.title.closable = true;
    this.title.iconClass = 'fa fa-store';
    this.addClass('si-bazaar-browser');
    this.update();
  }

  protected render(): React.ReactNode {
    return (
      <PanelContent
        service={this.service}
        currentView={this.currentView}
        onViewChange={this.handleViewChange}
      />
    );
  }

  private handleViewChange = (view: BazaarViewType, data?: any): void => {
    this.currentView = view;
    this.update();
  };

  // Public methods for commands
  openPublishWizard(): void {
    this.currentView = 'browse';
    this.update();
    setTimeout(() => {
      // This would trigger the publish wizard in the BrowseView
      const event = new CustomEvent('bazaar:open-publish');
      window.dispatchEvent(event);
    }, 100);
  }

  showInstalledItems(): void {
    this.currentView = 'installed';
    this.update();
  }

  showDownloads(): void {
    this.currentView = 'downloads';
    this.update();
  }

  dispose(): void {
    super.dispose();
  }
}
