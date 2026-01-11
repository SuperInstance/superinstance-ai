/**
 * Seed Test Data
 *
 * Populates the test database with sample data for integration testing.
 * This includes users, sessions, memories, creations, and more.
 *
 * Usage:
 *   tsx scripts/test/seed-data.ts
 *   tsx scripts/test/seed-data.ts --scale 10
 */

import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'fs';
import { join } from 'path';

const ROOT_DIR = '/mnt/c/cognitivemill';
const TEST_DIR = join(ROOT_DIR, 'tests/integration');
const TEMP_DIR = join(TEST_DIR, '.temp');

interface SeedOptions {
  scale?: number;
  verbose?: boolean;
}

/**
 * Student data generator
 */
function generateStudents(count: number): Array<{
  id: string;
  student_id: string;
  display_name: string;
  bio: string;
  preferences: Record<string, any>;
}> {
  const students = [];
  const domains = ['ai', 'ml', 'web3', 'game-dev', 'data-science'];
  const levels = ['beginner', 'intermediate', 'advanced', 'expert'];

  for (let i = 0; i < count; i++) {
    students.push({
      id: `student_${i}`,
      student_id: `student_${i}`,
      display_name: `Test Student ${i + 1}`,
      bio: `Test student ${i + 1} for integration testing`,
      preferences: {
        theme: i % 2 === 0 ? 'dark' : 'light',
        language: 'en',
        notifications: i % 3 === 0,
        domain: domains[i % domains.length],
        level: levels[i % levels.length],
      },
    });
  }

  return students;
}

/**
 * Session data generator
 */
function generateSessions(count: number, studentIds: string[]): Array<{
  id: string;
  student_id: string;
  product: string;
  phase: string;
  topic: string;
  difficulty: number;
  start_time: string;
  total_attempts: number;
  total_successes: number;
}> {
  const sessions = [];
  const products = ['studylog-ai', 'dmlog-ai', 'makerlog-ai'];
  const phases = ['setup', 'learning', 'practice', 'assessment', 'complete'];
  const topics = [
    'Introduction to Neural Networks',
    'Recursion and Backtracking',
    'Object-Oriented Programming',
    'Data Structures',
    'Algorithm Design',
    'Game Development Basics',
    'AI Model Training',
    'Cloud Architecture',
  ];

  for (let i = 0; i < count; i++) {
    const studentId = studentIds[i % studentIds.length];
    const startTime = new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000);

    sessions.push({
      id: `session_${i}`,
      student_id: studentId,
      product: products[i % products.length],
      phase: phases[Math.floor(Math.random() * (phases.length - 1))], // Exclude 'complete'
      topic: topics[i % topics.length],
      difficulty: Math.floor(Math.random() * 5) + 1,
      start_time: startTime.toISOString(),
      total_attempts: Math.floor(Math.random() * 20),
      total_successes: Math.floor(Math.random() * 15),
    });
  }

  return sessions;
}

/**
 * Memory data generator
 */
function generateMemories(count: number, studentIds: string[]): Array<{
  id: string;
  student_id: string;
  content: string;
  type: string;
  topic: string;
  importance: string;
  emotional_valence: number;
  is_temporal_landmark: boolean;
}> {
  const memories = [];
  const types = ['episodic', 'semantic', 'procedural'];
  const topics = ['programming', 'algorithms', 'debugging', 'design', 'collaboration'];
  const importances = ['low', 'normal', 'high', 'critical'];

  for (let i = 0; i < count; i++) {
    const isLandmark = Math.random() < 0.1; // 10% are landmarks

    memories.push({
      id: `memory_${i}`,
      student_id: studentIds[i % studentIds.length],
      content: `Test memory ${i + 1}: ${topics[i % topics.length]} learning experience`,
      type: types[i % types.length],
      topic: topics[i % topics.length],
      importance: importances[i % importances.length],
      emotional_valence: (Math.random() * 2 - 1) * 0.8,
      is_temporal_landmark: isLandmark,
    });
  }

  return memories;
}

/**
 * Creation data generator for Bazaar
 */
function generateCreations(count: number, authorIds: string[]): Array<{
  id: string;
  author_id: string;
  title: string;
  description: string;
  type: string;
  quality: number;
  is_public: boolean;
}> {
  const creations = [];
  const types = ['simulation', 'puzzle', 'agent', 'extension', 'godot-scene'];
  const adjectives = ['Interactive', 'Educational', 'Advanced', 'Beginner-Friendly', 'Comprehensive'];
  const nouns = ['Tutorial', 'Guide', 'Demo', 'Tool', 'Resource'];

  for (let i = 0; i < count; i++) {
    const quality = Math.random() < 0.7 ? (Math.floor(Math.random() * 3) + 1) : 4;

    creations.push({
      id: `creation_${i}`,
      author_id: authorIds[i % authorIds.length],
      title: `${adjectives[i % adjectives.length]} ${nouns[i % nouns.length]} ${i + 1}`,
      description: `A ${types[i % types.length]} for learning and practice`,
      type: types[i % types.length],
      quality,
      is_public: Math.random() > 0.1, // 90% are public
    });
  }

  return creations;
}

/**
 * Escalation decision data generator
 */
function generateEscalationDecisions(count: number, studentIds: string[]): Array<{
  id: string;
  student_id: string;
  source: string;
  reason: string;
  confidence: number;
  outcome: string;
}> {
  const decisions = [];
  const sources = ['BOT', 'BRAIN', 'HUMAN'];
  const reasons = ['NEW_CONCEPT', 'LOW_CONFIDENCE', 'HIGH_STAKES', 'STUDENT_STUCK', 'TIME_CRITICAL'];
  const outcomes = ['success', 'failure', 'partial'];

  for (let i = 0; i < count; i++) {
    const source = sources[Math.floor(Math.random() * sources.length)];
    let confidence = 0.5 + Math.random() * 0.5;

    // Adjust confidence based on source
    if (source === 'HUMAN') {
      confidence = 0.95 + Math.random() * 0.05;
    } else if (source === 'BOT') {
      confidence = Math.random() * 0.3 + 0.5; // 0.5-0.8 for BOT
    }

    decisions.push({
      id: `decision_${i}`,
      student_id: studentIds[i % studentIds.length],
      source,
      reason: reasons[Math.floor(Math.random() * reasons.length)],
      confidence,
      outcome: outcomes[Math.floor(Math.random() * outcomes.length)],
    });
  }

  return decisions;
}

/**
 * Generate all seed data
 */
export function generateSeedData(scale: number = 1): {
  students: ReturnType<typeof generateStudents>;
  sessions: ReturnType<typeof generateSessions>;
  memories: ReturnType<typeof generateMemories>;
  creations: ReturnType<typeof generateCreations>;
  decisions: ReturnType<typeof generateEscalationDecisions>;
} {
  const studentCount = 10 * scale;
  const sessionCount = 20 * scale;
  const memoryCount = 50 * scale;
  const creationCount = 15 * scale;
  const decisionCount = 100 * scale;

  const students = generateStudents(studentCount);
  const sessions = generateSessions(sessionCount, students.map(s => s.id));
  const memories = generateMemories(memoryCount, students.map(s => s.id));
  const creations = generateCreations(creationCount, students.map(s => s.id));
  const decisions = generateEscalationDecisions(decisionCount, students.map(s => s.id));

  return {
    students,
    sessions,
    memories,
    creations,
    decisions,
  };
}

/**
 * Write seed data to files
 */
export async function writeSeedData(
  data: ReturnType<typeof generateSeedData>,
  options: SeedOptions = {}
): Promise<void> {
  const { verbose = true } = options;

  if (verbose) {
    console.log('📊 Generating seed data...');
    console.log('='.repeat(50));
  }

  // Ensure temp directory exists
  if (!existsSync(TEMP_DIR)) {
    mkdirSync(TEMP_DIR, { recursive: true });
  }

  const dataDir = join(TEMP_DIR, 'data');
  if (!existsSync(dataDir)) {
    mkdirSync(dataDir, { recursive: true });
  }

  // Write each data set
  const files = [
    { name: 'students.json', data: data.students },
    { name: 'sessions.json', data: data.sessions },
    { name: 'memories.json', data: data.memories },
    { name: 'creations.json', data: data.creations },
    { name: 'decisions.json', data: data.decisions },
  ];

  for (const file of files) {
    const filePath = join(dataDir, file.name);
    writeFileSync(filePath, JSON.stringify(file.data, null, 2), 'utf-8');

    if (verbose) {
      console.log(`  ✓ Created ${file.name} (${file.data.length} records)`);
    }
  }

  // Write index file
  const indexPath = join(dataDir, 'index.json');
  const index = {
    generated: new Date().toISOString(),
    scale: options.scale ?? 1,
    summary: {
      students: data.students.length,
      sessions: data.sessions.length,
      memories: data.memories.length,
      creations: data.creations.length,
      decisions: data.decisions.length,
    },
  };

  writeFileSync(indexPath, JSON.stringify(index, null, 2), 'utf-8');

  if (verbose) {
    console.log('');
    console.log('Summary:');
    console.log(`  Students: ${index.summary.students}`);
    console.log(`  Sessions: ${index.summary.sessions}`);
    console.log(`  Memories: ${index.summary.memories}`);
    console.log(`  Creations: ${index.summary.creations}`);
    console.log(`  Decisions: ${index.summary.decisions}`);
    console.log('');
  }

  return data;
}

/**
 * Load seed data from files
 */
export function loadSeedData(): ReturnType<typeof generateSeedData> | null {
  const indexPath = join(TEMP_DIR, 'data', 'index.json');

  if (!existsSync(indexPath)) {
    return null;
  }

  const index = JSON.parse(readFileSync(indexPath, 'utf-8'));

  return {
    students: JSON.parse(readFileSync(join(TEMP_DIR, 'data', 'students.json'), 'utf-8')),
    sessions: JSON.parse(readFileSync(join(TEMP_DIR, 'data', 'sessions.json'), 'utf-8')),
    memories: JSON.parse(readFileSync(join(TEMP_DIR, 'data', 'memories.json'), 'utf-8')),
    creations: JSON.parse(readFileSync(join(TEMP_DIR, 'data', 'creations.json'), 'utf-8')),
    decisions: JSON.parse(readFileSync(join(TEMP_DIR, 'data', 'decisions.json'), 'utf-8')),
  };
}

/**
 * CLI entry point
 */
async function main(): Promise<void> {
  const args = process.argv.slice(2);

  const scale = (() => {
    const scaleIndex = args.indexOf('--scale');
    return scaleIndex >= 0 ? parseInt(args[scaleIndex + 1]) || 1 : 1;
  })();

  const data = generateSeedData(scale);
  await writeSeedData(data, { verbose: true });
}

if (require.main === module) {
  main().catch(console.error);
}

export { generateSeedData, writeSeedData, loadSeedData };
