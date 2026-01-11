/**
 * StudyLoG.AI - Export Report Component
 *
 * Report generation for progress data in PDF and JSON formats.
 * Includes preview, customization options, and export functionality.
 */

import * as React from 'react';
import {
  ExportFormat,
  ExportOptions,
  ExportSection,
  StudentProgress,
  ProgressReport,
  DateRange,
  getLevelFromXP,
} from '../../common';

// ============================================================================
// Types
// ============================================================================

interface ExportReportProps {
  progress: StudentProgress;
  onExport?: (format: ExportFormat, options: ExportOptions) => void;
}

interface ReportPreview {
  format: ExportFormat;
  sections: ExportSection[];
  dateRange?: DateRange;
  pageCount: number;
}

// ============================================================================
// Section Selector Component
// ============================================================================

interface SectionSelectorProps {
  sections: ExportSection[];
  selected: ExportSection[];
  onChange: (sections: ExportSection[]) => void;
}

const ALL_SECTIONS: ExportSection[] = [
  'summary',
  'skills',
  'achievements',
  'stage-progress',
  'rewards',
  'statistics',
  'predictions',
];

const SectionSelector: React.FC<SectionSelectorProps> = ({ sections, selected, onChange }) => {
  const sectionInfo: Record<ExportSection, { name: string; icon: string; description: string }> = {
    summary: { name: 'Summary', icon: 'fa-user', description: 'Overview and basic stats' },
    skills: { name: 'Skills', icon: 'fa-sitemap', description: 'Skill tree progress' },
    achievements: { name: 'Achievements', icon: 'fa-trophy', description: 'Unlocked achievements' },
    'stage-progress': { name: 'Stage Progress', icon: 'fa-map-signs', description: 'Learning stage completion' },
    rewards: { name: 'Rewards', icon: 'fa-gift', description: 'Reward history' },
    statistics: { name: 'Statistics', icon: 'fa-chart-bar', description: 'Detailed analytics' },
    predictions: { name: 'Predictions', icon: 'fa-crystal-ball', description: 'ML-based forecasts' },
  };

  const toggleSection = (section: ExportSection) => {
    if (selected.includes(section)) {
      onChange(selected.filter((s) => s !== section));
    } else {
      onChange([...selected, section]);
    }
  };

  const toggleAll = () => {
    if (selected.length === ALL_SECTIONS.length) {
      onChange([]);
    } else {
      onChange(ALL_SECTIONS);
    }
  };

  return (
    <div className="section-selector">
      <div className="selector-header">
        <h4>Report Sections</h4>
        <button className="toggle-all-btn" onClick={toggleAll}>
          {selected.length === ALL_SECTIONS.length ? 'Deselect All' : 'Select All'}
        </button>
      </div>
      <div className="sections-grid">
        {ALL_SECTIONS.map((section) => {
          const info = sectionInfo[section];
          const isSelected = selected.includes(section);
          return (
            <button
              key={section}
              className={`section-chip ${isSelected ? 'selected' : ''}`}
              onClick={() => toggleSection(section)}
            >
              <i className={`fa ${info.icon}`} />
              <div className="chip-content">
                <span className="chip-name">{info.name}</span>
                <span className="chip-description">{info.description}</span>
              </div>
              <div className="chip-check">
                {isSelected && <i className="fa fa-check" />}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

// ============================================================================
// Format Selector Component
// ============================================================================

interface FormatSelectorProps {
  formats: ExportFormat[];
  selected: ExportFormat;
  onChange: (format: ExportFormat) => void;
}

const FormatSelector: React.FC<FormatSelectorProps> = ({ formats, selected, onChange }) => {
  const formatInfo: Record<ExportFormat, { name: string; icon: string; description: string; color: string }> = {
    pdf: { name: 'PDF', icon: 'fa-file-pdf', description: 'Formatted document for sharing', color: '#ef4444' },
    json: { name: 'JSON', icon: 'fa-file-code', description: 'Raw data for developers', color: '#3b82f6' },
    csv: { name: 'CSV', icon: 'fa-file-csv', description: 'Spreadsheet compatible', color: '#22c55e' },
  };

  return (
    <div className="format-selector">
      <h4>Export Format</h4>
      <div className="formats-grid">
        {formats.map((format) => {
          const info = formatInfo[format];
          const isSelected = selected === format;
          return (
            <button
              key={format}
              className={`format-card ${isSelected ? 'selected' : ''}`}
              onClick={() => onChange(format)}
              style={{ borderColor: isSelected ? info.color : undefined }}
            >
              <div className="format-icon" style={{ backgroundColor: info.color }}>
                <i className={`fa ${info.icon}`} />
              </div>
              <span className="format-name">{info.name}</span>
              <span className="format-description">{info.description}</span>
              {isSelected && (
                <div className="format-check">
                  <i className="fa fa-check-circle" />
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

// ============================================================================
// Date Range Picker Component
// ============================================================================

interface DateRangePickerProps {
  range: DateRange;
  onChange: (range: DateRange) => void;
}

const DateRangePicker: React.FC<DateRangePickerProps> = ({ range, onChange }) => {
  const presets = [
    { label: 'Last 7 Days', days: 7 },
    { label: 'Last 30 Days', days: 30 },
    { label: 'Last 90 Days', days: 90 },
    { label: 'All Time', days: 3650 },
  ];

  const [customStart, setCustomStart] = React.useState('');
  const [customEnd, setCustomEnd] = React.useState('');

  const handlePreset = (days: number) => {
    const end = Date.now();
    const start = end - days * 24 * 60 * 60 * 1000;
    onChange({ start, end });
  };

  const handleCustom = () => {
    if (customStart && customEnd) {
      onChange({
        start: new Date(customStart).getTime(),
        end: new Date(customEnd).getTime(),
      });
    }
  };

  return (
    <div className="date-range-picker">
      <h4>Date Range</h4>
      <div className="preset-buttons">
        {presets.map((preset) => (
          <button
            key={preset.label}
            className="preset-btn"
            onClick={() => handlePreset(preset.days)}
          >
            {preset.label}
          </button>
        ))}
      </div>
      <div className="custom-range">
        <div className="custom-range-inputs">
          <div className="input-group">
            <label>From</label>
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
            />
          </div>
          <div className="input-group">
            <label>To</label>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
            />
          </div>
        </div>
        <button className="apply-custom-btn" onClick={handleCustom}>
          Apply Range
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// Report Preview Component
// ============================================================================

interface ReportPreviewProps {
  progress: StudentProgress;
  format: ExportFormat;
  sections: ExportSection[];
  dateRange?: DateRange;
}

const ReportPreviewPanel: React.FC<ReportPreviewProps> = ({ progress, format, sections, dateRange }) => {
  const level = getLevelFromXP(progress.totalXP);

  const renderPreview = () => {
    if (format === 'pdf') {
      return (
        <div className="pdf-preview">
          <div className="pdf-page">
            <div className="pdf-header">
              <h1>StudyLoG.AI Progress Report</h1>
              <div className="pdf-meta">
                <span>Generated: {new Date().toLocaleDateString()}</span>
                <span>Student: {progress.displayName}</span>
              </div>
            </div>

            {sections.includes('summary') && (
              <div className="pdf-section">
                <h2>Summary</h2>
                <div className="pdf-summary-grid">
                  <div className="pdf-summary-item">
                    <span className="label">Level</span>
                    <span className="value">{level}</span>
                  </div>
                  <div className="pdf-summary-item">
                    <span className="label">Total XP</span>
                    <span className="value">{progress.totalXP.toLocaleString()}</span>
                  </div>
                  <div className="pdf-summary-item">
                    <span className="label">Streak</span>
                    <span className="value">{progress.streakDays} days</span>
                  </div>
                </div>
              </div>
            )}

            {sections.includes('skills') && (
              <div className="pdf-section">
                <h2>Skills</h2>
                <p>{progress.skills.length} skills unlocked</p>
              </div>
            )}

            {sections.includes('achievements') && (
              <div className="pdf-section">
                <h2>Achievements</h2>
                <p>{progress.achievements.length} achievements unlocked</p>
              </div>
            )}

            {sections.includes('stage-progress') && (
              <div className="pdf-section">
                <h2>Stage Progress</h2>
                {progress.stageProgress.map((sp) => (
                  <div key={sp.stageId} className="pdf-stage-item">
                    <span>{sp.stageId}</span>
                    <div className="pdf-progress-bar">
                      <div className="pdf-progress-fill" style={{ width: `${sp.progress}%` }} />
                    </div>
                    <span>{sp.progress}%</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      );
    }

    if (format === 'json') {
      const previewData = {
        studentId: progress.userId,
        displayName: progress.displayName,
        level,
        totalXP: progress.totalXP,
        currentStage: progress.currentStage,
        ...(sections.includes('statistics') && { statistics: progress.statistics }),
        ...(sections.includes('stage-progress') && { stageProgress: progress.stageProgress }),
      };

      return (
        <div className="json-preview">
          <pre>{JSON.stringify(previewData, null, 2)}</pre>
        </div>
      );
    }

    if (format === 'csv') {
      return (
        <div className="csv-preview">
          <table>
            <thead>
              <tr>
                <th>Metric</th>
                <th>Value</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Level</td>
                <td>{level}</td>
              </tr>
              <tr>
                <td>Total XP</td>
                <td>{progress.totalXP}</td>
              </tr>
              <tr>
                <td>Streak Days</td>
                <td>{progress.streakDays}</td>
              </tr>
            </tbody>
          </table>
        </div>
      );
    }

    return null;
  };

  return (
    <div className="report-preview-panel">
      <div className="preview-header">
        <h4>Preview</h4>
        <span className="preview-format">{format.toUpperCase()}</span>
      </div>
      <div className="preview-content">{renderPreview()}</div>
    </div>
  );
};

// ============================================================================
// Export History Component
// ============================================================================

interface ExportHistoryProps {
  history: Array<{ id: string; format: ExportFormat; date: number; sections: ExportSection[] }>;
}

const ExportHistory: React.FC<ExportHistoryProps> = ({ history }) => {
  if (history.length === 0) {
    return (
      <div className="export-history-empty">
        <i className="fa fa-history" />
        <p>No export history</p>
        <span>Your exported reports will appear here</span>
      </div>
    );
  }

  return (
    <div className="export-history">
      <h4>Recent Exports</h4>
      <div className="history-list">
        {history.map((item) => (
          <div key={item.id} className="history-item">
            <div className="history-icon">
              <i
                className={`fa ${
                  item.format === 'pdf'
                    ? 'fa-file-pdf'
                    : item.format === 'json'
                    ? 'fa-file-code'
                    : 'fa-file-csv'
                }`}
              />
            </div>
            <div className="history-info">
              <span className="history-format">{item.format.toUpperCase()}</span>
              <span className="history-date">
                {new Date(item.date).toLocaleString()}
              </span>
            </div>
            <button className="history-download-btn">
              <i className="fa fa-download" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

// ============================================================================
// Export Options Component
// ============================================================================

interface ExportOptionsProps {
  options: ExportOptions;
  onChange: (options: ExportOptions) => void;
}

const ExportOptionsPanel: React.FC<ExportOptionsProps> = ({ options, onChange }) => {
  return (
    <div className="export-options-panel">
      <h4>Options</h4>
      <div className="options-list">
        <label className="option-item">
          <input
            type="checkbox"
            checked={options.anonymize}
            onChange={(e) => onChange({ ...options, anonymize: e.target.checked })}
          />
          <div className="option-content">
            <span className="option-label">Anonymize Data</span>
            <span className="option-description">
              Remove personally identifiable information
            </span>
          </div>
        </label>

        <label className="option-item">
          <input
            type="checkbox"
            checked={options.includeProviderBreakdown}
            onChange={(e) =>
              onChange({ ...options, includeProviderBreakdown: e.target.checked })
            }
          />
          <div className="option-content">
            <span className="option-label">Include Provider Breakdown</span>
            <span className="option-description">
              Show detailed statistics by provider
            </span>
          </div>
        </label>

        <label className="option-item">
          <input
            type="checkbox"
            checked={options.includeTimeSeries}
            onChange={(e) => onChange({ ...options, includeTimeSeries: e.target.checked })}
          />
          <div className="option-content">
            <span className="option-label">Include Time Series</span>
            <span className="option-description">
              Add historical data charts
            </span>
          </div>
        </label>

        <label className="option-item">
          <input
            type="checkbox"
            checked={options.includeRecommendations}
            onChange={(e) =>
              onChange({ ...options, includeRecommendations: e.target.checked })
            }
          />
          <div className="option-content">
            <span className="option-label">Include Recommendations</span>
            <span className="option-description">
              Add AI-generated improvement suggestions
            </span>
          </div>
        </label>
      </div>
    </div>
  );
};

// ============================================================================
// Main Export Report Component
// ============================================================================

export const ExportReportView: React.FC<ExportReportProps> = ({ progress, onExport }) => {
  const [selectedFormat, setSelectedFormat] = React.useState<ExportFormat>('pdf');
  const [selectedSections, setSelectedSections] = React.useState<ExportSection[]>([
    'summary',
    'skills',
    'achievements',
    'stage-progress',
  ]);
  const [dateRange, setDateRange] = React.useState<DateRange | undefined>();
  const [exportOptions, setExportOptions] = React.useState<ExportOptions>({
    format: 'pdf',
    sections: selectedSections,
    anonymize: false,
    includeProviderBreakdown: true,
    includeTimeSeries: true,
    includeRecommendations: true,
  });
  const [isExporting, setIsExporting] = React.useState(false);

  // Mock export history
  const [exportHistory, setExportHistory] = React.useState<
    Array<{ id: string; format: ExportFormat; date: number; sections: ExportSection[] }>
  >([]);

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const options: ExportOptions = {
        ...exportOptions,
        format: selectedFormat,
        sections: selectedSections,
        dateRange,
      };

      await onExport?.(selectedFormat, options);

      // Add to history
      setExportHistory([
        {
          id: `export-${Date.now()}`,
          format: selectedFormat,
          date: Date.now(),
          sections: selectedSections,
        },
        ...exportHistory,
      ]);
    } finally {
      setTimeout(() => setIsExporting(false), 1000);
    }
  };

  const canExport = selectedSections.length > 0;

  return (
    <div className="export-report-view">
      {/* Header */}
      <div className="export-header">
        <div className="header-left">
          <h2>Export Progress Report</h2>
          <p>Generate and download your learning progress report</p>
        </div>
        <div className="header-actions">
          <button
            className={`export-primary-btn ${isExporting ? 'exporting' : ''} ${
              !canExport ? 'disabled' : ''
            }`}
            onClick={handleExport}
            disabled={!canExport || isExporting}
          >
            {isExporting ? (
              <>
                <i className="fa fa-spinner fa-spin" />
                Generating...
              </>
            ) : (
              <>
                <i className="fa fa-download" />
                Export {selectedFormat.toUpperCase()}
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="export-content">
        {/* Left Column - Options */}
        <div className="export-options-column">
          {/* Format Selector */}
          <FormatSelector
            formats={['pdf', 'json', 'csv']}
            selected={selectedFormat}
            onChange={setSelectedFormat}
          />

          {/* Date Range Picker */}
          <DateRangePicker
            range={dateRange || { start: Date.now() - 30 * 24 * 60 * 60 * 1000, end: Date.now() }}
            onChange={setDateRange}
          />

          {/* Section Selector */}
          <SectionSelector
            sections={ALL_SECTIONS}
            selected={selectedSections}
            onChange={(sections) => {
              setSelectedSections(sections);
              setExportOptions({ ...exportOptions, sections });
            }}
          />

          {/* Export Options */}
          <ExportOptionsPanel options={exportOptions} onChange={setExportOptions} />

          {/* Export History */}
          <ExportHistory history={exportHistory} />
        </div>

        {/* Right Column - Preview */}
        <div className="export-preview-column">
          <ReportPreviewPanel
            progress={progress}
            format={selectedFormat}
            sections={selectedSections}
            dateRange={dateRange}
          />
        </div>
      </div>

      {/* Export Stats */}
      <div className="export-stats">
        <div className="stat-item">
          <i className="fa fa-file-alt" />
          <span>{selectedSections.length} sections selected</span>
        </div>
        <div className="stat-item">
          <i className="fa fa-clock" />
          <span>~{Math.ceil(selectedSections.length * 0.1)} min to generate</span>
        </div>
        <div className="stat-item">
          <i className="fa fa-database" />
          <span>~{selectedSections.length * 50} KB estimated size</span>
        </div>
      </div>
    </div>
  );
};

export default ExportReportView;
