/**
 * StudyLoG.AI - Cost Analytics Frontend Service
 *
 * Frontend service that handles cost analytics data fetching,
 * real-time updates, and communication with the backend.
 */

import { injectable, inject } from '@theia/core/shared/inversify';
import { MessageService } from '@theia/core';
import { EventEmitter } from '@theia/core/lib/common/event';
import {
  CostDashboard,
  CostAnalyticsQuery,
  TimeRange,
  TimeSeriesGranularity,
  DateRange,
  CostRecord,
  CostAlert,
  AIProvider,
  DecisionType,
  getDateRangeFromPreset,
} from '../common';

// ============================================================================
// Backend API Interface
// ============================================================================

export interface CostAnalyticsBackendAPI {
  // Dashboard data
  getDashboard(query: CostAnalyticsQuery): Promise<CostDashboard>;

  // Cost records
  getCostRecords(query: CostAnalyticsQuery): Promise<CostRecord[]>;
  addCostRecord(record: Omit<CostRecord, 'id'>): Promise<void>;

  // Recommendations
  getRecommendations(): Promise<CostDashboard['recommendations']>;
  dismissRecommendation(id: string): Promise<void>;
  implementRecommendation(id: string): Promise<void>;

  // Alerts
  getAlerts(): Promise<CostAlert[]>;
  acknowledgeAlert(id: string): Promise<void>;
  dismissAlert(id: string): Promise<void>;

  // Settings
  getSettings(): Promise<any>;
  updateSettings(settings: any): Promise<void>;

  // Export
  exportReport(query: CostAnalyticsQuery, format: 'csv' | 'json' | 'pdf'): Promise<Blob>;
}

// ============================================================================
// Frontend Service
// ============================================================================

@injectable()
export class CostAnalyticsFrontendService implements CostAnalyticsBackendAPI {
  @inject(MessageService)
  protected readonly messageService!: MessageService;

  private readonly apiBaseUrl: string;
  private wsConnection: WebSocket | null = null;

  // Event emitters for real-time updates
  private readonly onCostRecordDidAdd = new EventEmitter<CostRecord>();
  private readonly onDashboardDidUpdate = new EventEmitter<CostDashboard>();
  private readonly onAlertDidTrigger = new EventEmitter<CostAlert>();
  private readonly onRecommendationDidGenerate = new EventEmitter<CostDashboard['recommendations'][0]>();

  /**
   * Event fired when a cost record is added
   */
  readonly onCostRecordAdd = this.onCostRecordDidAdd.event;

  /**
   * Event fired when dashboard data is updated
   */
  readonly onDashboardUpdate = this.onDashboardDidUpdate.event;

  /**
   * Event fired when an alert is triggered
   */
  readonly onAlertTrigger = this.onAlertDidTrigger.event;

  /**
   * Event fired when a recommendation is generated
   */
  readonly onRecommendationGenerate = this.onRecommendationDidGenerate.event;

  constructor() {
    this.apiBaseUrl = '/api/v1/cost-analytics';
    this.initializeWebSocket();
  }

  // ============================================================================
  // Dashboard Data
  // ============================================================================

  async getDashboard(query: CostAnalyticsQuery): Promise<CostDashboard> {
    const response = await fetch(`${this.apiBaseUrl}/dashboard?${this.buildQueryString(query)}`);
    if (!response.ok) {
      throw new Error(`Failed to get dashboard: ${response.statusText}`);
    }
    return response.json();
  }

  /**
   * Quick method to get dashboard for a time range
   */
  async getDashboardForRange(
    timeRange: TimeRange,
    granularity?: TimeSeriesGranularity
  ): Promise<CostDashboard> {
    const dateRange = getDateRangeFromPreset(timeRange);
    return this.getDashboard({
      dateRange,
      granularity,
      includeTimeSeries: true,
      includeRecommendations: true,
    });
  }

  // ============================================================================
  // Cost Records
  // ============================================================================

  async getCostRecords(query: CostAnalyticsQuery): Promise<CostRecord[]> {
    const response = await fetch(`${this.apiBaseUrl}/records?${this.buildQueryString(query)}`);
    if (!response.ok) {
      throw new Error(`Failed to get cost records: ${response.statusText}`);
    }
    return response.json();
  }

  async addCostRecord(record: Omit<CostRecord, 'id'>): Promise<void> {
    const response = await fetch(`${this.apiBaseUrl}/records`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(record),
    });
    if (!response.ok) {
      throw new Error(`Failed to add cost record: ${response.statusText}`);
    }
  }

  // ============================================================================
  // Recommendations
  // ============================================================================

  async getRecommendations(): Promise<CostDashboard['recommendations']> {
    const response = await fetch(`${this.apiBaseUrl}/recommendations`);
    if (!response.ok) {
      throw new Error(`Failed to get recommendations: ${response.statusText}`);
    }
    return response.json();
  }

  async dismissRecommendation(id: string): Promise<void> {
    const response = await fetch(`${this.apiBaseUrl}/recommendations/${id}/dismiss`, {
      method: 'POST',
    });
    if (!response.ok) {
      throw new Error(`Failed to dismiss recommendation: ${response.statusText}`);
    }
  }

  async implementRecommendation(id: string): Promise<void> {
    const response = await fetch(`${this.apiBaseUrl}/recommendations/${id}/implement`, {
      method: 'POST',
    });
    if (!response.ok) {
      throw new Error(`Failed to implement recommendation: ${response.statusText}`);
    }
  }

  // ============================================================================
  // Alerts
  // ============================================================================

  async getAlerts(): Promise<CostAlert[]> {
    const response = await fetch(`${this.apiBaseUrl}/alerts`);
    if (!response.ok) {
      throw new Error(`Failed to get alerts: ${response.statusText}`);
    }
    return response.json();
  }

  async acknowledgeAlert(id: string): Promise<void> {
    const response = await fetch(`${this.apiBaseUrl}/alerts/${id}/acknowledge`, {
      method: 'POST',
    });
    if (!response.ok) {
      throw new Error(`Failed to acknowledge alert: ${response.statusText}`);
    }
  }

  async dismissAlert(id: string): Promise<void> {
    const response = await fetch(`${this.apiBaseUrl}/alerts/${id}`, {
      method: 'DELETE',
    });
    if (!response.ok) {
      throw new Error(`Failed to dismiss alert: ${response.statusText}`);
    }
  }

  // ============================================================================
  // Settings
  // ============================================================================

  async getSettings(): Promise<any> {
    const response = await fetch(`${this.apiBaseUrl}/settings`);
    if (!response.ok) {
      throw new Error(`Failed to get settings: ${response.statusText}`);
    }
    return response.json();
  }

  async updateSettings(settings: any): Promise<void> {
    const response = await fetch(`${this.apiBaseUrl}/settings`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
    });
    if (!response.ok) {
      throw new Error(`Failed to update settings: ${response.statusText}`);
    }
  }

  // ============================================================================
  // Export
  // ============================================================================

  async exportReport(
    query: CostAnalyticsQuery,
    format: 'csv' | 'json' | 'pdf'
  ): Promise<Blob> {
    const response = await fetch(
      `${this.apiBaseUrl}/export/${format}?${this.buildQueryString(query)}`
    );
    if (!response.ok) {
      throw new Error(`Failed to export report: ${response.statusText}`);
    }
    return response.blob();
  }

  // ============================================================================
  // WebSocket for Real-time Updates
  // ============================================================================

  private initializeWebSocket(): void {
    try {
      const wsUrl = this.apiBaseUrl.replace(/^http/, 'ws') + '/ws';
      this.wsConnection = new WebSocket(wsUrl);

      this.wsConnection.onopen = () => {
        console.log('[Cost Analytics] WebSocket connected');
      };

      this.wsConnection.onmessage = (event) => {
        this.handleWebSocketMessage(event.data);
      };

      this.wsConnection.onerror = (error) => {
        console.error('[Cost Analytics] WebSocket error:', error);
      };

      this.wsConnection.onclose = () => {
        console.log('[Cost Analytics] WebSocket closed, reconnecting...');
        setTimeout(() => this.initializeWebSocket(), 5000);
      };
    } catch (error) {
      console.error('[Cost Analytics] Failed to initialize WebSocket:', error);
    }
  }

  private handleWebSocketMessage(data: string): void {
    try {
      const message = JSON.parse(data);

      switch (message.type) {
        case 'cost_record.added':
          this.onCostRecordDidAdd.fire(message.data);
          break;

        case 'dashboard.updated':
          this.onDashboardDidUpdate.fire(message.data);
          break;

        case 'alert.triggered':
          this.onAlertDidTrigger.fire(message.data);
          break;

        case 'recommendation.generated':
          this.onRecommendationDidGenerate.fire(message.data);
          break;

        default:
          console.warn('[Cost Analytics] Unknown WebSocket message type:', message.type);
      }
    } catch (error) {
      console.error('[Cost Analytics] Failed to parse WebSocket message:', error);
    }
  }

  // ============================================================================
  // Helper Methods
  // ============================================================================

  private buildQueryString(query: CostAnalyticsQuery): string {
    const params = new URLSearchParams();

    params.append('start', query.dateRange.start.toString());
    params.append('end', query.dateRange.end.toString());

    if (query.granularity) {
      params.append('granularity', query.granularity);
    }

    if (query.providers && query.providers.length > 0) {
      params.append('providers', query.providers.join(','));
    }

    if (query.decisionTypes && query.decisionTypes.length > 0) {
      params.append('decisionTypes', query.decisionTypes.join(','));
    }

    return params.toString();
  }

  // ============================================================================
  // Cleanup
  // ============================================================================

  dispose(): void {
    if (this.wsConnection) {
      this.wsConnection.close();
      this.wsConnection = null;
    }
  }
}
