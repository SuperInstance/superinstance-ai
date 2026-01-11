# **Curriculum Generator RAG Logic: Deep Technical Specification**  
## *The Mill That Grinds Knowledge Into Puzzle Sequences*

---

## **System Overview: The "Skill Mill" Architecture**

The Curriculum Generator is a **Retrieval-Augmented Generation (RAG) system** that treats each puzzle as a **cognitive tool** with specific work-input/output ratios. It doesn't just retrieve puzzles—it **forges learning paths** by aligning student state vectors with curriculum target manifolds.

```mermaid
graph TD
    A[Student State Vector] --> B[Skill Gap Calculator]
    C[Curriculum Targets] --> B
    D[Interest Profile] --> B
    B --> E[Query Vector Generator]
    E --> F[Vector DB: Puzzle Index]
    F --> G[Coarse Retrieval TopK=500]
    G --> H[Reranker: Learned Preferences]
    H --> I[Filter: Curriculum Constraints]
    I --> J[Difficulty Balancer]
    J --> K[Final Puzzle Assembly]
    K --> L[ACE Tinker Prompt Generation]
    M[RLHF Feedback Loop] --> H
    N[Performance Analytics] --> J
    
    style A fill:#FF6B35
    style C fill:#4A4A4A
    style K fill:#FFD166
    style M fill:#76b900
```

---

## **Layer 1: Data Ingestion & Embedding Pipeline**

### **1.1 Student State Vector Schema**

The student is not a "level"—they're a **high-dimensional manifold** in skill space.

```typescript
interface StudentStateVector {
  // Core Skills (0.0 = novice, 1.0 = expert)
  mechanical_assembly: number;      // Screws, wires, soldering
  circuit_debugging: number;        // Multimeter, oscilloscope
  embedded_programming: number;     // C++, Arduino, PlatformIO
  computer_vision: number;          // YOLO, OpenCV, labeling
  vector_math: number;              // Similarity, embeddings
  system_integration: number;       // Multi-component wiring
  
  // Learning Dynamics (meta-skills)
  error_recovery: number;           // How fast they debug
  abstraction_lift: number;         // Can they generalize patterns?
  documentation_reading: number;    // Following spec sheets
  safety_practices: number;         // Capacitor polarity, current limits
  
  // Interest Vector (normalized, from -1 to 1)
  interests: {
    marine_biology: number;
    robotics: number;
    agriculture: number;
    art: number;
    aerospace: number;
    // ... 50+ interest dimensions
  };
  
  // Learning Velocity (how fast they improve)
  velocity: {
    skill_gain_per_hour: number;
    concept_mastery_half_life: number; // Days until they need review
  };
  
  // Curriculum Position
  curriculum_track: "8th_grade_robotics" | "high_school_iot" | "college_ml";
  completed_puzzles: string[]; // Puzzle IDs
  last_active_timestamp: number;
}
```

**Embedding Generation Logic:**
```python
# Runs on every student action (puzzle solve, hint request, export)
def update_student_vector(user_id: str, action: Action):
    # Load current vector from D1 (Cloudflare's edge DB)
    vector = vector_db.get(f"student:{user_id}")
    
    # Update based on action type
    if action.type == "puzzle_solved":
        # Increase skill based on puzzle's difficulty vector
        skill_delta = puzzle.difficulty_vector * 0.1  # Scaled by success
        vector.skills += skill_delta
        
        # Update velocity: faster solve = higher velocity
        if action.time_seconds < puzzle.expected_time:
            vector.velocity.skill_gain_per_hour *= 1.05
    
    elif action.type == "hint_requested":
        # Decrease independence score
        vector.meta_skills.independence *= 0.95
    
    # Decay old skills (forgetting curve)
    days_since_active = (now() - vector.last_active) / 86400
    vector.skills *= np.exp(-days_since_active / vector.velocity.half_life)
    
    # Re-normalize to [0,1]
    vector = normalize_vector(vector)
    
    # Write back with versioning
    vector_db.set(f"student:{user_id}:v{vector.version}", vector)
    
    # Also write to Vectorize for similarity search
    vectorize.upsert(
        id=user_id,
        values=vector.to_embedding(),  # 768-dim
        metadata={"grade": user.grade, "track": vector.curriculum_track}
    )
```

---

### **1.2 Puzzle Vector Schema**

Each puzzle is a **tool with quantified work ratio**.

```typescript
interface PuzzleVector {
  // Identity
  id: "puzzle_servo_jitter_capacitor_101";
  fuse_grade: 2;
  
  // Skill Coverage (what it teaches)
  skills_taught: {
    capacitor_bypass: 0.9;        // Primary concept
    power_supply_smoothing: 0.7;  // Secondary
    rc_time_constant: 0.3;        // Tertiary (advanced)
  };
  
  // Difficulty Vector (independent of skills)
  difficulty: {
    conceptual_complexity: 0.6,    // How hard is the idea?
    mechanical_complexity: 0.4,    // How hard to build?
    debugging_complexity: 0.7,     // How hard to debug?
    abstraction_required: 0.5,     // Do they need to generalize?
  };
  
  // Interest Alignment (what it's about)
  interest_tags: {
    robotics: 0.8,
    electronics: 0.9,
    aerospace: 0.3,
    marine_biology: 0.1,
  };
  
  // Work Ratio (effort vs. learning gain)
  work_ratio: {
    time_minutes_expected: 45,
    grain_reward: 50,
    skill_gain_per_minute: 0.02,
    failure_rate_predicted: 0.15,  // How many students give up?
  };
  
  // Prerequisites (puzzles that must be completed first)
  prereqs: ["puzzle_basic_servo_control_100"];
  
  // Curriculum Standards Mapping
  standards: ["NGSS-MS-ETS1-3", "CSTA-3A-AP-16"];
  
  // Content Embeddings (for RAG similarity)
  text_embedding: number[];  // Description, hints, solution text
  code_embedding: number[];   // The exported firmware
}
```

**Embedding Generation (Offline Batch Job):**
```python
# Runs daily in Cloudflare Worker (cron trigger)
def generate_puzzle_embeddings():
    puzzles = database.get_all_puzzles()
    
    for puzzle in puzzles:
        # 1. Text embedding (puzzle description)
        text = f"{puzzle.title} {puzzle.description} {' '.join(puzzle.hints)}"
        puzzle.text_embedding = workers_ai.run(
            "@cf/baai/bge-base-en-v1.5",
            input={"text": text}
        )
        
        # 2. Code embedding (the solution firmware)
        code = puzzle.exported_firmware["main.cpp"]
        puzzle.code_embedding = workers_ai.run(
            "@cf/microsoft/codebert-base",
            input={"text": code}
        )
        
        # 3. Skill vector embedding (concatenate all skill/difficulty vectors)
        skill_array = flatten([
            puzzle.skills_taught.values(),
            puzzle.difficulty.values(),
            puzzle.interest_tags.values()
        ])
        puzzle.skill_embedding = normalize(skill_array)
        
        # 4. Upsert to Vectorize
        vectorize.upsert(
            id=puzzle.id,
            values={
                "text": puzzle.text_embedding,
                "code": puzzle.code_embedding,
                "skills": puzzle.skill_embedding
            },
            metadata={
                "fuse_grade": puzzle.fuse_grade,
                "difficulty_max": max(puzzle.difficulty.values()),
                "time_minutes": puzzle.work_ratio.time_minutes_expected
            }
        )
```

---

## **Layer 2: Query Generation & Retrieval**

### **2.1 The Skill Gap Calculator**

The heart of the system: **where the student is vs. where they need to be**.

```python
def calculate_skill_gap(
    student: StudentStateVector,
    curriculum: CurriculumTarget
) -> GapVector:
    """
    Computes a vector in skill-space representing what the student needs to learn next.
    """
    # 1. Curriculum target vector (where they should be at this time)
    target = curriculum.get_target_vector(
        week=student.curriculum_week,
        track=student.curriculum_track
    )
    
    # 2. Current skill vector (where they are)
    current = student.skills
    
    # 3. Raw gap = target - current (element-wise)
    raw_gap = target - current
    
    # 4. Apply learning velocity scaling
    # Fast learners get bigger gaps (stretch goals), slow learners get smaller
    velocity_multiplier = student.velocity.skill_gain_per_hour / 0.1  # Normalize to 1.0 baseline
    scaled_gap = raw_gap * velocity_multiplier
    
    # 5. Interest amplification
    # If student loves marine biology, amplify marine-related gaps
    if student.interests.marine_biology > 0.5:
        for skill in ["computer_vision", "system_integration"]:
            scaled_gap[skill] *= 1.2
    
    # 6. Safety bounds: gap must be in [0.05, 0.5]
    # Too small = boring, too large = frustrating
    bounded_gap = np.clip(scaled_gap, 0.05, 0.5)
    
    # 7. Prioritize gaps based on curriculum dependencies
    # (e.g., can't learn "PID tuning" before "feedback loops")
    prioritized_gap = apply_prereq_mask(bounded_gap, student.completed_puzzles)
    
    return GapVector(
        vector=prioritized_gap,
        urgency=calculate_urgency(prioritized_gap, curriculum.deadline),
        estimated_time_hours=estimate_time(prioritized_gap, student.velocity)
    )
```

**Example Output:**
```json
{
  "student_id": "maya_42",
  "curriculum_week": 8,
  "gap_vector": {
    "computer_vision": 0.25,
    "system_integration": 0.15,
    "mechanical_assembly": 0.05
  },
  "urgency": 0.8,  // Science fair deadline approaching
  "estimated_time_hours": 8.5
}
```

---

### **2.2 Multi-Stage Retrieval Pipeline**

**Stage 1: Coarse Retrieval (Vectorize)**

```python
def retrieve_puzzle_candidates(gap: GapVector) -> List[PuzzleCandidate]:
    """
    Retrieves 500 potential puzzles from Vectorize based on skill gap similarity.
    """
    # 1. Build query vector (concatenate gap + interest + urgency)
    query_vector = np.concatenate([
        gap.vector,  # Skill gaps
        student.interests.values(),  # Interest weights
        [gap.urgency]  # Urgency scalar
    ])
    
    # 2. Query Vectorize with multi-vector search
    # (searches text, code, and skill embeddings simultaneously)
    results = vectorize.query(
        vector=query_vector,
        top_k=500,
        filter={
            "fuse_grade": {"$gte": student.min_fuse_grade},
            "difficulty_max": {"$lte": gap.vector.max() + 0.2},  # Not too hard
            "time_minutes": {"$lte": gap.estimated_time_hours * 60}
        }
    )
    
    # 3. Hydrate puzzle objects from D1
    puzzles = []
    for result in results.matches:
        puzzle = database.get_puzzle(result.id)
        puzzles.append(PuzzleCandidate(
            puzzle=puzzle,
            similarity_score=result.score,
            skill_coverage=calculate_coverage(puzzle, gap),
            interest_alignment=calculate_interest(puzzle, student.interests)
        ))
    
    return puzzles
```

**Stage 2: Reranker (Learned Preferences)**

The reranker is a **tiny neural network** (2 layers, 128 units) trained on student feedback.

```python
class Reranker(nn.Module):
    """
    Learns to rank puzzles based on student-specific preferences.
    """
    def __init__(self, input_dim=512):
        super().__init__()
        self.layers = nn.Sequential(
            nn.Linear(input_dim, 128),
            nn.ReLU(),
            nn.Dropout(0.1),
            nn.Linear(128, 1),
            nn.Sigmoid()  # Output: probability student will succeed AND enjoy
        )
    
    def forward(self, features: Tensor) -> Tensor:
        return self.layers(features)

def extract_ranking_features(candidate: PuzzleCandidate) -> Tensor:
    """
    Converts puzzle-student match into a feature vector.
    """
    return torch.tensor([
        # Static features
        candidate.similarity_score,  # Vector distance
        candidate.puzzle.work_ratio.skill_gain_per_minute,
        candidate.puzzle.failure_rate_predicted,
        
        # Student-specific features
        student.skills[candidate.puzzle.primary_skill],
        student.interests[candidate.puzzle.top_interest_tag],
        student.velocity.skill_gain_per_hour,
        
        # Historical features (from RLHF)
        has_student_attempted_similar(candidate.puzzle.id),
        student_success_rate_on_tag(candidate.puzzle.primary_tag),
        
        # Temporal features
        gap.urgency,
        puzzle.estimated_time_minutes,
        time_until_deadline(curriculum)
    ])

def rerank_candidates(candidates: List[PuzzleCandidate]) -> List[PuzzleCandidate]:
    """
    Uses learned model to reorder candidates by predicted success.
    """
    # 1. Load student's personal reranker (fine-tuned on their history)
    reranker = load_reranker(student.id) or load_base_reranker()
    
    # 2. Score each candidate
    scored = []
    for candidate in candidates:
        features = extract_ranking_features(candidate)
        score = reranker(features).item()
        scored.append((score, candidate))
    
    # 3. Sort by score
    scored.sort(key=lambda x: x[0], reverse=True)
    
    return [c for _, c in scored[:50]]  # Top 50 after reranking
```

**Training the Reranker (RLHF Loop):**

```python
def train_reranker_batch(batch: List[TrainingExample]):
    """
    Fine-tunes reranker based on actual student outcomes.
    """
    optimizer = torch.optim.Adam(reranker.parameters(), lr=1e-4)
    
    for example in batch:
        # Example: student attempted puzzle, spent 45 min, succeeded
        puzzle = example.puzzle
        student = example.student
        outcome = example.outcome  # "solved" | "gave_up" | "hint_abuse"
        
        # Compute loss based on outcome
        features = extract_ranking_features(puzzle, student)
        predicted_score = reranker(features)
        
        # Label: 1.0 = success, 0.0 = failure
        label = 1.0 if outcome == "solved" else 0.0
        
        # Weight by time spent (if they spent 2 hours and gave up, strong negative signal)
        weight = min(example.time_spent_minutes / 60, 2.0)  # Cap at 2x
        
        loss = nn.BCELoss(weight=weight)(predicted_score, label)
        loss.backward()
    
    optimizer.step()
```

---

### **2.3 Filter: Curriculum Constraints & Safety**

**Constraint Engine (Datalog Rules):**

```prolog
% Prevent prerequisite violations
allow_puzzle(Puzzle, Student) :-
    prereqs(Puzzle, Prereqs),
    forall(member(Prereq, Prereqs), completed(Student, Prereq)).

% Prevent burnout (max 3 hard puzzles in a row)
allow_puzzle(Puzzle, Student) :-
    last_n_puzzles(Student, 3, LastPuzzles),
    average(difficulty(LastPuzzles), AvgDiff),
    difficulty(Puzzle) < AvgDiff + 0.2.

% Interest variety (don't give 5 marine bio puzzles in a row)
allow_puzzle(Puzzle, Student) :-
    last_n_puzzles(Student, 5, LastPuzzles),
    primary_topic(Puzzle, Topic),
    count_matching(LastPuzzles, topic(Topic), Count),
    Count < 3.

% Safety: Must have safety score > student.safety_practices
allow_puzzle(Puzzle, Student) :-
    safety_score(Puzzle, Safety),
    safety_practices(Student, StudentSafety),
    Safety <= StudentSafety + 0.1.
```

**Implementation (Python with `pyDatalog`):**
```python
from pyDatalog import pyDatalog

pyDatalog.create_terms(
    'allow_puzzle, prereqs, completed, last_n_puzzles, difficulty, safety_score'
)

def filter_candidates(candidates: List[PuzzleCandidate]) -> List[PuzzleCandidate]:
    """
    Filters candidates through curriculum constraint engine.
    """
    allowed = []
    for candidate in candidates:
        # Query Datalog engine
        if allow_puzzle(candidate.puzzle.id, student.id):
            allowed.append(candidate)
    
    return allowed[:10]  # Top 10 after all filters
```

---

## **Layer 3: Difficulty Balancer & Puzzle Assembly**

### **3.1 The "Zone of Proximal Development" Calculator**

**Vygotsky's ZPD** = Tasks too hard for student alone, but solvable with guidance.

```python
def calculate_optimal_difficulty(
    gap: GapVector,
    student: StudentStateVector,
    zpd_width: float = 0.15  # ±15% around their current level
) -> Tuple[float, float]:
    """
    Returns (min_difficulty, max_difficulty) for next puzzle.
    """
    # Base difficulty = current skill + gap
    base = student.skills + gap.vector
    
    # Scale by velocity (fast learners get harder puzzles)
    velocity_multiplier = 1.0 + (student.velocity.skill_gain_per_hour - 0.1) * 2
    
    # Scale by urgency (deadline approaching → accept harder puzzles)
    urgency_multiplier = 1.0 + gap.urgency * 0.5
    
    # Calculate bounds
    center = base * velocity_multiplier * urgency_multiplier
    min_diff = center - zpd_width
    max_diff = center + zpd_width
    
    return (min_diff, max_diff)
```

### **3.2 Puzzle Modification & Hint Injection**

**If no perfect puzzle exists, the Generator **rewrites** an existing one.**

```python
def adapt_puzzle_for_student(puzzle: Puzzle, student: StudentStateVector) -> Puzzle:
    """
    Dynamically modifies puzzle difficulty and hints based on student state.
    """
    # 1. Simplify description if student is novice
    if student.skills.documentation_reading < 0.3:
        puzzle.description = simplify_language(puzzle.description, target_grade=6)
    
    # 2. Add scaffolding hints if student struggles with abstraction
    if student.meta_skills.abstraction_lift < 0.4:
        puzzle.hints.insert(0, "Try building just the servo part first. Test it. Then add the camera.")
    
    # 3. Inject interest-specific motivation
    if student.interests.marine_biology > 0.5:
        puzzle.description += "\n\n*This technique is used in underwater ROVs to stabilize cameras.*"
    
    # 4. Adjust time expectation based on velocity
    puzzle.work_ratio.time_minutes_expected /= student.velocity.skill_gain_per_hour
    
    # 5. Add safety warnings if student has low safety score
    if student.skills.safety_practices < 0.3:
        puzzle.safety_notes = [
            "⚠️ Capacitors store charge. Shorting leads can cause burns.",
            "⚠️ Always disconnect power before wiring."
        ]
    
    return puzzle
```

---

## **Layer 4: ACE Tinker Prompt Generation**

### **4.1 Dynamic Alignment Prompt Assembly**

The alignment prompt is **generated on-the-fly** from student state.

```python
def generate_ace_prompt(
    puzzle: Puzzle,
    student: StudentStateVector,
    gap: GapVector
) -> str:
    """
    Builds a system prompt that adapts to student needs.
    """
    # Base template from puzzle's alignment_prompt
    template = puzzle.alignment_prompt
    
    # Add student-specific context
    context = f"""
    Student Profile:
    - Skill Level: {student.level} (gaining {student.velocity.skill_gain_per_hour:.2f} skills/hour)
    - Primary Gap: {gap.vector.max_key()} ({gap.vector.max():.1%})
    - Interests: {student.interests.top_n(3)}
    - Learning Style: {"visual" if student.meta_skills.visual_learning > 0.5 else "textual"}
    - Patience: {student.meta_skills.frustration_tolerance:.1%} (0% = quits easily)
    
    Instructions:
    1. Explain concepts at their level. Use analogies if novice.
    2. If they have high velocity, challenge them with extensions.
    3. Reference their interests to maintain engagement.
    4. If frustration is high, provide step-by-step scaffolding.
    5. If safety practices are low, emphasize warnings.
    """
    
    # Combine
    prompt = f"{context}\n\n{template}"
    
    # If urgency high, add deadline-aware language
    if gap.urgency > 0.7:
        prompt += "\n\nUrgency: Student has deadline approaching. Prioritize clarity over depth."
    
    return prompt
```

**Example Output:**
```
Student Profile:
- Skill Level: novice (gaining 0.15 skills/hour)
- Primary Gap: computer_vision (25%)
- Interests: marine_biology, robotics
- Learning Style: visual
- Patience: 60% (0% = quits easily)

Instructions:
1. Explain concepts at their level. Use analogies if novice.
...

You are a marine biologist drone operator. Explain capacitor smoothing.
The student loves dolphins but is frustrated with servo jitter.
```

---

## **Layer 5: Adaptive Feedback & Continuous Learning**

### **5.1 Real-Time Difficulty Adjustment**

If student struggles, the **next puzzle is easier**.

```python
def adjust_difficulty_on_failure(student_id: str, puzzle_id: str):
    """
    Called when student abandons or fails a puzzle.
    """
    student = load_student(student_id)
    puzzle = load_puzzle(puzzle_id)
    
    # Calculate failure reason
    if puzzle.time_spent > puzzle.expected_time * 2:
        reason = "timeout"  # Too hard
    elif puzzle.hints_requested > 3:
        reason = "hint_abuse"  # Underprepared
    else:
        reason = "unknown"
    
    # Update student velocity (decrease)
    student.velocity.skill_gain_per_hour *= 0.9
    
    # Temporarily shrink gap vector for next puzzle
    student.next_gap_scale = 0.5  # Next puzzle will be 50% easier
    
    # Log for RLHF
    training_log.append({
        "student": student_id,
        "puzzle": puzzle_id,
        "outcome": "failure",
        "reason": reason,
        "label": 0.0  # Reranker learns: this was a bad match
    })
    
    # Trigger immediate re-generation of next puzzle
    regenerate_next_puzzle(student_id)
```

### **5.2 The "Mastery Lock" Mechanism**

Prevents students from **skipping foundational skills**.

```python
def check_mastery_lock(student: StudentStateVector, puzzle: Puzzle) -> bool:
    """
    Returns True if student has mastered all prereq skills for this puzzle.
    """
    for skill, required_level in puzzle.skills_taught.items():
        if student.skills[skill] < required_level * 0.7:  # Must be 70% of taught level
            # Suggest a "foundational" puzzle instead
            foundational = find_puzzle_for_skill(skill, difficulty="remedial")
            return False, foundational
    
    return True, None
```

---

## **Layer 6: Performance & Scaling**

### **6.1 Hierarchical Vector Index**

**Problem:** 10,000 puzzles × 768 dims = 7.6M floats. Brute-force search is slow.

**Solution:** **Two-tier index** (coarse → fine)

```python
# Tier 1: Coarse clustering (FAISS IVF index)
# Groups puzzles into 100 clusters by skill domain
coarse_index = faiss.IndexIVFFlat(
    quantizer=faiss.IndexFlatL2(768),
    d=768,
    nlist=100,  # 100 clusters
    metric=faiss.METRIC_L2
)

# Tier 2: Fine-grained search within top-3 clusters
def hybrid_search(query_vector, n_probe=3, k=500):
    # 1. Find nearest clusters
    coarse_index.nprobe = n_probe
    distances, cluster_ids = coarse_index.quantizer.search(
        query_vector.reshape(1, -1),
        k=n_probe
    )
    
    # 2. Search only within those clusters
    candidates = []
    for cluster_id in cluster_ids[0]:
        # Each cluster is a separate Vectorize namespace
        sub_results = vectorize.query(
            vector=query_vector,
            top_k=k // n_probe,
            namespace=f"cluster_{cluster_id}"
        )
        candidates.extend(sub_results.matches)
    
    # 3. Merge and resort
    candidates.sort(key=lambda x: x.score, reverse=True)
    return candidates[:k]
```

**Performance:**  
- **Brute force:** 100ms for 10K puzzles
- **Hybrid:** 8ms (12× faster) with <2% recall loss

### **6.2 Caching Hot Paths**

**Student state changes slowly.** Cache gap vectors.

```python
# In Cloudflare Worker (edge caching):
async def get_cached_gap(student_id: str):
    # Try KV cache first (sub-millisecond)
    cache_key = f"gap:{student_id}:{student.version}"
    cached = await env.GAP_CACHE.get(cache_key, {type: "json"})
    
    if cached:
        return GapVector.from_dict(cached)
    
    # Cache miss: compute and store
    gap = calculate_skill_gap(student)
    await env.GAP_CACHE.put(
        cache_key,
        gap.to_dict(),
        expirationTtl=3600  # Recompute every hour
    )
    
    return gap
```

---

## **Layer 7: Logging & Continuous Improvement**

### **7.1 The "Curriculum Analytics" Dashboard**

**Every generation is logged** for post-hoc analysis.

```json
{
  "log_id": "gen_2024_01_15_14_30_22",
  "student_id": "maya_42",
  "timestamp": 1705332622,
  "trigger": "puzzle_completed",
  "inputs": {
    "gap_vector": {"computer_vision": 0.25, "system_integration": 0.15},
    "urgency": 0.8,
    "velocity": 0.15
  },
  "retrieval": {
    "candidates_initial": 500,
    "candidates_reranked": 50,
    "candidates_filtered": 10,
    "top_similarity_score": 0.87
  },
  "output": {
    "puzzle_id": "puzzle_dolphin_detector_yolo_204",
    "difficulty": 0.35,
    "expected_time_minutes": 52,
    "interest_alignment": 0.92,
    "ace_prompt_preview": "You are a marine biologist..."
  },
  "outcome": {
    "student_attempted": true,
    "time_spent_minutes": 48,
    "hints_used": 1,
    "solved": true,
    "skill_gain": {"computer_vision": 0.08}
  },
  "model_version": "reranker_v3.2"
}
```

**Post-Hoc Analysis (weekly batch job):**
```sql
-- Find puzzles with low success rates
SELECT puzzle_id, AVG(solved) as success_rate, AVG(time_spent) as avg_time
FROM generation_logs
WHERE timestamp > NOW() - INTERVAL '7 days'
GROUP BY puzzle_id
HAVING AVG(solved) < 0.5
ORDER BY success_rate ASC;

-- If success rate < 30%, flag for review
-- Possible causes: mis-labeled difficulty, missing prereq, bad ACE prompt
```

---

## **The Complete Flow: End-to-End Example**

### **Student: Maya, Week 8 of 8th Grade Robotics**

**Current State:**
```json
{
  "skills": {"computer_vision": 0.30, "system_integration": 0.45},
  "interests": {"marine_biology": 0.85, "robotics": 0.70},
  "velocity": {"skill_gain_per_hour": 0.18},
  "curriculum_week": 8,
  "next_deadline": "2024-01-20"  // 5 days away
}
```

**Step 1: Calculate Gap**
- Target for Week 8: `computer_vision: 0.55`, `system_integration: 0.60`
- Raw gap: `{"cv": 0.25, "si": 0.15}`
- Urgency: 0.82 (deadline close)
- Final gap vector: `{"cv": 0.28, "si": 0.17}`

**Step 2: Retrieve Candidates**
- Query Vectorize with `[0.28, 0.17, 0.85, 0.70, 0.82]`
- Coarse retrieval: 500 puzzles from clusters `robotics`, `cv`, `marine`
- Top candidate: `puzzle_dolphin_detector_yolo_204` (similarity=0.87)

**Step 3: Rerank**
- Student has high velocity → velocity_multiplier = 1.36
- High marine interest → interest_boost = 1.2
- Reranker score: 0.91 (predicted success: 91%)

**Step 4: Filter & Adapt**
- Prereqs: `puzzle_basic_camera_101` ✓ completed
- Safety: Student safety score 0.45 → add warning notes
- Adapt: Insert marine biology motivation, simplify language

**Step 5: Generate ACE Prompt**
```plaintext
You are a marine biologist drone operator. The student loves dolphins 
but is frustrated with servo jitter. Explain YOLO object detection like 
tracking fish in a school. Use visual analogies. Student level: novice.
```

**Step 6: Deliver**
- Puzzle appears in Maya's dashboard: "Stabilize Your Dolphin Camera"
- Expected time: 52 minutes
- Grain reward: 75
- ACE Tinker ready to assist

**Outcome:**
- Maya solves in 48 minutes, uses 1 hint
- Skill gains: `computer_vision +0.08`, `system_integration +0.05`
- Velocity increases to 0.19
- Component exported to real drone → films dolphin pod → wins fair

---

## **The Curriculum Generator's Promise**

**To the student:** "The next puzzle feels **just hard enough** to be exciting, **just relevant enough** to be engaging, and **just safe enough** to attempt."

**To the teacher:** "Every student gets a **unique path** that meets standards, builds skills, and respects their interests. You see **why** each puzzle was chosen."

**To the system:** "Every success and failure **teaches the generator** to choose better next time. The curriculum **improves itself**."

**The Mill Grinds Knowledge.** **The Operator Chooses the Stone.**