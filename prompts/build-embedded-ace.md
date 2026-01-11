# Build Embedded ACE for Simulated Jetson

## Goal
When student simulates a Jetson in their project, that Jetson should have its own ACE instance that thinks and can be interrogated.

## Files to Create

1. **`extensions/si-embedded-ace/src/browser/embedded-ace-widget.tsx`**
   - Shows ACE's thought stream in real-time
   - Allows student to ask "Why did you do that?"
   - Displays constraints (memory, latency)

2. **`extensions/si-embedded-ace/src/common/ace-session.ts`**
   - Wraps NVIDIA ACE API
   - Enforces simulated hardware constraints
   - Persists LoRA weights per student

3. **`workers/skill-mill/handlers/embedded-ace.ts`**
   - Endpoint: `POST /api/ace/thought`
   - Runs ACE inference with constraints
   - Logs thoughts to D1

4. **`simulation/embedded-ace-mock.ts`**
   - For testing without real NVIDIA hardware
   - Mock ACE that returns plausible thoughts

## Test Scenario
1. Student builds drone with Jetson Thor in simulator
2. Clicks "Start Simulation"
3. Opens "ACE Thoughts" panel
4. Sees thoughts appearing every 200ms
5. Asks: "Why did you pan left?"
6. Gets explanation referencing previous observations

## Success
- Thoughts appear without cloud latency (local mock)
- Questions get answered with context
- Student can "correct" ACE and see behavior change