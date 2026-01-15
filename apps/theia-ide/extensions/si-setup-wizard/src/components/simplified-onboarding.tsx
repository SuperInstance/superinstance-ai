import * as React from 'react';
import { observer } from '@theia/core/lib/react-observation';
import { useInject } from '@theia/core/lib/react-utils';
import {
  Zap,
  Rocket,
  Sparkles,
  Users,
  BookOpen,
  Target,
  CheckCircle,
  Play,
  Settings,
  Accessibility,
  Globe,
  Code,
  Palette,
  Gamepad
} from 'lucide-react';
import { Button } from '@superinstance/ui-components';
import {
  NaturalLanguageProcessor,
  UserAssessment,
  TemplateEngine,
  ProgressiveDisclosure,
  useUserAssessment,
  useNaturalLanguage,
  useGuidance
} from '@superinstance/ease-of-use-toolkit';

interface SimplifiedOnboardingProps {
  onComplete: (config: OnboardingConfig) => void;
  onCancel: () => void;
}

interface OnboardingConfig {
  profile: {
    name: string;
    experience: 'beginner' | 'intermediate' | 'advanced' | 'expert';
    goals: string[];
    interests: string[];
  };
  preferences: {
    interface: 'simple' | 'moderate' | 'advanced';
    guidance: 'minimal' | 'guided' | 'detailed';
    accessibility: {
      highContrast: boolean;
      reducedMotion: boolean;
      textSize: 'sm' | 'base' | 'lg';
    };
  };
  project: {
    type: 'game' | 'app' | 'web' | 'other';
    template: string;
    customization: Record<string, any>;
  };
  ai: {
    voiceEnabled: boolean;
    naturalLanguage: boolean;
    assistance: boolean;
  };
}

interface OnboardingStep {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  component: React.ReactNode;
  required: boolean;
}

export const SimplifiedOnboarding = observer((props: SimplifiedOnboardingProps) => {
  const { onComplete, onCancel } = props;

  // State management
  const [currentStep, setCurrentStep] = React.useState(0);
  const [config, setConfig] = React.useState<Partial<OnboardingConfig>>({});
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [useVoiceInput, setUseVoiceInput] = React.useState(false);

  // Inject services
  const nlpProcessor = useInject(NaturalLanguageProcessor);
  const templateEngine = useInject(TemplateEngine);
  const progressiveDisclosure = useInject(ProgressiveDisclosure);

  // Custom hooks
  const { assessUser } = useUserAssessment();
  const { processInput } = useNaturalLanguage();
  const { requestGuidance } = useGuidance();

  // Define onboarding steps
  const [onboardingSteps, setOnboardingSteps] = React.useState<OnboardingStep[]>([
    {
      id: 'welcome',
      title: 'Welcome to SuperInstance.AI!',
      description: 'Let\'s get you set up in just a few simple steps',
      icon: <Rocket size={24} />,
      component: <WelcomeStep onNext={() => setCurrentStep(1)} />,
      required: true
    },
    {
      id: 'magic-creation',
      title: 'What do you want to create?',
      description: 'Tell us your creative vision in your own words',
      icon: <Sparkles size={24} />,
      component: <MagicCreationStep onComplete={(creation) => setConfig(prev => ({ ...prev, profile: creation }))} />,
      required: true
    },
    {
      id: 'experience',
      title: 'What\'s your experience level?',
      description: 'We\'ll adapt the interface to match your skills',
      icon: <Target size={24} />,
      component: <ExperienceStep onSelect={(experience) => setConfig(prev => ({ ...prev, profile: { ...prev.profile, experience } }))} />,
      required: true
    },
    {
      id: 'accessibility',
      title: 'Accessibility Preferences',
      description: 'Customize your experience for comfort and accessibility',
      icon: <Accessibility size={24} />,
      component: <AccessibilityStep
        preferences={config.preferences?.accessibility || { highContrast: false, reducedMotion: false, textSize: 'base' }}
        onChange={(prefs) => setConfig(prev => ({ ...prev, preferences: { ...prev.preferences, accessibility: prefs } }))}
      />,
      required: false
    },
    {
      id: 'ai-assistance',
      title: 'AI Assistance Preferences',
      description: 'Choose how much AI help you want',
      icon: <Zap size={24} />,
      component: <AIAssistanceStep
        enabled={config.ai?.naturalLanguage || false}
        onToggle={(enabled) => setConfig(prev => ({ ...prev, ai: { ...prev.ai, naturalLanguage: enabled } }))}
      />,
      required: false
    },
    {
      id: 'preview-and-start',
      title: 'Review & Start Creating',
      description: 'Here\'s your personalized setup',
      icon: <Play size={24} />,
      component: <PreviewStep
        config={config as OnboardingConfig}
        onEdit={() => setCurrentStep(Math.max(0, currentStep - 2))}
        onStart={() => handleStart()}
      />,
      required: true
    }
  ]);

  React.useEffect(() => {
    // Adjust steps based on user assessment
    adjustStepsBasedOnAssessment();
  }, []);

  const adjustStepsBasedOnAssessment = async () => {
    try {
      const assessment = await assessUser();

      // Adjust interface complexity based on experience
      if (assessment.experience === 'beginner') {
        setConfig(prev => ({
          ...prev,
          preferences: {
            ...prev.preferences,
            interface: 'simple',
            guidance: 'detailed'
          }
        }));
      }

      // Enable accessibility for certain conditions
      if (assessment.accessibility.needs) {
        setConfig(prev => ({
          ...prev,
          preferences: {
            ...prev.preferences,
            accessibility: {
              highContrast: true,
              reducedMotion: assessment.accessibility.reducedMotion,
              textSize: assessment.accessibility.textSize || 'base'
            }
          }
        }));
      }
    } catch (error) {
      console.error('Error during user assessment:', error);
    }
  };

  const handleStart = async () => {
    setIsProcessing(true);

    try {
      // Complete user assessment
      await assessUser();

      // Generate personalized workspace
      await generatePersonalizedWorkspace();

      // Complete onboarding
      onComplete(config as OnboardingConfig);
    } catch (error) {
      console.error('Error during setup completion:', error);
      // Show error message and allow retry
    } finally {
      setIsProcessing(false);
    }
  };

  const generatePersonalizedWorkspace = async () => {
    if (!config.profile || !config.project) return;

    const workspace = await templateEngine.generateFromMagicCreation({
      concept: config.profile.goals.join(', '),
      user: {
        experience: config.profile.experience,
        preferences: config.preferences || {}
      }
    });

    // Apply progressive disclosure based on skill level
    progressiveDisclosure.configure({
      maxComplexity: config.profile.experience,
      revealRate: 0.3,
      showHints: true
    });
  };

  const handleVoiceInput = async () => {
    if (!useVoiceInput) return;

    try {
      // Voice input would be handled here
      // For now, just enable the option
      setUseVoiceInput(true);
    } catch (error) {
      console.error('Voice input error:', error);
    }
  };

  const currentStepComponent = onboardingSteps[currentStep]?.component;

  return (
    <div className="simplified-onboarding">
      <div className="onboarding-header">
        <div className="progress-bar">
          <div
            className="progress-fill"
            style={{ width: `${((currentStep + 1) / onboardingSteps.length) * 100}%` }}
          />
        </div>
        <div className="step-indicator">
          Step {currentStep + 1} of {onboardingSteps.length}
        </div>
      </div>

      <div className="onboarding-content">
        {isProcessing ? (
          <ProcessingStep />
        ) : currentStepComponent ? (
          currentStepComponent
        ) : (
          <div className="step-placeholder">
            <p>Loading your personalized experience...</p>
          </div>
        )}
      </div>

      <div className="onboarding-navigation">
        <Button
          variant="outline"
          onClick={onCancel}
          disabled={isProcessing}
        >
          Cancel
        </Button>

        <div className="step-navigation">
          {currentStep > 0 && (
            <Button
              variant="ghost"
              onClick={() => setCurrentStep(currentStep - 1)}
              disabled={isProcessing}
            >
              Previous
            </Button>
          )}

          {currentStep < onboardingSteps.length - 1 ? (
            <Button
              onClick={() => setCurrentStep(currentStep + 1)}
              disabled={isProcessing}
            >
              Next
            </Button>
          ) : (
            <Button
              onClick={handleStart}
              disabled={isProcessing || !config.profile || !config.project}
              loading={isProcessing}
            >
              Start Creating
            </Button>
          )}
        </div>
      </div>
    </div>
  );
});

// Step Components

const WelcomeStep = ({ onNext }: { onNext: () => void }) => {
  return (
    <div className="welcome-step">
      <div className="welcome-content">
        <div className="welcome-illustration">
          <Rocket className="rocket-animation" size={64} />
        </div>
        <h1>Welcome to SuperInstance.AI!</h1>
        <p>
          Your journey to becoming a creator starts here. We'll guide you through a simple setup
          process and create a personalized workspace tailored just for you.
        </p>
        <div className="features-grid">
          <div className="feature">
            <Code size={24} />
            <span>Code with AI assistance</span>
          </div>
          <div className="feature">
            <Gamepad size={24} />
            <span>Create games visually</span>
          </div>
          <div className="feature">
            <Users size={24} />
            <span>Collaborate with family</span>
          </div>
          <div className="feature">
            <BookOpen size={24} />
            <span>Learn as you create</span>
          </div>
        </div>
      </div>
      <Button onClick={onNext} size="lg" className="start-button">
        Start Your Journey
        <Play size={16} className="ml-2" />
      </Button>
    </div>
  );
};

const MagicCreationStep = ({ onComplete }: { onComplete: (creation: any) => void }) => {
  const [userInput, setUserInput] = React.useState('');
  const [isAnalyzing, setIsAnalyzing] = React.useState(false);

  const handleAnalyzeCreation = async () => {
    if (!userInput.trim()) return;

    setIsAnalyzing(true);

    try {
      // Process the natural language input
      const result = {
        goals: extractGoals(userInput),
        interests: extractInterests(userInput),
        projectType: inferProjectType(userInput)
      };

      onComplete(result);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const extractGoals = (text: string): string[] => {
    // Simple goal extraction - would use NLP in real implementation
    const goals = [];
    if (text.includes('game') || text.includes('play')) goals.push('Create a game');
    if (text.includes('app') || text.includes('application')) goals.push('Build an application');
    if (text.includes('website') || text.includes('web')) goals.push('Make a website');
    if (text.includes('learn') || text.includes('code')) goals.push('Learn to code');
    return goals.length > 0 ? goals : ['Create something amazing'];
  };

  const extractInterests = (text: string): string[] => {
    // Simple interest extraction
    const interests = [];
    if (text.includes('platform') || text.includes('2d')) interests.push('2D Platformer');
    if (text.includes('puzzle')) interests.push('Puzzle');
    if (text.includes('rpg')) interests.push('RPG');
    if (text.includes('adventure')) interests.push('Adventure');
    return interests.length > 0 ? interests : ['General'];
  };

  const inferProjectType = (text: string): 'game' | 'app' | 'web' | 'other' => {
    if (text.includes('game')) return 'game';
    if (text.includes('app')) return 'app';
    if (text.includes('website') || text.includes('web')) return 'web';
    return 'other';
  };

  return (
    <div className="magic-creation-step">
      <h2>What do you want to create?</h2>
      <p>
        Describe your creative idea in your own words. Don't worry about technical details -
        we'll help you bring your vision to life!
      </p>

      <div className="creation-input">
        <textarea
          value={userInput}
          onChange={(e) => setUserInput(e.target.value)}
          placeholder="I want to create a platformer game where..."
          rows={4}
        />
        <Button
          onClick={handleAnalyzeCreation}
          disabled={!userInput.trim() || isAnalyzing}
          loading={isAnalyzing}
          className="analyze-button"
        >
          {isAnalyzing ? 'Analyzing...' : 'Analyze My Idea'}
          <Sparkles size={16} className="ml-2" />
        </Button>
      </div>

      <div className="creation-examples">
        <h3>Examples:</h3>
        <div className="example-cards">
          <div className="example-card">
            <Gamepad size={20} />
            <p>"I want to make a simple platformer game with a character that can jump"</p>
          </div>
          <div className="example-card">
            <Palette size={20} />
            <p>"Create an adventure game with puzzles and treasure hunting"</p>
          </div>
          <div className="example-card">
            <Code size={20} />
            <p>"Build a web app that helps people organize their tasks"</p>
          </div>
        </div>
      </div>
    </div>
  );
};

const ExperienceStep = ({ onSelect }: { onSelect: (experience: string) => void }) => {
  const experienceLevels = [
    {
      id: 'beginner',
      label: 'Just Starting',
      description: 'I\'m new to coding and game creation',
      icon: <BookOpen size={24} />
    },
    {
      id: 'intermediate',
      label: 'Some Experience',
      description: 'I\'ve created projects before',
      icon: <Target size={24} />
    },
    {
      id: 'advanced',
      label: 'Experienced',
      description: 'I\'m comfortable with complex projects',
      icon: <Code size={24} />
    },
    {
      id: 'expert',
      label: 'Professional',
      description: 'I develop applications professionally',
      icon: <Zap size={24} />
    }
  ];

  return (
    <div className="experience-step">
      <h2>What's your experience level?</h2>
      <p>
        This helps us customize the interface and provide the right amount of guidance
        for your skill level.
      </p>

      <div className="experience-options">
        {experienceLevels.map((level) => (
          <div
            key={level.id}
            className="experience-card"
            onClick={() => onSelect(level.id)}
          >
            <div className="experience-icon">
              {level.icon}
            </div>
            <div className="experience-content">
              <h3>{level.label}</h3>
              <p>{level.description}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const AccessibilityStep = ({
  preferences,
  onChange
}: {
  preferences: { highContrast: boolean; reducedMotion: boolean; textSize: 'sm' | 'base' | 'lg' };
  onChange: (prefs: { highContrast: boolean; reducedMotion: boolean; textSize: 'sm' | 'base' | 'lg' }) => void;
}) => {
  const handlePreferenceChange = (key: string, value: any) => {
    onChange({
      ...preferences,
      [key]: value
    });
  };

  return (
    <div className="accessibility-step">
      <h2>Accessibility Preferences</h2>
      <p>
        Customize your experience for better accessibility and comfort.
        You can always change these later in settings.
      </p>

      <div className="accessibility-options">
        <div className="preference-group">
          <label>High Contrast Mode</label>
          <div className="toggle-container">
            <Button
              variant={preferences.highContrast ? 'default' : 'outline'}
              onClick={() => handlePreferenceChange('highContrast', !preferences.highContrast)}
            >
              {preferences.highContrast ? 'Enabled' : 'Disabled'}
            </Button>
            <span className="preference-description">
              Improves visibility with higher contrast colors
            </span>
          </div>
        </div>

        <div className="preference-group">
          <label>Reduced Motion</label>
          <div className="toggle-container">
            <Button
              variant={preferences.reducedMotion ? 'default' : 'outline'}
              onClick={() => handlePreferenceChange('reducedMotion', !preferences.reducedMotion)}
            >
              {preferences.reducedMotion ? 'Enabled' : 'Disabled'}
            </Button>
            <span className="preference-description">
              Reduces animations for better comfort
            </span>
          </div>
        </div>

        <div className="preference-group">
          <label>Text Size</label>
          <div className="text-size-options">
            {(['sm', 'base', 'lg'] as const).map((size) => (
              <Button
                key={size}
                variant={preferences.textSize === size ? 'default' : 'outline'}
                onClick={() => handlePreferenceChange('textSize', size)}
              >
                {size === 'sm' ? 'Small' : size === 'base' ? 'Medium' : 'Large'}
              </Button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

const AIAssistanceStep = ({
  enabled,
  onToggle
}: {
  enabled: boolean;
  onToggle: (enabled: boolean) => void;
}) => {
  return (
    <div className="ai-assistance-step">
      <h2>AI Assistance Preferences</h2>
      <p>
        Choose how much AI help you want while creating.
        You can adjust these settings anytime.
      </p>

      <div className="ai-options">
        <div className="ai-option">
          <div className="ai-option-header">
            <Zap size={20} />
            <h3>Natural Language Help</h3>
          </div>
          <p>
            Use conversational AI to get help, ask questions, and receive guidance
            in plain English.
          </p>
          <Button
            variant={enabled ? 'default' : 'outline'}
            onClick={() => onToggle(!enabled)}
          >
            {enabled ? 'Enabled' : 'Disabled'}
          </Button>
        </div>

        <div className="ai-option">
          <div className="ai-option-header">
            <Sparkles size={20} />
            <h3>Auto-Complete Suggestions</h3>
          </div>
          <p>
            Get intelligent suggestions as you type, helping you code faster and learn better patterns.
          </p>
          <Button variant="default">
            Enabled
          </Button>
        </div>

        <div className="ai-option">
          <div className="ai-option-header">
            <Target size={20} />
            <h3>Error Prevention</h3>
          </div>
          <p>
            AI detects potential errors before they happen and suggests fixes proactively.
          </p>
          <Button variant="default">
            Enabled
          </Button>
        </div>
      </div>
    </div>
  );
};

const PreviewStep = ({
  config,
  onEdit,
  onStart
}: {
  config: OnboardingConfig;
  onEdit: () => void;
  onStart: () => void;
}) => {
  return (
    <div className="preview-step">
      <h2>Your Personalized Setup</h2>
      <p>
        Here's how we'll configure SuperInstance.AI for you.
        You can always change these settings later.
      </p>

      <div className="preview-summary">
        <div className="summary-section">
          <h3>Creative Goals</h3>
          <ul>
            {config.profile?.goals.map((goal, index) => (
              <li key={index}>
                <CheckCircle size={16} className="mr-2" />
                {goal}
              </li>
            ))}
          </ul>
        </div>

        <div className="summary-section">
          <h3>Experience Level</h3>
          <p>{config.profile?.experience}</p>
        </div>

        <div className="summary-section">
          <h3>Interface</h3>
          <p>{config.preferences?.interface} mode</p>
        </div>

        <div className="summary-section">
          <h3>Accessibility</h3>
          <ul>
            {config.preferences?.accessibility && (
              <>
                {config.preferences.accessibility.highContrast && (
                  <li><CheckCircle size={16} className="mr-2" />High Contrast</li>
                )}
                {config.preferences.accessibility.reducedMotion && (
                  <li><CheckCircle size={16} className="mr-2" />Reduced Motion</li>
                )}
                <li><CheckCircle size={16} className="mr-2" />Text Size: {config.preferences.accessibility.textSize}</li>
              </>
            )}
          </ul>
        </div>

        <div className="summary-section">
          <h3>AI Assistance</h3>
          <ul>
            {config.ai?.naturalLanguage && (
              <li><CheckCircle size={16} className="mr-2" />Natural Language Help</li>
            )}
            <li><CheckCircle size={16} className="mr-2" />Auto-Complete Suggestions</li>
            <li><CheckCircle size={16} className="mr-2" />Error Prevention</li>
          </ul>
        </div>
      </div>

      <div className="preview-actions">
        <Button variant="outline" onClick={onEdit}>
          Edit Preferences
        </Button>
        <Button onClick={onStart}>
          Start Creating
          <Play size={16} className="ml-2" />
        </Button>
      </div>
    </div>
  );
};

const ProcessingStep = () => {
  return (
    <div className="processing-step">
      <div className="processing-content">
        <Zap className="processing-icon" size={48} />
        <h2>Setting Up Your Workspace</h2>
        <div className="processing-steps">
          <div className="step">
            <div className="step-indicator active"></div>
            <span>Configuring AI services</span>
          </div>
          <div className="step">
            <div className="step-indicator"></div>
            <span>Loading templates</span>
          </div>
          <div className="step">
            <div className="step-indicator"></div>
            <span>Preparing workspace</span>
          </div>
          <div className="step">
            <div className="step-indicator"></div>
            <span>Starting your journey</span>
          </div>
        </div>
      </div>
    </div>
  );
};