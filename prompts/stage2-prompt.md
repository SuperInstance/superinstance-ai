# Build Stage 2: The Guide

**Goal**: Add Workers AI chat panel with D1 student state

## Dependencies
- Phase 1 complete and deployed

## Files to Create
1. `workers/skill-mill/index.ts`
   - `/api/gap` endpoint (see `architecture/rag-curriculum.md`)
   - `/api/chat` endpoint (Cloudflare Workers AI)

2. `extensions/si-agent-chat/src/browser/chat-widget.tsx`
   - React panel that slides in on "Ask ACE" click
   - Sends `studentState` with every message

3. `wrangler.toml`
   - Add D1 database binding
   - Add Workers AI binding

## Test Criteria
- Click "Ask ACE" → chat panel appears
- Type "Why add capacitor?" → response in &lt; 500ms
- Check D1 → student state logged

## Success = 500 users, 10% chat engagement