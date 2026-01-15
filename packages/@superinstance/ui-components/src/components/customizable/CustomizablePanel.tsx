/**
 * Customizable UI Components - Panel Component
 *
 * A resizable, collapsible, draggable panel that responds to user customization
 */

import React, { useState, useRef, useEffect } from 'react';
import { useCustomizationStore } from '@superinstance/customization';
import { PanelPosition } from '@superinstance/customization';

export interface CustomizablePanelProps {
  id: string;
  title: string;
  children: React.ReactNode;
  defaultPosition?: PanelPosition;
  defaultSize?: number | string;
  defaultVisible?: boolean;
  resizable?: boolean;
  collapsible?: boolean;
  floating?: boolean;
  minSize?: number;
  maxSize?: number;
  className?: string;
  onVisibilityChange?: (visible: boolean) => void;
  onResize?: (size: number) => void;
  onPositionChange?: (position: PanelPosition) => void;
}

export const CustomizablePanel: React.FC<CustomizablePanelProps> = ({
  id,
  title,
  children,
  defaultPosition = PanelPosition.LEFT,
  defaultSize = 300,
  defaultVisible = true,
  resizable = true,
  collapsible = true,
  floating = false,
  minSize = 150,
  maxSize = 800,
  className = '',
  onVisibilityChange,
  onResize,
  onPositionChange,
}) => {
  const [visible, setVisible] = useState(defaultVisible);
  const [collapsed, setCollapsed] = useState(false);
  const [size, setSize] = useState(defaultSize);
  const [position, setPosition] = useState(defaultPosition);
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);

  const panelRef = useRef<HTMLDivElement>(null);
  const resizeHandleRef = useRef<HTMLDivElement>(null);

  // Get customization settings
  const layout = useCustomizationStore((state) => state.activeProfile?.layout);
  const panelConfig = layout?.panels.find((p) => p.id === id);

  // Apply customization settings
  useEffect(() => {
    if (panelConfig) {
      setVisible(panelConfig.visible);
      setSize(panelConfig.size);
      setPosition(panelConfig.position);
    }
  }, [panelConfig]);

  const handleToggle = () => {
    const newVisible = !visible;
    setVisible(newVisible);
    onVisibilityChange?.(newVisible);
  };

  const handleCollapse = () => {
    setCollapsed(!collapsed);
  };

  const handleResizeStart = (e: React.MouseEvent) => {
    if (!resizable) return;
    e.preventDefault();
    setIsResizing(true);

    const startPosition = { x: e.clientX, y: e.clientY };
    const startSize = typeof size === 'number' ? size : parseInt(size as string);

    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return;

      let delta = 0;
      if (position === PanelPosition.LEFT || position === PanelPosition.RIGHT) {
        delta = position === PanelPosition.LEFT ? e.clientX - startPosition.x : startPosition.x - e.clientX;
      } else {
        delta = position === PanelPosition.TOP ? e.clientY - startPosition.y : startPosition.y - e.clientY;
      }

      const newSize = Math.max(minSize, Math.min(maxSize, startSize + delta));
      setSize(newSize);
      onResize?.(newSize);
    };

    const handleMouseUp = () => {
      setIsResizing(false);
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  const handleDragStart = (e: React.MouseEvent) => {
    if (!floating) return;
    e.preventDefault();
    setIsDragging(true);

    const startX = e.clientX - (panelRef.current?.offsetLeft || 0);
    const startY = e.clientY - (panelRef.current?.offsetTop || 0);

    const handleMouseMove = (e: MouseEvent) => {
      if (!panelRef.current) return;
      panelRef.current.style.left = `${e.clientX - startX}px`;
      panelRef.current.style.top = `${e.clientY - startY}px`;
    };

    const handleMouseUp = () => {
      setIsDragging(false);
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  if (!visible) {
    return null;
  }

  const panelStyle: React.CSSProperties = {
    position: floating ? 'absolute' : 'relative',
    [position]: 0,
    width: position === PanelPosition.LEFT || position === PanelPosition.RIGHT ? size : '100%',
    height: position === PanelPosition.TOP || position === PanelPosition.BOTTOM ? size : '100%',
    minWidth: collapsed ? 'auto' : minSize,
    maxWidth: collapsed ? 'auto' : maxSize,
    zIndex: isDragging ? 1000 : undefined,
  };

  return (
    <div
      ref={panelRef}
      className={`customizable-panel position-${position} ${collapsed ? 'collapsed' : ''} ${
        isDragging ? 'dragging' : ''
      } ${className}`}
      style={panelStyle}
    >
      {/* Panel Header */}
      <div
        className="panel-header"
        onMouseDown={handleDragStart}
        style={{ cursor: floating ? 'move' : 'default' }}
      >
        <div className="panel-title">
          <span className="title-text">{title}</span>
        </div>
        <div className="panel-controls">
          {collapsible && (
            <button
              className="panel-control-button"
              onClick={handleCollapse}
              aria-label={collapsed ? 'Expand' : 'Collapse'}
            >
              {collapsed ? '◀' : '▼'}
            </button>
          )}
          <button
            className="panel-control-button"
            onClick={handleToggle}
            aria-label="Close"
          >
            ×
          </button>
        </div>
      </div>

      {/* Panel Content */}
      {!collapsed && (
        <div className="panel-content">
          {children}
        </div>
      )}

      {/* Resize Handle */}
      {resizable && !collapsed && (
        <div
          ref={resizeHandleRef}
          className={`resize-handle resize-${position}`}
          onMouseDown={handleResizeStart}
        />
      )}
    </div>
  );
};

export default CustomizablePanel;
