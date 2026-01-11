/**
 * AttentionHeatmap Component
 *
 * Interactive heatmap visualization of attention weights in transformer models.
 * Shows which tokens attend to which other tokens.
 */

import React, { useState, useMemo, useCallback } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  Text,
  Dimensions,
  GestureResponderEvent,
} from 'react-native';
import { useTheme } from '../../styles/theme';
import { Card } from '../common/Card';

// Screen dimensions
const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Attention data structure
export interface AttentionData {
  tokens: string[];
  attentionWeights: number[][]; // [fromToken][toToken] -> weight
}

// Color scale type
export type ColorScale = 'blues' | 'reds' | 'viridis' | 'plasma';

// Props interface
export interface AttentionHeatmapProps {
  attentionData: AttentionData;
  colorScale?: ColorScale;
  interactive?: boolean;
  showLabels?: boolean;
  showValues?: boolean;
  maxTokens?: number;
  onCellTap?: (fromToken: string, toToken: string, weight: number) => void;
  onCellHover?: (fromToken: string, toToken: string, weight: number) => void;
  style?: any;
}

// Default attention data for demo
const createDefaultAttentionData = (): AttentionData => {
  const tokens = ['The', 'cat', 'sat', 'on', 'the', 'mat'];
  const attentionWeights = [
    [0.5, 0.3, 0.1, 0.05, 0.03, 0.02],
    [0.1, 0.6, 0.2, 0.05, 0.03, 0.02],
    [0.05, 0.2, 0.5, 0.15, 0.05, 0.05],
    [0.02, 0.05, 0.1, 0.6, 0.15, 0.08],
    [0.02, 0.03, 0.05, 0.1, 0.7, 0.1],
    [0.01, 0.02, 0.05, 0.08, 0.2, 0.64],
  ];

  return { tokens, attentionWeights };
};

// Color scales
const COLOR_SCALES: Record<ColorScale, string[]> = {
  blues: ['#f7fbff', '#deebf7', '#c6dbef', '#9ecae1', '#6baed6', '#4292c6', '#2171b5', '#08519c', '#08306b'],
  reds: ['#fff5f0', '#fee0d2', '#fcbba1', '#fc9272', '#fb6a4a', '#ef3b2c', '#cb181d', '#a50f15', '#67000d'],
  viridis: ['#440154', '#482878', '#3e4a89', '#31688e', '#26828e', '#1f9e89', '#35b779', '#6dcd59', '#b4de2c', '#fde725'],
  plasma: ['#0d0887', '#46039f', '#7201a8', '#9c179e', '#bd3786', '#d8576b', '#ed7953', '#fb9f3a', '#fdca26', '#f0f921'],
};

// Get color from scale based on value (0-1)
function getColorFromScale(value: number, scale: ColorScale): string {
  const colors = COLOR_SCALES[scale];
  const index = Math.min(Math.floor(value * colors.length), colors.length - 1);
  return colors[index];
}

// Format number for display
function formatValue(value: number, showDecimals: boolean = true): string {
  if (showDecimals) {
    return value.toFixed(2);
  }
  return Math.round(value * 100) + '%';
}

/**
 * AttentionHeatmap Component
 *
 * Interactive heatmap visualization of attention weights.
 */
export const AttentionHeatmap: React.FC<AttentionHeatmapProps> = React.memo((props) => {
  const {
    attentionData = createDefaultAttentionData(),
    colorScale = 'blues',
    interactive = true,
    showLabels = true,
    showValues = false,
    maxTokens = 10,
    onCellTap,
    onCellHover,
    style,
  } = props;

  const theme = useTheme();
  const [hoveredCell, setHoveredCell] = useState<{ from: number; to: number } | null>(null);
  const [selectedCell, setSelectedCell] = useState<{ from: number; to: number } | null>(null);

  // Truncate tokens if needed
  const processedData = useMemo(() => {
    const tokens = attentionData.tokens.slice(0, maxTokens);
    const weights = attentionData.attentionWeights
      .slice(0, maxTokens)
      .map(row => row.slice(0, maxTokens));

    return { tokens, weights };
  }, [attentionData, maxTokens]);

  // Calculate cell size
  const containerWidth = SCREEN_WIDTH - theme.spacing.lg * 2 - theme.spacing.md * 2;
  const labelWidth = showLabels ? 50 : 0;
  const gridSize = containerWidth - labelWidth;
  const cellSize = gridSize / processedData.tokens.length;
  const headerHeight = showLabels ? cellSize : 0;

  // Handle cell tap
  const handleCellTap = useCallback((fromIndex: number, toIndex: number) => {
    if (!interactive) return;

    const cell = { from: fromIndex, to: toIndex };
    setSelectedCell(cell);

    const weight = processedData.weights[fromIndex][toIndex];
    onCellTap?.(
      processedData.tokens[fromIndex],
      processedData.tokens[toIndex],
      weight
    );
  }, [interactive, processedData, onCellTap]);

  // Handle cell hover
  const handleCellHover = useCallback((fromIndex: number, toIndex: number, isHovering: boolean) => {
    if (!interactive || !onCellHover) return;

    if (isHovering) {
      setHoveredCell({ from: fromIndex, to: toIndex });
      const weight = processedData.weights[fromIndex][toIndex];
      onCellHover?.(
        processedData.tokens[fromIndex],
        processedData.tokens[toIndex],
        weight
      );
    } else {
      setHoveredCell(null);
    }
  }, [interactive, onCellHover, processedData]);

  // Render cell
  const renderCell = (fromIndex: number, toIndex: number) => {
    const weight = processedData.weights[fromIndex][toIndex];
    const color = getColorFromScale(weight, colorScale);
    const isHovered = hoveredCell?.from === fromIndex && hoveredCell?.to === toIndex;
    const isSelected = selectedCell?.from === fromIndex && selectedCell?.to === toIndex;

    // Determine text color based on background brightness
    const textColor = weight > 0.5 ? '#FFFFFF' : '#000000';

    return (
      <Pressable
        key={`cell-${fromIndex}-${toIndex}`}
        onPress={() => handleCellTap(fromIndex, toIndex)}
        onHoverIn={() => handleCellHover(fromIndex, toIndex, true)}
        onHoverOut={() => handleCellHover(fromIndex, toIndex, false)}
        style={({ pressed }) => [
          styles.cell,
          {
            width: cellSize,
            height: cellSize,
            backgroundColor: color,
            opacity: pressed ? 0.8 : 1,
          },
          isHovered && styles.cellHovered,
          isSelected && styles.cellSelected,
        ]}
      >
        {showValues && (
          <Text style={[styles.cellValue, { color: textColor, fontSize: Math.max(8, cellSize / 4) }]}>
            {formatValue(weight)}
          </Text>
        )}
      </Pressable>
    );
  };

  // Render row label
  const renderRowLabel = (token: string, index: number) => {
    if (!showLabels) return null;

    return (
      <View key={`row-label-${index}`} style={[styles.rowLabel, { height: cellSize }]}>
        <Text
          style={[styles.labelText, { fontSize: Math.max(10, cellSize / 3) }]}
          numberOfLines={1}
        >
          {token}
        </Text>
      </View>
    );
  };

  // Render column label
  const renderColumnLabel = (token: string, index: number) => {
    if (!showLabels) return null;

    return (
      <View
        key={`col-label-${index}`}
        style={[styles.columnLabel, { width: cellSize }]}
      >
        <Text
          style={[
            styles.labelText,
            { fontSize: Math.max(10, cellSize / 3) },
            styles.columnLabelText
          ]}
          numberOfLines={1}
        >
          {token}
        </Text>
      </View>
    );
  };

  // Render color scale legend
  const renderLegend = () => {
    const legendColors = COLOR_SCALES[colorScale];
    const stepWidth = 60;

    return (
      <View style={styles.legend}>
        <Text style={styles.legendLabel}>Attention Weight:</Text>
        <View style={styles.legendScale}>
          {legendColors.map((color, index) => (
            <View
              key={`legend-${index}`}
              style={[styles.legendStep, { backgroundColor: color, width: stepWidth }]}
            />
          ))}
        </View>
        <View style={styles.legendLabels}>
          <Text style={styles.legendLabelText}>0.0</Text>
          <Text style={styles.legendLabelText}>0.5</Text>
          <Text style={styles.legendLabelText}>1.0</Text>
        </View>
      </View>
    );
  };

  // Render info panel for selected cell
  const renderInfoPanel = () => {
    if (!selectedCell) {
      return (
        <View style={styles.infoPanel}>
          <Text style={styles.infoText}>
            {interactive ? 'Tap a cell to see attention details' : 'Attention Heatmap'}
          </Text>
        </View>
      );
    }

    const fromToken = processedData.tokens[selectedCell.from];
    const toToken = processedData.tokens[selectedCell.to];
    const weight = processedData.weights[selectedCell.from][selectedCell.to];

    return (
      <View style={styles.infoPanel}>
        <Text style={styles.infoTitle}>
          "{fromToken}" → "{toToken}"
        </Text>
        <Text style={styles.infoText}>
          Attention: {formatValue(weight)}
        </Text>
      </View>
    );
  };

  return (
    <Card padding="md" style={style}>
      <Text style={styles.title}>Attention Heatmap</Text>

      {/* Legend */}
      {renderLegend()}

      {/* Info panel */}
      {renderInfoPanel()}

      {/* Heatmap */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={true}
        contentContainerStyle={styles.scrollContainer}
      >
        <View style={styles.heatmapContainer}>
          {/* Column headers */}
          {showLabels && (
            <View style={[styles.row, { paddingLeft: labelWidth }]}>
              {processedData.tokens.map((token, index) => renderColumnLabel(token, index))}
            </View>
          )}

          {/* Data rows */}
          {processedData.weights.map((_, fromIndex) => (
            <View key={`row-${fromIndex}`} style={styles.row}>
              {renderRowLabel(processedData.tokens[fromIndex], fromIndex)}
              <View style={styles.cellsContainer}>
                {processedData.tokens.map((_, toIndex) => renderCell(fromIndex, toIndex))}
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
    </Card>
  );
});

AttentionHeatmap.displayName = 'AttentionHeatmap';

// Heatmap for a single head (simplified version)
export interface SingleHeadHeatmapProps extends Omit<AttentionHeatmapProps, 'attentionData'> {
  headIndex: number;
  layerIndex: number;
}

export const SingleHeadHeatmap: React.FC<SingleHeadHeatmapProps> = React.memo((props) => {
  const { headIndex, layerIndex, ...rest } = props;

  // In a real app, this would fetch specific head data
  const defaultData = createDefaultAttentionData();

  return (
    <AttentionHeatmap
      {...rest}
      attentionData={defaultData}
    />
  );
});

SingleHeadHeatmap.displayName = 'SingleHeadHeatmap';

// Multi-head attention comparison
export interface MultiHeadComparisonProps {
  headsData: AttentionData[];
  headLabels: string[];
}

export const MultiHeadComparison: React.FC<MultiHeadComparisonProps> = React.memo((props) => {
  const { headsData, headLabels } = props;
  const theme = useTheme();

  return (
    <Card padding="md">
      <Text style={styles.title}>Multi-Head Attention Comparison</Text>
      <ScrollView>
        {headsData.map((data, index) => (
          <View key={index} style={{ marginBottom: theme.spacing.lg }}>
            <Text style={styles.headLabel}>{headLabels[index] || `Head ${index + 1}`}</Text>
            <AttentionHeatmap
              attentionData={data}
              showLabels={index === 0}
              interactive={false}
              showValues={false}
            />
          </View>
        ))}
      </ScrollView>
    </Card>
  );
});

MultiHeadComparison.displayName = 'MultiHeadComparison';

const styles = StyleSheet.create({
  title: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 12,
  },
  scrollContainer: {
    paddingVertical: 8,
  },
  heatmapContainer: {
    paddingVertical: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowLabel: {
    width: 50,
    justifyContent: 'center',
    alignItems: 'flex-end',
    paddingRight: 8,
  },
  columnLabel: {
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingBottom: 4,
  },
  labelText: {
    color: '#666',
    textAlign: 'center',
  },
  columnLabelText: {
    transform: [{ rotate: '-45deg' }],
  },
  cellsContainer: {
    flexDirection: 'row',
  },
  cell: {
    borderWidth: 0.5,
    borderColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cellHovered: {
    borderWidth: 2,
    borderColor: '#000000',
  },
  cellSelected: {
    borderWidth: 3,
    borderColor: '#FF0000',
  },
  cellValue: {
    fontWeight: '600',
  },
  legend: {
    marginTop: 8,
    marginBottom: 12,
  },
  legendLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 4,
  },
  legendScale: {
    flexDirection: 'row',
    height: 12,
    borderRadius: 2,
    overflow: 'hidden',
  },
  legendStep: {
    height: '100%',
  },
  legendLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  legendLabelText: {
    fontSize: 10,
    color: '#666',
  },
  infoPanel: {
    marginTop: 8,
    padding: 8,
    backgroundColor: '#F5F5F5',
    borderRadius: 4,
  },
  infoTitle: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 2,
  },
  infoText: {
    fontSize: 12,
    color: '#666',
  },
  headLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
});

export default AttentionHeatmap;
