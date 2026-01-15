/**
 * User Customization Framework - Layout Customizer Component
 */

import React, { useState } from 'react';
import { useCustomizationStore } from '../core/store';
import { PanelPosition } from '../core/types';
import { Layout, Eye, EyeOff, GripVertical, X } from 'lucide-react';

export interface LayoutCustomizerProps {
  profile: any;
}

export const LayoutCustomizer: React.FC<LayoutCustomizerProps> = ({ profile }) => {
  const [draggedPanel, setDraggedPanel] = useState<string | null>(null);
  const updateLayout = useCustomizationStore((state) => state.updateLayout);

  const layout = profile.layout;

  const handleTogglePanel = (panelId: string) => {
    const updatedPanels = layout.panels.map((panel: any) =>
      panel.id === panelId ? { ...panel, visible: !panel.visible } : panel
    );
    updateLayout({ panels: updatedPanels });
  };

  const handlePanelResize = (panelId: string, newSize: number) => {
    const updatedPanels = layout.panels.map((panel: any) =>
      panel.id === panelId && panel.resizable ? { ...panel, size: newSize } : panel
    );
    updateLayout({ panels: updatedPanels });
  };

  const handlePanelPositionChange = (panelId: string, newPosition: PanelPosition) => {
    const updatedPanels = layout.panels.map((panel: any) =>
      panel.id === panelId ? { ...panel, position: newPosition } : panel
    );
    updateLayout({ panels: updatedPanels });
  };

  const positionLabels: Record<PanelPosition, string> = {
    [PanelPosition.LEFT]: 'Left',
    [PanelPosition.RIGHT]: 'Right',
    [PanelPosition.TOP]: 'Top',
    [PanelPosition.BOTTOM]: 'Bottom',
    [PanelPosition.CENTER]: 'Center',
    [PanelPosition.FLOATING]: 'Floating',
  };

  return (
    <div className="layout-customizer">
      {/* Layout Preset */}
      <div className="customization-section">
        <div className="section-header">
          <Layout size={20} />
          <h3>Layout Preset</h3>
        </div>
        <select
          value={layout.preset}
          onChange={(e) => updateLayout({ preset: e.target.value })}
          className="preset-select"
        >
          <option value="default">Default</option>
          <option value="gamer">Gamer</option>
          <option value="student">Student</option>
          <option value="game-maker">Game Maker</option>
          <option value="educator">Educator</option>
          <option value="developer">Developer</option>
        </select>
      </div>

      {/* Panels Configuration */}
      <div className="customization-section">
        <div className="section-header">
          <h3>Panels</h3>
        </div>

        <div className="panels-list">
          {layout.panels.map((panel: any) => (
            <div key={panel.id} className="panel-item">
              <div className="panel-info">
                <GripVertical size={16} className="drag-handle" />
                <span className="panel-title">{panel.title}</span>
              </div>

              <div className="panel-controls">
                {/* Visibility Toggle */}
                <button
                  className="icon-button"
                  onClick={() => handleTogglePanel(panel.id)}
                  title={panel.visible ? 'Hide panel' : 'Show panel'}
                >
                  {panel.visible ? <Eye size={16} /> : <EyeOff size={16} />}
                </button>

                {/* Position Selector */}
                {panel.visible && panel.position !== PanelPosition.CENTER && (
                  <select
                    value={panel.position}
                    onChange={(e) => handlePanelPositionChange(panel.id, e.target.value as PanelPosition)}
                    className="position-select"
                  >
                    {Object.entries(positionLabels).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                )}

                {/* Size Control */}
                {panel.visible && panel.resizable && typeof panel.size === 'number' && (
                  <div className="size-control">
                    <input
                      type="range"
                      min={panel.minSize || 100}
                      max={panel.maxSize || 800}
                      step={10}
                      value={panel.size}
                      onChange={(e) => handlePanelResize(panel.id, parseInt(e.target.value))}
                    />
                    <span className="size-value">{panel.size}px</span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Toolbar Configuration */}
      <div className="customization-section">
        <div className="section-header">
          <h3>Toolbar</h3>
        </div>

        <label className="toggle-item">
          <input
            type="checkbox"
            checked={layout.toolbar.visible}
            onChange={(e) => updateLayout({ toolbar: { ...layout.toolbar, visible: e.target.checked } })}
          />
          <span>Show Toolbar</span>
        </label>

        {layout.toolbar.visible && (
          <>
            <div className="option-group">
              <label>Position</label>
              <div className="button-group">
                {['top', 'bottom', 'left', 'right'].map((position) => (
                  <button
                    key={position}
                    className={`position-button ${
                      layout.toolbar.position === position ? 'active' : ''
                    }`}
                    onClick={() =>
                      updateLayout({ toolbar: { ...layout.toolbar, position: position as any } })
                    }
                  >
                    {position.charAt(0).toUpperCase() + position.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            <div className="slider-group">
              <label>Icon Size</label>
              <div className="slider-control">
                <input
                  type="range"
                  min="16"
                  max="48"
                  step="4"
                  value={layout.toolbar.iconSize}
                  onChange={(e) =>
                    updateLayout({
                      toolbar: { ...layout.toolbar, iconSize: parseInt(e.target.value) },
                    })
                  }
                />
                <div className="slider-value">{layout.toolbar.iconSize}px</div>
              </div>
            </div>

            <label className="toggle-item">
              <input
                type="checkbox"
                checked={layout.toolbar.showLabels}
                onChange={(e) =>
                  updateLayout({ toolbar: { ...layout.toolbar, showLabels: e.target.checked } })
                }
              />
              <span>Show Labels</span>
            </label>
          </>
        )}
      </div>

      {/* Status Bar Configuration */}
      <div className="customization-section">
        <div className="section-header">
          <h3>Status Bar</h3>
        </div>

        <label className="toggle-item">
          <input
            type="checkbox"
            checked={layout.statusBar.visible}
            onChange={(e) =>
              updateLayout({ statusBar: { ...layout.statusBar, visible: e.target.checked } })
            }
          />
          <span>Show Status Bar</span>
        </label>

        {layout.statusBar.visible && (
          <div className="option-group">
            <label>Position</label>
            <div className="button-group">
              {['top', 'bottom'].map((position) => (
                <button
                  key={position}
                  className={`position-button ${
                    layout.statusBar.position === position ? 'active' : ''
                  }`}
                  onClick={() =>
                    updateLayout({ statusBar: { ...layout.statusBar, position: position as any } })
                  }
                >
                  {position.charAt(0).toUpperCase() + position.slice(1)}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Reset Button */}
      <div className="customization-section">
        <button
          className="reset-layout-button"
          onClick={() => useCustomizationStore.getState().resetLayout()}
        >
          Reset Layout to Default
        </button>
      </div>
    </div>
  );
};
