/**
 * StudyLoG.AI - Bazaar Content Preview
 *
 * Detailed preview panel for marketplace items with screenshots,
 * reviews, and installation options.
 */

import * as React from 'react';
import { MarketplaceItem, Creator, CONTENT_TYPE_NAMES, CONTENT_TYPE_ICONS } from '../common';

interface ContentPreviewProps {
  item: MarketplaceItem;
  isInstalled: boolean;
  isInWishlist: boolean;
  onClose: () => void;
  onInstall: () => void;
  onWishlist: (e: React.MouseEvent, item: MarketplaceItem) => void;
  onCreatorClick?: (creator: Creator) => void;
}

export const ContentPreview: React.FC<ContentPreviewProps> = ({
  item,
  isInstalled,
  isInWishlist,
  onClose,
  onInstall,
  onWishlist,
  onCreatorClick,
}) => {
  const [activeTab, setActiveTab] = React.useState<'overview' | 'reviews' | 'changelog' | 'compatibility'>('overview');
  const [currentScreenshot, setCurrentScreenshot] = React.useState(0);
  const [showAllScreenshots, setShowAllScreenshots] = React.useState(false);

  const screenshots = showAllScreenshots ? item.screenshots : item.screenshots.slice(0, 4);

  return (
    <div className="bazaar-content-preview" onClick={(e) => {
      if (e.target === e.currentTarget) onClose();
    }}>
      <div className="preview-container" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="preview-header">
          <button className="btn-close" onClick={onClose}>
            <i className="fa fa-times" />
          </button>
          <div className="header-badges">
            {item.featured && <span className="badge featured">Featured</span>}
            {item.free && <span className="badge free">Free</span>}
            {item.curated && <span className="badge curated">Curated</span>}
          </div>
        </div>

        {/* Content */}
        <div className="preview-content">
          {/* Screenshots */}
          <div className="preview-screenshots">
            <div className="main-screenshot">
              <img src={item.screenshots[currentScreenshot]} alt={`${item.title} screenshot`} />
              {item.screenshots.length > 1 && (
                <div className="screenshot-nav">
                  <button
                    className="nav-prev"
                    onClick={() => setCurrentScreenshot((currentScreenshot - 1 + item.screenshots.length) % item.screenshots.length)}
                    disabled={currentScreenshot === 0}
                  >
                    <i className="fa fa-chevron-left" />
                  </button>
                  <span className="screenshot-counter">{currentScreenshot + 1} / {item.screenshots.length}</span>
                  <button
                    className="nav-next"
                    onClick={() => setCurrentScreenshot((currentScreenshot + 1) % item.screenshots.length)}
                    disabled={currentScreenshot === item.screenshots.length - 1}
                  >
                    <i className="fa fa-chevron-right" />
                  </button>
                </div>
              )}
            </div>
            <div className="screenshot-thumbnails">
              {item.screenshots.slice(0, 5).map((shot, index) => (
                <button
                  key={index}
                  className={`thumbnail ${currentScreenshot === index ? 'active' : ''}`}
                  onClick={() => setCurrentScreenshot(index)}
                >
                  <img src={shot} alt={`Screenshot ${index + 1}`} />
                </button>
              ))}
            </div>
          </div>

          {/* Info Panel */}
          <div className="preview-info">
            {/* Title Section */}
            <div className="info-title">
              <div className="title-header">
                <i className={`fa ${CONTENT_TYPE_ICONS[item.type]} type-icon`} />
                <div>
                  <h1>{item.title}</h1>
                  <span className="type-badge">{CONTENT_TYPE_NAMES[item.type]}</span>
                </div>
              </div>
              <div className="title-actions">
                <button
                  className={`btn-wishlist ${isInWishlist ? 'active' : ''}`}
                  onClick={(e) => onWishlist(e, item)}
                  title={isInWishlist ? 'Remove from wishlist' : 'Add to wishlist'}
                >
                  <i className={`fa ${isInWishlist ? 'fa-heart' : 'fa-heart-o'}`} />
                </button>
                <button className="btn-share" title="Share">
                  <i className="fa fa-share-alt" />
                </button>
                <button className="btn-report" title="Report">
                  <i className="fa fa-flag" />
                </button>
              </div>
            </div>

            {/* Creator */}
            <div className="info-creator" onClick={() => onCreatorClick?.(item.creator)}>
              <img src={item.creator.avatar} alt={item.creator.displayName} className="creator-avatar" />
              <div className="creator-info">
                <span className="creator-name">{item.creator.displayName}</span>
                {item.creator.verified && <i className="fa fa-check-circle verified" />}
                <span className="creator-stats">{item.creator.totalItems} items</span>
              </div>
              <button className="btn-follow">
                <i className="fa fa-plus" />
                Follow
              </button>
            </div>

            {/* Stats */}
            <div className="info-stats">
              <div className="stat">
                <i className="fa fa-star" />
                <span className="stat-value">{item.rating.toFixed(1)}</span>
                <span className="stat-label">({item.reviewCount} reviews)</span>
              </div>
              <div className="stat">
                <i className="fa fa-download" />
                <span className="stat-value">{formatNumber(item.downloads)}</span>
                <span className="stat-label">downloads</span>
              </div>
              <div className="stat">
                <i className="fa fa-eye" />
                <span className="stat-value">{formatNumber(item.viewCount)}</span>
                <span className="stat-label">views</span>
              </div>
              <div className="stat">
                <i className="fa fa-heart" />
                <span className="stat-value">{formatNumber(item.likeCount)}</span>
                <span className="stat-label">likes</span>
              </div>
            </div>

            {/* Pricing */}
            <div className="info-pricing">
              <div className="price-main">
                {item.free ? (
                  <span className="price-free">Free</span>
                ) : (
                  <span className="price-paid">${item.price}</span>
                )}
              </div>
              <div className="price-meta">
                <span className="price-license">{item.license}</span>
                <span className="price-size">{item.fileSize} MB</span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="info-actions">
              <button
                className={`btn-install ${isInstalled ? 'installed' : ''}`}
                onClick={onInstall}
              >
                <i className={`fa ${isInstalled ? 'fa-check' : 'fa-download'}`} />
                {isInstalled ? 'Installed' : 'Install to Project'}
              </button>
              <button className="btn-demo" disabled={!item.demoUrl}>
                <i className="fa fa-play-circle" />
                Try Demo
              </button>
            </div>

            {/* Tabs */}
            <div className="info-tabs">
              <button
                className={`tab-btn ${activeTab === 'overview' ? 'active' : ''}`}
                onClick={() => setActiveTab('overview')}
              >
                <i className="fa fa-info-circle" />
                Overview
              </button>
              <button
                className={`tab-btn ${activeTab === 'reviews' ? 'active' : ''}`}
                onClick={() => setActiveTab('reviews')}
              >
                <i className="fa fa-star" />
                Reviews ({item.reviewCount})
              </button>
              <button
                className={`tab-btn ${activeTab === 'changelog' ? 'active' : ''}`}
                onClick={() => setActiveTab('changelog')}
              >
                <i className="fa fa-history" />
                Changelog
              </button>
              <button
                className={`tab-btn ${activeTab === 'compatibility' ? 'active' : ''}`}
                onClick={() => setActiveTab('compatibility')}
              >
                <i className="fa fa-check-circle" />
                Compatibility
              </button>
            </div>

            {/* Tab Content */}
            <div className="tab-content">
              {activeTab === 'overview' && (
                <div className="tab-overview">
                  <h3>Description</h3>
                  <p>{item.description}</p>
                  {item.longDescription && <p className="long-description">{item.longDescription}</p>}

                  <h3>Features</h3>
                  <ul className="features-list">
                    <li>Production-ready code</li>
                    <li>Well documented with examples</li>
                    <li>Easy to customize</li>
                    <li>Optimized for performance</li>
                  </ul>

                  <h3>Technical Details</h3>
                  <div className="technical-details">
                    <div className="detail-row">
                      <span className="detail-label">Version:</span>
                      <span className="detail-value">v{item.version}</span>
                    </div>
                    <div className="detail-row">
                      <span className="detail-label">Files:</span>
                      <span className="detail-value">{item.fileCount} files</span>
                    </div>
                    <div className="detail-row">
                      <span className="detail-label">Size:</span>
                      <span className="detail-value">{item.fileSize} MB</span>
                    </div>
                    <div className="detail-row">
                      <span className="detail-label">License:</span>
                      <span className="detail-value">{item.license}</span>
                    </div>
                    <div className="detail-row">
                      <span className="detail-label">Last Updated:</span>
                      <span className="detail-value">{formatDate(item.lastUpdated)}</span>
                    </div>
                  </div>

                  <h3>Tags</h3>
                  <div className="tags-list">
                    {item.tags.map(tag => (
                      <span key={tag} className="tag">#{tag}</span>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'reviews' && (
                <div className="tab-reviews">
                  <div className="reviews-summary">
                    <div className="summary-rating">
                      <span className="rating-large">{item.rating.toFixed(1)}</span>
                      <div className="rating-stars">
                        {[...Array(5)].map((_, i) => (
                          <i
                            key={i}
                            className={`fa fa-star${i < Math.floor(item.rating) ? '' : '-o'}`}
                          />
                        ))}
                      </div>
                      <span className="rating-count">{item.reviewCount} reviews</span>
                    </div>
                    <button className="btn-write-review">
                      <i className="fa fa-pen" />
                      Write a Review
                    </button>
                  </div>
                  <div className="reviews-preview">
                    <p className="reviews-link">View all reviews →</p>
                  </div>
                </div>
              )}

              {activeTab === 'changelog' && (
                <div className="tab-changelog">
                  <div className="changelog-entry">
                    <div className="entry-header">
                      <span className="entry-version">v{item.version}</span>
                      <span className="entry-date">{formatDate(item.lastUpdated)}</span>
                    </div>
                    <ul className="entry-changes">
                      <li>Initial release</li>
                      <li>Full documentation included</li>
                      <li>Example scenes provided</li>
                    </ul>
                  </div>
                </div>
              )}

              {activeTab === 'compatibility' && (
                <div className="tab-compatibility">
                  <h3>Supported Godot Versions</h3>
                  <div className="version-list">
                    {item.godotVersion.map(version => (
                      <span key={version} className="version-badge">
                        <i className="fa fa-check" />
                        Godot {version}
                      </span>
                    ))}
                  </div>

                  <h3>Supported Platforms</h3>
                  <div className="platform-list">
                    {item.compatibility.platforms.includes('windows') && (
                      <span className="platform-badge">
                        <i className="fa fa-windows" />
                        Windows
                      </span>
                    )}
                    {item.compatibility.platforms.includes('linux') && (
                      <span className="platform-badge">
                        <i className="fa fa-linux" />
                        Linux
                      </span>
                    )}
                    {item.compatibility.platforms.includes('macos') && (
                      <span className="platform-badge">
                        <i className="fa fa-apple" />
                        macOS
                      </span>
                    )}
                    {item.compatibility.platforms.includes('android') && (
                      <span className="platform-badge">
                        <i className="fa fa-android" />
                        Android
                      </span>
                    )}
                    {item.compatibility.platforms.includes('ios') && (
                      <span className="platform-badge">
                        <i className="fa fa-mobile" />
                        iOS
                      </span>
                    )}
                    {item.compatibility.platforms.includes('web') && (
                      <span className="platform-badge">
                        <i className="fa fa-globe" />
                        Web
                      </span>
                    )}
                  </div>

                  <h3>Commercial Use</h3>
                  <div className="commercial-info">
                    {item.commercialUse ? (
                      <span className="commercial-allowed">
                        <i className="fa fa-check-circle" />
                        Allowed for commercial projects
                      </span>
                    ) : (
                      <span className="commercial-restricted">
                        <i className="fa fa-exclamation-circle" />
                        Personal use only
                      </span>
                    )}
                  </div>

                  {item.dependencies && item.dependencies.length > 0 && (
                    <>
                      <h3>Dependencies</h3>
                      <ul className="dependencies-list">
                        {item.dependencies.map(dep => (
                          <li key={dep}>{dep}</li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Helper Functions
// ============================================================================

function formatNumber(num: number): string {
  if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
  if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
  return num.toString();
}

function formatDate(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}
