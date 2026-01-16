# SuperInstance.AI - AI Integration Web App

**Production-ready web interface for MiniMax/z.ai AI integration with 90%+ cost savings**

---

## 🚀 Quick Deploy to Cloudflare

### Prerequisites

1. **Cloudflare Account** with Workers enabled
2. **Node.js** installed locally
3. **API Key** from z.ai or MiniMax

### Step 1: Install Wrangler CLI

```bash
npm install -g wrangler
```

### Step 2: Login to Cloudflare

```bash
wrangler login
```

### Step 3: Create R2 Bucket (for static files)

```bash
wrangler r2 bucket create superinstance-web-assets
```

### Step 4: Upload Web App to R2

```bash
wrangler r2 object put superinstance-web-assets/web/index.html --file=web/index.html
```

### Step 5: Deploy Worker

```bash
# Install dependencies
npm install

# Deploy to Cloudflare
wrangler deploy
```

### Step 6: Test It!

Visit your worker URL: `https://superinstance-ai-integration.YOUR_SUBDOMAIN.workers.dev`

---

## 🎨 Features

- **Cyber-brutalist design** - Dark, technical aesthetic with neon accents
- **Real-time chat** - Interactive AI terminal interface
- **Multi-provider support** - Switch between z.ai and MiniMax
- **Live metrics** - Track costs, tokens, and savings in real-time
- **Cost comparison** - See your savings vs GPT-4o
- **Responsive design** - Works on desktop and mobile

---

## 🔧 Configuration

### Get Your API Key

**z.ai (Zhipu AI):**
- Visit: https://open.bigmodel.cn/
- Sign up for free account
- Get API key from dashboard
- **Free tier available** with GLM-4 Flash

**MiniMax:**
- Visit: https://api.minimax.chat/
- Create account
- Generate API key

### Using the Web App

1. **Select Provider** - Click Z.AI or MiniMax
2. **Choose Model** - Select from available models
3. **Enter API Key** - Paste your key (stored locally only)
4. **Start Chatting** - Type your message and hit Send

---

## 📊 Pricing Comparison

| Model | Cost vs GPT-4o |
|-------|----------------|
| GLM-4 | 95% savings |
| GLM-4 Flash | **100% savings (FREE)** |
| GLM-4 Plus | 75% savings |
| MiniMax M2.1 | 92% savings |

**Example:** 1M requests/month
- GPT-4o: $180,000/year
- GLM-4 Flash: **$0/year**
- GLM-4: $6,000/year

---

## 🏗️ Architecture

```
User Browser
    ↓
Cloudflare Worker
    ↓
R2 Storage (web app)
    ↓
z.ai / MiniMax API
```

---

## 📁 Project Structure

```
├── web/
│   └── index.html          # Cyber-brutalist web interface
├── worker/
│   └── index.ts            # Cloudflare Worker logic
├── wrangler.toml          # Cloudflare configuration
├── package.json           # Dependencies
└── README.md              # This file
```

---

## 🌐 Custom Domain (Optional)

### 1. Add Custom Domain in Cloudflare

```bash
# In wrangler.toml, uncomment:
routes = [
  { pattern = "ai.yourdomain.com/*", zone_name = "yourdomain.com" }
]
```

### 2. Update DNS

Add CNAME record:
```
ai → superinstance-ai-integration.YOUR_SUBDOMAIN.workers.dev
```

### 3. Redeploy

```bash
wrangler deploy
```

---

## 🔒 Security

- API keys stored locally in browser only
- No server-side key storage
- HTTPS enforced
- CORS enabled for specific origins
- Rate limiting via Cloudflare

---

## 📈 Monitoring

### View Worker Logs

```bash
wrangler tail
```

### Check Analytics

Visit Cloudflare Dashboard:
1. Workers & Pages
2. Select your worker
3. View analytics, logs, metrics

---

## 🐛 Troubleshooting

### Worker returns 404

```bash
# Check worker status
wrangler deployments list

# Redeploy
wrangler deploy
```

### API Errors

- Verify API key is correct
- Check model name matches provider
- Ensure base URL is correct
- Check rate limits

### R2 Object Not Found

```bash
# Verify object exists
wrangler r2 object list superinstance-web-assets

# Re-upload
wrangler r2 object put superinstance-web-assets/web/index.html --file=web/index.html
```

---

## 🚀 Production Checklist

- [ ] Wrangler CLI installed
- [ ] Logged in to Cloudflare
- [ ] R2 bucket created
- [ ] Web app uploaded to R2
- [ ] Worker deployed successfully
- [ ] API key obtained from provider
- [ ] Test chat working
- [ ] Cost tracking accurate
- [ ] Custom domain configured (optional)

---

## 📞 Support

- **GitHub**: https://github.com/SuperInstance/SuperInstance-ai
- **Issues**: https://github.com/SuperInstance/SuperInstance-ai/issues
- **Discussions**: https://github.com/SuperInstance/SuperInstance-ai/discussions

---

## 📜 License

MIT License - See LICENSE file for details

---

**Built with ❤️ by SuperInstance.AI**

*90%+ cost savings without sacrificing quality.*
