# NVIDIA ACE: Dual-Persona Architecture

## Core Concept: ACE Inside the Simulation

ACE serves **two roles** in SuperInstance:

1. **External Guide** (Theia panel): The ACE Tinker you chat with for help
2. **Internal Intelligence** (Simulated hardware): ACE runs *inside* simulated Jetson/RTX devices, making them truly autonomous

This creates a **"Inception" effect**: The student's IDE is a mill, and the simulated robot has its own mill operating inside it.

---

## Role 1: ACE as External Guide (The Chat Panel)

### Implementation Pattern
```typescript
// extensions/si-agent-chat/src/browser/chat-widget.tsx
export const ChatPanel = ({ visible }) => {
  const { messages, sendMessage } = useAgentChat({
    persona: 'tinker', // "Tinker", "Librarian", "Architect", "Critic"
    context: {
      workspace: useWorkspace(),
      studentState: useStudentState(),
      hardware: useDetectedHardware() // RTX/DGX if available
    }
  });
  
  return visible ? <ChatThread messages={messages} /> : null;
};