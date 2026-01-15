/**
 * AdaptiveLayout - Layout system that adapts to task and context
 */

import React, { useState, useEffect } from 'react';
import { AdaptiveContainer } from './AdaptiveContainer';
import type { TaskType, SkillLevel } from '../core/types';

export interface LayoutRegion {
  id: string;
  component: React.ReactNode;
  defaultSize?: string;
  priority?: number;
  tasks?: TaskType[];
  skills?: SkillLevel[];
}

export interface AdaptiveLayoutProps {
  regions: LayoutRegion[];
  currentTask?: TaskType;
  currentSkillLevel?: SkillLevel;
  className?: string;
}

export const AdaptiveLayout: React.FC<AdaptiveLayoutProps> = ({
  regions,
  currentTask,
  currentSkillLevel,
  className = ''
}) => {
  const [activeRegions, setActiveRegions] = useState<string[]>([]);
  const [layoutMode, setLayoutMode] = useState<'default' | 'focus' | 'split'>('default');

  // Determine which regions should be active based on context
  useEffect(() => {
    const relevantRegions = regions
      .filter(region => {
        // Check if region is relevant for current task
        if (currentTask && region.tasks && !region.tasks.includes(currentTask)) {
          return false;
        }

        // Check if region is relevant for current skill level
        if (currentSkillLevel && region.skills && !region.skills.includes(currentSkillLevel)) {
          return false;
        }

        return true;
      })
      .sort((a, b) => (b.priority || 0) - (a.priority || 0))
      .map(r => r.id);

    setActiveRegions(relevantRegions);

    // Determine layout mode
    if (currentTask === 'coding' || currentTask === 'debugging') {
      setLayoutMode('focus');
    } else if (currentTask === 'pair_programming') {
      setLayoutMode('split');
    } else {
      setLayoutMode('default');
    }
  }, [currentTask, currentSkillLevel, regions]);

  // Calculate grid layout
  const gridStyle = (): React.CSSProperties => {
    switch (layoutMode) {
      case 'focus':
        return {
          display: 'grid',
          gridTemplateColumns: '1fr 300px',
          gridTemplateRows: '1fr',
          height: '100vh',
          gap: '8px'
        };

      case 'split':
        return {
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gridTemplateRows: '1fr',
          height: '100vh',
          gap: '8px'
        };

      default:
        return {
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gridTemplateRows: 'repeat(auto-fit, minmax(200px, 1fr))',
          height: '100vh',
          gap: '8px'
        };
    }
  };

  return (
    <div
      className={`adaptive-layout ${layoutMode} ${className}`}
      style={gridStyle()}
      data-layout-mode={layoutMode}
      data-current-task={currentTask}
      data-current-skill-level={currentSkillLevel}
    >
      {regions.map(region => {
        const isActive = activeRegions.includes(region.id);

        return (
          <AdaptiveContainer
            key={region.id}
            id={`region-${region.id}`}
            className={`layout-region ${isActive ? 'active' : 'inactive'}`}
            style={{
              display: isActive ? 'block' : 'none',
              gridColumn: region.id === 'main' ? '1 / -1' : 'auto',
              gridRow: region.id === 'main' ? '1 / -1' : 'auto'
            }}
          >
            {region.component}
          </AdaptiveContainer>
        );
      })}
    </div>
  );
};

export default AdaptiveLayout;
