/**
 * si-asset-generator - Preview Panel Component
 *
 * Displays generation results and previews.
 */

import * as React from 'react';
import { AssetWorkflow, GenerationStatus } from '../common';

interface PreviewPanelProps {
  workflow: AssetWorkflow;
  generation: GenerationStatus;
}

export const PreviewPanel: React.FC<PreviewPanelProps> = ({
  workflow,
  generation,
}) => {
  const [selectedResult, setSelectedResult] = React.useState(0);

  // Mock generated results for display
  const mockResults = [
    {
      id: '1',
      preview: 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSIjM2I4MmY2Ii8+PHRleHQgeD0iNTAlIiB5PSI1MCUiIGZvbnQtc2l6ZT0iMjAiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGR5PSIuM2VtIiBmaWxsPSJ3aGl0ZSI+UHJldmlldzwvdGV4dD48L3N2Zz4=',
      name: `result_1.png`,
      size: '512x512',
    },
    {
      id: '2',
      preview: 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSIjMTBiOTgxIi8+PHRleHQgeD0iNTAlIiB5PSI1MCUiIGZvbnQtc2l6ZT0iMjAiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGR5PSIuM2VtIiBmaWxsPSJ3aGl0ZSI+VmFyaWF0aW9uIDI8L3RleHQ+PC9zdmc+',
      name: `result_2.png`,
      size: '512x512',
    },
  ];

  const results = generation.results || mockResults;
  const currentResult = results[selectedResult] || results[0];

  return (
    <div className="si-preview-content">
      {/* Generation Status */}
      {generation.generating && (
        <div className="si-preview-generating">
          <div className="si-preview-spinner">
            <i className="fa fa-circle-notch fa-spin" />
          </div>
          <div className="si-preview-progress">
            <div className="si-preview-progress-bar">
              <div
                className="si-preview-progress-fill"
                style={{ width: `${generation.progress}%` }}
              />
            </div>
            <p className="si-preview-progress-text">{generation.message}</p>
          </div>
        </div>
      )}

      {/* Main Preview */}
      <div className="si-preview-main">
        <div className="si-preview-image-container">
          {currentResult?.preview ? (
            <img src={currentResult.preview} alt={currentResult.name} />
          ) : (
            <div className="si-preview-placeholder">
              <i className="fa fa-image" />
              <p>No preview available</p>
            </div>
          )}
        </div>

        {/* Result Info */}
        {currentResult && (
          <div className="si-preview-info">
            <h4>{currentResult.name}</h4>
            <p>{currentResult.size}</p>
          </div>
        )}
      </div>

      {/* Result Thumbnails */}
      {results.length > 1 && (
        <div className="si-preview-thumbnails">
          {results.map((result, idx) => (
            <button
              key={result.id}
              className={`si-preview-thumbnail ${selectedResult === idx ? 'active' : ''}`}
              onClick={() => setSelectedResult(idx)}
            >
              <img src={result.preview} alt={result.name} />
            </button>
          ))}
        </div>
      )}

      {/* Actions */}
      <div className="si-preview-actions">
        <button className="si-preview-btn" title="Download">
          <i className="fa fa-download" />
          <span>Download</span>
        </button>
        <button className="si-preview-btn" title="Add to Godot">
          <i className="fa fa-cube" />
          <span>Add to Godot</span>
        </button>
        <button className="si-preview-btn" title="Save to Project">
          <i className="fa fa-folder-open" />
          <span>Save to Project</span>
        </button>
        <button className="si-preview-btn" title="Copy to Clipboard">
          <i className="fa fa-copy" />
          <span>Copy</span>
        </button>
      </div>

      {/* Workflow Summary */}
      <div className="si-preview-workflow">
        <h4>Workflow Summary</h4>
        <div className="si-preview-workflow-stats">
          <div className="si-preview-stat">
            <i className="fa fa-cubes" />
            <span>{workflow.nodes.length} nodes</span>
          </div>
          <div className="si-preview-stat">
            <i className="fa fa-project-diagram" />
            <span>{workflow.connections.length} connections</span>
          </div>
          <div className="si-preview-stat">
            <i className="fa fa-tag" />
            <span>{workflow.assetType}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
