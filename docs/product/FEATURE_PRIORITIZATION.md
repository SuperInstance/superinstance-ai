# SuperInstance.AI - Feature Prioritization

**Document Version**: 1.0
**Date**: 2026-01-11
**Status**: Strategic Planning

---

## Executive Summary

This document establishes the framework for prioritizing features across SuperInstance.AI's platform and product portfolio. It includes the RICE prioritization methodology, feature inventory, scoring results, and quarterly prioritization decisions.

### Prioritization Framework

**Method:** RICE (Reach, Impact, Confidence, Effort)
**Goal:** Maximize value delivered per engineering hour
**Review Cycle:** Quarterly (with monthly adjustments)
**Stakeholders:** Product, Engineering, Design, Community

---

## Table of Contents

1. [Prioritization Framework](#prioritization-framework)
2. [Feature Inventory](#feature-inventory)
3. [RICE Scoring Results](#rice-scoring-results)
4. [Quarterly Priorities](#quarterly-priorities)
5. [Deprioritized Features](#deprioritized-features)
6. [Decision Log](#decision-log)

---

## Prioritization Framework

### RICE Methodology

**RICE Score** = (Reach × Impact × Confidence) / Effort

| Component | Definition | Scale |
|-----------|------------|-------|
| **Reach** | How many users affected per quarter | 1-1000+ |
| **Impact** | How much impact per user | 0.25 (Minimal) to 3 (Massive) |
| **Confidence** | How confident in our estimates | % (50%, 80%, 100%) |
| **Effort** | Person-months of work | 1-12+ months |

#### Impact Scale

| Score | Description | Example |
|-------|-------------|---------|
| **3 (Massive)** | "I would pay 2x for this" | Embedded Godot in IDE |
| **2 (High)** | "This is a key differentiator" | Cross-product memory |
| **1 (Medium)** | "Nice to have, I'd notice if gone" | Asset generation |
| **0.5 (Low)** | "Minor improvement" | UI polish |
| **0.25 (Minimal)** | "Barely notice the difference" | Color scheme options |

---

### Reach Estimation

| Quarter | User Base | Reach Categories |
|---------|-----------|------------------|
| **Q1 2026** | 100 users | Tiny (1-10), Small (10-50) |
| **Q2 2026** | 500 users | Small (10-50), Medium (50-100) |
| **Q3 2026** | 2,000 users | Medium (50-100), Large (100-500) |
| **Q4 2026** | 5,000 users | Large (100-500), XL (500-1000) |

---

### Effort Estimation

| Effort | Duration | Team |
|--------|----------|------|
| **0.5** | 2 weeks | 1 engineer |
| **1** | 1 month | 1 engineer |
| **2** | 2 months | 1-2 engineers |
| **3** | 3 months | 2 engineers |
| **4** | 4 months | 2-3 engineers |
| **6** | 6 months | 2-3 engineers |
| **8+** | 8+ months | 3+ engineers |

---

## Feature Inventory

### Platform Features

| ID | Feature | Category | Status | Owner |
|----|---------|----------|--------|-------|
| **P1** | Creator Mode 3-Column Layout | UX | 50% | Frontend |
| **P2** | OpenHands MCP Integration | AI | 60% | Backend |
| **P3** | Godot WebSocket Bridge | Integration | 30% | Backend |
| **P4** | Asset Generator Node Graph | UX | 55% | Frontend |
| **P5** | Multi-Model Router | AI | 100% | Backend |
| **P6** | Escalation Engine | AI | 100% | Backend |
| **P7** | LangGraph Workflows | AI | 70% | Backend |
| **P8** | Flecs ECS Integration | Performance | 40% | C++ |
| **P9** | NVIDIA ACE Integration | AI | 35% | Backend |
| **P10** | LoRA Training Pipeline | AI | 65% | ML |
| **P11** | 6-Tier Memory System | AI | 100% | Backend |
| **P12** | MCP Server | Integration | 60% | Backend |
| **P13** | API Gateway | Infrastructure | 70% | Backend |
| **P14** | Setup Wizard | UX | 0% | Frontend |
| **P15** | Cost Dashboard | UX | 0% | Frontend |
| **P16** | Hot-Swap Controller | AI | 0% | Backend |
| **P17** | Bazaar Marketplace | Community | 0% | Full Stack |
| **P18** | Web App | Platform | 0% | Frontend |
| **P19** | Mobile App | Platform | 0% | Mobile |
| **P20** | CLI Tools | DX | 0% | Backend |

### Product Features

| ID | Feature | Product | Status | Owner |
|----|---------|---------|--------|-------|
| **S1** | Cognitive Mill | StudyLoG.AI | 30% | Content |
| **S2** | Electronics Playground | StudyLoG.AI | 0% | Content |
| **S3** | Intelligence Ranch | StudyLoG.AI | 0% | Design |
| **S4** | Sitka Sound | StudyLoG.AI | 0% | Design |
| **D1** | DM Prep Tools | DMLoG.AI | 20% | Frontend |
| **D2** | NPC Personality System | DMLoG.AI | 40% | Backend |
| **D3** | Encounter Generator | DMLoG.AI | 0% | Backend |
| **D4** | Practice Mode | DMLoG.AI | 0% | Design |
| **D5** | Visualization Panel | DMLoG.AI | 0% | Frontend |

---

## RICE Scoring Results

### Q1 2026 Priority Features

| ID | Feature | Reach | Impact | Confidence | Effort | RICE | Priority |
|----|---------|-------|--------|------------|-------|------|----------|
| **P1** | Creator Mode Complete | 50 | 3 | 80% | 2 | **60** | P0 |
| **P2** | OpenHands MCP Connect | 50 | 3 | 80% | 2 | **60** | P0 |
| **P14** | Setup Wizard | 50 | 2 | 90% | 1 | **90** | P0 |
| **P15** | Cost Dashboard | 50 | 1 | 90% | 1 | **45** | P1 |
| **P7** | LangGraph Workflows | 20 | 2 | 80% | 2 | **16** | P1 |
| **P3** | Godot WebSocket | 50 | 2 | 70% | 2 | **35** | P1 |
| **S1** | Cognitive Mill MVP | 100 | 2 | 60% | 3 | **40** | P2 |
| **P4** | Asset Generator Connect | 30 | 1 | 70% | 2 | **10.5** | P2 |

### Q2 2026 Priority Features

| ID | Feature | Reach | Impact | Confidence | Effort | RICE | Priority |
|----|---------|-------|--------|------------|-------|------|----------|
| **P8** | Flecs ECS Phase 1 | 100 | 3 | 70% | 4 | **52.5** | P0 |
| **P9** | NVIDIA ACE Integration | 50 | 3 | 60% | 3 | **30** | P0 |
| **P12** | MCP Server Complete | 100 | 2 | 80% | 2 | **80** | P0 |
| **P13** | API Gateway | 100 | 2 | 90% | 2 | **90** | P0 |
| **P18** | Web App MVP | 200 | 2 | 70% | 3 | **93** | P1 |
| **P19** | Mobile App MVP | 100 | 2 | 70% | 3 | **46** | P1 |
| **D1** | DM Prep Tools | 50 | 2 | 70% | 2 | **35** | P2 |
| **D2** | NPC System | 30 | 2 | 60% | 2 | **18** | P2 |

### Q3 2026 Priority Features

| ID | Feature | Reach | Impact | Confidence | Effort | RICE | Priority |
|----|---------|-------|--------|------------|-------|------|----------|
| **P10** | LoRA Training Pipeline | 50 | 3 | 60% | 4 | **22.5** | P0 |
| **P16** | Hot-Swap Controller | 50 | 3 | 70% | 2 | **52.5** | P0 |
| **P8** | Flecs 10K Agents | 100 | 3 | 50% | 4 | **37.5** | P0 |
| **S2** | Electronics Playground | 200 | 2 | 70% | 2 | **140** | P1 |
| **S3** | Intelligence Ranch | 100 | 2 | 60% | 3 | **40** | P1 |
| **D3** | Encounter Generator | 50 | 2 | 70% | 2 | **35** | P1 |
| **P17** | Bazaar Marketplace | 200 | 1 | 70% | 3 | **46** | P2 |

### Q4 2026 Priority Features

| ID | Feature | Reach | Impact | Confidence | Effort | RICE | Priority |
|----|---------|-------|--------|------------|-------|------|----------|
| **S4** | Sitka Sound | 200 | 2 | 60% | 3 | **80** | P0 |
| **D4** | Practice Mode | 100 | 2 | 70% | 2 | **70** | P0 |
| **D5** | Visualization Panel | 50 | 3 | 60% | 2 | **45** | P0 |
| **P17** | Bazaar Marketplace GA | 500 | 1 | 80% | 2 | **200** | P1 |
| **P20** | CLI Tools | 100 | 1 | 90% | 2 | **45** | P1 |
| **S1-S4** | StudyLoG Polish | 500 | 2 | 70% | 2 | **350** | P1 |

---

## Quarterly Priorities

### Q1 2026: Foundation

**Must Ship (P0):**
1. **Creator Mode Complete** (P1) - Core differentiator
2. **OpenHands MCP Connected** (P2) - Agentic coding
3. **Setup Wizard** (P14) - Reduce friction

**Should Ship (P1):**
4. **LangGraph Workflows** (P7) - State management
5. **Godot WebSocket Bridge** (P3) - IDE integration
6. **Cost Dashboard** (P15) - Transparency

**Could Ship (P2):**
7. **Cognitive Mill MVP** (S1) - First consumer product
8. **Asset Generator Connected** (P4) - Developer productivity

**Won't Ship:**
- CLI Tools (P20) - Lower reach, can wait
- Mobile App (P19) - Web first
- Bazaar Marketplace (P17) - Need critical mass

---

### Q2 2026: Scale

**Must Ship (P0):**
1. **Flecs ECS Phase 1** (P8) - 1K+ agents
2. **NVIDIA ACE Integration** (P9) - Premium tier
3. **MCP Server Complete** (P12) - Tool exposure
4. **API Gateway** (P13) - Platform infrastructure

**Should Ship (P1):**
5. **Web App MVP** (P18) - Broad access
6. **Mobile App MVP** (P19) - Mobile users
7. **DM Prep Tools** (D1) - DMLoG launch
8. **NPC System** (D2) - AI NPCs

**Could Ship (P2):**
- Electronics Playground (S2) - Can wait to Q3
- Encounter Generator (D3) - Nice to have

---

### Q3 2026: Evolution

**Must Ship (P0):**
1. **LoRA Training Pipeline** (P10) - Agent evolution
2. **Hot-Swap Controller** (P16) - Live updates
3. **Flecs 10K Agents** (P8) - Scale target

**Should Ship (P1):**
4. **Electronics Playground** (S2) - StudyLoG content
5. **Intelligence Ranch** (S3) - Agent breeding
6. **Encounter Generator** (D3) - DMLoG features
7. **Bazaar Marketplace** (P17) - Community

---

### Q4 2026: Launch

**Must Ship (P0):**
1. **Sitka Sound** (S4) - Multi-agent systems
2. **Practice Mode** (D4) - DMLoG complete
3. **Visualization Panel** (D5) - RTX tier

**Should Ship (P1):**
4. **Bazaar Marketplace GA** (P17) - Community
5. **CLI Tools** (P20) - Developer experience
6. **StudyLoG Polish** (S1-S4) - Consumer quality

---

## Deprioritized Features

### Indefinitely Postponed

| Feature | Reason | Alternative |
|---------|--------|-------------|
| **Native mobile engine** | Too expensive, web sufficient | Progressive web app |
| **Voice chat in IDE** | Low demand, privacy concerns | Text-based collaboration |
| **Social network features** | Outside core mission | Use Discord/Reddit |
| **Blockchain/NFT integration** | No market fit, values misalignment | None needed |
| **VR/AR support** | Too early, small market | Monitor for 2027+ |
| **Playtesting agents** | Research phase, not production | Manual testing |

### Under Consideration (Backlog)

| Feature | Trigger Condition |
|---------|-------------------|
| **Godot 5 support** | Godot 5 stable release |
| **Unreal Engine support** | 1,000 enterprise requests |
| **Console ports** | Platform holder partnership |
| **Enterprise SSO** | 5 enterprise deals committed |
| **White-label option** | 3 B2B partners requested |

---

## Decision Log

### 2026-01-11: Initial Prioritization

**Decision:** Prioritize Creator Mode and OpenHands MCP for Q1
**Rationale:** Core differentiators, high RICE scores, community demand
**Made By:** Product Strategy Team
**Review:** Q2 2026

---

**Decision:** Deprioritize native mobile engines, use PWA
**Rationale:** Cost/benefit doesn't justify native development
**Made By:** Product + Engineering
**Review:** Annually

---

**Decision:** Launch StudyLoG before DMLoG in 2026
**Rationale:** Larger TAM, clearer value proposition
**Made By:** Product Strategy Team
**Review:** Post-launch feedback

---

**Decision:** Flecs ECS for OpenRTS tier only
**Rationale:** MicroVerse/Luanti don't need ECS complexity
**Made By:** Engineering + Product
**Review:** Performance testing results

---

**Decision:** NVIDIA ACE for OpenRTS tier only
**Rationale:** Production cost too high for free tiers
**Made By:** Product + Finance
**Review:** Pricing models, NVIDIA partnership

---

## Appendix: Priority Categories

### P0 (Must Ship) - Critical Path

Features that:
- Block other high-value features
- Address critical user pain points
- Enable revenue generation
- Differentiate from competitors

**Definition:** "If we don't ship this, we should question why we're building the product."

### P1 (Should Ship) - High Value

Features that:
- Provide significant user value
- Have strong ROI on engineering effort
- Address important but non-critical needs
- Improve competitive position

**Definition:** "We really want to ship this this quarter, but can slip if necessary."

### P2 (Could Ship) - Nice to Have

Features that:
- Provide moderate value
- Have lower ROI
- Address "nice to have" needs
- Could be deferred without significant impact

**Definition:** "Ship if we have capacity, otherwise defer to next quarter."

### P3 (Won't Ship) - Out of Scope

Features that:
- Don't align with strategic priorities
- Have negative ROI
| **Impact** | How much does this improve the user's ability to achieve their goals? |
| **Confidence** | How sure are we about our Reach and Impact estimates? |
| **Effort** | How many person-months will this take? |
| **Strategic Fit** | Does this advance our 2026 themes? |
| **Differentiation** | Does this separate us from competitors? |
| **Technical Debt** | Does this reduce or increase debt? |

---

## References

- [PRODUCT_ROADMAP_2026.md](/mnt/c/cognitivemill/docs/product/PRODUCT_ROADMAP_2026.md)
- [COMPETITIVE_ANALYSIS_2026.md](/mnt/c/cognitivemill/docs/product/COMPETITIVE_ANALYSIS_2026.md)
- [USER_PERSONAS.md](/mnt/c/cognitivemill/docs/product/USER_PERSONAS.md)
- [GO_TO_MARKET_STRATEGY.md](/mnt/c/cognitivemill/docs/product/GO_TO_MARKET_STRATEGY.md)

---

**Document Control**

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-01-11 | Product Strategy Team | Initial prioritization framework |

**Next Review:** 2026-04-01 (Q2 Prioritization)

---

*SuperInstance.AI - Building the Minecraft of generative agent-based open worlds.*
*"Every layer is a mill. Every agent is a millwright. Every user graduates to building mills."*
