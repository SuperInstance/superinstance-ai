/**
 * StudyLoG.AI - Bazaar Install Dialog
 *
 * Installation confirmation dialog with file preview and options.
 */

import * as React from 'react';
import { MarketplaceItem } from '../common';

interface InstallDialogProps {
  item: MarketplaceItem;
  onConfirm: () => void;
  onCancel: () => void;
}

interface InstallFile {
  name: string;
  path: string;
  size: number;
  type: string;
}

export const InstallDialog: React.FC<InstallDialogProps> = ({ item, onConfirm, onCancel }) => {
  const [selectedPath, setSelectedPath] = React.useState('res://bazaar/');
  const [installDependencies, setInstallDependencies] = React.useState(true);
  const [createBackup, setCreateBackup] = React.useState(false);
  const [isInstalling, setIsInstalling] = React.useState(false);
  const [installProgress, setInstallProgress] = React.useState(0);

  // Mock file list
  const installFiles: InstallFile[] = [
    { name: 'main_scene.tscn', path: 'scenes/', size: 45, type: 'scene' },
    { name: 'controller.gd', path: 'scripts/', size: 12, type: 'script' },
    { name: 'style.gdshader', path: 'shaders/', size: 8, type: 'shader' },
    { name: 'icon.png', path: 'textures/', size: 150, type: 'texture' },
    { name: 'README.md', path: './', size: 2, type: 'doc' },
  ];

  const totalSize = installFiles.reduce((sum, file) => sum + file.size, 0);

  const handleInstall = async () => {
    setIsInstalling(true);

    // Simulate installation progress
    for (let i = 0; i <= 100; i += 10) {
      await new Promise(resolve => setTimeout(resolve, 200));
      setInstallProgress(i);
    }

    onConfirm();
  };

  return (
    <div className="bazaar-install-dialog" onClick={onCancel}>
      <div className="install-dialog-container" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="install-header">
          <div className="header-icon">
            <i className="fa fa-download" />
          </div>
          <div className="header-content">
            <h2>Install {item.title}</h2>
            <p>Version {item.version} • {item.fileSize} MB</p>
          </div>
          <button className="btn-close" onClick={onCancel}>
            <i className="fa fa-times" />
          </button>
        </div>

        {/* Content */}
        <div className="install-content">
          {/* Warning if dependencies exist */}
          {item.dependencies && item.dependencies.length > 0 && (
            <div className="install-warning">
              <i className="fa fa-exclamation-triangle" />
              <div>
                <strong>Dependencies Required</strong>
                <p>This item requires: {item.dependencies.join(', ')}</p>
              </div>
            </div>
          )}

          {/* Install Path */}
          <div className="install-section">
            <label className="section-label">Install Location</label>
            <div className="path-input-group">
              <input
                type="text"
                className="path-input"
                value={selectedPath}
                onChange={(e) => setSelectedPath(e.target.value)}
              />
              <button className="btn-browse">
                <i className="fa fa-folder-open" />
                Browse
              </button>
            </div>
          </div>

          {/* Options */}
          <div className="install-section">
            <label className="section-label">Options</label>
            <div className="install-options">
              <label className="option-checkbox">
                <input
                  type="checkbox"
                  checked={installDependencies}
                  onChange={(e) => setInstallDependencies(e.target.checked)}
                />
                <span>Install dependencies automatically</span>
              </label>
              <label className="option-checkbox">
                <input
                  type="checkbox"
                  checked={createBackup}
                  onChange={(e) => setCreateBackup(e.target.checked)}
                />
                <span>Create backup before overwriting files</span>
              </label>
            </div>
          </div>

          {/* Files Preview */}
          <div className="install-section">
            <label className="section-label">
              Files to Install ({installFiles.length} files, {totalSize} KB)
            </label>
            <div className="files-list">
              {installFiles.map((file, index) => (
                <div key={index} className="file-item">
                  <i className={`fa ${getFileIcon(file.type)} file-icon`} />
                  <span className="file-name">{file.path}{file.name}</span>
                  <span className="file-size">{file.size} KB</span>
                </div>
              ))}
            </div>
          </div>

          {/* License Info */}
          <div className="install-section">
            <div className="license-info">
              <i className="fa fa-balance-scale" />
              <div>
                <strong>License: {item.license}</strong>
                <p>
                  {item.commercialUse
                    ? 'This asset can be used in commercial projects.'
                    : 'For personal use only.'}
                  {!item.redistributionAllowed && ' Redistribution not allowed.'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Progress */}
        {isInstalling && (
          <div className="install-progress">
            <div className="progress-bar">
              <div className="progress-fill" style={{ width: `${installProgress}%` }} />
            </div>
            <span className="progress-text">Installing... {installProgress}%</span>
          </div>
        )}

        {/* Footer */}
        <div className="install-footer">
          <button
            className="btn-cancel"
            onClick={onCancel}
            disabled={isInstalling}
          >
            Cancel
          </button>
          <button
            className="btn-confirm"
            onClick={handleInstall}
            disabled={isInstalling}
          >
            {isInstalling ? (
              <>
                <i className="fa fa-spinner fa-spin" />
                Installing...
              </>
            ) : (
              <>
                <i className="fa fa-download" />
                Install Now
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Helper Functions
// ============================================================================

function getFileIcon(type: string): string {
  const icons: Record<string, string> = {
    scene: 'fa-cube',
    script: 'fa-code',
    shader: 'fa-palette',
    texture: 'fa-image',
    audio: 'fa-music',
    doc: 'fa-file-alt',
  };
  return icons[type] || 'fa-file';
}
