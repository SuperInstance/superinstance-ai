# SuperInstance.AI - Metrics and KPIs

**Document Version**: 1.0
**Date**: 2026-01-11
**Status**: Strategic Planning

---

## Executive Summary

This document defines the comprehensive metrics and KPI framework for SuperInstance.AI across five dimensions: Product, Growth, Business, Technical, and Community. These metrics guide decision-making, track progress toward strategic goals, and enable data-driven prioritization.

### Metric Categories

| Category | Purpose | Update Frequency |
|----------|---------|------------------|
| **Product Metrics** | Measure user engagement and feature adoption | Daily |
| **Growth Metrics** | Track acquisition and expansion | Weekly |
| **Business Metrics** | Monitor revenue and sustainability | Monthly |
| **Technical Metrics** | Ensure platform health and performance | Real-time |
| **Community Metrics** | Gauge ecosystem health | Weekly |

---

## Table of Contents

1. [Product Metrics](#product-metrics)
2. [Growth Metrics](#growth-metrics)
3. [Business Metrics](#business-metrics)
4. [Technical Metrics](#technical-metrics)
5. [Community Metrics](#community-metrics)
6. [Dashboard Architecture](#dashboard-architecture)
7. [Target Definitions](#target-definitions)

---

## Product Metrics

### User Engagement

#### Core Engagement Metrics

| Metric | Definition | Target (2026) | Source |
|--------|------------|---------------|--------|
| **WAU/MAU Ratio** | Weekly Active / Monthly Active users | >30% | Analytics |
| **DAU/WAU Ratio** | Daily Active / Weekly Active users | >50% | Analytics |
| **Session Duration** | Average time per session | >30 min | Analytics |
| **Sessions/User/Week** | Average sessions per active user | >3 | Analytics |
| **Feature Adoption** | % of users using each feature | Varies | Event tracking |

#### Feature-Specific Metrics

**Creator Mode:**
| Metric | Definition | Target | Source |
|--------|------------|--------|--------|
| **Panel Usage** | % users opening each panel | Left: 90%, Center: 80%, Right: 60% | Event tracking |
| **Layout Saves** | % users saving custom layouts | >20% | Database |
| **Godot Embed Sessions** | Sessions with active Godot panel | >40% | Event tracking |

**OpenHands / Agentic Coding:**
| Metric | Definition | Target | Source |
|--------|------------|--------|--------|
| **AI Requests/Session** | Average AI requests per session | >10 | MCP Server |
| **Tool Executions** | Tool executions per session | >5 | MCP Server |
| **Streaming Response Time** | Time to first token | <500ms | MCP Server |
| **Completion Rate** | % tasks completed by AI | >70% | MCP Server |

**Asset Generator:**
| Metric | Definition | Target | Source |
|--------|------------|--------|--------|
| **Generations/User** | Average generations per user | >5 | Asset worker |
| **Generation Success** | % successful generations | >90% | Asset worker |
| **Regeneration Rate** | % assets regenerated | <20% | Asset worker |
| **Export Rate** | % assets exported | >60% | Asset worker |

**StudyLoG.AI:**
| Metric | Definition | Target | Source |
|--------|------------|--------|--------|
| **Completion Rate** | % levels completed | >50% | Game analytics |
| **Time to First Aha** | Minutes until first "breakthrough" moment | <15 | Game analytics |
| **Return Rate** | % users returning next day | >40% | Game analytics |
| **Concept Quiz Score** | Average quiz score after content | >80% | Game analytics |

**DMLoG.AI:**
| Metric | Definition | Target | Source |
|--------|------------|--------|--------|
| **Session Prep Time** | Minutes spent preparing per session | <30 | App analytics |
| **NPC Consistency Rating** | User rating on NPC consistency | >4/5 | App analytics |
| **Encounter Usage** | % encounters used in actual sessions | >60% | App analytics |
| **Campaign Continuation** | % campaigns continued after 1 month | >70% | App analytics |

---

## Growth Metrics

### Acquisition

| Metric | Definition | Target Q2 | Target Q3 | Target Q4 | Source |
|--------|------------|----------|----------|----------|--------|
| **New Signups** | New user accounts | 500 | 1,500 | 3,000 | Auth database |
| **Activation Rate** | % signups completing onboarding | >50% | >55% | >60% | Analytics |
| **Time to First Value** | Minutes to first meaningful action | <10 | <8 | <5 | Analytics |
| **Source Mix** | % organic vs. paid | 90% organic | 80% organic | 70% organic | Attribution |

#### Channel Breakdown

| Channel | Target Signups (Q2-Q4) | CPA Target |
|---------|------------------------|------------|
| **Godot Asset Store** | 1,000 | $0 (organic) |
| **Organic Search** | 800 | $0 (SEO) |
| **Referrals** | 500 | $0 (viral) |
| **Content Marketing** | 400 | $25 |
| **Communities (Discord, Reddit)** | 400 | $0 (community) |
| **Conferences/Events** | 100 | $150 |
| **Performance Marketing** | 300 | $40 |

### Retention

| Metric | Definition | Target | Source |
|--------|------------|--------|--------|
| **Day 1 Retention** | % users returning Day 1 | >50% | Analytics |
| **Day 7 Retention** | % users returning Day 7 | >40% | Analytics |
| **Day 30 Retention** | % users returning Day 30 | >25% | Analytics |
| **Day 90 Retention** | % users returning Day 90 | >15% | Analytics |
| **Cohort Retention** | Month-over-month cohort retention | >80% | Analytics |

### Expansion

| Metric | Definition | Target | Source |
|--------|------------|--------|--------|
| **Feature Adoption** | % users adopting new features | >30% | Feature flags |
| **Tier Upgrades** | % free users upgrading to paid | >10% | Billing |
| **Cross-Product Usage** | % users using multiple products | >20% | Analytics |
| **Referral Rate** | % users who refer others | >15% | Referral tracking |

---

## Business Metrics

### Revenue

| Metric | Definition | Q2 Target | Q3 Target | Q4 Target | Source |
|--------|------------|-----------|-----------|-----------|--------|
| **MRR** | Monthly Recurring Revenue | $2,000 | $10,000 | $25,000 | Billing |
| **ARR** | Annualized Run Rate | $24,000 | $120,000 | $300,000 | Calculation |
| **ARPU** | Average Revenue Per User | $4 | $5 | $12.5 | Calculation |
| **ARPPU** | Avg Revenue Per Paying User | $40 | $50 | $83 | Calculation |
| **Revenue Growth** | Month-over-month % growth | 100% | 150% | 100% | Calculation |

#### Revenue Mix

| Tier | Q2 Mix | Q3 Mix | Q4 Mix | Pricing |
|------|--------|--------|--------|---------|
| **Free** | 95% | 90% | 85% | $0 |
| **Creator** | 4% | 8% | 12% | $15/mo |
| **Studio** | 1% | 2% | 3% | $50/mo |
| **Enterprise** | 0% | 0% | <1% | Custom |

### Unit Economics

| Metric | Definition | Target | Source |
|--------|------------|--------|--------|
| **CAC** | Customer Acquisition Cost | <$50 | Marketing spend / new customers |
| **LTV** | Lifetime Value (12 months) | >$200 | ARPU * 12 * churn inverse |
| **LTV:CAC Ratio** | Lifetime Value / CAC | >3:1 | Calculation |
| **Payback Period** | Months to recover CAC | <12 | CAC / (ARPU * gross margin) |
| **Churn Rate** | Monthly customer churn | <5% | Lost customers / total |

### Cost Metrics

| Metric | Definition | Budget | Actual | Source |
|--------|------------|--------|--------|--------|
| **Infrastructure** | Cloud, GPU, storage | $3,000/mo | TBD | Cloud billing |
| **API Costs** | OpenAI, Anthropic, etc. | $1,000/mo | TBD | API dashboards |
| **Support Costs** | Per-ticket support cost | $5/ticket | TBD | Helpdesk |
| **Cost Per User** | Total cost / active users | Decreasing | TBD | Calculation |

---

## Technical Metrics

### Performance

| Metric | Definition | Target | Alert Threshold | Source |
|--------|------------|--------|-----------------|--------|
| **API Uptime** | % time API is available | >99.9% | <99.5% | Uptime monitoring |
| **API Response Time (P50)** | Median response time | <100ms | >200ms | APM |
| **API Response Time (P95)** | 95th percentile response time | <200ms | >500ms | APM |
| **API Response Time (P99)** | 99th percentile response time | <500ms | >1000ms | APM |
| **Error Rate** | % requests returning errors | <0.1% | >1% | APM |
| **Gateway Overhead** | Additional latency from API Gateway | <10ms | >20ms | APM |

### Scale

| Metric | Definition | Target | Source |
|--------|------------|--------|--------|
| **Concurrent Users** | Simultaneous active users | 1,000+ | Load balancer |
| **Requests/Second** | Peak API throughput | 1,000+ | API Gateway |
| **Flecs Agent Count** | Maximum agents in simulation | 10,000+ | Godot metrics |
| **Flecs Frame Rate** | FPS at max agent count | >30 FPS | Godot metrics |
| **Database Connections** | Active DB connections | <80% pool | Database |

### Quality

| Metric | Definition | Target | Source |
|--------|------------|--------|--------|
| **Test Coverage** | % code covered by tests | >90% | CI/CD |
| **Critical Bugs** | P0/P1 bugs open | 0 | Issue tracker |
| **Bug Fix Time** | Mean time to resolve bugs | <48h | Issue tracker |
| **Deployment Frequency** | Deployments per week | >3 | CI/CD |
|**Failed Deployment Rate** | % deployments requiring rollback | <5% | CI/CD |

### AI Model Performance

| Metric | Definition | Target | Source |
|--------|------------|--------|--------|
| **Model Response Time** | Time to first token | <500ms | AI Router |
| **Model Success Rate** | % successful model responses | >95% | AI Router |
| **Routing Accuracy** | % correctly routed requests | >95% | AI Router |
| **Token Throughput** | Tokens processed per second | 10,000+ | AI Router |
| **Cache Hit Rate** | % requests served from cache | >30% | Cache metrics |

---

## Community Metrics

### Platform Health

| Metric | Definition | Q2 Target | Q3 Target | Q4 Target | Source |
|--------|------------|-----------|-----------|-----------|--------|
| **Discord Members** | Total Discord server members | 1,000 | 3,000 | 5,000 | Discord API |
| **Weekly Active Discord** | Members active in last 7 days | 200 | 600 | 1,000 | Discord API |
| **GitHub Stars** | Stars across all repos | 500 | 1,500 | 3,000 | GitHub API |
| **GitHub Contributors** | Unique contributors | 15 | 30 | 50 | GitHub API |
| **GitHub Issues/PRs** | Open issues and pull requests | 50 | 100 | 150 | GitHub API |

### Content Creation

| Metric | Definition | Target | Source |
|--------|------------|--------|--------|
| **Forum Posts/Week** | New posts in community forums | >50 | Analytics |
| **Tutorial Views** | YouTube tutorial views | 50,000 | YouTube |
| **Blog Readership** | Monthly blog readers | 5,000 | Analytics |
| **Social Media Followers** | Total across platforms | 10,000 | Social APIs |

### Marketplace

| Metric | Definition | Q2 Target | Q3 Target | Q4 Target | Source |
|--------|------------|-----------|-----------|-----------|--------|
| **Marketplace Items** | Total published items | 50 | 200 | 500 | Database |
| **Active Publishers** | Users who published content | 20 | 75 | 150 | Database |
| **Downloads/Item** | Average downloads per item | >10 | >25 | >50 | Analytics |
| **Revenue to Creators** | Total paid to community creators | $0 | $500 | $2,000 | Marketplace |

---

## Dashboard Architecture

### Metric Sources

| System | Metrics Provided | Access Method |
|--------|-----------------|---------------|
| **Google Analytics 4** | User engagement, sessions, sources | SDK + API |
| **Posthog/Amplitude** | Product analytics, funnels | SDK |
| **Sentry** | Error tracking, performance | SDK |
| **Cloudflare Analytics** | Edge performance, requests | Dashboard |
| **GitHub** | Stars, contributors, issues | API |
| **Discord** | Server metrics | API |
| **Stripe** | Revenue, subscriptions | API |
| **Custom** | Platform-specific metrics | API |

### Dashboard Structure

**Executive Dashboard:**
- MRR, Active Users, Growth Rates
- Top 5 metrics across all categories

**Product Dashboard:**
- Engagement metrics
- Feature adoption
- Funnel analysis

**Growth Dashboard:**
- Acquisition by channel
| Component | Owner | Update Frequency |
|------------|-------|------------------|
| Product Metrics | Product Manager | Daily |
| Growth Metrics | Growth Lead | Weekly |
| Business Metrics | CEO / Finance | Monthly |
| Technical Metrics | CTO | Real-time |
| Community Metrics | Community Manager | Weekly |

---

## Target Definitions

### Quarterly Targets

### Q2 2026 (April - June)

| Category | Key Targets |
|----------|-------------|
| **Users** | 500 total, 200 active |
| **Product** | Creator Mode 85%, OpenHands 90% |
| **Growth** | 50% activation, 25% D7 retention |
| **Revenue** | $2,000 MRR, 50 paid users |
| **Technical** | 99.5% uptime, <500ms P95 |
| **Community** | 1,000 Discord, 500 GitHub stars |

### Q3 2026 (July - September)

| Category | Key Targets |
|----------|-------------|
| **Users** | 2,000 total, 800 active |
| **Product** | Flecs 10K agents, LoRA training |
| **Growth** | 55% activation, 30% D7 retention |
| **Revenue** | $10,000 MRR, 200 paid users |
| **Technical** | 99.9% uptime, <200ms P95 |
| **Community** | 3,000 Discord, 1,500 GitHub stars |

### Q4 2026 (October - December)

| Category | Key Targets |
|----------|-------------|
| **Users** | 5,000 total, 2,000 active |
| **Product** | StudyLoG/DMLoG launched |
| **Growth** | 60% activation, 35% D7 retention |
| **Revenue** | $25,000 MRR, 300 paid users |
| **Technical** | 99.9% uptime, 90% coverage |
| **Community** | 5,000 Discord, 3,000 GitHub stars |

### 2027 Targets

| Category | End of 2027 Target |
|----------|-------------------|
| **Users** | 50,000 total, 20,000 active |
| **Revenue** | $500,000 MRR |
| **Products** | 4 consumer products live |
| **Community** | 25,000 Discord, 10,000 GitHub stars |

---

## Appendix: Metric Definitions

### User Definitions

| Term | Definition |
|------|------------|
| **Total Users** | Accounts created |
| **Active Users** | Users with meaningful activity in period |
| **Paying Users** | Users with active subscription |
| **Churned Users** | Users who cancelled and didn't return |

### Engagement Definitions

| Term | Definition |
|------|------------|
| **Session** | Period of activity, >30 seconds gap ends session |
| **Active Session** | Session with >1 meaningful action |
| **Power User** | User with >10 sessions in week |
| **Feature Adoption** | User used feature at least once |

### Revenue Definitions

| Term | Definition |
|------|------------|
| **MRR** | Recurring revenue from subscriptions (one-time excluded) |
| **ARR** | MRR x 12 |
| **ARPU** | MRR / Total Users |
| **ARPPU** | MRR / Paying Users |
| **Net Revenue Retention** | (MRR + expansion - churn - downgrades) / Starting MRR |

---

## References

- [PRODUCT_ROADMAP_2026.md](/mnt/c/cognitivemill/docs/product/PRODUCT_ROADMAP_2026.md)
- [GO_TO_MARKET_STRATEGY.md](/mnt/c/cognitivemill/docs/product/GO_TO_MARKET_STRATEGY.md)
- [USER_PERSONAS.md](/mnt/c/cognitivemill/docs/product/USER_PERSONAS.md)
- [IMPLEMENTATION_STATUS.md](/mnt/c/cognitivemill/docs/IMPLEMENTATION_STATUS.md)

---

**Document Control**

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-01-11 | Product Strategy Team | Initial metrics framework |

**Next Review:** Monthly metric review cycle begins Q2 2026

---

*SuperInstance.AI - Building the Minecraft of generative agent-based open worlds.*
*"Every layer is a mill. Every agent is a millwright. Every user graduates to building mills."*
