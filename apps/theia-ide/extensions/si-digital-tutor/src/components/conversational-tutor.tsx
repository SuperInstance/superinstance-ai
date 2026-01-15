import * as React from 'react';
import { observer } from '@theia/core/lib/react-observation';
import { useInject } from '@theia/core/lib/react-utils';
import { MessageSquare, Mic, MicOff, BookOpen, Brain, Zap } from 'lucide-react';
import { Button } from '@superinstance/ui-components';
import {
  GuidanceSystem,
  NaturalLanguageProcessor,
  AssistanceEngine,
  InteractiveTutorial,
  LearningModule,
  useAssistance,
  useGuidance,
  useNaturalLanguage
} from '@superinstance/ease-of-use-toolkit';

interface ConversationalTutorProps {
  isVisible: boolean;
  onClose: () => void;
  userId: string;
  context: {
    currentFile?: string;
    currentLine?: number;
    currentProject?: string;
    skills?: string[];
  };
}

interface TutorMessage {
  id: string;
  type: 'user' | 'tutor' | 'system';
  content: string;
  timestamp: Date;
  attachments?: any[];
  actions?: TutorAction[];
}

interface TutorAction {
  id: string;
  type: 'code' | 'navigate' | 'tutorial' | 'explain';
  label: string;
  execute: () => void;
}

export const ConversationalTutor = observer((props: ConversationalTutorProps) => {
  const {
    isVisible,
    onClose,
    userId,
    context
  } = props;

  const [messages, setMessages] = React.useState<TutorMessage[]>([]);
  const [isRecording, setIsRecording] = React.useState(false);
  const [inputText, setInputText] = React.useState('');
  const [isProcessing, setIsProcessing] = React.useState(false);

  // Inject services
  const guidanceSystem = useInject(GuidanceSystem);
  const nlpProcessor = useInject(NaturalLanguageProcessor);
  const assistanceEngine = useInject(AssistanceEngine);

  // Custom hooks from toolkit
  const { provideAssistance } = useAssistance();
  const { requestGuidance } = useGuidance();
  const { processInput, processVoice } = useNaturalLanguage();

  // Initialize tutor session
  React.useEffect(() => {
    if (isVisible) {
      initializeTutorSession();
    }
  }, [isVisible, userId, context]);

  const initializeTutorSession = async () => {
    const welcomeMessage: TutorMessage = {
      id: 'welcome',
      type: 'tutor',
      content: `Hello! I'm your AI tutor. I can help you with coding, explain concepts, guide you through tutorials, or just chat about your project. What would you like to learn today?`,
      timestamp: new Date(),
      actions: [
        {
          id: 'code-help',
          type: 'code',
          label: 'Get coding help',
          execute: () => handleCodeHelpRequest()
        },
        {
          id: 'tutorial',
          type: 'tutorial',
          label: 'Start a tutorial',
          execute: () => startTutorial()
        },
        {
          id: 'explain',
          type: 'explain',
          label: 'Explain concept',
          execute: () => requestExplanation()
        }
      ]
    };

    setMessages([welcomeMessage]);

    // Provide contextual guidance
    await provideContextualAssistance();
  };

  const provideContextualAssistance = async () => {
    if (context.currentFile) {
      const guidance = await requestGuidance({
        currentTask: 'coding',
        userSkill: 'intermediate',
        project: {
          id: context.currentProject || '',
          type: 'game'
        },
        environment: {
          platform: 'web',
          device: { type: 'desktop', capabilities: [] },
          network: 'normal',
          accessibility: {
            screenReader: false,
            highContrast: false,
            reducedMotion: false,
            textToSpeech: false,
            voiceControl: false
          }
        }
      });

      if (guidance.message) {
        addSystemMessage(guidance.message);
      }
    }
  };

  const handleSendMessage = async (text: string) => {
    if (!text.trim()) return;

    // Add user message
    const userMessage: TutorMessage = {
      id: `user-${Date.now()}`,
      type: 'user',
      content: text,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputText('');
    setIsProcessing(true);

    try {
      // Process natural language input
      const nlpResult = await processInput(text, {
        userId,
        context,
        timestamp: new Date()
      });

      // Generate tutor response
      const tutorMessage = await generateTutorResponse(nlpResult);

      setMessages(prev => [...prev, tutorMessage]);
    } catch (error) {
      const errorMessage: TutorMessage = {
        id: `error-${Date.now()}`,
        type: 'system',
        content: `I'm having trouble understanding your request. Could you try rephrasing it?`,
        timestamp: new Date()
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsProcessing(false);
    }
  };

  const generateTutorResponse = async (nlpResult: any): Promise<TutorMessage> => {
    const { intent, confidence, entities } = nlpResult;

    // Generate response based on intent
    switch (intent.name) {
      case 'explain_concept':
        return await handleExplainIntent(entities);

      case 'coding_help':
        return await handleCodingHelpIntent(entities);

      case 'start_tutorial':
        return await handleTutorialIntent(entities);

      case 'debug_issue':
        return await handleDebugIntent(entities);

      default:
        return await handleGeneralIntent(nlpResult);
    }
  };

  const handleExplainIntent = async (entities: any): Promise<TutorMessage> => {
    const concept = entities.find((e: any) => e.type === 'concept')?.value;

    const learningModule: LearningModule = {
      id: 'explain-module',
      title: `Explaining ${concept}`,
      description: `Let me explain ${concept} to you in a simple way.`,
      type: 'micro',
      duration: 300,
      prerequisites: [],
      learningObjectives: [`Understand ${concept}`],
      content: [
        {
          id: 'explanation',
          type: 'text',
          content: generateConceptExplanation(concept)
        }
      ]
    };

    return {
      id: `tutor-${Date.now()}`,
      type: 'tutor',
      content: `I'd be happy to explain ${concept}! Here's a simple explanation:\n\n${generateConceptExplanation(concept)}`,
      timestamp: new Date(),
      attachments: [learningModule],
      actions: [
        {
          id: 'more-detail',
          type: 'explain',
          label: 'Get more details',
          execute: () => handleSendMessage(`Tell me more about ${concept}`)
        },
        {
          id: 'example',
          type: 'code',
          label: 'Show me an example',
          execute: () => handleSendMessage(`Show me an example of ${concept}`)
        }
      ]
    };
  };

  const handleCodingHelpIntent = async (entities: any): Promise<TutorMessage> => {
    const language = entities.find((e: any) => e.type === 'language')?.value;
    const concept = entities.find((e: any) => e.type === 'concept')?.value;

    return {
      id: `tutor-${Date.now()}`,
      type: 'tutor',
      content: `I can help you with ${language} programming for ${concept}! Let me provide some guidance and examples.`,
      timestamp: new Date(),
      actions: [
        {
          id: 'code-example',
          type: 'code',
          label: 'Show code example',
          execute: () => generateCodeExample(language, concept)
        },
        {
          id: 'step-by-step',
          type: 'tutorial',
          label: 'Step-by-step guide',
          execute: () => provideStepByStepGuide(language, concept)
        }
      ]
    };
  };

  const handleTutorialIntent = async (entities: any): Promise<TutorMessage> => {
    const topic = entities.find((e: any) => e.type === 'topic')?.value;

    return {
      id: `tutor-${Date.now()}`,
      type: 'tutor',
      content: `Great! Let's start a tutorial on ${topic}. This will be an interactive learning experience with hands-on exercises.`,
      timestamp: new Date(),
      attachments: [createTutorial(topic)],
      actions: [
        {
          id: 'start-tutorial',
          type: 'tutorial',
          label: 'Start tutorial',
          execute: () => startTutorial(topic)
        }
      ]
    };
  };

  const handleDebugIntent = async (entities: any): Promise<TutorMessage> => {
    const error = entities.find((e: any) => e.type === 'error')?.value;

    return {
      id: `tutor-${Date.now()}`,
      type: 'tutor',
      content: `I can help you debug that error! To provide the best assistance, could you share more details about the error message and where it occurred?`,
      timestamp: new Date(),
      actions: [
        {
          id: 'share-error',
          type: 'code',
          label: 'Share error details',
          execute: () => handleSendMessage('Here are the error details: [paste error message]')
        }
      ]
    };
  };

  const handleGeneralIntent = async (nlpResult: any): Promise<TutorMessage> => {
    return {
      id: `tutor-${Date.now()}`,
      type: 'tutor',
      content: `I'm here to help! I can assist you with:\n\n• Code explanations and examples\n• Step-by-step tutorials\n• Debugging help\n• Concept explanations\n• Project guidance\n\nWhat would you like to learn about?`,
      timestamp: new Date(),
      actions: [
        {
          id: 'coding-help',
          type: 'code',
          label: 'Coding help',
          execute: () => handleSendMessage('I need help with coding')
        },
        {
          id: 'tutorial',
          type: 'tutorial',
          label: 'Start tutorial',
          execute: () => handleSendMessage('Start a tutorial')
        },
        {
          id: 'explain',
          type: 'explain',
          label: 'Explain concept',
          execute: () => handleSendMessage('Explain a concept to me')
        }
      ]
    };
  };

  // Helper functions
  const generateConceptExplanation = (concept: string): string => {
    // This would be replaced with actual concept explanations
    return `${concept} is an important concept in programming. It allows you to [brief explanation]. Understanding ${concept} is crucial for [reason].`;
  };

  const generateCodeExample = (language: string, concept: string): void => {
    handleSendMessage(`Show me a ${language} code example for ${concept}`);
  };

  const provideStepByStepGuide = (language: string, concept: string): void => {
    handleSendMessage(`Give me a step-by-step guide for ${concept} in ${language}`);
  };

  const createTutorial = (topic: string): LearningModule => {
    return {
      id: 'tutorial-module',
      title: `Tutorial: ${topic}`,
      description: `Learn ${topic} through interactive exercises.`,
      type: 'standard',
      duration: 900,
      prerequisites: [],
      learningObjectives: [`Master ${topic}`],
      content: []
    };
  };

  const startTutorial = (topic?: string): void => {
    if (topic) {
      handleSendMessage(`Start tutorial on ${topic}`);
    } else {
      handleSendMessage('I want to start a tutorial');
    }
  };

  const handleCodeHelpRequest = (): void => {
    handleSendMessage('I need coding help');
  };

  const requestExplanation = (): void => {
    handleSendMessage('Explain a concept to me');
  };

  const addSystemMessage = (content: string): void => {
    const systemMessage: TutorMessage = {
      id: `system-${Date.now()}`,
      type: 'system',
      content,
      timestamp: new Date()
    };
    setMessages(prev => [...prev, systemMessage]);
  };

  // Voice recording handlers
  const toggleRecording = async () => {
    if (isRecording) {
      // Stop recording and process
      setIsRecording(false);
      // Process voice input would go here
    } else {
      // Start recording
      setIsRecording(true);
    }
  };

  const handleVoiceInput = async (audioData: any) => {
    try {
      const transcript = await processVoice(audioData, {
        userId,
        context,
        timestamp: new Date()
      });

      if (transcript) {
        handleSendMessage(transcript);
      }
    } catch (error) {
      addSystemMessage('Sorry, I could not understand your voice input. Please try again.');
    }
  };

  if (!isVisible) return null;

  return (
    <div className="conversational-tutor">
      <div className="tutor-header">
        <div className="tutor-title">
          <Brain className="mr-2" size={20} />
          AI Tutor
        </div>
        <Button variant="ghost" size="icon" onClick={onClose}>
          ×
        </Button>
      </div>

      <div className="tutor-messages">
        {messages.map((message) => (
          <div
            key={message.id}
            className={`message ${message.type}`}
          >
            <div className="message-content">
              {message.content}
            </div>
            {message.attachments && (
              <div className="message-attachments">
                {message.attachments.map((attachment, index) => (
                  <div key={index} className="attachment">
                    <BookOpen size={16} />
                    <span>{attachment.title}</span>
                  </div>
                ))}
              </div>
            )}
            {message.actions && (
              <div className="message-actions">
                {message.actions.map((action) => (
                  <Button
                    key={action.id}
                    variant="outline"
                    size="sm"
                    onClick={action.execute}
                  >
                    {action.label}
                  </Button>
                ))}
              </div>
            )}
          </div>
        ))}
        {isProcessing && (
          <div className="message system">
            <div className="message-content">
              <Zap className="inline mr-1 animate-pulse" size={16} />
              Processing your request...
            </div>
          </div>
        )}
      </div>

      <div className="tutor-input">
        <div className="input-group">
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleRecording}
            className={isRecording ? 'recording' : ''}
          >
            {isRecording ? <MicOff size={18} /> : <Mic size={18} />}
          </Button>
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSendMessage(inputText);
              }
            }}
            placeholder="Ask me anything about coding..."
            disabled={isProcessing}
          />
          <Button
            onClick={() => handleSendMessage(inputText)}
            disabled={!inputText.trim() || isProcessing}
          >
            <MessageSquare size={18} />
          </Button>
        </div>
      </div>
    </div>
  );
});