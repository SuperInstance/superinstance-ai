/**
 * StudyLoG.AI - Bazaar Creator Profile
 *
 * Creator profile page with portfolio, stats, and contact options.
 */

import * as React from 'react';
import { Creator, CreatorStats, MarketplaceItem } from '../common';

interface CreatorProfileProps {
  creator: Creator;
  onClose: () => void;
}

export const CreatorProfile: React.FC<CreatorProfileProps> = ({ creator, onClose }) => {
  const [activeTab, setActiveTab] = React.useState<'items' | 'reviews' | 'about'>('items');
  const [items, setItems] = React.useState<MarketplaceItem[]>([]);
  const [stats, setStats] = React.useState<CreatorStats | null>(null);
  const [isFollowing, setIsFollowing] = React.useState(false);

  React.useEffect(() => {
    loadCreatorData();
  }, [creator.id]);

  const loadCreatorData = async () => {
    // Mock data - in real implementation, fetch from API
    const mockStats: CreatorStats = {
      totalItems: creator.totalItems,
      totalDownloads: creator.totalDownloads,
      totalRevenue: 1250,
      averageRating: creator.rating,
      followerCount: creator.followers,
      thisMonthDownloads: Math.floor(creator.totalDownloads * 0.1),
      thisMonthRevenue: 150,
    };
    setStats(mockStats);
    setIsFollowing(false);
  };

  const handleFollow = () => {
    setIsFollowing(!isFollowing);
  };

  const handleContact = () => {
    // Open contact dialog or mailto
    if (creator.website) {
      window.open(creator.website, '_blank');
    }
  };

  return (
    <div className="bazaar-creator-profile">
      {/* Header */}
      <button className="btn-back" onClick={onClose}>
        <i className="fa fa-arrow-left" />
        Back to Marketplace
      </button>

      {/* Profile Header */}
      <div className="profile-header">
        <div className="profile-banner" />
        <div className="profile-info">
          <div className="creator-avatar-large">
            {creator.avatar ? (
              <img src={creator.avatar} alt={creator.displayName} />
            ) : (
              <div className="avatar-placeholder">
                {creator.displayName.charAt(0).toUpperCase()}
              </div>
            )}
            {creator.verified && (
              <div className="verified-badge-large">
                <i className="fa fa-check-circle" />
              </div>
            )}
          </div>

          <div className="creator-details">
            <h1>
              {creator.displayName}
              {creator.verified && (
                <i className="fa fa-check-circle verified-icon" />
              )}
            </h1>
            <p className="creator-username">@{creator.username}</p>
            {creator.bio && <p className="creator-bio">{creator.bio}</p>}

            <div className="creator-links">
              {creator.website && (
                <a href={creator.website} target="_blank" rel="noopener noreferrer" className="creator-link">
                  <i className="fa fa-globe" />
                  Website
                </a>
              )}
              {creator.github && (
                <a href={`https://github.com/${creator.github}`} target="_blank" rel="noopener noreferrer" className="creator-link">
                  <i className="fa fa-github" />
                  GitHub
                </a>
              )}
              {creator.twitter && (
                <a href={`https://twitter.com/${creator.twitter}`} target="_blank" rel="noopener noreferrer" className="creator-link">
                  <i className="fa fa-twitter" />
                  Twitter
                </a>
              )}
            </div>
          </div>

          <div className="profile-actions">
            <button
              className={`btn-follow ${isFollowing ? 'following' : ''}`}
              onClick={handleFollow}
            >
              <i className={`fa ${isFollowing ? 'fa-check' : 'fa-plus'}`} />
              {isFollowing ? 'Following' : 'Follow'}
            </button>
            <button className="btn-contact" onClick={handleContact}>
              <i className="fa fa-envelope" />
              Contact
            </button>
          </div>
        </div>
      </div>

      {/* Stats */}
      {stats && (
        <div className="creator-stats-grid">
          <div className="stat-card">
            <i className="fa fa-cube" />
            <span className="stat-value">{stats.totalItems}</span>
            <span className="stat-label">Items</span>
          </div>
          <div className="stat-card">
            <i className="fa fa-download" />
            <span className="stat-value">{formatNumber(stats.totalDownloads)}</span>
            <span className="stat-label">Downloads</span>
          </div>
          <div className="stat-card">
            <i className="fa fa-users" />
            <span className="stat-value">{formatNumber(stats.followerCount)}</span>
            <span className="stat-label">Followers</span>
          </div>
          <div className="stat-card">
            <i className="fa fa-star" />
            <span className="stat-value">{stats.averageRating.toFixed(1)}</span>
            <span className="stat-label">Rating</span>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="profile-tabs">
        <button
          className={`tab-btn ${activeTab === 'items' ? 'active' : ''}`}
          onClick={() => setActiveTab('items')}
        >
          <i className="fa fa-cube" />
          Items ({creator.totalItems})
        </button>
        <button
          className={`tab-btn ${activeTab === 'reviews' ? 'active' : ''}`}
          onClick={() => setActiveTab('reviews')}
        >
          <i className="fa fa-star" />
          Reviews
        </button>
        <button
          className={`tab-btn ${activeTab === 'about' ? 'active' : ''}`}
          onClick={() => setActiveTab('about')}
        >
          <i className="fa fa-info-circle" />
          About
        </button>
      </div>

      {/* Tab Content */}
      <div className="profile-content">
        {activeTab === 'items' && (
          <div className="items-tab">
            {items.length === 0 ? (
              <div className="empty-state">
                <i className="fa fa-box-open fa-2x" />
                <p>No items published yet</p>
              </div>
            ) : (
              <div className="creator-items-grid">
                {items.map(item => (
                  <div key={item.id} className="creator-item-card">
                    <img src={item.thumbnail} alt={item.title} />
                    <div className="item-details">
                      <h4>{item.title}</h4>
                      <div className="item-meta">
                        <span>
                          <i className="fa fa-star" />
                          {item.rating.toFixed(1)}
                        </span>
                        <span>
                          <i className="fa fa-download" />
                          {formatNumber(item.downloads)}
                        </span>
                        <span className="item-price">
                          {item.free ? 'Free' : `$${item.price}`}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'reviews' && (
          <div className="reviews-tab">
            <div className="reviews-summary">
              <div className="summary-rating">
                <span className="rating-large">{creator.rating.toFixed(1)}</span>
                <span className="rating-label">Average Rating</span>
              </div>
              <div className="review-distribution">
                {[5, 4, 3, 2, 1].map(star => (
                  <div key={star} className="distribution-row">
                    <span>{star} ★</span>
                    <div className="bar-track">
                      <div
                        className="bar-fill"
                        style={{ width: `${star === 5 ? 70 : star === 4 ? 20 : star === 3 ? 7 : 3}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="recent-reviews">
              <h3>Recent Reviews</h3>
              <p className="empty-text">Reviews will appear here once users leave feedback.</p>
            </div>
          </div>
        )}

        {activeTab === 'about' && (
          <div className="about-tab">
            <div className="about-section">
              <h3>About</h3>
              {creator.bio ? (
                <p>{creator.bio}</p>
              ) : (
                <p className="empty-text">This creator hasn't added a bio yet.</p>
              )}
            </div>

            <div className="about-section">
              <h3>Member Since</h3>
              <p>{new Date(creator.joinedAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long' })}</p>
            </div>

            {stats && (
              <div className="about-section">
                <h3>This Month</h3>
                <div className="monthly-stats">
                  <div className="monthly-stat">
                    <i className="fa fa-download" />
                    <span>{formatNumber(stats.thisMonthDownloads)} downloads</span>
                  </div>
                  <div className="monthly-stat">
                    <i className="fa fa-dollar-sign" />
                    <span>${stats.thisMonthRevenue} earned</span>
                  </div>
                </div>
              </div>
            )}

            <div className="about-section">
              <h3>Badges</h3>
              <div className="badges-list">
                {creator.verified && (
                  <div className="badge verified-badge">
                    <i className="fa fa-check-circle" />
                    <span>Verified Creator</span>
                  </div>
                )}
                {creator.totalItems >= 10 && (
                  <div className="badge prolific-badge">
                    <i className="fa fa-trophy" />
                    <span>Prolific Creator</span>
                  </div>
                )}
                {creator.rating >= 4.5 && (
                  <div className="badge toprated-badge">
                    <i className="fa fa-star" />
                    <span>Top Rated</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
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
