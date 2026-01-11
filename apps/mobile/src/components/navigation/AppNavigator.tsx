/**
 * AppNavigator Component
 *
 * Main navigation container for the StudyLoG.AI mobile application.
 * Uses React Navigation with stack navigation and deep linking support.
 */

import React, { useMemo } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator, StackNavigationOptions } from '@react-navigation/stack';
import { LinkingOptions } from '@react-navigation/native';
import { useTheme } from '../../styles/theme';

// Import screens (these would be defined elsewhere in the app)
// import { HomeScreen, CognitiveMillScreen, AgentsScreen, etc. } from '../../screens';

// Stack Navigator
const Stack = createStackNavigator();

// Navigation types
export type RootStackParamList = {
  // Auth flows
  Welcome: undefined;
  Login: undefined;
  Register: undefined;
  ForgotPassword: undefined;

  // Main app
  Home: undefined;
  CognitiveMill: { lessonId?: string };
  IntelligenceRanch: undefined;
  SitkaSound: undefined;
  DigitalTwins: undefined;

  // Agent screens
  Agents: undefined;
  AgentDetail: { agentId: string };
  AgentTraining: { agentId: string };
  AgentBreeding: { agent1Id?: string; agent2Id?: string };
  AgentInventory: undefined;

  // Learning screens
  Lesson: { lessonId: string; stage: string };
  Quiz: { lessonId: string };
  Achievements: undefined;
  Progress: undefined;
  SkillTree: undefined;

  // Bazaar
  Bazaar: { category?: string };
  AssetDetail: { assetId: string };
  Publish: undefined;

  // Settings
  Settings: undefined;
  Profile: undefined;
  Account: undefined;
  Preferences: undefined;
  About: undefined;
};

// Screen configuration
export interface ScreenConfig {
  name: keyof RootStackParamList;
  component: React.ComponentType<any>;
  options?: StackNavigationOptions;
}

// Default screen options
const defaultScreenOptions = (theme: any): StackNavigationOptions => ({
  headerStyle: {
    backgroundColor: theme.colors.background.primary,
    elevation: 0,
    shadowOpacity: 0,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border.default,
  },
  headerTintColor: theme.colors.text.primary,
  headerTitleStyle: {
    fontSize: theme.typography.fontSize.lg,
    fontWeight: theme.typography.fontWeight.semibold as any,
  },
  headerBackTitleVisible: false,
  cardStyle: {
    backgroundColor: theme.colors.background.primary,
  },
});

// Auth screens - shown when not authenticated
const authScreens: ScreenConfig[] = [
  {
    name: 'Welcome',
    component: () => null, // Placeholder
    options: { headerShown: false },
  },
  {
    name: 'Login',
    component: () => null, // Placeholder
    options: { title: 'Sign In' },
  },
  {
    name: 'Register',
    component: () => null, // Placeholder
    options: { title: 'Create Account' },
  },
  {
    name: 'ForgotPassword',
    component: () => null, // Placeholder
    options: { title: 'Reset Password' },
  },
];

// Main app screens - shown when authenticated
const mainScreens: ScreenConfig[] = [
  {
    name: 'Home',
    component: () => null, // Placeholder
    options: { title: 'StudyLoG.AI' },
  },
  {
    name: 'CognitiveMill',
    component: () => null, // Placeholder
    options: { title: 'Cognitive Mill' },
  },
  {
    name: 'IntelligenceRanch',
    component: () => null, // Placeholder
    options: { title: 'Intelligence Ranch' },
  },
  {
    name: 'SitkaSound',
    component: () => null, // Placeholder
    options: { title: 'Sitka Sound' },
  },
  {
    name: 'DigitalTwins',
    component: () => null, // Placeholder
    options: { title: 'Digital Twins' },
  },
  {
    name: 'Agents',
    component: () => null, // Placeholder
    options: { title: 'My Agents' },
  },
  {
    name: 'AgentDetail',
    component: () => null, // Placeholder
    options: { title: 'Agent Details' },
  },
  {
    name: 'AgentTraining',
    component: () => null, // Placeholder
    options: { title: 'Training' },
  },
  {
    name: 'AgentBreeding',
    component: () => null, // Placeholder
    options: { title: 'Breed Agents' },
  },
  {
    name: 'AgentInventory',
    component: () => null, // Placeholder
    options: { title: 'Agent Collection' },
  },
  {
    name: 'Lesson',
    component: () => null, // Placeholder
    options: { title: 'Lesson' },
  },
  {
    name: 'Quiz',
    component: () => null, // Placeholder
    options: { title: 'Quiz' },
  },
  {
    name: 'Achievements',
    component: () => null, // Placeholder
    options: { title: 'Achievements' },
  },
  {
    name: 'Progress',
    component: () => null, // Placeholder
    options: { title: 'My Progress' },
  },
  {
    name: 'SkillTree',
    component: () => null, // Placeholder
    options: { title: 'Skill Tree' },
  },
  {
    name: 'Bazaar',
    component: () => null, // Placeholder
    options: { title: 'Bazaar' },
  },
  {
    name: 'AssetDetail',
    component: () => null, // Placeholder
    options: { title: 'Asset Details' },
  },
  {
    name: 'Publish',
    component: () => null, // Placeholder
    options: { title: 'Publish Content' },
  },
  {
    name: 'Settings',
    component: () => null, // Placeholder
    options: { title: 'Settings' },
  },
  {
    name: 'Profile',
    component: () => null, // Placeholder
    options: { title: 'Profile' },
  },
  {
    name: 'Account',
    component: () => null, // Placeholder
    options: { title: 'Account' },
  },
  {
    name: 'Preferences',
    component: () => null, // Placeholder
    options: { title: 'Preferences' },
  },
  {
    name: 'About',
    component: () => null, // Placeholder
    options: { title: 'About' },
  },
];

// Deep linking configuration
const linking: LinkingOptions<RootStackParamList> = {
  prefixes: ['studylog://', 'https://studylog.ai'],
  config: {
    screens: {
      Welcome: '',
      Login: 'login',
      Register: 'register',
      Home: 'home',
      CognitiveMill: 'cognitive-mill',
      IntelligenceRanch: 'intelligence-ranch',
      SitkaSound: 'sitka-sound',
      DigitalTwins: 'digital-twins',
      Agents: 'agents',
      AgentDetail: 'agents/:agentId',
      Lesson: 'lesson/:lessonId',
      Quiz: 'quiz/:lessonId',
      Bazaar: 'bazaar',
      AssetDetail: 'asset/:assetId',
      Settings: 'settings',
    },
  },
};

// Props interface
export interface AppNavigatorProps {
  isAuthenticated?: boolean;
  initialRouteName?: keyof RootStackParamList;
}

/**
 * AppNavigator Component
 *
 * Main navigation container with stack navigation.
 * Renders different screens based on authentication state.
 */
export const AppNavigator: React.FC<AppNavigatorProps> = React.memo((props) => {
  const {
    isAuthenticated = true,
    initialRouteName = isAuthenticated ? 'Home' : 'Welcome',
  } = props;

  const theme = useTheme();

  const screenOptions = useMemo(
    () => defaultScreenOptions(theme),
    [theme]
  );

  const screens = isAuthenticated ? mainScreens : authScreens;

  return (
    <NavigationContainer linking={linking} theme={theme as any}>
      <Stack.Navigator
        initialRouteName={initialRouteName}
        screenOptions={screenOptions}
      >
        {screens.map((screen) => (
          <Stack.Screen
            key={screen.name}
            name={screen.name}
            component={screen.component}
            options={screen.options}
          />
        ))}
      </Stack.Navigator>
    </NavigationContainer>
  );
});

AppNavigator.displayName = 'AppNavigator';

// Auth Navigator - for non-authenticated users
export const AuthNavigator: React.FC = () => {
  const theme = useTheme();
  const screenOptions = useMemo(() => defaultScreenOptions(theme), [theme]);

  return (
    <Stack.Navigator
      initialRouteName="Welcome"
      screenOptions={screenOptions}
    >
      {authScreens.map((screen) => (
        <Stack.Screen
          key={screen.name}
          name={screen.name}
          component={screen.component}
          options={screen.options}
        />
      ))}
    </Stack.Navigator>
  );
};

AuthNavigator.displayName = 'AuthNavigator';

// Main Navigator - for authenticated users
export const MainNavigator: React.FC<Omit<AppNavigatorProps, 'isAuthenticated'>> = (props) => {
  const { initialRouteName = 'Home' } = props;
  const theme = useTheme();
  const screenOptions = useMemo(() => defaultScreenOptions(theme), [theme]);

  return (
    <Stack.Navigator
      initialRouteName={initialRouteName}
      screenOptions={screenOptions}
    >
      {mainScreens.map((screen) => (
        <Stack.Screen
          key={screen.name}
          name={screen.name}
          component={screen.component}
          options={screen.options}
        />
      ))}
    </Stack.Navigator>
  );
};

MainNavigator.displayName = 'MainNavigator';

export default AppNavigator;
