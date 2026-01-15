/**
 * Customizable UI Components - Toolbar Component
 *
 * A flexible toolbar that adapts to user preferences
 */

import React, { useState, useEffect } from 'react';
import { useCustomizationStore } from '@superinstance/customization';

export interface ToolbarItem {
  id: string;
  icon: React.ReactNode;
  label: string;
  action: () => void;
  shortcut?: string;
  visible?: boolean;
  disabled?: boolean;
}

export interface CustomizableToolbarProps {
  id: string;
  items: ToolbarItem[];
  position?: 'top' | 'bottom' | 'left' | 'right';
  iconSize?: number;
  showLabels?: boolean;
  compact?: boolean;
  className?: string;
  onItemClick?: (itemId: string) => void;
}

export const CustomizableToolbar: React.FC<CustomizableToolbarProps> = ({
  id,
  items,
  position = 'top',
  iconSize = 24,
  showLabels = true,
  compact = false,
  className = '',
  onItemClick,
}) => {
  const [visibleItems, setVisibleItems] = useState<ToolbarItem[]>([]);

  // Get customization settings
  const layout = useCustomizationStore((state) => state.activeProfile?.layout);
  const toolbarConfig = layout?.toolbar;

  useEffect(() => {
    if (toolbarConfig) {
      // Filter items based on visibility settings
      const visible = items.filter((item) =>
        toolbarConfig.items.some((ti: any) => ti.id === item.id && ti.visible)
      );
      setVisibleItems(visible);
    } else {
      setVisibleItems(items.filter((item) => item.visible !== false));
    }
  }, [items, toolbarConfig]);

  const handleItemClick = (item: ToolbarItem) => {
    if (!item.disabled) {
      item.action();
      onItemClick?.(item.id);
    }
  };

  const toolbarStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: position === 'left' || position === 'right' ? 'column' : 'row',
  };

  const itemStyle = {
    width: position === 'left' || position === 'right' ? '100%' : 'auto',
  };

  return (
    <div
      className={`customizable-toolbar position-${position} ${compact ? 'compact' : ''} ${className}`}
      style={toolbarStyle}
    >
      {visibleItems.map((item) => (
        <button
          key={item.id}
          className={`toolbar-item ${item.disabled ? 'disabled' : ''}`}
          style={itemStyle}
          onClick={() => handleItemClick(item)}
          disabled={item.disabled}
          title={item.shortcut ? `${item.label} (${item.shortcut})` : item.label}
          aria-label={item.label}
        >
          <span
            className="toolbar-icon"
            style={{
              fontSize: `${iconSize}px`,
              lineHeight: `${iconSize}px`,
            }}
          >
            {item.icon}
          </span>
          {showLabels && !compact && (
            <span className="toolbar-label">{item.label}</span>
          )}
        </button>
      ))}
    </div>
  );
};

export default CustomizableToolbar;
