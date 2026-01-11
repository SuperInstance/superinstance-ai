/**
 * ProgressChart Component
 *
 * Visual progress charts for learning progress and statistics.
 * Supports bar charts, line charts, and circular progress indicators.
 */

import React, { useMemo } from 'react';
import {
  View,
  StyleSheet,
  Text,
  Dimensions,
} from 'react-native';
import { useTheme } from '../../styles/theme';
import { Card } from '../common/Card';
import Svg, { Circle, Line, Rect, G } from 'react-native-svg';

// Screen dimensions
const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Chart types
export type ChartType = 'bar' | 'line' | 'pie' | 'circular' | 'streak';

// Data point for charts
export interface DataPoint {
  label: string;
  value: number;
  color?: string;
}

// Props interface
export interface ProgressChartProps {
  type: ChartType;
  data: DataPoint[];
  title?: string;
  subtitle?: string;
  maxValue?: number;
  showLabels?: boolean;
  showValues?: boolean;
  height?: number;
  style?: any;
}

// Circular progress props
export interface CircularProgressProps {
  progress: number; // 0-100
  size?: number;
  strokeWidth?: number;
  color?: string;
  backgroundColor?: string;
  label?: string;
  subtitle?: string;
  style?: any;
}

// Streak calendar props
export interface StreakCalendarProps {
  streaks: { date: string; count: number }[];
  currentStreak: number;
  longestStreak: number;
  style?: any;
}

/**
 * ProgressChart Component
 *
 * Various chart visualizations for progress tracking.
 */
export const ProgressChart: React.FC<ProgressChartProps> = React.memo((props) => {
  const {
    type,
    data,
    title,
    subtitle,
    maxValue,
    showLabels = true,
    showValues = true,
    height = 200,
    style,
  } = props;

  const theme = useTheme();

  const calculatedMax = useMemo(() => {
    return maxValue || Math.max(...data.map((d) => d.value));
  }, [data, maxValue]);

  // Render bar chart
  if (type === 'bar') {
    return (
      <Card padding="md" style={style}>
        {title && <Text style={styles.chartTitle}>{title}</Text>}
        {subtitle && <Text style={styles.chartSubtitle}>{subtitle}</Text>}

        <View style={[styles.barChart, { height }]}>
          {data.map((point, index) => {
            const barHeight = (point.value / calculatedMax) * (height - 30);
            const barWidth = (SCREEN_WIDTH - 80) / data.length - 8;

            return (
              <View key={index} style={styles.barContainer}>
                {showValues && (
                  <Text style={styles.barValue}>{point.value}</Text>
                )}
                <View
                  style={[
                    styles.bar,
                    {
                      height: barHeight,
                      width: barWidth,
                      backgroundColor: point.color || theme.colors.primary[500],
                    },
                  ]}
                />
                {showLabels && (
                  <Text style={styles.barLabel} numberOfLines={1}>
                    {point.label}
                  </Text>
                )}
              </View>
            );
          })}
        </View>
      </Card>
    );
  }

  // Render line chart
  if (type === 'line') {
    const chartWidth = SCREEN_WIDTH - 64;
    const chartHeight = height - 40;
    const stepX = chartWidth / (data.length - 1 || 1);

    const points = data.map((point, index) => {
      const x = index * stepX;
      const y = chartHeight - (point.value / calculatedMax) * chartHeight;
      return { x, y };
    });

    const pathD = points.map((point, index) => {
      return `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`;
    }).join(' ');

    return (
      <Card padding="md" style={style}>
        {title && <Text style={styles.chartTitle}>{title}</Text>}
        {subtitle && <Text style={styles.chartSubtitle}>{subtitle}</Text>}

        <View style={[styles.lineChart, { height }]}>
          <Svg width={chartWidth} height={chartHeight}>
            {/* Grid lines */}
            {[0, 0.25, 0.5, 0.75, 1].map((ratio) => (
              <Line
                key={`grid-${ratio}`}
                x1={0}
                y1={chartHeight * ratio}
                x2={chartWidth}
                y2={chartHeight * ratio}
                stroke="#E0E0E0"
                strokeWidth="1"
              />
            ))}

            {/* Line */}
            <Line
              d={pathD}
              fill="none"
              stroke={theme.colors.primary[500]}
              strokeWidth="3"
            />

            {/* Data points */}
            {points.map((point, index) => (
              <Circle
                key={index}
                cx={point.x}
                cy={point.y}
                r="6"
                fill={data[index].color || theme.colors.primary[500]}
              />
            ))}
          </Svg>

          {/* X-axis labels */}
          {showLabels && (
            <View style={styles.xAxis}>
              {data.map((point, index) => (
                <Text
                  key={index}
                  style={[styles.xAxisLabel, { left: index * stepX - 20 }]}
                >
                  {point.label}
                </Text>
              ))}
            </View>
          )}
        </View>
      </Card>
    );
  }

  // Render pie chart
  if (type === 'pie') {
    const total = data.reduce((sum, point) => sum + point.value, 0);
    const radius = Math.min(SCREEN_WIDTH - 64, height) / 2;
    const circumference = 2 * Math.PI * radius;
    const center = radius;

    let currentAngle = 0;

    return (
      <Card padding="md" style={style}>
        {title && <Text style={styles.chartTitle}>{title}</Text>}
        {subtitle && <Text style={styles.chartSubtitle}>{subtitle}</Text>}

        <View style={[styles.pieChart, { height: radius * 2 + 40 }]}>
          <Svg width={radius * 2} height={radius * 2}>
            {data.map((point, index) => {
              const percentage = point.value / total;
              const angle = percentage * 360;
              const dashArray = (percentage * circumference) / 2;
              const rotation = currentAngle - 90;

              currentAngle += angle;

              return (
                <Circle
                  key={index}
                  cx={center}
                  cy={center}
                  r={radius}
                  fill="none"
                  stroke={point.color || theme.colors.primary[500]}
                  strokeWidth={radius}
                  strokeDasharray={`${dashArray} ${circumference / 2}`}
                  rotation={rotation}
                  origin={`${center}, ${center}`}
                />
              );
            })}
          </Svg>
        </View>

        {/* Legend */}
        <View style={styles.legend}>
          {data.map((point, index) => (
            <View key={index} style={styles.legendItem}>
              <View
                style={[
                  styles.legendDot,
                  { backgroundColor: point.color || theme.colors.primary[500] },
                ]}
              />
              <Text style={styles.legendLabel}>{point.label}</Text>
              <Text style={styles.legendValue}>{point.value}</Text>
            </View>
          ))}
        </View>
      </Card>
    );
  }

  return null;
});

ProgressChart.displayName = 'ProgressChart';

/**
 * CircularProgress Component
 *
 * Circular progress indicator with customizable appearance.
 */
export const CircularProgress: React.FC<CircularProgressProps> = React.memo((props) => {
  const {
    progress,
    size = 120,
    strokeWidth = 10,
    color,
    backgroundColor,
    label,
    subtitle,
    style,
  } = props;

  const theme = useTheme();
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  const progressColor = color || theme.colors.primary[500];
  const bgColor = backgroundColor || theme.colors.gray[200];

  return (
    <View style={[styles.circularContainer, style]}>
      <Svg width={size} height={size}>
        {/* Background circle */}
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={bgColor}
          strokeWidth={strokeWidth}
        />

        {/* Progress circle */}
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={progressColor}
          strokeWidth={strokeWidth}
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          rotation="-90"
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>

      {/* Center label */}
      <View style={styles.circularLabel}>
        <Text style={[styles.circularProgress, { color: progressColor }]}>
          {Math.round(progress)}%
        </Text>
        {label && <Text style={styles.circularLabelText}>{label}</Text>}
      </View>

      {subtitle && <Text style={styles.circularSubtitle}>{subtitle}</Text>}
    </View>
  );
});

CircularProgress.displayName = 'CircularProgress';

/**
 * StreakCalendar Component
 *
 * Visual calendar showing activity streaks.
 */
export const StreakCalendar: React.FC<StreakCalendarProps> = React.memo((props) => {
  const {
    streaks,
    currentStreak,
    longestStreak,
    style,
  } = props;

  const theme = useTheme();

  // Generate last 28 days
  const days = useMemo(() => {
    const days = [];
    const today = new Date();

    for (let i = 27; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      const streak = streaks.find((s) => s.date === dateStr);

      days.push({
        date: dateStr,
        dayLabel: date.toLocaleDateString('en', { weekday: 'short' }).charAt(0),
        count: streak?.count || 0,
      });
    }

    return days;
  }, [streaks]);

  const getActivityColor = (count: number) => {
    if (count === 0) return theme.colors.gray[100];
    if (count <= 1) return '#90EE90';
    if (count <= 3) return '#4CAF50';
    if (count <= 5) return '#2E7D32';
    return '#1B5E20';
  };

  return (
    <Card padding="md" style={style}>
      <View style={styles.streakHeader}>
        <Text style={styles.streakTitle}>Activity Streak</Text>
        <View style={styles.streakStats}>
          <View style={styles.streakStat}>
            <Text style={styles.streakStatValue}>{currentStreak}</Text>
            <Text style={styles.streakStatLabel}>Current</Text>
          </View>
          <View style={styles.streakStat}>
            <Text style={styles.streakStatValue}>{longestStreak}</Text>
            <Text style={styles.streakStatLabel}>Best</Text>
          </View>
        </View>
      </View>

      <View style={styles.streakCalendar}>
        {days.map((day, index) => (
          <View key={index} style={styles.dayCell}>
            <Text style={styles.dayLabel}>{day.dayLabel}</Text>
            <View
              style={[
                styles.dayDot,
                { backgroundColor: getActivityColor(day.count) },
              ]}
            />
          </View>
        ))}
      </View>
    </Card>
  );
});

StreakCalendar.displayName = 'StreakCalendar';

/**
 * ProgressStatsRow Component
 *
 * Horizontal row of progress statistics.
 */
export interface ProgressStatsRowProps {
  stats: Array<{
    label: string;
    value: string | number;
    icon?: string;
    color?: string;
  }>;
  style?: any;
}

export const ProgressStatsRow: React.FC<ProgressStatsRowProps> = React.memo((props) => {
  const { stats, style } = props;
  const theme = useTheme();

  return (
    <View style={[styles.statsRow, style]}>
      {stats.map((stat, index) => (
        <View key={index} style={styles.statItem}>
          {stat.icon && <Text style={styles.statIcon}>{stat.icon}</Text>}
          <Text style={[styles.statValue, { color: stat.color || theme.colors.text.primary }]}>
            {stat.value}
          </Text>
          <Text style={styles.statLabel}>{stat.label}</Text>
        </View>
      ))}
    </View>
  );
});

ProgressStatsRow.displayName = 'ProgressStatsRow';

/**
 * MiniProgressChart Component
 *
 * Small inline progress bars for compact displays.
 */
export interface MiniProgressChartProps {
  items: Array<{
    label: string;
    value: number;
    max: number;
    color?: string;
  }>;
  style?: any;
}

export const MiniProgressChart: React.FC<MiniProgressChartProps> = React.memo((props) => {
  const { items, style } = props;
  const theme = useTheme();

  return (
    <View style={[styles.miniChart, style]}>
      {items.map((item, index) => (
        <View key={index} style={styles.miniItem}>
          <Text style={styles.miniLabel}>{item.label}</Text>
          <View style={styles.miniBarContainer}>
            <View style={styles.miniBarBackground}>
              <View
                style={[
                  styles.miniBarFill,
                  {
                    width: `${Math.min((item.value / item.max) * 100, 100)}%`,
                    backgroundColor: item.color || theme.colors.primary[500],
                  },
                ]}
              />
            </View>
            <Text style={styles.miniValue}>{item.value}/{item.max}</Text>
          </View>
        </View>
      ))}
    </View>
  );
});

MiniProgressChart.displayName = 'MiniProgressChart';

const styles = StyleSheet.create({
  chartTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
  },
  chartSubtitle: {
    fontSize: 13,
    color: '#666',
    marginBottom: 16,
  },
  // Bar chart
  barChart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    paddingHorizontal: 8,
  },
  barContainer: {
    alignItems: 'center',
    flex: 1,
  },
  bar: {
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  barValue: {
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 4,
  },
  barLabel: {
    fontSize: 10,
    color: '#666',
    marginTop: 8,
    textAlign: 'center',
  },
  // Line chart
  lineChart: {
    paddingHorizontal: 16,
  },
  xAxis: {
    position: 'absolute',
    bottom: 0,
    left: 16,
    right: 16,
  },
  xAxisLabel: {
    position: 'absolute',
    fontSize: 10,
    color: '#999',
  },
  // Pie chart
  pieChart: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    marginTop: 16,
    gap: 12,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendLabel: {
    fontSize: 12,
    color: '#666',
  },
  legendValue: {
    fontSize: 12,
    fontWeight: '600',
  },
  // Circular progress
  circularContainer: {
    alignItems: 'center',
    padding: 16,
  },
  circularLabel: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  circularProgress: {
    fontSize: 28,
    fontWeight: '700',
  },
  circularLabelText: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
  circularSubtitle: {
    fontSize: 13,
    color: '#999',
    marginTop: 8,
  },
  // Streak calendar
  streakHeader: {
    marginBottom: 16,
  },
  streakTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 12,
  },
  streakStats: {
    flexDirection: 'row',
    gap: 24,
  },
  streakStat: {
    alignItems: 'center',
  },
  streakStatValue: {
    fontSize: 24,
    fontWeight: '700',
    color: '#2196F3',
  },
  streakStatLabel: {
    fontSize: 12,
    color: '#666',
  },
  streakCalendar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  dayCell: {
    alignItems: 'center',
    width: '12%',
  },
  dayLabel: {
    fontSize: 10,
    color: '#999',
    marginBottom: 4,
  },
  dayDot: {
    width: 28,
    height: 28,
    borderRadius: 4,
  },
  // Stats row
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 16,
  },
  statItem: {
    alignItems: 'center',
  },
  statIcon: {
    fontSize: 24,
    marginBottom: 8,
  },
  statValue: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
  },
  // Mini chart
  miniChart: {
    gap: 12,
  },
  miniItem: {
    marginBottom: 8,
  },
  miniLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
  },
  miniBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  miniBarBackground: {
    flex: 1,
    height: 8,
    backgroundColor: '#E0E0E0',
    borderRadius: 4,
    overflow: 'hidden',
  },
  miniBarFill: {
    height: '100%',
  },
  miniValue: {
    fontSize: 11,
    color: '#666',
    minWidth: 40,
    textAlign: 'right',
  },
});

export default ProgressChart;
