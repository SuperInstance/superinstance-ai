/**
 * Cloudflare Worker for SuperInstance.AI MiniMax/z.ai Integration
 */

interface Env {
  MINIMAX_API_KEY?: string;
  ZAI_API_KEY?: string;
  ASI_BUCKET: R2Bucket;
}

interface ChatRequest {
  provider: 'zai' | 'minimax';
  model: string;
  apiKey: string;
  baseUrl: string;
  messages: Array<{ role: string; content: string }>;
}

interface ChatResponse {
  content: string;
  tokens: number;
  cost: number;
  gpt4oCost: number;
}

const PRICING = {
  'z.ai': {
    'glm-4': { input: 0.5, output: 0.5 },
    'glm-4-flash': { input: 0, output: 0 },
    'glm-4-plus': { input: 3.34, output: 3.34 },
  },
  'minimax': {
    'MiniMax-M2.1': { input: 0.3, output: 1.2 },
    'MiniMax-VL-01': { input: 0.3, output: 1.2 },
  },
};

const GPT4O_PRICING = { input: 3.0, output: 15.0 };

function getHTML(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>AI Integration // SuperInstance.AI</title>
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;700&family=IBM+Plex+Mono:wght@400;600&display=swap" rel="stylesheet">
  <style>
    :root {
      --bg-primary: #0a0a0a;
      --bg-secondary: #111111;
      --bg-tertiary: #1a1a1a;
      --border: #333333;
      --text-primary: #f5f5f0;
      --text-secondary: #888888;
      --accent-zai: #00f0ff;
      --accent-minimax: #ff6b00;
      --accent-success: #39ff00;
    }

    * { margin: 0; padding: 0; box-sizing: border-box; }

    body {
      font-family: 'IBM Plex Mono', monospace;
      background: var(--bg-primary);
      color: var(--text-primary);
      min-height: 100vh;
    }

    body::before {
      content: '';
      position: fixed;
      inset: 0;
      background-image:
        linear-gradient(rgba(255,255,255,0.02) 1px, transparent 1px),
        linear-gradient(90deg, rgba(255,255,255,0.02) 1px, transparent 1px);
      background-size: 50px 50px;
      pointer-events: none;
      z-index: 0;
    }

    .container {
      position: relative;
      z-index: 1;
      max-width: 1400px;
      margin: 0 auto;
      padding: 20px;
    }

    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 20px 0;
      border-bottom: 2px solid var(--border);
      margin-bottom: 30px;
    }

    .logo {
      font-family: 'JetBrains Mono', monospace;
      font-size: 24px;
      font-weight:  7 00;
      letter-spacing: -2px;
    }

    .logo span { color: var(--accent-zai); }

    .status {
      display: flex;
      gap: 20px;
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 1px;
    }

    .status-item { display: flex; align-items: center; gap: 8px; }

    .status-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--accent-success);
      animation: pulse 2s ease-in-out infinite;
    }

    @keyframes pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.3; }
    }

    .main-grid {
      display: grid;
      grid-template-columns: 350px 1fr 300px;
      gap: 20px;
      min-height: calc(100vh - 200px);
    }

    .panel {
      background: var(--bg-secondary);
      border: 1px solid var(--border);
      padding: 20px;
      display: flex;
      flex-direction: column;
    }

    .panel-header {
      font-family: 'JetBrains Mono', monospace;
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing:  2px;
      color: var(--text-secondary);
      margin-bottom: 20px;
      padding-bottom: 10px;
      border-bottom: 1px solid var(--border);
    }

    .provider-grid { display: grid; gap: 10px; }

    .provider-option {
      background: var(--bg-tertiary);
      border: 2px solid var(--border);
      padding: 15px;
      cursor: pointer;
      transition: all 0.3s ease;
    }

    .provider-option:hover { border-color: var(--accent-zai); }

    .provider-option.active {
      border-color: var(--accent-zai);
      background: rgba(0, 240, 255, 0.05);
    }

    .provider-name {
      font-family: 'JetBrains Mono', monospace;
      font-size: 14px;
      font-weight: 700;
      margin-bottom: 5px;
    }

    .provider-models {
      font-size: 11px;
      color: var(--text-secondary);
    }

    .model-select {
      width: 100%;
      background: var(--bg-tertiary);
      border: 1px solid var(--border);
      color: var(--text-primary);
      padding: 12px;
      font-family: 'IBM Plex Mono', monospace;
      font-size: 13px;
      margin-bottom: 20px;
      cursor: pointer;
    }

    .model-select:hover,
    .model-select:focus {
      border-color: var(--accent-zai);
      outline: none;
    }

    .model-select option {
      background: var(--bg-tertiary);
      color: var(--text-primary);
    }

    .input-group { margin-bottom: 15px; }

    .input-label {
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 1px;
      color: var(--text-secondary);
      margin-bottom: 8px;
      display: block;
    }

    .api-input {
      width: 100%;
      background: var(--bg-tertiary);
      border: 1px solid var(--border);
      color: var(--text-primary);
      padding: 12px;
      font-family: 'IBM Plex Mono', monospace;
      font-size: 12px;
    }

    .api-input:focus {
      outline: none;
      border-color: var(--accent-zai);
    }

    .chat-area {
      display: flex;
      flex-direction: column;
      height: 100%;
    }

    .messages {
      flex: 1;
      overflow-y: auto;
      padding: 20px;
      background: var(--bg-tertiary);
      border: 1px solid var(--border);
      margin-bottom: 15px;
      min-height: 300px;
    }

    .message { margin-bottom: 15px; }

    .message-role {
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 1px;
      color: var(--text-secondary);
      margin-bottom: 5px;
    }

    .message-content {
      background: var(--bg-secondary);
      border: 1px solid var(--border);
      padding: 12px 15px;
      font-size: 13px;
      line-height: 1.6;
      white-space: pre-wrap;
      word-break: break-word;
    }

    .message.user .message-content {
      border-left: 3px solid var(--accent-zai);
    }

    .message.assistant .message-content {
      border-left: 3px solid var(--accent-success);
    }

    .input-area { display: flex; gap: 10px; }

    .message-input {
      flex: 1;
      background: var(--bg-tertiary);
      border: 1px solid var(--border);
      color: var(--text-primary);
      padding: 12px 15px;
      font-family: 'IBM Plex Mono', monospace;
      font-size: 13px;
      resize: none;
      min-height: 50px;
    }

    .message-input:focus {
      outline: none;
      border-color: var(--accent-zai);
    }

    .send-btn {
      background: var(--accent-zai);
      color: var(--bg-primary);
      border: none;
      padding: 0 25px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 12px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 1px;
      cursor: pointer;
    }

    .send-btn:hover { background: var(--accent-minimax); }
    .send-btn:disabled { opacity: 0.5; cursor: not-allowed; }

    .metric {
      background: var(--bg-tertiary);
      border: 1px solid var(--border);
      padding: 15px;
      margin-bottom: 10px;
    }

    .metric-label {
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing:  1px;
      color: var(--text-secondary);
      margin-bottom: 5px;
    }

    .metric-value {
      font-family: 'JetBrains Mono', monospace;
      font-size: 24px;
      font-weight: 700;
      color: var(--accent-success);
    }

    .metric-sub {
      font-size: 11px;
      color: var(--text-secondary);
      margin-top: 5px;
    }

    .savings-highlight {
      background: linear-gradient(135deg, rgba(57, 255, 0, 0.1), transparent);
      border-color: var(--accent-success);
    }

    .typing-indicator {
      display: none;
      padding: 15px;
      color: var(--text-secondary);
      font-size: 12px;
    }

    .typing-indicator.active { display: block; }

    .typing-indicator span { animation: blink 1.4s infinite; }
    .typing-indicator span:nth-child(2) { animation-delay: 0.2s; }
    .typing-indicator span:nth-child(3) { animation-delay: 0.4s; }

    @keyframes blink {
      0% { opacity: 0.2; }
      20% { opacity: 1; }
      100% { opacity: 0.2; }
    }

    .error-message {
      background: rgba(255, 51, 51, 0.1);
      border: 1px solid #ff3333;
      color: #ff3333;
      padding: 12px 15px;
      font-size: 12px;
      margin-bottom: 15px;
      display: none;
    }

    .error-message.active { display: block; }

    @media (max-width: 1200px) {
      .main-grid { grid-template-columns: 300px 1fr; }
      .metrics-panel {
        grid-column: 1 / -1;
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 10px;
      }
    }

    @media (max-width: 768px) {
      .main-grid { grid-template-columns:  1fr; }
      .header { flex-direction: column; gap: 15px; }
      .metrics-panel { grid-template-columns:  1fr; }
    }

    ::-webkit-scrollbar { width: 8px; }
    ::-webkit-scrollbar-track { background: var(--bg-primary); }
    ::-webkit-scrollbar-thumb { background: var(--border); }
    ::-webkit-scrollbar-thumb:hover { background: var(--accent-zai); }
  </style>
</head>
<body>
  <div class="container">
    <header class="header">
      <div class="logo">SUPER<span>INSTANCE</span>.AI</div>
      <div class="status">
        <div class="status-item">
          <div class="status-dot"></div>
          <span>Online</span>
        </div>
        <div class="status-item">
          <span>v1.0.0</span>
        </div>
      </div>
    </header>

    <div class="main-grid">
      <div class="panel">
        <div class="panel-header">Configuration</div>

        <div class="provider-grid">
          <div class="provider-option active" data-provider="zai">
            <div class="provider-name">Z.AI (Zhipu)</div>
            <div class="provider-models">GLM-4, Flash (Free)</div>
          </div>
          <div class="provider-option" data-provider="minimax">
            <div class="provider-name">MiniMax</div>
            <div class="provider-models">M2.1, VL-01</div>
          </div>
        </div>

        <div style="margin-top: 20px;">
          <label class="input-label">Model</label>
          <select class="model-select" id="modelSelect">
            <option value="glm-4">GLM-4</option>
            <option value="glm-4-flash">GLM-4 Flash (FREE)</option>
            <option value="glm-4-plus">GLM-4 Plus</option>
          </select>
        </div>

        <div class="input-group">
          <label class="input-label">API Key</label>
          <input type="password" class="api-input" id="apiKey" placeholder="Enter API key">
        </div>

        <div class="input-group">
          <label class="input-label">Base URL (optional)</label>
          <input type="text" class="api-input" id="baseUrl" placeholder="Auto-detected">
        </div>
      </div>

      <div class="panel chat-area">
        <div class="panel-header">AI Terminal</div>

        <div class="messages" id="messages">
          <div class="message assistant">
            <div class="message-role">System</div>
            <div class="message-content">Ready. Enter your API key and start chatting.

Try:
- "Explain quantum computing"
- "Write a haiku about AI"
- "Compare REST vs GraphQL"</div>
          </div>
        </div>

        <div class="typing-indicator" id="typingIndicator">
          <span>AI is thinking</span><span>.</span><span>.</span><span>.</span>
        </div>

        <div class="error-message" id="errorMessage"></div>

        <div class="input-area">
          <textarea class="message-input" id="messageInput" placeholder="Type your message..." rows="1"></textarea>
          <button class="send-btn" id="sendBtn">Send</button>
        </div>
      </div>

      <div class="panel metrics-panel">
        <div class="panel-header">Live Metrics</div>

        <div class="metric">
          <div class="metric-label">Requests</div>
          <div class="metric-value" id="totalRequests">0</div>
        </div>

        <div class="metric">
          <div class="metric-label">Tokens</div>
          <div class="metric-value" id="totalTokens">0</div>
        </div>

        <div class="metric">
          <div class="metric-label">Total Cost</div>
          <div class="metric-value" id="totalCost">$0.00</div>
        </div>

        <div class="metric savings-highlight">
          <div class="metric-label">vs GPT-4o</div>
          <div class="metric-value" id="savingsPercent">0%</div>
          <div class="metric-sub" id="savingsAmount">$0 saved</div>
        </div>

        <div class="metric">
          <div class="metric-label">Last Request</div>
          <div class="metric-value" id="lastCost" style="font-size: 16px;">$0.0000</div>
          <div class="metric-sub" id="lastTokens">0 tokens</div>
        </div>
      </div>
    </div>
  </div>

  <script>
    let currentProvider = 'zai';
    let totalReqs = 0;
    let totalToks = 0;
    let totalCst = 0;
    let gpt4oCst = 0;

    const msgs = document.getElementById('messages');
    const input = document.getElementById('messageInput');
    const sendBtn = document.getElementById('sendBtn');
    const typing = document.getElementById('typingIndicator');
    const error = document.getElementById('errorMessage');
    const apiKeyInput = document.getElementById('apiKey');
    const baseUrlInput = document.getElementById('baseUrl');
    const modelSelect = document.getElementById('modelSelect');

    document.querySelectorAll('.provider-option').forEach(opt => {
      opt.addEventListener('click', () => {
        document.querySelectorAll('.provider-option').forEach(o => o.classList.remove('active'));
        opt.classList.add('active');
        currentProvider = opt.dataset.provider;
        updateModels();
      });
    });

    function updateModels() {
      if (currentProvider === 'zai') {
        modelSelect.innerHTML = '<option value="glm-4">GLM-4</option><option value="glm-4-flash">GLM-4 Flash (FREE)</option><option value="glm-4-plus">GLM-4 Plus</option>';
        baseUrlInput.placeholder = 'https://open.bigmodel.cn/api/paas/v4';
      } else {
        modelSelect.innerHTML = '<option value="MiniMax-M2.1">MiniMax M2.1</option><option value="MiniMax-VL-01">MiniMax VL-01</option>';
        baseUrlInput.placeholder = 'https://api.minimax.chat/v1';
      }
    }

    function addMsg(role, content) {
      const div = document.createElement('div');
      div.className = 'message ' + role;

      const roleDiv = document.createElement('div');
      roleDiv.className = 'message-role';
      roleDiv.textContent = role === 'user' ? 'You' : 'AI';

      const contentDiv = document.createElement('div');
      contentDiv.className = 'message-content';
      contentDiv.textContent = content;

      div.appendChild(roleDiv);
      div.appendChild(contentDiv);
      msgs.appendChild(div);
      msgs.scrollTop = msgs.scrollHeight;
    }

    function updateMetrics(data) {
      totalReqs++;
      const toks = data.tokens || 0;
      totalToks += toks;
      const cst = data.cost || 0;
      totalCst += cst;
      const gpt4o = data.gpt4oCost || 0;
      gpt4oCst += gpt4o;

      const savePct = gpt4o > 0 ? ((gpt4o - totalCst) / gpt4o * 100).toFixed(1) : 0;
      const saved = (gpt4o - totalCst).toFixed(4);

      document.getElementById('totalRequests').textContent = totalReqs;
      document.getElementById('totalTokens').textContent = totalToks.toLocaleString();
      document.getElementById('totalCost').textContent = '$' + totalCst.toFixed(4);
      document.getElementById('savingsPercent').textContent = savePct + '%';
      document.getElementById('savingsAmount').textContent = '$' + saved + ' saved';
      document.getElementById('lastCost').textContent = '$' + cst.toFixed(6);
      document.getElementById('lastTokens').textContent = toks + ' tokens';
    }

    async function send() {
      const msg = input.value.trim();
      const key = apiKeyInput.value.trim();

      if (!msg) return;
      if (!key) { showError('Enter API key'); return; }

      addMsg('user', msg);
      input.value = '';
      typing.classList.add('active');
      sendBtn.disabled = true;
      error.classList.remove('active');

      try {
        const model = modelSelect.value;
        const baseUrl = baseUrlInput.value.trim() || (currentProvider === 'zai' ? 'https://open.bigmodel.cn/api/paas/v4' : 'https://api.minimax.chat/v1');

        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            provider: currentProvider,
            model: model,
            apiKey: key,
            baseUrl: baseUrl,
            messages: [ { role: 'user', content: msg ] }
          })
        });

        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error || 'Request failed');
        }

        const data = await res.json();
        addMsg('assistant', data.content);
        updateMetrics(data);
        error.classList.remove('active');
      } catch (e) {
        showError(e.message);
        addMsg('assistant', 'Error: ' + e.message);
      } finally {
        typing.classList.remove('active');
        sendBtn.disabled = false;
      }
    }

    function showError(msg) {
      error.textContent = 'ERROR: ' + msg;
      error.classList.add('active');
    }

    sendBtn.addEventListener('click', send);
    input.addEventListener('keypress', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
    });
  </script>
</body>
</html>`;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    const url = new URL(request.url);

    // Serve HTML directly
    if (url.pathname === '/' || url.pathname === '/index.html') {
      return new Response(getHTML(), {
        headers: { 'Content-Type': 'text/html; charset=utf-8', ...corsHeaders },
      });
    }

    // API endpoint
    if (url.pathname === '/api/chat' && request.method === 'POST') {
      try {
        const body: ChatRequest = await request.json();
        const result = await handleChatRequest(body);
        return new Response(JSON.stringify(result), {
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        });
      } catch (error) {
        return new Response(JSON.stringify({
          error: error instanceof Error ? error.message : 'Unknown error'
        }), {
          status: 400,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        });
      }
    }

    return new Response('Not found', { status: 404, headers: corsHeaders });
  },
};

async function handleChatRequest(req: ChatRequest): Promise<ChatResponse> {
  const { provider, model, apiKey, baseUrl, messages } = req;

  const response = await callAIProvider(provider, model, apiKey, baseUrl, messages);
  const { tokens, cost, gpt4oCost } = calculateCosts(provider, model, response);

  return { content: response, tokens, cost, gpt4oCost };
}

async function callAIProvider(
  provider: string,
  model: string,
  apiKey: string,
  baseUrl: string,
  messages: Array<{ role: string; content; content }>
): Promise<string> {
  const url = baseUrl + '/chat/completions';

  const aiResponse = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': 'Bearer ' + apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      messages,
      max_tokens: 2000,
    }),
  });

  if (!aiResponse.ok) {
    const errorText = await aiResponse.text();
    throw new Error('AI error: ' + aiResponse.status + ' ' + errorText);
  }

  const data = await aiResponse.json();
  return data.choices[0]?.message?.content || 'No response';
}

function calculateCosts(
  provider: string,
  model: string,
  content: string
): { tokens: number; cost: number; gpt4oCost: number } {
  const estimatedTokens = Math.ceil(content.length / 4);
  const inputTokens = Math.ceil(estimatedTokens * 0.3);
  const outputTokens = Math.ceil(estimatedTokens * 0.7);

  const providerPricing = PRICING[provider]?.[model] || { input: 0.5, output: 0.5 };

  const cost = (inputTokens / 1_000_000) * providerPricing.input +
               (outputTokens / 1_000_000) * providerPricing.output;

  const gpt4oCost = (inputTokens / 1_000_000) * GPT4O_PRICING.input +
                     (outputTokens / 1_000_000) * GPT4O_PRICING.output;

  return {
    tokens: inputTokens + outputTokens,
    cost: Math.max(cost, 0),
    gpt4oCost: Math.max(gpt4oCost, 0),
  };
}
