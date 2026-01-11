# Build Stage 1: The Toy

**Goal**: Deployable Theia web app with single-panel servo simulator

## Files to Create
1. `extensions/si-simulator/src/browser/simulator-widget.tsx`
   - WebGL canvas for component drag-drop
   - `simavr` WASM integration
   - Export button (hidden until stage 2)

2. `package.json`
   - Theia 1.44.0 dependencies
   - Build scripts for static export

3. `wrangler.toml`
   - Cloudflare Pages deployment config
   - No Workers yet (static only)

## Test Criteria
- Load `localhost:3000` → see only simulator panel
- Drag servo → drag capacitor → wire → Play → smooth animation
- No file tree, no chat, no editor visible

## Success = 100 users on Pages