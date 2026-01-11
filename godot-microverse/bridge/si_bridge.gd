extends Node

## SuperInstance Bridge - Main Integration Singleton
##
## This singleton is the entry point for all SuperInstance integrations
## with the Microverse fork. It provides access to all subsystems including
## the 6-tier memory system, asset streaming, quality scaling, and Theia
## IDE integration.
##
## Usage (from any script):
##   SIBridge.memory_api.store_working(character_id, "goal", "find_key")
##   SIBridge.theia.connect_to_ide()
##   SIBridge.quality_manager.apply_preset(QualityLevel.HIGH)

## Signal emitted when bridge is fully initialized
signal bridge_initialized()

## Signal emitted when backend connection is established
signal backend_connected(url: String)

## Signal emitted when backend connection is lost
signal backend_disconnected()

## Signal emitted when Theia IDE connection is established
signal theia_connected()

## Signal emitted when Theia IDE sends a command
signal theia_command_received(command: Dictionary)

## Signal level has changed
signal quality_changed(new_quality: QualityLevel)

## Character memory event
signal memory_updated(character_id: String, tier: MemoryTier, operation: String)

## Asset loading event
signal asset_loaded(asset_id: String, asset: Node)
signal asset_loading_failed(asset_id: String, error: String)

## Quality level enumeration
enum QualityLevel {
	LOW,      # Integrated GPU, minimal features
	MEDIUM,   # Discrete GPU, standard features
	HIGH,     # GTX/RTX, enhanced features
	ULTRA     # RTX 3080+, maximum quality
}

## Memory tier enumeration
enum MemoryTier {
	WORKING,      # Current task context
	EPISODIC,     # Personal experiences
	SEMANTIC,     # General knowledge
	PROCEDURAL,   # Skills and habits
	REFLECTION,   # Meta-cognition
	IDENTITY      # Core self-concept
}

## Configuration loaded from environment or project settings
var _config: Dictionary = {}

## Backend API client
var _backend_http: HTTPRequest
var _backend_ws: WebSocketPeer

## Theia IDE WebSocket connection
var _theia_ws: WebSocketPeer

## Subsystem references (lazy loaded)
var _memory_adapter: Node = null
var _asset_streamer: Node = null
var _quality_lod: Node = null
var _agent_enhancer: Node = null
var _collaboration_sync: Node = null
var _model_router: Node = null

## Initialization state
var _is_initialized: bool = false
var _is_backend_connected: bool = false
var _is_theia_connected: bool = false

## Heartbeat for connection monitoring
var _heartbeat_timer: Timer = null

## ============================================================================
## PUBLIC API - Configuration
## ============================================================================

## Get configuration value with optional default
func get_config(key: String, default_value: Variant = null) -> Variant:
	if _config.has(key):
		return _config[key]
	return default_value

## Load configuration from environment variables and project settings
func _load_configuration() -> void:
	# Backend configuration
	_config["backend_url"] = OS.get_environment("SUPERINSTANCE_BACKEND_URL")
	if _config["backend_url"].is_empty():
		_config["backend_url"] = "https://api.superinstance.ai"

	_config["backend_ws_url"] = OS.get_environment("SUPERINSTANCE_WS_URL")
	if _config["backend_ws_url"].is_empty():
		_config["backend_ws_url"] = "wss://api.superinstance.ai/ws"

	_config["api_key"] = OS.get_environment("SUPERINSTANCE_API_KEY")

	# Theia configuration
	_config["theia_ws_url"] = OS.get_environment("THEIA_WS_URL")
	if _config["theia_ws_url"].is_empty():
		_config["theia_ws_url"] = "ws://localhost:9000"

	# AI provider keys
	_config["openai_api_key"] = OS.get_environment("OPENAI_API_KEY")
	_config["anthropic_api_key"] = OS.get_environment("ANTHROPIC_API_KEY")
	_config["zhipu_api_key"] = OS.get_environment("ZHIPU_API_KEY")
	_config["deepseek_api_key"] = OS.get_environment("DEEPSEEK_API_KEY")

	# Feature flags
	_config["enable_ace"] = _get_env_bool("ENABLE_ACE", false)
	_config["enable_crdt_sync"] = _get_env_bool("ENABLE_CRDT_SYNC", true)
	_config["enable_quality_scaling"] = _get_env_bool("ENABLE_QUALITY_SCALING", true)
	_config["debug_mode"] = _get_env_bool("DEBUG_MODE", false)

	# Quality settings
	_config["target_fps"] = _get_env_int("TARGET_FPS", 60)
	_config["auto_quality_adjustment"] = _get_env_bool("AUTO_QUALITY_ADJUST", true)

	# Memory settings
	_config["max_working_memory"] = _get_env_int("MAX_WORKING_MEMORY", 7)
	_config["memory_consolidation_interval"] = _get_env_float("MEMORY_CONSOLIDATION_INTERVAL", 30.0)

	# Asset settings
	_config["asset_cache_dir"] = OS.get_environment("ASSET_CACHE_DIR")
	if _config["asset_cache_dir"].is_empty():
		_config["asset_cache_dir"] = "user://assets/cache"

	_config["enable_local_asset_fallback"] = _get_env_bool("ENABLE_LOCAL_ASSET_FALLBACK", true)

	_log_debug("Configuration loaded: %d items" % _config.size())

## ============================================================================
## PUBLIC API - Subsystem Access
## ============================================================================

## Get the memory adapter instance (lazy loaded)
func get_memory_adapter() -> Node:
	if _memory_adapter == null:
		_memory_adapter = _load_or_create_subsystem("memory_adapter", "res://bridge/memory_adapter.gd")
		_memory_adapter.bridge = self
	return _memory_adapter

## Get the asset streamer instance (lazy loaded)
func get_asset_streamer() -> Node:
	if _asset_streamer == null:
		_asset_streamer = _load_or_create_subsystem("asset_streamer", "res://bridge/asset_streamer.gd")
		_asset_streamer.bridge = self
	return _asset_streamer

## Get the quality LOD manager (lazy loaded)
func get_quality_lod() -> Node:
	if _quality_lod == null:
		_quality_lod = _load_or_create_subsystem("quality_lod", "res://bridge/quality_lod.gd")
		_quality_lod.bridge = self
	return _quality_lod

## Get the agent enhancer (lazy loaded)
func get_agent_enhancer() -> Node:
	if _agent_enhancer == null:
		_agent_enhancer = _load_or_create_subsystem("agent_enhancer", "res://bridge/agent_enhancer.gd")
		_agent_enhancer.bridge = self
	return _agent_enhancer

## Get the collaboration sync manager (lazy loaded)
func get_collaboration_sync() -> Node:
	if _collaboration_sync == null:
		_collaboration_sync = _load_or_create_subsystem("collaboration_sync", "res://bridge/collaboration_sync.gd")
		_collaboration_sync.bridge = self
	return _collaboration_sync

## Get the model router (lazy loaded)
func get_model_router() -> Node:
	if _model_router == null:
		_model_router = _load_or_create_subsystem("model_router", "res://bridge/model_router.gd")
		_model_router.bridge = self
	return _model_router

## Shorthand accessors for convenience
var memory_adapter: Node:
	get: return get_memory_adapter()

var asset_streamer: Node:
	get: return get_asset_streamer()

var quality_lod: Node:
	get: return get_quality_lod()

var agent_enhancer: Node:
	get: return get_agent_enhancer()

var collaboration_sync: Node:
	get: return get_collaboration_sync()

var model_router: Node:
	get: return get_model_router()

## ============================================================================
## PUBLIC API - Backend Connection
## ============================================================================

## Connect to the SuperInstance backend via HTTP
func connect_backend() -> void:
	if _is_backend_connected:
		_log_debug("Backend already connected")
		return

	_log_debug("Connecting to backend: %s" % _config["backend_url"])

	_backend_http = HTTPRequest.new()
	add_child(_backend_http)

	# Test connection with health check
	var url = _config["backend_url"] + "/health"
	_backend_http.request_completed.connect(_on_backend_health_response)
	_backend_http.request(url)

## Send HTTP request to backend
func backend_request(endpoint: String, method: int = HTTPClient.METHOD_GET, data: Dictionary = {}) -> void:
	var url = _config["backend_url"] + endpoint
	var headers = ["Content-Type: application/json"]

	# Add API key if available
	if not _config["api_key"].is_empty():
		headers.append("Authorization: Bearer " + _config["api_key"])

	var body = ""
	if not data.is_empty():
		var json = JSON.new()
		body = json.stringify(data)

	_backend_http.request(url, headers, method, body)

## Connect to backend via WebSocket for real-time updates
func connect_backend_websocket() -> void:
	var ws_url = _config["backend_ws_url"]
	_log_debug("Connecting to backend WebSocket: %s" % ws_url)

	_backend_ws = WebSocketPeer.new()
	_backend_ws.connect_to_url(ws_url)

	_is_backend_connected = true
	_log_debug("Backend WebSocket connected")

## Send message via backend WebSocket
func send_backend_websocket(message: Dictionary) -> void:
	if _backend_ws == null or _backend_ws.get_ready_state() != WebSocketPeer.STATE_OPEN:
		_log_debug("Backend WebSocket not connected")
		return

	var json = JSON.new()
	var json_string = json.stringify(message)
	_backend_ws.send_text(json_string)

## ============================================================================
## PUBLIC API - Theia IDE Integration
## ============================================================================

## Connect to Theia IDE
func connect_theia(url: String = "") -> void:
	if url.is_empty():
		url = _config["theia_ws_url"]

	_log_debug("Connecting to Theia IDE: %s" % url)

	_theia_ws = WebSocketPeer.new()
	var error = _theia_ws.connect_to_url(url)

	if error != OK:
		_log_debug("Failed to connect to Theia: %s" % error_string(error))
		return

	set_process(true)
	_log_debug("Theia connection initiated")

## Disconnect from Theia IDE
func disconnect_theia() -> void:
	if _theia_ws != null:
		_theia_ws.close()
		_theia_ws = null
		_is_theia_connected = false

## Send message to Theia IDE
func send_theia(message_type: String, payload: Dictionary) -> void:
	if _theia_ws == null or _theia_ws.get_ready_state() != WebSocketPeer.STATE_OPEN:
		_log_debug("Theia WebSocket not connected")
		return

	var message = {
		"type": message_type,
		"payload": payload,
		"timestamp": Time.get_unix_time_from_system()
	}

	var json = JSON.new()
	_theia_ws.send_text(json.stringify(message))

## Broadcast current scene state to Theia
func broadcast_scene_state(scene: Node) -> void:
	var state = _serialize_scene_state(scene)
	send_theia("scene_update", {"state": state})

## Broadcast node property change to Theia
func broadcast_node_change(node: Node, property: String, value: Variant) -> void:
	var node_path = scene_root_path_to(scene_root(), node)
	send_theia("node_property_changed", {
		"node_path": node_path,
		"property": property,
		"value": var_to_str(value)
	})

## Get the root scene node
func scene_root() -> Node:
	return get_tree().current_scene

## Get node path relative to scene root
func scene_root_path_to(root: Node, node: Node) -> String:
	return root.get_path_to(node)

## ============================================================================
## PUBLIC API - Memory System (Convenience Methods)
## ============================================================================

## Store data in working memory for a character
func store_working_memory(character_id: String, key: String, value: Variant) -> void:
	var adapter = get_memory_adapter()
	if adapter and adapter.has_method("store_working"):
		adapter.store_working(character_id, key, value)

## Get data from working memory
func get_working_memory(character_id: String, key: String) -> Variant:
	var adapter = get_memory_adapter()
	if adapter and adapter.has_method("get_working"):
		return adapter.get_working(character_id, key)
	return null

## Record an episodic memory
func record_episodic_memory(character_id: String, event: Dictionary) -> void:
	var adapter = get_memory_adapter()
	if adapter and adapter.has_method("consolidate_episodic"):
		adapter.consolidate_episodic(character_id, event)

## Learn semantic fact
func learn_semantic_memory(character_id: String, fact: String, confidence: float = 1.0) -> void:
	var adapter = get_memory_adapter()
	if adapter and adapter.has_method("learn_semantic"):
		adapter.learn_semantic(character_id, fact, confidence)

## Query all memory tiers
func query_memory(character_id: String, query: String) -> Array:
	var adapter = get_memory_adapter()
	if adapter and adapter.has_method("query_all"):
		return adapter.query_all(character_id, query)
	return []

## Get memory summary for a character
func get_memory_summary(character_id: String) -> Dictionary:
	var adapter = get_memory_adapter()
	if adapter and adapter.has_method("get_summary"):
		return adapter.get_summary(character_id)
	return {}

## ============================================================================
## PUBLIC API - Quality Management
## ============================================================================

## Detect hardware quality level
func detect_quality() -> QualityLevel:
	var lod = get_quality_lod()
	if lod and lod.has_method("detect_quality"):
		return lod.detect_quality()
	return QualityLevel.MEDIUM

## Apply quality preset
func apply_quality_preset(quality: QualityLevel) -> void:
	var lod = get_quality_lod()
	if lod and lod.has_method("apply_quality_settings"):
		lod.apply_quality_settings(quality)
	quality_changed.emit(quality)

## Get current quality level
func get_current_quality() -> QualityLevel:
	var lod = get_quality_lod()
	if lod and lod.has_method("current_quality"):
		return lod.current_quality
	return QualityLevel.MEDIUM

## ============================================================================
## PUBLIC API - Asset Loading
## ============================================================================

## Load asset by ID
func load_asset(asset_id: String, callback: Callable = Callable()) -> void:
	var streamer = get_asset_streamer()
	if streamer and streamer.has_method("load_asset"):
		if callback.is_valid():
			streamer.asset_loaded.connect(func(id, asset):
				if id == asset_id:
					callback.call(asset)
			, CONNECT_ONE_SHOT)
		streamer.load_asset(asset_id)

## Load remote asset from URL
func load_remote_asset(url: String, callback: Callable) -> void:
	var streamer = get_asset_streamer()
	if streamer and streamer.has_method("load_remote_asset"):
		if callback.is_valid():
			streamer.asset_loaded.connect(func(asset_id, asset):
				if asset_id == url:
					callback.call(asset)
			, CONNECT_ONE_SHOT)
		streamer.load_remote_asset(url)

## ============================================================================
## INTERNAL - Initialization
## ============================================================================

func _ready() -> void:
	_log_debug("SuperInstance Bridge initializing...")

	# Load configuration
	_load_configuration()

	# Create heartbeat timer
	_heartbeat_timer = Timer.new()
	_heartbeat_timer.wait_time = 5.0
	_heartbeat_timer.timeout.connect(_on_heartbeat)
	add_child(_heartbeat_timer)
	_heartbeat_timer.start()

	# Initialize quality detection
	if _config["enable_quality_scaling"]:
		var quality = detect_quality()
		_log_debug("Detected quality level: %s" % QualityLevel.keys()[quality])
		apply_quality_preset(quality)

	# Connect to backend if configured
	if not _config["backend_url"].is_empty():
		connect_backend()

	# Mark as initialized
	_is_initialized = true
	bridge_initialized.emit()

	_log_debug("SuperInstance Bridge initialized")

## ============================================================================
## INTERNAL - Processing
## ============================================================================

func _process(_delta: float) -> void:
	# Poll Theia WebSocket
	if _theia_ws != null:
		_theia_ws.poll()
		var state = _theia_ws.get_ready_state()

		if state == WebSocketPeer.STATE_OPEN:
			# Check for incoming messages
			while _theia_ws.get_available_packet_count() > 0:
				var packet = _theia_ws.get_packet()
				_handle_theia_message(packet.get_string_from_utf8())

				if not _is_theia_connected:
					_is_theia_connected = true
					theia_connected.emit()
					_log_debug("Theia connected")

		elif state == WebSocketPeer.STATE_CLOSED:
			if _is_theia_connected:
				_is_theia_connected = false
				_log_debug("Theia disconnected")

	# Poll backend WebSocket
	if _backend_ws != null:
		_backend_ws.poll()
		var state = _backend_ws.get_ready_state()

		if state == WebSocketPeer.STATE_OPEN:
			while _backend_ws.get_available_packet_count() > 0:
				var packet = _backend_ws.get_packet()
				_handle_backend_message(packet.get_string_from_utf8())

## ============================================================================
## INTERNAL - Message Handlers
## ============================================================================

func _handle_theia_message(message_text: String) -> void:
	var json = JSON.new()
	var error = json.parse(message_text)

	if error != OK:
		_log_debug("Failed to parse Theia message: %s" % message_text)
		return

	var message = json.data
	if not message is Dictionary:
		return

	var message_type = message.get("type", "")
	var payload = message.get("payload", {})

	match message_type:
		"command":
			theia_command_received.emit(payload)
		"query":
			_handle_theia_query(payload)
		"update":
			_handle_theia_update(payload)
		_:
			_log_debug("Unknown Theia message type: %s" % message_type)

func _handle_theia_query(payload: Dictionary) -> void:
	var query_type = payload.get("query", "")

	match query_type:
		"scene_state":
			broadcast_scene_state(scene_root())
		"node_properties":
			var node = scene_root().get_node(payload.get("node_path", ""))
			if node:
				send_theia("node_properties", {
					"node_path": payload.get("node_path", ""),
					"properties": _get_node_properties(node)
				})
		"memory_summary":
			var character_id = payload.get("character_id", "")
			if not character_id.is_empty():
				var summary = get_memory_summary(character_id)
				send_theia("memory_summary", {
					"character_id": character_id,
					"summary": summary
				})

func _handle_theia_update(payload: Dictionary) -> void:
	var update_type = payload.get("update", "")

	match update_type:
		"node_property":
			var node = scene_root().get_node(payload.get("node_path", ""))
			if node:
				var property = payload.get("property", "")
				var value = str_to_var(payload.get("value", ""))
				node.set(property, value)

func _handle_backend_message(message_text: String) -> void:
	var json = JSON.new()
	var error = json.parse(message_text)

	if error != OK:
		return

	var message = json.data
	if not message is Dictionary:
		return

	# Handle backend messages
	var message_type = message.get("type", "")

	match message_type:
		"memory_update":
			var character_id = message.get("character_id", "")
			var tier = message.get("tier", "")
			memory_updated.emit(character_id, tier, "update")
		"agent_command":
			# Handle agent commands from backend
			pass

func _on_backend_health_response(result: int, response_code: int, _headers: PackedStringArray, _body: PackedByteArray) -> void:
	if result == HTTPRequest.RESULT_SUCCESS and response_code == 200:
		_is_backend_connected = true
		backend_connected.emit(_config["backend_url"])
		_log_debug("Backend connection established")
	else:
		_log_debug("Backend health check failed: %d" % response_code)

func _on_heartbeat() -> void:
	# Send heartbeat to Theia
	if _is_theia_connected:
		send_theia("heartbeat", {})

	# Check backend connection
	if _is_backend_connected:
		# Could send periodic health checks here
		pass

## ============================================================================
## INTERNAL - Utilities
## ============================================================================

func _load_or_create_subsystem(name: String, path: String) -> Node:
	# Try to load from path
	if ResourceLoader.exists(path):
		var script = load(path)
		if script:
			var node = Node.new()
			node.set_script(script)
			node.name = name
			add_child(node)
			return node

	# Create fallback node
	var node = Node.new()
	node.name = name
	add_child(node)
	return node

func _serialize_scene_state(scene: Node) -> Dictionary:
	var state = {
		"nodes": [],
		"active_camera": "",
		"selection": []
	}

	for child in scene.get_children():
		if "filename" in child:
			state["nodes"].append({
				"path": scene.get_path_to(child),
				"scene_file": child.filename,
				"position": child.get("position", Vector3.ZERO),
				"rotation": child.get("rotation", Vector3.ZERO),
				"scale": child.get("scale", Vector3.ONE)
			})

	return state

func _get_node_properties(node: Node) -> Dictionary:
	var properties = {}

	# Get exported properties
	var property_list = node.get_property_list()
	for prop in property_list:
		var prop_name = prop["name"]
		if prop_name.begins_with("_") or prop_name == "script":
			continue

		if prop["usage"] & PROPERTY_USAGE_EDITOR:
			properties[prop_name] = node.get(prop_name)

	return properties

func _get_env_bool(key: String, default_value: bool) -> bool:
	var value = OS.get_environment(key)
	if value.is_empty():
		return default_value
	return value.to_lower() in ["true", "1", "yes", "on"]

func _get_env_int(key: String, default_value: int) -> int:
	var value = OS.get_environment(key)
	if value.is_empty():
		return default_value
	return value.to_int()

func _get_env_float(key: String, default_value: float) -> float:
	var value = OS.get_environment(key)
	if value.is_empty():
		return default_value
	return value.to_float()

func _log_debug(message: String) -> void:
	if _config.get("debug_mode", false):
		print("[SIBridge] %s" % message)
		push_warning("[SIBridge] %s" % message)

## ============================================================================
## CLEANUP
## ============================================================================

func _exit_tree() -> void:
	disconnect_theia()

	if _heartbeat_timer:
		_heartbeat_timer.queue_free()

	if _backend_http:
		_backend_http.queue_free()
