/**
 * LessonViewer Component
 *
 * Scrollable lesson content viewer with progress tracking.
 * Supports text, images, code blocks, and interactive elements.
 */

import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Text,
  Pressable,
  Image,
  Dimensions,
  Linking,
} from 'react-native';
import { useTheme } from '../../styles/theme';
import { Card } from '../common/Card';
import { LearningStage } from '../../hooks/useProgress';

// Lesson content block types
export type ContentBlockType =
  | 'heading'
  | 'paragraph'
  | 'image'
  | 'code'
  | 'list'
  | 'quote'
  | 'callout'
  | 'interactive'
  | 'divider';

// Content block interface
export interface ContentBlock {
  id: string;
  type: ContentBlockType;
  content: string | React.ReactNode;
  props?: Record<string, any>;
}

// Lesson data interface
export interface Lesson {
  id: string;
  stage: LearningStage;
  title: string;
  description: string;
  estimatedTime: number; // minutes
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  contentBlocks: ContentBlock[];
  resources?: Resource[];
  nextLesson?: string;
  previousLesson?: string;
}

// Resource interface
export interface Resource {
  id: string;
  title: string;
  type: 'link' | 'video' | 'document' | 'exercise';
  url?: string;
  duration?: number;
}

// Props interface
export interface LessonViewerProps {
  lesson: Lesson;
  progress: number; // 0-100
  onComplete?: () => void;
  onNext?: () => void;
  onPrevious?: () => void;
  onClose?: () => void;
  autoScroll?: boolean;
  style?: any;
}

// Screen dimensions
const { width: SCREEN_WIDTH } = Dimensions.get('window');

/**
 * LessonViewer Component
 *
 * Displays lesson content with progress tracking.
 */
export const LessonViewer: React.FC<LessonViewerProps> = React.memo((props) => {
  const {
    lesson,
    progress,
    onComplete,
    onNext,
    onPrevious,
    onClose,
    autoScroll = false,
    style,
  } = props;

  const theme = useTheme();
  const scrollViewRef = useRef<ScrollView>(null);
  const [currentBlockIndex, setCurrentBlockIndex] = useState(0);

  // Scroll to current block when index changes
  useEffect(() => {
    if (autoScroll && scrollViewRef.current) {
      // In a real implementation, this would scroll to the specific block
      // scrollViewRef.current.scrollTo({ y: blockYPosition, animated: true });
    }
  }, [currentBlockIndex, autoScroll]);

  // Render content block
  const renderContentBlock = (block: ContentBlock, index: number) => {
    const isCurrent = index === currentBlockIndex;

    switch (block.type) {
      case 'heading':
        const level = block.props?.level || 2;
        const fontSize = level === 1 ? 24 : level === 2 ? 20 : level === 3 ? 18 : 16;
        return (
          <Text key={block.id} style={[styles.heading, { fontSize }]}>
            {block.content}
          </Text>
        );

      case 'paragraph':
        return (
          <Text key={block.id} style={styles.paragraph}>
            {block.content}
          </Text>
        );

      case 'image':
        return (
          <View key={block.id} style={styles.imageContainer}>
            <Image
              source={{ uri: block.props?.src || (block.content as string) }}
              style={[styles.image, { height: block.props?.height || 200 }]}
              resizeMode="contain"
            />
            {block.props?.caption && (
              <Text style={styles.imageCaption}>{block.props.caption}</Text>
            )}
          </View>
        );

      case 'code':
        return (
          <View key={block.id} style={styles.codeBlock}>
            {block.props?.language && (
              <Text style={styles.codeLanguage}>{block.props.language}</Text>
            )}
            <Text style={styles.codeContent}>{block.content}</Text>
          </View>
        );

      case 'list':
        const items = Array.isArray(block.content) ? block.content : [block.content];
        const ordered = block.props?.ordered || false;
        return (
          <View key={block.id} style={styles.listContainer}>
            {items.map((item: string, i: number) => (
              <View key={i} style={styles.listItem}>
                <Text style={styles.listBullet}>
                  {ordered ? `${i + 1}.` : '•'}
                </Text>
                <Text style={styles.listItemText}>{item}</Text>
              </View>
            ))}
          </View>
        );

      case 'quote':
        return (
          <View key={block.id} style={styles.quoteBlock}>
            <Text style={styles.quoteMark}>"</Text>
            <Text style={styles.quoteText}>{block.content}</Text>
            {block.props?.author && (
              <Text style={styles.quoteAuthor}>— {block.props.author}</Text>
            )}
          </View>
        );

      case 'callout':
        const calloutType = block.props?.variant || 'info';
        const calloutStyles = {
          info: styles.calloutInfo,
          tip: styles.calloutTip,
          warning: styles.calloutWarning,
          exercise: styles.calloutExercise,
        };
        const icons = {
          info: 'ℹ️',
          tip: '💡',
          warning: '⚠️',
          exercise: '✏️',
        };

        return (
          <View key={block.id} style={[styles.callout, calloutStyles[calloutType]]}>
            <Text style={styles.calloutIcon}>{icons[calloutType]}</Text>
            <View style={styles.calloutContent}>
              {block.props?.title && (
                <Text style={styles.calloutTitle}>{block.props.title}</Text>
              )}
              <Text style={styles.calloutText}>{block.content}</Text>
            </View>
          </View>
        );

      case 'interactive':
        return (
          <View key={block.id} style={styles.interactiveBlock}>
            {typeof block.content === 'function'
              ? (block.content as () => React.ReactNode)()
              : block.content}
          </View>
        );

      case 'divider':
        return <View key={block.id} style={styles.divider} />;

      default:
        return null;
    }
  };

  // Handle scroll for progress tracking
  const handleScroll = useCallback((event: any) => {
    const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent;
    const progress = (contentOffset.y / (contentSize.height - layoutMeasurement.height)) * 100;
    // Could update parent progress here
  }, []);

  return (
    <View style={style}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          {onClose && (
            <Pressable onPress={onClose} style={styles.closeButton}>
              <Text style={styles.closeButtonText}>✕</Text>
            </Pressable>
          )}
          <View style={styles.headerInfo}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {lesson.title}
            </Text>
            <View style={styles.headerMeta}>
              <Text style={styles.headerMetaText}>
                {lesson.difficulty} • {lesson.estimatedTime} min
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.headerProgress}>
          <Text style={styles.headerProgressText}>{Math.round(progress)}%</Text>
        </View>
      </View>

      {/* Progress bar */}
      <View style={styles.progressBar}>
        <View
          style={[
            styles.progressBarFill,
            { width: `${progress}%`, backgroundColor: theme.colors.primary[500] },
          ]}
        />
      </View>

      {/* Content */}
      <ScrollView
        ref={scrollViewRef}
        style={styles.content}
        contentContainerStyle={styles.contentContainer}
        onScroll={handleScroll}
        scrollEventThrottle={100}
      >
        {/* Lesson description */}
        <Text style={styles.description}>{lesson.description}</Text>

        {/* Content blocks */}
        {lesson.contentBlocks.map((block, index) => (
          <View key={block.id} style={styles.block}>
            {renderContentBlock(block, index)}
          </View>
        ))}

        {/* Resources */}
        {lesson.resources && lesson.resources.length > 0 && (
          <View style={styles.resourcesSection}>
            <Text style={styles.resourcesTitle}>Resources</Text>
            {lesson.resources.map((resource) => (
              <Pressable
                key={resource.id}
                onPress={() => resource.url && Linking.openURL(resource.url)}
                style={({ pressed }) => [
                  styles.resourceItem,
                  pressed && { opacity: 0.7 },
                ]}
              >
                <View style={styles.resourceIcon}>
                  <Text style={styles.resourceIconText}>
                    {resource.type === 'link' ? '🔗' :
                     resource.type === 'video' ? '🎥' :
                     resource.type === 'document' ? '📄' : '✏️'}
                  </Text>
                </View>
                <View style={styles.resourceInfo}>
                  <Text style={styles.resourceTitle}>{resource.title}</Text>
                  {resource.duration && (
                    <Text style={styles.resourceDuration}>{resource.duration} min</Text>
                  )}
                </View>
              </Pressable>
            ))}
          </View>
        )}

        {/* Bottom spacer */}
        <View style={styles.bottomSpacer} />
      </ScrollView>

      {/* Footer navigation */}
      <View style={styles.footer}>
        {onPrevious && (
          <Pressable
            onPress={onPrevious}
            style={({ pressed }) => [
              styles.footerButton,
              styles.secondaryButton,
              pressed && { opacity: 0.7 },
            ]}
          >
            <Text style={styles.footerButtonText}>← Previous</Text>
          </Pressable>
        )}

        <Pressable
          onPress={progress >= 100 ? onComplete : undefined}
          style={({ pressed }) => [
            styles.footerButton,
            styles.primaryButton,
            progress < 100 && styles.footerButtonDisabled,
            pressed && progress >= 100 && { opacity: 0.8 },
          ]}
        >
          <Text style={styles.primaryButtonText}>
            {progress >= 100 ? 'Complete' : 'Continue'}
          </Text>
        </Pressable>

        {onNext && progress >= 100 && (
          <Pressable
            onPress={onNext}
            style={({ pressed }) => [
              styles.footerButton,
              styles.secondaryButton,
              pressed && { opacity: 0.7 },
            ]}
          >
            <Text style={styles.footerButtonText}>Next →</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
});

LessonViewer.displayName = 'LessonViewer';

// Lesson list component
export interface LessonListProps {
  lessons: Lesson[];
  currentLessonId?: string;
  completedIds?: string[];
  onSelectLesson: (lesson: Lesson) => void;
  style?: any;
}

export const LessonList: React.FC<LessonListProps> = React.memo((props) => {
  const {
    lessons,
    currentLessonId,
    completedIds = [],
    onSelectLesson,
    style,
  } = props;

  const theme = useTheme();

  return (
    <View style={style}>
      {lessons.map((lesson, index) => {
        const isCurrent = lesson.id === currentLessonId;
        const isCompleted = completedIds.includes(lesson.id);
        const isLocked = index > 0 && !completedIds.includes(lessons[index - 1].id);

        return (
          <Pressable
            key={lesson.id}
            onPress={() => !isLocked && onSelectLesson(lesson)}
            disabled={isLocked}
            style={({ pressed }) => [
              styles.lessonListItem,
              isCurrent && styles.lessonListCurrent,
              pressed && !isLocked && { opacity: 0.7 },
              isLocked && styles.lessonListLocked,
            ]}
          >
            <View style={styles.lessonListItemIcon}>
              <Text style={[
                styles.lessonListItemIconText,
                isCompleted && styles.lessonListItemIconCompleted,
                isLocked && styles.lessonListItemIconLocked,
              ]}>
                {isCompleted ? '✓' : isLocked ? '🔒' : index + 1}
              </Text>
            </View>

            <View style={styles.lessonListItemInfo}>
              <Text style={[
                styles.lessonListItemTitle,
                isLocked && styles.lessonListTitleLocked,
              ]}>
                {lesson.title}
              </Text>
              <View style={styles.lessonListItemMeta}>
                <Text style={[
                  styles.lessonListItemMetaText,
                  isLocked && styles.lessonListMetaLocked,
                ]}>
                  {lesson.difficulty} • {lesson.estimatedTime} min
                </Text>
              </View>
            </View>

            {isCurrent && (
              <View style={styles.currentIndicator}>
                <Text style={styles.currentIndicatorText}>●</Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
});

LessonList.displayName = 'LessonList';

// Lesson card component
export interface LessonCardProps {
  lesson: Lesson;
  progress?: number;
  completed?: boolean;
  locked?: boolean;
  onPress?: () => void;
  style?: any;
}

export const LessonCard: React.FC<LessonCardProps> = React.memo((props) => {
  const {
    lesson,
    progress = 0,
    completed = false,
    locked = false,
    onPress,
    style,
  } = props;

  const theme = useTheme();

  const difficultyColors = {
    beginner: '#4CAF50',
    intermediate: '#FF9800',
    advanced: '#F44336',
  };

  return (
    <Pressable
      onPress={onPress}
      disabled={locked}
      style={({ pressed }) => [
        styles.lessonCard,
        pressed && !locked && { opacity: 0.9 },
        style,
      ]}
    >
      {/* Status indicator */}
      <View style={[
        styles.lessonCardStatus,
        { backgroundColor: completed ? '#4CAF50' : locked ? '#E0E0E0' : difficultyColors[lesson.difficulty] },
      ]} />

      <View style={styles.lessonCardHeader}>
        <Text style={styles.lessonCardTitle} numberOfLines={2}>
          {lesson.title}
        </Text>
        {locked && <Text style={styles.lockedIcon}>🔒</Text>}
        {completed && <Text style={styles.completedIcon}>✓</Text>}
      </View>

      <Text style={styles.lessonCardDescription} numberOfLines={2}>
        {lesson.description}
      </Text>

      <View style={styles.lessonCardFooter}>
        <View style={styles.lessonCardMeta}>
          <Text style={[
            styles.lessonCardDifficulty,
            { color: difficultyColors[lesson.difficulty] },
          ]}>
            {lesson.difficulty}
          </Text>
          <Text style={styles.lessonCardTime}>
            {lesson.estimatedTime} min
          </Text>
        </View>

        {!completed && !locked && progress > 0 && (
          <Text style={styles.lessonCardProgress}>{Math.round(progress)}%</Text>
        )}
      </View>

      {!completed && !locked && progress > 0 && (
        <View style={styles.lessonCardProgressBar}>
          <View
            style={[
              styles.lessonCardProgressFill,
              { width: `${progress}%` },
            ]}
          />
        </View>
      )}
    </Pressable>
  );
});

LessonCard.displayName = 'LessonCard';

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F5F5F5',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  closeButtonText: {
    fontSize: 16,
    color: '#666',
  },
  headerInfo: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  headerMeta: {
    marginTop: 2,
  },
  headerMetaText: {
    fontSize: 12,
    color: '#999',
  },
  headerProgress: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#E3F2FD',
    borderRadius: 12,
  },
  headerProgressText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2196F3',
  },
  progressBar: {
    height: 3,
    backgroundColor: '#E0E0E0',
  },
  progressBarFill: {
    height: '100%',
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
  },
  description: {
    fontSize: 15,
    color: '#555',
    lineHeight: 22,
    marginBottom: 20,
  },
  block: {
    marginBottom: 16,
  },
  heading: {
    fontSize: 20,
    fontWeight: '700',
    color: '#333',
    marginTop: 16,
    marginBottom: 8,
  },
  paragraph: {
    fontSize: 15,
    lineHeight: 22,
    color: '#333',
  },
  imageContainer: {
    marginBottom: 16,
  },
  image: {
    width: '100%',
    borderRadius: 8,
    marginBottom: 8,
  },
  imageCaption: {
    fontSize: 12,
    color: '#999',
    textAlign: 'center',
  },
  codeBlock: {
    backgroundColor: '#1E1E1E',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  codeLanguage: {
    fontSize: 10,
    color: '#888',
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  codeContent: {
    fontFamily: 'monospace',
    fontSize: 12,
    color: '#D4D4D4',
    lineHeight: 18,
  },
  listContainer: {
    marginBottom: 16,
  },
  listItem: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  listBullet: {
    fontSize: 14,
    color: '#666',
    marginRight: 8,
    width: 20,
  },
  listItemText: {
    flex: 1,
    fontSize: 15,
    lineHeight: 22,
    color: '#333',
  },
  quoteBlock: {
    backgroundColor: '#F5F5F5',
    borderLeftWidth: 4,
    borderLeftColor: '#2196F3',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  quoteMark: {
    fontSize: 32,
    color: '#2196F3',
    opacity: 0.3,
  },
  quoteText: {
    fontSize: 15,
    fontStyle: 'italic',
    color: '#555',
    marginTop: -20,
    marginLeft: 16,
  },
  quoteAuthor: {
    fontSize: 12,
    color: '#999',
    textAlign: 'right',
    marginTop: 8,
  },
  callout: {
    flexDirection: 'row',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  calloutInfo: {
    backgroundColor: '#E3F2FD',
  },
  calloutTip: {
    backgroundColor: '#FFF8E1',
  },
  calloutWarning: {
    backgroundColor: '#FFEBEE',
  },
  calloutExercise: {
    backgroundColor: '#E8F5E9',
  },
  calloutIcon: {
    fontSize: 20,
    marginRight: 12,
  },
  calloutContent: {
    flex: 1,
  },
  calloutTitle: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 4,
  },
  calloutText: {
    fontSize: 13,
    lineHeight: 18,
  },
  interactiveBlock: {
    marginBottom: 16,
  },
  divider: {
    height: 1,
    backgroundColor: '#E0E0E0',
    marginVertical: 16,
  },
  resourcesSection: {
    marginTop: 24,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
  },
  resourcesTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 12,
  },
  resourceItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
    marginBottom: 8,
  },
  resourceIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  resourceIconText: {
    fontSize: 18,
  },
  resourceInfo: {
    flex: 1,
  },
  resourceTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  resourceDuration: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
  },
  bottomSpacer: {
    height: 100,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
    backgroundColor: '#FFFFFF',
    gap: 12,
  },
  footerButton: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  primaryButton: {
    flex: 1,
    backgroundColor: '#2196F3',
  },
  footerButtonDisabled: {
    backgroundColor: '#E0E0E0',
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  secondaryButton: {
    backgroundColor: '#F5F5F5',
  },
  footerButtonText: {
    color: '#666',
    fontSize: 14,
    fontWeight: '600',
  },
  // Lesson list
  lessonListItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  lessonListCurrent: {
    borderColor: '#2196F3',
    borderWidth: 2,
  },
  lessonListLocked: {
    opacity: 0.6,
  },
  lessonListItemIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#E0E0E0',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  lessonListItemIconText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
  },
  lessonListItemIconCompleted: {
    color: '#4CAF50',
  },
  lessonListItemIconLocked: {
    color: '#999',
  },
  lessonListItemInfo: {
    flex: 1,
  },
  lessonListItemTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 2,
  },
  lessonListTitleLocked: {
    color: '#999',
  },
  lessonListItemMeta: {},
  lessonListItemMetaText: {
    fontSize: 12,
    color: '#999',
  },
  lessonListMetaLocked: {
    color: '#CCC',
  },
  currentIndicator: {
    marginLeft: 8,
  },
  currentIndicatorText: {
    color: '#2196F3',
    fontSize: 12,
  },
  // Lesson card
  lessonCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderLeftWidth: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  lessonCardStatus: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
    borderTopLeftRadius: 12,
    borderBottomLeftRadius: 12,
  },
  lessonCardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 8,
    paddingLeft: 8,
  },
  lessonCardTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    paddingRight: 8,
  },
  lockedIcon: {
    fontSize: 14,
  },
  completedIcon: {
    fontSize: 14,
    color: '#4CAF50',
  },
  lessonCardDescription: {
    fontSize: 13,
    color: '#666',
    lineHeight: 18,
    marginBottom: 12,
    paddingLeft: 8,
  },
  lessonCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 8,
  },
  lessonCardMeta: {
    flexDirection: 'row',
    gap: 12,
  },
  lessonCardDifficulty: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  lessonCardTime: {
    fontSize: 11,
    color: '#999',
  },
  lessonCardProgress: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2196F3',
  },
  lessonCardProgressBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: '#E0E0E0',
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
  },
  lessonCardProgressFill: {
    height: '100%',
    backgroundColor: '#2196F3',
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
  },
});

export default LessonViewer;
