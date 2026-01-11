/**
 * StudyLoG.AI - Achievement Registry
 *
 * Complete registry of all achievements across all learning stages
 * with requirements, rewards, and metadata.
 */

import {
  Achievement,
  AchievementRarity,
  AchievementCategory,
  RequirementType,
  RewardType,
  LearningStageId,
} from './TrackerTypes';

// ============================================================================
// Cognitive Mill Achievements
// ============================================================================

const COGNITIVE_MILL_ACHIEVEMENTS: Achievement[] = [
  {
    id: 'first-steps',
    name: 'First Steps',
    description: 'Complete your first lesson in Cognitive Mill',
    longDescription: 'Every journey begins with a single step. You\'ve taken yours into the world of AI understanding.',
    icon: 'fa-shoe-prints',
    rarity: 'common',
    category: 'completion',
    points: 10,
    requirements: [
      {
        type: 'complete-lesson',
        description: 'Complete your first Cognitive Mill lesson',
        target: 1,
        current: 0,
        completed: false,
      },
    ],
    rewards: [
      { type: 'xp', amount: 50, description: '50 XP' },
      { type: 'title', amount: 0, description: 'AI Explorer' },
    ],
    hidden: false,
    metadata: {
      godotScene: 'achievements/first-steps.tscn',
      soundEffect: 'sounds/achievement-common.ogg',
    },
  },
  {
    id: 'token-voyager',
    name: 'Token Voyager',
    description: 'Watch 100 tokens flow through the visualization',
    longDescription: 'You\'ve witnessed the dance of tokens, understanding how language becomes meaning.',
    icon: 'fa-stream',
    rarity: 'uncommon',
    category: 'exploration',
    points: 25,
    requirements: [
      {
        type: 'custom',
        description: 'View 100 tokens in visualization',
        target: 100,
        current: 0,
        completed: false,
      },
    ],
    rewards: [
      { type: 'xp', amount: 100, description: '100 XP' },
      { type: 'badge', amount: 0, description: 'Token Stream Badge' },
    ],
    hidden: false,
    metadata: {
      shaderEffect: 'shaders/token-flow.gdshader',
    },
  },
  {
    id: 'attention-seeker',
    name: 'Attention Seeker',
    description: 'Complete the attention mechanism lesson with a perfect score',
    longDescription: 'You understand how AI focuses on what matters. Your attention to detail is exemplary.',
    icon: 'fa-eye',
    rarity: 'rare',
    category: 'mastery',
    points: 50,
    requirements: [
      {
        type: 'quiz-score',
        description: 'Score 100% on Attention Mechanisms quiz',
        target: 100,
        current: 0,
        completed: false,
      },
    ],
    rewards: [
      { type: 'xp', amount: 250, description: '250 XP' },
      { type: 'godot-asset', amount: 0, description: 'Attention Heatmap Shader' },
    ],
    hidden: false,
  },
  {
    id: 'neural-architect',
    name: 'Neural Architect',
    description: 'Build a complete neural network in the simulator',
    longDescription: 'From input to output, you\'ve crafted a network that learns. The architecture of intelligence is now yours.',
    icon: 'fa-sitemap',
    rarity: 'epic',
    category: 'mastery',
    points: 100,
    requirements: [
      {
        type: 'complete-lesson',
        description: 'Complete all Neural Network lessons',
        target: 5,
        current: 0,
        completed: false,
      },
    ],
    rewards: [
      { type: 'xp', amount: 500, description: '500 XP' },
      { type: 'godot-asset', amount: 0, description: 'Custom Network Blueprint' },
      { type: 'title', amount: 0, description: 'Architect' },
    ],
    hidden: false,
  },
  {
    id: 'mill-graduate',
    name: 'Cognitive Mill Graduate',
    description: 'Complete the entire Cognitive Mill stage',
    longDescription: 'You\'ve graduated from the Mill! The inner workings of AI models hold no secrets from you.',
    icon: 'fa-graduation-cap',
    rarity: 'legendary',
    category: 'completion',
    points: 250,
    requirements: [
      {
        type: 'complete-stage',
        description: 'Complete Cognitive Mill stage',
        target: 100,
        current: 0,
        completed: false,
      },
    ],
    rewards: [
      { type: 'xp', amount: 1000, description: '1000 XP' },
      { type: 'badge', amount: 0, description: 'Mill Graduate Badge' },
      { type: 'avatar', amount: 0, description: 'Neural Network Avatar' },
      { type: 'title', amount: 0, description: 'Millwright' },
    ],
    hidden: false,
    metadata: {
      godotScene: 'achievements/mill-graduate.tscn',
      shaderEffect: 'shaders/celebration.gdshader',
      soundEffect: 'sounds/achievement-legendary.ogg',
      shareableImage: 'images/achievements/mill-graduate.png',
    },
  },
  {
    id: 'hidden-activation',
    name: 'The Hidden Activation',
    description: '???',
    longDescription: 'You found something that wasn\'t meant to be found. The hidden paths of the network are now open to you.',
    icon: 'fa-key',
    rarity: 'legendary',
    category: 'secret',
    points: 250,
    secret: true,
    requirements: [
      {
        type: 'custom',
        description: '???',
        target: 1,
        current: 0,
        completed: false,
      },
    ],
    rewards: [
      { type: 'xp', amount: 500, description: '500 XP' },
      { type: 'godot-asset', amount: 0, description: 'Hidden Layer Access' },
    ],
    hidden: true,
    metadata: {
      shaderEffect: 'shaders/secret-reveal.gdshader',
    },
  },
];

// ============================================================================
// Intelligence Ranch Achievements
// ============================================================================

const INTELLIGENCE_RANCH_ACHIEVEMENTS: Achievement[] = [
  {
    id: 'ranch-hand',
    name: 'Ranch Hand',
    description: 'Train your first AI agent',
    longDescription: 'Welcome to the Ranch! Your first agent is ready to learn and grow.',
    icon: 'fa-hat-cowboy',
    rarity: 'common',
    category: 'completion',
    points: 10,
    requirements: [
      {
        type: 'custom',
        description: 'Train your first agent',
        target: 1,
        current: 0,
        completed: false,
      },
    ],
    rewards: [
      { type: 'xp', amount: 75, description: '75 XP' },
      { type: 'title', amount: 0, description: 'Ranch Hand' },
    ],
    hidden: false,
  },
  {
    id: 'skill-arborist',
    name: 'Skill Arborist',
    description: 'Unlock 10 different skills across the skill tree',
    longDescription: 'You\'ve planted many seeds of knowledge. Watch them grow into a forest of expertise.',
    icon: 'fa-tree',
    rarity: 'uncommon',
    category: 'exploration',
    points: 25,
    requirements: [
      {
        type: 'skill-xp',
        description: 'Unlock 10 unique skills',
        target: 10,
        current: 0,
        completed: false,
      },
    ],
    rewards: [
      { type: 'xp', amount: 150, description: '150 XP' },
      { type: 'godot-asset', amount: 0, description: 'Tree Decorations' },
    ],
    hidden: false,
  },
  {
    id: 'agent-breeder',
    name: 'Agent Breeder',
    description: 'Successfully breed two agents to create offspring',
    longDescription: 'New life in the digital realm! Your agents will pass on their best traits to the next generation.',
    icon: 'fa-dna',
    rarity: 'rare',
    category: 'mastery',
    points: 50,
    requirements: [
      {
        type: 'custom',
        description: 'Breed two agents',
        target: 1,
        current: 0,
        completed: false,
      },
    ],
    rewards: [
      { type: 'xp', amount: 300, description: '300 XP' },
      { type: 'badge', amount: 0, description: 'Breeder Badge' },
    ],
    hidden: false,
  },
  {
    id: 'personality-sculptor',
    name: 'Personality Sculptor',
    description: 'Create an agent with a unique personality combination',
    longDescription: 'You\'ve molded an agent with a personality unlike any other. Individuality is the spark of intelligence.',
    icon: 'fa-mask',
    rarity: 'epic',
    category: 'mastery',
    points: 100,
    requirements: [
      {
        type: 'custom',
        description: 'Create an agent with rare personality traits',
        target: 1,
        current: 0,
        completed: false,
      },
    ],
    rewards: [
      { type: 'xp', amount: 600, description: '600 XP' },
      { type: 'godot-asset', amount: 0, description: 'Personality Pack' },
    ],
    hidden: false,
  },
  {
    id: 'ranch-master',
    name: 'Ranch Master',
    description: 'Complete the Intelligence Ranch stage',
    longDescription: 'The Ranch bows to you! From training to breeding, you\'ve mastered the art of agent development.',
    icon: 'fa-medal',
    rarity: 'legendary',
    category: 'completion',
    points: 250,
    requirements: [
      {
        type: 'complete-stage',
        description: 'Complete Intelligence Ranch stage',
        target: 100,
        current: 0,
        completed: false,
      },
    ],
    rewards: [
      { type: 'xp', amount: 1500, description: '1500 XP' },
      { type: 'badge', amount: 0, description: 'Ranch Master Badge' },
      { type: 'avatar', amount: 0, description: 'Agent Wrangler Avatar' },
      { type: 'title', amount: 0, description: 'Ranch Master' },
    ],
    hidden: false,
    metadata: {
      godotScene: 'achievements/ranch-master.tscn',
      soundEffect: 'sounds/achievement-legendary.ogg',
    },
  },
];

// ============================================================================
// Sitka Sound Achievements
// ============================================================================

const SITKA_SOUND_ACHIEVEMENTS: Achievement[] = [
  {
    id: 'flock-watcher',
    name: 'Flock Watcher',
    description: 'Observe a boids simulation for 10 minutes',
    longDescription: 'In the chaos of many, order emerges. You\'ve witnessed the beauty of collective behavior.',
    icon: 'fa-dove',
    rarity: 'uncommon',
    category: 'exploration',
    points: 25,
    requirements: [
      {
        type: 'time-spent',
        description: 'Spend 10 minutes in boids simulation',
        target: 600,
        current: 0,
        completed: false,
      },
    ],
    rewards: [
      { type: 'xp', amount: 100, description: '100 XP' },
      { type: 'godot-asset', amount: 0, description: 'Flock Visualization' },
    ],
    hidden: false,
  },
  {
    id: 'nash-equilibrium',
    name: 'Nash Equilibrium',
    description: 'Complete the Game Theory module with distinction',
    longDescription: 'You understand the balance of competition. In games of strategy, you find the optimal path.',
    icon: 'fa-balance-scale',
    rarity: 'rare',
    category: 'mastery',
    points: 50,
    requirements: [
      {
        type: 'complete-module',
        description: 'Complete Game Theory module with 90%+',
        target: 90,
        current: 0,
        completed: false,
      },
    ],
    rewards: [
      { type: 'xp', amount: 350, description: '350 XP' },
      { type: 'title', amount: 0, description: 'Strategist' },
    ],
    hidden: false,
  },
  {
    id: 'coalition-builder',
    name: 'Coalition Builder',
    description: 'Form a coalition of 5 or more agents in simulation',
    longDescription: 'Strength in numbers! You\'ve united agents toward a common goal.',
    icon: 'fa-handshake',
    rarity: 'rare',
    category: 'mastery',
    points: 50,
    requirements: [
      {
        type: 'custom',
        description: 'Form a 5+ agent coalition',
        target: 1,
        current: 0,
        completed: false,
      },
    ],
    rewards: [
      { type: 'xp', amount: 400, description: '400 XP' },
      { type: 'godot-asset', amount: 0, description: 'Coalition UI Theme' },
    ],
    hidden: false,
  },
  {
    id: 'emergent-behavior',
    name: 'Emergent Behavior',
    description: 'Discover an emergent behavior in multi-agent simulation',
    longDescription: 'From simple rules, complexity arises. You\'ve witnessed the birth of emergent intelligence.',
    icon: 'fa-lightbulb',
    rarity: 'epic',
    category: 'secret',
    points: 100,
    requirements: [
      {
        type: 'custom',
        description: 'Discover emergent behavior',
        target: 1,
        current: 0,
        completed: false,
      },
    ],
    rewards: [
      { type: 'xp', amount: 700, description: '700 XP' },
      { type: 'godot-asset', amount: 0, description: 'Emergence Sandbox' },
    ],
    hidden: true,
    secret: true,
  },
  {
    id: 'sitka-sound-master',
    name: 'Sitka Sound Master',
    description: 'Complete the Sitka Sound stage',
    longDescription: 'Master of multi-agent systems! The symphony of collaboration is yours to conduct.',
    icon: 'fa-music',
    rarity: 'legendary',
    category: 'completion',
    points: 250,
    requirements: [
      {
        type: 'complete-stage',
        description: 'Complete Sitka Sound stage',
        target: 100,
        current: 0,
        completed: false,
      },
    ],
    rewards: [
      { type: 'xp', amount: 2000, description: '2000 XP' },
      { type: 'badge', amount: 0, description: 'Sitka Master Badge' },
      { type: 'avatar', amount: 0, description: 'Conductor Avatar' },
      { type: 'title', amount: 0, description: 'Maestro' },
    ],
    hidden: false,
    metadata: {
      godotScene: 'achievements/sitka-master.tscn',
      soundEffect: 'sounds/achievement-legendary.ogg',
    },
  },
];

// ============================================================================
// Digital Twins Achievements
// ============================================================================

const DIGITAL_TWINS_ACHIEVEMENTS: Achievement[] = [
  {
    id: 'hardware-initiate',
    name: 'Hardware Initiate',
    description: 'Deploy your first simulation to hardware',
    longDescription: 'Beyond the simulation, into reality. Your code now runs on physical silicon.',
    icon: 'fa-microchip',
    rarity: 'uncommon',
    category: 'completion',
    points: 25,
    requirements: [
      {
        type: 'custom',
        description: 'Deploy to hardware',
        target: 1,
        current: 0,
        completed: false,
      },
    ],
    rewards: [
      { type: 'xp', amount: 150, description: '150 XP' },
      { type: 'badge', amount: 0, description: 'Hardware Pioneer' },
    ],
    hidden: false,
  },
  {
    id: 'rtx-accelerated',
    name: 'RTX Accelerated',
    description: 'Utilize NVIDIA RTX acceleration for physics simulation',
    longDescription: 'The power of RTX flows through your simulation. Real-time physics at your fingertips.',
    icon: 'fa-bolt',
    rarity: 'rare',
    category: 'mastery',
    points: 50,
    requirements: [
      {
        type: 'custom',
        description: 'Enable RTX acceleration',
        target: 1,
        current: 0,
        completed: false,
      },
    ],
    rewards: [
      { type: 'xp', amount: 300, description: '300 XP' },
      { type: 'godot-asset', amount: 0, description: 'RTX Shader Pack' },
    ],
    hidden: false,
  },
  {
    id: 'jetson-explorer',
    name: 'Jetson Explorer',
    description: 'Deploy a simulation to NVIDIA Jetson',
    longDescription: 'Edge intelligence achieved! Your AI now runs where the data lives.',
    icon: 'fa-satellite',
    rarity: 'rare',
    category: 'exploration',
    points: 50,
    requirements: [
      {
        type: 'custom',
        description: 'Deploy to Jetson device',
        target: 1,
        current: 0,
        completed: false,
      },
    ],
    rewards: [
      { type: 'xp', amount: 400, description: '400 XP' },
      { type: 'badge', amount: 0, description: 'Edge AI Badge' },
    ],
    hidden: false,
  },
  {
    id: 'physics-master',
    name: 'Physics Master',
    description: 'Create a simulation with 1000+ physics objects running at 60 FPS',
    longDescription: 'A thousand worlds in motion! Your physics engine sings with computational efficiency.',
    icon: 'fa-atom',
    rarity: 'epic',
    category: 'mastery',
    points: 100,
    requirements: [
      {
        type: 'custom',
        description: 'Run 1000+ physics objects at 60 FPS',
        target: 1,
        current: 0,
        completed: false,
      },
    ],
    rewards: [
      { type: 'xp', amount: 800, description: '800 XP' },
      { type: 'godot-asset', amount: 0, description: 'Physics Preset Pack' },
    ],
    hidden: false,
  },
  {
    id: 'digital-twins-master',
    name: 'Digital Twins Master',
    description: 'Complete the Digital Twins stage',
    longDescription: 'Master of the digital and physical realms! Your twins bridge worlds with unprecedented fidelity.',
    icon: 'fa-clone',
    rarity: 'legendary',
    category: 'completion',
    points: 250,
    requirements: [
      {
        type: 'complete-stage',
        description: 'Complete Digital Twins stage',
        target: 100,
        current: 0,
        completed: false,
      },
    ],
    rewards: [
      { type: 'xp', amount: 2500, description: '2500 XP' },
      { type: 'badge', amount: 0, description: 'Twins Master Badge' },
      { type: 'avatar', amount: 0, description: 'Digital Twin Avatar' },
      { type: 'title', amount: 0, description: 'Twin Master' },
    ],
    hidden: false,
    metadata: {
      godotScene: 'achievements/twins-master.tscn',
      soundEffect: 'sounds/achievement-legendary.ogg',
    },
  },
];

// ============================================================================
// Streak & Speed Achievements
// ============================================================================

const STREAK_ACHIEVEMENTS: Achievement[] = [
  {
    id: 'three-day-streak',
    name: 'Building Momentum',
    description: 'Maintain a 3-day learning streak',
    longDescription: 'Three days in a row! Consistency is the key to mastery.',
    icon: 'fa-fire',
    rarity: 'common',
    category: 'streak',
    points: 10,
    requirements: [
      {
        type: 'streak-days',
        description: '3-day learning streak',
        target: 3,
        current: 0,
        completed: false,
      },
    ],
    rewards: [
      { type: 'xp', amount: 50, description: '50 XP' },
    ],
    hidden: false,
  },
  {
    id: 'seven-day-streak',
    name: 'Week Warrior',
    description: 'Maintain a 7-day learning streak',
    longDescription: 'A full week of dedication! You\'re building habits that will last.',
    icon: 'fa-fire-flame-curved',
    rarity: 'uncommon',
    category: 'streak',
    points: 25,
    requirements: [
      {
        type: 'streak-days',
        description: '7-day learning streak',
        target: 7,
        current: 0,
        completed: false,
      },
    ],
    rewards: [
      { type: 'xp', amount: 150, description: '150 XP' },
      { type: 'badge', amount: 0, description: 'Week Badge' },
    ],
    hidden: false,
  },
  {
    id: 'thirty-day-streak',
    name: 'Monthly Master',
    description: 'Maintain a 30-day learning streak',
    longDescription: 'Thirty days of continuous learning! You\'ve transformed your mind.',
    icon: 'fa-fire-extinguisher',
    rarity: 'rare',
    category: 'streak',
    points: 50,
    requirements: [
      {
        type: 'streak-days',
        description: '30-day learning streak',
        target: 30,
        current: 0,
        completed: false,
      },
    ],
    rewards: [
      { type: 'xp', amount: 500, description: '500 XP' },
      { type: 'badge', amount: 0, description: 'Month Badge' },
      { type: 'title', amount: 0, description: 'Dedicated' },
    ],
    hidden: false,
  },
  {
    id: 'hundred-day-streak',
    name: 'Centurion',
    description: 'Maintain a 100-day learning streak',
    longDescription: 'One hundred days! Your dedication is legendary.',
    icon: 'fa-crown',
    rarity: 'epic',
    category: 'streak',
    points: 100,
    requirements: [
      {
        type: 'streak-days',
        description: '100-day learning streak',
        target: 100,
        current: 0,
        completed: false,
      },
    ],
    rewards: [
      { type: 'xp', amount: 2000, description: '2000 XP' },
      { type: 'badge', amount: 0, description: 'Centurion Badge' },
      { type: 'avatar', amount: 0, description: 'Streak Master Avatar' },
    ],
    hidden: false,
  },
  {
    id: 'year-long-streak',
    name: 'Immortal',
    description: 'Maintain a 365-day learning streak',
    longDescription: 'A full year of uninterrupted learning. You have achieved immortality in the halls of knowledge.',
    icon: 'fa-infinity',
    rarity: 'legendary',
    category: 'streak',
    points: 250,
    requirements: [
      {
        type: 'streak-days',
        description: '365-day learning streak',
        target: 365,
        current: 0,
        completed: false,
      },
    ],
    rewards: [
      { type: 'xp', amount: 10000, description: '10000 XP' },
      { type: 'badge', amount: 0, description: 'Immortal Badge' },
      { type: 'avatar', amount: 0, description: 'Immortal Avatar' },
      { type: 'title', amount: 0, description: 'The Immortal' },
    ],
    hidden: false,
    metadata: {
      godotScene: 'achievements/immortal.tscn',
      soundEffect: 'sounds/achievement-legendary.ogg',
    },
  },
];

const SPEED_ACHIEVEMENTS: Achievement[] = [
  {
    id: 'speed-demon',
    name: 'Speed Demon',
    description: 'Complete a lesson in under 1 minute',
    longDescription: 'Fast as lightning! You grasped the concept in record time.',
    icon: 'fa-bolt-lightning',
    rarity: 'uncommon',
    category: 'speed',
    points: 25,
    requirements: [
      {
        type: 'custom',
        description: 'Complete lesson in under 60 seconds',
        target: 1,
        current: 0,
        completed: false,
      },
    ],
    rewards: [
      { type: 'xp', amount: 50, description: '50 XP' },
    ],
    hidden: false,
  },
  {
    id: 'perfect-week',
    name: 'Perfect Week',
    description: 'Complete all daily goals for 7 days straight',
    longDescription: 'A perfect week! Every goal met, every challenge conquered.',
    icon: 'fa-calendar-check',
    rarity: 'rare',
    category: 'streak',
    points: 50,
    requirements: [
      {
        type: 'custom',
        description: 'Complete all daily goals for 7 days',
        target: 7,
        current: 0,
        completed: false,
      },
    ],
    rewards: [
      { type: 'xp', amount: 500, description: '500 XP' },
      { type: 'badge', amount: 0, description: 'Perfect Week Badge' },
    ],
    hidden: false,
  },
  {
    id: 'quiz-master',
    name: 'Quiz Master',
    description: 'Score 100% on 10 different quizzes',
    longDescription: 'Ten perfect scores! Your knowledge is undeniable.',
    icon: 'fa-star',
    rarity: 'epic',
    category: 'mastery',
    points: 100,
    requirements: [
      {
        type: 'quiz-score',
        description: 'Get 100% on 10 different quizzes',
        target: 10,
        current: 0,
        completed: false,
      },
    ],
    rewards: [
      { type: 'xp', amount: 1000, description: '1000 XP' },
      { type: 'title', amount: 0, description: 'Quiz Master' },
    ],
    hidden: false,
  },
];

// ============================================================================
// Social Achievements
// ============================================================================

const SOCIAL_ACHIEVEMENTS: Achievement[] = [
  {
    id: 'helper',
    name: 'Helper',
    description: 'Help another student with a lesson',
    longDescription: 'Teaching is learning twice. You\'ve helped another on their journey.',
    icon: 'fa-hands-helping',
    rarity: 'uncommon',
    category: 'social',
    points: 25,
    requirements: [
      {
        type: 'custom',
        description: 'Help a fellow student',
        target: 1,
        current: 0,
        completed: false,
      },
    ],
    rewards: [
      { type: 'xp', amount: 100, description: '100 XP' },
      { type: 'title', amount: 0, description: 'Helper' },
    ],
    hidden: false,
  },
  {
    id: 'mentor',
    name: 'Mentor',
    description: 'Mentor 5 students to complete their first stage',
    longDescription: 'Through your guidance, others have achieved greatness. A true leader inspires others.',
    icon: 'fa-user-graduate',
    rarity: 'epic',
    category: 'social',
    points: 100,
    requirements: [
      {
        type: 'custom',
        description: 'Mentor 5 students',
        target: 5,
        current: 0,
        completed: false,
      },
    ],
    rewards: [
      { type: 'xp', amount: 1500, description: '1500 XP' },
      { type: 'badge', amount: 0, description: 'Mentor Badge' },
      { type: 'title', amount: 0, description: 'Mentor' },
    ],
    hidden: false,
  },
  {
    id: 'community-star',
    name: 'Community Star',
    description: 'Receive 100 upvotes on your contributions',
    longDescription: 'Your contributions shine brightly in the community. A star among stars.',
    icon: 'fa-star-of-david',
    rarity: 'rare',
    category: 'social',
    points: 50,
    requirements: [
      {
        type: 'custom',
        description: 'Get 100 upvotes',
        target: 100,
        current: 0,
        completed: false,
      },
    ],
    rewards: [
      { type: 'xp', amount: 500, description: '500 XP' },
      { type: 'badge', amount: 0, description: 'Community Star' },
    ],
    hidden: false,
  },
];

// ============================================================================
// Special Meta Achievements
// ============================================================================

const META_ACHIEVEMENTS: Achievement[] = [
  {
    id: 'completest',
    name: 'The Completest',
    description: 'Complete every lesson across all stages',
    longDescription: 'Every lesson, every concept, every challenge overcome. You are a true master.',
    icon: 'fa-check-double',
    rarity: 'legendary',
    category: 'completion',
    points: 500,
    requirements: [
      {
        type: 'complete-lesson',
        description: 'Complete all lessons',
        target: 100,
        current: 0,
        completed: false,
      },
    ],
    rewards: [
      { type: 'xp', amount: 10000, description: '10000 XP' },
      { type: 'badge', amount: 0, description: 'Completest Badge' },
      { type: 'avatar', amount: 0, description: 'Golden Avatar' },
      { type: 'title', amount: 0, description: 'The Completest' },
    ],
    hidden: false,
    metadata: {
      godotScene: 'achievements/completest.tscn',
      soundEffect: 'sounds/achievement-legendary.ogg',
    },
  },
  {
    id: 'polymath',
    name: 'Polymath',
    description: 'Reach maximum level in 5 different skill categories',
    longDescription: 'Master of many domains. Your knowledge spans the full spectrum of AI.',
    icon: 'fa-book-open',
    rarity: 'legendary',
    category: 'mastery',
    points: 500,
    requirements: [
      {
        type: 'skill-level',
        description: 'Max level in 5 categories',
        target: 5,
        current: 0,
        completed: false,
      },
    ],
    rewards: [
      { type: 'xp', amount: 7500, description: '7500 XP' },
      { type: 'badge', amount: 0, description: 'Polymath Badge' },
      { type: 'title', amount: 0, description: 'Polymath' },
    ],
    hidden: false,
  },
  {
    id: 'first-achieve',
    name: 'First Achievement',
    description: 'Unlock your first achievement',
    longDescription: 'The first of many! You\'ve begun your journey of accomplishment.',
    icon: 'fa-trophy',
    rarity: 'common',
    category: 'completion',
    points: 5,
    requirements: [
      {
        type: 'custom',
        description: 'Unlock any achievement',
        target: 1,
        current: 0,
        completed: false,
      },
    ],
    rewards: [
      { type: 'xp', amount: 25, description: '25 XP' },
    ],
    hidden: false,
  },
];

// ============================================================================
// Achievement Registry Class
// ============================================================================

class AchievementRegistryClass {
  private achievements: Map<string, Achievement> = new Map();
  private achievementsByStage: Map<LearningStageId, Achievement[]> = new Map();
  private achievementsByCategory: Map<AchievementCategory, Achievement[]> = new Map();
  private achievementsByRarity: Map<AchievementRarity, Achievement[]> = new Map();

  constructor() {
    this.registerAchievements();
  }

  private registerAchievements(): void {
    const allAchievements = [
      ...COGNITIVE_MILL_ACHIEVEMENTS,
      ...INTELLIGENCE_RANCH_ACHIEVEMENTS,
      ...SITKA_SOUND_ACHIEVEMENTS,
      ...DIGITAL_TWINS_ACHIEVEMENTS,
      ...STREAK_ACHIEVEMENTS,
      ...SPEED_ACHIEVEMENTS,
      ...SOCIAL_ACHIEVEMENTS,
      ...META_ACHIEVEMENTS,
    ];

    for (const achievement of allAchievements) {
      this.achievements.set(achievement.id, achievement);

      // Index by stage
      if (achievement.id.startsWith('cognitive-mill') || achievement.id === 'mill-graduate') {
        this.addToStage('cognitive-mill', achievement);
      } else if (achievement.id.includes('ranch') || achievement.id === 'ranch-master') {
        this.addToStage('intelligence-ranch', achievement);
      } else if (achievement.id.includes('sitka') || achievement.id === 'sitka-sound-master') {
        this.addToStage('sitka-sound', achievement);
      } else if (achievement.id.includes('twins') || achievement.id === 'digital-twins-master') {
        this.addToStage('digital-twins', achievement);
      }

      // Index by category
      if (!this.achievementsByCategory.has(achievement.category)) {
        this.achievementsByCategory.set(achievement.category, []);
      }
      this.achievementsByCategory.get(achievement.category)!.push(achievement);

      // Index by rarity
      if (!this.achievementsByRarity.has(achievement.rarity)) {
        this.achievementsByRarity.set(achievement.rarity, []);
      }
      this.achievementsByRarity.get(achievement.rarity)!.push(achievement);
    }
  }

  private addToStage(stage: LearningStageId, achievement: Achievement): void {
    if (!this.achievementsByStage.has(stage)) {
      this.achievementsByStage.set(stage, []);
    }
    this.achievementsByStage.get(stage)!.push(achievement);
  }

  getAchievement(id: string): Achievement | undefined {
    return this.achievements.get(id);
  }

  getAllAchievements(): Achievement[] {
    return Array.from(this.achievements.values());
  }

  getAchievementsByStage(stageId: LearningStageId): Achievement[] {
    return this.achievementsByStage.get(stageId) || [];
  }

  getAchievementsByCategory(category: AchievementCategory): Achievement[] {
    return this.achievementsByCategory.get(category) || [];
  }

  getAchievementsByRarity(rarity: AchievementRarity): Achievement[] {
    return this.achievementsByRarity.get(rarity) || [];
  }

  getVisibleAchievements(): Achievement[] {
    return this.getAllAchievements().filter(a => !a.hidden);
  }

  getSecretAchievements(): Achievement[] {
    return this.getAllAchievements().filter(a => a.secret);
  }

  getCompletionCount(): number {
    return this.achievements.size;
  }

  getPointsByRarity(rarity: AchievementRarity): number {
    const rarityPoints: Record<AchievementRarity, number> = {
      common: 10,
      uncommon: 25,
      rare: 50,
      epic: 100,
      legendary: 250,
    };
    return rarityPoints[rarity];
  }

  // Check if achievements should be updated based on student progress
  checkAchievements(
    progress: {
      completedLessons: number;
      totalLessons: number;
      streakDays: number;
      totalXP: number;
      skillLevels: Record<string, number>;
      quizzesPerfect: number;
    }
  ): string[] {
    const newlyUnlocked: string[] = [];

    for (const achievement of this.getAllAchievements()) {
      // Skip already unlocked achievements
      if (achievement.unlockedAt) continue;

      // Check each requirement
      let allComplete = true;
      for (const req of achievement.requirements) {
        if (!req.completed) {
          allComplete = false;
          break;
        }
      }

      if (allComplete) {
        newlyUnlocked.push(achievement.id);
      }
    }

    return newlyUnlocked;
  }
}

// Export singleton instance
export const AchievementRegistry = new AchievementRegistryClass();

// Export achievement arrays for direct access
export const COGNITIVE_MILL = COGNITIVE_MILL_ACHIEVEMENTS;
export const INTELLIGENCE_RANCH = INTELLIGENCE_RANCH_ACHIEVEMENTS;
export const SITKA_SOUND = SITKA_SOUND_ACHIEVEMENTS;
export const DIGITAL_TWINS = DIGITAL_TWINS_ACHIEVEMENTS;
export const STREAKS = STREAK_ACHIEVEMENTS;
export const SPEED = SPEED_ACHIEVEMENTS;
export const SOCIAL = SOCIAL_ACHIEVEMENTS;
export const META = META_ACHIEVEMENTS;
