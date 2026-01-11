/**
 * StudyLoG.AI - Skill Tree Component
 *
 * Interactive skill tree visualization with unlock paths,
 * progress tracking, and skill details.
 */

import * as React from 'react';
import {
  Skill,
  SkillProgress,
  SkillCategory,
  SkillTier,
  SKILL_CATEGORY_ICONS,
  getXPForLevel,
} from '../../common';

// ============================================================================
// Types
// ============================================================================

interface SkillTreeProps {
  skills: Skill[];
  skillProgress: SkillProgress[];
  onSkillClick?: (skillId: string) => void;
  onSkillUnlock?: (skillId: string) => void;
}

interface TreeNode {
  skill: Skill;
  progress?: SkillProgress;
  position: { x: number; y: number };
  isUnlocked: boolean;
  isAvailable: boolean;
}

interface SkillNodeProps {
  node: TreeNode;
  selected: boolean;
  onClick: () => void;
  onUnlock?: () => void;
}

// ============================================================================
// Skill Node Component
// ============================================================================

const SkillNode: React.FC<SkillNodeProps> = ({ node, selected, onClick, onUnlock }) => {
  const { skill, progress, isUnlocked, isAvailable } = node;

  const getTierColor = (tier: SkillTier): string => {
    const colors: Record<SkillTier, string> = {
      basic: '#9ca3af',
      intermediate: '#3b82f6',
      advanced: '#a855f7',
      master: '#f59e0b',
      legendary: '#ef4444',
    };
    return colors[tier];
  };

  const getTierGlow = (tier: SkillTier): string => {
    const glows: Record<SkillTier, string> = {
      basic: 'rgba(156, 163, 175, 0.3)',
      intermediate: 'rgba(59, 130, 246, 0.4)',
      advanced: 'rgba(168, 85, 247, 0.4)',
      master: 'rgba(245, 158, 11, 0.4)',
      legendary: 'rgba(239, 68, 68, 0.5)',
    };
    return glows[tier];
  };

  const tierColor = getTierColor(skill.tier);
  const tierGlow = getTierGlow(skill.tier);

  return (
    <div
      className={`skill-node ${selected ? 'selected' : ''} ${isUnlocked ? 'unlocked' : ''} ${
        isAvailable ? 'available' : ''
      } ${!isAvailable && !isUnlocked ? 'locked' : ''}`}
      style={{
        left: `${node.position.x}%`,
        top: `${node.position.y}%`,
      }}
      onClick={isAvailable || isUnlocked ? onClick : undefined}
    >
      {/* Node background with glow */}
      <div
        className="skill-node-bg"
        style={{
          borderColor: isUnlocked ? tierColor : undefined,
          backgroundColor: isUnlocked ? `${tierColor}20` : undefined,
        }}
      />

      {/* Lock indicator */}
      {!isAvailable && !isUnlocked && (
        <div className="skill-node-lock">
          <i className="fa fa-lock" />
        </div>
      )}

      {/* Skill icon */}
      <div
        className="skill-node-icon"
        style={{
          backgroundColor: isUnlocked ? tierColor : '#4b5563',
          boxShadow: isUnlocked ? `0 0 20px ${tierGlow}` : undefined,
        }}
      >
        <i className={`fa ${skill.icon}`} />
      </div>

      {/* Level indicator */}
      {isUnlocked && progress && (
        <div className="skill-node-level">
          <span>Lvl {progress.currentLevel}</span>
        </div>
      )}

      {/* Progress ring */}
      {isUnlocked && progress && (
        <svg className="skill-progress-ring" width={80} height={80}>
          <circle
            cx={40}
            cy={40}
            r={36}
            fill="none"
            stroke="rgba(255,255,255,0.1)"
            strokeWidth={3}
          />
          <circle
            cx={40}
            cy={40}
            r={36}
            fill="none"
            stroke={tierColor}
            strokeWidth={3}
            strokeDasharray={`${(progress.currentLevel / skill.maxLevel) * 226} 226`}
            transform="rotate(-90 40 40)"
            strokeLinecap="round"
          />
        </svg>
      )}

      {/* Unlock button */}
      {isAvailable && !isUnlocked && onUnlock && (
        <button className="skill-unlock-btn" onClick={(e) => { e.stopPropagation(); onUnlock(); }}>
          <i className="fa fa-unlock" />
        </button>
      )}

      {/* Skill name tooltip */}
      <div className="skill-tooltip">
        <div className="tooltip-header">
          <span className="tooltip-name">{skill.name}</span>
          <span className="tooltip-tier" style={{ color: tierColor }}>
            {skill.tier}
          </span>
        </div>
        <div className="tooltip-description">{skill.description}</div>
        {isUnlocked && progress && (
          <div className="tooltip-progress">
            <span>Level {progress.currentLevel}/{skill.maxLevel}</span>
            <span>
              {progress.currentXP}/{progress.xpToNextLevel} XP
            </span>
          </div>
        )}
        {!isUnlocked && isAvailable && (
          <div className="tooltip-unlock">
            <span>Click to unlock</span>
          </div>
        )}
        {!isAvailable && !isUnlocked && (
          <div className="tooltip-locked">
            <i className="fa fa-lock" />
            <span>Requires prerequisite skills</span>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// Connection Line Component
// ============================================================================

interface ConnectionLineProps {
  start: { x: number; y: number };
  end: { x: number; y: number };
  unlocked: boolean;
}

const ConnectionLine: React.FC<ConnectionLineProps> = ({ start, end, unlocked }) => {
  const length = Math.sqrt(Math.pow(end.x - start.x, 2) + Math.pow(end.y - start.y, 2));
  const angle = Math.atan2(end.y - start.y, end.x - start.x) * (180 / Math.PI);

  return (
    <div
      className={`skill-connection ${unlocked ? 'unlocked' : ''}`}
      style={{
        left: `${start.x}%`,
        top: `${start.y}%`,
        width: `${length}%`,
        transform: `rotate(${angle}deg)`,
        transformOrigin: '0 50%',
      }}
    >
      <div className="connection-line" />
      {unlocked && <div className="connection-glow" />}
    </div>
  );
};

// ============================================================================
// Skill Details Panel
// ============================================================================

interface SkillDetailsProps {
  skill: Skill;
  progress?: SkillProgress;
  isUnlocked: boolean;
  isAvailable: boolean;
  onClose: () => void;
  onUnlock?: () => void;
}

const SkillDetailsPanel: React.FC<SkillDetailsProps> = ({
  skill,
  progress,
  isUnlocked,
  isAvailable,
  onClose,
  onUnlock,
}) => {
  const getTierColor = (tier: SkillTier): string => {
    const colors: Record<SkillTier, string> = {
      basic: '#9ca3af',
      intermediate: '#3b82f6',
      advanced: '#a855f7',
      master: '#f59e0b',
      legendary: '#ef4444',
    };
    return colors[tier];
  };

  const tierColor = getTierColor(skill.tier);

  return (
    <div className="skill-details-panel">
      <div className="details-header">
        <div
          className="details-icon"
          style={{ backgroundColor: isUnlocked ? tierColor : '#4b5563' }}
        >
          <i className={`fa ${skill.icon}`} />
        </div>
        <div className="details-info">
          <h3 className="details-name">{skill.name}</h3>
          <span className="details-tier" style={{ color: tierColor }}>
            {skill.tier}
          </span>
        </div>
        <button className="details-close" onClick={onClose}>
          <i className="fa fa-times" />
        </button>
      </div>

      <div className="details-body">
        <p className="details-description">{skill.description}</p>

        {/* Category */}
        <div className="details-category">
          <i className={SKILL_CATEGORY_ICONS[skill.category]} />
          <span>{skill.category.replace('-', ' ')}</span>
        </div>

        {/* Progress Section */}
        {isUnlocked && progress && (
          <div className="details-progress">
            <div className="progress-header">
              <span>Level {progress.currentLevel}</span>
              <span>
                {progress.currentXP} / {progress.xpToNextLevel} XP
              </span>
            </div>
            <div className="progress-bar">
              <div
                className="progress-fill"
                style={{
                  width: `${(progress.currentLevel / skill.maxLevel) * 100}%`,
                  backgroundColor: tierColor,
                }}
              />
            </div>
            <div className="progress-levels">
              {Array.from({ length: skill.maxLevel }).map((_, i) => (
                <div
                  key={i}
                  className={`level-dot ${i < progress.currentLevel ? 'complete' : ''}`}
                  style={{
                    borderColor: i < progress.currentLevel ? tierColor : undefined,
                    backgroundColor: i < progress.currentLevel ? tierColor : undefined,
                  }}
                />
              ))}
            </div>
          </div>
        )}

        {/* XP Requirements */}
        {!isUnlocked && (
          <div className="details-xp-req">
            <span>XP Required:</span>
            <div className="xp-list">
              {skill.xpRequired.map((xp, i) => (
                <div key={i} className="xp-req-item">
                  <span>Lvl {i + 1}</span>
                  <span>{xp} XP</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Prerequisites */}
        {skill.prerequisites.length > 0 && (
          <div className="details-prerequisites">
            <h4>Prerequisites</h4>
            <div className="prereq-list">
              {skill.prerequisites.map((prereq) => (
                <div key={prereq} className="prereq-item">
                  <i className="fa fa-link" />
                  <span>{prereq}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Unlocks */}
        {skill.unlocks.length > 0 && (
          <div className="details-unlocks">
            <h4>Unlocks</h4>
            <div className="unlocks-list">
              {skill.unlocks.map((unlock) => (
                <div key={unlock} className="unlock-item">
                  <i className="fa fa-trophy" />
                  <span>{unlock}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Child Skills */}
        {skill.childSkills.length > 0 && (
          <div className="details-children">
            <h4>Leads To</h4>
            <div className="children-list">
              {skill.childSkills.map((child) => (
                <div key={child} className="child-item">
                  <i className="fa fa-arrow-right" />
                  <span>{child}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="details-actions">
          {isAvailable && !isUnlocked && onUnlock && (
            <button className="unlock-action-btn" onClick={onUnlock}>
              <i className="fa fa-unlock" />
              <span>Unlock Skill</span>
            </button>
          )}
          {!isAvailable && !isUnlocked && (
            <button className="locked-action-btn" disabled>
              <i className="fa fa-lock" />
              <span>Complete prerequisites first</span>
            </button>
          )}
          {isUnlocked && skill.metadata?.godotScene && (
            <button className="scene-action-btn">
              <i className="fa fa-cube" />
              <span>Open in Godot</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Category Filter Component
// ============================================================================

interface CategoryFilterProps {
  selectedCategories: SkillCategory[];
  onToggleCategory: (category: SkillCategory) => void;
}

const CategoryFilter: React.FC<CategoryFilterProps> = ({ selectedCategories, onToggleCategory }) => {
  const categories: { id: SkillCategory; name: string; icon: string }[] = [
    { id: 'ai-fundamentals', name: 'AI Fundamentals', icon: 'fa-robot' },
    { id: 'neural-networks', name: 'Neural Networks', icon: 'fa-project-diagram' },
    { id: 'agents', name: 'Agents', icon: 'fa-users' },
    { id: 'game-theory', name: 'Game Theory', icon: 'fa-chess' },
    { id: 'hardware', name: 'Hardware', icon: 'fa-microchip' },
    { id: 'programming', name: 'Programming', icon: 'fa-code' },
    { id: 'mathematics', name: 'Mathematics', icon: 'fa-square-root-variable' },
    { id: 'visualization', name: 'Visualization', icon: 'fa-chart-line' },
  ];

  return (
    <div className="category-filter">
      {categories.map((cat) => {
        const isSelected = selectedCategories.includes(cat.id);
        return (
          <button
            key={cat.id}
            className={`category-filter-btn ${isSelected ? 'active' : ''}`}
            onClick={() => onToggleCategory(cat.id)}
          >
            <i className={`fa ${cat.icon}`} />
            <span>{cat.name}</span>
          </button>
        );
      })}
    </div>
  );
};

// ============================================================================
// Main Skill Tree Component
// ============================================================================

export const SkillTree: React.FC<SkillTreeProps> = ({
  skills,
  skillProgress,
  onSkillClick,
  onSkillUnlock,
}) => {
  const [selectedSkill, setSelectedSkill] = React.useState<Skill | null>(null);
  const [selectedCategories, setSelectedCategories] = React.useState<SkillCategory[]>([]);
  const [viewMode, setViewMode] = React.useState<'tree' | 'grid'>('tree');

  // Get progress for a skill
  const getSkillProgress = (skillId: string): SkillProgress | undefined => {
    return skillProgress.find((sp) => sp.skillId === skillId);
  };

  // Check if skill is unlocked
  const isSkillUnlocked = (skill: Skill): boolean => {
    const progress = getSkillProgress(skill.id);
    return !!progress;
  };

  // Check if skill is available (prerequisites met)
  const isSkillAvailable = (skill: Skill): boolean => {
    if (skill.prerequisites.length === 0) return true;
    return skill.prerequisites.every((prereq) => {
      const prereqSkill = skills.find((s) => s.id === prereq);
      return prereqSkill && isSkillUnlocked(prereqSkill);
    });
  };

  // Calculate node positions for tree layout
  const calculateTreeLayout = (): TreeNode[] => {
    const nodes: TreeNode[] = [];
    const tiers: Record<SkillTier, Skill[]> = {
      basic: [],
      intermediate: [],
      advanced: [],
      master: [],
      legendary: [],
    };

    // Group skills by tier
    skills.forEach((skill) => {
      tiers[skill.tier].push(skill);
    });

    // Position nodes in a tree structure
    let yOffset = 10;
    Object.entries(tiers).forEach(([tier, tierSkills]) => {
      const tierIndex = Object.keys(tiers).indexOf(tier);
      const y = yOffset;
      const widthPerSkill = 100 / (tierSkills.length + 1);

      tierSkills.forEach((skill, i) => {
        const x = widthPerSkill * (i + 1);
        nodes.push({
          skill,
          position: { x, y },
          progress: getSkillProgress(skill.id),
          isUnlocked: isSkillUnlocked(skill),
          isAvailable: isSkillAvailable(skill),
        });
      });

      yOffset += 20;
    });

    return nodes;
  };

  // Filter skills by category
  const filteredSkills = skills.filter((skill) => {
    if (selectedCategories.length === 0) return true;
    return selectedCategories.includes(skill.category);
  });

  // Calculate connections
  const getConnections = (): Array<{ start: TreeNode; end: TreeNode }> => {
    const nodes = calculateTreeLayout();
    const connections: Array<{ start: TreeNode; end: TreeNode }> = [];

    nodes.forEach((node) => {
      node.skill.prerequisites.forEach((prereqId) => {
        const prereqNode = nodes.find((n) => n.skill.id === prereqId);
        if (prereqNode) {
          connections.push({ start: prereqNode, end: node });
        }
      });
    });

    return connections;
  };

  const nodes = calculateTreeLayout();
  const connections = getConnections();
  const filteredNodes = nodes.filter((n) => filteredSkills.includes(n.skill));

  const handleSkillClick = (skill: Skill) => {
    setSelectedSkill(skill);
    onSkillClick?.(skill.id);
  };

  const handleUnlock = (skillId: string) => {
    onSkillUnlock?.(skillId);
  };

  return (
    <div className="skill-tree-view">
      {/* Header */}
      <div className="skill-tree-header">
        <div className="header-left">
          <h2>Skill Tree</h2>
          <p>Unlock and upgrade skills to progress through the learning stages</p>
        </div>
        <div className="header-controls">
          <div className="view-mode-toggle">
            <button
              className={`mode-btn ${viewMode === 'tree' ? 'active' : ''}`}
              onClick={() => setViewMode('tree')}
            >
              <i className="fa fa-sitemap" />
              Tree
            </button>
            <button
              className={`mode-btn ${viewMode === 'grid' ? 'active' : ''}`}
              onClick={() => setViewMode('grid')}
            >
              <i className="fa fa-th" />
              Grid
            </button>
          </div>
        </div>
      </div>

      {/* Category Filter */}
      <CategoryFilter
        selectedCategories={selectedCategories}
        onToggleCategory={(cat) => {
          if (selectedCategories.includes(cat)) {
            setSelectedCategories(selectedCategories.filter((c) => c !== cat));
          } else {
            setSelectedCategories([...selectedCategories, cat]);
          }
        }}
      />

      {/* Tree View */}
      {viewMode === 'tree' && (
        <div className="skill-tree-canvas">
          {/* Connection Lines */}
          <svg className="connections-svg" width="100%" height="100%">
            {connections
              .filter((c) => filteredSkills.includes(c.start.skill) && filteredSkills.includes(c.end.skill))
              .map((conn, i) => {
                const startX = conn.start.position.x;
                const startY = conn.start.position.y;
                const endX = conn.end.position.x;
                const endY = conn.end.position.y;
                const unlocked = conn.start.isUnlocked;

                return (
                  <line
                    key={i}
                    x1={`${startX}%`}
                    y1={`${startY}%`}
                    x2={`${endX}%`}
                    y2={`${endY}%`}
                    className="connection-line-svg"
                    style={{
                      stroke: unlocked ? '#3b82f6' : '#4b5563',
                      strokeWidth: unlocked ? 2 : 1,
                      strokeDasharray: unlocked ? 'none' : '5,5',
                    }}
                  />
                );
              })}
          </svg>

          {/* Skill Nodes */}
          {filteredNodes.map((node) => (
            <SkillNode
              key={node.skill.id}
              node={node}
              selected={selectedSkill?.id === node.skill.id}
              onClick={() => handleSkillClick(node.skill)}
              onUnlock={() => handleUnlock(node.skill.id)}
            />
          ))}
        </div>
      )}

      {/* Grid View */}
      {viewMode === 'grid' && (
        <div className="skill-grid-view">
          {filteredSkills.map((skill) => {
            const progress = getSkillProgress(skill.id);
            const isUnlocked = !!progress;
            const isAvailable = isSkillAvailable(skill);

            const getTierColor = (tier: SkillTier): string => {
              const colors: Record<SkillTier, string> = {
                basic: '#9ca3af',
                intermediate: '#3b82f6',
                advanced: '#a855f7',
                master: '#f59e0b',
                legendary: '#ef4444',
              };
              return colors[tier];
            };

            return (
              <div
                key={skill.id}
                className={`skill-grid-card ${isUnlocked ? 'unlocked' : ''} ${
                  isAvailable ? 'available' : ''
                } ${!isAvailable && !isUnlocked ? 'locked' : ''}`}
                onClick={() => isAvailable || isUnlocked ? handleSkillClick(skill) : undefined}
              >
                <div
                  className="skill-grid-icon"
                  style={{ backgroundColor: isUnlocked ? getTierColor(skill.tier) : '#4b5563' }}
                >
                  <i className={`fa ${skill.icon}`} />
                  {!isAvailable && !isUnlocked && (
                    <div className="skill-grid-lock">
                      <i className="fa fa-lock" />
                    </div>
                  )}
                </div>
                <div className="skill-grid-info">
                  <span className="skill-grid-name">{skill.name}</span>
                  <span
                    className="skill-grid-tier"
                    style={{ color: getTierColor(skill.tier) }}
                  >
                    {skill.tier}
                  </span>
                </div>
                {isUnlocked && progress && (
                  <div className="skill-grid-level">Lvl {progress.currentLevel}</div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Legend */}
      <div className="skill-tree-legend">
        <div className="legend-item">
          <div className="legend-dot unlocked" />
          <span>Unlocked</span>
        </div>
        <div className="legend-item">
          <div className="legend-dot available" />
          <span>Available</span>
        </div>
        <div className="legend-item">
          <div className="legend-dot locked" />
          <span>Locked</span>
        </div>
      </div>

      {/* Skill Details Panel */}
      {selectedSkill && (
        <SkillDetailsPanel
          skill={selectedSkill}
          progress={getSkillProgress(selectedSkill.id)}
          isUnlocked={isSkillUnlocked(selectedSkill)}
          isAvailable={isSkillAvailable(selectedSkill)}
          onClose={() => setSelectedSkill(null)}
          onUnlock={() => handleUnlock(selectedSkill.id)}
        />
      )}
    </div>
  );
};

export default SkillTree;
