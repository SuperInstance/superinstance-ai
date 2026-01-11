import React from 'react';
import { useStore } from '../store/useStore';
import { tokiCharacter } from '../data/character';

export const WelcomeScreen: React.FC = () => {
  const setCurrentView = useStore((state) => state.setCurrentView);
  const startSession = useStore((state) => state.startSession);

  const handleStart = () => {
    startSession();
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-superinstance-950 via-superinstance-900 to-superinstance-950 flex items-center justify-center p-4">
      <div className="max-w-4xl w-full">
        {/* Hero Section */}
        <div className="text-center mb-12">
          <div className="inline-block mb-6">
            <div className="text-8xl animate-float">🏭</div>
          </div>
          <h1 className="text-5xl md:text-7xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-superinstance-300 via-superinstance-400 to-superinstance-300 mb-4">
            Cognitive Mill
          </h1>
          <p className="text-xl md:text-2xl text-superinstance-200 mb-2">
            A SuperInstance.AI Demo Experience
          </p>
          <p className="text-superinstance-400 max-w-2xl mx-auto">
            Learn how AI language models really work through interactive visualization
          </p>
        </div>

        {/* Feature Cards */}
        <div className="grid md:grid-cols-3 gap-6 mb-12">
          <div className="bg-superinstance-900/50 backdrop-blur border border-superinstance-700 rounded-xl p-6 hover:border-superinstance-500 transition-colors">
            <div className="text-4xl mb-3">🔤</div>
            <h3 className="text-lg font-semibold text-superinstance-200 mb-2">Token Flow</h3>
            <p className="text-sm text-superinstance-400">
              Watch tokens flow through neural network layers in real-time
            </p>
          </div>

          <div className="bg-superinstance-900/50 backdrop-blur border border-superinstance-700 rounded-xl p-6 hover:border-superinstance-500 transition-colors">
            <div className="text-4xl mb-3">🐋</div>
            <h3 className="text-lg font-semibold text-superinstance-200 mb-2">Biological Agents</h3>
            <p className="text-sm text-superinstance-400">
              Meet the agents inspired by ocean ecosystems
            </p>
          </div>

          <div className="bg-superinstance-900/50 backdrop-blur border border-superinstance-700 rounded-xl p-6 hover:border-superinstance-500 transition-colors">
            <div className="text-4xl mb-3">🧠</div>
            <h3 className="text-lg font-semibold text-superinstance-200 mb-2">Memory Systems</h3>
            <p className="text-sm text-superinstance-400">
              Explore the 6-tier hierarchical memory architecture
            </p>
          </div>
        </div>

        {/* Toki Introduction */}
        <div className="bg-gradient-to-r from-studymill-900/30 to-superinstance-900/30 backdrop-blur border border-studymill-700/50 rounded-2xl p-8 mb-12">
          <div className="flex flex-col md:flex-row items-center gap-6">
            <div className="text-7xl animate-pulse-glow">{tokiCharacter.avatar}</div>
            <div className="flex-1 text-center md:text-left">
              <h2 className="text-2xl font-bold text-studymill-200 mb-2">
                Meet {tokiCharacter.name}
              </h2>
              <p className="text-studymill-100 italic mb-4">"{tokiCharacter.quotes[0]}"</p>
              <p className="text-superinstance-300 text-sm">
                {tokiCharacter.bio}
              </p>
            </div>
          </div>
        </div>

        {/* Start Button */}
        <div className="text-center">
          <button
            onClick={handleStart}
            className="group relative px-12 py-4 bg-gradient-to-r from-superinstance-600 to-superinstance-500 hover:from-superinstance-500 hover:to-superinstance-400 text-white font-bold text-lg rounded-full shadow-lg shadow-superinstance-500/30 hover:shadow-superinstance-500/50 transition-all duration-300 transform hover:scale-105"
          >
            <span className="flex items-center gap-3">
              Start Learning
              <svg className="w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
              </svg>
            </span>
          </button>
          <p className="mt-4 text-superinstance-500 text-sm">
            5-minute interactive tutorial
          </p>
        </div>

        {/* Tech Stack Preview */}
        <div className="mt-12 pt-8 border-t border-superinstance-800">
          <p className="text-center text-superinstance-600 text-sm mb-4">Powered by</p>
          <div className="flex flex-wrap justify-center gap-4 text-superinstance-500 text-sm">
            <span className="px-3 py-1 bg-superinstance-900/50 rounded-full">LangGraph</span>
            <span className="px-3 py-1 bg-superinstance-900/50 rounded-full">Godot Engine</span>
            <span className="px-3 py-1 bg-superinstance-900/50 rounded-full">Theia IDE</span>
            <span className="px-3 py-1 bg-superinstance-900/50 rounded-full">Escalation Engine</span>
          </div>
        </div>
      </div>
    </div>
  );
};
