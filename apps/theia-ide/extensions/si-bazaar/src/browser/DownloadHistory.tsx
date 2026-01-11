/**
 * StudyLoG.AI - Bazaar Download History
 *
 * Component for viewing download history and managing installed items.
 */

import * as React from 'react';
import { DownloadEntry, MarketplaceItem } from '../common';

interface DownloadHistoryProps {
  service: any;
}

export const DownloadHistory: React.FC<DownloadHistoryProps> = ({ service }) => {
  const [downloads, setDownloads] = React.useState<DownloadEntry[]>([]);
  const [filter, setFilter] = React.useState<'all' | 'completed' | 'pending' | 'failed'>('all');
  const [sortBy, setSortBy] = React.useState<'date' | 'name' | 'size'>('date');
  const [searchQuery, setSearchQuery] = React.useState('');

  React.useEffect(() => {
    loadDownloads();
  }, []);

  const loadDownloads = async () => {
    // Mock download history
    const mockDownloads: DownloadEntry[] = [
      {
        id: 'dl_1',
        itemId: 'item_1',
        itemTitle: 'Advanced Water Shader',
        itemThumbnail: 'https://picsum.photos/100/100?random=dl1',
        version: '1.2.0',
        downloadedAt: Date.now() - 1000 * 60 * 30, // 30 minutes ago
        fileSize: 2.5,
        status: 'completed',
        canUpdate: true,
        canReinstall: true,
      },
      {
        id: 'dl_2',
        itemId: 'item_2',
        itemTitle: 'Character Controller System',
        itemThumbnail: 'https://picsum.photos/100/100?random=dl2',
        version: '2.0.1',
        downloadedAt: Date.now() - 1000 * 60 * 60 * 24, // 1 day ago
        fileSize: 5.2,
        status: 'completed',
        canUpdate: false,
        canReinstall: true,
      },
      {
        id: 'dl_3',
        itemId: 'item_3',
        itemTitle: 'AI Pathfinding Grid',
        itemThumbnail: 'https://picsum.photos/100/100?random=dl3',
        version: '1.0.0',
        downloadedAt: Date.now() - 1000 * 60 * 60 * 48, // 2 days ago
        fileSize: 1.8,
        status: 'completed',
        canUpdate: true,
        canReinstall: true,
      },
    ];
    setDownloads(mockDownloads);
  };

  const filteredDownloads = React.useMemo(() => {
    let filtered = downloads;

    // Apply status filter
    if (filter !== 'all') {
      filtered = filtered.filter(dl => dl.status === filter);
    }

    // Apply search
    if (searchQuery) {
      filtered = filtered.filter(dl =>
        dl.itemTitle.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    // Apply sorting
    filtered = [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'date':
          return b.downloadedAt - a.downloadedAt;
        case 'name':
          return a.itemTitle.localeCompare(b.itemTitle);
        case 'size':
          return b.fileSize - a.fileSize;
        default:
          return 0;
      }
    });

    return filtered;
  }, [downloads, filter, sortBy, searchQuery]);

  const handleRetry = async (downloadId: string) => {
    const download = downloads.find(dl => dl.id === downloadId);
    if (download) {
      // Retry download
      console.log('Retrying download:', downloadId);
    }
  };

  const handleReinstall = async (downloadId: string) => {
    const download = downloads.find(dl => dl.id === downloadId);
    if (download) {
      await service.installItem(download.itemId);
    }
  };

  const handleUpdate = async (downloadId: string) => {
    const download = downloads.find(dl => dl.id === downloadId);
    if (download) {
      console.log('Updating item:', downloadId);
    }
  };

  const handleDelete = async (downloadId: string) => {
    setDownloads(downloads.filter(dl => dl.id !== downloadId));
  };

  const totalSize = downloads.reduce((sum, dl) => sum + dl.fileSize, 0);

  return (
    <div className="bazaar-download-history">
      {/* Header */}
      <div className="history-header">
        <h2>Download History</h2>
        <div className="history-stats">
          <span className="stat">
            <i className="fa fa-download" />
            {downloads.length} downloads
          </span>
          <span className="stat">
            <i className="fa fa-hdd" />
            {totalSize.toFixed(1)} MB total
          </span>
        </div>
      </div>

      {/* Filters */}
      <div className="history-filters">
        <div className="search-box">
          <i className="fa fa-search" />
          <input
            type="text"
            placeholder="Search downloads..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="filter-buttons">
          <button
            className={`filter-btn ${filter === 'all' ? 'active' : ''}`}
            onClick={() => setFilter('all')}
          >
            All ({downloads.length})
          </button>
          <button
            className={`filter-btn ${filter === 'completed' ? 'active' : ''}`}
            onClick={() => setFilter('completed')}
          >
            Completed ({downloads.filter(d => d.status === 'completed').length})
          </button>
          <button
            className={`filter-btn ${filter === 'pending' ? 'active' : ''}`}
            onClick={() => setFilter('pending')}
          >
            Pending ({downloads.filter(d => d.status === 'pending').length})
          </button>
          <button
            className={`filter-btn ${filter === 'failed' ? 'active' : ''}`}
            onClick={() => setFilter('failed')}
          >
            Failed ({downloads.filter(d => d.status === 'failed').length})
          </button>
        </div>

        <select
          className="sort-select"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as any)}
        >
          <option value="date">Sort by Date</option>
          <option value="name">Sort by Name</option>
          <option value="size">Sort by Size</option>
        </select>
      </div>

      {/* Downloads List */}
      <div className="history-list">
        {filteredDownloads.length === 0 ? (
          <div className="history-empty">
            <i className="fa fa-inbox fa-2x" />
            <p>No downloads found</p>
            {searchQuery || filter !== 'all' ? (
              <button className="btn-clear" onClick={() => {
                setSearchQuery('');
                setFilter('all');
              }}>
                Clear filters
              </button>
            ) : (
              <p className="empty-hint">Items you download will appear here</p>
            )}
          </div>
        ) : (
          filteredDownloads.map(download => (
            <DownloadCard
              key={download.id}
              download={download}
              onRetry={() => handleRetry(download.id)}
              onReinstall={() => handleReinstall(download.id)}
              onUpdate={() => handleUpdate(download.id)}
              onDelete={() => handleDelete(download.id)}
            />
          ))
        )}
      </div>

      {/* Bulk Actions */}
      {filteredDownloads.length > 0 && (
        <div className="bulk-actions">
          <span>{filteredDownloads.length} items selected</span>
          <button className="btn-bulk-action" disabled>
            <i className="fa fa-refresh" />
            Update All
          </button>
          <button className="btn-bulk-action btn-danger" disabled>
            <i className="fa fa-trash" />
            Remove All
          </button>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Download Card Component
// ============================================================================

interface DownloadCardProps {
  download: DownloadEntry;
  onRetry: () => void;
  onReinstall: () => void;
  onUpdate: () => void;
  onDelete: () => void;
}

const DownloadCard: React.FC<DownloadCardProps> = ({
  download,
  onRetry,
  onReinstall,
  onUpdate,
  onDelete,
}) => {
  return (
    <div className={`download-card status-${download.status}`}>
      <img src={download.itemThumbnail} alt={download.itemTitle} className="download-thumbnail" />

      <div className="download-info">
        <h4 className="download-title">{download.itemTitle}</h4>
        <div className="download-meta">
          <span className="download-version">v{download.version}</span>
          <span className="download-size">{download.fileSize} MB</span>
          <span className="download-date">{formatDate(download.downloadedAt)}</span>
        </div>

        {download.status === 'pending' && (
          <div className="download-progress">
            <div className="progress-bar">
              <div className="progress-fill" style={{ width: `${download.progress || 0}%` }} />
            </div>
            <span className="progress-text">Downloading... {download.progress || 0}%</span>
          </div>
        )}

        {download.status === 'failed' && (
          <div className="download-error">
            <i className="fa fa-exclamation-circle" />
            <span>Download failed. Please try again.</span>
          </div>
        )}

        {download.status === 'completed' && download.canUpdate && (
          <div className="update-available">
            <i className="fa fa-arrow-up" />
            <span>Update available</span>
          </div>
        )}
      </div>

      <div className="download-actions">
        {download.status === 'completed' && (
          <>
            {download.canUpdate && (
              <button className="btn-action btn-update" onClick={onUpdate} title="Update">
                <i className="fa fa-refresh" />
              </button>
            )}
            {download.canReinstall && (
              <button className="btn-action btn-reinstall" onClick={onReinstall} title="Reinstall">
                <i className="fa fa-redo" />
              </button>
            )}
          </>
        )}
        {download.status === 'failed' && (
          <button className="btn-action btn-retry" onClick={onRetry} title="Retry">
            <i className="fa fa-redo" />
          </button>
        )}
        <button className="btn-action btn-delete" onClick={onDelete} title="Remove from history">
          <i className="fa fa-trash" />
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// Helper Functions
// ============================================================================

function formatDate(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const minutes = Math.floor(diff / (1000 * 60));
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  if (minutes < 60) return `${minutes} min ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
