extends Node

## SuperInstance Memory Adapter
##
## Adapts Microverse's simple memory system to SuperInstance's 6-tier
## hierarchical memory system. This adapter provides compatibility with
## Microverse's MemoryManager while adding the full SuperInstance memory
## capabilities.
##
## The 6 tiers are:
## 1. Working - Current task context (seconds)
## 2. Episodic - Personal experiences (persistent)
## 3. Semantic - General knowledge (persistent)
## 4. Procedural - Skills and habits (persistent)
## 5. Reflection - Meta-cognition (persistent)
## 6. Identity - Core self-concept (persistent)

## Reference to the main bridge
var bridge: Node

## Cache of working memory per character
## Format: { character_id: { key: value } }
var _working_memory: Dictionary = {}

## Cache of episodic memories per character
## Format: { character_id: [event_dict, ...] }
var _episodic_memory: Dictionary = {}

## Cache of semantic knowledge per character
## Format: { character_id: { fact_string: confidence } }
var _semantic_memory: Dictionary = {}

## Cache of procedural skills per character
## Format: { character_id: { skill_name: proficiency } }
var _procedural_memory: Dictionary = {}

## Cache of reflections per character
## Format: { character_id: [reflection_dict, ...] }
var _reflection_memory: Dictionary = {}

## Cache of identity traits per character
## Format: { character_id: { trait: value } }
var _identity_memory: Dictionary = {}

## Consolidation timer
var _consolidation_timer: Timer = null

## Consolidation interval (seconds)
var _consolidation_interval: float = 30.0

## Reference to Microverse's original MemoryManager
var _microverse_memory_manager: Node = null

## Signal emitted when memory is consolidated
signal memory_consolidated(character_id: String, from_tier: String, to_tier: String)

## Signal emitted when working memory is about to overflow
signal working_memory_overflow(character_id: String, current_count: int)

## ============================================================================
## WORKING MEMORY TIER
## ============================================================================

## Store data in working memory for a character
func store_working(character_id: String, key: String, value: Variant) -> void:
	if not _working_memory.has(character_id):
		_working_memory[character_id] = {}

	var working = _working_memory[character_id]

	# Check capacity (Miller's 7±2 rule, using 7 as default)
	var max_capacity = 7
	if bridge:
		max_capacity = bridge.get_config("max_working_memory", 7)

	if working.size() >= max_capacity and not working.has(key):
		# Find least recently used item to evict
		var lru_key = _find_lru_working_key(character_id)
		if not lru_key.is_empty():
			# Move to episodic before evicting
			_consolidate_working_to_episodic(character_id, lru_key, working[lru_key])
			working.erase(lru_key)
			working_memory_overflow.emit(character_id, working.size())

	working[key] = {
		"value": value,
		"timestamp": Time.get_unix_time_from_system(),
		"access_count": 0
	}

	# Update access count for existing keys
	if working.has(key):
		working[key]["access_count"] += 1

	# Sync with Microverse memory if available
	_sync_to_microverse_working(character_id, key, value)

## Get data from working memory
func get_working(character_id: String, key: String) -> Variant:
	if _working_memory.has(character_id):
		var working = _working_memory[character_id]
		if working.has(key):
			var entry = working[key]
			entry["timestamp"] = Time.get_unix_time_from_system()
			entry["access_count"] = entry.get("access_count", 0) + 1
			return entry["value"]

	return null

## Get all working memory for a character
func get_all_working(character_id: String) -> Dictionary:
	if _working_memory.has(character_id):
		return _working_memory[character_id].duplicate()
	return {}

## Clear working memory for a character
func clear_working(character_id: String) -> void:
	if _working_memory.has(character_id):
		# Consolidate to episodic before clearing
		for key in _working_memory[character_id].keys():
			_consolidate_working_to_episodic(character_id, key, _working_memory[character_id][key]["value"])

	_working_memory[character_id] = {}

## Get current focus of attention (most accessed working memory item)
func get_focus(character_id: String) -> Dictionary:
	if not _working_memory.has(character_id):
		return {}

	var working = _working_memory[character_id]
	var most_accessed_key = ""
	var most_accessed_count = -1

	for key in working.keys():
		var count = working[key].get("access_count", 0)
		if count > most_accessed_count:
			most_accessed_count = count
			most_accessed_key = key

	if not most_accessed_key.is_empty():
		return {
			"key": most_accessed_key,
			"value": working[most_accessed_key]["value"],
			"access_count": most_accessed_count
		}

	return {}

## ============================================================================
## EPISODIC MEMORY TIER
## ============================================================================

## Consolidate an episodic memory (from working or new event)
func consolidate_episodic(character_id: String, event: Dictionary) -> void:
	if not _episodic_memory.has(character_id):
		_episodic_memory[character_id] = []

	var episodic_event = {
		"timestamp": Time.get_unix_time_from_system(),
		"datetime": Time.get_datetime_string_from_system(),
		"event": event.get("event", ""),
		"context": event.get("context", {}),
		"entities": event.get("entities", []),
		"emotions": event.get("emotions", []),
		"location": event.get("location", ""),
		"importance": event.get("importance", 3),
		"consolidated_to_semantic": false
	}

	_episodic_memory[character_id].append(episodic_event)

	# Trigger semantic consolidation for important events
	if episodic_event["importance"] >= 4:
		_schedule_semantic_consolidation(character_id, episodic_event)

	# Sync with Microverse memory
	_sync_to_microverse_episodic(character_id, episodic_event)

## Get recent episodic memories
func get_recent_episodic(character_id: String, hours: int = 24) -> Array:
	if not _episodic_memory.has(character_id):
		return []

	var memories = _episodic_memory[character_id]
	var recent = []
	var cutoff_time = Time.get_unix_time_from_system() - (hours * 3600)

	for memory in memories:
		if memory["timestamp"] >= cutoff_time:
			recent.append(memory)

	return recent

## Search episodic memory by keywords
func search_episodic(character_id: String, keywords: Array) -> Array:
	if not _episodic_memory.has(character_id):
		return []

	var results = []
	var memories = _episodic_memory[character_id]

	for memory in memories:
		var event_text = memory["event"].to_lower()
		var context_str = str(memory["context"]).to_lower()

		for keyword in keywords:
			var kw = keyword.to_lower()
			if event_text.contains(kw) or context_str.contains(kw):
				results.append(memory)
				break

	return results

## Get episodic memories by importance level
func get_episodic_by_importance(character_id: String, min_importance: int = 3) -> Array:
	if not _episodic_memory.has(character_id):
		return []

	var results = []
	var memories = _episodic_memory[character_id]

	for memory in memories:
		if memory["importance"] >= min_importance:
			results.append(memory)

	return results

## ============================================================================
## SEMANTIC MEMORY TIER
## ============================================================================

## Learn a semantic fact
func learn_semantic(character_id: String, fact: String, confidence: float = 1.0) -> void:
	if not _semantic_memory.has(character_id):
		_semantic_memory[character_id] = {}

	# Use lowercase for case-insensitive lookup
	var fact_key = fact.to_lower()

	# Update confidence if fact already exists (or add new)
	var existing_confidence = _semantic_memory[character_id].get(fact_key, 0.0)
	# Bayesian update: combine confidences
	var new_confidence = (existing_confidence + confidence) / 2.0 if existing_confidence > 0 else confidence

	_semantic_memory[character_id][fact_key] = {
		"fact": fact,
		"confidence": new_confidence,
		"timestamp": Time.get_unix_time_from_system(),
		"source": "direct"  # Can be: direct, episodic, inference
	}

## Query semantic memory
func query_semantic(character_id: String, query: String, threshold: float = 0.5) -> Array:
	if not _semantic_memory.has(character_id):
		return []

	var results = []
	var semantics = _semantic_memory[character_id]
	var query_lower = query.to_lower()

	for fact_key in semantics.keys():
		var entry = semantics[fact_key]

		if entry["confidence"] < threshold:
			continue

		# Exact match
		if fact_key == query_lower:
			results.append(entry)
		# Contains match
		elif fact_key.contains(query_lower) or query_lower.contains(fact_key):
			results.append(entry)

	# Sort by confidence
	results.sort_custom(func(a, b): return a["confidence"] > b["confidence"])

	return results

## Relate two concepts (semantic network)
func relate_concepts(character_id: String, concept_a: String, concept_b: String, strength: float = 0.5) -> void:
	if not _semantic_memory.has(character_id):
		_semantic_memory[character_id] = {}

	var relations_key = "__relations"
	if not _semantic_memory[character_id].has(relations_key):
		_semantic_memory[character_id][relations_key] = {}

	var relations = _semantic_memory[character_id][relations_key]
	var relation_key = concept_a.to_lower() + " <-> " + concept_b.to_lower()

	# Update relation strength
	var existing_strength = relations.get(relation_key, 0.0)
	var new_strength = (existing_strength + strength) / 2.0

	relations[relation_key] = {
		"concept_a": concept_a,
		"concept_b": concept_b,
		"strength": new_strength,
		"timestamp": Time.get_unix_time_from_system()
	}

## Get related concepts
func get_related_concepts(character_id: String, concept: String) -> Array:
	if not _semantic_memory.has(character_id):
		return []

	var relations = _semantic_memory[character_id].get("__relations", {})
	var related = []
	var concept_lower = concept.to_lower()

	for relation_key in relations.keys():
		var relation = relations[relation_key]
		if relation["concept_a"].to_lower() == concept_lower:
			related.append({
				"concept": relation["concept_b"],
				"strength": relation["strength"]
			})
		elif relation["concept_b"].to_lower() == concept_lower:
			related.append({
				"concept": relation["concept_a"],
				"strength": relation["strength"]
			})

	# Sort by strength
	related.sort_custom(func(a, b): return a["strength"] > b["strength"])

	return related

## ============================================================================
## PROCEDURAL MEMORY TIER
## ============================================================================

## Learn or practice a skill
func learn_skill(character_id: String, skill_name: String, proficiency: float = 0.0) -> void:
	if not _procedural_memory.has(character_id):
		_procedural_memory[character_id] = {}

	var skills = _procedural_memory[character_id]
	var skill_key = skill_name.to_lower()

	# Update proficiency with diminishing returns (learning curve)
	var existing_proficiency = skills.get(skill_key, 0.0)
	var new_proficiency = existing_proficiency + (proficiency * (1.0 - existing_proficiency))

	skills[skill_key] = {
		"skill": skill_name,
		"proficiency": clamp(new_proficiency, 0.0, 1.0),
		"practice_count": skills.get(skill_key, {}).get("practice_count", 0) + 1,
		"last_practiced": Time.get_unix_time_from_system()
	}

## Get skill proficiency level
func get_skill_level(character_id: String, skill_name: String) -> float:
	if _procedural_memory.has(character_id):
		var skill_key = skill_name.to_lower()
		var skills = _procedural_memory[character_id]
		if skills.has(skill_key):
			return skills[skill_key]["proficiency"]
	return 0.0

## Practice a skill (increase proficiency gradually)
func practice_skill(character_id: String, skill_name: String, amount: float = 0.01) -> void:
	var current_level = get_skill_level(character_id, skill_name)
	learn_skill(character_id, skill_name, amount)

## Get all skills for a character
func get_all_skills(character_id: String) -> Dictionary:
	if _procedural_memory.has(character_id):
		var skills = {}
		for skill_key in _procedural_memory[character_id].keys():
			if skill_key != "__conditions":  # Skip internal metadata
				skills[skill_key] = _procedural_memory[character_id][skill_key]
		return skills
	return {}

## ============================================================================
## REFLECTION MEMORY TIER
## ============================================================================

## Record a reflection (meta-cognitive thought)
func record_reflection(character_id: String, reflection: String, reflection_type: String = "general") -> void:
	if not _reflection_memory.has(character_id):
		_reflection_memory[character_id] = []

	var reflection_entry = {
		"timestamp": Time.get_unix_time_from_system(),
		"datetime": Time.get_datetime_string_from_system(),
		"reflection": reflection,
		"type": reflection_type,  # general, learning, mistake, insight
		"processed": false
	}

	_reflection_memory[character_id].append(reflection_entry)

## Get learning patterns from reflections
func get_learning_patterns(character_id: String) -> Dictionary:
	if not _reflection_memory.has(character_id):
		return {}

	var reflections = _reflection_memory[character_id]
	var patterns = {
		"strengths": [],
		"weaknesses": [],
		"interests": [],
		"learning_style": ""
	}

	for reflection in reflections:
		var text = reflection["reflection"].to_lower()
		var type = reflection["type"]

		match type:
			"strength":
				if not patterns["strengths"].has(reflection["reflection"]):
					patterns["strengths"].append(reflection["reflection"])
			"weakness":
				if not patterns["weaknesses"].has(reflection["reflection"]):
					patterns["weaknesses"].append(reflection["reflection"])
			"interest":
				if not patterns["interests"].has(reflection["reflection"]):
					patterns["interests"].append(reflection["reflection"])

	return patterns

## Get recent reflections
func get_recent_reflections(character_id: String, limit: int = 10) -> Array:
	if not _reflection_memory.has(character_id):
		return []

	var reflections = _reflection_memory[character_id]
	reflections.reverse()  # Get most recent first

	if reflections.size() > limit:
		reflections = reflections.slice(0, limit)

	return reflections

## ============================================================================
## IDENTITY MEMORY TIER
## ============================================================================

## Set an identity trait (core self-concept)
func set_identity_trait(character_id: String, trait: String, value: Variant) -> void:
	if not _identity_memory.has(character_id):
		_identity_memory[character_id] = {}

	_identity_memory[character_id][trait] = {
		"value": value,
		"timestamp": Time.get_unix_time_from_system(),
		"stability": 1.0  # How stable this trait is (0-1)
	}

## Get identity for a character
func get_identity(character_id: String) -> Dictionary:
	if _identity_memory.has(character_id):
		var identity = {}
		for trait in _identity_memory[character_id].keys():
			identity[trait] = _identity_memory[character_id][trait]["value"]
		return identity
	return {}

## Evolve identity based on experience
func evolve_identity(character_id: String, experience: Dictionary) -> void:
	if not _identity_memory.has(character_id):
		_identity_memory[character_id] = {}

	var emotions = experience.get("emotions", [])
	var importance = experience.get("importance", 0)

	# Only important experiences affect identity
	if importance < 4:
		return

	# Update traits based on emotional responses
	for emotion in emotions:
		match emotion:
			"proud":
				# Reinforce positive self-concept
				var confidence = _identity_memory[character_id].get("confidence", {})
				confidence["value"] = confidence.get("value", 0.5) + 0.05
				set_identity_trait(character_id, "confidence", confidence["value"])
			"ashamed":
				var humility = _identity_memory[character_id].get("humility", {})
				humility["value"] = humility.get("value", 0.5) + 0.05
				set_identity_trait(character_id, "humility", humility["value"])

## Get core personality traits
func get_personality(character_id: String) -> Dictionary:
	var identity = get_identity(character_id)

	# Big Five personality traits
	var personality = {
		"openness": identity.get("openness", 0.5),
		"conscientiousness": identity.get("conscientiousness", 0.5),
		"extraversion": identity.get("extraversion", 0.5),
		"agreeableness": identity.get("agreeableness", 0.5),
		"neuroticism": identity.get("neuroticism", 0.5)
	}

	return personality

## ============================================================================
## CROSS-TIER OPERATIONS
## ============================================================================

## Consolidate memory from one tier to another
func consolidate(character_id: String, from_tier: String, to_tier: String = "") -> void:
	match from_tier:
		"working":
			# Consolidate all working memory to episodic
			clear_working(character_id)
		"episodic":
			# Consolidate important episodic memories to semantic
			_consolidate_episodic_to_semantic(character_id)
		"semantic":
			# Semantic to procedural (skill formation)
			_consolidate_semantic_to_procedural(character_id)
		"procedural":
			# Procedural to reflection (pattern recognition)
			_consolidate_procedural_to_reflection(character_id)

	memory_consolidated.emit(character_id, from_tier, to_tier)

## Search across all memory tiers
func query_all(character_id: String, query: String) -> Dictionary:
	var results = {
		"working": [],
		"episodic": [],
		"semantic": [],
		"procedural": [],
		"reflection": [],
		"identity": {}
	}

	# Search working memory
	var working = get_all_working(character_id)
	for key in working.keys():
		if key.to_lower().contains(query.to_lower()):
			results["working"].append({"key": key, "value": working[key]["value"]})

	# Search episodic memory
	results["episodic"] = search_episodic(character_id, [query])

	# Search semantic memory
	results["semantic"] = query_semantic(character_id, query)

	# Search procedural memory (skills)
	var skills = get_all_skills(character_id)
	for skill_key in skills.keys():
		if skill_key.to_lower().contains(query.to_lower()):
			results["procedural"].append(skills[skill_key])

	# Identity doesn't really have "search" - return all
	results["identity"] = get_identity(character_id)

	return results

## Get a summary of all memory for a character
func get_summary(character_id: String) -> Dictionary:
	return {
		"character_id": character_id,
		"working": {
			"items": get_all_working(character_id).size(),
			"focus": get_focus(character_id)
		},
		"episodic": {
			"total_count": _episodic_memory.get(character_id, []).size(),
			"recent_count": get_recent_episodic(character_id, 24).size(),
			"important_count": get_episodic_by_importance(character_id, 4).size()
		},
		"semantic": {
			"fact_count": _semantic_memory.get(character_id, {}).size() - 1 if _semantic_memory.has(character_id) else 0  # -1 for __relations
		},
		"procedural": {
			"skill_count": get_all_skills(character_id).size()
		},
		"reflection": {
			"reflection_count": _reflection_memory.get(character_id, []).size(),
			"patterns": get_learning_patterns(character_id)
		},
		"identity": get_identity(character_id)
	}

## Format memories for AI prompt (compatible with Microverse)
func format_for_prompt(character_id: String, max_memories: int = 20) -> String:
	var prompt_parts = []

	# Add working memory focus
	var focus = get_focus(character_id)
	if not focus.is_empty():
		prompt_parts.append("Current focus: " + str(focus["value"]))

	# Add recent episodic memories
	var recent = get_recent_episodic(character_id, 24)
	if not recent.is_empty():
		prompt_parts.append("\nRecent experiences:")
		for i in range(min(5, recent.size())):
			var memory = recent[i]
			prompt_parts.append("- " + memory["event"])

	# Add semantic facts
	if _semantic_memory.has(character_id):
		var facts = _semantic_memory[character_id]
		var fact_list = []
		for fact_key in facts.keys():
			if not fact_key.begins_with("__"):
				fact_list.append(facts[fact_key]["fact"])

		if not fact_list.is_empty():
			prompt_parts.append("\nKnown facts:")
			for fact in fact_list.slice(0, 10):
				prompt_parts.append("- " + str(fact))

	# Add personality
	var personality = get_personality(character_id)
	prompt_parts.append("\nPersonality:")
	for trait in personality.keys():
		prompt_parts.append("- %s: %.2f" % [trait, personality[trait]])

	return "\n".join(prompt_parts)

## ============================================================================
## CONSOLIDATION SYSTEM
## ============================================================================

func _ready() -> void:
	# Find Microverse's MemoryManager
	_microverse_memory_manager = get_node_or_null("/root/MemoryManager")

	# Set up consolidation timer
	_consolidation_timer = Timer.new()
	_consolidation_timer.wait_time = _consolidation_interval
	_consolidation_timer.timeout.connect(_on_consolidation_tick)
	add_child(_conssolidation_timer)
	_consolidation_timer.start()

func _on_consolidation_tick() -> void:
	# Consolidate for all characters with working memory
	for character_id in _working_memory.keys():
		# Find stale working memory items
		var working = _working_memory[character_id]
		var current_time = Time.get_unix_time_from_system()

		for key in working.keys():
			var entry = working[key]
			var age = current_time - entry["timestamp"]

			# Move to episodic if stale (>30 seconds)
			if age > 30:
				_consolidate_working_to_episodic(character_id, key, entry["value"])

func _consolidate_working_to_episodic(character_id: String, key: String, value: Variant) -> void:
	var event = {
		"event": "Remembered: %s = %s" % [key, str(value)],
		"context": {"from_working_memory": true},
		"importance": 2  # Default importance for working memory
	}

	consolidate_episodic(character_id, event)
	_working_memory[character_id].erase(key)

func _consolidate_episodic_to_semantic(character_id: String) -> void:
	if not _episodic_memory.has(character_id):
		return

	var memories = _episodic_memory[character_id]

	for memory in memories:
		if memory["consolidated_to_semantic"]:
			continue

		if memory["importance"] >= 5:  # Only critical memories
			# Extract facts from the event
			var fact = memory["event"]
			learn_semantic(character_id, fact, memory["importance"] / 10.0)
			memory["consolidated_to_semantic"] = true

func _consolidate_semantic_to_procedural(character_id: String) -> void:
	# When semantic knowledge becomes practiced enough, it becomes procedural
	# This is a placeholder for the implementation
	pass

func _consolidate_procedural_to_reflection(character_id: String) -> void:
	# Highly practiced skills can trigger reflections about expertise
	# This is a placeholder for the implementation
	pass

func _schedule_semantic_consolidation(character_id: String, memory: Dictionary) -> void:
	# Schedule consolidation after a delay
	await get_tree().create_timer(5.0).timeout
	_consolidate_episodic_to_semantic(character_id)

## ============================================================================
## MICROVERSE COMPATIBILITY
## ============================================================================

## Format memory for Microverse's MemoryManager
func format_for_microverse(character: Node) -> String:
	var character_id = character.name
	var summary = get_summary(character_id)

	var prompt = "\n\n=== SuperInstance Memory ===\n"

	# Working memory
	var focus = summary["working"]["focus"]
	if not focus.is_empty():
		prompt += "\nCurrent Focus: " + str(focus["value"])

	# Recent episodic
	if summary["episodic"]["recent_count"] > 0:
		prompt += "\n\nRecent Experiences:"
		var recent = get_recent_episodic(character_id, 24)
		for i in range(min(3, recent.size())):
			prompt += "\n- " + recent[i]["event"]

	return prompt

## Sync working memory to Microverse
func _sync_to_microverse_working(character_id: String, key: String, value: Variant) -> void:
	if _microverse_memory_manager == null:
		return

	# Microverse stores memory differently, so we adapt
	var memory_content = "Working: %s = %s" % [key, str(value)]
	# Microverse's MemoryManager uses character nodes directly
	# We'll need to find the character node by name
	# This is a simplified version

## Sync episodic memory to Microverse
func _sync_to_microverse_episodic(character_id: String, memory: Dictionary) -> void:
	if _microverse_memory_manager == null:
		return

	var memory_content = "Episodic: " + memory["event"]
	var importance = memory["importance"]
	# Convert to Microverse format and store

## ============================================================================
## INTERNAL UTILITIES
## ============================================================================

func _find_lru_working_key(character_id: String) -> String:
	if not _working_memory.has(character_id):
		return ""

	var working = _working_memory[character_id]
	var lru_key = ""
	var lru_time = INF

	for key in working.keys():
		var timestamp = working[key]["timestamp"]
		if timestamp < lru_time:
			lru_time = timestamp
			lru_key = key

	return lru_key
