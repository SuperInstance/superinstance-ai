# Workflow Editor - Multi-Agent Coordination

Learn to design visual workflows for AI agent orchestration with the Workflow Editor.

---

## What is the Workflow Editor?

The Workflow Editor is a visual, node-based tool for creating multi-agent workflows. It lets you:

- Design agent coordination patterns
- Visualize execution flow
- Debug workflows in real-time
- Save and share workflow templates
- Integrate with the Escalation Engine

**Think of it as**: A visual programming language for AI agents.

---

## Before You Begin

### Prerequisites

- Completed [Creator Mode Tutorial](creator-mode.md)
- Understanding of biological agents (see [Basic Concepts](../getting-started/first-session.md))
- Familiarity with logic flows (if/else, parallel execution)

### What You'll Learn

1. Workflow Editor interface
2. Node types and their uses
3. Creating workflows from scratch
4. Using built-in templates
5. Debugging workflows

**Time Required**: 35 minutes

---

## Part 1: Interface Overview

### Main Layout

```
┌─────────────────────────────────────────────────────────────────┐
│  Workflow Editor                   [Save] [Export] [▾ Run]       │
├─────────────────┬───────────────────────────────────────────────┤
│                 │                                               │
│  Node Palette  │              Canvas                            │
│                 │                                               │
│  ┌───────────┐ │  ┌──────┐         ┌──────┐      ┌──────────┐ │
│  │  Agent    │ │  │Start │────────▶│Check │─────▶│  Agent   │ │
│  ├───────────┤ │  └──────┘         └──────┘      └──────────┘ │
│  │  Router   │ │                                     │         │
│  ├───────────┤ │                                     ▼         │
│  │ Parallel  │ │                                ┌──────────┐   │
│  ├───────────┤ │                                │  Agent   │   │
│  │ Subgraph  │ │                                └──────────┘   │
│  ├───────────┤ │                                               │
│  │ Logic     │ │                    [Execution Overlay]        │
│  ├───────────┤ │                                               │
│  │ Memory    │ │                                               │
│  └───────────┘ │                                               │
└─────────────────┴───────────────────────────────────────────────┘
```

### Panel Areas

| Area | Purpose |
|------|---------|
| **Node Palette (Left)** | Browse and drag node types |
| **Canvas (Center)** | Build and connect workflows |
| **Properties (Right)** | Configure selected node |
| **Execution Panel** | Monitor workflow execution |

---

## Part 2: Node Types

### Agent Nodes

The core of any workflow - invoke specific agent types:

| Node | Purpose | Configuration |
|------|---------|---------------|
| **Zooplankton** | Token processing | Model, parameters |
| **Herring** | Swarm operations | Agent count, behavior |
| **Deckhand** | Quick tasks | SLM model, LoRA adapters |
| **Captain** | Direction/guidance | Personality, context |
| **Whale** | Orchestration | Sub-agents, coordination rules |
| **Fleet** | Agent networks | Network topology, protocols |

**Agent Node Properties:**
```
┌─────────────────────────────────┐
│  Agent: Captain                 │
│                                 │
│  Properties:                    │
│  ├─ Agent Type: [Captain ▾]    │
│  ├─ Model: [Claude 3.5 ▾]      │
│  ├─ Temperature: [0.7]         │
│  ├─ Max Tokens: [1000]         │
│  ├─ System Prompt:             │
│  │   "You are a helpful..."    │
│  └─ Memory Access: [All ▾]     │
│                                 │
│  Input: task, context          │
│  Output: response, metadata    │
└─────────────────────────────────┘
```

### Router Nodes

Control workflow flow based on conditions:

| Node | Purpose | Use Case |
|------|---------|----------|
| **Condition** | If/else branching | Simple decisions |
| **Switch** | Multi-way branch | Value-based routing |
| **Escalation** | Tier selection | BOT/BRAIN/HUMAN routing |
| **Confidence** | Check certainty | Route based on AI confidence |

**Router Node Example:**
```
┌─────────────────────────────────┐
│  Condition                      │
│                                 │
│  Condition:                     │
│  confidence > 0.8               │
│                                 │
│  True ─────▶ [Captain Agent]    │
│  False ────▶ [Escalate to Human]│
└─────────────────────────────────┘
```

### Control Flow Nodes

Manage execution patterns:

| Node | Purpose | Behavior |
|------|---------|----------|
| **Parallel** | Concurrent execution | Run multiple agents simultaneously |
| **Sequence** | Serial execution | Run agents one after another |
| **Loop** | Repeat execution | Iterate until condition |
| **Subgraph** | Nested workflow | Call another workflow |
| **Merge** | Join paths | Combine multiple outputs |

### Memory Nodes

Interact with the 6-tier memory system:

| Node | Purpose | Memory Tier |
|------|---------|-------------|
| **Store Working** | Temporary context | Working |
| **Store Episodic** | Event memories | Episodic |
| **Query Semantic** | Retrieve knowledge | Semantic |
| **Update Procedural** | Learn skills | Procedural |

### I/O Nodes

Handle input and output:

| Node | Purpose |
|------|---------|
| **Start** | Workflow entry point |
| **End** | Workflow exit |
| **User Input** | Wait for human input |
| **Output** | Return result |

---

## Part 3: Creating Your First Workflow

### Example: Simple Question-Answer Flow

Let's build a basic Q&A workflow:

```
Start → Escalation Router → Agent → Response → End
```

**Step 1: Add Start Node**
1. Drag "Start" from palette to canvas
2. Place at left side

**Step 2: Add Escalation Router**
1. Drag "Escalation" node to canvas
2. Connect Start output to Escalation input
3. Configure:
   - Check complexity of input
   - Route to appropriate tier

**Step 3: Add Agent Node**
1. Drag "Captain" agent to canvas
2. Connect Escalation output to Agent input
3. Configure:
   - Model: Default
   - Temperature: 0.7
   - Memory: All tiers

**Step 4: Add End Node**
1. Drag "End" node to canvas
2. Connect Agent output to End input

**Step 5: Save and Test**
1. Click "Save"
2. Name: "Simple Q&A"
3. Click "Run"
4. Enter test input
5. Watch execution

### Example: Multi-Agent Coordination

```
                    ┌─────────────┐
                    │    Start    │
                    └──────┬──────┘
                           │
                    ┌──────▼──────┐
                    │   Whale     │
                    │(Orchestrator)│
                    └──────┬──────┘
                           │
            ┌──────────────┼──────────────┐
            │              │              │
     ┌──────▼──────┐┌──────▼──────┐┌──────▼──────┐
     │  Captain   ││  Teacher   ││  Builder   │
     │ (Director) ││(Explainer) ││ (Creator)  │
     └──────┬──────┘└──────┬──────┘└──────┬──────┘
            │              │              │
            └──────────────┼──────────────┘
                           │
                    ┌──────▼──────┐
                    │   Merge     │
                    └──────┬──────┘
                           │
                    ┌──────▼──────┐
                    │     End     │
                    └─────────────┘
```

---

## Part 4: Using Templates

### Built-in Templates

The Workflow Editor includes pre-built templates:

| Template | Description | Use Case |
|----------|-------------|----------|
| **Multi-Agent Coordination** | Whale coordinates captains and deckhands | Complex tasks |
| **Session Phase Transition** | Exploration → Learning → Practice | Educational flows |
| **Agent Evolution Pipeline** | Experience → Consolidation → Semantic | Learning systems |
| **Sitka Sound Simulation** | Multi-agent game theory | Simulation scenarios |

### Using a Template

1. Click "Templates" button in toolbar
2. Browse template categories
3. Select a template
4. Click "Load to Canvas"
5. Customize as needed

### Customizing Templates

Templates are fully editable:
- Add/remove nodes
- Change connections
- Modify parameters
- Save as new template

---

## Part 5: Debugging Workflows

### Execution Visualization

When you run a workflow, execution is visualized:

| Color | Meaning |
|-------|---------|
| 🟢 Green | Node completed successfully |
| 🟡 Yellow | Node currently executing |
| 🔵 Blue | Node waiting to execute |
| 🔴 Red | Node failed |

### Debugging Tools

**Step Execution:**
- Click "Step" to execute one node at a time
- Watch data flow through connections
- Inspect outputs at each step

**Breakpoints:**
- Double-click a node to set breakpoint
- Execution pauses at breakpoint
- Inspect state and continue

**Logging:**
- Enable logging in node properties
- View logs in execution panel
- Filter by node or severity

### Common Issues

| Issue | Cause | Solution |
|-------|-------|----------|
| Workflow hangs | Circular dependency | Check for loops without exit |
| Wrong agent executes | Router misconfiguration | Verify router conditions |
| No output | Missing connections | Check all data paths |
| Slow execution | Too many parallel agents | Limit parallel nodes |

---

## Part 6: Advanced Features

### Subgraphs (Nested Workflows)

Organize complex workflows by grouping nodes:

1. Select multiple nodes
2. Right-click → "Create Subgraph"
3. Name the subgraph
4. Double-click to edit contents

**Benefits:**
- Cleaner main workflow
- Reusable components
- Easier debugging

### Variables and State

Pass data between nodes using variables:

```
┌─────────────────────────────────┐
│  Variable: user_input           │
│  Type: string                   │
│  Scope: workflow                │
└─────────────────────────────────┘
```

**Variable Types:**
- String
- Number
- Boolean
- Object (JSON)
- Array

### Error Handling

Add error handling to workflows:

```
┌─────────────┐
│    Agent    │
└──────┬──────┘
       │
       ├─────▶ [On Success] ─────▶ Continue
       │
       └─────▶ [On Error] ──────▶ Retry/Log/Fail
```

**Error Handling Options:**
- Retry with backoff
- Log and continue
- Escalate to human
- Use fallback agent

---

## Part 7: Workflow Patterns

### Pattern: Router-Agent-Response

The most common pattern:

```
Start → Router → Agent → End
```

**Use for:** Simple Q&A, single agent tasks

### Pattern: Parallel Agents

Multiple agents working simultaneously:

```
         ┌────▶ [Agent 1] ────┐
Start ──┼────▶ [Agent 2] ────┼──▶ Merge → End
         └────▶ [Agent 3] ────┘
```

**Use for:** Diverse perspectives, multiple analyses

### Pattern: Sequential Refinement

Agents improving output in sequence:

```
Start → Draft → Review → Refine → Final → End
```

**Use for:** Content creation, iterative improvement

### Pattern: Escalation Ladder

Progressive escalation:

```
Start → BOT Check → BRAIN Process → HUMAN Review → End
         (pass?)        (pass?)          (needed?)
```

**Use for:** Cost optimization, quality assurance

---

## Part 8: Best Practices

### Design Principles

1. **Start Simple** - Begin with basic flow, add complexity
2. **Test Often** - Run workflow frequently while building
3. **Document Nodes** - Add notes to complex nodes
4. **Use Subgraphs** - Break down large workflows
5. **Handle Errors** - Always consider failure cases

### Performance Tips

| Practice | Benefit |
|----------|---------|
| Use BOT tier first | Faster, cheaper |
| Cache results | Avoid recomputation |
| Limit parallel agents | Reduce resource usage |
| Set timeouts | Prevent hanging |

### Security Considerations

- Validate user inputs
- Sanitize agent outputs
- Limit agent capabilities
- Monitor for abuse

---

## Summary

The Workflow Editor lets you:

- Design multi-agent systems visually
- Coordinate agents in patterns
- Debug in real-time
- Reuse workflows as templates
- Scale from simple to complex

**Remember:**
- Start with templates
- Test incrementally
- Document your workflows
- Handle errors gracefully
- Optimize for cost and speed

---

**Next:** [Godot Integration](godot-integration.md)
