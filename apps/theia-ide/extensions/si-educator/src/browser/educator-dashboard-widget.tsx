/**
 * Educator Dashboard Widget - Main Dashboard Component
 *
 * Provides the primary educator interface including:
 * - Class overview with health metrics
 * - Intervention alerts
 * - Student activity feed
 * - Quick action buttons
 * - Analytics widgets
 */

import * as React from 'react';
import { injectable, inject, postConstruct } from 'inversify';
import { Message, Widget } from '@theia/core/lib/browser/widgets/widget';
import { ReactWidget } from '@theia/core/lib/browser/widgets/react-widget';
import { EducatorDataService } from './educator-data-service';

/**
 * Student status enum
 */
export enum StudentStatus {
    Active = 'active',
    Working = 'working',
    Stuck = 'stuck',
    Disengaged = 'disengaged',
    OffPace = 'off-pace'
}

/**
 * Intervention severity levels
 */
export enum InterventionSeverity {
    Critical = 'critical',
    Warning = 'warning',
    Opportunity = 'opportunity'
}

/**
 * Student data interface
 */
export interface Student {
    id: string;
    name: string;
    status: StudentStatus;
    progress: number;
    currentActivity: string;
    timeActive: number;
    needsHelp: boolean;
}

/**
 * Class health metrics
 */
export interface ClassHealth {
    engagement: number;
    onTrack: number;
    needsHelp: number;
    struggling: number;
    trend: {
        engagement: 'up' | 'down' | 'stable';
        onTrack: 'up' | 'down' | 'stable';
    };
}

/**
 * Intervention alert
 */
export interface InterventionAlert {
    id: string;
    student: Student;
    severity: InterventionSeverity;
    issue: string;
    suggestion: string;
    timestamp: Date;
}

/**
 * Activity feed entry
 */
export interface ActivityEntry {
    id: string;
    type: 'completion' | 'struggle' | 'sharing' | 'achievement' | 'announcement';
    student?: Student;
    message: string;
    timestamp: Date;
}

@injectable()
export class EducatorDashboardWidget extends ReactWidget {
    static readonly ID = 'educator-dashboard-widget';

    @inject(EducatorDataService)
    protected readonly dataService: EducatorDataService;

    protected classHealth: ClassHealth | null = null;
    protected students: Student[] = [];
    protected alerts: InterventionAlert[] = [];
    protected activities: ActivityEntry[] = [];

    @postConstruct()
    protected async init(): Promise<void> {
        this.id = EducatorDashboardWidget.ID;
        this.title.label = 'Educator Dashboard';
        this.title.caption = 'Classroom management and student monitoring';
        this.title.iconClass = 'fa fa-graduation-cap';

        // Load initial data
        await this.loadData();

        // Set up data refresh interval
        setInterval(() => this.refreshData(), 30000); // Refresh every 30 seconds
    }

    protected async loadData(): Promise<void> {
        try {
            this.classHealth = await this.dataService.getClassHealth();
            this.students = await this.dataService.getStudents();
            this.alerts = await this.dataService.getInterventionAlerts();
            this.activities = await this.dataService.getActivityFeed();
            this.update();
        } catch (error) {
            console.error('Failed to load educator dashboard data:', error);
        }
    }

    protected async refreshData(): Promise<void> {
        await this.loadData();
    }

    protected render(): React.ReactNode {
        if (!this.classHealth) {
            return <div className="educator-dashboard-loading">Loading dashboard...</div>;
        }

        return (
            <div className="educator-dashboard">
                {this.renderHeader()}
                {this.renderClassHealth()}
                {this.renderQuickActions()}
                <div className="dashboard-main-content">
                    {this.renderInterventionAlerts()}
                    {this.renderActivityFeed()}
                </div>
            </div>
        );
    }

    protected renderHeader(): React.ReactNode {
        return (
            <div className="dashboard-header">
                <div className="dashboard-title">
                    <h1>Educator Dashboard</h1>
                    <span className="class-info">
                        Period 3 - Introduction to Robotics • {this.students.length} Students
                    </span>
                </div>
                <div className="dashboard-controls">
                    <button className="btn-primary">🎥 Instruction Mode</button>
                    <button className="btn-secondary">📋 Distribute Assignment</button>
                    <button className="btn-secondary">⚙️ Settings</button>
                </div>
            </div>
        );
    }

    protected renderClassHealth(): React.ReactNode {
        if (!this.classHealth) return null;

        return (
            <div className="class-health-panel">
                <h2>Class Health</h2>
                <div className="health-metrics">
                    <div className="metric-card engagement">
                        <div className="metric-value">{this.classHealth.engagement}%</div>
                        <div className="metric-label">Engagement</div>
                        <div className={`metric-trend ${this.classHealth.trend.engagement}`}>
                            {this.getTrendIcon(this.classHealth.trend.engagement)} {this.classHealth.trend.engagement}
                        </div>
                    </div>
                    <div className="metric-card on-track">
                        <div className="metric-value">{this.classHealth.onTrack}</div>
                        <div className="metric-label">On Track</div>
                        <div className={`metric-trend ${this.classHealth.trend.onTrack}`}>
                            {this.getTrendIcon(this.classHealth.trend.onTrack)} {this.classHealth.trend.onTrack}
                        </div>
                    </div>
                    <div className="metric-card needs-help">
                        <div className="metric-value">{this.classHealth.needsHelp}</div>
                        <div className="metric-label">Needs Help</div>
                    </div>
                    <div className="metric-card struggling">
                        <div className="metric-value">{this.classHealth.struggling}</div>
                        <div className="metric-label">Struggling</div>
                    </div>
                </div>
            </div>
        );
    }

    protected renderQuickActions(): React.ReactNode {
        return (
            <div className="quick-actions-toolbar">
                <button className="quick-action-btn">🎥 Start Instruction Mode</button>
                <button className="quick-action-btn">📋 Distribute Assignment</button>
                <button className="quick-action-btn">👥 Create Groups</button>
                <button className="quick-action-btn">💾 Save All Work</button>
                <button className="quick-action-btn">🔒 Lock All Screens</button>
            </div>
        );
    }

    protected renderInterventionAlerts(): React.ReactNode {
        const criticalAlerts = this.alerts.filter(a => a.severity === InterventionSeverity.Critical);
        const warningAlerts = this.alerts.filter(a => a.severity === InterventionSeverity.Warning);
        const opportunityAlerts = this.alerts.filter(a => a.severity === InterventionSeverity.Opportunity);

        return (
            <div className="intervention-alerts">
                <h2>Intervention Alerts</h2>

                {criticalAlerts.length > 0 && (
                    <div className="alert-section critical">
                        <h3>🔴 CRITICAL ({criticalAlerts.length})</h3>
                        {criticalAlerts.map(alert => this.renderAlert(alert))}
                    </div>
                )}

                {warningAlerts.length > 0 && (
                    <div className="alert-section warning">
                        <h3>🟡 WARNING ({warningAlerts.length})</h3>
                        {warningAlerts.map(alert => this.renderAlert(alert))}
                    </div>
                )}

                {opportunityAlerts.length > 0 && (
                    <div className="alert-section opportunity">
                        <h3>🟢 OPPORTUNITY ({opportunityAlerts.length})</h3>
                        {opportunityAlerts.map(alert => this.renderAlert(alert))}
                    </div>
                )}
            </div>
        );
    }

    protected renderAlert(alert: InterventionAlert): React.ReactNode {
        return (
            <div key={alert.id} className={`alert-item ${alert.severity}`}>
                <div className="alert-header">
                    <span className="student-name">{alert.student.name}</span>
                    <span className="alert-time">{this.formatTime(alert.timestamp)}</span>
                </div>
                <div className="alert-issue">{alert.issue}</div>
                <div className="alert-suggestion">{alert.suggestion}</div>
                <div className="alert-actions">
                    <button className="btn-small">View Work</button>
                    <button className="btn-small primary">Intervene</button>
                </div>
            </div>
        );
    }

    protected renderActivityFeed(): React.ReactNode {
        return (
            <div className="activity-feed">
                <h2>Class Activity Feed</h2>
                <div className="activity-filter">
                    <button className="filter-btn active">Live</button>
                    <button className="filter-btn">Today</button>
                    <button className="filter-btn">This Week</button>
                    <button className="filter-btn">All Time</button>
                </div>
                <div className="activity-list">
                    {this.activities.map(activity => this.renderActivity(activity))}
                </div>
            </div>
        );
    }

    protected renderActivity(activity: ActivityEntry): React.ReactNode {
        const icon = this.getActivityIcon(activity.type);
        return (
            <div key={activity.id} className={`activity-item ${activity.type}`}>
                <span className="activity-icon">{icon}</span>
                <span className="activity-message">{activity.message}</span>
                <span className="activity-time">{this.formatTime(activity.timestamp)}</span>
            </div>
        );
    }

    protected getTrendIcon(trend: string): string {
        switch (trend) {
            case 'up': return '↑';
            case 'down': return '↓';
            default: return '→';
        }
    }

    protected getActivityIcon(type: string): string {
        switch (type) {
            case 'completion': return '⭐';
            case 'struggle': return '⚠️';
            case 'sharing': return '📤';
            case 'achievement': return '🏆';
            case 'announcement': return '📢';
            default: return '•';
        }
    }

    protected formatTime(timestamp: Date): string {
        const now = new Date();
        const diff = now.getTime() - timestamp.getTime();
        const minutes = Math.floor(diff / 60000);

        if (minutes < 1) return 'Just now';
        if (minutes < 60) return `${minutes}m ago`;
        const hours = Math.floor(minutes / 60);
        if (hours < 24) return `${hours}h ago`;
        const days = Math.floor(hours / 24);
        return `${days}d ago`;
    }
}

/**
 * Props for the EducatorDashboard component
 */
interface EducatorDashboardProps {
    classHealth: ClassHealth;
    students: Student[];
    alerts: InterventionAlert[];
    activities: ActivityEntry[];
    onRefresh: () => void;
}

/**
 * Main EducatorDashboard React component
 */
const EducatorDashboard: React.FC<EducatorDashboardProps> = ({
    classHealth,
    students,
    alerts,
    activities,
    onRefresh
}) => {
    return (
        <div className="educator-dashboard-container">
            {/* Header */}
            <div className="dashboard-header">
                <div className="dashboard-title">
                    <h1>Educator Dashboard</h1>
                    <span className="class-info">
                        Period 3 - Introduction to Robotics • {students.length} Students
                    </span>
                </div>
                <div className="dashboard-controls">
                    <button className="btn-primary">🎥 Instruction Mode</button>
                    <button className="btn-secondary" onClick={onRefresh}>🔄 Refresh</button>
                    <button className="btn-secondary">⚙️ Settings</button>
                </div>
            </div>

            {/* Class Health */}
            <div className="class-health-panel">
                <h2>Class Health</h2>
                <div className="health-metrics">
                    <MetricCard
                        label="Engagement"
                        value={`${classHealth.engagement}%`}
                        trend={classHealth.trend.engagement}
                        type="engagement"
                    />
                    <MetricCard
                        label="On Track"
                        value={classHealth.onTrack.toString()}
                        trend={classHealth.trend.onTrack}
                        type="on-track"
                    />
                    <MetricCard
                        label="Needs Help"
                        value={classHealth.needsHelp.toString()}
                        type="needs-help"
                    />
                    <MetricCard
                        label="Struggling"
                        value={classHealth.struggling.toString()}
                        type="struggling"
                    />
                </div>
            </div>

            {/* Quick Actions */}
            <div className="quick-actions-toolbar">
                <button className="quick-action-btn">🎥 Start Instruction Mode</button>
                <button className="quick-action-btn">📋 Distribute Assignment</button>
                <button className="quick-action-btn">👥 Create Groups</button>
                <button className="quick-action-btn">💾 Save All Work</button>
                <button className="quick-action-btn">🔒 Lock All Screens</button>
            </div>

            {/* Main Content */}
            <div className="dashboard-main-content">
                <InterventionAlerts alerts={alerts} />
                <ActivityFeed activities={activities} />
            </div>
        </div>
    );
};

/**
 * Metric card component
 */
interface MetricCardProps {
    label: string;
    value: string;
    trend?: string;
    type: string;
}

const MetricCard: React.FC<MetricCardProps> = ({ label, value, trend, type }) => {
    return (
        <div className={`metric-card ${type}`}>
            <div className="metric-value">{value}</div>
            <div className="metric-label">{label}</div>
            {trend && (
                <div className={`metric-trend ${trend}`}>
                    {trend === 'up' && '↑'}
                    {trend === 'down' && '↓'}
                    {trend === 'stable' && '→'}
                    {trend}
                </div>
            )}
        </div>
    );
};

/**
 * Intervention alerts component
 */
interface InterventionAlertsProps {
    alerts: InterventionAlert[];
}

const InterventionAlerts: React.FC<InterventionAlertsProps> = ({ alerts }) => {
    const criticalAlerts = alerts.filter(a => a.severity === InterventionSeverity.Critical);
    const warningAlerts = alerts.filter(a => a.severity === InterventionSeverity.Warning);
    const opportunityAlerts = alerts.filter(a => a.severity === InterventionSeverity.Opportunity);

    return (
        <div className="intervention-alerts">
            <h2>Intervention Alerts</h2>

            {criticalAlerts.length > 0 && (
                <AlertSection
                    title="CRITICAL"
                    icon="🔴"
                    alerts={criticalAlerts}
                    severity="critical"
                />
            )}

            {warningAlerts.length > 0 && (
                <AlertSection
                    title="WARNING"
                    icon="🟡"
                    alerts={warningAlerts}
                    severity="warning"
                />
            )}

            {opportunityAlerts.length > 0 && (
                <AlertSection
                    title="OPPORTUNITY"
                    icon="🟢"
                    alerts={opportunityAlerts}
                    severity="opportunity"
                />
            )}
        </div>
    );
};

/**
 * Alert section component
 */
interface AlertSectionProps {
    title: string;
    icon: string;
    alerts: InterventionAlert[];
    severity: InterventionSeverity;
}

const AlertSection: React.FC<AlertSectionProps> = ({ title, icon, alerts, severity }) => {
    return (
        <div className={`alert-section ${severity}`}>
            <h3>{icon} {title} ({alerts.length})</h3>
            {alerts.map(alert => (
                <div key={alert.id} className={`alert-item ${severity}`}>
                    <div className="alert-header">
                        <span className="student-name">{alert.student.name}</span>
                        <span className="alert-time">{formatTime(alert.timestamp)}</span>
                    </div>
                    <div className="alert-issue">{alert.issue}</div>
                    <div className="alert-suggestion">{alert.suggestion}</div>
                    <div className="alert-actions">
                        <button className="btn-small">View Work</button>
                        <button className="btn-small primary">Intervene</button>
                    </div>
                </div>
            ))}
        </div>
    );
};

/**
 * Activity feed component
 */
interface ActivityFeedProps {
    activities: ActivityEntry[];
}

const ActivityFeed: React.FC<ActivityFeedProps> = ({ activities }) => {
    return (
        <div className="activity-feed">
            <h2>Class Activity Feed</h2>
            <div className="activity-filter">
                <button className="filter-btn active">Live</button>
                <button className="filter-btn">Today</button>
                <button className="filter-btn">This Week</button>
                <button className="filter-btn">All Time</button>
            </div>
            <div className="activity-list">
                {activities.map(activity => (
                    <div key={activity.id} className={`activity-item ${activity.type}`}>
                        <span className="activity-icon">{getActivityIcon(activity.type)}</span>
                        <span className="activity-message">{activity.message}</span>
                        <span className="activity-time">{formatTime(activity.timestamp)}</span>
                    </div>
                ))}
            </div>
        </div>
    );
};

/**
 * Helper functions
 */
function getActivityIcon(type: string): string {
    switch (type) {
        case 'completion': return '⭐';
        case 'struggle': return '⚠️';
        case 'sharing': return '📤';
        case 'achievement': return '🏆';
        case 'announcement': return '📢';
        default: return '•';
    }
}

function formatTime(timestamp: Date): string {
    const now = new Date();
    const diff = now.getTime() - timestamp.getTime();
    const minutes = Math.floor(diff / 60000);

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
}
