/**
 * InteractiveExplanation Component
 *
 * Expandable explanation cards with interactive elements.
 * Great for explaining AI concepts step by step.
 */

import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  StyleSheet,
  Pressable,
  Text,
  ScrollView,
  LayoutChangeEvent,
} from 'react-native';
import { useTheme } from '../../styles/theme';
import { Card } from '../common/Card';

// Explanation item types
export type ExplanationItemType = 'text' | 'code' | 'example' | 'interactive' | 'warning' | 'tip';

// Explanation item content
export interface ExplanationItem {
  id: string;
  type: ExplanationItemType;
  content: string | React.ReactNode;
  title?: string;
  code?: string;
  language?: string;
  interactive?: React.ReactNode;
}

// Explanation section
export interface ExplanationSection {
  id: string;
  title: string;
  items: ExplanationItem[];
  expanded?: boolean;
  icon?: string;
}

// Props interface
export interface InteractiveExplanationProps {
  sections: ExplanationSection[];
  expandedIds?: string[];
  onSectionToggle?: (sectionId: string, expanded: boolean) => void;
  maxSections?: number;
  showAll?: boolean;
  collapsible?: boolean;
  style?: any;
}

// Default explanation sections for neural networks
const createDefaultSections = (): ExplanationSection[] => [
  {
    id: 'what-is-nn',
    title: 'What is a Neural Network?',
    icon: '🧠',
    expanded: true,
    items: [
      {
        id: 'intro',
        type: 'text',
        content: 'A neural network is a computational model inspired by the biological neural networks in the human brain. It consists of interconnected nodes (neurons) organized in layers.',
      },
      {
        id: 'analogy',
        type: 'tip',
        content: 'Think of it like a team of specialists, each passing information to the next, gradually refining the answer!',
      },
    ],
  },
  {
    id: 'layers',
    title: 'Network Layers',
    icon: '📊',
    items: [
      {
        id: 'input',
        type: 'text',
        title: 'Input Layer',
        content: 'Receives raw data (like pixels of an image or words in a sentence). Each node represents one feature.',
      },
      {
        id: 'hidden',
        type: 'text',
        title: 'Hidden Layers',
        content: 'Process the input through weighted connections. Deep networks have multiple hidden layers that learn increasingly complex features.',
      },
      {
        id: 'output',
        type: 'text',
        title: 'Output Layer',
        content: 'Produces the final result (like classifying an image or predicting the next word).',
      },
    ],
  },
  {
    id: 'training',
    title: 'How Networks Learn',
    icon: '📚',
    items: [
      {
        id: 'forward',
        type: 'text',
        title: 'Forward Pass',
        content: 'Data flows through the network, with each connection applying a weight to the input.',
      },
      {
        id: 'loss',
        type: 'text',
        title: 'Calculate Loss',
        content: 'Compare the output to the correct answer. The difference is the "loss" - how wrong the network was.',
      },
      {
        id: 'backward',
        type: 'text',
        title: 'Backpropagation',
        content: 'The network adjusts its weights to reduce the loss. This is how it "learns" from mistakes.',
      },
    ],
  },
];

/**
 * InteractiveExplanation Component
 *
 * Expandable explanation cards with rich content types.
 */
export const InteractiveExplanation: React.FC<InteractiveExplanationProps> = React.memo((props) => {
  const {
    sections: propSections,
    expandedIds: propExpandedIds = [],
    onSectionToggle,
    maxSections,
    showAll = false,
    collapsible = true,
    style,
  } = props;

  const theme = useTheme();
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set(propExpandedIds));

  // Use default sections if none provided
  const sections = useMemo(() => {
    return propSections.length > 0 ? propSections : createDefaultSections();
  }, [propSections]);

  // Apply max sections limit
  const displayedSections = useMemo(() => {
    return maxSections ? sections.slice(0, maxSections) : sections;
  }, [sections, maxSections]);

  // Toggle section expansion
  const toggleSection = useCallback((sectionId: string) => {
    if (!collapsible) return;

    const newExpanded = new Set(expandedIds);
    const isExpanded = newExpanded.has(sectionId);

    if (isExpanded) {
      newExpanded.delete(sectionId);
    } else {
      newExpanded.add(sectionId);
    }

    setExpandedIds(newExpanded);
    onSectionToggle?.(sectionId, !isExpanded);
  }, [expandedIds, collapsible, onSectionToggle]);

  // Expand/collapse all
  const expandAll = useCallback(() => {
    const allIds = new Set(sections.map((s) => s.id));
    setExpandedIds(allIds);
  }, [sections]);

  const collapseAll = useCallback(() => {
    setExpandedIds(new Set());
  }, []);

  // Check if section is expanded
  const isExpanded = useCallback((sectionId: string) => {
    return showAll || expandedIds.has(sectionId);
  }, [expandedIds, showAll]);

  // Render explanation item
  const renderItem = (item: ExplanationItem, sectionId: string) => {
    switch (item.type) {
      case 'text':
        return (
          <View key={item.id} style={styles.itemContainer}>
            {item.title && (
              <Text style={styles.itemTitle}>{item.title}</Text>
            )}
            <Text style={styles.itemText}>{item.content}</Text>
          </View>
        );

      case 'code':
        return (
          <View key={item.id} style={styles.codeContainer}>
            {item.title && (
              <Text style={styles.itemTitle}>{item.title}</Text>
            )}
            <View style={styles.codeBlock}>
              <Text style={styles.codeText}>{item.code || item.content}</Text>
            </View>
          </View>
        );

      case 'example':
        return (
          <View key={item.id} style={styles.exampleContainer}>
            {item.title && (
              <Text style={styles.itemTitle}>Example: {item.title}</Text>
            )}
            <View style={styles.exampleContent}>
              {typeof item.content === 'string' ? (
                <Text style={styles.exampleText}>{item.content}</Text>
              ) : (
                item.content
              )}
            </View>
          </View>
        );

      case 'interactive':
        return (
          <View key={item.id} style={styles.interactiveContainer}>
            {item.title && (
              <Text style={styles.itemTitle}>{item.title}</Text>
            )}
            {item.interactive || item.content}
          </View>
        );

      case 'warning':
        return (
          <View key={item.id} style={[styles.alertContainer, styles.warningContainer]}>
            <Text style={styles.alertIcon}>⚠️</Text>
            <View style={styles.alertContent}>
              {item.title && (
                <Text style={styles.alertTitle}>{item.title}</Text>
              )}
              <Text style={styles.alertText}>{item.content}</Text>
            </View>
          </View>
        );

      case 'tip':
        return (
          <View key={item.id} style={[styles.alertContainer, styles.tipContainer]}>
            <Text style={styles.alertIcon}>💡</Text>
            <View style={styles.alertContent}>
              {item.title && (
                <Text style={styles.alertTitle}>{item.title}</Text>
              )}
              <Text style={styles.alertText}>{item.content}</Text>
            </View>
          </View>
        );

      default:
        return null;
    }
  };

  // Render section header
  const renderSectionHeader = (section: ExplanationSection) => {
    const expanded = isExpanded(section.id);

    return (
      <Pressable
        onPress={() => toggleSection(section.id)}
        disabled={!collapsible}
        style={({ pressed }) => [
          styles.sectionHeader,
          pressed && styles.sectionHeaderPressed,
        ]}
      >
        <View style={styles.sectionHeaderLeft}>
          {section.icon && (
            <Text style={styles.sectionIcon}>{section.icon}</Text>
          )}
          <Text style={styles.sectionTitle}>{section.title}</Text>
        </View>
        {collapsible && (
          <Text style={styles.expandIcon}>{expanded ? '▼' : '▶'}</Text>
        )}
      </Pressable>
    );
  };

  return (
    <Card padding="md" style={style}>
      {/* Header with expand/collapse all */}
      {collapsible && sections.length > 1 && (
        <View style={styles.headerActions}>
          <Text style={styles.headerTitle}>Interactive Guide</Text>
          <View style={styles.actionButtons}>
            <Pressable onPress={expandAll} style={styles.actionButton}>
              <Text style={styles.actionButtonText}>Expand All</Text>
            </Pressable>
            <Pressable onPress={collapseAll} style={styles.actionButton}>
              <Text style={styles.actionButtonText}>Collapse All</Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* Sections */}
      {displayedSections.map((section) => {
        const expanded = isExpanded(section.id);

        return (
          <View
            key={section.id}
            style={[
              styles.section,
              expanded && styles.sectionExpanded,
            ]}
          >
            {renderSectionHeader(section)}

            {expanded && (
              <View style={styles.sectionContent}>
                {section.items.map((item) => renderItem(item, section.id))}
              </View>
            )}
          </View>
        );
      })}
    </Card>
  );
});

InteractiveExplanation.displayName = 'InteractiveExplanation';

// Single explanation card (simplified version)
export interface ExplanationCardProps {
  title: string;
  content: string | React.ReactNode;
  icon?: string;
  type?: 'info' | 'tip' | 'warning' | 'success';
  expanded?: boolean;
  onToggle?: () => void;
}

export const ExplanationCard: React.FC<ExplanationCardProps> = React.memo((props) => {
  const {
    title,
    content,
    icon,
    type = 'info',
    expanded: controlledExpanded,
    onToggle,
  } = props;

  const [internalExpanded, setInternalExpanded] = useState(false);
  const isExpanded = controlledExpanded !== undefined ? controlledExpanded : internalExpanded;

  const theme = useTheme();

  const handleToggle = () => {
    if (controlledExpanded === undefined) {
      setInternalExpanded(!isExpanded);
    }
    onToggle?.();
  };

  const typeStyles = {
    info: { borderColor: theme.colors.primary[500], icon: 'ℹ️' },
    tip: { borderColor: theme.colors.semantic.warning, icon: '💡' },
    warning: { borderColor: theme.colors.semantic.error, icon: '⚠️' },
    success: { borderColor: theme.colors.semantic.success, icon: '✅' },
  };

  const style = typeStyles[type];

  return (
    <Pressable
      onPress={handleToggle}
      style={({ pressed }) => [
        styles.cardContainer,
        { borderLeftColor: style.borderColor },
        pressed && styles.cardPressed,
      ]}
    >
      <View style={styles.cardHeader}>
        <Text style={styles.cardIcon}>{icon || style.icon}</Text>
        <Text style={styles.cardTitle}>{title}</Text>
        <Text style={styles.cardExpandIcon}>{isExpanded ? '▼' : '▶'}</Text>
      </View>

      {isExpanded && (
        <View style={styles.cardContent}>
          {typeof content === 'string' ? (
            <Text style={styles.cardText}>{content}</Text>
          ) : (
            content
          )}
        </View>
      )}
    </Pressable>
  );
});

ExplanationCard.displayName = 'ExplanationCard';

// Tooltip component for inline explanations
export interface TooltipProps {
  content: string;
  children: React.ReactNode;
  placement?: 'top' | 'bottom' | 'left' | 'right';
}

export const Tooltip: React.FC<TooltipProps> = React.memo((props) => {
  const { content, children, placement = 'bottom' } = props;
  const [visible, setVisible] = useState(false);
  const theme = useTheme();

  return (
    <View style={styles.tooltipContainer}>
      <Pressable
        onPressIn={() => setVisible(true)}
        onPressOut={() => setVisible(false)}
        style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1 }]}
      >
        <View style={styles.tooltipTrigger}>
          {children}
          <Text style={styles.tooltipIcon}>?</Text>
        </View>
      </Pressable>

      {visible && (
        <View style={styles.tooltipBubble}>
          <Text style={styles.tooltipText}>{content}</Text>
        </View>
      )}
    </View>
  );
});

Tooltip.displayName = 'Tooltip';

const styles = StyleSheet.create({
  headerActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#F0F0F0',
    borderRadius: 6,
  },
  actionButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#666',
  },
  section: {
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#FAFAFA',
  },
  sectionExpanded: {
    // Additional styles when expanded
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#F5F5F5',
  },
  sectionHeaderPressed: {
    opacity: 0.7,
  },
  sectionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  sectionIcon: {
    fontSize: 20,
    marginRight: 10,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
  },
  expandIcon: {
    fontSize: 12,
    color: '#666',
    marginLeft: 8,
  },
  sectionContent: {
    padding: 12,
  },
  itemContainer: {
    marginBottom: 12,
  },
  itemTitle: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 4,
    color: '#333',
  },
  itemText: {
    fontSize: 13,
    lineHeight: 20,
    color: '#555',
  },
  codeContainer: {
    marginBottom: 12,
  },
  codeBlock: {
    backgroundColor: '#1E1E1E',
    borderRadius: 6,
    padding: 12,
    overflow: 'hidden',
  },
  codeText: {
    fontFamily: 'monospace',
    fontSize: 11,
    color: '#D4D4D4',
    lineHeight: 16,
  },
  exampleContainer: {
    marginBottom: 12,
  },
  exampleContent: {
    backgroundColor: '#E8F5E9',
    borderRadius: 6,
    padding: 12,
    borderLeftWidth: 3,
    borderLeftColor: '#4CAF50',
  },
  exampleText: {
    fontSize: 13,
    lineHeight: 20,
    color: '#2E7D32',
  },
  interactiveContainer: {
    marginBottom: 12,
  },
  alertContainer: {
    flexDirection: 'row',
    marginBottom: 12,
    padding: 12,
    borderRadius: 8,
    borderLeftWidth: 4,
  },
  warningContainer: {
    backgroundColor: '#FFF3E0',
    borderLeftColor: '#FF9800',
  },
  tipContainer: {
    backgroundColor: '#E3F2FD',
    borderLeftColor: '#2196F3',
  },
  alertIcon: {
    fontSize: 20,
    marginRight: 10,
  },
  alertContent: {
    flex: 1,
  },
  alertTitle: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 2,
  },
  alertText: {
    fontSize: 13,
    lineHeight: 18,
  },
  // Card styles
  cardContainer: {
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    borderLeftWidth: 4,
  },
  cardPressed: {
    opacity: 0.9,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#FAFAFA',
  },
  cardIcon: {
    fontSize: 18,
    marginRight: 10,
  },
  cardTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
  },
  cardExpandIcon: {
    fontSize: 12,
    color: '#999',
  },
  cardContent: {
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
  },
  cardText: {
    fontSize: 13,
    lineHeight: 20,
    color: '#555',
  },
  // Tooltip styles
  tooltipContainer: {
    position: 'relative',
  },
  tooltipTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  tooltipIcon: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#2196F3',
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
    textAlign: 'center',
    lineHeight: 18,
  },
  tooltipBubble: {
    position: 'absolute',
    bottom: '100%',
    left: 0,
    marginBottom: 4,
    backgroundColor: '#333',
    borderRadius: 4,
    padding: 8,
    minWidth: 150,
  },
  tooltipText: {
    fontSize: 12,
    color: '#FFFFFF',
    lineHeight: 16,
  },
});

export default InteractiveExplanation;
