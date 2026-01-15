/**
 * User Customization Framework - Workflow Preferences Customizer
 */

import React from 'react';
import { useCustomizationStore } from '../core/store';
import { WorkflowStyle, MultitaskingBehavior, TaskSwitchingBehavior } from '../core/types';
import { Workflow, Save, Clock, Layers } from 'lucide-react';

export interface WorkflowCustomizerProps {
  profile: any;
}

export const WorkflowCustomizer: React.FC<WorkflowCustomizerProps> = ({ profile }) => {
  const updateWorkflow = useCustomizationStore((state) => state.updateWorkflow);

  const workflow = profile.workflow;

  const handleChange = (path: string, value: any) => {
    const updates: any = {};
    const keys = path.split('.');
    let current = updates;
    for (let i = 0; i < keys.length - 1; i++) {
      current[keys[i]] = {};
      current = current[keys[i]];
    }
    current[keys[keys.length - 1]] = value;

    updateWorkflow(updates);
  };

  const workflowStyles = [
    { id: WorkflowStyle.SEQUENTIAL, label: 'Sequential', description: 'One task at a time' },
    { id: WorkflowStyle.PARALLEL, label: 'Parallel', description: 'Multiple tasks simultaneously' },
    {
      id: WorkflowStyle.EXPLORATORY,
      label: 'Exploratory',
      description: 'Flexible, experimental approach',
    },
  ];

  const multitaskingOptions = [
    { id: MultitaskingBehavior.SINGLE_TASK, label: 'Single Task' },
    { id: MultitaskingBehavior.LIMITED, label: 'Limited (3 tasks)' },
    { id: MultitaskingBehavior.UNLIMITED, label: 'Unlimited' },
  ];

  const taskSwitchingOptions = [
    { id: TaskSwitchingBehavior.PRESERVE_STATE, label: 'Preserve State' },
    { id: TaskSwitchingBehavior.MINIMAL_STATE, label: 'Minimal State' },
    { id: TaskSwitchingBehavior.CLEAN_STATE, label: 'Clean State' },
  ];

  return (
    <div className="workflow-customizer">
      {/* Workflow Style */}
      <div className="customization-section">
        <div className="section-header">
          <Workflow size={20} />
          <h3>Workflow Style</h3>
        </div>
        <div className="workflow-styles">
          {workflowStyles.map((style) => (
            <button
              key={style.id}
              className={`workflow-style ${workflow.style === style.id ? 'active' : ''}`}
              onClick={() => handleChange('style', style.id)}
            >
              <div className="style-label">{style.label}</div>
              <div className="style-description">{style.description}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Auto-Save Settings */}
      <div className="customization-section">
        <div className="section-header">
          <Save size={20} />
          <h3>Auto-Save</h3>
        </div>

        <label className="toggle-item">
          <input
            type="checkbox"
            checked={workflow.autoSave}
            onChange={(e) => handleChange('autoSave', e.target.checked)}
          />
          <span>Enable Auto-Save</span>
        </label>

        {workflow.autoSave && (
          <div className="slider-group">
            <label>Save Interval</label>
            <div className="slider-control">
              <input
                type="range"
                min="30"
                max="300"
                step="30"
                value={workflow.autoSaveInterval}
                onChange={(e) => handleChange('autoSaveInterval', parseInt(e.target.value))}
              />
              <div className="slider-value">{Math.floor(workflow.autoSaveInterval / 60)}m</div>
            </div>
          </div>
        )}
      </div>

      {/* History Settings */}
      <div className="customization-section">
        <div className="section-header">
          <Clock size={20} />
          <h3>History & Undo</h3>
        </div>

        <div className="slider-group">
          <label>Undo/Redo History Limit</label>
          <div className="slider-control">
            <input
              type="range"
              min="10"
              max="1000"
              step="10"
              value={workflow.historyLimit}
              onChange={(e) => handleChange('historyLimit', parseInt(e.target.value))}
            />
            <div className="slider-value">{workflow.historyLimit} steps</div>
          </div>
        </div>
      </div>

      {/* Multitasking Settings */}
      <div className="customization-section">
        <div className="section-header">
          <Layers size={20} />
          <h3>Multitasking</h3>
        </div>

        <div className="option-group">
          <label>Multitasking Behavior</label>
          <div className="multitasking-options">
            {multitaskingOptions.map((option) => (
              <button
                key={option.id}
                className={`multitasking-option ${workflow.multitasking === option.id ? 'active' : ''}`}
                onClick={() => handleChange('multitasking', option.id)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        {workflow.multitasking !== MultitaskingBehavior.SINGLE_TASK && (
          <div className="slider-group">
            <label>Parallel Task Limit</label>
            <div className="slider-control">
              <input
                type="range"
                min="2"
                max="20"
                step="1"
                value={workflow.parallelLimit}
                onChange={(e) => handleChange('parallelLimit', parseInt(e.target.value))}
              />
              <div className="slider-value">{workflow.parallelLimit} tasks</div>
            </div>
          </div>
        )}

        <div className="option-group">
          <label>Task Switching Behavior</label>
          <div className="task-switching-options">
            {taskSwitchingOptions.map((option) => (
              <button
                key={option.id}
                className={`task-switching-option ${
                  workflow.taskSwitching === option.id ? 'active' : ''
                }`}
                onClick={() => handleChange('taskSwitching', option.id)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Reset Button */}
      <div className="customization-section">
        <button
          className="reset-button"
          onClick={() => useCustomizationStore.getState().resetWorkflow()}
        >
          Reset Workflow to Default
        </button>
      </div>
    </div>
  );
};
