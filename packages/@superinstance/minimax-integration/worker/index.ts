/**
 * Cloudflare Worker for SuperInstance.AI MiniMax/z.ai Integration
 */

interface Env {
  MINIMAX_API_KEY?: string;
  ZAI_API_KEY?: string;
  ASI_BUCKET: R2Bucket;
}

interface ChatRequest {
  provider: 'zai' | 'minimax' | 'xai' | 'deepseek';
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

interface ImageRequest {
  provider: 'zai' | 'minimax' | 'xai' | 'deepseek';
  model: string;
  apiKey: string;
  baseUrl: string;
  prompt?: string;
  imageUrl?: string;
  imageBase64?: string;
}

interface ImageResponse {
  imageUrl?: string;
  analysis?: string;
  metrics?: {
    tokens: number;
    cost: number;
    gpt4oCost: number;
  };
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
  'xai': {
    'grok-beta': { input: 0, output: 0 },
    'grok-2': { input: 5, output: 15 },
  },
  'deepseek': {
    'deepseek-chat': { input: 0.14, output: 0.28 },
    'deepseek-reasoner': { input: 0.55, output: 2.19 },
  },
};

const GPT4O_PRICING = { input: 3.0, output: 15.0 };

// ============================================================================
// JWT Generation for Zhipu AI
// ============================================================================

/**
 * Generate JWT token for Zhipu AI authentication
 * Zhipu AI API keys are in format: {id}.{secret}
 * This implementation uses Web Crypto API (works in Cloudflare Workers)
 */
async function generateZhipuJWT(apiKey: string): Promise<string> {
  const parts = apiKey.split('.');
  if (parts.length !== 2) {
    throw new Error('Invalid Zhipu AI API key format. Expected {id}.{secret}');
  }

  const [id, secret] = parts;

  // Create JWT header
  const header = {
    alg: 'HS256',
    sign_type: 'SIGN',
  };

  // Create JWT payload
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    api_key: id,
    exp: now + 3600, // 1 hour expiration
    timestamp: now,
  };

  // Encode header and payload as Base64URL (with sorted keys for consistency)
  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));

  // Create signature
  const data = `${encodedHeader}.${encodedPayload}`;
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(data)
  );

  // Encode signature as Base64URL
  const encodedSignature = base64UrlEncodeBytes(new Uint8Array(signature));

  return `${data}.${encodedSignature}`;
}

/**
 * Encode string as Base64URL (URL-safe Base64)
 */
function base64UrlEncode(str: string): string {
  const base64 = btoa(str);
  return base64
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '');
}

/**
 * Encode Uint8Array as Base64URL (for signature)
 */
function base64UrlEncodeBytes(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return base64UrlEncode(binary);
}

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
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    const url = new URL(request.url);

    // Serve HTML from R2 bucket
    if (url.pathname === '/' || url.pathname === '/index.html') {
      try {
        const object = await env.ASI_BUCKET.get('web/index.html');
        if (object) {
          const html = await object.text();
          return new Response(html, {
            headers: { 'Content-Type': 'text/html; charset=utf-8', ...corsHeaders },
          });
        }
      } catch (e) {
        // Fall through to embedded HTML if R2 fetch fails
      }
      // Fallback to embedded HTML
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

    // Image generation/analysis endpoint
    if (url.pathname === '/api/image' && request.method === 'POST') {
      try {
        const contentType = request.headers.get('content-type') || '';

        let imageReq: ImageRequest;

        if (contentType.includes('multipart/form-data')) {
          // Handle file upload
          const formData = await request.formData();

          // Convert file to base64 (FormDataEntry can be string, File, or Blob)
          let imageBase64: string | undefined;
          const fileEntry = formData.get('image');
          if (fileEntry && typeof fileEntry !== 'string') {
            // It's a File or Blob-like object
            imageBase64 = await blobToBase64(fileEntry as Blob);
          }

          imageReq = {
            provider: formData.get('provider') as 'zai' | 'minimax',
            model: formData.get('model') as string,
            apiKey: formData.get('apiKey') as string,
            baseUrl: formData.get('baseUrl') as string,
            imageBase64,
          };
        } else {
          // Handle JSON request (text-to-image or image URL)
          imageReq = await request.json() as ImageRequest;
        }

        const result = await handleImageRequest(imageReq);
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

  // Zhipu AI requires JWT token authentication
  // x.ai and DeepSeek use OpenAI-compatible Bearer tokens
  const authToken = provider === 'zai' ? await generateZhipuJWT(apiKey) : apiKey;

  const aiResponse = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': 'Bearer ' + authToken,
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

// ============================================================================
// Image Generation and Analysis
// ============================================================================

async function handleImageRequest(req: ImageRequest): Promise<ImageResponse> {
  const { provider, model, apiKey, baseUrl, prompt, imageUrl, imageBase64 } = req;

  // Text to image generation
  if (prompt && !imageUrl && !imageBase64) {
    return await handleTextToImage(provider, model, apiKey, baseUrl, prompt);
  }

  // Image analysis (from URL or base64)
  if (imageUrl || imageBase64) {
    return await handleImageAnalysis(provider, model, apiKey, baseUrl, imageUrl, imageBase64, prompt);
  }

  throw new Error('Invalid image request: provide prompt for generation or imageUrl/imageBase64 for analysis');
}

async function handleTextToImage(
  provider: string,
  model: string,
  apiKey: string,
  baseUrl: string,
  prompt: string
): Promise<ImageResponse> {
  // For z.ai (Zhipu), use their image generation API
  if (provider === 'zai') {
    return await generateImageZhipu(apiKey, prompt);
  }

  // For MiniMax, use their VL model for image understanding or text-to-image
  if (provider === 'minimax') {
    return await generateImageMiniMax(apiKey, baseUrl, prompt);
  }

  // Note: x.ai and DeepSeek don't have dedicated image generation APIs yet
  // They use OpenAI-compatible chat completions
  if (provider === 'xai' || provider === 'deepseek') {
    throw new Error(`${provider} does not have a dedicated image generation API yet. Try using chat instead.`);
  }

  throw new Error('Unsupported provider for image generation: ' + provider);
}

async function generateImageZhipu(apiKey: string, prompt: string): Promise<ImageResponse> {
  const url = 'https://open.bigmodel.cn/api/paas/v4/images/generations';
  const token = await generateZhipuJWT(apiKey);

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': 'Bearer ' + token,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'cogview-3', // Zhipu's image generation model
      prompt: prompt,
      size: '1024x1024',
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error('Zhipu image generation error: ' + response.status + ' ' + errorText);
  }

  const data = await response.json();

  // Extract image URL from response
  const imageUrl = data.data?.[0]?.url || data.image_url;

  if (!imageUrl) {
    throw new Error('No image URL in response');
  }

  return {
    imageUrl,
    metrics: {
      tokens: 1000, // Estimated
      cost: 0.05, // Estimated cost
      gpt4oCost: 0.15,
    },
  };
}

async function generateImageMiniMax(apiKey: string, baseUrl: string, prompt: string): Promise<ImageResponse> {
  // MiniMax uses text-to-image API
  const url = baseUrl.replace('/v1', '') + '/text-to-image/v1';

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': 'Bearer ' + apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      prompt: prompt,
      size: '1024x1024',
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error('MiniMax image generation error: ' + response.status + ' ' + errorText);
  }

  const data = await response.json();

  // Extract image URL from response
  const imageUrl = data.image_url || data.image?.url || data.url;

  if (!imageUrl) {
    throw new Error('No image URL in response');
  }

  return {
    imageUrl,
    metrics: {
      tokens: 1000,
      cost: 0.04,
      gpt4oCost: 0.15,
    },
  };
}

async function handleImageAnalysis(
  provider: string,
  model: string,
  apiKey: string,
  baseUrl: string,
  imageUrl?: string,
  imageBase64?: string,
  prompt?: string
): Promise<ImageResponse> {
  const analysisPrompt = prompt || 'Analyze this image in detail. Describe what you see.';

  let base64Image: string | undefined;

  // Use provided base64 or fetch from URL
  if (imageBase64) {
    base64Image = imageBase64;
  } else if (imageUrl) {
    base64Image = await imageUrlToBase64(imageUrl);
  }

  if (!base64Image) {
    throw new Error('No image data available');
  }

  // Use vision model for analysis
  if (provider === 'zai') {
    return await analyzeImageZhipu(apiKey, base64Image, analysisPrompt);
  }

  if (provider === 'minimax') {
    return await analyzeImageMiniMax(apiKey, baseUrl, base64Image, analysisPrompt);
  }

  // x.ai and DeepSeek support vision through their OpenAI-compatible APIs
  if (provider === 'xai') {
    return await analyzeImageOpenAI('xai', apiKey, baseUrl, base64Image, analysisPrompt);
  }

  if (provider === 'deepseek') {
    return await analyzeImageOpenAI('deepseek', apiKey, baseUrl, base64Image, analysisPrompt);
  }

  throw new Error('Unsupported provider for image analysis: ' + provider);
}

async function analyzeImageZhipu(apiKey: string, base64Image: string, prompt: string): Promise<ImageResponse> {
  const url = 'https://open.bigmodel.cn/api/paas/v4/chat/completions';
  const token = await generateZhipuJWT(apiKey);

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': 'Bearer ' + token,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'glm-4v', // GLM-4 Vision model
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image_url',
              image_url: {
                url: base64Image,
              },
            },
            {
              type: 'text',
              text: prompt,
            },
          ],
        },
      ],
      max_tokens: 2000,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error('Zhipu image analysis error: ' + response.status + ' ' + errorText);
  }

  const data = await response.json();
  const analysis = data.choices[0]?.message?.content || 'No analysis available';

  const tokens = data.usage?.total_tokens || 500;
  const cost = (tokens / 1_000_000) * 0.5; // GLM-4V pricing
  const gpt4oCost = (tokens / 1_000_000) * 3.0;

  return {
    analysis,
    metrics: { tokens, cost, gpt4oCost },
  };
}

async function analyzeImageMiniMax(apiKey: string, baseUrl: string, base64Image: string, prompt: string): Promise<ImageResponse> {
  const url = baseUrl + '/chat/completions';

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': 'Bearer ' + apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'MiniMax-VL-01', // MiniMax Vision-Language model
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image_url',
              image_url: {
                url: base64Image,
              },
            },
            {
              type: 'text',
              text: prompt,
            },
          ],
        },
      ],
      max_tokens: 2000,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error('MiniMax image analysis error: ' + response.status + ' ' + errorText);
  }

  const data = await response.json();
  const analysis = data.choices[0]?.message?.content || 'No analysis available';

  const tokens = data.usage?.total_tokens || 500;
  const cost = (tokens / 1_000_000) * 1.2; // MiniMax VL pricing
  const gpt4oCost = (tokens / 1_000_000) * 15.0;

  return {
    analysis,
    metrics: { tokens, cost, gpt4oCost },
  };
}

// ============================================================================
// OpenAI-Compatible Image Analysis (for x.ai and DeepSeek)
// ============================================================================

async function analyzeImageOpenAI(
  provider: string,
  apiKey: string,
  baseUrl: string,
  base64Image: string,
  prompt: string
): Promise<ImageResponse> {
  const url = baseUrl + '/chat/completions';

  // Both x.ai and DeepSeek use OpenAI-compatible API format
  // x.ai uses GPT-4o with vision for image analysis
  // DeepSeek uses deepseek-chat with vision
  const visionModel = provider === 'xai' ? 'grok-vision-beta' : 'deepseek-chat';

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': 'Bearer ' + apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: visionModel,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image_url',
              image_url: {
                url: base64Image,
              },
            },
            {
              type: 'text',
              text: prompt,
            },
          ],
        },
      ],
      max_tokens: 2000,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`${provider} image analysis error: ` + response.status + ' ' + errorText);
  }

  const data = await response.json();
  const analysis = data.choices[0]?.message?.content || 'No analysis available';

  const tokens = data.usage?.total_tokens || 500;
  const providerPricing = PRICING[provider]?.[visionModel] || { input: 1.0, output: 1.0 };
  const cost = (tokens / 1_000_000) * providerPricing.input;
  const gpt4oCost = (tokens / 1_000_000) * GPT4O_PRICING.input;

  return {
    analysis,
    metrics: { tokens, cost, gpt4oCost },
  };
}

// Helper functions

async function blobToBase64(blob: Blob): Promise<string> {
  const arrayBuffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);

  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }

  // Detect content type from blob
  const contentType = blob.type || 'image/jpeg';
  return `data:${contentType};base64,` + btoa(binary);
}

async function imageUrlToBase64(imageUrl: string): Promise<string> {
  const response = await fetch(imageUrl);
  if (!response.ok) {
    throw new Error('Failed to fetch image: ' + response.statusText);
  }

  const blob = await response.blob();
  const arrayBuffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);

  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }

  // Detect content type
  const contentType = blob.type || 'image/jpeg';
  return `data:${contentType};base64,` + btoa(binary);
}
