/**
 * Common Styles for StudyLoG.AI Mobile App
 * Reusable style patterns and utilities
 */

import { StyleSheet, ViewStyle, TextStyle, ImageStyle } from 'react-native';
import {
  Spacing,
  BorderRadius,
  Typography,
  Shadows,
} from './theme';

// Common view styles
export const viewStyles: Readonly<{
  container: ViewStyle;
  center: ViewStyle;
  row: ViewStyle;
  rowCenter: ViewStyle;
  rowBetween: ViewStyle;
  card: ViewStyle;
  cardShadow: ViewStyle;
  overlay: ViewStyle;
  fullscreen: ViewStyle;
  scrollContent: ViewStyle;
}> = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: '#DEE2E6',
  },
  cardShadow: {
    backgroundColor: '#FFFFFF',
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    ...Shadows.md,
  },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  fullscreen: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  scrollContent: {
    flexGrow: 1,
    paddingVertical: Spacing.md,
  },
});

// Common text styles
export const textStyles: Readonly<{
  h1: TextStyle;
  h2: TextStyle;
  h3: TextStyle;
  h4: TextStyle;
  body: TextStyle;
  bodySmall: TextStyle;
  caption: TextStyle;
  label: TextStyle;
  subtitle: TextStyle;
  muted: TextStyle;
  link: TextStyle;
  error: TextStyle;
  success: TextStyle;
  warning: TextStyle;
}> = StyleSheet.create({
  h1: {
    fontSize: Typography.fontSize['4xl'],
    fontWeight: Typography.fontWeight.bold as any,
    lineHeight: Typography.fontSize['4xl'] * Typography.lineHeight.tight,
    letterSpacing: -0.5,
  },
  h2: {
    fontSize: Typography.fontSize['3xl'],
    fontWeight: Typography.fontWeight.bold as any,
    lineHeight: Typography.fontSize['3xl'] * Typography.lineHeight.tight,
    letterSpacing: -0.3,
  },
  h3: {
    fontSize: Typography.fontSize['2xl'],
    fontWeight: Typography.fontWeight.semibold as any,
    lineHeight: Typography.fontSize['2xl'] * Typography.lineHeight.tight,
  },
  h4: {
    fontSize: Typography.fontSize.xl,
    fontWeight: Typography.fontWeight.semibold as any,
    lineHeight: Typography.fontSize.xl * Typography.lineHeight.tight,
  },
  body: {
    fontSize: Typography.fontSize.base,
    fontWeight: Typography.fontWeight.regular as any,
    lineHeight: Typography.fontSize.base * Typography.lineHeight.normal,
  },
  bodySmall: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.regular as any,
    lineHeight: Typography.fontSize.sm * Typography.lineHeight.normal,
  },
  caption: {
    fontSize: Typography.fontSize.xs,
    fontWeight: Typography.fontWeight.regular as any,
    lineHeight: Typography.fontSize.xs * Typography.lineHeight.normal,
  },
  label: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.medium as any,
    lineHeight: Typography.fontSize.sm * Typography.lineHeight.normal,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  subtitle: {
    fontSize: Typography.fontSize.lg,
    fontWeight: Typography.fontWeight.medium as any,
    lineHeight: Typography.fontSize.lg * Typography.lineHeight.normal,
  },
  muted: {
    fontSize: Typography.fontSize.base,
    fontWeight: Typography.fontWeight.regular as any,
    lineHeight: Typography.fontSize.base * Typography.lineHeight.normal,
    opacity: 0.6,
  },
  link: {
    fontSize: Typography.fontSize.base,
    fontWeight: Typography.fontWeight.medium as any,
    lineHeight: Typography.fontSize.base * Typography.lineHeight.normal,
    color: '#2196F3',
    textDecorationLine: 'underline',
  },
  error: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.medium as any,
    lineHeight: Typography.fontSize.sm * Typography.lineHeight.normal,
    color: '#EF4444',
  },
  success: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.medium as any,
    lineHeight: Typography.fontSize.sm * Typography.lineHeight.normal,
    color: '#22C55E',
  },
  warning: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.medium as any,
    lineHeight: Typography.fontSize.sm * Typography.lineHeight.normal,
    color: '#F59E0B',
  },
});

// Spacing utilities
export const spacingStyles: Readonly<{
  pXS: ViewStyle;
  pSM: ViewStyle;
  pMD: ViewStyle;
  pLG: ViewStyle;
  pXL: ViewStyle;
  pxMD: ViewStyle;
  pyMD: ViewStyle;
  mXS: ViewStyle;
  mSM: ViewStyle;
  mMD: ViewStyle;
  mLG: ViewStyle;
  mxAuto: ViewStyle;
  mySM: ViewStyle;
  gapSM: ViewStyle;
  gapMD: ViewStyle;
  gapLG: ViewStyle;
}> = StyleSheet.create({
  pXS: { padding: Spacing.xs },
  pSM: { padding: Spacing.sm },
  pMD: { padding: Spacing.md },
  pLG: { padding: Spacing.lg },
  pXL: { padding: Spacing.xl },
  pxMD: { paddingHorizontal: Spacing.md },
  pyMD: { paddingVertical: Spacing.md },
  mXS: { margin: Spacing.xs },
  mSM: { margin: Spacing.sm },
  mMD: { margin: Spacing.md },
  mLG: { margin: Spacing.lg },
  mxAuto: { marginHorizontal: 'auto' },
  mySM: { marginVertical: Spacing.sm },
  gapSM: { gap: Spacing.sm },
  gapMD: { gap: Spacing.md },
  gapLG: { gap: Spacing.lg },
});

// Border utilities
export const borderStyles: Readonly<{
  roundedSM: ViewStyle;
  roundedMD: ViewStyle;
  roundedLG: ViewStyle;
  roundedXL: ViewStyle;
  roundedFull: ViewStyle;
  border: ViewStyle;
  borderB: ViewStyle;
  borderT: ViewStyle;
}> = StyleSheet.create({
  roundedSM: { borderRadius: BorderRadius.sm },
  roundedMD: { borderRadius: BorderRadius.md },
  roundedLG: { borderRadius: BorderRadius.lg },
  roundedXL: { borderRadius: BorderRadius.xl },
  roundedFull: { borderRadius: BorderRadius.full },
  border: { borderWidth: 1, borderColor: '#DEE2E6' },
  borderB: { borderBottomWidth: 1, borderBottomColor: '#DEE2E6' },
  borderT: { borderTopWidth: 1, borderTopColor: '#DEE2E6' },
});

// Position utilities
export const positionStyles: Readonly<{
  relative: ViewStyle;
  absolute: ViewStyle;
  absoluteTop: ViewStyle;
  absoluteBottom: ViewStyle;
  absoluteFill: ViewStyle;
}> = StyleSheet.create({
  relative: { position: 'relative' },
  absolute: { position: 'absolute' },
  absoluteTop: { position: 'absolute', top: 0, left: 0, right: 0 },
  absoluteBottom: { position: 'absolute', bottom: 0, left: 0, right: 0 },
  absoluteFill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
});

// Layout utilities
export const layoutStyles: Readonly<{
  flex1: ViewStyle;
  flex2: ViewStyle;
  flexRow: ViewStyle;
  flexCol: ViewStyle;
  flexWrap: ViewStyle;
  justifyStart: ViewStyle;
  justifyCenter: ViewStyle;
  justifyEnd: ViewStyle;
  justifyBetween: ViewStyle;
  itemsStart: ViewStyle;
  itemsCenter: ViewStyle;
  itemsEnd: ViewStyle;
  selfStart: ViewStyle;
  selfCenter: ViewStyle;
  selfEnd: ViewStyle;
  fullWidth: ViewStyle;
  halfWidth: ViewStyle;
}> = StyleSheet.create({
  flex1: { flex: 1 },
  flex2: { flex: 2 },
  flexRow: { flexDirection: 'row' },
  flexCol: { flexDirection: 'column' },
  flexWrap: { flexWrap: 'wrap' },
  justifyStart: { justifyContent: 'flex-start' },
  justifyCenter: { justifyContent: 'center' },
  justifyEnd: { justifyContent: 'flex-end' },
  justifyBetween: { justifyContent: 'space-between' },
  itemsStart: { alignItems: 'flex-start' },
  itemsCenter: { alignItems: 'center' },
  itemsEnd: { alignItems: 'flex-end' },
  selfStart: { alignSelf: 'flex-start' },
  selfCenter: { alignSelf: 'center' },
  selfEnd: { alignSelf: 'flex-end' },
  fullWidth: { width: '100%' },
  halfWidth: { width: '50%' },
});

// Animation styles
export const animationStyles: Readonly<{
  fadeIn: ViewStyle;
  slideUp: ViewStyle;
  scaleIn: ViewStyle;
}> = StyleSheet.create({
  fadeIn: {
    opacity: 0,
  },
  slideUp: {
    transform: [{ translateY: 20 }],
  },
  scaleIn: {
    transform: [{ scale: 0.95 }],
  },
});

// Combine all styles
export const commonStyles = StyleSheet.create({
  ...viewStyles,
  ...textStyles,
  ...spacingStyles,
  ...borderStyles,
  ...positionStyles,
  ...layoutStyles,
  ...animationStyles,
});

// Dark mode compatible style creator
export interface ThemedStyleProps {
  isDark: boolean;
}

export function createThemedStyles<T extends StyleSheet.NamedStyles<T>>(
  styleFn: (props: ThemedStyleProps) => T
): (isDark: boolean) => T {
  return (isDark: boolean) => styleFn({ isDark });
}

// Style composition utility
export function composeStyles<T extends ViewStyle | TextStyle | ImageStyle>(
  ...styles: (T | false | undefined | null)[]
): T {
  return StyleSheet.flatten(
    styles.filter((s): s is T => s !== false && s !== undefined && s !== null)
  ) as T;
}

export default {
  viewStyles,
  textStyles,
  spacingStyles,
  borderStyles,
  positionStyles,
  layoutStyles,
  animationStyles,
  commonStyles,
  createThemedStyles,
  composeStyles,
};
