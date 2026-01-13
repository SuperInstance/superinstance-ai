/**
 * Team Deployment Widget
 *
 * UI for deploying and managing multi-agent teams.
 * Provides a visual interface for team selection, configuration,
 * execution monitoring, and result visualization.
 *
 * This widget integrates with the langgraph-worker's team orchestration
 * endpoints to manage agent teams for complex tasks.
 */

import { injectable, inject } from '@theia/core/shared/inversify';
import { Widget } from '@theia/core/lib/browser/widgets';
import { MessageService } from '@theia/core/lib/common/message-service';
import { FrontendApplicationContribution } from '@theia/core/lib/browser/frontend-application-contribution';
import { ReactWidget } from '@theia/core/lib/browser/widgets/react-widget';
import * as React from 'react';
import { useState, useEffect } from 'react';

// ============================================================================
// Type Definitions for Team Deployment
// ============================================================================

/**
 * Team metadata from registry
 */
export interface TeamMetadata {
  id: string;
  name: string;
  category: TeamCategory;
  description: string;
  estimatedDurationMs: number;
  estimatedCost: number;
  requiredCapabilities: string[];
  tags: string[];
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  agentCount: number;
  isBuiltin: boolean;
}

/**
 * Team categories
 */
export type TeamCategory =
  | 'level-design'
  | 'refactoring'
  | 'asset-generation'
  | 'feature-design'
  | 'optimization'
  | 'testing'
  | 'documentation'
  | 'debugging'
  | 'custom';

/**
 * Team execution state
 */
export interface TeamExecutionState {
  id: string;
  teamId: string;
  status: ExecutionStatus;
  phase: string;
  progress: number;
  startedAt: number;
  completedAt?: number;
  results?: Record<string, unknown>;
  error?: string;
}

/**
 * Execution status
 */
export type ExecutionStatus = 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';

/**
 * API response for team list
 */
export interface TeamsResponse {
  teams: TeamMetadata[];
  total: number;
}

// ============================================================================
// Team Deployment Widget Component
// ============================================================================

const TeamDeploymentWidgetComponent: React.FC<{
  teams: TeamMetadata[];
  executions: TeamExecutionState[];
  onDeployTeam: (teamId: string, input: Record<string, unknown>) => Promise<void>;
  onCancelExecution: (executionId: string) => Promise<void>;
  onLoadTeams: () => Promise<void>;
}> = ({ teams, executions, onDeployTeam, onCancelExecution, onLoadTeams }) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedTeam, setSelectedTeam] = useState<TeamMetadata | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showDeployDialog, setShowDeployDialog] = useState(false);
  const [deployInput, setDeployInput] = useState('{}');
  const [isDeploying, setIsDeploying] = useState(false);

  useEffect(() => {
    onLoadTeams();
  }, []);

  // Filter teams
  const filteredTeams = teams.filter(team => {
    const matchesCategory = selectedCategory === 'all' || team.category === selectedCategory;
    const matchesSearch = team.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      team.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  // Active executions
  const activeExecutions = executions.filter(e => e.status === 'running' || e.status === 'pending');

  return (
    <div className="si-team-deployment">
      {/* Header */}
      <div className="si-team-deployment__header">
        <h2>Agent Team Deployment</h2>
        <button className="theia-button" onClick={onLoadTeams}>
          Refresh
        </button>
      </div>

      {/* Search and Filter */}
      <div className="si-team-deployment__filters">
        <input
          type="text"
          placeholder="Search teams..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="theia-input"
        />
        <select
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          className="theia-select"
        >
          <option value="all">All Categories</option>
          <option value="level-design">Level Design</option>
          <option value="refactoring">Refactoring</option>
          <option value="asset-generation">Asset Generation</option>
          <option value="feature-design">Feature Design</option>
          <option value="optimization">Optimization</option>
          <option value="testing">Testing</option>
        </select>
      </div>

      <div className="si-team-deployment__content">
        {/* Team List */}
        <div className="si-team-deployment__teams">
          <h3>Available Teams</h3>
          <div className="si-team-deployment__team-list">
            {filteredTeams.map(team => (
              <div
                key={team.id}
                className={`si-team-card ${selectedTeam?.id === team.id ? 'selected' : ''}`}
                onClick={() => setSelectedTeam(team)}
              >
                <div className="si-team-card__header">
                  <h4>{team.name}</h4>
                  <span className={`si-badge si-badge--${team.difficulty}`}>
                    {team.difficulty}
                  </span>
                </div>
                <p className="si-team-card__description">{team.description}</p>
                <div className="si-team-card__meta">
                  <span className="si-team-card__agents">
                    {team.agentCount} agents
                  </span>
                  <span className="si-team-card__duration">
                    {formatDuration(team.estimatedDurationMs)}
                  </span>
                  <span className="si-team-card__cost">
                    {team.estimatedCost.toFixed(3)} credits
                  </span>
                </div>
                <div className="si-team-card__tags">
                  {team.tags.map(tag => (
                    <span key={tag} className="si-tag">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Team Details and Execution */}
        <div className="si-team-deployment__details">
          {selectedTeam ? (
            <>
              {/* Team Details */}
              <div className="si-team-details">
                <h3>{selectedTeam.name}</h3>
                <p>{selectedTeam.description}</p>

                <div className="si-team-details__info">
                  <div className="si-info-row">
                    <span className="si-info-label">Category:</span>
                    <span>{formatCategory(selectedTeam.category)}</span>
                  </div>
                  <div className="si-info-row">
                    <span className="si-info-label">Difficulty:</span>
                    <span>{selectedTeam.difficulty}</span>
                  </div>
                  <div className="si-info-row">
                    <span className="si-info-label">Agents:</span>
                    <span>{selectedTeam.agentCount}</span>
                  </div>
                  <div className="si-info-row">
                    <span className="si-info-label">Est. Duration:</span>
                    <span>{formatDuration(selectedTeam.estimatedDurationMs)}</span>
                  </div>
                  <div className="si-info-row">
                    <span className="si-info-label">Est. Cost:</span>
                    <span>{selectedTeam.estimatedCost.toFixed(3)} credits</span>
                  </div>
                </div>

                <div className="si-team-details__capabilities">
                  <h4>Required Capabilities:</h4>
                  <ul>
                    {selectedTeam.requiredCapabilities.map(cap => (
                      <li key={cap}>{cap}</li>
                    ))}
                  </ul>
                </div>

                <button
                  className="theia-button primary"
                  onClick={() => setShowDeployDialog(true)}
                >
                  Deploy Team
                </button>
              </div>

              {/* Active Executions */}
              {activeExecutions.length > 0 && (
                <div className="si-executions">
                  <h3>Active Executions</h3>
                  {activeExecutions.map(execution => (
                    <div key={execution.id} className="si-execution-card">
                      <div className="si-execution-card__header">
                        <span>{teams.find(t => t.id === execution.teamId)?.name || execution.teamId}</span>
                        <span className={`si-status si-status--${execution.status}`}>
                          {execution.status}
                        </span>
                      </div>
                      <div className="si-execution-card__progress">
                        <div className="si-progress-bar">
                          <div
                            className="si-progress-bar__fill"
                            style={{ width: `${execution.progress * 100}%` }}
                          />
                        </div>
                        <span className="si-progress-text">{(execution.progress * 100).toFixed(0)}%</span>
                      </div>
                      <div className="si-execution-card__phase">
                        Phase: {execution.phase}
                      </div>
                      <button
                        className="theia-button secondary"
                        onClick={() => onCancelExecution(execution.id)}
                      >
                        Cancel
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="si-empty-state">
              <p>Select a team to view details and deploy</p>
            </div>
          )}
        </div>
      </div>

      {/* Deploy Dialog */}
      {showDeployDialog && selectedTeam && (
        <div className="si-modal-overlay" onClick={() => setShowDeployDialog(false)}>
          <div className="si-modal" onClick={(e) => e.stopPropagation()}>
            <div className="si-modal__header">
              <h3>Deploy {selectedTeam.name}</h3>
              <button
                className="si-modal__close"
                onClick={() => setShowDeployDialog(false)}
              >
                ×
              </button>
            </div>
            <div className="si-modal__body">
              <p>Enter input parameters for the team (JSON format):</p>
              <textarea
                value={deployInput}
                onChange={(e) => setDeployInput(e.target.value)}
                className="theia-input"
                rows={10}
                placeholder='{"task": "example", "parameters": {...}}'
              />
            </div>
            <div className="si-modal__footer">
              <button
                className="theia-button secondary"
                onClick={() => setShowDeployDialog(false)}
              >
                Cancel
              </button>
              <button
                className="theia-button primary"
                disabled={isDeploying}
                onClick={async () => {
                  setIsDeploying(true);
                  try {
                    const input = JSON.parse(deployInput);
                    await onDeployTeam(selectedTeam.id, input);
                    setShowDeployDialog(false);
                    setDeployInput('{}');
                  } catch (error) {
                    alert('Invalid JSON input');
                  }
                  setIsDeploying(false);
                }}
              >
                {isDeploying ? 'Deploying...' : 'Deploy'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Helper Functions
// ============================================================================

function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${(ms / 60000).toFixed(1)}m`;
}

function formatCategory(category: TeamCategory): string {
  return category.split('-').map(word =>
    word.charAt(0).toUpperCase() + word.slice(1)
  ).join(' ');
}

// ============================================================================
// Widget Container
// ============================================================================

export interface TeamDeploymentWidgetProps {
  teams: TeamMetadata[];
  executions: TeamExecutionState[];
  onDeployTeam: (teamId: string, input: Record<string, unknown>) => Promise<void>;
  onCancelExecution: (executionId: string) => Promise<void>;
  onLoadTeams: () => Promise<void>;
}

export const TeamDeploymentWidget = ReactWidget.create(
  (props: TeamDeploymentWidgetProps) => (
    <TeamDeploymentWidgetComponent
      teams={props.teams}
      executions={props.executions}
      onDeployTeam={props.onDeployTeam}
      onCancelExecution={props.onCancelExecution}
      onLoadTeams={props.onLoadTeams}
    />
  )
);

// ============================================================================
// Widget Extension
// ============================================================================

@injectable()
export class AgentTeamDeploymentContribution {
  static readonly ID = 'si-agent-team-deployment:widget';
  static readonly LABEL = 'Agent Team Deployment';

  @inject(MessageService)
  protected readonly messageService: MessageService;

  private teams: TeamMetadata[] = [];
  private executions: TeamExecutionState[] = [];

  async loadTeams(): Promise<void> {
    try {
      const response = await fetch('/api/teams');
      const data: TeamsResponse = await response.json();
      this.teams = data.teams;
    } catch (error) {
      this.messageService.error('Failed to load teams');
    }
  }

  async deployTeam(teamId: string, input: Record<string, unknown>): Promise<void> {
    try {
      const response = await fetch('/api/teams/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teamId, input }),
      });

      if (!response.ok) {
        throw new Error('Deployment failed');
      }

      const result = await response.json();
      this.messageService.info(`Team deployed: ${result.executionId}`);

      // Poll for updates
      this.pollExecution(result.executionId);
    } catch (error) {
      this.messageService.error(`Failed to deploy team: ${error}`);
      throw error;
    }
  }

  async cancelExecution(executionId: string): Promise<void> {
    try {
      await fetch(`/api/executions/${executionId}`, { method: 'DELETE' });
      this.executions = this.executions.filter(e => e.id !== executionId);
      this.messageService.info('Execution cancelled');
    } catch (error) {
      this.messageService.error('Failed to cancel execution');
    }
  }

  private async pollExecution(executionId: string): Promise<void> {
    const poll = async () => {
      try {
        const response = await fetch(`/api/executions/${executionId}`);
        const execution: TeamExecutionState = await response.json();

        // Update execution in list
        const index = this.executions.findIndex(e => e.id === executionId);
        if (index >= 0) {
          this.executions[index] = execution;
        } else {
          this.executions.push(execution);
        }

        // Continue polling if still running
        if (execution.status === 'running' || execution.status === 'pending') {
          setTimeout(poll, 1000);
        }
      } catch (error) {
        console.error('Polling error:', error);
      }
    };

    poll();
  }

  createWidget(): ReactWidget {
    return TeamDeploymentWidget.create({
      teams: this.teams,
      executions: this.executions,
      onDeployTeam: (teamId, input) => this.deployTeam(teamId, input),
      onCancelExecution: (id) => this.cancelExecution(id),
      onLoadTeams: () => this.loadTeams(),
    });
  }
}
