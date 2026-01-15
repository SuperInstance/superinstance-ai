/**
 * First Wonder Experience - The user's first creation journey
 *
 * This is the most critical experience in the awakening system.
 * It must:
 * - Be completed in under 60 seconds
 * - Provide instant gratification
 * - Build immediate confidence
 * - Feel magical and delightful
 * - Leave user wanting more
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mic, Sparkles, Wand2, ArrowRight, CheckCircle, Circle } from 'lucide-react';
import type { FirstWonderConfig } from '../core/types';

// ============================================================================
// FIRST WONDER EXPERIENCE
// ============================================================================

export interface FirstWonderProps {
  onComplete: (creationData: {
    type: string;
    description: string;
    timeSpent: number;
    usedVoice: boolean;
  }) => void;
  config?: Partial<FirstWonderConfig>;
}

export const FirstWonder: React.FC<FirstWonderProps> = ({ onComplete, config }) => {
  const [step, setStep] = useState<StepType>('welcome');
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [startTime] = useState(Date.now());
  const [usedVoice, setUsedVoice] = useState(false);

  const defaultConfig: FirstWonderConfig = {
    welcomeMessage: 'Welcome to SuperInstance.AI, where your imagination becomes reality.',
    welcomeAnimation: 'sparkle',
    firstCreationPrompt: 'What would you like to create? A castle? A dragon? A magical forest?',
    firstCreationExamples: [
      'A red cube',
      'A blue sphere',
      'A green tree',
      'A yellow sun',
    ],
    celebrateFirstCreation: true,
    celebrationDuration: 5,
    suggestNextAction: true,
    nextActionOptions: [
      'Create something else',
      'Modify your creation',
      'Explore the world',
    ],
  };

  const finalConfig = { ...defaultConfig, ...config };

  useEffect(() => {
    // Auto-advance from welcome after 3 seconds
    if (step === 'welcome') {
      const timer = setTimeout(() => {
        setStep('prompt');
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [step]);

  const handleVoiceInput = (text: string) => {
    setTranscript(text);
    setUsedVoice(true);

    // Simulate creation
    setTimeout(() => {
      setStep('creating');
    }, 500);
  };

  const handleTextInput = (text: string) => {
    setTranscript(text);
    setStep('creating');
  };

  const handleCreationComplete = () => {
    const timeSpent = (Date.now() - startTime) / 1000;
    onComplete({
      type: 'first_creation',
      description: transcript,
      timeSpent,
      usedVoice,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-gradient-to-br from-indigo-900 via-purple-900 to-pink-900">
      <div className="absolute inset-0 bg-black/20" />
      <SparkleBackground />

      <div className="relative z-10 h-full flex items-center justify-center p-8">
        <AnimatePresence mode="wait">
          {step === 'welcome' && (
            <WelcomeStep
              key="welcome"
              message={finalConfig.welcomeMessage}
              onNext={() => setStep('prompt')}
            />
          )}

          {step === 'prompt' && (
            <PromptStep
              key="prompt"
              prompt={finalConfig.firstCreationPrompt}
              examples={finalConfig.firstCreationExamples}
              onVoiceInput={handleVoiceInput}
              onTextInput={handleTextInput}
              isListening={isListening}
              setIsListening={setIsListening}
            />
          )}

          {step === 'creating' && (
            <CreatingStep
              key="creating"
              description={transcript}
              onComplete={() => setStep('celebrate')}
            />
          )}

          {step === 'celebrate' && (
            <CelebrateStep
              key="celebrate"
              description={transcript}
              onNext={handleCreationComplete}
              nextOptions={finalConfig.nextActionOptions}
            />
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

type StepType = 'welcome' | 'prompt' | 'creating' | 'celebrate';

// ============================================================================
// WELCOME STEP
// ============================================================================

interface WelcomeStepProps {
  message: string;
  onNext: () => void;
}

const WelcomeStep: React.FC<WelcomeStepProps> = ({ message, onNext }) => {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 1.1 }}
      transition={{ duration: 0.8 }}
      className="text-center max-w-3xl"
    >
      <motion.div
        initial={{ rotate: 0 }}
        animate={{ rotate: 360 }}
        transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
        className="mb-8"
      >
        <Sparkles className="w-32 h-32 text-yellow-300 mx-auto" />
      </motion.div>

      <motion.h1
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="text-6xl font-bold text-white mb-6"
      >
        Welcome to Wonder
      </motion.h1>

      <motion.p
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        className="text-2xl text-white/90 mb-12"
      >
        {message}
      </motion.p>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.7 }}
        className="flex justify-center"
      >
        <div className="flex gap-2">
          {[0, 1, 2].map((i) => (
            <motion.div
              key={i}
              animate={{ scale: [1, 1.2, 1] }}
              transition={{
                duration: 1.5,
                repeat: Infinity,
                delay: i * 0.2,
              }}
              className="w-3 h-3 rounded-full bg-white"
            />
          ))}
        </div>
      </motion.div>
    </motion.div>
  );
};

// ============================================================================
// PROMPT STEP
// ============================================================================

interface PromptStepProps {
  prompt: string;
  examples: string[];
  onVoiceInput: (text: string) => void;
  onTextInput: (text: string) => void;
  isListening: boolean;
  setIsListening: (listening: boolean) => void;
}

const PromptStep: React.FC<PromptStepProps> = ({
  prompt,
  examples,
  onVoiceInput,
  onTextInput,
  isListening,
  setIsListening,
}) => {
  const [textInput, setTextInput] = useState('');

  const startListening = () => {
    setIsListening(true);

    // Simulate voice recognition
    setTimeout(() => {
      const randomExample = examples[Math.floor(Math.random() * examples.length)];
      onVoiceInput(randomExample);
      setIsListening(false);
    }, 2000);
  };

  const handleSubmit = () => {
    if (textInput.trim()) {
      onTextInput(textInput);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 50 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -50 }}
      className="w-full max-w-2xl"
    >
      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', stiffness: 200 }}
        className="bg-white/10 backdrop-blur-lg rounded-3xl p-8 border border-white/20"
      >
        <motion.h2
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-4xl font-bold text-white mb-6 text-center"
        >
          {prompt}
        </motion.h2>

        {/* Voice Input */}
        <motion.button
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.2 }}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={startListening}
          disabled={isListening}
          className={`w-full mb-6 py-8 rounded-2xl font-bold text-xl transition-all ${
            isListening
              ? 'bg-red-500 text-white animate-pulse'
              : 'bg-gradient-to-r from-indigo-500 to-purple-500 text-white hover:from-indigo-600 hover:to-purple-600'
          }`}
        >
          {isListening ? (
            <span className="flex items-center justify-center gap-3">
              <Circle className="w-6 h-6 animate-ping" />
              Listening...
            </span>
          ) : (
            <span className="flex items-center justify-center gap-3">
              <Mic className="w-8 h-8" />
              Speak Your Creation
            </span>
          )}
        </motion.button>

        <div className="text-center text-white/60 mb-6">— or —</div>

        {/* Text Input */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
        >
          <input
            type="text"
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleSubmit()}
            placeholder="Type what you want to create..."
            className="w-full px-6 py-4 rounded-xl bg-white/10 border border-white/20 text-white placeholder-white/50 text-lg focus:outline-none focus:ring-2 focus:ring-white/50"
          />

          <button
            onClick={handleSubmit}
            disabled={!textInput.trim()}
            className="w-full mt-4 py-4 rounded-xl bg-white/20 text-white font-semibold hover:bg-white/30 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Create
          </button>
        </motion.div>

        {/* Examples */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 }}
          className="mt-8"
        >
          <p className="text-white/60 text-center mb-4">Try saying:</p>
          <div className="grid grid-cols-2 gap-3">
            {examples.map((example, i) => (
              <motion.button
                key={i}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.7 + i * 0.1 }}
                onClick={() => onVoiceInput(example)}
                className="px-4 py-3 rounded-xl bg-white/5 hover:bg-white/10 text-white text-sm transition-colors border border-white/10"
              >
                "{example}"
              </motion.button>
            ))}
          </div>
        </motion.div>
      </motion.div>
    </motion.div>
  );
};

// ============================================================================
// CREATING STEP
// ============================================================================

interface CreatingStepProps {
  description: string;
  onComplete: () => void;
}

const CreatingStep: React.FC<CreatingStepProps> = ({ description, onComplete }) => {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(timer);
          setTimeout(onComplete, 500);
          return 100;
        }
        return prev + 2;
      });
    }, 30);

    return () => clearInterval(timer);
  }, [onComplete]);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      className="text-center max-w-2xl"
    >
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
        className="mb-8"
      >
        <Wand2 className="w-32 h-32 text-yellow-300 mx-auto" />
      </motion.div>

      <motion.h2
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="text-4xl font-bold text-white mb-4"
      >
        Creating Magic...
      </motion.h2>

      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.2 }}
        className="text-xl text-white/80 mb-8"
      >
        "{description}"
      </motion.p>

      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${progress}%` }}
        transition={{ duration: 0.3 }}
        className="h-2 bg-white/30 rounded-full overflow-hidden"
      >
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.3 }}
          className="h-full bg-gradient-to-r from-yellow-400 to-orange-500"
        />
      </motion.div>

      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3 }}
        className="text-white/60 mt-4"
      >
        {Math.round(progress)}%
      </motion.p>
    </motion.div>
  );
};

// ============================================================================
// CELEBRATE STEP
// ============================================================================

interface CelebrateStepProps {
  description: string;
  onNext: () => void;
  nextOptions: string[];
}

const CelebrateStep: React.FC<CelebrateStepProps> = ({ description, onNext, nextOptions }) => {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      className="text-center max-w-2xl"
    >
      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', stiffness: 200, delay: 0.2 }}
        className="mb-8"
      >
        <CheckCircle className="w-32 h-32 text-green-400 mx-auto" />
      </motion.div>

      <motion.h2
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="text-5xl font-bold text-white mb-4"
      >
        It's Alive!
      </motion.h2>

      <motion.p
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="text-2xl text-white/90 mb-8"
      >
        You created <span className="font-bold text-yellow-300">"{description}"</span>
      </motion.p>

      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.6 }}
        className="text-lg text-white/70 mb-12"
      >
        Your first creation in under 60 seconds. You're officially a creator now!
      </motion.p>

      <motion.button
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.8 }}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={onNext}
        className="px-12 py-6 bg-gradient-to-r from-green-500 to-emerald-500 text-white text-xl font-bold rounded-2xl hover:from-green-600 hover:to-emerald-600 transition-all shadow-2xl"
      >
        <span className="flex items-center gap-3">
          Continue Your Journey
          <ArrowRight className="w-6 h-6" />
        </span>
      </motion.button>
    </motion.div>
  );
};

// ============================================================================
// SPARKLE BACKGROUND
// ============================================================================

const SparkleBackground: React.FC = () => {
  const sparkles = Array.from({ length: 50 }, (_, i) => ({
    id: i,
    x: Math.random() * 100,
    y: Math.random() * 100,
    delay: Math.random() * 2,
    duration: 2 + Math.random() * 3,
  }));

  return (
    <div className="absolute inset-0 overflow-hidden">
      {sparkles.map((sparkle) => (
        <motion.div
          key={sparkle.id}
          className="absolute w-1 h-1 bg-white rounded-full"
          style={{
            left: `${sparkle.x}%`,
            top: `${sparkle.y}%`,
          }}
          animate={{
            opacity: [0, 1, 0],
            scale: [0, 1, 0],
          }}
          transition={{
            duration: sparkle.duration,
            repeat: Infinity,
            delay: sparkle.delay,
          }}
        />
      ))}
    </div>
  );
};

// ============================================================================
// FIRST WONDER HOOK
// ============================================================================

export const useFirstWonder = () => {
  const [isActive, setIsActive] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const [creationData, setCreationData] = useState<any>(null);

  const start = () => {
    setIsActive(true);
    setIsCompleted(false);
    setCreationData(null);
  };

  const complete = (data: any) => {
    setCreationData(data);
    setIsCompleted(true);
    setIsActive(false);
  };

  return {
    isActive,
    isCompleted,
    creationData,
    start,
    complete,
  };
};
