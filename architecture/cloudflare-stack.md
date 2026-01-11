# Cloudflare Backend Architecture

## Worker: Skill Mill API
// workers/skill-mill/index.ts
export interface Env {
  STUDENT_STATE: D1Database;
  PUZZLE_INDEX: VectorizeIndex;
  PROJECT_STORAGE: R2Bucket;
  AI_GATEWAY: AiGateway;
}

Routes:
- POST /api/gap → calculateSkillGap()
- POST /api/puzzle/generate → generatePuzzle()
- POST /api/project/save → saveProject()
- GET  /api/project/:id → loadProject()
- POST /api/chat → handleAgentChat()

## Worker: Vector Search
// workers/vector-search/index.ts
- POST /search/hybrid → hybridSearch(query, topK=500)

## Worker: Hardware Sync
// workers/hardware-sync/index.ts
- WebRTC signaling server for NVIGI-Remote