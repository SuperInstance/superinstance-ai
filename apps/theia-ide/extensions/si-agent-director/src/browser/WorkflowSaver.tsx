/**
 * si-agent-director - Workflow Saver Component
 *
 * Handles saving and loading workflows to/from local storage or files.
 * Provides import/export functionality and workflow versioning.
 */

import * as React from 'react';
import { Workflow, StoredWorkflow, StorageMetadata } from '../common';

// ============================================================================
// Props Interface
// ============================================================================

interface WorkflowSaverProps {
  workflow: Workflow;
}

interface WorkflowSaverRef {
  saveWorkflow: (options?: SaveOptions) => Promise<void>;
  loadWorkflow: () => Promise<void>;
  exportWorkflow: () => void;
  importWorkflow: () => void;
}

interface SaveOptions {
  name?: string;
  description?: string;
  location?: 'local' | 'file';
  createBackup?: boolean;
}

// ============================================================================
// Workflow Saver Component
// ============================================================================

export const WorkflowSaver = React.forwardRef<WorkflowSaverRef, WorkflowSaverProps>(
  ({ workflow }, ref) => {
    const [savedWorkflows, setSavedWorkflows] = React.useState<StoredWorkflow[]>([]);
    const [showSaveDialog, setShowSaveDialog] = React.useState(false);
    const [showLoadDialog, setShowLoadDialog] = React.useState(false);
    const [saveName, setSaveName] = React.useState('');
    const [saveDescription, setSaveDescription] = React.useState('');
    const [saveLocation, setSaveLocation] = React.useState<'local' | 'file'>('local');

    // Load saved workflows list on mount
    React.useEffect(() => {
      loadSavedWorkflowsList();
    }, []);

    // Expose methods via ref
    React.useImperativeHandle(ref, () => ({
      saveWorkflow: async (options?: SaveOptions) => {
        if (options?.name) {
          setSaveName(options.name);
        }
        setShowSaveDialog(true);
      },
      loadWorkflow: async () => {
        setShowLoadDialog(true);
      },
      exportWorkflow: () => {
        handleExport();
      },
      importWorkflow: () => {
        handleImport();
      },
    }));

    const loadSavedWorkflowsList = () => {
      try {
        const stored = localStorage.getItem('si-agent-director:saved-workflows');
        if (stored) {
          setSavedWorkflows(JSON.parse(stored));
        }
      } catch (e) {
        console.error('Failed to load saved workflows list', e);
      }
    };

    const handleSave = async () => {
      const workflowToSave: StoredWorkflow = {
        workflow: {
          ...workflow,
          name: saveName || workflow.name,
          description: saveDescription || workflow.description,
          metadata: {
            ...workflow.metadata,
            modifiedAt: Date.now(),
          },
        },
        storage: {
          location: saveLocation,
          size: JSON.stringify(workflow).length,
        },
      };

      try {
        if (saveLocation === 'local') {
          // Save to localStorage
          const key = `si-agent-director:workflow:${workflowToSave.workflow.id}`;
          localStorage.setItem(key, JSON.stringify(workflowToSave));

          // Update list
          const existing = savedWorkflows.find((w) => w.workflow.id === workflowToSave.workflow.id);
          if (existing) {
            Object.assign(existing, workflowToSave);
          } else {
            savedWorkflows.push(workflowToSave);
          }
          localStorage.setItem('si-agent-director:saved-workflows', JSON.stringify(savedWorkflows));
        } else {
          // Save as file download
          handleExport();
        }

        setShowSaveDialog(false);
        setSaveName('');
        setSaveDescription('');
      } catch (e) {
        console.error('Failed to save workflow', e);
      }
    };

    const handleLoad = (stored: StoredWorkflow) => {
      // This would trigger a callback to update the main workflow
      setShowLoadDialog(false);
    };

    const handleDelete = (id: string) => {
      const updated = savedWorkflows.filter((w) => w.workflow.id !== id);
      setSavedWorkflows(updated);
      localStorage.setItem('si-agent-director:saved-workflows', JSON.stringify(updated));
      localStorage.removeItem(`si-agent-director:workflow:${id}`);
    };

    const handleExport = () => {
      const data = JSON.stringify(workflow, null, 2);
      const blob = new Blob([data], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${workflow.name.replace(/\s+/g, '-').toLowerCase()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    };

    const handleImport = () => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json';
      input.onchange = async (e) => {
        const file = (e.target as HTMLInputElement).files?.[0];
        if (!file) return;

        try {
          const text = await file.text();
          const imported = JSON.parse(text) as Workflow;

          // Validate basic structure
          if (!imported.id || !imported.nodes) {
            throw new Error('Invalid workflow file');
          }

          // This would trigger a callback to update the main workflow
          console.log('Imported workflow:', imported);
        } catch (e) {
          console.error('Failed to import workflow', e);
        }
      };
      input.click();
    };

    return (
      <>
        {/* Save Dialog */}
        {showSaveDialog && (
          <SaveWorkflowDialog
            workflow={workflow}
            name={saveName}
            description={saveDescription}
            location={saveLocation}
            onNameChange={setSaveName}
            onDescriptionChange={setSaveDescription}
            onLocationChange={setSaveLocation}
            onSave={handleSave}
            onCancel={() => setShowSaveDialog(false)}
          />
        )}

        {/* Load Dialog */}
        {showLoadDialog && (
          <LoadWorkflowDialog
            savedWorkflows={savedWorkflows}
            onLoad={handleLoad}
            onDelete={handleDelete}
            onImport={handleImport}
            onCancel={() => setShowLoadDialog(false)}
          />
        )}
      </>
    );
  }
);

WorkflowSaver.displayName = 'WorkflowSaver';

// ============================================================================
// Save Dialog Component
// ============================================================================

interface SaveWorkflowDialogProps {
  workflow: Workflow;
  name: string;
  description: string;
  location: 'local' | 'file';
  onNameChange: (name: string) => void;
  onDescriptionChange: (description: string) => void;
  onLocationChange: (location: 'local' | 'file') => void;
  onSave: () => void;
  onCancel: () => void;
}

const SaveWorkflowDialog: React.FC<SaveWorkflowDialogProps> = ({
  workflow,
  name,
  description,
  location,
  onNameChange,
  onDescriptionChange,
  onLocationChange,
  onSave,
  onCancel,
}) => {
  return (
    <div className="si-modal-overlay" onClick={onCancel}>
      <div className="si-modal" onClick={(e) => e.stopPropagation()}>
        <div className="si-modal-header">
          <h2>Save Workflow</h2>
          <button className="si-modal-close" onClick={onCancel}>
            <i className="fa fa-times" />
          </button>
        </div>

        <div className="si-modal-body">
          <div className="si-form-group">
            <label>Workflow Name</label>
            <input
              type="text"
              className="si-form-input"
              placeholder="My Workflow"
              value={name}
              onChange={(e) => onNameChange(e.target.value)}
              autoFocus
            />
          </div>

          <div className="si-form-group">
            <label>Description</label>
            <textarea
              className="si-form-textarea"
              rows={3}
              placeholder="Describe what this workflow does..."
              value={description}
              onChange={(e) => onDescriptionChange(e.target.value)}
            />
          </div>

          <div className="si-form-group">
            <label>Save Location</label>
            <div className="si-location-options">
              <button
                className={`si-location-option ${location === 'local' ? 'active' : ''}`}
                onClick={() => onLocationChange('local')}
              >
                <i className="fa fa-database" />
                <div>
                  <span>Local Storage</span>
                  <small>Save in browser</small>
                </div>
              </button>
              <button
                className={`si-location-option ${location === 'file' ? 'active' : ''}`}
                onClick={() => onLocationChange('file')}
              >
                <i className="fa fa-download" />
                <div>
                  <span>Download File</span>
                  <small>Save as JSON</small>
                </div>
              </button>
            </div>
          </div>

          {/* Workflow summary */}
          <div className="si-workflow-summary">
            <div className="si-summary-item">
              <i className="fa fa-cubes" />
              <span>{workflow.nodes.length} nodes</span>
            </div>
            <div className="si-summary-item">
              <i className="fa fa-link" />
              <span>{workflow.connections.length} connections</span>
            </div>
            <div className="si-summary-item">
              <i className="fa fa-clock" />
              <span>Modified {new Date(workflow.metadata.modifiedAt).toLocaleDateString()}</span>
            </div>
          </div>
        </div>

        <div className="si-modal-footer">
          <button className="si-btn si-btn-secondary" onClick={onCancel}>
            Cancel
          </button>
          <button
            className="si-btn si-btn-primary"
            onClick={onSave}
            disabled={!name.trim()}
          >
            <i className="fa fa-save" />
            Save
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Load Dialog Component
// ============================================================================

interface LoadWorkflowDialogProps {
  savedWorkflows: StoredWorkflow[];
  onLoad: (stored: StoredWorkflow) => void;
  onDelete: (id: string) => void;
  onImport: () => void;
  onCancel: () => void;
}

const LoadWorkflowDialog: React.FC<LoadWorkflowDialogProps> = ({
  savedWorkflows,
  onLoad,
  onDelete,
  onImport,
  onCancel,
}) => {
  const [searchQuery, setSearchQuery] = React.useState('');
  const [sortBy, setSortBy] = React.useState<'name' | 'date' | 'size'>('date');

  const filteredWorkflows = React.useMemo(() => {
    return savedWorkflows
      .filter((w) =>
        w.workflow.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        w.workflow.description.toLowerCase().includes(searchQuery.toLowerCase())
      )
      .sort((a, b) => {
        if (sortBy === 'date') {
          return b.workflow.metadata.modifiedAt - a.workflow.metadata.modifiedAt;
        } else if (sortBy === 'name') {
          return a.workflow.name.localeCompare(b.workflow.name);
        } else {
          return (a.storage.size || 0) - (b.storage.size || 0);
        }
      });
  }, [savedWorkflows, searchQuery, sortBy]);

  const formatSize = (bytes?: number): string => {
    if (!bytes) return '0 B';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  return (
    <div className="si-modal-overlay" onClick={onCancel}>
      <div className="si-modal si-modal-large" onClick={(e) => e.stopPropagation()}>
        <div className="si-modal-header">
          <h2>Load Workflow</h2>
          <button className="si-modal-close" onClick={onCancel}>
            <i className="fa fa-times" />
          </button>
        </div>

        <div className="si-modal-body">
          {/* Search and filter */}
          <div className="si-load-toolbar">
            <div className="si-search-box">
              <i className="fa fa-search" />
              <input
                type="text"
                placeholder="Search workflows..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <select
              className="si-sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
            >
              <option value="date">Sort by Date</option>
              <option value="name">Sort by Name</option>
              <option value="size">Sort by Size</option>
            </select>
            <button className="si-btn si-btn-secondary" onClick={onImport}>
              <i className="fa fa-upload" />
              Import
            </button>
          </div>

          {/* Workflow list */}
          <div className="si-workflow-list">
            {filteredWorkflows.length === 0 ? (
              <div className="si-workflow-list-empty">
                <i className="fa fa-folder-open" />
                <p>
                  {savedWorkflows.length === 0
                    ? 'No saved workflows'
                    : 'No workflows match your search'}
                </p>
                <button className="si-btn si-btn-primary" onClick={onImport}>
                  <i className="fa fa-upload" />
                  Import Workflow
                </button>
              </div>
            ) : (
              filteredWorkflows.map((stored) => (
                <WorkflowListItem
                  key={stored.workflow.id}
                  stored={stored}
                  onLoad={() => onLoad(stored)}
                  onDelete={() => {
                    if (confirm(`Delete "${stored.workflow.name}"?`)) {
                      onDelete(stored.workflow.id);
                    }
                  }}
                />
              ))
            )}
          </div>
        </div>

        <div className="si-modal-footer">
          <span className="si-workflow-count">
            {savedWorkflows.length} saved workflow{savedWorkflows.length !== 1 ? 's' : ''}
          </span>
          <button className="si-btn si-btn-secondary" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Workflow List Item Component
// ============================================================================

interface WorkflowListItemProps {
  stored: StoredWorkflow;
  onLoad: () => void;
  onDelete: () => void;
}

const WorkflowListItem: React.FC<WorkflowListItemProps> = ({ stored, onLoad, onDelete }) => {
  const [isHovered, setIsHovered] = React.useState(false);

  const workflow = stored.workflow;

  return (
    <div
      className="si-workflow-list-item"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className="si-workflow-item-info" onClick={onLoad}>
        <div className="si-workflow-item-icon">
          <i className="fa fa-project-diagram" />
        </div>
        <div className="si-workflow-item-details">
          <h4 className="si-workflow-item-name">{workflow.name}</h4>
          <p className="si-workflow-item-description">
            {workflow.description || 'No description'}
          </p>
          <div className="si-workflow-item-meta">
            <span>
              <i className="fa fa-cubes" />
              {workflow.nodes.length} nodes
            </span>
            <span>
              <i className="fa fa-clock" />
              {new Date(workflow.metadata.modifiedAt).toLocaleDateString()}
            </span>
            <span>
              <i className="fa fa-file" />
              {formatSize(stored.storage.size)}
            </span>
          </div>
        </div>
      </div>

      {isHovered && (
        <div className="si-workflow-item-actions">
          <button
            className="si-action-btn si-action-load"
            onClick={onLoad}
            title="Load workflow"
          >
            <i className="fa fa-folder-open" />
          </button>
          <button
            className="si-action-btn si-action-delete"
            onClick={onDelete}
            title="Delete workflow"
          >
            <i className="fa fa-trash" />
          </button>
        </div>
      )}
    </div>
  );
};

const formatSize = (bytes?: number): string => {
  if (!bytes) return '0 B';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
};

// ============================================================================
// Quick Save Component
// ============================================================================

interface QuickSaveProps {
  workflow: Workflow;
  onSave: () => void;
  lastSaved: number | null;
}

export const QuickSave: React.FC<QuickSaveProps> = ({ workflow, onSave, lastSaved }) => {
  const [isSaving, setIsSaving] = React.useState(false);
  const [showSaved, setShowSaved] = React.useState(false);

  const handleSave = async () => {
    setIsSaving(true);
    await onSave();
    setIsSaving(false);
    setShowSaved(true);
    setTimeout(() => setShowSaved(false), 2000);
  };

  return (
    <div className="si-quick-save">
      <button
        className={`si-quick-save-btn ${isSaving ? 'saving' : ''} ${showSaved ? 'saved' : ''}`}
        onClick={handleSave}
        disabled={isSaving}
        title="Save workflow (Ctrl+S)"
      >
        {isSaving ? (
          <i className="fa fa-spinner fa-spin" />
        ) : showSaved ? (
          <i className="fa fa-check" />
        ) : (
          <i className="fa fa-save" />
        )}
        <span>{isSaving ? 'Saving...' : showSaved ? 'Saved!' : 'Save'}</span>
      </button>
      {lastSaved && (
        <span className="si-last-saved">
          Saved {formatLastSaved(lastSaved)}
        </span>
      )}
    </div>
  );
};

function formatLastSaved(timestamp: number): string {
  const diff = Date.now() - timestamp;
  if (diff < 60000) return 'just now';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  return new Date(timestamp).toLocaleDateString();
}

// ============================================================================
// Workflow Version Manager
// ============================================================================

interface VersionedWorkflow {
  workflow: Workflow;
  versions: Array<{
    id: string;
    timestamp: number;
    description: string;
    workflow: Workflow;
  }>;
}

export const WorkflowVersionManager: React.FC<{
  workflow: Workflow;
  onCreateVersion: (description: string) => void;
  onRestoreVersion: (versionId: string) => void;
}> = ({ workflow, onCreateVersion, onRestoreVersion }) => {
  const [showDialog, setShowDialog] = React.useState(false);
  const [newVersionDescription, setNewVersionDescription] = React.useState('');

  return (
    <>
      <button
        className="si-version-btn"
        onClick={() => setShowDialog(true)}
        title="Manage versions"
      >
        <i className="fa fa-history" />
      </button>

      {showDialog && (
        <div className="si-modal-overlay" onClick={() => setShowDialog(false)}>
          <div className="si-modal" onClick={(e) => e.stopPropagation()}>
            <div className="si-modal-header">
              <h2>Workflow Versions</h2>
              <button className="si-modal-close" onClick={() => setShowDialog(false)}>
                <i className="fa fa-times" />
              </button>
            </div>

            <div className="si-modal-body">
              <div className="si-create-version">
                <input
                  type="text"
                  className="si-form-input"
                  placeholder="Describe this version..."
                  value={newVersionDescription}
                  onChange={(e) => setNewVersionDescription(e.target.value)}
                />
                <button
                  className="si-btn si-btn-primary"
                  onClick={() => {
                    onCreateVersion(newVersionDescription);
                    setNewVersionDescription('');
                  }}
                >
                  Create Version
                </button>
              </div>

              <div className="si-version-list">
                <div className="si-version-item current">
                  <div className="si-version-info">
                    <span className="si-version-label">Current</span>
                    <span className="si-version-date">Just now</span>
                  </div>
                  <span className="si-version-active">Active</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
