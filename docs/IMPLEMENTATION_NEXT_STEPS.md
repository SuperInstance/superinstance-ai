# Implementation Next Steps - SuperInstance.AI

**Document Date**: 2026-01-15
**Document Type**: Actionable Implementation Plan
**Purpose**: Step-by-step guide for starting Wave 2 implementation
**Timeline**: Week 1-4 (Quick Wins phase)

---

## Executive Summary

**This document provides actionable next steps for implementing Wave 2, starting with the highest-ROI components (MiniMax M2.1, Semantic Cache, ICM Memory, Speech 2.6). The goal is to achieve 70% cost reduction ($995,600/year savings) by end of Week 4.**

### Priority Order

| Priority | Component | ROI | Effort | Week |
|----------|-----------|-----|--------|------|
| **P0-Highest** | MiniMax M2.1 | $345,600/year | 2 weeks | 1-2 |
| **P0-Highest** | Speech 2.6 | $300,000/year | 1 week | 2 |
| **P0-Highest** | Semantic Cache | $200,000/year | 2 weeks | 3-4 |
| **P0-Highest** | ICM Memory | $150,000/year | 3 weeks | 3-4 |

**Combined ROI: $995,600/year (70% cost reduction)**

---

## Week 1: MiniMax M2.1 Integration - Setup

### Monday: Account Setup + Configuration

#### Morning Tasks (2 hours)

1. **Set up MiniMax Developer Account**
   - Sign up at https://api.minimax.chat/
   - Complete identity verification
   - Navigate to developer console
   - Generate API keys (production + test)
   - **Deliverable**: API keys in environment variables

2. **Configure Environment Variables**
   ```bash
   # Add to .env.local
   MINIMAX_API_KEY=your_api_key_here
   MINIMAX_API_URL=https://api.minimax.chat/v1
   MINIMAX_MODEL=abab6.5s-chat
   MINIMAX_MODEL_PRO=abab6.5s-chat
   ```
   - **Deliverable**: Environment configured

3. **Review MiniMax Documentation**
   - Read: https://github.com/MoonshotAI/Moonshot-API-docs
   - Understand rate limits (100 RPM for free tier)
   - Understand pricing (¥12/1M tokens for input)
   - **Deliverable**: Notes on key constraints

#### Afternoon Tasks (4 hours)

4. **Review ai-router Package**
   - File: `/packages/@superinstance/ai-router/src/ai-router.ts`
   - Understand current provider architecture
   - Identify integration points
   - **Deliverable**: Integration plan document

5. **Create MiniMax Provider**
   - File: `/packages/@superinstance/ai-router/src/providers/minimax.ts`
   ```typescript
   export interface MiniMaxConfig {
     apiKey: string;
     baseURL?: string;
     model?: string;
   }

   export class MiniMaxProvider implements AIProvider {
     private config: MiniMaxConfig;

     constructor(config: MiniMaxConfig) {
       this.config = {
         baseURL: 'https://api.minimax.chat/v1',
         model: 'abab6.5s-chat',
         ...config
       };
     }

     async chat(params: ChatParams): Promise<ChatResponse> {
       // Implementation
     }
   }
   ```
   - **Deliverable**: MiniMax provider skeleton

**Monday Checklist**:
- [ ] MiniMax account set up
- [ ] API keys configured
- [ ] Documentation reviewed
- [ ] ai-router package reviewed
- [ ] MiniMax provider skeleton created

---

### Tuesday: Provider Implementation

#### Morning Tasks (4 hours)

1. **Implement MiniMax Chat Completion**
   - File: `/packages/@superinstance/ai-router/src/providers/minimax.ts`
   ```typescript
   async chat(params: ChatParams): Promise<ChatResponse> {
     const response = await fetch(`${this.config.baseURL}/chat/completions`, {
       method: 'POST',
       headers: {
         'Content-Type': 'application/json',
         'Authorization': `Bearer ${this.config.apiKey}`
       },
       body: JSON.stringify({
         model: this.config.model,
         messages: params.messages,
         temperature: params.temperature ?? 0.7,
         max_tokens: params.maxTokens ?? 2048
       })
     });

     if (!response.ok) {
       throw new Error(`MiniMax API error: ${response.statusText}`);
     }

     const data = await response.json();
     return {
       content: data.choices[0].message.content,
       usage: {
         promptTokens: data.usage.prompt_tokens,
         completionTokens: data.usage.completion_tokens,
         totalTokens: data.usage.total_tokens
       }
     };
   }
   ```
   - **Deliverable**: Chat completion implemented

2. **Add Streaming Support**
   ```typescript
   async streamChat(params: ChatParams): Promise<AsyncIterable<ChatChunk>> {
     const response = await fetch(`${this.config.baseURL}/chat/completions`, {
       method: 'POST',
       headers: {
         'Content-Type': 'application/json',
         'Authorization': `Bearer ${this.config.apiKey}`
       },
       body: JSON.stringify({
         model: this.config.model,
         messages: params.messages,
         stream: true
       })
     });

     return this.parseStream(response.body);
   }
   ```
   - **Deliverable**: Streaming support implemented

#### Afternoon Tasks (4 hours)

3. **Add Error Handling**
   ```typescript
   private handleError(error: any): never {
     if (error.response?.status === 429) {
       throw new Error('MiniMax rate limit exceeded');
     }
     if (error.response?.status === 401) {
       throw new Error('MiniMax API key invalid');
     }
     throw new Error(`MiniMax error: ${error.message}`);
   }
   ```
   - **Deliverable**: Error handling implemented

4. **Add Logging**
   ```typescript
   private logRequest(params: ChatParams) {
     console.log('[MiniMax] Request:', {
       model: this.config.model,
       messageCount: params.messages.length
     });
   }

   private logResponse(response: ChatResponse, duration: number) {
     console.log('[MiniMax] Response:', {
       duration: `${duration}ms`,
       tokens: response.usage.totalTokens
     });
   }
   ```
   - **Deliverable**: Logging implemented

**Tuesday Checklist**:
- [ ] Chat completion implemented
- [ ] Streaming support implemented
- [ ] Error handling implemented
- [ ] Logging implemented

---

### Wednesday: Smart Routing Logic

#### Morning Tasks (4 hours)

1. **Implement Complexity-Based Routing**
   - File: `/packages/@superinstance/ai-router/src/smart-router.ts`
   ```typescript
   export interface ComplexityScore {
     level: 'simple' | 'medium' | 'complex';
     score: number;
     factors: string[];
   }

   export class SmartRouter {
     async calculateComplexity(params: ChatParams): Promise<ComplexityScore> {
       let score = 0;
       const factors: string[] = [];

       // Factor 1: Message length
       const totalLength = params.messages.reduce((sum, m) =>
         sum + m.content.length, 0);
       if (totalLength > 10000) {
         score += 30;
         factors.push('long-context');
       } else if (totalLength > 5000) {
         score += 15;
         factors.push('medium-context');
       }

       // Factor 2: Code presence
       const hasCode = params.messages.some(m =>
         /```[\s\S]*?```/.test(m.content));
       if (hasCode) {
         score += 25;
         factors.push('code-generation');
       }

       // Factor 3: Technical terminology
       const technicalTerms = /\b(API|database|authentication|encryption)\b/gi;
       if (technicalTerms.test(params.messages.join())) {
         score += 20;
         factors.push('technical');
       }

       // Factor 4: Multi-turn conversation
       if (params.messages.length > 5) {
         score += 15;
         factors.push('multi-turn');
       }

       // Determine level
       let level: 'simple' | 'medium' | 'complex';
       if (score >= 50) {
         level = 'complex';
       } else if (score >= 25) {
         level = 'medium';
       } else {
         level = 'simple';
       }

       return { level, score, factors };
     }
   }
   ```
   - **Deliverable**: Complexity scoring implemented

#### Afternoon Tasks (4 hours)

2. **Implement Provider Selection**
   ```typescript
   async selectProvider(complexity: ComplexityScore): Promise<string> {
     switch (complexity.level) {
       case 'simple':
         return 'minimax'; // Cheapest for simple tasks
       case 'medium':
         return 'minimax'; // Still good for medium
       case 'complex':
         return 'gpt-4'; // Premium for complex
       default:
         return 'minimax';
     }
   }
   ```
   - **Deliverable**: Provider selection implemented

3. **Integrate with ai-router**
   ```typescript
   export class AIRouter {
     private smartRouter: SmartRouter;

     async route(params: ChatParams): Promise<ChatResponse> {
       // Calculate complexity
       const complexity = await this.smartRouter.calculateComplexity(params);

       // Select provider
       const providerId = await this.smartRouter.selectProvider(complexity);

       // Log routing decision
       console.log('[AIRouter] Route:', {
         complexity: complexity.level,
         score: complexity.score,
         factors: complexity.factors,
         provider: providerId
       });

       // Execute with selected provider
       const provider = this.providers.get(providerId);
       return provider.chat(params);
     }
   }
   ```
   - **Deliverable**: Smart routing integrated

**Wednesday Checklist**:
- [ ] Complexity scoring implemented
- [ ] Provider selection implemented
- [ ] Smart routing integrated

---

### Thursday: Testing + Validation

#### Morning Tasks (4 hours)

1. **Create Test Suite**
   - File: `/packages/@superinstance/ai-router/src/__tests__/minimax.test.ts`
   ```typescript
   describe('MiniMax Provider', () => {
     it('should handle simple queries', async () => {
       const provider = new MiniMaxProvider({
         apiKey: process.env.MINIMAX_API_KEY
       });

       const response = await provider.chat({
         messages: [{ role: 'user', content: 'Hello!' }]
       });

       expect(response.content).toBeTruthy();
       expect(response.usage.totalTokens).toBeGreaterThan(0);
     });

     it('should handle code generation', async () => {
       const provider = new MiniMaxProvider({
         apiKey: process.env.MINIMAX_API_KEY
       });

       const response = await provider.chat({
         messages: [{
           role: 'user',
           content: 'Write a function to add two numbers'
         }]
       });

       expect(response.content).toContain('function');
     });
   });
   ```
   - **Deliverable**: Test suite created

2. **Run Tests**
   ```bash
   cd packages/@superinstance/ai-router
   npm test
   ```
   - **Deliverable**: Tests passing

#### Afternoon Tasks (4 hours)

3. **Manual Testing**
   - Test with various query types
   - Verify routing decisions
   - Check cost tracking
   - **Deliverable**: Manual test results

4. **Cost Analysis**
   ```typescript
   // Track costs by provider
   const costTracker = {
     minimax: { tokens: 0, cost: 0 },
     gpt4: { tokens: 0, cost: 0 }
   };

   // After 100 requests
   console.log('[Cost Analysis]', {
     minimax: {
       tokens: costTracker.minimax.tokens,
       cost: costTracker.minimax.cost,
       avgCost: costTracker.minimax.cost / costTracker.minimax.tokens
     },
     savings: {
       vsGpt4: ((oldCost - newCost) / oldCost * 100).toFixed(2) + '%'
     }
   });
   ```
   - **Deliverable**: Cost analysis report

**Thursday Checklist**:
- [ ] Test suite created
- [ ] Tests passing
- [ ] Manual testing complete
- [ ] Cost analysis report

---

### Friday: Deployment + Monitoring

#### Morning Tasks (4 hours)

1. **Deploy to Staging**
   ```bash
   # Build package
   cd packages/@superinstance/ai-router
   npm run build

   # Deploy to staging
   npm run deploy:staging
   ```
   - **Deliverable**: Deployed to staging

2. **Set Up Monitoring**
   ```typescript
   // Add to ai-router
   export class RouterMetrics {
     private metrics: Map<string, number> = new Map();

     recordRequest(provider: string, complexity: string, duration: number) {
       const key = `${provider}:${complexity}`;
       this.metrics.set(key, (this.metrics.get(key) || 0) + 1);
     }

     getMetrics() {
       return Object.fromEntries(this.metrics);
     }
   }
   ```
   - **Deliverable**: Monitoring configured

#### Afternoon Tasks (4 hours)

3. **Create Dashboard**
   - File: `/apps/theia-ide/extensions/si-cost-analytics/src/widgets/CostDashboard.tsx`
   ```typescript
   export function CostDashboard() {
     const [metrics, setMetrics] = useState(null);

     useEffect(() => {
       fetch('/api/metrics/cost')
         .then(r => r.json())
         .then(setMetrics);
     }, []);

     return (
       <div className="cost-dashboard">
         <h3>Cost Analytics</h3>
         <MetricCard
           title="Today's Cost"
           value={`$${metrics?.todayCost.toFixed(2)}`}
           change={`${metrics?.savings}% savings`}
         />
         <MetricCard
           title="Requests by Provider"
           data={metrics?.byProvider}
         />
       </div>
     );
   }
   ```
   - **Deliverable**: Dashboard created

4. **Document Integration**
   - File: `/docs/implementation/MINIMAX_INTEGRATION_GUIDE.md`
   - Include setup instructions
   - Include configuration examples
   - Include troubleshooting tips
   - **Deliverable**: Documentation complete

**Friday Checklist**:
- [ ] Deployed to staging
- [ ] Monitoring configured
- [ ] Dashboard created
- [ ] Documentation complete

---

## Week 2: MiniMax A/B Testing + Speech 2.6 Setup

### Monday: A/B Testing Framework

#### Morning Tasks (4 hours)

1. **Implement A/B Testing**
   - File: `/packages/@superinstance/ai-router/src/ab-testing.ts`
   ```typescript
   export interface ABTestConfig {
     name: string;
     variants: {
       control: string; // Provider ID
       treatment: string; // Provider ID
     };
     trafficPercentage: number; // 0-100
   }

   export class ABTestManager {
     private tests: Map<string, ABTestConfig> = new Map();

     registerTest(config: ABTestConfig) {
       this.tests.set(config.name, config);
     }

     async shouldRouteToTreatment(testName: string, userId: string): Promise<boolean> {
       const test = this.tests.get(testName);
       if (!test) return false;

       // Hash userId to determine bucket
       const hash = this.hashUserId(userId);
       return hash < test.trafficPercentage / 100;
     }

     private hashUserId(userId: string): number {
       // Simple hash function
       let hash = 0;
       for (let i = 0; i < userId.length; i++) {
         hash = ((hash << 5) - hash) + userId.charCodeAt(i);
         hash |= 0;
       }
       return Math.abs(hash) / 0xFFFFFFFF;
     }
   }
   ```
   - **Deliverable**: A/B testing implemented

#### Afternoon Tasks (4 hours)

2. **Register MiniMax A/B Test**
   ```typescript
   const abManager = new ABTestManager();

   abManager.registerTest({
     name: 'minimax-vs-gpt4-simple',
     variants: {
       control: 'gpt-4',
       treatment: 'minimax'
     },
     trafficPercentage: 50 // Start with 50%
   });
   ```
   - **Deliverable**: A/B test registered

3. **Integrate with Router**
   ```typescript
   async route(params: ChatParams, userId: string): Promise<ChatResponse> {
     const complexity = await this.smartRouter.calculateComplexity(params);

     // Check A/B tests
     if (complexity.level === 'simple') {
       const useTreatment = await this.abManager.shouldRouteToTreatment(
         'minimax-vs-gpt4-simple',
         userId
       );

       const providerId = useTreatment ? 'minimax' : 'gpt-4';
       return this.providers.get(providerId).chat(params);
     }

     // Default routing
     return this.getDefaultProvider(complexity).chat(params);
   }
   ```
   - **Deliverable**: A/B testing integrated

**Monday Checklist**:
- [ ] A/B testing implemented
- [ ] MiniMax A/B test registered
- [ ] A/B testing integrated with router

---

### Tuesday: Speech 2.6 Account Setup

#### Morning Tasks (2 hours)

1. **Set up Speech 2.6 Account**
   - Sign up at https://speech.synesthesiah.com/
   - Complete identity verification
   - Navigate to developer console
   - Generate API keys
   - **Deliverable**: API keys configured

2. **Configure Environment Variables**
   ```bash
   # Add to .env.local
   SPEECH26_API_KEY=your_api_key_here
   SPEECH26_API_URL=https://api.speech26.com/v1
   SPEECH26_VOICE=en-US-Neural2-C
   ```
   - **Deliverable**: Environment configured

#### Afternoon Tasks (4 hours)

3. **Review Speech 2.6 Documentation**
   - Understand streaming TTS
   - Understand interruption handling
   - Understand latency optimization
   - **Deliverable**: Notes on key features

4. **Create Speech 2.6 Client**
   - File: `/backend/workers/voice-pipeline/src/speech26-client.ts`
   ```typescript
   export class Speech26Client {
     private apiKey: string;
     private baseURL: string;

     constructor(config: { apiKey: string; baseURL?: string }) {
       this.apiKey = config.apiKey;
       this.baseURL = config.baseURL || 'https://api.speech26.com/v1';
     }

     async synthesize(params: {
       text: string;
       voice?: string;
       speed?: number;
     }): Promise<{ audio: ArrayBuffer; duration: number }> {
       const response = await fetch(`${this.baseURL}/tts`, {
         method: 'POST',
         headers: {
           'Content-Type': 'application/json',
           'Authorization': `Bearer ${this.apiKey}`
         },
         body: JSON.stringify({
           text: params.text,
           voice: params.voice || 'en-US-Neural2-C',
           speed: params.speed || 1.0
         })
       });

       if (!response.ok) {
         throw new Error(`Speech 2.6 error: ${response.statusText}`);
       }

       const audio = await response.arrayBuffer();
       return { audio, duration: 0 }; // Duration will be calculated
     }
   }
   ```
   - **Deliverable**: Speech 2.6 client created

**Tuesday Checklist**:
- [ ] Speech 2.6 account set up
- [ ] Environment variables configured
- [ ] Documentation reviewed
- [ ] Speech 2.6 client created

---

### Wednesday-Thursday: Speech 2.6 Streaming Implementation

#### Wednesday Tasks (8 hours)

1. **Implement Streaming TTS**
   ```typescript
   async streamSynthesize(params: {
     text: string;
     voice?: string;
     onChunk: (chunk: ArrayBuffer) => void;
     onEnd: () => void;
   }): Promise<void> {
     const response = await fetch(`${this.baseURL}/tts/stream`, {
       method: 'POST',
       headers: {
         'Content-Type': 'application/json',
         'Authorization': `Bearer ${this.apiKey}`
       },
       body: JSON.stringify({
         text: params.text,
         voice: params.voice || 'en-US-Neural2-C'
       })
     });

     const reader = response.body.getReader();
     const decoder = new TextDecoder();

     while (true) {
       const { done, value } = await reader.read();
       if (done) break;

       params.onChunk(value);
     }

     params.onEnd();
   }
   ```
   - **Deliverable**: Streaming TTS implemented

2. **Test Latency**
   ```typescript
   // Measure time to first audio
   const startTime = Date.now();

   await client.streamSynthesize({
     text: 'Hello, this is a test.',
     onChunk: (chunk) => {
       if (!this.firstChunkTime) {
         this.firstChunkTime = Date.now() - startTime;
         console.log(`Time to first audio: ${this.firstChunkTime}ms`);
       }
       // Play audio chunk
     },
     onEnd: () => {
       const totalTime = Date.now() - startTime;
       console.log(`Total time: ${totalTime}ms`);
     }
   });
   ```
   - **Deliverable**: Latency measured (<250ms target)

**Wednesday Checklist**:
- [ ] Streaming TTS implemented
- [ ] Latency measured
- [ ] Target <250ms achieved

#### Thursday Tasks (8 hours)

3. **Implement Interruption Handling**
   ```typescript
   export class InterruptibleTTS {
     private currentPlayback: AudioContext | null = null;
     private interruptionRequested = false;

     async speak(text: string) {
       this.interruptionRequested = false;

      await client.streamSynthesize({
         text,
         onChunk: (chunk) => {
           if (this.interruptionRequested) {
             this.stop();
             return;
           }
           this.playChunk(chunk);
         },
         onEnd: () => {
           this.currentPlayback = null;
         }
       });
     }

     interrupt() {
       this.interruptionRequested = true;
       this.stop();
     }

     private stop() {
       if (this.currentPlayback) {
         this.currentPlayback.close();
         this.currentPlayback = null;
       }
     }

     private playChunk(chunk: ArrayBuffer) {
       // Play audio chunk
     }
   }
   ```
   - **Deliverable**: Interruption handling implemented

4. **Integration Testing**
   - Test with voice commands
   - Test with long text
   - Test interruption scenarios
   - **Deliverable**: Integration tests passing

**Thursday Checklist**:
- [ ] Interruption handling implemented
- [ ] Integration tests passing

---

### Friday: Speech 2.6 Deployment

#### Tasks (8 hours)

1. **Deploy to Staging**
   - Deploy voice-pipeline worker
   - Configure WebSocket endpoints
   - Test streaming endpoints
   - **Deliverable**: Deployed to staging

2. **Performance Testing**
   - Measure p50 latency
   - Measure p95 latency
   - Measure p99 latency
   - **Deliverable**: Performance report

3. **Documentation**
   - File: `/docs/implementation/SPEECH26_INTEGRATION_GUIDE.md`
   - Include setup instructions
   - Include configuration examples
   - Include optimization tips
   - **Deliverable**: Documentation complete

**Friday Checklist**:
- [ ] Deployed to staging
- [ ] Performance report complete
- [ ] Documentation complete

---

## Week 3-4: Semantic Cache + ICM Memory

### Week 3: Semantic Cache Implementation

#### Monday: Cloudflare Vectorize Setup

#### Tasks (8 hours)

1. **Enable Cloudflare Vectorize**
   - Log in to Cloudflare dashboard
   - Navigate to Vectorize
   - Create index: `semantic-cache`
   - Configure dimensions: 1536 (OpenAI embeddings)
   - **Deliverable**: Vectorize index created

2. **Set Up Workers AI Embeddings**
   - Enable Workers AI in account
   - Generate API key
   - Test embeddings endpoint
   - **Deliverable**: Workers AI configured

3. **Create Semantic Cache Service**
   - File: `/backend/workers/semantic-cache/src/semantic-cache.ts`
   ```typescript
   export class SemanticCache {
     private vectorize: VectorizeIndex;
     private embeddings: WorkersAI;

     async query(request: string): Promise<CacheEntry | null> {
       // Generate embedding for request
       const embedding = await this.embeddings.embed(request);

       // Search Vectorize
       const results = await this.vectorize.query(embedding, {
         topK: 1,
         namespace: 'semantic-cache',
         returnMetadata: true
       });

       if (results.matches.length > 0) {
         const match = results.matches[0];
         if (match.score > 0.9) { // High similarity threshold
           return JSON.parse(match.metadata.json);
         }
       }

       return null;
     }

     async store(request: string, response: any): Promise<void> {
       // Generate embedding
       const embedding = await this.embeddings.embed(request);

       // Store in Vectorize
       await this.vectorize.upsert([{
         id: this.generateId(),
         values: embedding,
         metadata: {
           json: JSON.stringify(response),
           timestamp: Date.now()
         }
       }], {
         namespace: 'semantic-cache'
       });
     }
   }
   ```
   - **Deliverable**: Semantic cache service created

**Monday Checklist**:
- [ ] Vectorize index created
- [ ] Workers AI configured
- [ ] Semantic cache service created

---

#### Tuesday-Friday: Semantic Cache Integration

#### Tasks (40 hours)

1. **Integrate with AI Router**
   ```typescript
   async route(params: ChatParams): Promise<ChatResponse> {
     // Check cache first
     const cacheKey = this.getCacheKey(params);
     const cached = await this.semanticCache.query(cacheKey);
     if (cached) {
       console.log('[Cache] Hit');
       return cached.response;
     }

     // Cache miss - route to provider
     console.log('[Cache] Miss');
     const response = await this.provider.chat(params);

     // Store in cache
     await this.semanticCache.store(cacheKey, response);

     return response;
   }
   ```
   - **Deliverable**: Cache integrated

2. **Implement Cache Metrics**
   ```typescript
   export class CacheMetrics {
     private hits = 0;
     private misses = 0;

   recordHit() { this.hits++; }
   recordMiss() { this.misses++; }

   getHitRate(): number {
     const total = this.hits + this.misses;
     return total > 0 ? this.hits / total : 0;
   }
   }
   ```
   - **Deliverable**: Cache metrics implemented

3. **Testing + Optimization**
   - Test cache hit rate (80%+ target)
   - Optimize embedding generation
   - Optimize similarity threshold
   - **Deliverable**: Cache optimized

**Tuesday-Friday Checklist**:
- [ ] Cache integrated
- [ ] Cache metrics implemented
- [ ] Cache optimized (80%+ hit rate)

---

### Week 4: ICM Memory Implementation

#### Monday-Wednesday: ICM Basic Tiers

#### Tasks (24 hours)

1. **Implement Session Tier**
   - File: `/backend/workers/memory/src/icm/session-tier.ts`
   ```typescript
   export class SessionTier {
     private messages: Map<string, Message[]> = new Map();

     addMessage(sessionId: string, message: Message) {
       if (!this.messages.has(sessionId)) {
         this.messages.set(sessionId, []);
       }
       this.messages.get(sessionId)!.push(message);
     }

     getMessages(sessionId: string): Message[] {
       return this.messages.get(sessionId) || [];
     }

   consolidate(sessionId: string): Message[] {
       const messages = this.getMessages(sessionId);
       // Remove duplicates
       // Summarize long threads
       return this.consolidateMessages(messages);
     }
   }
   ```
   - **Deliverable**: Session tier implemented

2. **Implement Thread Tier**
   - File: `/backend/workers/memory/src/icm/thread-tier.ts`
   ```typescript
   export class ThreadTier {
     private threads: Map<string, Thread> = new Map();

     createThread(sessionId: string, topic: string): string {
       const threadId = this.generateId();
       this.threads.set(threadId, {
         id: threadId,
         sessionId,
         topic,
         messages: [],
         createdAt: Date.now()
       });
       return threadId;
     }

     addToThread(threadId: string, message: Message) {
       const thread = this.threads.get(threadId);
       if (thread) {
         thread.messages.push(message);
       }
     }
   }
   ```
   - **Deliverable**: Thread tier implemented

3. **Implement Compression**
   ```typescript
   export class ICMCompressor {
     compress(messages: Message[]): Message[] {
       // Remove redundant messages
       const deduped = this.deduplicate(messages);

       // Summarize long sequences
       const summarized = this.summarize(deduped);

       // Extract key information
       const extracted = this.extractKeyInfo(summarized);

       return extracted;
     }

   private deduplicate(messages: Message[]): Message[] {
       const seen = new Set<string>();
       return messages.filter(m => {
         const hash = this.hashMessage(m);
         if (seen.has(hash)) return false;
         seen.add(hash);
         return true;
       });
   }
   }
   ```
   - **Deliverable**: Compression implemented

**Monday-Wednesday Checklist**:
- [ ] Session tier implemented
- [ ] Thread tier implemented
- [ ] Compression implemented

---

#### Thursday-Friday: ICM Integration + Testing

#### Tasks (16 hours)

1. **Integrate with Memory Worker**
   ```typescript
   export class ICMManager {
     private sessionTier: SessionTier;
     private threadTier: ThreadTier;
     private compressor: ICMCompressor;

     async storeMessage(sessionId: string, message: Message) {
       // Add to session
       this.sessionTier.addMessage(sessionId, message);

       // Check if thread should be created
       if (this.shouldCreateThread(message)) {
         const threadId = this.threadTier.createThread(
           sessionId,
           this.extractTopic(message)
         );
         this.threadTier.addToThread(threadId, message);
       }
     }

     async getCompressedHistory(sessionId: string): Promise<Message[]> {
       // Get session messages
       const messages = this.sessionTier.getMessages(sessionId);

       // Compress
       const compressed = this.compressor.compress(messages);

       return compressed;
     }
   }
   ```
   - **Deliverable**: ICM integrated

2. **Testing**
   - Test token reduction (60% target)
   - Test compression quality
   - Test retrieval accuracy
   - **Deliverable**: Tests passing

3. **Documentation**
   - File: `/docs/implementation/ICM_INTEGRATION_GUIDE.md`
   - Include architecture overview
   - Include configuration examples
   - Include optimization tips
   - **Deliverable**: Documentation complete

**Thursday-Friday Checklist**:
- [ ] ICM integrated
- [ ] Tests passing (60% token reduction)
- [ ] Documentation complete

---

## Success Criteria

### Week 1-2 Success Criteria

- [ ] MiniMax M2.1 integrated and operational
- [ ] Smart routing working (complexity-based)
- [ ] 92% cost reduction achieved (vs GPT-4)
- [ ] Speech 2.6 streaming TTS working
- [ ] TTS latency <250ms achieved
- [ ] Interruption handling working
- [ ] A/B testing framework operational

**Expected ROI: $645,600/year**

### Week 3-4 Success Criteria

- [ ] Semantic cache operational
- [ ] 80%+ cache hit rate achieved
- [ ] 73% additional cost reduction achieved
- [ ] ICM session + thread tiers working
- [ ] 60% token reduction achieved
- [ ] Compression quality maintained

**Expected ROI: $350,000/year**

### Phase 1 Total Success Criteria

- [ ] 70% combined cost reduction achieved
- [ ] $995,600/year savings realized
- [ ] All systems operational
- [ ] Monitoring configured
- [ ] Documentation complete

**Total Phase 1 ROI: $995,600/year (70% cost reduction)**

---

## Next Steps After Week 4

After completing Phase 1 (Weeks 1-4), proceed to:

1. **Week 5-6**: Hypergraph Orchestrator implementation
2. **Week 7-8**: Agent Coordination implementation
3. **Week 9-12**: Godot Bridge V2.0 + UX enhancements

**See `/docs/WAVE2_STATUS_REPORT.md` for complete roadmap.**

---

## Troubleshooting

### Common Issues

#### MiniMax Integration Issues

**Issue**: API key invalid
- **Solution**: Regenerate API key in MiniMax console
- **Check**: Environment variables properly set

**Issue**: Rate limit exceeded
- **Solution**: Implement exponential backoff
- **Check**: Rate limit (100 RPM for free tier)

**Issue**: Poor quality on complex queries
- **Solution**: Adjust complexity threshold
- **Check**: Routing logic configured correctly

#### Speech 2.6 Integration Issues

**Issue**: TTS latency >250ms
- **Solution**: Optimize streaming pipeline
- **Check**: Network latency to Speech 2.6 servers

**Issue**: Interruption not working
- **Solution**: Check WebSocket connection
- **Check**: Audio context properly closed

#### Semantic Cache Issues

**Issue**: Low cache hit rate (<80%)
- **Solution**: Adjust similarity threshold
- **Check**: Embedding quality

**Issue**: Slow cache queries
- **Solution**: Optimize Vectorize index
- **Check**: Network latency to Cloudflare

#### ICM Memory Issues

**Issue**: Token reduction <60%
- **Solution**: Tune compression algorithm
- **Check**: Deduplication working

**Issue**: Poor compression quality
- **Solution**: Adjust summarization
- **Check**: Key information extraction

---

## Resources

### Documentation

- MiniMax API: https://github.com/MoonshotAI/Moonshot-API-docs
- Speech 2.6: https://speech.synesthesiah.com/docs
- Cloudflare Vectorize: https://developers.cloudflare.com/vectorize/
- Workers AI: https://developers.cloudflare.com/workers-ai/

### Research Documents

- `/docs/research/MINIMAX_M2_1_INTEGRATION_RESEARCH.md`
- `/docs/research/SPEECH_26_TTS_IMPLEMENTATION.md`
- `/docs/research/SEMANTIC_CACHE_IMPLEMENTATION.md`
- `/docs/research/ICM_6TIER_IMPLEMENTATION.md`

### Implementation Guides

- `/docs/implementation/MINIMAX_INTEGRATION_GUIDE.md`
- `/docs/implementation/SPEECH26_INTEGRATION_GUIDE.md`
- `/docs/implementation/SEMANTIC_CACHE_INTEGRATION_GUIDE.md`
- `/docs/implementation/ICM_INTEGRATION_GUIDE.md`

---

**Document Status**: ✅ COMPLETE
**Implementation Ready**: ✅ YES
**Next Action**: Begin Week 1 Monday tasks

---

**End of Implementation Next Steps**
