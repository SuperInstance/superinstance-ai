/**
 * StudyLoG.AI - Bazaar Version Manager
 *
 * Component for managing versions and updates of installed marketplace items.
 */

import * as React from 'react';
import { MarketplaceItem, ItemVersion } from '../common';

interface VersionManagerProps {
  item: MarketplaceItem;
  onClose: () => void;
  onUpdate: () => void;
}

export const VersionManager: React.FC<VersionManagerProps> = ({ item, onClose, onUpdate }) => {
  const [versions, setVersions] = React.useState<ItemVersion[]>([]);
  const [currentVersion, setCurrentVersion] = React.useState(item.version);
  const [latestVersion, setLatestVersion] = React.useState<ItemVersion | null>(null);
  const [isUpdating, setIsUpdating] = React.useState(false);
  const [updateProgress, setUpdateProgress] = React.useState(0);
  const [activeTab, setActiveTab] = React.useState<'updates' | 'versions' | 'changelog'>('updates');

  React.useEffect(() => {
    loadVersions();
  }, [item.id]);

  const loadVersions = async () => {
    // Mock versions
    const mockVersions: ItemVersion[] = [
      {
        version: '1.2.0',
        changelog: 'Added new water simulation features\nImproved performance\nFixed rendering bugs',
        publishedAt: Date.now() - 1000 * 60 * 60 * 24 * 7,
        fileSize: 2.5,
        godotVersion: ['4.2', '4.3'],
        breakingChanges: false,
        downloadCount: 450,
      },
      {
        version: '1.1.0',
        changelog: 'Added support for Godot 4.3\nImproved wave algorithms\nFixed underwater rendering',
        publishedAt: Date.now() - 1000 * 60 * 60 * 24 * 30,
        fileSize: 2.3,
        godotVersion: ['4.2'],
        breakingChanges: false,
        downloadCount: 320,
      },
      {
        version: '1.0.0',
        changelog: 'Initial release\nBasic water shader with reflections\nSupport for dynamic waves',
        publishedAt: Date.now() - 1000 * 60 * 60 * 24 * 60,
        fileSize: 2.0,
        godotVersion: ['4.2'],
        breakingChanges: false,
        downloadCount: 200,
      },
    ];

    setVersions(mockVersions);
    setLatestVersion(mockVersions[0]);
  };

  const handleUpdate = async () => {
    if (!latestVersion) return;

    setIsUpdating(true);

    // Simulate update progress
    for (let i = 0; i <= 100; i += 10) {
      await new Promise(resolve => setTimeout(resolve, 200));
      setUpdateProgress(i);
    }

    setCurrentVersion(latestVersion.version);
    setIsUpdating(false);
    onUpdate();
  };

  const handleRollback = async (version: string) => {
    // Handle rollback to specific version
    console.log('Rolling back to:', version);
    setCurrentVersion(version);
  };

  const isUpdateAvailable = latestVersion && latestVersion.version !== currentVersion;

  return (
    <div className="bazaar-version-manager" onClick={onClose}>
      <div className="version-manager-container" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="version-header">
          <div className="header-info">
            <img src={item.thumbnail} alt={item.title} className="item-thumbnail" />
            <div>
              <h2>{item.title}</h2>
              <p className="version-info">
                Current: <strong>v{currentVersion}</strong>
                {latestVersion && latestVersion.version !== currentVersion && (
                  <span className="update-badge">Update available: v{latestVersion.version}</span>
                )}
              </p>
            </div>
          </div>
          <button className="btn-close" onClick={onClose}>
            <i className="fa fa-times" />
          </button>
        </div>

        {/* Tabs */}
        <div className="version-tabs">
          <button
            className={`tab-btn ${activeTab === 'updates' ? 'active' : ''}`}
            onClick={() => setActiveTab('updates')}
          >
            <i className="fa fa-arrow-circle-up" />
            Updates
          </button>
          <button
            className={`tab-btn ${activeTab === 'versions' ? 'active' : ''}`}
            onClick={() => setActiveTab('versions')}
          >
            <i className="fa fa-history" />
            Versions
          </button>
          <button
            className={`tab-btn ${activeTab === 'changelog' ? 'active' : ''}`}
            onClick={() => setActiveTab('changelog')}
          >
            <i className="fa fa-list-alt" />
            Changelog
          </button>
        </div>

        {/* Content */}
        <div className="version-content">
          {activeTab === 'updates' && (
            <UpdatesView
              item={item}
              currentVersion={currentVersion}
              latestVersion={latestVersion}
              isUpdating={isUpdating}
              updateProgress={updateProgress}
              onUpdate={handleUpdate}
            />
          )}

          {activeTab === 'versions' && (
            <VersionsView
              versions={versions}
              currentVersion={currentVersion}
              onRollback={handleRollback}
            />
          )}

          {activeTab === 'changelog' && (
            <ChangelogView versions={versions} />
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Updates View Component
// ============================================================================

interface UpdatesViewProps {
  item: MarketplaceItem;
  currentVersion: string;
  latestVersion: ItemVersion | null;
  isUpdating: boolean;
  updateProgress: number;
  onUpdate: () => void;
}

const UpdatesView: React.FC<UpdatesViewProps> = ({
  item,
  currentVersion,
  latestVersion,
  isUpdating,
  updateProgress,
  onUpdate,
}) => {
  if (!latestVersion) {
    return (
      <div className="updates-view">
        <div className="no-updates">
          <i className="fa fa-check-circle fa-2x" />
          <h3>You're up to date!</h3>
          <p>{item.title} is currently at version {currentVersion}</p>
        </div>
      </div>
    );
  }

  const isNewerVersion = compareVersions(latestVersion.version, currentVersion) > 0;

  if (!isNewerVersion) {
    return (
      <div className="updates-view">
        <div className="no-updates">
          <i className="fa fa-check-circle fa-2x" />
          <h3>You're up to date!</h3>
          <p>Version {currentVersion} is the latest available</p>
        </div>
      </div>
    );
  }

  return (
    <div className="updates-view">
      <div className="update-available-card">
        <div className="update-header">
          <i className="fa fa-arrow-circle-up update-icon" />
          <div>
            <h3>Update Available</h3>
            <p>
              v{currentVersion} → <strong>v{latestVersion.version}</strong>
            </p>
          </div>
        </div>

        {latestVersion.breakingChanges && (
          <div className="breaking-warning">
            <i className="fa fa-exclamation-triangle" />
            <span>This update contains breaking changes. Please review the changelog before updating.</span>
          </div>
        )}

        <div className="update-details">
          <div className="detail-row">
            <span>Release Date:</span>
            <strong>{formatDate(latestVersion.publishedAt)}</strong>
          </div>
          <div className="detail-row">
            <span>File Size:</span>
            <strong>{latestVersion.fileSize} MB</strong>
          </div>
          <div className="detail-row">
            <span>Downloads:</span>
            <strong>{latestVersion.downloadCount}</strong>
          </div>
          <div className="detail-row">
            <span>Godot Version:</span>
            <strong>{latestVersion.godotVersion.join(', ')}</strong>
          </div>
        </div>

        <div className="update-changelog">
          <h4>What's New</h4>
          <ul>
            {latestVersion.changelog.split('\n').map((line, index) => (
              <li key={index}>{line}</li>
            ))}
          </ul>
        </div>

        {isUpdating ? (
          <div className="update-progress">
            <div className="progress-bar">
              <div className="progress-fill" style={{ width: `${updateProgress}%` }} />
            </div>
            <span className="progress-text">Updating... {updateProgress}%</span>
          </div>
        ) : (
          <div className="update-actions">
            <button className="btn-update-now" onClick={onUpdate}>
              <i className="fa fa-download" />
              Update Now
            </button>
            <button className="btn-update-later">
              Remind Me Later
            </button>
          </div>
        )}
      </div>

      <div className="update-preferences">
        <h4>Update Preferences</h4>
        <label className="preference-checkbox">
          <input type="checkbox" defaultChecked />
          <span>Automatically install updates</span>
        </label>
        <label className="preference-checkbox">
          <input type="checkbox" />
          <span>Only update within same minor version (e.g., 1.x.x)</span>
        </label>
        <label className="preference-checkbox">
          <input type="checkbox" defaultChecked />
          <span>Show update notifications</span>
        </label>
      </div>
    </div>
  );
};

// ============================================================================
// Versions View Component
// ============================================================================

interface VersionsViewProps {
  versions: ItemVersion[];
  currentVersion: string;
  onRollback: (version: string) => void;
}

const VersionsView: React.FC<VersionsViewProps> = ({ versions, currentVersion, onRollback }) => {
  const [expandedVersion, setExpandedVersion] = React.useState<string | null>(null);

  return (
    <div className="versions-view">
      <div className="versions-header">
        <h3>Version History</h3>
        <p>Select a version to view details or rollback</p>
      </div>

      <div className="versions-list">
        {versions.map((version, index) => (
          <div
            key={version.version}
            className={`version-card ${version.version === currentVersion ? 'current' : ''} ${expandedVersion === version.version ? 'expanded' : ''}`}
          >
            <div
              className="version-summary"
              onClick={() => setExpandedVersion(expandedVersion === version.version ? null : version.version)}
            >
              <div className="version-info">
                <span className="version-number">v{version.version}</span>
                {version.version === currentVersion && (
                  <span className="current-badge">Current</span>
                )}
                {index === 0 && version.version !== currentVersion && (
                  <span className="latest-badge">Latest</span>
                )}
                {version.breakingChanges && (
                  <span className="breaking-badge">Breaking</span>
                )}
              </div>
              <div className="version-meta">
                <span>{formatDate(version.publishedAt)}</span>
                <span>{version.fileSize} MB</span>
              </div>
              <i className={`fa fa-chevron-${expandedVersion === version.version ? 'up' : 'down'}`} />
            </div>

            {expandedVersion === version.version && (
              <div className="version-details">
                <div className="changelog-section">
                  <h4>Changelog</h4>
                  <ul>
                    {version.changelog.split('\n').map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                  </ul>
                </div>

                <div className="version-stats">
                  <div className="stat">
                    <i className="fa fa-download" />
                    <span>{version.downloadCount} downloads</span>
                  </div>
                  <div className="stat">
                    <i className="fa fa-gamepad" />
                    <span>Godot {version.godotVersion.join(', ')}</span>
                  </div>
                </div>

                {version.version !== currentVersion && (
                  <div className="version-actions">
                    <button
                      className="btn-rollback"
                      onClick={() => {
                        onRollback(version.version);
                        setExpandedVersion(null);
                      }}
                    >
                      <i className="fa fa-history" />
                      Rollback to v{version.version}
                    </button>
                    <button className="btn-download">
                      <i className="fa fa-download" />
                      Download Only
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="rollback-warning">
        <i className="fa fa-exclamation-triangle" />
        <div>
          <strong>About Rollbacks</strong>
          <p>Rolling back to a previous version will replace your current installation. Consider creating a backup first if you have made local modifications.</p>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Changelog View Component
// ============================================================================

interface ChangelogViewProps {
  versions: ItemVersion[];
}

const ChangelogView: React.FC<ChangelogViewProps> = ({ versions }) => {
  return (
    <div className="changelog-view">
      <div className="changelog-header">
        <h3>Full Changelog</h3>
        <p>Complete history of changes across all versions</p>
      </div>

      <div className="changelog-timeline">
        {versions.map((version, index) => (
          <div key={version.version} className="timeline-entry">
            <div className="timeline-marker">
              <div className="marker-dot" />
              {index < versions.length - 1 && <div className="marker-line" />}
            </div>

            <div className="timeline-content">
              <div className="timeline-header">
                <span className="timeline-version">v{version.version}</span>
                <span className="timeline-date">{formatDate(version.publishedAt)}</span>
              </div>

              {version.breakingChanges && (
                <div className="timeline-breaking">
                  <i className="fa fa-exclamation-triangle" />
                  Contains breaking changes
                </div>
              )}

              <ul className="timeline-changes">
                {version.changelog.split('\n').map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>

              <div className="timeline-meta">
                <span>
                  <i className="fa fa-download" />
                  {version.downloadCount} downloads
                </span>
                <span>
                  <i className="fa fa-hdd" />
                  {version.fileSize} MB
                </span>
                <span>
                  <i className="fa fa-gamepad" />
                  Godot {version.godotVersion.join(', ')}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ============================================================================
// Helper Functions
// ============================================================================

function compareVersions(v1: string, v2: string): number {
  const parts1 = v1.split('.').map(Number);
  const parts2 = v2.split('.').map(Number);

  for (let i = 0; i < Math.max(parts1.length, parts2.length); i++) {
    const p1 = parts1[i] || 0;
    const p2 = parts2[i] || 0;
    if (p1 !== p2) return p1 - p2;
  }

  return 0;
}

function formatDate(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}
