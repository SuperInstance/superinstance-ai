/**
 * TabNavigator Component
 *
 * Bottom tab navigation for the StudyLoG.AI mobile application.
 * Uses React Navigation with Material Design-inspired tab bar.
 */

import React, { useMemo } from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { View, Text, StyleSheet, Platform } from 'react-native';
import { useTheme } from '../../styles/theme';
import type { RootStackParamList } from './AppNavigator';

// Tab Navigator
const Tab = createBottomTabNavigator();

// Tab configuration
export interface TabConfig {
  name: keyof RootStackParamList;
  label: string;
  icon: string;
  component: React.ComponentType<any>;
}

// Main tabs configuration
const mainTabs: TabConfig[] = [
  {
    name: 'Home',
    label: 'Home',
    icon: '🏠',
    component: () => null, // Placeholder
  },
  {
    name: 'CognitiveMill',
    label: 'Learn',
    icon: '🧠',
    component: () => null, // Placeholder
  },
  {
    name: 'Agents',
    label: 'Agents',
    icon: '🤖',
    component: () => null, // Placeholder
  },
  {
    name: 'Bazaar',
    label: 'Bazaar',
    icon: '🏪',
    component: () => null, // Placeholder
  },
  {
    name: 'Settings',
    label: 'Settings',
    icon: '⚙️',
    component: () => null, // Placeholder,
  },
];

// Badge count for tabs (notifications, etc.)
export interface TabBadge {
  [key: string]: number | undefined;
}

// Props interface
export interface TabNavigatorProps {
  tabs?: TabConfig[];
  badges?: TabBadge;
  initialRouteName?: keyof RootStackParamList;
}

// Create tab icon component
interface TabIconProps {
  icon: string;
  focused: boolean;
  color: string;
  size: number;
  badge?: number;
}

const TabIcon: React.FC<TabIconProps> = React.memo((props) => {
  const { icon, focused, color, size, badge } = props;

  return (
    <View style={styles.iconContainer}>
      <Text style={{ fontSize: size, color }}>{icon}</Text>
      {badge && badge > 0 && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>
            {badge > 99 ? '99+' : badge}
          </Text>
        </View>
      )}
    </View>
  );
});

TabIcon.displayName = 'TabIcon';

// Create tab label component
interface TabLabelProps {
  label: string;
  focused: boolean;
  color: string;
}

const TabLabel: React.FC<TabLabelProps> = React.memo((props) => {
  const { label, focused, color } = props;

  return (
    <Text style={[styles.tabLabel, { color }]}>
      {label}
    </Text>
  );
});

TabLabel.displayName = 'TabLabel';

/**
 * TabNavigator Component
 *
 * Bottom tab navigation with icons, labels, and badge support.
 */
export const TabNavigator: React.FC<TabNavigatorProps> = React.memo((props) => {
  const {
    tabs = mainTabs,
    badges = {},
    initialRouteName = 'Home',
  } = props;

  const theme = useTheme();

  // Tab bar style
  const tabBarStyle = useMemo(() => ({
    backgroundColor: theme.colors.background.primary,
    borderTopColor: theme.colors.border.default,
    borderTopWidth: 1,
    height: Platform.OS === 'ios' ? 88 : 64,
    paddingBottom: Platform.OS === 'ios' ? 28 : 8,
    paddingTop: 8,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  }), [theme]);

  // Tab screen options
  const screenOptions = useMemo(() => ({
    headerShown: false,
    tabBarIcon: ({ color, focused }: { color: string; focused: boolean }) => {
      const route = useRoute();
      const tab = tabs.find((t) => t.name === route.name);
      if (!tab) return null;

      return (
        <TabIcon
          icon={tab.icon}
          focused={focused}
          color={color}
          size={24}
          badge={badges[tab.name]}
        />
      );
    },
    tabBarLabel: ({ color, focused }: { color: string; focused: boolean }) => {
      const route = useRoute();
      const tab = tabs.find((t) => t.name === route.name);
      if (!tab) return null;

      return <TabLabel label={tab.label} focused={focused} color={color} />;
    },
    tabBarActiveTintColor: theme.colors.primary[500],
    tabBarInactiveTintColor: theme.colors.text.tertiary,
    tabBarStyle,
    tabBarHideOnKeyboard: true,
  }), [tabs, badges, theme, tabBarStyle]);

  return (
    <Tab.Navigator
      initialRouteName={initialRouteName}
      screenOptions={screenOptions as any}
    >
      {tabs.map((tab) => (
        <Tab.Screen
          key={tab.name}
          name={tab.name}
          component={tab.component}
        />
      ))}
    </Tab.Navigator>
  );
});

TabNavigator.displayName = 'TabNavigator';

// Need to import useRoute
import { useRoute } from '@react-navigation/native';

// Learning Stage Tabs - for switching between learning stages
export interface LearningStageTab {
  id: string;
  label: string;
  icon: string;
  color: string;
}

const learningStageTabs: LearningStageTab[] = [
  { id: 'cognitive-mill', label: 'Cognitive Mill', icon: '🧠', color: '#FF6B6B' },
  { id: 'intelligence-ranch', label: 'Ranch', icon: '🏠', color: '#4ECDC4' },
  { id: 'sitka-sound', label: 'Sitka Sound', icon: '🌊', color: '#45B7D1' },
  { id: 'digital-twins', label: 'Twins', icon: '🔮', color: '#96CEB4' },
];

export interface LearningStageTabsProps {
  activeStage: string;
  onStageChange: (stageId: string) => void;
  stages?: LearningStageTab[];
}

export const LearningStageTabs: React.FC<LearningStageTabsProps> = React.memo((props) => {
  const {
    activeStage,
    onStageChange,
    stages = learningStageTabs,
  } = props;

  const theme = useTheme();

  return (
    <View style={[styles.stageTabsContainer, { borderBottomColor: theme.colors.border.default }]}>
      {stages.map((stage) => {
        const isActive = activeStage === stage.id;
        return (
          <View key={stage.id} style={styles.stageTab}>
            <Pressable
              onPress={() => onStageChange(stage.id)}
              style={({ pressed }) => [
                styles.stageTabButton,
                isActive && { borderBottomColor: stage.color },
                pressed && { opacity: 0.7 },
              ]}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
            >
              <Text style={[
                styles.stageTabIcon,
                isActive && { opacity: 1 },
                !isActive && { opacity: 0.5 },
              ]}>
                {stage.icon}
              </Text>
              <Text style={[
                styles.stageTabLabel,
                isActive && { color: stage.color },
                !isActive && { color: theme.colors.text.tertiary },
              ]}>
                {stage.label}
              </Text>
              {isActive && (
                <View style={[styles.stageIndicator, { backgroundColor: stage.color }]} />
              )}
            </Pressable>
          </View>
        );
      })}
    </View>
  );
});

LearningStageTabs.displayName = 'LearningStageTabs';

import { Pressable } from 'react-native';

// Sub-tab navigation for within screens
export interface SubTab {
  id: string;
  label: string;
}

export interface SubTabNavProps {
  tabs: SubTab[];
  activeTab: string;
  onTabChange: (tabId: string) => void;
  variant?: 'default' | 'pill' | 'underline';
}

export const SubTabNav: React.FC<SubTabNavProps> = React.memo((props) => {
  const {
    tabs,
    activeTab,
    onTabChange,
    variant = 'default',
  } = props;

  const theme = useTheme();

  if (variant === 'pill') {
    return (
      <View style={styles.pillContainer}>
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <Pressable
              key={tab.id}
              onPress={() => onTabChange(tab.id)}
              style={({ pressed }) => [
                styles.pillTab,
                isActive && {
                  backgroundColor: theme.colors.primary[500],
                },
                pressed && { opacity: 0.8 },
              ]}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
            >
              <Text style={[
                styles.pillTabLabel,
                isActive && { color: '#FFFFFF' },
                !isActive && { color: theme.colors.text.secondary },
              ]}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    );
  }

  if (variant === 'underline') {
    return (
      <View style={[styles.underlineContainer, { borderBottomColor: theme.colors.border.default }]}>
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <Pressable
              key={tab.id}
              onPress={() => onTabChange(tab.id)}
              style={({ pressed }) => [
                styles.underlineTab,
                pressed && { opacity: 0.7 },
              ]}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
            >
              <Text style={[
                styles.underlineTabLabel,
                isActive && { color: theme.colors.primary[500] },
                !isActive && { color: theme.colors.text.secondary },
              ]}>
                {tab.label}
              </Text>
              {isActive && (
                <View style={[styles.underlineIndicator, { backgroundColor: theme.colors.primary[500] }]} />
              )}
            </Pressable>
          );
        })}
      </View>
    );
  }

  // Default variant
  return (
    <View style={[styles.defaultContainer, { backgroundColor: theme.colors.background.secondary }]}>
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <Pressable
            key={tab.id}
            onPress={() => onTabChange(tab.id)}
            style={({ pressed }) => [
              styles.defaultTab,
              isActive && { backgroundColor: theme.colors.background.primary },
              pressed && { opacity: 0.7 },
            ]}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
          >
            <Text style={[
              styles.defaultTabLabel,
              isActive && { color: theme.colors.primary[500] },
              !isActive && { color: theme.colors.text.secondary },
            ]}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
});

SubTabNav.displayName = 'SubTabNav';

// Styles
const styles = StyleSheet.create({
  iconContainer: {
    position: 'relative',
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -8,
    backgroundColor: '#FF4444',
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: 'bold',
    lineHeight: 12,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '500',
  },
  stageTabsContainer: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  stageTab: {
    flex: 1,
  },
  stageTabButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  stageTabIcon: {
    fontSize: 18,
    marginRight: 6,
  },
  stageTabLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  stageIndicator: {
    position: 'absolute',
    bottom: 0,
    left: '50%',
    transform: [{ translateX: -1 }],
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  pillContainer: {
    flexDirection: 'row',
    backgroundColor: '#F0F0F0',
    borderRadius: 8,
    padding: 4,
    gap: 4,
  },
  pillTab: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 6,
    alignItems: 'center',
  },
  pillTabLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  underlineContainer: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  underlineTab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  underlineTabLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  underlineIndicator: {
    position: 'absolute',
    bottom: 0,
    left: '25%',
    right: '25%',
    height: 2,
  },
  defaultContainer: {
    flexDirection: 'row',
    borderRadius: 8,
    padding: 4,
  },
  defaultTab: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 6,
    alignItems: 'center',
  },
  defaultTabLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
});

export default TabNavigator;
