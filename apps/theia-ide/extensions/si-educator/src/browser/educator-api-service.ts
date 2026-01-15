/**
 * Educator API Service
 *
 * Handles communication with backend services for educator features
 */

import { injectable } from 'inversify';

@injectable()
export class EducatorApiService {
    protected readonly baseUrl = '/api/educator';

    /**
     * Fetch class health metrics from backend
     */
    async getClassHealth(): Promise<any> {
        const response = await fetch(`${this.baseUrl}/class-health`);
        if (!response.ok) {
            throw new Error(`Failed to fetch class health: ${response.statusText}`);
        }
        return response.json();
    }

    /**
     * Fetch students from backend
     */
    async getStudents(): Promise<any[]> {
        const response = await fetch(`${this.baseUrl}/students`);
        if (!response.ok) {
            throw new Error(`Failed to fetch students: ${response.statusText}`);
        }
        return response.json();
    }

    /**
     * Fetch intervention alerts from backend
     */
    async getInterventionAlerts(): Promise<any[]> {
        const response = await fetch(`${this.baseUrl}/interventions`);
        if (!response.ok) {
            throw new Error(`Failed to fetch interventions: ${response.statusText}`);
        }
        return response.json();
    }

    /**
     * Fetch activity feed from backend
     */
    async getActivityFeed(): Promise<any[]> {
        const response = await fetch(`${this.baseUrl}/activities`);
        if (!response.ok) {
            throw new Error(`Failed to fetch activities: ${response.statusText}`);
        }
        return response.json();
    }

    /**
     * Fetch student progress details
     */
    async getStudentProgress(studentId: string): Promise<any> {
        const response = await fetch(`${this.baseUrl}/students/${studentId}/progress`);
        if (!response.ok) {
            throw new Error(`Failed to fetch student progress: ${response.statusText}`);
        }
        return response.json();
    }

    /**
     * Fetch analytics data
     */
    async getAnalytics(timeframe: string): Promise<any> {
        const response = await fetch(`${this.baseUrl}/analytics?timeframe=${timeframe}`);
        if (!response.ok) {
            throw new Error(`Failed to fetch analytics: ${response.statusText}`);
        }
        return response.json();
    }

    /**
     * Trigger intervention for a student
     */
    async triggerIntervention(alertId: string, interventionType: string): Promise<void> {
        const response = await fetch(`${this.baseUrl}/interventions/${alertId}/trigger`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ type: interventionType })
        });
        if (!response.ok) {
            throw new Error(`Failed to trigger intervention: ${response.statusText}`);
        }
    }

    /**
     * Send message to a student
     */
    async sendStudentMessage(studentId: string, message: string): Promise<void> {
        const response = await fetch(`${this.baseUrl}/students/${studentId}/message`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ message })
        });
        if (!response.ok) {
            throw new Error(`Failed to send message: ${response.statusText}`);
        }
    }

    /**
     * Enter instruction mode
     */
    async enterInstructionMode(config: any): Promise<void> {
        const response = await fetch(`${this.baseUrl}/instruction-mode`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(config)
        });
        if (!response.ok) {
            throw new Error(`Failed to enter instruction mode: ${response.statusText}`);
        }
    }

    /**
     * Exit instruction mode
     */
    async exitInstructionMode(): Promise<void> {
        const response = await fetch(`${this.baseUrl}/instruction-mode`, {
            method: 'DELETE'
        });
        if (!response.ok) {
            throw new Error(`Failed to exit instruction mode: ${response.statusText}`);
        }
    }

    /**
     * Create groups
     */
    async createGroups(config: any): Promise<void> {
        const response = await fetch(`${this.baseUrl}/groups`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(config)
        });
        if (!response.ok) {
            throw new Error(`Failed to create groups: ${response.statusText}`);
        }
    }

    /**
     * Distribute assignment to class
     */
    async distributeAssignment(assignmentId: string, options: any): Promise<void> {
        const response = await fetch(`${this.baseUrl}/assignments/${assignmentId}/distribute`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(options)
        });
        if (!response.ok) {
            throw new Error(`Failed to distribute assignment: ${response.statusText}`);
        }
    }

    /**
     * Generate assessment suggestions
     */
    async generateAssessment(studentId: string, workId: string): Promise<any> {
        const response = await fetch(`${this.baseUrl}/assessments/suggest`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ studentId, workId })
        });
        if (!response.ok) {
            throw new Error(`Failed to generate assessment: ${response.statusText}`);
        }
        return response.json();
    }

    /**
     * Export progress report
     */
    async exportProgressReport(studentId: string, format: 'pdf' | 'json'): Promise<Blob> {
        const response = await fetch(`${this.baseUrl}/students/${studentId}/report?format=${format}`);
        if (!response.ok) {
            throw new Error(`Failed to export report: ${response.statusText}`);
        }
        return response.blob();
    }
}
