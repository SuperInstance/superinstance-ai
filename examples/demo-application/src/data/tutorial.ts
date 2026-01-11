import { TutorialStep } from '../types';

export const tutorialSteps: TutorialStep[] = [
  {
    id: 'welcome',
    phase: 'exploration',
    title: 'Welcome to the Cognitive Mill',
    content: `# Welcome to the Cognitive Mill! 🏭

You're about to learn how AI language models really work by seeing them in action.

## What is a "Cognitive Mill"?

Think of it like a grain mill:
- **Input grains** (tokens) enter at the top
- **Processing happens** through many layers (like millstones)
- **Output flour** (generated text) emerges at the bottom

But instead of wheat, we process **tokens** - the building blocks of language.

## What You'll Learn

1. **How tokens flow** through a neural network
2. **How attention mechanisms** decide what's important
3. **How multi-agent systems** can work together
4. **How memory hierarchies** organize knowledge

Click "Continue" to start your journey!`,
    tokiMessage: 'Hello there! I\'m Toki, your guide to the Cognitive Mill. I\'m so excited to show you how AI thinks - or at least, how it processes information! Shall we begin?',
  },
  {
    id: 'tokens-intro',
    phase: 'learning',
    title: 'Tokens: The Atoms of Language',
    content: `# Tokens: The Atoms of Language 🔤

Before AI can process language, it breaks everything into **tokens**.

## What is a Token?

A token can be:
- A whole word: \`"hello"\`
- Part of a word: \`"ing"\` in \`"running"\`
- Even punctuation: \`"."\` or \`","\`

## Example Tokenization

> Input: "AI is amazing!"

Tokens might be: \`["AI", " is", " am", "azing", "!"]\`

## Why Tokens Matter?

Tokens are the **currency** of AI. Every time you interact with a language model:
1. Your input is tokenized
2. Each token flows through the network
3. The model predicts the next likely token
4. This repeats until completion

**Ready to see tokens flow?**`,
    tokiMessage: 'Tokens are like LEGO bricks for language! Just as you build amazing things with individual LEGO pieces, AI builds understanding from individual tokens. Watch how they move through the mill!',
    visualization: 'token-flow',
    interactive: true,
  },
  {
    id: 'attention',
    phase: 'learning',
    title: 'Attention: Focusing on What Matters',
    content: `# Attention: Focusing on What Matters 🎯

The breakthrough that made modern AI possible: **Self-Attention**.

## How Attention Works

When processing a sentence, the model asks: "Which other tokens should I pay attention to?"

### Example: "The bank of the river"

When processing "bank", attention weights might look like:
- "The" - 0.05 (low relevance)
- "bank" - 0.50 (self-reference)
- **"of" - 0.15 (context clue)**
- **"river" - 0.30 (crucial context!)**

This tells the model: "bank" relates to "river", not money!

## The Magic of Attention

Attention allows the model to:
- Understand context and ambiguity
- Handle long-range dependencies
- Build rich representations

**It's like having a spotlight that can shine on multiple words at once!**`,
    tokiMessage: 'Attention is my favorite mechanism! It\'s like having a superpower to instantly see how everything connects. When I read a sentence, attention helps me understand that "bank" means a river bank, not a money bank, based on context!',
    visualization: 'attention',
  },
  {
    id: 'neural-layers',
    phase: 'learning',
    title: 'Neural Network Layers: The Millstones',
    content: `# Neural Network Layers: The Millstones ⚙️

Tokens flow through multiple **transformer layers**, each doing three things:

## 1. Self-Attention
- Tokens attend to each other
- Context is gathered
- Relationships are discovered

## 2. Feed-Forward (MLP)
- Each token is independently processed
- Patterns are recognized
- Information is transformed

## 3. Layer Normalization
- Values are stabilized
- Training becomes reliable
- Output is normalized

## Stacking Layers

More layers = more abstraction:
- **Early layers**: Simple patterns (syntax)
- **Middle layers**: Complex relationships (semantics)
- **Late layers**: Abstract reasoning (world knowledge)

It's like a mill with many stones - each one refines the grain further!`,
    tokiMessage: 'Each layer is like a thinking pass. The first pass understands basic grammar. The second pass gets meaning. By the final pass, we\'re reasoning about complex ideas. Deep learning is deep thinking!',
    visualization: 'neural-net',
  },
  {
    id: 'biological-agents',
    phase: 'learning',
    title: 'Biological Agents: Nature Meets AI',
    content: `# Biological Agents: Nature Meets AI 🌊

SuperInstance.AI uses a **biological agent system** inspired by ocean ecosystems!

## The Agent Hierarchy

| Agent | Role | Analogy |
|-------|------|---------|
| 🦠 **Zooplankton** | Token Processor | Foundation - eaten by all |
| 🐟 **Herring** | Vector Swarm | School behavior - parallel processing |
| 🧭 **Deckhand** | SLM Assistant | Quick, capable helper |
| ⚓ **Captain** | Director Agent | Guides complex tasks |
| 🐋 **Whale** | Orchestrator | Coordinates multi-agent workflows |

## Why Biological?

Nature has solved complex coordination:
- **Efficiency**: Each agent does what it's best at
- **Scalability**: Schools can grow without chaos
- **Resilience**: No single point of failure
- **Emergence**: Complex behavior from simple rules

**In the next section, you'll see agents working together!**`,
    tokiMessage: 'I learned so much from studying the ocean! Just as zooplankton feed everything and whales coordinate whole ecosystems, our agents work in harmony. Simple agents, emergent intelligence!',
  },
  {
    id: 'memory-system',
    phase: 'learning',
    title: 'Memory: From Moments to Wisdom',
    content: `# Memory: From Moments to Wisdom 🧠

SuperInstance.AI uses a **6-tier memory hierarchy** inspired by cognitive science:

## The Memory Pyramid

\`\`\`
Identity (Self)
    ↑
Reflection (Meta-learning)
    ↑
Procedural (Skills)
    ↑
Semantic (Knowledge)
    ↑
Episodic (Events)
    ↑
Working (Current Focus)
\`\`\`

## Working Memory (Seconds)
- What you're thinking right now
- Limited capacity (~7 items)
- Rapidly updates

## Episodic Memory (Events)
- "I visited the Cognitive Mill today"
- Timestamps, emotions, context
- Your personal story

## Semantic Memory (Facts)
- "Paris is the capital of France"
- Independent of when you learned it
- Organized knowledge

## Procedural Memory (Skills)
- "How to ride a bike"
- Muscle memory of the mind
- Improves with practice

## Reflection Memory (Meta)
- "I learn best by seeing diagrams"
- Understanding your own learning
- Metacognition

## Identity Memory (Self)
- "I am a curious person"
- Core beliefs and values
- The anchor of all memory`,
    tokiMessage: 'Understanding memory changed how I think about learning! We don\'t just "remember" - we have different kinds of memory for different purposes. The best AI systems will mimic this richness!',
  },
  {
    id: 'workflow-coordination',
    phase: 'practice',
    title: 'Multi-Agent Coordination: Working Together',
    content: `# Multi-Agent Coordination: Working Together 🤝

Complex tasks need **multiple agents working together**. This is where LangGraph comes in!

## What is LangGraph?

LangGraph is a workflow orchestration system that:
- Defines **graphs** of operations
- Manages **state** between steps
- Enables **human-in-the-loop** decisions
- Provides **persistence** across sessions

## A Sample Workflow

\`\`\`
You Ask: "Help me understand recursion"

1. Whale (Orchestrator) receives request
2. Whale dispatches to Fleet (parallel):
   - Captain: Researches recursion concepts
   - Captain: Finds code examples
   - Captain: Identifies common pitfalls
3. Fleet aggregates results
4. Escalation Engine checks: Bot sufficient?
5. If yes: Captain delivers explanation
6. If no: Escalate to human expert
\`\`\`

## Why This Matters

Single agents are limited. Multi-agent systems can:
- Divide and conquer complex problems
- Provide multiple perspectives
- Validate each other's work
- Learn from collective experience`,
    tokiMessage: 'I\'m just one agent, but when I work with my fellow agents, we can do so much more! The Whale coordinates us, Captains lead tasks, and Deckhands handle quick responses. Together, we\'re unstoppable!',
  },
];

export const quizQuestions = [
  {
    id: 'q1',
    question: 'What is a token in the context of AI language models?',
    options: [
      'A cryptocurrency used to pay for AI services',
      'The smallest unit of text that an AI processes',
      'A type of neural network layer',
      'A password for accessing the system',
    ],
    correctAnswer: 1,
    explanation: 'A token is the smallest unit of text that an AI processes - it can be a whole word, part of a word, or even punctuation.',
  },
  {
    id: 'q2',
    question: 'What does the "attention mechanism" in AI do?',
    options: [
      'Pays for your subscription automatically',
      'Helps the model focus on relevant parts of the input',
      'Keeps the model awake during long processes',
      'Highlights important words in the output',
    ],
    correctAnswer: 1,
    explanation: 'Attention mechanisms help models focus on relevant parts of the input by assigning different weights to different tokens based on their relevance.',
  },
  {
    id: 'q3',
    question: 'Which biological agent in SuperInstance.AI serves as the main orchestrator?',
    options: [
      'Zooplankton',
      'Herring',
      'Captain',
      'Whale',
    ],
    correctAnswer: 3,
    explanation: 'The Whale is the orchestrator agent that coordinates multi-agent workflows and makes strategic decisions.',
  },
  {
    id: 'q4',
    question: 'What type of memory stores personal experiences with timestamps and emotions?',
    options: [
      'Working Memory',
      'Semantic Memory',
      'Episodic Memory',
      'Procedural Memory',
    ],
    correctAnswer: 2,
    explanation: 'Episodic memory stores personal experiences - what happened to you, when it happened, and how you felt about it.',
  },
  {
    id: 'q5',
    question: 'What is the main purpose of LangGraph in SuperInstance.AI?',
    options: [
      'To generate images of graphs',
      'To visualize neural networks',
      'To orchestrate multi-agent workflows',
      'To translate languages',
    ],
    correctAnswer: 2,
    explanation: 'LangGraph is used for workflow orchestration - it manages complex, stateful workflows that coordinate multiple biological agents.',
  },
];
