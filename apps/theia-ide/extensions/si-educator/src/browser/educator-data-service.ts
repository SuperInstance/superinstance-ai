/**
 * Educator Data Service
 *
 * Provides data access and management for educator dashboard features including:
 * - Class health metrics
 * - Student progress tracking
 * - Intervention alerts
 * - Activity feed management
 * - Analytics data
 */

import { injectable, inject } from 'inversify';
import { EventEmitter } from '@theia/core/lib/common/event';
import { EducatorApiService } from './educator-api-service';
import {
    Student,
    StudentStatus,
    ClassHealth,
    InterventionAlert,
    InterventionSeverity,
    ActivityEntry
} from './educator-dashboard-widget';

/**
 * Student progress details
 */
export interface StudentProgress {
    student: Student;
    skills: SkillProgress[];
    iterations: IterationArtifact[];
    insights: LearningInsights;
    creatureMemory: CreatureCompanionMemory;
}

/**
 * Skill progress tracking
 */
export interface SkillProgress {
    skill: string;
    currentLevel: number;
    targetLevel: number;
    progressPercentage: number;
    trajectory: 'on-track' | 'accelerated' | 'behind';
    evidence: string[];
}

/**
 * Iteration artifact for design thinking tracking
 */
export interface IterationArtifact {
    id: string;
    timestamp: Date;
    designState: any;
    result: any;
    studentReflection: string;
    aiAnalysis: string;
    learningEvidence: string[];
}

/**
 * Learning insights from AI analysis
 */
export interface LearningInsights {
    problemSolving: number;
    creativity: number;
    persistence: number;
    collaboration: number;
    recommendations: string[];
}

/**
 * Creature companion memory for personalized learning
 */
export interface CreatureCompanionMemory {
    name: string;
    memories: string[];
    learningPatterns: string[];
    suggestions: string[];
}

/**
 * Analytics data for reporting
 */
export interface AnalyticsData {
    engagement: EngagementMetric;
    progress: ProgressMetric;
    performance: PerformanceMetric;
    trends: TrendData;
}

/**
 * Engagement metrics
 */
export interface EngagementMetric {
    percentage: number;
    trend: 'up' | 'down' | 'stable';
    breakdown: {
        highly: number;
        moderately: number;
        minimal: number;
        none: number;
    };
}

/**
 * Progress metrics
 */
export interface ProgressMetric {
    averageCompletion: number;
    distribution: {
        ahead: number;
        onTrack: number;
        behind: number;
    };
    milestones: MilestoneAchievement[];
}

/**
 * Performance metrics
 */
export interface PerformanceMetric {
    averageScore: number;
    scoreDistribution: {
        excellent: number;
        proficient: number;
        developing: number;
        beginning: number;
    };
    growth: number;
}

/**
 * Trend data
 */
export interface TrendData {
    engagement: ('up' | 'down' | 'stable')[];
    progress: ('up' | 'down' | 'stable')[];
    performance: ('up' | 'down' | 'stable')[];
}

/**
 * Milestone achievement
 */
export interface MilestoneAchievement {
    milestone: string;
    students: number;
    percentage: number;
}

@injectable()
export class EducatorDataService {
    @inject(EducatorApiService)
    protected readonly apiService: EducatorApiService;

    protected readonly onDataUpdate = new EventEmitter<void>();

    /**
     * Get class health metrics
     */
    async getClassHealth(): Promise<ClassHealth> {
        try {
            const data = await this.apiService.getClassHealth();
            return {
                engagement: data.engagement,
                onTrack: data.onTrack,
                needsHelp: data.needsHelp,
                struggling: data.struggling,
                trend: data.trend
            };
        } catch (error) {
            console.error('Failed to fetch class health:', error);
            return this.getMockClassHealth();
        }
    }

    /**
     * Get all students
     */
    async getStudents(): Promise<Student[]> {
        try {
            const data = await this.apiService.getStudents();
            return data.map(s => ({
                id: s.id,
                name: s.name,
                status: s.status as StudentStatus,
                progress: s.progress,
                currentActivity: s.currentActivity,
                timeActive: s.timeActive,
                needsHelp: s.needsHelp
            }));
        } catch (error) {
            console.error('Failed to fetch students:', error);
            return this.getMockStudents();
        }
    }

    /**
     * Get intervention alerts
     */
    async getInterventionAlerts(): Promise<InterventionAlert[]> {
        try {
            const data = await this.apiService.getInterventionAlerts();
            return data.map(a => ({
                id: a.id,
                student: a.student as Student,
                severity: a.severity as InterventionSeverity,
                issue: a.issue,
                suggestion: a.suggestion,
                timestamp: new Date(a.timestamp)
            }));
        } catch (error) {
            console.error('Failed to fetch intervention alerts:', error);
            return this.getMockAlerts();
        }
    }

    /**
     * Get activity feed
     */
    async getActivityFeed(): Promise<ActivityEntry[]> {
        try {
            const data = await this.apiService.getActivityFeed();
            return data.map(a => ({
                id: a.id,
                type: a.type,
                student: a.student as Student,
                message: a.message,
                timestamp: new Date(a.timestamp)
            }));
        } catch (error) {
            console.error('Failed to fetch activity feed:', error);
            return this.getMockActivities();
        }
    }

    /**
     * Get student progress details
     */
    async getStudentProgress(studentId: string): Promise<StudentProgress> {
        try {
            const data = await this.apiService.getStudentProgress(studentId);
            return {
                student: data.student as Student,
                skills: data.skills,
                iterations: data.iterations,
                insights: data.insights,
                creatureMemory: data.creatureMemory
            };
        } catch (error) {
            console.error(`Failed to fetch progress for student ${studentId}:`, error);
            return this.getMockStudentProgress(studentId);
        }
    }

    /**
     * Get analytics data
     */
    async getAnalytics(timeframe: string = 'week'): Promise<AnalyticsData> {
        try {
            const data = await this.apiService.getAnalytics(timeframe);
            return data as AnalyticsData;
        } catch (error) {
            console.error('Failed to fetch analytics:', error);
            return this.getMockAnalytics();
        }
    }

    /**
     * Trigger intervention for student
     */
    async triggerIntervention(alertId: string, interventionType: string): Promise<boolean> {
        try {
            await this.apiService.triggerIntervention(alertId, interventionType);
            return true;
        } catch (error) {
            console.error('Failed to trigger intervention:', error);
            return false;
        }
    }

    /**
     * Send message to student
     */
    async sendStudentMessage(studentId: string, message: string): Promise<boolean> {
        try {
            await this.apiService.sendStudentMessage(studentId, message);
            return true;
        } catch (error) {
            console.error('Failed to send message:', error);
            return false;
        }
    }

    /**
     * Get data update event
     */
    get onDataUpdated() {
        return this.onDataUpdate.event;
    }

    // Mock data methods for development/testing

    protected getMockClassHealth(): ClassHealth {
        return {
            engagement: 92,
            onTrack: 19,
            needsHelp: 8,
            struggling: 3,
            trend: {
                engagement: 'up',
                onTrack: 'up'
            }
        };
    }

    protected getMockStudents(): Student[] {
        return [
            {
                id: '1',
                name: 'Jordan Kim',
                status: StudentStatus.Active,
                progress: 85,
                currentActivity: 'Line Follower Challenge',
                timeActive: 45,
                needsHelp: false
            },
            {
                id: '2',
                name: 'Sarah Martinez',
                status: StudentStatus.Working,
                progress: 72,
                currentActivity: 'Obstacle Avoidance',
                timeActive: 38,
                needsHelp: false
            },
            {
                id: '3',
                name: 'Marcus Thompson',
                status: StudentStatus.Stuck,
                progress: 45,
                currentActivity: 'Sensor Calibration',
                timeActive: 22,
                needsHelp: true
            },
            {
                id: '4',
                name: 'Emily Rodriguez',
                status: StudentStatus.Active,
                progress: 92,
                currentActivity: 'Maze Solver',
                timeActive: 50,
                needsHelp: false
            },
            {
                id: '5',
                name: 'Alex Park',
                status: StudentStatus.OffPace,
                progress: 60,
                currentActivity: 'Line Follower Challenge',
                timeActive: 30,
                needsHelp: false
            }
        ];
    }

    protected getMockAlerts(): InterventionAlert[] {
        const students = this.getMockStudents();
        return [
            {
                id: 'alert1',
                student: students[2], // Marcus
                severity: InterventionSeverity.Critical,
                issue: 'Stuck for 22 min on "Sensor Calibration"',
                suggestion: 'Provide guided walkthrough of threshold concepts',
                timestamp: new Date(Date.now() - 22 * 60000)
            },
            {
                id: 'alert2',
                student: students[1], // Sarah
                severity: InterventionSeverity.Warning,
                issue: '6 failed attempts on "Line Following"',
                suggestion: 'Review sensor placement strategies',
                timestamp: new Date(Date.now() - 15 * 60000)
            },
            {
                id: 'alert3',
                student: students[4], // Alex
                severity: InterventionSeverity.Warning,
                issue: 'Off pace, 2 days behind',
                suggestion: 'Offer catch-up session or simplified challenges',
                timestamp: new Date(Date.now() - 10 * 60000)
            },
            {
                id: 'alert4',
                student: students[3], // Emily
                severity: InterventionSeverity.Opportunity,
                issue: 'Ready for extension challenge',
                suggestion: 'Offer multi-sensor fusion project',
                timestamp: new Date(Date.now() - 5 * 60000)
            }
        ];
    }

    protected getMockActivities(): ActivityEntry[] {
        const students = this.getMockStudents();
        return [
            {
                id: 'act1',
                type: 'completion',
                student: students[0], // Jordan
                message: 'Jordan K. completed "Line Follower Challenge" ⭐',
                timestamp: new Date(Date.now() - 2 * 60000)
            },
            {
                id: 'act2',
                type: 'struggle',
                student: students[2], // Marcus
                message: '⚠️ Marcus T. struggling with "Sensor Calibration"',
                timestamp: new Date(Date.now() - 7 * 60000)
            },
            {
                id: 'act3',
                type: 'achievement',
                student: students[3], // Emily
                message: 'Emily R. earned "Creative Problem Solver" badge',
                timestamp: new Date(Date.now() - 12 * 60000)
            },
            {
                id: 'act4',
                type: 'announcement',
                message: '📢 Teacher: "Great work on the calibration challenge!"',
                timestamp: new Date(Date.now() - 17 * 60000)
            }
        ];
    }

    protected getMockStudentProgress(studentId: string): StudentProgress {
        return {
            student: this.getMockStudents().find(s => s.id === studentId)!,
            skills: [
                {
                    skill: 'Sensors',
                    currentLevel: 3,
                    targetLevel: 4,
                    progressPercentage: 85,
                    trajectory: 'on-track',
                    evidence: ['Completed distance sensor challenge', 'Calibrated ultrasonic sensor']
                },
                {
                    skill: 'Motors',
                    currentLevel: 4,
                    targetLevel: 4,
                    progressPercentage: 95,
                    trajectory: 'on-track',
                    evidence: ['Mastered PWM control', 'Implemented smooth acceleration']
                },
                {
                    skill: 'Logic',
                    currentLevel: 2,
                    targetLevel: 4,
                    progressPercentage: 60,
                    trajectory: 'behind',
                    evidence: ['Basic conditionals mastered', 'Struggling with complex logic']
                }
            ],
            iterations: [],
            insights: {
                problemSolving: 95,
                creativity: 75,
                persistence: 90,
                collaboration: 85,
                recommendations: ['Ready for multi-sensor fusion challenge', 'Consider leadership role in group project']
            },
            creatureMemory: {
                name: 'Sparky',
                memories: ['Jordan always tests sensor positions first', 'Prefers systematic approach'],
                learningPatterns: ['Learns best through experimentation', 'Strong systematic debugging'],
                suggestions: ['Provide open-ended challenges', 'Encourage peer mentoring']
            }
        };
    }

    protected getMockAnalytics(): AnalyticsData {
        return {
            engagement: {
                percentage: 92,
                trend: 'up',
                breakdown: {
                    highly: 20,
                    moderately: 7,
                    minimal: 3,
                    none: 0
                }
            },
            progress: {
                averageCompletion: 78,
                distribution: {
                    ahead: 5,
                    onTrack: 19,
                    behind: 6
                },
                milestones: [
                    { milestone: 'Sensor Basics', students: 28, percentage: 93 },
                    { milestone: 'Motor Control', students: 25, percentage: 83 },
                    { milestone: 'Logic Gates', students: 20, percentage: 67 }
                ]
            },
            performance: {
                averageScore: 85,
                scoreDistribution: {
                    excellent: 12,
                    proficient: 13,
                    developing: 4,
                    beginning: 1
                },
                growth: 12
            },
            trends: {
                engagement: ['up', 'up', 'stable', 'up', 'up'],
                progress: ['up', 'stable', 'up', 'up', 'up'],
                performance: ['up', 'up', 'stable', 'up', 'up']
            }
        };
    }
}
