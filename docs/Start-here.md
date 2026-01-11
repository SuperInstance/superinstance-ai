# Starting from scratch:
mkdir superinstance.ai && cd superinstance.ai

# Copy all files from this response into structure

# Initialize:
npm install
wrangler login

# Day 1 with Claude:
claude --prompt "Read claude.md. Build Phase 1: Create config/wrangler.toml, config/package.json, and extensions/si-simulator/src/browser/simulator-widget.tsx. Show me each file content before writing."

# Day 2:
claude --prompt "Populate data/fixtures/ with puzzle-servo-jitter.json and student-maya.json. Then implement the Palette widget as specified in prompts/component-simulator-palette.md."

# Day 3:
claude --prompt "Test the simulator. Run `npm run dev`. If it loads without errors, commit. Then move to Phase 2 prompts/stage2-prompt.md."

# Ongoing:
claude --prompt "I see error X in logs. See docs/error-handling.md Section 1 for auto-fix pattern. Implement it."