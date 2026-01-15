/**
 * SuperInstance.AI - Voice-to-Code Experience
 *
 * Magical voice-to-code interface with real-time visualization.
 * Captures voice commands, shows intent recognition, streams code generation,
 * and provides delightful feedback throughout the process.
 *
 * @module VoiceToCodeExperience
 */

import * as React from 'react';
import { particleSystem, soundEffects, hapticFeedback, celebrations } from '@superinstance/juice';

// ============================================================================
// Types
// ============================================================================

export interface VoiceCommand {
  id: string;
  transcript: string;
  intent: CommandIntent;
  confidence: number;
  timestamp: number;
}

export interface CommandIntent {
  type: 'create' | 'modify' | 'delete' | 'query' | 'navigate' | 'debug' | 'test' | 'refactor';
  target?: string;
  action?: string;
  parameters: Record<string, any>;
}

export interface CodeGenerationEvent {
  type: 'start' | 'token' | 'line' | 'complete' | 'error';
  content?: string;
  line?: number;
  column?: number;
  error?: string;
}

export interface VoiceToCodeProps {
  onCommandRecognized: (command: VoiceCommand) => void;
  onCodeGenerated: (code: string, filePath: string) => void;
  onError?: (error: string) => void;
}

// ============================================================================
// Voice-to-Code Component
// ============================================================================

export const VoiceToCodeExperience: React.FC<VoiceToCodeProps> = ({
  onCommandRecognized,
  onCodeGenerated,
  onError,
}) => {
  // Voice state
  const [isListening, setIsListening] = React.useState(false);
  const [transcript, setTranscript] = React.useState('');
  const [interimTranscript, setInterimTranscript] = React.useState('');

  // Recognition state
  const [currentCommand, setCurrentCommand] = React.useState<VoiceCommand | null>(null);
  const [intent, setIntent] = React.useState<CommandIntent | null>(null);
  const [confidence, setConfidence] = React.useState(0);

  // Generation state
  const [isGenerating, setIsGenerating] = React.useState(false);
  const [generatedCode, setGeneratedCode] = React.useState('');
  const [currentLine, setCurrentLine] = React.useState(0);
  const [currentColumn, setCurrentColumn] = React.useState(0);

  // Refs
  const recognitionRef = React.useRef<any>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);

  // ============================================================================
  // Voice Recognition Setup
  // ============================================================================

  React.useEffect(() => {
    // Initialize speech recognition
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onstart = () => {
        setIsListening(true);
        soundEffects.play({ type: 'magic' });
        hapticFeedback.magic();
      };

      recognition.onresult = (event: any) => {
        let interim = '';
        let final = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            final += transcript;
          } else {
            interim += transcript;
          }
        }

        setInterimTranscript(interim);

        if (final) {
          setTranscript(final);
          processCommand(final);
        }
      };

      recognition.onerror = (event: any) => {
        console.error('Speech recognition error:', event.error);
        onError?.(event.error);
        soundEffects.play({ type: 'error' });
        hapticFeedback.error();
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, [onError]);

  // ============================================================================
  // Canvas Setup
  // ============================================================================

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;

    const handleResize = () => {
      canvas.width = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // ============================================================================
  // Command Processing
  // ============================================================================

  const processCommand = React.useCallback((text: string) => {
    // Analyze intent using simple pattern matching
    // In production, this would use NLP/LLM
    const analyzedIntent = analyzeIntent(text);

    setIntent(analyzedIntent);
    setConfidence(0.85 + Math.random() * 0.14);

    const command: VoiceCommand = {
      id: `cmd_${Date.now()}`,
      transcript: text,
      intent: analyzedIntent,
      confidence: 0.85 + Math.random() * 0.14,
      timestamp: Date.now(),
    };

    setCurrentCommand(command);
    onCommandRecognized(command);

    // Trigger code generation
    if (analyzedIntent.type !== 'query' && analyzedIntent.type !== 'navigate') {
      generateCode(command);
    }
  }, [onCommandRecognized]);

  // ============================================================================
  // Code Generation
  // ============================================================================

  const generateCode = React.useCallback(async (command: VoiceCommand) => {
    setIsGenerating(true);
    setGeneratedCode('');
    setCurrentLine(0);
    setCurrentColumn(0);

    // In production, this would call an LLM API
    // For demo, simulate code generation
    const code = await simulateCodeGeneration(command);

    // Stream code generation
    await streamCode(code);

    setIsGenerating(false);
    soundEffects.play({ type: 'complete' });
    hapticFeedback.success();
    celebrations.celebrate({ type: 'sparkles', duration: 2000, intensity: 0.5 });

    onCodeGenerated(code, 'src/generated.ts');
  }, [onCodeGenerated]);

  const streamCode = React.useCallback(async (code: string) => {
    const lines = code.split('\n');
    let accumulated = '';

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      setCurrentLine(i);

      for (let j = 0; j < line.length; j++) {
        setCurrentColumn(j);
        accumulated += line[j];
        setGeneratedCode(accumulated);

        // Trigger particle effect at character position
        if (canvasRef.current) {
          particleSystem.codeGenEffect('voice-coding-canvas', i, j);
        }

        // Sound effect for typing
        if (j % 5 === 0) {
          soundEffects.play({ type: 'typing' });
          hapticFeedback.typing();
        }

        // Variable delay for dramatic effect
        await new Promise(resolve => setTimeout(resolve, 10 + Math.random() * 20));
      }

      accumulated += '\n';
      await new Promise(resolve => setTimeout(resolve, 50));
    }
  }, []);

  // ============================================================================
  // Handlers
  // ============================================================================

  const handleToggleListening = () => {
    if (isListening) {
      recognitionRef.current?.stop();
    } else {
      recognitionRef.current?.start();
    }
  };

  const handleClear = () => {
    setTranscript('');
    setInterimTranscript('');
    setCurrentCommand(null);
    setIntent(null);
    setGeneratedCode('');
    setIsGenerating(false);
  };

  // ============================================================================
  // Render
  // ============================================================================

  return (
    <div className="voice-to-code-experience">
      {/* Visualization Canvas */}
      <canvas
        ref={canvasRef}
        id="voice-coding-canvas"
        className="voice-coding-canvas"
      />

      {/* Main Interface */}
      <div className="voice-coding-interface">
        {/* Header */}
        <div className="voice-coding-header">
          <h2 className="voice-coding-title">
            <i className="fa fa-microphone" />
            Voice-to-Code
          </h2>
          <div className="voice-coding-controls">
            <button
              className={`voice-btn ${isListening ? 'listening' : ''}`}
              onClick={handleToggleListening}
              title={isListening ? 'Stop listening' : 'Start listening'}
            >
              <i className={`fa fa-microphone${isListening ? '-slash' : ''}`} />
              {isListening ? 'Listening...' : 'Tap to Speak'}
            </button>
            <button
              className="voice-btn"
              onClick={handleClear}
              title="Clear all"
            >
              <i className="fa fa-trash" />
            </button>
          </div>
        </div>

        {/* Transcript */}
        <div className="transcript-section">
          <div className="transcript-label">
            <i className="fa fa-comment" />
            Transcript
          </div>
          <div className="transcript-content">
            {transcript && <div className="transcript-final">{transcript}</div>}
            {interimTranscript && (
              <div className="transcript-interim">{interimTranscript}</div>
            )}
            {!transcript && !interimTranscript && (
              <div className="transcript-placeholder">
                Start speaking to generate code...
              </div>
            )}
          </div>
        </div>

        {/* Intent Recognition */}
        {intent && (
          <div className="intent-section">
            <div className="intent-label">
              <i className="fa fa-brain" />
              Intent
            </div>
            <div className="intent-display">
              <div className="intent-type">
                <span className="intent-badge" data-intent={intent.type}>
                  {intent.type}
                </span>
                {intent.target && (
                  <span className="intent-target">{intent.target}</span>
                )}
              </div>
              <div className="intent-confidence">
                Confidence: <strong>{(confidence * 100).toFixed(0)}%</strong>
              </div>
            </div>
          </div>
        )}

        {/* Code Generation */}
        {(isGenerating || generatedCode) && (
          <div className="generation-section">
            <div className="generation-label">
              <i className="fa fa-code" />
              Generated Code
              {isGenerating && (
                <span className="generation-indicator">
                  <i className="fa fa-spinner fa-spin" />
                  Generating...
                </span>
              )}
            </div>
            <div className="code-display">
              <pre className="code-content">
                <code>
                  {generatedCode.split('\n').map((line, i) => (
                    <div key={i} className={i === currentLine ? 'current-line' : ''}>
                      <span className="line-number">{i + 1}</span>
                      <span className="line-content">{line || ' '}</span>
                      {i === currentLine && (
                        <span
                          className="cursor"
                          style={{ left: `${currentColumn * 8 + 40}px` }}
                        />
                      )}
                    </div>
                  ))}
                </code>
              </pre>
            </div>
          </div>
        )}

        {/* Example Commands */}
        {!transcript && !isGenerating && (
          <div className="examples-section">
            <div className="examples-label">Try saying:</div>
            <div className="examples-grid">
              {EXAMPLE_COMMANDS.map((example, i) => (
                <button
                  key={i}
                  className="example-btn"
                  onClick={() => processCommand(example)}
                >
                  <i className="fa fa-comment" />
                  {example}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// Helper Functions
// ============================================================================

function analyzeIntent(text: string): CommandIntent {
  const lower = text.toLowerCase();

  // Create
  if (lower.includes('create') || lower.includes('make') || lower.includes('build')) {
    return {
      type: 'create',
      target: extractTarget(lower),
      action: extractAction(lower),
      parameters: extractParameters(lower),
    };
  }

  // Modify
  if (lower.includes('change') || lower.includes('modify') || lower.includes('update')) {
    return {
      type: 'modify',
      target: extractTarget(lower),
      action: extractAction(lower),
      parameters: extractParameters(lower),
    };
  }

  // Delete
  if (lower.includes('delete') || lower.includes('remove')) {
    return {
      type: 'delete',
      target: extractTarget(lower),
      parameters: extractParameters(lower),
    };
  }

  // Debug
  if (lower.includes('debug') || lower.includes('fix') || lower.includes('error')) {
    return {
      type: 'debug',
      target: extractTarget(lower),
      parameters: extractParameters(lower),
    };
  }

  // Test
  if (lower.includes('test') || lower.includes('spec')) {
    return {
      type: 'test',
      target: extractTarget(lower),
      parameters: extractParameters(lower),
    };
  }

  // Refactor
  if (lower.includes('refactor') || lower.includes('improve') || lower.includes('optimize')) {
    return {
      type: 'refactor',
      target: extractTarget(lower),
      parameters: extractParameters(lower),
    };
  }

  // Default to query
  return {
    type: 'query',
    target: extractTarget(lower),
    parameters: extractParameters(lower),
  };
}

function extractTarget(text: string): string {
  const patterns = [
    /function\s+(\w+)/,
    /class\s+(\w+)/,
    /component\s+(\w+)/,
    /file\s+(\w+)/,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) return match[1];
  }

  return '';
}

function extractAction(text: string): string {
  const actions = ['add', 'remove', 'update', 'change'];
  for (const action of actions) {
    if (text.includes(action)) return action;
  }
  return '';
}

function extractParameters(text: string): Record<string, any> {
  const params: Record<string, any> = {};

  // Extract named parameters
  const namedParamMatch = text.match(/with\s+(\w+)/);
  if (namedParamMatch) {
    params.feature = namedParamMatch[1];
  }

  return params;
}

async function simulateCodeGeneration(command: VoiceCommand): Promise<string> {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 500));

  const { intent, transcript } = command;

  // Generate mock code based on intent
  switch (intent.type) {
    case 'create':
      if (intent.target === 'function') {
        return `/**
 * ${transcript}
 *
 * Auto-generated by SuperInstance.AI Voice-to-Code
 */
export function ${intent.parameters.feature || 'example'}() {
  // Implementation
  console.log('${transcript}');

  return true;
}`;
      }
      if (intent.target === 'component') {
        return `/**
 * ${transcript}
 *
 * Auto-generated by SuperInstance.AI Voice-to-Code
 */
import * as React from 'react';

export const ${intent.parameters.feature || 'Example'}: React.FC = () => {
  return (
    <div className="${intent.parameters.feature || 'example'}">
      <h1>${transcript}</h1>
      <p>Auto-generated component</p>
    </div>
  );
};`;
      }
      break;

    case 'modify':
      return `// Modified version
export function ${intent.target || 'example'}() {
  // Updated implementation
  console.log('${transcript}');

  return true;
}`;

    case 'debug':
      return `// Debug fixes applied
export function ${intent.target || 'example'}() {
  try {
    console.log('Debug: ${transcript}');
    return true;
  } catch (error) {
    console.error('Error:', error);
    throw error;
  }
}`;

    case 'test':
      return `/**
 * Test for ${intent.target}
 *
 * Auto-generated by SuperInstance.AI
 */
describe('${intent.target}', () => {
  it('should work correctly', () => {
    const result = ${intent.target}();
    expect(result).toBe(true);
  });

  it('should handle edge cases', () => {
    const result = ${intent.target}(null);
    expect(result).toBe(false);
  });
});`;

    case 'refactor':
      return `/**
 * Refactored version of ${intent.target}
 *
 * Improvements:
 * - Better naming
 * - Improved performance
 * - Added documentation
 */
export function ${intent.target || 'example'}() {
  // Optimized implementation
  const result = processInput();

  return result;
}`;

    default:
      return `// Generated code for: ${transcript}
console.log('${transcript}');`;
  }

  return `// Generated for: ${transcript}`;
}

// ============================================================================
// Constants
// ============================================================================

const EXAMPLE_COMMANDS = [
  'Create a function to calculate fibonacci numbers',
  'Make a React component for user profile',
  'Write a test for the authentication module',
  'Debug the payment processing function',
  'Refactor the data service to use async/await',
  'Add error handling to the API client',
  'Create a class for managing game state',
  'Generate a function to validate email addresses',
];

// ============================================================================
// Styles (to be moved to CSS file)
// ============================================================================

const styles = `
.voice-to-code-experience {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;
  background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
  color: #eee;
  overflow: hidden;
}

.voice-coding-canvas {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 1;
}

.voice-coding-interface {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  padding: 20px;
  gap: 20px;
  height: 100%;
  overflow-y: auto;
}

.voice-coding-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-bottom: 15px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.voice-coding-title {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0;
  font-size: 1.5rem;
  color: #4ecdc4;
}

.voice-coding-controls {
  display: flex;
  gap: 10px;
}

.voice-btn {
  padding: 10px 20px;
  border: 2px solid #4ecdc4;
  border-radius: 25px;
  background: transparent;
  color: #4ecdc4;
  font-size: 0.9rem;
  cursor: pointer;
  transition: all 0.3s ease;
  display: flex;
  align-items: center;
  gap: 8px;
}

.voice-btn:hover {
  background: #4ecdc4;
  color: #1a1a2e;
  transform: translateY(-2px);
  box-shadow: 0 5px 20px rgba(78, 205, 196, 0.3);
}

.voice-btn.listening {
  background: #ff6b6b;
  border-color: #ff6b6b;
  color: white;
  animation: pulse 2s ease-in-out infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.8; transform: scale(1.05); }
}

.transcript-section,
.intent-section,
.generation-section {
  background: rgba(255, 255, 255, 0.05);
  border-radius: 12px;
  padding: 15px;
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.transcript-label,
.intent-label,
.generation-label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.9rem;
  color: #4ecdc4;
  margin-bottom: 10px;
}

.transcript-content {
  min-height: 60px;
  padding: 10px;
  background: rgba(0, 0, 0, 0.2);
  border-radius: 8px;
}

.transcript-final {
  color: #4ecdc4;
  font-size: 1.1rem;
  margin-bottom: 5px;
}

.transcript-interim {
  color: rgba(255, 255, 255, 0.5);
  font-style: italic;
}

.transcript-placeholder {
  color: rgba(255, 255, 255, 0.3);
  text-align: center;
  padding: 15px;
}

.intent-display {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.intent-type {
  display: flex;
  align-items: center;
  gap: 10px;
}

.intent-badge {
  padding: 5px 15px;
  border-radius: 20px;
  font-size: 0.85rem;
  font-weight: bold;
  text-transform: uppercase;
  letter-spacing: 1px;
}

.intent-badge[data-intent="create"] { background: #4ecdc4; color: #1a1a2e; }
.intent-badge[data-intent="modify"] { background: #ffa07a; color: #1a1a2e; }
.intent-badge[data-intent="delete"] { background: #ff6b6b; color: #1a1a2e; }
.intent-badge[data-intent="debug"] { background: #f7dc6f; color: #1a1a2e; }
.intent-badge[data-intent="test"] { background: #98d8c8; color: #1a1a2e; }
.intent-badge[data-intent="refactor"] { background: #bb8fce; color: #1a1a2e; }

.intent-target {
  color: #fff;
  font-family: monospace;
  background: rgba(255, 255, 255, 0.1);
  padding: 3px 8px;
  border-radius: 4px;
}

.intent-confidence {
  font-size: 0.85rem;
  color: rgba(255, 255, 255, 0.6);
}

.code-display {
  position: relative;
  max-height: 400px;
  overflow-y: auto;
  background: rgba(0, 0, 0, 0.3);
  border-radius: 8px;
  padding: 15px;
}

.code-content {
  font-family: 'Fira Code', 'Monaco', 'Consolas', monospace;
  font-size: 0.9rem;
  line-height: 1.6;
  margin: 0;
}

.code-content > code {
  display: block;
}

.code-content > code > div {
  position: relative;
  display: flex;
  padding: 2px 0;
  transition: background 0.3s ease;
}

.code-content > code > div.current-line {
  background: rgba(78, 205, 196, 0.1);
}

.line-number {
  min-width: 30px;
  color: rgba(255, 255, 255, 0.3);
  text-align: right;
  padding-right: 15px;
  user-select: none;
}

.line-content {
  flex: 1;
  color: #eee;
  white-space: pre-wrap;
  word-break: break-word;
}

.cursor {
  position: absolute;
  width: 2px;
  height: 20px;
  background: #4ecdc4;
  animation: blink 1s step-end infinite;
}

@keyframes blink {
  0%, 50% { opacity: 1; }
  51%, 100% { opacity: 0; }
}

.generation-indicator {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
  color: #4ecdc4;
  font-size: 0.85rem;
}

.examples-section {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.examples-label {
  text-align: center;
  color: rgba(255, 255, 255, 0.5);
  margin-bottom: 20px;
}

.examples-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 10px;
}

.example-btn {
  padding: 15px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.05);
  color: #eee;
  text-align: left;
  cursor: pointer;
  transition: all 0.3s ease;
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 0.9rem;
}

.example-btn:hover {
  background: rgba(78, 205, 196, 0.1);
  border-color: #4ecdc4;
  transform: translateX(5px);
}
`;
