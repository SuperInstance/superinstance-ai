/**
 * si-creator-mode - Layout Toolbar Component
 *
 * Top toolbar for Creator Mode with:
 * - Layout mode switcher (Beginner/Intermediate/Advanced)
 * - Editor mode switcher
 * - Panel toggles
 */

import * as React from 'react';
import { CreatorLayoutMode, EditorMode, PanelArea } from '../../common';

// ============================================================================
// Types
// ============================================================================

interface LayoutToolbarProps {
  layoutMode: CreatorLayoutMode;
  editorMode: EditorMode;
  onLayoutModeChange: (mode: CreatorLayoutMode) => void;
  onEditorModeChange: (mode: EditorMode) => void;
  onTogglePanel: (panel: PanelArea) => void;
}

// ============================================================================
// Layout Toolbar Component
// ============================================================================

export const LayoutToolbar: React.FC<LayoutToolbarProps> = ({
  layoutMode,
  editorMode,
  onLayoutModeChange,
  onEditorModeChange,
  onTogglePanel,
}) => {
  return (
    <div className="si-layout-toolbar">
      {/* Logo and Title */}
      <div className="si-toolbar-brand">
        <i className="fa fa-th-large" />
        <span>Creator Mode</span>
      </div>

      {/* Layout Mode Selector */}
      <div className="si-toolbar-section">
        <span className="si-toolbar-label">Layout:</span>
        <div className="si-layout-modes">
          <button
            className={`si-layout-mode-btn ${layoutMode === CreatorLayoutMode.BEGINNER ? 'active' : ''}`}
            onClick={() => onLayoutModeChange(CreatorLayoutMode.BEGINNER)}
            title="Beginner Mode - Simplified view"
          >
            <i className="fa fa-seedling" />
            <span>Beginner</span>
          </button>
          <button
            className={`si-layout-mode-btn ${layoutMode === CreatorLayoutMode.INTERMEDIATE ? 'active' : ''}`}
            onClick={() => onLayoutModeChange(CreatorLayoutMode.INTERMEDIATE)}
            title="Intermediate Mode - AI + Game View"
          >
            <i className="fa fa-layer-group" />
            <span>Intermediate</span>
          </button>
          <button
            className={`si-layout-mode-btn ${layoutMode === CreatorLayoutMode.ADVANCED ? 'active' : ''}`}
            onClick={() => onLayoutModeChange(CreatorLayoutMode.ADVANCED)}
            title="Creator Mode - Full 3-column layout"
          >
            <i className="fa fa-rocket" />
            <span>Creator</span>
          </button>
        </div>
      </div>

      {/* Editor Mode Selector (only visible in Advanced mode) */}
      {layoutMode === CreatorLayoutMode.ADVANCED && (
        <div className="si-toolbar-section">
          <span className="si-toolbar-label">Editor:</span>
          <div className="si-editor-modes">
            <button
              className={`si-editor-mode-btn ${editorMode === EditorMode.MARKDOWN ? 'active' : ''}`}
              onClick={() => onEditorModeChange(EditorMode.MARKDOWN)}
              title="Markdown Editor"
            >
              <i className="fa fa-file-alt" />
            </button>
            <button
              className={`si-editor-mode-btn ${editorMode === EditorMode.ASSET_GENERATOR ? 'active' : ''}`}
              onClick={() => onEditorModeChange(EditorMode.ASSET_GENERATOR)}
              title="Asset Generator"
            >
              <i className="fa fa-cog" />
            </button>
            <button
              className={`si-editor-mode-btn ${editorMode === EditorMode.NODE_GRAPH ? 'active' : ''}`}
              onClick={() => onEditorModeChange(EditorMode.NODE_GRAPH)}
              title="Node Graph"
            >
              <i className="fa fa-project-diagram" />
            </button>
          </div>
        </div>
      )}

      {/* Spacer */}
      <div className="si-toolbar-spacer" />

      {/* Panel Toggles */}
      <div className="si-toolbar-section">
        <span className="si-toolbar-label">Panels:</span>
        <button
          className="si-panel-toggle"
          onClick={() => onTogglePanel(PanelArea.LEFT)}
          title="Toggle OpenHands Panel (Ctrl+Shift+L)"
        >
          <i className="fa fa-comments" />
        </button>
        {layoutMode === CreatorLayoutMode.ADVANCED && (
          <button
            className="si-panel-toggle"
            onClick={() => onTogglePanel(PanelArea.CENTER)}
            title="Toggle Editor Panel"
          >
            <i className="fa fa-edit" />
          </button>
        )}
        <button
          className="si-panel-toggle"
          onClick={() => onTogglePanel(PanelArea.RIGHT)}
          title="Toggle Godot Panel (Ctrl+Shift+R)"
        >
          <i className="fa fa-cube" />
        </button>
      </div>

      {/* Actions */}
      <div className="si-toolbar-section">
        <button className="si-toolbar-action" title="Settings">
          <i className="fa fa-cog" />
        </button>
        <button className="si-toolbar-action" title="Help">
          <i className="fa fa-question-circle" />
        </button>
      </div>
    </div>
  );
};
