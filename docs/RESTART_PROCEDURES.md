# SuperInstance.AI - Restart & Continuation Procedures

**Purpose**: Quick reference for resuming work after computer restart or context loss
**Version**: 1.0.0
**Last Updated**: 2026-01-15

---

## 🚀 Quick Restart (5 Minutes)

### Step 1: Restore Context (2 minutes)

```bash
# Navigate to project
cd /home/eileen/projects/cognitivemill

# Check git status
git status

# View recent commits
git log --oneline -5

# Read current status
cat CLAUDE.md | head -100
```

### Step 2: Understand Current Phase (2 minutes)

**Read These Documents In Order**:
1. `/docs/MASTER_ROADMAP_2025.md` - Overall roadmap
2. `CLAUDE.md` - Current project status
3. `/docs/AGENT_ONBOARDING.md` - Agent guidelines

### Step 3: Resume Work (1 minute)

**Check Active Agents**:
- Look for interrupted research agents
- Review todo list for pending tasks
- Identify what was in progress

---

## 📋 Pre-Shutdown Checklist

### Before Restarting Computer

- [ ] **Save all research documents** - Ensure findings are documented
- [ ] **Update CLAUDE.md** - Reflect current status
- [ ] **Commit changes** - `git add . && git commit -m "progress: save work before shutdown"`
- [ ] **Update todo list** - Mark completed tasks, note in-progress items
- [ ] **Document resume point** - Clear instructions for continuation

### Pre-Shutdown Template

```markdown
## Work Status - [Date/Time]

### Completed This Session
- [x] Task 1
- [x] Task 2

### In Progress (Resume Here)
- [ ] Task 3 (XX% complete)
  - Last action: [what you were doing]
  - Next action: [what to do next]
  - Files involved: [list files]

### Key Findings
- [Finding 1]
- [Finding 2]

### Next Session Priorities
1. [Priority 1]
2. [Priority 2]

### Resume Instructions
[Step-by-step for next agent/continuation]
```

---

## 🔍 Identifying Interrupted Agents

### Check Agent Status

```bash
# Find recent research documents
find docs/research -name "*.md" -type f -mtime -1

# Check for incomplete documents
grep -l "IN PROGRESS\|TODO\|FIXME" docs/research/*.md

# View recent changes
git diff HEAD~1 --name-only
```

### Agent Status Indicators

**Complete Agent**:
- Document contains "Status: ✅ COMPLETE"
- All sections filled out
- Clear next steps provided

**Interrupted Agent**:
- Document contains "Status: 🔄 IN PROGRESS"
- Incomplete sections
- No clear next steps

**Missing Agent**:
- No document found for assigned topic
- Needs to be redeployed

---

## 🔄 Resuming Research Rounds

### Round Continuation Process

#### If Round Is Complete
1. ✅ Verify all agents submitted documents
2. ✅ Check synthesis document exists
3. ✅ Update CLAUDE.md with round summary
4. ✅ Deploy next round

#### If Round Is In Progress
1. **Identify missing agents**: Check which agents didn't complete
2. **Redeploy missing agents**: Focus on incomplete topics
3. **Resume interrupted agents**: Continue from saved state
4. **Complete synthesis**: Once all agents finish

#### If Round Was Not Started
1. **Review previous round**: Ensure it's complete
2. **Define new round**: Clear objectives and agent roles
3. **Deploy agent team**: 8 specialized agents
4. **Monitor progress**: Track completion

---

## 📊 Current Status Snapshot

### Project Status (2026-01-15)

**Completed Rounds**: 5
- ✅ Round 1: Architecture Patterns (8 agents)
- ✅ Round 2: Deep Integration (8 agents)
- ✅ Round 3: Advanced Research (8 agents)
- ✅ Round 4: Component Analysis (6 agents)
- ✅ Round 5: NVIDIA & Simulation (8 agents)

**Current Round**: 6 - MiniMax-AI Research (8 agents)
- 🔄 MiniMax SynLogic Research Agent
- 🔄 MiniMax One-RL Research Agent
- 🔄 MiniMax Integrations Research Agent
- 🔄 Function-First Simulation Development Agent
- 🔄 MiniMax Asset Generation Research Agent
- 🔄 Synergy Compilation Agent
- 🔄 MiniMax Cost Optimization Agent

**Key Documents**:
- `/docs/MASTER_ROADMAP_2025.md` ✅ Created
- `/docs/AGENT_ONBOARDING.md` ✅ Created
- `CLAUDE.md` ✅ Updated

---

## 🛠️ Recovery Commands

### Git Recovery

```bash
# Check for uncommitted changes
git status

# Stash changes if needed
git stash save "Work in progress"

# View stashed changes
git stash list

# Apply stashed changes
git stash pop

# Reset if needed (careful!)
git reset --hard HEAD
```

### Document Recovery

```bash
# Find recently modified files
find docs -name "*.md" -type f -mtime -1

# Recover from git history
git checkout HEAD~1 -- path/to/file.md

# View deleted files
git log --diff-filter=D --summary
```

### Agent Recovery

```bash
# Find agent output files
find . -name "*agent*" -type f -mtime -1

# Check for agent logs
find . -name "*.log" -type f -mtime -1

# View recent task outputs
# (Check TaskOutput tool results)
```

---

## 📞 Quick Reference

### Essential Commands

```bash
# Navigate to project
cd ~/projects/cognitivemill

# Check status
git status

# Recent commits
git log --oneline -5

# Find research docs
ls docs/research/

# Read master roadmap
cat docs/MASTER_ROADMAP_2025.md | head -50

# Read onboarding guide
cat docs/AGENT_ONBOARDING.md | head -50
```

### Key File Locations

```
cognitivemill/
├── CLAUDE.md                          # Project status
├── docs/
│   ├── MASTER_ROADMAP_2025.md         # Main roadmap
│   ├── AGENT_ONBOARDING.md            # Agent guide
│   ├── RESTART_PROCEDURES.md          # This file
│   └── research/                      # All research
├── packages/                          # Implementation packages
└── scripts/                           # Build/deploy scripts
```

---

## ✅ Continuation Checklist

After restarting computer, work through this checklist:

- [ ] **Navigate to project directory**
- [ ] **Run `git status` to check state**
- [ ] **Read `CLAUDE.md` for current status**
- [ ] **Review `/docs/MASTER_ROADMAP_2025.md`**
- [ ] **Check `/docs/AGENT_ONBOARDING.md` for guidelines**
- [ ] **Identify current research round**
- [ ] **Check which agents completed/interrupted**
- [ ] **Resume or redeploy agents as needed**
- [ ] **Update todo list with current state**
- [ ] **Continue work**

---

## 🎯 Priority Rules

When resuming work, prioritize in this order:

1. **Safety First** - Don't lose existing work
2. **Complete Interrupted Agents** - Finish what was started
3. **Synthesize Completed Rounds** - Compile findings
4. **Deploy Next Round** - Continue research momentum
5. **Build Killer Feature** - Function-first simulation MVP

---

## 📝 Status Template

Copy this template when saving work before shutdown:

```markdown
## Session Status - [Date/Time]

### Completed
- [x]

### In Progress
- [ ] [Task] (XX% complete)
  - Resume point: [Where to continue]
  - Files: [Relevant files]

### Next Session
1. [Priority 1]
2. [Priority 2]

### Git Status
- Branch: [current branch]
- Uncommitted: [yes/no]
- Committed: [last commit hash]
```

---

**Remember**: The goal is seamless continuity. Every session should pick up exactly where the previous one left off.

*"Every layer is a mill. Every agent is a millwright. Every creator is a god of their own world."*

---

*SuperInstance.AI - Restart Procedures v1.0.0 - 2026-01-15*
