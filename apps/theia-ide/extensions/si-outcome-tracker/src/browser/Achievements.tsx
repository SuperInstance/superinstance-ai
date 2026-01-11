/**
 * StudyLoG.AI - Achievements Component
 *
 * Badge showcase with filtering, rarity display,
 * progress tracking, and achievement details.
 */

import * as React from 'react';
import {
  Achievement,
  AchievementRarity,
  AchievementCategory,
  ACHIEVEMENT_RARITY,
} from '../../common';

// ============================================================================
// Types
// ============================================================================

interface AchievementsProps {
  achievements: Achievement[];
  unlockedAchievements: string[];
  onShare?: (achievementId: string) => void;
}

// ============================================================================
// Achievement Badge Component
// ============================================================================

interface AchievementBadgeProps {
  achievement: Achievement;
  isUnlocked: boolean;
  progress?: number;
  onClick?: () => void;
  size?: 'small' | 'medium' | 'large';
}

const AchievementBadge: React.FC<AchievementBadgeProps> = ({
  achievement,
  isUnlocked,
  progress,
  onClick,
  size = 'medium',
}) => {
  const rarityInfo = ACHIEVEMENT_RARITY[achievement.rarity];
  const displayProgress = achievement.progress ?? progress ?? 0;

  return (
    <div
      className={`achievement-badge size-${size} ${isUnlocked ? 'unlocked' : 'locked'} rarity-${achievement.rarity}`}
      onClick={onClick}
    >
      {/* Badge background with glow */}
      <div
        className="badge-glow"
        style={{
          backgroundColor: isUnlocked ? rarityInfo.glowColor : 'transparent',
        }}
      />

      {/* Badge icon */}
      <div
        className="badge-icon"
        style={{
          backgroundColor: isUnlocked ? rarityInfo.color : '#4b5563',
          borderColor: isUnlocked ? rarityInfo.color : '#6b7280',
        }}
      >
        {achievement.secret && !isUnlocked ? (
          <i className="fa fa-question" />
        ) : (
          <i className={`fa ${achievement.icon}`} />
        )}

        {/* Progress ring for in-progress achievements */}
        {!isUnlocked && displayProgress > 0 && displayProgress < 100 && (
          <svg className="badge-progress-ring" width="100%" height="100%">
            <circle
              cx="50%"
              cy="50%"
              r="45%"
              fill="none"
              stroke="rgba(255,255,255,0.2)"
              strokeWidth={2}
            />
            <circle
              cx="50%"
              cy="50%"
              r="45%"
              fill="none"
              stroke={rarityInfo.color}
              strokeWidth={2}
              strokeDasharray={`${displayProgress * 2.83} 283`}
              transform="rotate(-90 50% 50%)"
              strokeLinecap="round"
            />
          </svg>
        )}
      </div>

      {/* Badge label */}
      {size !== 'small' && (
        <div className="badge-label">
          <span className="badge-name">
            {achievement.secret && !isUnlocked ? '???' : achievement.name}
          </span>
          <span className="badge-points">{achievement.points} pts</span>
        </div>
      )}

      {/* Lock overlay */}
      {!isUnlocked && (
        <div className="badge-lock">
          <i className="fa fa-lock" />
        </div>
      )}

      {/* Rarity indicator */}
      <div
        className="badge-rarity-indicator"
        style={{ backgroundColor: rarityInfo.color }}
      />
    </div>
  );
};

// ============================================================================
// Achievement Card Component
// ============================================================================

interface AchievementCardProps {
  achievement: Achievement;
  isUnlocked: boolean;
  unlockedAt?: number;
  onShare?: () => void;
}

const AchievementCard: React.FC<AchievementCardProps> = ({
  achievement,
  isUnlocked,
  unlockedAt,
  onShare,
}) => {
  const rarityInfo = ACHIEVEMENT_RARITY[achievement.rarity];
  const [expanded, setExpanded] = React.useState(false);

  const getCategoryIcon = (category: AchievementCategory): string => {
    const icons: Record<AchievementCategory, string> = {
      completion: 'fa-check-circle',
      exploration: 'fa-compass',
      mastery: 'fa-graduation-cap',
      social: 'fa-users',
      speed: 'fa-bolt',
      streak: 'fa-fire',
      secret: 'fa-eye-slash',
    };
    return icons[category];
  };

  const getCategoryColor = (category: AchievementCategory): string => {
    const colors: Record<AchievementCategory, string> = {
      completion: '#22c55e',
      exploration: '#3b82f6',
      mastery: '#a855f7',
      social: '#f472b6',
      speed: '#f59e0b',
      streak: '#ef4444',
      secret: '#6366f1',
    };
    return colors[category];
  };

  return (
    <div
      className={`achievement-card ${isUnlocked ? 'unlocked' : 'locked'} rarity-${achievement.rarity}`}
    >
      <div className="achievement-card-header" onClick={() => setExpanded(!expanded)}>
        <div
          className="achievement-card-icon"
          style={{ backgroundColor: isUnlocked ? rarityInfo.color : '#4b5563' }}
        >
          {achievement.secret && !isUnlocked ? (
            <i className="fa fa-question" />
          ) : (
            <i className={`fa ${achievement.icon}`} />
          )}
        </div>
        <div className="achievement-card-info">
          <h4 className="achievement-card-name">
            {achievement.secret && !isUnlocked ? '???' : achievement.name}
          </h4>
          <div className="achievement-card-meta">
            <span
              className="meta-category"
              style={{ color: getCategoryColor(achievement.category) }}
            >
              <i className={`fa ${getCategoryIcon(achievement.category)}`} />
              {achievement.category}
            </span>
            <span className="meta-rarity" style={{ color: rarityInfo.color }}>
              {achievement.rarity}
            </span>
            <span className="meta-points">{achievement.points} pts</span>
          </div>
        </div>
        <div className="achievement-card-expand">
          <i className={`fa fa-chevron-${expanded ? 'up' : 'down'}`} />
        </div>
      </div>

      {isUnlocked && unlockedAt && (
        <div className="achievement-card-unlocked">
          <i className="fa fa-calendar-check" />
          <span>Unlocked {new Date(unlockedAt).toLocaleDateString()}</span>
        </div>
      )}

      {expanded && (
        <div className="achievement-card-body">
          {!achievement.secret || isUnlocked ? (
            <>
              {achievement.longDescription && (
                <p className="achievement-description">
                  {achievement.longDescription}
                </p>
              )}

              {/* Requirements */}
              <div className="achievement-requirements">
                <h5>Requirements</h5>
                {achievement.requirements.map((req, i) => (
                  <div key={i} className={`requirement-item ${req.completed ? 'complete' : ''}`}>
                    <i className={`fa ${req.completed ? 'fa-check-circle' : 'fa-circle'}`} />
                    <span>{req.description}</span>
                    <span className="requirement-progress">
                      {req.current}/{req.target}
                    </span>
                  </div>
                ))}
              </div>

              {/* Rewards */}
              <div className="achievement-rewards">
                <h5>Rewards</h5>
                {achievement.rewards.map((reward, i) => (
                  <div key={i} className="reward-item">
                    <i
                      className={`fa ${
                        reward.type === 'xp'
                          ? 'fa-star'
                          : reward.type === 'badge'
                          ? 'fa-medal'
                          : reward.type === 'title'
                          ? 'fa-tag'
                          : reward.type === 'avatar'
                          ? 'fa-user-circle'
                          : 'fa-gift'
                      }`}
                    />
                    <span>{reward.description}</span>
                  </div>
                ))}
              </div>

              {/* Actions */}
              {isUnlocked && onShare && (
                <div className="achievement-actions">
                  <button className="share-btn" onClick={onShare}>
                    <i className="fa fa-share-alt" />
                    Share
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="achievement-secret">
              <i className="fa fa-eye-slash" />
              <p>This achievement is secret. Keep exploring to unlock it!</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Achievement Showcase Component (3D-like display)
// ============================================================================

interface AchievementShowcaseProps {
  achievements: Achievement[];
  unlockedIds: string[];
}

const AchievementShowcase: React.FC<AchievementShowcaseProps> = ({ achievements, unlockedIds }) => {
  const [selectedIndex, setSelectedIndex] = React.useState(0);

  // Filter to only unlocked achievements, sorted by rarity
  const unlockedAchievements = achievements
    .filter((a) => unlockedIds.includes(a.id))
    .sort((a, b) => {
      const rarityOrder = ['legendary', 'epic', 'rare', 'uncommon', 'common'];
      return rarityOrder.indexOf(a.rarity) - rarityOrder.indexOf(b.rarity);
    });

  if (unlockedAchievements.length === 0) {
    return (
      <div className="achievement-showcase-empty">
        <i className="fa fa-trophy" />
        <p>No achievements unlocked yet</p>
        <span>Complete lessons and challenges to earn your first achievement!</span>
      </div>
    );
  }

  const selected = unlockedAchievements[selectedIndex];
  const rarityInfo = ACHIEVEMENT_RARITY[selected.rarity];

  return (
    <div className="achievement-showcase">
      {/* Main display */}
      <div className="showcase-main">
        <div
          className="showcase-badge-large"
          style={{
            borderColor: rarityInfo.color,
            boxShadow: `0 0 60px ${rarityInfo.glowColor}40`,
          }}
        >
          <div className="showcase-badge-icon" style={{ backgroundColor: rarityInfo.color }}>
            <i className={`fa ${selected.icon}`} />
          </div>
          <div className="showcase-badge-rarity">{selected.rarity}</div>
        </div>
        <h3 className="showcase-name">{selected.name}</h3>
        <p className="showcase-description">{selected.description}</p>
        <div className="showcase-points">
          <i className="fa fa-star" />
          <span>{selected.points} points</span>
        </div>
      </div>

      {/* Thumbnail strip */}
      <div className="showcase-thumbnails">
        {unlockedAchievements.map((achievement, index) => {
          const info = ACHIEVEMENT_RARITY[achievement.rarity];
          return (
            <button
              key={achievement.id}
              className={`showcase-thumb ${index === selectedIndex ? 'active' : ''}`}
              onClick={() => setSelectedIndex(index)}
            >
              <div
                className="thumb-icon"
                style={{ backgroundColor: info.color, borderColor: info.color }}
              >
                <i className={`fa ${achievement.icon}`} />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

// ============================================================================
// Filter Bar Component
// ============================================================================

interface FilterBarProps {
  selectedRarities: AchievementRarity[];
  selectedCategories: AchievementCategory[];
  showLocked: boolean;
  onToggleRarity: (rarity: AchievementRarity) => void;
  onToggleCategory: (category: AchievementCategory) => void;
  onToggleShowLocked: () => void;
}

const FilterBar: React.FC<FilterBarProps> = ({
  selectedRarities,
  selectedCategories,
  showLocked,
  onToggleRarity,
  onToggleCategory,
  onToggleShowLocked,
}) => {
  const rarities: { id: AchievementRarity; name: string; color: string }[] = [
    { id: 'legendary', name: 'Legendary', color: '#f59e0b' },
    { id: 'epic', name: 'Epic', color: '#a855f7' },
    { id: 'rare', name: 'Rare', color: '#3b82f6' },
    { id: 'uncommon', name: 'Uncommon', color: '#22c55e' },
    { id: 'common', name: 'Common', color: '#9ca3af' },
  ];

  const categories: { id: AchievementCategory; name: string; icon: string }[] = [
    { id: 'completion', name: 'Completion', icon: 'fa-check-circle' },
    { id: 'exploration', name: 'Exploration', icon: 'fa-compass' },
    { id: 'mastery', name: 'Mastery', icon: 'fa-graduation-cap' },
    { id: 'social', name: 'Social', icon: 'fa-users' },
    { id: 'speed', name: 'Speed', icon: 'fa-bolt' },
    { id: 'streak', name: 'Streak', icon: 'fa-fire' },
    { id: 'secret', name: 'Secret', icon: 'fa-eye-slash' },
  ];

  return (
    <div className="achievement-filter-bar">
      {/* Rarity filters */}
      <div className="filter-group">
        <span className="filter-label">Rarity</span>
        <div className="filter-buttons">
          {rarities.map((rarity) => (
            <button
              key={rarity.id}
              className={`filter-chip ${selectedRarities.includes(rarity.id) ? 'active' : ''}`}
              style={{
                borderColor: selectedRarities.includes(rarity.id) ? rarity.color : undefined,
              }}
              onClick={() => onToggleRarity(rarity.id)}
            >
              <span
                className="chip-dot"
                style={{ backgroundColor: rarity.color }}
              />
              {rarity.name}
            </button>
          ))}
        </div>
      </div>

      {/* Category filters */}
      <div className="filter-group">
        <span className="filter-label">Category</span>
        <div className="filter-buttons">
          {categories.map((category) => (
            <button
              key={category.id}
              className={`filter-chip ${selectedCategories.includes(category.id) ? 'active' : ''}`}
              onClick={() => onToggleCategory(category.id)}
            >
              <i className={`fa ${category.icon}`} />
              {category.name}
            </button>
          ))}
        </div>
      </div>

      {/* Show locked toggle */}
      <div className="filter-group">
        <label className="filter-toggle">
          <input
            type="checkbox"
            checked={showLocked}
            onChange={onToggleShowLocked}
          />
          <span>Show Locked</span>
        </label>
      </div>
    </div>
  );
};

// ============================================================================
// Stats Overview Component
// ============================================================================

interface AchievementStatsProps {
  total: number;
  unlocked: number;
  totalPoints: number;
  byRarity: Record<AchievementRarity, number>;
}

const AchievementStats: React.FC<AchievementStatsProps> = ({
  total,
  unlocked,
  totalPoints,
  byRarity,
}) => {
  const percentage = total > 0 ? Math.round((unlocked / total) * 100) : 0;

  return (
    <div className="achievement-stats">
      <div className="stat-card main-stat">
        <div className="stat-value">{unlocked}/{total}</div>
        <div className="stat-label">Achievements</div>
        <div className="stat-bar">
          <div className="stat-fill" style={{ width: `${percentage}%` }} />
        </div>
        <div className="stat-percentage">{percentage}%</div>
      </div>

      <div className="stat-card">
        <div className="stat-value">{totalPoints.toLocaleString()}</div>
        <div className="stat-label">Total Points</div>
        <i className="fa fa-star stat-icon" />
      </div>

      <div className="stat-card rarity-breakdown">
        <div className="stat-label">By Rarity</div>
        <div className="rarity-stats">
          {(['legendary', 'epic', 'rare', 'uncommon', 'common'] as AchievementRarity[]).map(
            (rarity) => {
              const info = ACHIEVEMENT_RARITY[rarity];
              return (
                <div key={rarity} className="rarity-stat-item">
                  <div
                    className="rarity-dot"
                    style={{ backgroundColor: info.color }}
                  />
                  <span>{byRarity[rarity] || 0}</span>
                </div>
              );
            }
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Main Achievements Component
// ============================================================================`

export const AchievementsView: React.FC<AchievementsProps> = ({
  achievements,
  unlockedAchievements,
  onShare,
}) => {
  const [selectedRarities, setSelectedRarities] = React.useState<AchievementRarity[]>([]);
  const [selectedCategories, setSelectedCategories] = React.useState<AchievementCategory[]>([]);
  const [showLocked, setShowLocked] = React.useState(true);
  const [viewMode, setViewMode] = React.useState<'grid' | 'list' | 'showcase'>('grid');

  // Filter achievements
  const filteredAchievements = achievements.filter((achievement) => {
    const isUnlocked = unlockedAchievements.includes(achievement.id);

    // Show locked filter
    if (!showLocked && !isUnlocked) return false;

    // Rarity filter
    if (selectedRarities.length > 0 && !selectedRarities.includes(achievement.rarity)) {
      return false;
    }

    // Category filter
    if (selectedCategories.length > 0 && !selectedCategories.includes(achievement.category)) {
      return false;
    }

    return true;
  });

  // Calculate stats
  const stats = React.useMemo(() => {
    const byRarity: Record<AchievementRarity, number> = {
      legendary: 0,
      epic: 0,
      rare: 0,
      uncommon: 0,
      common: 0,
    };

    let totalPoints = 0;
    unlockedAchievements.forEach((id) => {
      const achievement = achievements.find((a) => a.id === id);
      if (achievement) {
        byRarity[achievement.rarity]++;
        totalPoints += achievement.points;
      }
    });

    return {
      total: achievements.length,
      unlocked: unlockedAchievements.length,
      totalPoints,
      byRarity,
    };
  }, [achievements, unlockedAchievements]);

  return (
    <div className="achievements-view">
      {/* Header */}
      <div className="achievements-header">
        <div className="header-left">
          <h2>Achievements</h2>
          <p>Unlock achievements by completing lessons and challenges</p>
        </div>
        <div className="header-controls">
          <div className="view-mode-toggle">
            <button
              className={`mode-btn ${viewMode === 'grid' ? 'active' : ''}`}
              onClick={() => setViewMode('grid')}
            >
              <i className="fa fa-th" />
            </button>
            <button
              className={`mode-btn ${viewMode === 'list' ? 'active' : ''}`}
              onClick={() => setViewMode('list')}
            >
              <i className="fa fa-list" />
            </button>
            <button
              className={`mode-btn ${viewMode === 'showcase' ? 'active' : ''}`}
              onClick={() => setViewMode('showcase')}
            >
              <i className="fa fa-crown" />
            </button>
          </div>
        </div>
      </div>

      {/* Stats */}
      <AchievementStats {...stats} />

      {/* Filters */}
      <FilterBar
        selectedRarities={selectedRarities}
        selectedCategories={selectedCategories}
        showLocked={showLocked}
        onToggleRarity={(rarity) => {
          if (selectedRarities.includes(rarity)) {
            setSelectedRarities(selectedRarities.filter((r) => r !== rarity));
          } else {
            setSelectedRarities([...selectedRarities, rarity]);
          }
        }}
        onToggleCategory={(category) => {
          if (selectedCategories.includes(category)) {
            setSelectedCategories(selectedCategories.filter((c) => c !== category));
          } else {
            setSelectedCategories([...selectedCategories, category]);
          }
        }}
        onToggleShowLocked={() => setShowLocked(!showLocked)}
      />

      {/* Showcase View */}
      {viewMode === 'showcase' && (
        <AchievementShowcase
          achievements={achievements}
          unlockedIds={unlockedAchievements}
        />
      )}

      {/* Grid View */}
      {viewMode === 'grid' && (
        <div className="achievements-grid">
          {filteredAchievements.map((achievement) => (
            <AchievementBadge
              key={achievement.id}
              achievement={achievement}
              isUnlocked={unlockedAchievements.includes(achievement.id)}
              size="large"
            />
          ))}
        </div>
      )}

      {/* List View */}
      {viewMode === 'list' && (
        <div className="achievements-list">
          {filteredAchievements.map((achievement) => (
            <AchievementCard
              key={achievement.id}
              achievement={achievement}
              isUnlocked={unlockedAchievements.includes(achievement.id)}
              unlockedAt={achievement.unlockedAt}
              onShare={() => onShare?.(achievement.id)}
            />
          ))}
        </div>
      )}

      {filteredAchievements.length === 0 && (
        <div className="achievements-empty">
          <i className="fa fa-filter" />
          <p>No achievements match your filters</p>
          <button
            className="clear-filters-btn"
            onClick={() => {
              setSelectedRarities([]);
              setSelectedCategories([]);
              setShowLocked(true);
            }}
          >
            Clear Filters
          </button>
        </div>
      )}
    </div>
  );
};

export default AchievementsView;
