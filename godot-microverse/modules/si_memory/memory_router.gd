extends Node

## SuperInstance Memory Router
##
## Routes memory operations to the appropriate tier in the 6-tier
## hierarchical memory system. Acts as the main entry point for
## memory operations across the SuperInstance ecosystem.
##
## Memory Tiers:
## 1. Working - Current task context (seconds)
## 2. Episodic - Personal experiences (persistent)
## 3. Semantic - General knowledge (persistent)
## 4. Procedural - Skills and habits (persistent)
## 5. Reflection - Meta-cognition (persistent)
## 6. Identity - Core self-concept (persistent)

## Signal emitted when memory is stored
signal memory_stored(character_id: String, tier: String, key: String)

## Signal emitted when memory is retrieved
signal memory_retrieved(character_id: String, tier: String, key: String, value: Variant)

## Signal emitted when memory is consolidated
signal memory_consolidated(character_id: String, from_tier: String, to_tier: String)

## Tier instances
var _working_tier: WorkingMemoryTier = null
var _episodic_tier: EpisodicMemoryTier = null
var _semantic_tier: SemanticMemoryTier = null
var _procedural_tier: ProceduralMemoryTier = null
var _reflection_tier: ReflectionMemoryTier = null
var _identity_tier: IdentityMemoryTier = null

## Consolidation timer
var _consolidation_timer: Timer = null
var _consolidation_interval: float = 30.0

## Character registry
var _characters: Dictionary = {}

## ============================================================================
## INITIALIZATION
## ============================================================================

func _ready() -> void:
	# Initialize all tiers
	_working_tier = WorkingMemoryTier.new()
	add_child(_working_tier)

	_episodic_tier = EpisodicMemoryTier.new()
	add_child(_episodic_tier)

	_semantic_tier = SemanticMemoryTier.new()
	add_child(_semantic_tier)

	_procedural_tier = ProceduralMemoryTier.new()
	add_child(_procedural_tier)

	_reflection_tier = ReflectionMemoryTier.new()
	add_child(_reflection_tier)

	_identity_tier = IdentityMemoryTier.new()
	add_child(_identity_tier)

	# Set up consolidation timer
	_consolidation_timer = Timer.new()
	_consolidation_timer.wait_time = _consolidation_interval
	_consolidation_timer.timeout.connect(_on_consolidation_tick)
	add_child(_consolidation_timer)
	_consolidation_timer.start()

## ============================================================================
## WORKING MEMORY API
## ============================================================================

## Store in working memory
func store_working(character_id: String, key: String, value: Variant) -> void:
	_ensure_character(character_id)
	_working_tier.store(character_id, key, value)
	memory_stored.emit(character_id, "working", key)

## Get from working memory
func get_working(character_id: String, key: String) -> Variant:
	return _working_tier.get(character_id, key)

## Get all working memory
func get_all_working(character_id: String) -> Dictionary:
	return _working_tier.get_all(character_id)

## Clear working memory
func clear_working(character_id: String) -> void:
	_working_tier.clear(character_id)

## Get current focus
func get_focus(character_id: String) -> Dictionary:
	return _working_tier.get_focus(character_id)

## ============================================================================
## EPISODIC MEMORY API
## ============================================================================

## Record an episodic memory
func record_episodic(character_id: String, event: Dictionary) -> void:
	_ensure_character(character_id)
	_episodic_tier.record(character_id, event)
	memory_stored.emit(character_id, "episodic", event.get("event", ""))

## Get recent episodic memories
func get_recent_episodic(character_id: String, hours: int = 24) -> Array:
	return _episodic_tier.get_recent(character_id, hours)

## Search episodic memory
func search_episodic(character_id: String, keywords: Array) -> Array:
	return _episodic_tier.search(character_id, keywords)

## Get episodic by importance
func get_episodic_by_importance(character_id: String, min_importance: int = 3) -> Array:
	return _episodic_tier.get_by_importance(character_id, min_importance)

## ============================================================================
## SEMANTIC MEMORY API
## ============================================================================

## Learn a semantic fact
func learn_semantic(character_id: String, fact: String, confidence: float = 1.0) -> void:
	_ensure_character(character_id)
	_semantic_tier.learn(character_id, fact, confidence)
	memory_stored.emit(character_id, "semantic", fact)

## Query semantic memory
func query_semantic(character_id: String, query: String, threshold: float = 0.5) -> Array:
	return _semantic_tier.query(character_id, query, threshold)

## Relate two concepts
func relate_concepts(character_id: String, concept_a: String, concept_b: String, strength: float = 0.5) -> void:
	_semantic_tier.relate(character_id, concept_a, concept_b, strength)

## Get related concepts
func get_related_concepts(character_id: String, concept: String) -> Array:
	return _semantic_tier.get_related(character_id, concept)

## ============================================================================
## PROCEDURAL MEMORY API
## ============================================================================

## Learn or practice a skill
func learn_skill(character_id: String, skill_name: String, proficiency: float = 0.0) -> void:
	_ensure_character(character_id)
	_procedural_tier.learn(character_id, skill_name, proficiency)
	memory_stored.emit(character_id, "procedural", skill_name)

## Get skill level
func get_skill_level(character_id: String, skill_name: String) -> float:
	return _procedural_tier.get_level(character_id, skill_name)

## Practice a skill
func practice_skill(character_id: String, skill_name: String, amount: float = 0.01) -> void:
	_procedural_tier.practice(character_id, skill_name, amount)

## Get all skills
func get_all_skills(character_id: String) -> Dictionary:
	return _procedural_tier.get_all(character_id)

## ============================================================================
## REFLECTION MEMORY API
## ============================================================================

## Record a reflection
func record_reflection(character_id: String, reflection: String, reflection_type: String = "general") -> void:
	_reflection_tier.record(character_id, reflection, reflection_type)
	memory_stored.emit(character_id, "reflection", reflection_type)

## Get learning patterns
func get_learning_patterns(character_id: String) -> Dictionary:
	return _reflection_tier.get_patterns(character_id)

## Get recent reflections
func get_recent_reflections(character_id: String, limit: int = 10) -> Array:
	return _reflection_tier.get_recent(character_id, limit)

## ============================================================================
## IDENTITY MEMORY API
## ============================================================================

## Set identity trait
func set_identity_trait(character_id: String, trait: String, value: Variant) -> void:
	_ensure_character(character_id)
	_identity_tier.set_trait(character_id, trait, value)
	memory_stored.emit(character_id, "identity", trait)

## Get identity
func get_identity(character_id: String) -> Dictionary:
	return _identity_tier.get(character_id)

## Evolve identity
func evolve_identity(character_id: String, experience: Dictionary) -> void:
	_identity_tier.evolve(character_id, experience)

## Get personality
func get_personality(character_id: String) -> Dictionary:
	return _identity_tier.get_personality(character_id)

## ============================================================================
## CROSS-TIER OPERATIONS
## ============================================================================

## Consolidate memory from one tier to another
func consolidate(character_id: String, from_tier: String, to_tier: String = "") -> void:
	match from_tier:
		"working":
			_consolidate_working(character_id)
		"episodic":
			_consolidate_episodic(character_id)
		"semantic":
			_consolidate_semantic(character_id)
		"procedural":
			_consolidate_procedural(character_id)

## Search all tiers
func query_all(character_id: String, query: String) -> Dictionary:
	return {
		"working": _working_tier.search(character_id, query),
		"episodic": _episodic_tier.search(character_id, [query]),
		"semantic": _semantic_tier.query(character_id, query),
		"procedural": _procedural_tier.search(character_id, query),
		"identity": _identity_tier.get(character_id)
	}

## Get memory summary
func get_summary(character_id: String) -> Dictionary:
	return {
		"character_id": character_id,
		"working": {
			"items": _working_tier.get_all(character_id).size(),
			"focus": _working_tier.get_focus(character_id)
		},
		"episodic": {
			"total_count": _episodic_tier.count(character_id),
			"recent_count": _episodic_tier.get_recent(character_id, 24).size(),
			"important_count": _episodic_tier.get_by_importance(character_id, 4).size()
		},
		"semantic": {
			"fact_count": _semantic_tier.count(character_id)
		},
		"procedural": {
			"skill_count": _procedural_tier.get_all(character_id).size()
		},
		"reflection": {
			"reflection_count": _reflection_tier.count(character_id),
			"patterns": _reflection_tier.get_patterns(character_id)
		},
		"identity": _identity_tier.get(character_id)
	}

## Format for AI prompt
func format_for_prompt(character_id: String, max_memories: int = 20) -> String:
	var parts = []

	# Working memory focus
	var focus = _working_tier.get_focus(character_id)
	if not focus.is_empty():
		parts.append("Current focus: " + str(focus.get("value", "")))

	# Recent episodic
	var recent = _episodic_tier.get_recent(character_id, 24)
	if not recent.is_empty():
		parts.append("\nRecent experiences:")
		for i in range(min(5, recent.size())):
			parts.append("- " + recent[i]["event"])

	# Semantic facts
	var facts = _semantic_tier.get_all(character_id)
	if not facts.is_empty():
		parts.append("\nKnown facts:")
		for fact in facts.keys().slice(0, 10):
			parts.append("- " + fact)

	return "\n".join(parts)

## ============================================================================
## CONSOLIDATION SYSTEM
## ============================================================================

func _on_consolidation_tick() -> void:
	for character_id in _characters.keys():
		_consolidate_working(character_id)

func _consolidate_working(character_id: String) -> void:
	var working = _working_tier.get_all(character_id)
	var current_time = Time.get_unix_time_from_system()

	for key in working.keys():
		var entry = working[key]
		var age = current_time - entry.get("timestamp", 0)

		if age > 30:  # 30 seconds threshold
			var event = {
				"event": "Remembered: %s = %s" % [key, str(entry.get("value", ""))],
				"context": {"from_working": true},
				"importance": 2
			}
			_episodic_tier.record(character_id, event)
			_working_tier.remove(character_id, key)
			memory_consolidated.emit(character_id, "working", "episodic")

func _consolidate_episodic(character_id: String) -> void:
	var memories = _episodic_tier.get_by_importance(character_id, 5)

	for memory in memories:
		if memory.get("consolidated", false):
			continue

		var fact = memory["event"]
		_semantic_tier.learn(character_id, fact, memory["importance"] / 10.0)
		memory["consolidated"] = true
		memory_consolidated.emit(character_id, "episodic", "semantic")

func _consolidate_semantic(character_id: String) -> void:
	# Frequently accessed facts become procedural skills
	pass

func _consolidate_procedural(character_id: String) -> void:
	# High proficiency skills trigger reflections
	pass

## ============================================================================
## INTERNAL UTILITIES
## ============================================================================

func _ensure_character(character_id: String) -> void:
	if not _characters.has(character_id):
		_characters[character_id] = {
			"created_at": Time.get_unix_time_from_system(),
			"last_access": Time.get_unix_time_from_system()
		}

## ============================================================================
## MEMORY TIER CLASSES
## ============================================================================

## Base memory tier class
class MemoryTier extends RefCounted:
	var _storage: Dictionary = {}

	func store(character_id: String, key: String, value: Variant) -> void:
		if not _storage.has(character_id):
			_storage[character_id] = {}
		_storage[character_id][key] = value

	func get(character_id: String, key: String) -> Variant:
		if _storage.has(character_id):
			return _storage[character_id].get(key)
		return null

	func get_all(character_id: String) -> Dictionary:
		return _storage.get(character_id, {})

	func has(character_id: String) -> bool:
		return _storage.has(character_id)

	func count(character_id: String) -> int:
		if _storage.has(character_id):
			return _storage[character_id].size()
		return 0

## Working memory tier
class WorkingMemoryTier extends MemoryTier:
	var _capacity: int = 7

	func store(character_id: String, key: String, value: Variant) -> void:
		if not _storage.has(character_id):
			_storage[character_id] = {}

		var working = _storage[character_id]

		if working.size() >= _capacity and not working.has(key):
			# Evict least recently used
			var lru_key = _find_lru(working)
			if not lru_key.is_empty():
				working.erase(lru_key)

		working[key] = {
			"value": value,
			"timestamp": Time.get_unix_time_from_system(),
			"access_count": 0
		}

	func get(character_id: String, key: String) -> Variant:
		if _storage.has(character_id):
			var working = _storage[character_id]
			if working.has(key):
				var entry = working[key]
				entry["timestamp"] = Time.get_unix_time_from_system()
				entry["access_count"] = entry.get("access_count", 0) + 1
				return entry["value"]
		return null

	func get_focus(character_id: String) -> Dictionary:
		if not _storage.has(character_id):
			return {}

		var working = _storage[character_id]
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

	func clear(character_id: String) -> void:
		_storage.erase(character_id)

	func remove(character_id: String, key: String) -> void:
		if _storage.has(character_id):
			_storage[character_id].erase(key)

	func search(character_id: String, query: String) -> Array:
		var results = []
		if _storage.has(character_id):
			var working = _storage[character_id]
			for key in working.keys():
				if key.to_lower().contains(query.to_lower()):
					results.append({"key": key, "value": working[key]["value"]})
		return results

	func _find_lru(working: Dictionary) -> String:
		var lru_key = ""
		var lru_time = INF

		for key in working.keys():
			var timestamp = working[key].get("timestamp", INF)
			if timestamp < lru_time:
				lru_time = timestamp
				lru_key = key

		return lru_key

## Episodic memory tier
class EpisodicMemoryTier extends MemoryTier:
	func record(character_id: String, event: Dictionary) -> void:
		if not _storage.has(character_id):
			_storage[character_id] = []

		var memory = event.duplicate()
		memory["timestamp"] = Time.get_unix_time_from_system()
		memory["datetime"] = Time.get_datetime_string_from_system()
		memory["consolidated"] = false

		_storage[character_id].append(memory)

	func get_recent(character_id: String, hours: int = 24) -> Array:
		if not _storage.has(character_id):
			return []

		var memories = _storage[character_id]
		var recent = []
		var cutoff = Time.get_unix_time_from_system() - (hours * 3600)

		for memory in memories:
			if memory["timestamp"] >= cutoff:
				recent.append(memory)

		return recent

	func get_by_importance(character_id: String, min_importance: int = 3) -> Array:
		if not _storage.has(character_id):
			return []

		var memories = _storage[character_id]
		var results = []

		for memory in memories:
			if memory.get("importance", 0) >= min_importance:
				results.append(memory)

		return results

	func search(character_id: String, keywords: Array) -> Array:
		if not _storage.has(character_id):
			return []

		var memories = _storage[character_id]
		var results = []

		for memory in memories:
			var event_text = memory.get("event", "").to_lower()
			for keyword in keywords:
				if event_text.contains(keyword.to_lower()):
					results.append(memory)
					break

		return results

	func count(character_id: String) -> int:
		if _storage.has(character_id):
			return _storage[character_id].size()
		return 0

## Semantic memory tier
class SemanticMemoryTier extends MemoryTier:
	var _relations: Dictionary = {}

	func learn(character_id: String, fact: String, confidence: float = 1.0) -> void:
		if not _storage.has(character_id):
			_storage[character_id] = {}

		var fact_key = fact.to_lower()
		var existing = _storage[character_id].get(fact_key, {})
		var existing_conf = existing.get("confidence", 0.0)

		_storage[character_id][fact_key] = {
			"fact": fact,
			"confidence": (existing_conf + confidence) / 2.0 if existing_conf > 0 else confidence,
			"timestamp": Time.get_unix_time_from_system()
		}

	func query(character_id: String, query: String, threshold: float = 0.5) -> Array:
		if not _storage.has(character_id):
			return []

		var facts = _storage[character_id]
		var results = []
		var query_lower = query.to_lower()

		for fact_key in facts.keys():
			var entry = facts[fact_key]
			if entry["confidence"] < threshold:
				continue

			if fact_key.contains(query_lower) or query_lower.contains(fact_key):
				results.append(entry)

		results.sort_custom(func(a, b): return a["confidence"] > b["confidence"])
		return results

	func relate(character_id: String, concept_a: String, concept_b: String, strength: float = 0.5) -> void:
		if not _relations.has(character_id):
			_relations[character_id] = {}

		var relations = _relations[character_id]
		var key = concept_a.to_lower() + " <-> " + concept_b.to_lower()

		var existing = relations.get(key, {})
		var existing_strength = existing.get("strength", 0.0)

		relations[key] = {
			"concept_a": concept_a,
			"concept_b": concept_b,
			"strength": (existing_strength + strength) / 2.0,
			"timestamp": Time.get_unix_time_from_system()
		}

	func get_related(character_id: String, concept: String) -> Array:
		if not _relations.has(character_id):
			return []

		var relations = _relations[character_id]
		var related = []
		var concept_lower = concept.to_lower()

		for key in relations.keys():
			var relation = relations[key]
			if relation["concept_a"].to_lower() == concept_lower:
				related.append({"concept": relation["concept_b"], "strength": relation["strength"]})
			elif relation["concept_b"].to_lower() == concept_lower:
				related.append({"concept": relation["concept_a"], "strength": relation["strength"]})

		related.sort_custom(func(a, b): return a["strength"] > b["strength"])
		return related

	func count(character_id: String) -> int:
		if _storage.has(character_id):
			return _storage[character_id].size()
		return 0

	func get_all(character_id: String) -> Dictionary:
		return _storage.get(character_id, {})

## Procedural memory tier
class ProceduralMemoryTier extends MemoryTier:
	func learn(character_id: String, skill_name: String, proficiency: float = 0.0) -> void:
		if not _storage.has(character_id):
			_storage[character_id] = {}

		var skills = _storage[character_id]
		var skill_key = skill_name.to_lower()

		var existing = skills.get(skill_key, {})
		var existing_prof = existing.get("proficiency", 0.0)

		skills[skill_key] = {
			"skill": skill_name,
			"proficiency": clamp(existing_prof + proficiency * (1.0 - existing_prof), 0.0, 1.0),
			"practice_count": existing.get("practice_count", 0) + 1,
			"last_practiced": Time.get_unix_time_from_system()
		}

	func get_level(character_id: String, skill_name: String) -> float:
		if _storage.has(character_id):
			var skill_key = skill_name.to_lower()
			var skills = _storage[character_id]
			if skills.has(skill_key):
				return skills[skill_key]["proficiency"]
		return 0.0

	func practice(character_id: String, skill_name: String, amount: float = 0.01) -> void:
		var current = get_level(character_id, skill_name)
		learn(character_id, skill_name, amount)

	func get_all(character_id: String) -> Dictionary:
		return _storage.get(character_id, {})

	func search(character_id: String, query: String) -> Array:
		var results = []
		if _storage.has(character_id):
			var skills = _storage[character_id]
			for skill_key in skills.keys():
				if skill_key.to_lower().contains(query.to_lower()):
					results.append(skills[skill_key])
		return results

## Reflection memory tier
class ReflectionMemoryTier extends MemoryTier:
	func record(character_id: String, reflection: String, reflection_type: String = "general") -> void:
		if not _storage.has(character_id):
			_storage[character_id] = []

		_storage[character_id].append({
			"timestamp": Time.get_unix_time_from_system(),
			"datetime": Time.get_datetime_string_from_system(),
			"reflection": reflection,
			"type": reflection_type,
			"processed": false
		})

	func get_recent(character_id: String, limit: int = 10) -> Array:
		if not _storage.has(character_id):
			return []

		var reflections = _storage[character_id].duplicate()
		reflections.reverse()

		if reflections.size() > limit:
			reflections = reflections.slice(0, limit)

		return reflections

	func get_patterns(character_id: String) -> Dictionary:
		if not _storage.has(character_id):
			return {}

		var reflections = _storage[character_id]
		var patterns = {
			"strengths": [],
			"weaknesses": [],
			"interests": []
		}

		for reflection in reflections:
			var type = reflection.get("type", "general")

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

	func count(character_id: String) -> int:
		if _storage.has(character_id):
			return _storage[character_id].size()
		return 0

## Identity memory tier
class IdentityMemoryTier extends MemoryTier:
	func set_trait(character_id: String, trait: String, value: Variant) -> void:
		if not _storage.has(character_id):
			_storage[character_id] = {}

		_storage[character_id][trait] = {
			"value": value,
			"timestamp": Time.get_unix_time_from_system(),
			"stability": 1.0
		}

	func get(character_id: String) -> Dictionary:
		if _storage.has(character_id):
			var identity = {}
			for trait in _storage[character_id].keys():
				identity[trait] = _storage[character_id][trait]["value"]
			return identity
		return {}

	func get_personality(character_id: String) -> Dictionary:
		var identity = get(character_id)

		return {
			"openness": identity.get("openness", 0.5),
			"conscientiousness": identity.get("conscientiousness", 0.5),
			"extraversion": identity.get("extraversion", 0.5),
			"agreeableness": identity.get("agreeableness", 0.5),
			"neuroticism": identity.get("neuroticism", 0.5)
		}

	func evolve(character_id: String, experience: Dictionary) -> void:
		if not _storage.has(character_id):
			_storage[character_id] = {}

		var emotions = experience.get("emotions", [])
		var importance = experience.get("importance", 0)

		if importance < 4:
			return

		for emotion in emotions:
			match emotion:
				"proud":
					var conf = _storage[character_id].get("confidence", {"value": 0.5})
					conf["value"] = clamp(conf["value"] + 0.05, 0.0, 1.0)
					set_trait(character_id, "confidence", conf["value"])
				"ashamed":
					var hum = _storage[character_id].get("humility", {"value": 0.5})
					hum["value"] = clamp(hum["value"] + 0.05, 0.0, 1.0)
					set_trait(character_id, "humility", hum["value"])
