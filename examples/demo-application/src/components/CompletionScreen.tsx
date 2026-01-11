import React from 'react';
import { useStore } from '../store/useStore';
import { tokiCharacter } from '../data/character';

export const CompletionScreen: React.FC = () => {
  const session = useStore((state) => state.session);
  const quizScore = useStore((state) => state.quizScore);
  const setCurrentView = useStore((state) => state.setCurrentView);

  const getRewardTier = () => {
    if (quizScore >= 90) return { emoji: '🏆', title: 'Expert', color: 'text-yellow-400' };
    if (quizScore >= 70) return { emoji: '🌟', title: 'Advanced', color: 'text-studymill-400' };
    return { emoji: '🎓', title: 'Graduate', color: 'text-superinstance-400' };
  };

  const tier = getRewardTier();

  return (
    <div className="min-h-screen bg-gradient-to-br from-superinstance-950 via-superinstance-900 to-superinstance-950 flex items-center justify-center p-4">
      <div className="max-w-2xl w-full text-center">
        {/* Celebration Emoji */}
        <div className="text-8xl mb-6 animate-bounce">{tier.emoji}</div>

        {/* Congratulations */}
        <h1 className="text-4xl md:text-5xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-superinstance-300 to-studymill-300 mb-4">
          Congratulations!
        </h1>

        <p className="text-xl text-superinstance-300 mb-8">
          You've completed the Cognitive Mill tutorial
        </p>

        {/* Stats Card */}
        <div className="bg-superinstance-900/50 backdrop-blur border border-superinstance-700 rounded-2xl p-8 mb-8">
          <div className="grid grid-cols-3 gap-6">
            <div>
              <div className="text-3xl font-bold {tier.color} mb-1">{quizScore}%</div>
              <div className="text-sm text-superinstance-500">Quiz Score</div>
            </div>
            <div>
              <div className="text-3xl font-bold text-studymill-400 mb-1">{session?.xp || 0}</div>
              <div className="text-sm text-superinstance-500">XP Earned</div>
            </div>
            <div>
              <div className="text-3xl font-bold text-superinstance-400 mb-1">{tier.title}</div>
              <div className="text-sm text-superinstance-500">Rank Achieved</div>
            </div>
          </div>
        </div>

        {/* Toki's Message */}
        <div className="bg-gradient-to-r from-studymill-900/30 to-superinstance-900/30 backdrop-blur border border-studymill-700/50 rounded-2xl p-6 mb-8">
          <div className="text-5xl mb-4">{tokiCharacter.avatar}</div>
          <p className="text-studymill-100 italic text-lg">
            "Amazing work! You now understand how AI language models process information.
            Remember: tokens flow, attention focuses, and multiple agents can work together
            to achieve complex tasks. Keep exploring!"
          </p>
          <p className="text-superinstance-400 mt-4">— Toki, your AI Learning Companion</p>
        </div>

        {/* What's Next */}
        <div className="bg-superinstance-900/30 border border-superinstance-800 rounded-xl p-6 mb-8 text-left">
          <h3 className="text-lg font-semibold text-superinstance-300 mb-4">What's Next?</h3>
          <ul className="space-y-2 text-superinstance-400">
            <li className="flex items-start gap-2">
              <span className="text-studymill-400">→</span>
              <span>Explore <strong className="text-superinstance-300">Intelligence Ranch</strong> to train and breed AI agents</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-studymill-400">→</span>
              <span>Visit <strong className="text-superinstance-300">Sitka Sound</strong> for multi-agent game theory simulations</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-studymill-400">→</span>
              <span>Check out the <strong className="text-superinstance-300">Theia IDE</strong> for AI-native development</span>
            </li>
          </ul>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <button
            onClick={() => setCurrentView('welcome')}
            className="px-8 py-3 bg-superinstance-800 hover:bg-superinstance-700 text-superinstance-200 font-semibold rounded-lg transition-colors"
          >
            Restart Demo
          </button>
          <a
            href="https://github.com/SuperInstance/cognitivemill"
            target="_blank"
            rel="noopener noreferrer"
            className="px-8 py-3 bg-gradient-to-r from-superinstance-600 to-superinstance-500 hover:from-superinstance-500 hover:to-superinstance-400 text-white font-semibold rounded-lg transition-all"
          >
            View on GitHub
          </a>
        </div>

        {/* Footer */}
        <div className="mt-12 text-superinstance-600 text-sm">
          <p>SuperInstance.AI — Building the Minecraft of generative agent-based open worlds</p>
        </div>
      </div>
    </div>
  );
};
