import { Character } from '../types';

export const tokiCharacter: Character = {
  id: 'toki-tutor',
  name: 'Toki',
  title: 'AI Learning Companion',
  personality: {
    openness: 0.85,
    conscientiousness: 0.75,
    extraversion: 0.65,
    agreeableness: 0.9,
    neuroticism: 0.2,
  },
  avatar: '🤖',
  bio: 'Toki is your friendly AI tutor at the Cognitive Mill. Toki loves explaining how AI works and believes everyone should understand the technology shaping our world. With a curiosity that never stops and a patience that never fades, Toki makes complex concepts feel like exciting discoveries.',
  quotes: [
    'Every token tells a story! Let me show you how.',
    'The secret to understanding AI? It\'s all about patterns, patterns, patterns!',
    'Ready to dive deeper into the neural ocean?',
    'Mistakes are just data points on the path to wisdom!',
    'Let\'s mill some knowledge together!',
  ],
};

export const biologicalAgentDescriptions = {
  zooplankton: {
    name: 'Zooplankton',
    role: 'Token Processor',
    description: 'The foundation of the AI food chain. Zooplankton tokens are the fundamental units that flow through the neural network.',
    emoji: '🦠',
  },
  herring: {
    name: 'Herring',
    role: 'Vector Swarm',
    description: 'Herring work together in schools, representing vector operations that process multiple tokens in parallel through embeddings.',
    emoji: '🐟',
  },
  deckhand: {
    name: 'Deckhand',
    role: 'Small Language Model',
    description: 'Quick and efficient, Deckhands handle simple tasks using SLMs and LoRA adapters for fast responses.',
    emoji: '🧭',
  },
  captain: {
    name: 'Captain',
    role: 'Director Agent',
    description: 'Captains guide you through complex tasks, providing structured assistance and coordinating other agents.',
    emoji: '⚓',
  },
  whale: {
    name: 'Whale',
    role: 'Orchestrator',
    description: 'The Whale orchestrates multi-agent workflows, making strategic decisions and managing complex reasoning chains.',
    emoji: '🐋',
  },
};

export const memoryTierDescriptions = {
  working: {
    name: 'Working Memory',
    description: 'Active thinking - lasts seconds. What you\'re focusing on right now.',
    color: '#38bdf8',
  },
  episodic: {
    name: 'Episodic Memory',
    description: 'Personal experiences - what happened to you. Timestamps and emotions attached.',
    color: '#818cf8',
  },
  semantic: {
    name: 'Semantic Memory',
    description: 'Facts and knowledge - independent of when you learned them. The "what" of the world.',
    color: '#34d399',
  },
  procedural: {
    name: 'Procedural Memory',
    description: 'Skills and how-to. Riding a bike, typing, playing an instrument. Muscle memory of the mind.',
    color: '#fbbf24',
  },
  reflection: {
    name: 'Reflection Memory',
    description: 'Meta-cognition. Thinking about thinking. Learning how you learn best.',
    color: '#f472b6',
  },
  identity: {
    name: 'Identity Memory',
    description: 'Core self. Your beliefs, values, and sense of who you are. The anchor of all memory.',
    color: '#f87171',
  },
};
