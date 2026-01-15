/**
 * Celebration System - React components for awakening celebrations
 *
 * Provides various celebration types to reward user achievements and
 * build creative confidence through positive reinforcement.
 */

import React, { useEffect, useState } from 'react';
import { render } from 'react-dom';
import Confetti from 'react-confetti';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Trophy, Star, Zap } from 'lucide-react';
import type { CelebrationType, AwakeningExperience } from '../core/types';

// ============================================================================
// CELEBRATION PROPS
// ============================================================================

export interface CelebrationProps {
  experience: AwakeningExperience;
  onComplete?: () => void;
  duration?: number; // seconds
}

// ============================================================================
// MAIN CELEBRATION COMPONENT
// ============================================================================

export const Celebration: React.FC<CelebrationProps> = ({
  experience,
  onComplete,
  duration = 5,
}) => {
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsActive(false);
      onComplete?.();
    }, duration * 1000);

    return () => clearTimeout(timer);
  }, [duration, onComplete]);

  if (!isActive) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 pointer-events-none"
      >
        {experience.celebrationType === 'confetti' && (
          <ConfettiCelebration experience={experience} />
        )}
        {experience.celebrationType === 'fireworks' && (
          <FireworksCelebration experience={experience} />
        )}
        {experience.celebrationType === 'animation' && (
          <AnimationCelebration experience={experience} />
        )}
        {experience.celebrationType === 'spotlight' && (
          <SpotlightCelebration experience={experience} />
        )}
        {experience.celebrationType === 'voice' && (
          <VoiceCelebration experience={experience} />
        )}
        {experience.celebrationType === 'subtle' && (
          <SubtleCelebration experience={experience} />
        )}
        {experience.celebrationType === 'community' && (
          <CommunityCelebration experience={experience} />
        )}
      </motion.div>
    </AnimatePresence>
  );
};

// ============================================================================
// CONFETTI CELEBRATION
// ============================================================================

const ConfettiCelebration: React.FC<CelebrationProps> = ({ experience }) => {
  const intensity = experience.celebrationIntensity;

  return (
    <div className="relative w-full h-full">
      <Confetti
        width={window.innerWidth}
        height={window.innerHeight}
        recycle={false}
        numberOfPieces={intensity * 50}
        gravity={0.3}
        colors={['#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', '#98D8C8']}
      />

      <motion.div
        initial={{ scale: 0, rotate: -180 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{
          type: 'spring',
          stiffness: 200,
          damping: 15,
        }}
        className="absolute inset-0 flex items-center justify-center"
      >
        <CelebrationCard experience={experience} />
      </motion.div>
    </div>
  );
};

// ============================================================================
// FIREWORKS CELEBRATION
// ============================================================================

const FireworksCelebration: React.FC<CelebrationProps> = ({ experience }) => {
  const [fireworks, setFireworks] = useState<Array<{ id: number; x: number; y: number; color: string }>>([]);

  useEffect(() => {
    const colors = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', '#98D8C8', '#F7DC6F'];
    const newFireworks = Array.from({ length: experience.celebrationIntensity * 2 }, (_, i) => ({
      id: i,
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight * 0.6,
      color: colors[Math.floor(Math.random() * colors.length)],
    }));
    setFireworks(newFireworks);
  }, [experience.celebrationIntensity]);

  return (
    <div className="relative w-full h-full bg-gradient-to-b from-indigo-900 to-purple-900">
      {fireworks.map((fw) => (
        <motion.div
          key={fw.id}
          initial={{ scale: 0, opacity: 1 }}
          animate={{
            scale: [0, 1.5, 2],
            opacity: [1, 0.8, 0],
          }}
          transition={{
            duration: 1.5,
            delay: fw.id * 0.1,
          }}
          className="absolute w-32 h-32 rounded-full"
          style={{
            left: fw.x - 64,
            top: fw.y - 64,
            background: `radial-gradient(circle, ${fw.color} 0%, transparent 70%)`,
          }}
        />
      ))}

      <Confetti
        width={window.innerWidth}
        height={window.innerHeight}
        recycle={true}
        numberOfPieces={200}
        gravity={0.2}
      />

      <motion.div
        initial={{ scale: 0, y: 100 }}
        animate={{ scale: 1, y: 0 }}
        transition={{
          type: 'spring',
          stiffness: 100,
          damping: 15,
          delay: 0.5,
        }}
        className="absolute inset-0 flex items-center justify-center"
      >
        <CelebrationCard experience={experience} size="large" />
      </motion.div>
    </div>
  );
};

// ============================================================================
// ANIMATION CELEBRATION
// ============================================================================

const AnimationCelebration: React.FC<CelebrationProps> = ({ experience }) => {
  return (
    <div className="relative w-full h-full">
      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: [0, 1.2, 1] }}
        transition={{
          type: 'spring',
          stiffness: 200,
          damping: 10,
        }}
        className="absolute inset-0 flex items-center justify-center"
      >
        <motion.div
          animate={{
            rotate: [0, 360],
            scale: [1, 1.1, 1],
          }}
          transition={{
            duration: 2,
            repeat: Infinity,
            ease: 'linear',
          }}
          className="relative"
        >
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <motion.div
              key={i}
              className="absolute inset-0"
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{
                opacity: [0, 1, 0],
                scale: [0.5, 1.5, 2],
              }}
              transition={{
                duration: 2,
                delay: i * 0.1,
                repeat: Infinity,
              }}
              style={{
                transform: `rotate(${i * 45}deg)`,
              }}
            >
              <Sparkles className="w-16 h-16 text-yellow-400" />
            </motion.div>
          ))}
        </motion.div>

        <CelebrationCard experience={experience} />
      </motion.div>
    </div>
  );
};

// ============================================================================
// SPOTLIGHT CELEBRATION
// ============================================================================

const SpotlightCelebration: React.FC<CelebrationProps> = ({ experience }) => {
  return (
    <div className="relative w-full h-full">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5 }}
        className="absolute inset-0 bg-black bg-opacity-80"
      />

      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: [0, 1.5, 1] }}
        transition={{
          type: 'spring',
          stiffness: 100,
          damping: 15,
        }}
        className="absolute inset-0 flex items-center justify-center"
      >
        <motion.div
          animate={{
            boxShadow: [
              '0 0 0px rgba(255, 215, 0, 0.5)',
              '0 0 100px rgba(255, 215, 0, 0.8)',
              '0 0 0px rgba(255, 215, 0, 0.5)',
            ],
          }}
          transition={{
            duration: 2,
            repeat: Infinity,
          }}
          className="relative"
        >
          <div className="w-96 h-96 rounded-full bg-gradient-to-br from-yellow-400 to-orange-500 flex items-center justify-center">
            <CelebrationCard experience={experience} variant="spotlight" />
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
};

// ============================================================================
// VOICE CELEBRATION
// ============================================================================

const VoiceCelebration: React.FC<CelebrationProps> = ({ experience }) => {
  useEffect(() => {
    // Text-to-speech celebration
    if ('speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(
        `Congratulations! ${experience.title}. ${experience.learningMessage || ''}`
      );
      utterance.rate = 0.9;
      utterance.pitch = 1.1;
      utterance.volume = 1;
      speechSynthesis.speak(utterance);
    }

    return () => {
      speechSynthesis.cancel();
    };
  }, [experience]);

  return (
    <div className="relative w-full h-full">
      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', stiffness: 150 }}
        className="absolute inset-0 flex items-center justify-center"
      >
        <motion.div
          animate={{
            scale: [1, 1.2, 1],
            opacity: [0.8, 1, 0.8],
          }}
          transition={{
            duration: 1.5,
            repeat: Infinity,
          }}
        >
          <Zap className="w-32 h-32 text-blue-400" />
        </motion.div>

        <CelebrationCard experience={experience} />
      </motion.div>
    </div>
  );
};

// ============================================================================
// SUBTLE CELEBRATION
// ============================================================================

const SubtleCelebration: React.FC<CelebrationProps> = ({ experience }) => {
  return (
    <motion.div
      initial={{ y: 50, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: -50, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 200, damping: 20 }}
      className="fixed bottom-8 right-8 z-50 max-w-md"
    >
      <div className="bg-white rounded-lg shadow-2xl p-6 border-l-4 border-green-500">
        <div className="flex items-start gap-4">
          <motion.div
            animate={{ rotate: [0, 10, -10, 0] }}
            transition={{ duration: 0.5, delay: 0.2 }}
          >
            <Star className="w-8 h-8 text-green-500" />
          </motion.div>
          <div className="flex-1">
            <h3 className="font-bold text-lg text-gray-900">{experience.title}</h3>
            <p className="text-gray-600 mt-1">{experience.description}</p>
            {experience.learningMessage && (
              <p className="text-sm text-gray-500 mt-2 italic">{experience.learningMessage}</p>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
};

// ============================================================================
// COMMUNITY CELEBRATION
// ============================================================================

const CommunityCelebration: React.FC<CelebrationProps> = ({ experience }) => {
  return (
    <div className="relative w-full h-full">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="absolute inset-0 bg-gradient-to-br from-purple-900 to-indigo-900"
      />

      <motion.div
        initial={{ scale: 0.5, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 100 }}
        className="absolute inset-0 flex items-center justify-center"
      >
        <div className="text-center">
          <motion.div
            animate={{ y: [0, -20, 0] }}
            transition={{ duration: 2, repeat: Infinity }}
          >
            <Trophy className="w-32 h-32 text-yellow-400 mx-auto mb-6" />
          </motion.div>

          <CelebrationCard experience={experience} variant="community" />
        </div>
      </motion.div>

      <Confetti
        width={window.innerWidth}
        height={window.innerHeight}
        recycle={true}
        numberOfPieces={150}
        gravity={0.25}
      />
    </div>
  );
};

// ============================================================================
// CELEBRATION CARD
// ============================================================================

interface CelebrationCardProps {
  experience: AwakeningExperience;
  variant?: 'default' | 'spotlight' | 'community';
  size?: 'default' | 'large';
}

const CelebrationCard: React.FC<CelebrationCardProps> = ({
  experience,
  variant = 'default',
  size = 'default',
}) => {
  const cardStyles = {
    default: 'bg-white rounded-2xl shadow-2xl p-8 max-w-md',
    spotlight: 'text-white',
    community: 'text-white',
  };

  const iconStyles = {
    default: 'text-indigo-600',
    spotlight: 'text-yellow-300',
    community: 'text-yellow-300',
  };

  return (
    <div className={cardStyles[variant]}>
      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1, rotate: [0, -10, 10, -10, 0] }}
        transition={{ type: 'spring', delay: 0.2 }}
        className="mb-4"
      >
        <Sparkles className={`w-16 h-16 ${iconStyles[variant]}`} />
      </motion.div>

      <motion.h2
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className={`text-3xl font-bold mb-3 ${variant === 'default' ? 'text-gray-900' : ''}`}
      >
        {experience.title}
      </motion.h2>

      <motion.p
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className={`text-lg mb-4 ${variant === 'default' ? 'text-gray-600' : 'text-white/90'}`}
      >
        {experience.description}
      </motion.p>

      {experience.learningMessage && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 }}
          className={`p-4 rounded-lg ${
            variant === 'default'
              ? 'bg-indigo-50 text-indigo-800'
              : 'bg-white/10 text-white/80'
          }`}
        >
          <p className="italic text-sm">{experience.learningMessage}</p>
        </motion.div>
      )}

      {experience.nextStepHint && (
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.7 }}
          className={`mt-4 text-sm ${
            variant === 'default' ? 'text-gray-500' : 'text-white/70'
          }`}
        >
          <span className="font-semibold">Next step:</span> {experience.nextStepHint}
        </motion.p>
      )}

      {experience.confidenceBoost > 0 && (
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.8, type: 'spring' }}
          className={`mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-full ${
            variant === 'default'
              ? 'bg-green-100 text-green-800'
              : 'bg-green-500/20 text-green-300'
          }`}
        >
          <Star className="w-4 h-4" />
          <span className="font-semibold">+{experience.confidenceBoost} Creative Confidence</span>
        </motion.div>
      )}
    </div>
  );
};

// ============================================================================
// CELEBRATION HOOK
// ============================================================================

export const useCelebration = () => {
  const [activeExperience, setActiveExperience] = useState<AwakeningExperience | null>(null);

  const celebrate = (experience: AwakeningExperience, duration?: number) => {
    setActiveExperience(experience);

    // Auto-clear after duration
    if (duration) {
      setTimeout(() => {
        setActiveExperience(null);
      }, duration * 1000);
    }
  };

  const clear = () => {
    setActiveExperience(null);
  };

  return {
    activeExperience,
    celebrate,
    clear,
  };
};

// ============================================================================
// PORTAL RENDERER
// ============================================================================

export const CelebrationPortal: React.FC<{ experience: AwakeningExperience | null }> = ({ experience }) => {
  if (!experience) return null;

  return (
    <div id="celebration-portal">
      <Celebration experience={experience} />
    </div>
  );
};
