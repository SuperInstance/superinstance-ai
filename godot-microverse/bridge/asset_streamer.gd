extends Node

## SuperInstance Asset Streamer
##
## Handles runtime asset loading from various sources including local files,
## CDN URLs, and procedurally generated content. Supports quality variants
## and caching for optimal performance.
##
## Features:
## - Local asset loading
## - Remote asset loading from CDN
## - Quality variant selection
## - Asset caching
## - Procedural generation support
## - Progress tracking

## Reference to the main bridge
var bridge: Node

## Asset registry (maps asset IDs to paths/URLs)
var _asset_registry: Dictionary = {}

## Quality variant registry (asset_id -> quality -> path)
var _quality_variants: Dictionary = {}

## Cache of loaded assets
var _asset_cache: Dictionary = {}

## Currently loading assets (asset_id -> HTTPRequest)
var _loading_requests: Dictionary = {}

## Cache directory
var _cache_dir: String = "user://assets/cache/"

## Maximum cache size (in bytes)
var _max_cache_size: int = 500 * 1024 * 1024  # 500 MB

## Current cache size
var _current_cache_size: int = 0

## Signal emitted when an asset is loaded
signal asset_loaded(asset_id: String, asset: Node)

## Signal emitted when asset loading fails
signal asset_loading_failed(asset_id: String, error: String)

## Signal emitted when asset loading progresses
signal asset_loading_progress(asset_id: String, progress: float)

## Signal emitted when asset is cached
signal asset_cached(asset_id: String, path: String)

## ============================================================================
## PUBLIC API - Asset Registration
## ============================================================================

## Register an asset with its path
func register_asset(asset_id: String, path: String, asset_type: String = "scene") -> void:
	_asset_registry[asset_id] = {
		"path": path,
		"type": asset_type,
		"remote": path.begins_with("http://") or path.begins_with("https://"),
		"timestamp": Time.get_unix_time_from_system()
	}

## Register quality variants for an asset
func register_quality_variants(asset_id: String, variants: Dictionary) -> void:
	_quality_variants[asset_id] = variants

## Get asset info
func get_asset_info(asset_id: String) -> Dictionary:
	if _asset_registry.has(asset_id):
		return _asset_registry[asset_id].duplicate()
	return {}

## Check if asset is registered
func has_asset(asset_id: String) -> bool:
	return _asset_registry.has(asset_id)

## ============================================================================
## PUBLIC API - Asset Loading
## ============================================================================

## Load an asset by ID
func load_asset(asset_id: String, priority: int = 0) -> Node:
	# Check cache first
	if _asset_cache.has(asset_id):
		var cached = _asset_cache[asset_id]
		if cached["asset"]:
			asset_loaded.emit(asset_id, cached["asset"])
			return cached["asset"]

	# Check if asset is registered
	if not _asset_registry.has(asset_id):
		asset_loading_failed.emit(asset_id, "Asset not registered")
		return null

	var asset_info = _asset_registry[asset_id]

	# Load based on type
	if asset_info["remote"]:
		return await load_remote_asset_async(asset_id)
	else:
		return load_local_asset(asset_id)

## Load local asset
func load_local_asset(asset_id: String) -> Node:
	if not _asset_registry.has(asset_id):
		return null

	var asset_info = _asset_registry[asset_id]
	var path = asset_info["path"]
	var asset_type = asset_info.get("type", "scene")

	var asset: Node = null

	match asset_type:
		"scene":
			asset = load(path).instantiate()
		"texture":
			asset = load(path)
		"mesh":
			asset = load(path)
		"material":
			asset = load(path)
		_:
			# Try generic load
			asset = load(path)

	if asset:
		_cache_asset(asset_id, asset, asset_info)
		asset_loaded.emit(asset_id, asset)
	else:
		asset_loading_failed.emit(asset_id, "Failed to load: " + path)

	return asset

## Load remote asset from URL
func load_remote_asset(url: String, callback: Callable = Callable()) -> void:
	var asset_id = _generate_asset_id_from_url(url)

	# Check cache
	if _asset_cache.has(asset_id):
		var cached = _asset_cache[asset_id]
		if cached["asset"]:
			if callback.is_valid():
				callback.call(cached["asset"])
			asset_loaded.emit(asset_id, cached["asset"])
			return

	# Check if already loading
	if _loading_requests.has(asset_id):
		if callback.is_valid():
			# Wait for existing request
			await asset_loaded
			if _asset_cache.has(asset_id):
				callback.call(_asset_cache[asset_id]["asset"])
		return

	await load_remote_asset_async(asset_id, url, callback)

## Load remote asset asynchronously
func load_remote_asset_async(asset_id: String, url: String = "", callback: Callable = Callable()) -> Node:
	if url.is_empty() and _asset_registry.has(asset_id):
		url = _asset_registry[asset_id]["path"]

	if url.is_empty():
		asset_loading_failed.emit(asset_id, "No URL provided")
		return null

	# Create HTTP request
	var http = HTTPRequest.new()
	add_child(http)

	# Configure for binary download
	http.set_download_file(_cache_dir + asset_id + ".tmp")
	http.request_completed.connect(_on_remote_asset_loaded.bind(asset_id, http, callback))

	# Store request reference
	_loading_requests[asset_id] = http

	# Start download
	var error = http.request(url)
	if error != OK:
		asset_loading_failed.emit(asset_id, "HTTP request failed")
		_loading_requests.erase(asset_id)
		http.queue_free()
		return null

	# Wait for completion
	await http.request_completed

	# Return cached asset if available
	if _asset_cache.has(asset_id):
		return _asset_cache[asset_id]["asset"]

	return null

## Load asset with quality variant
func load_asset_with_quality(asset_id: String, quality: int) -> Node:
	if not _quality_variants.has(asset_id):
		# No quality variants, load standard
		return load_asset(asset_id)

	var variants = _quality_variants[asset_id]

	# Find best quality match
	var best_path = _find_best_quality_variant(variants, quality)

	if best_path.is_empty():
		return load_asset(asset_id)

	# Temporarily override the path
	var original_path = ""
	if _asset_registry.has(asset_id):
		original_path = _asset_registry[asset_id]["path"]
		_asset_registry[asset_id]["path"] = best_path

	var asset = load_asset(asset_id)

	# Restore original path
	if not original_path.is_empty():
		_asset_registry[asset_id]["path"] = original_path

	return asset

## Preload multiple assets
func preload_assets(asset_ids: Array, callback: Callable = Callable()) -> void:
	var loaded = []
	var failed = []

	for asset_id in asset_ids:
		var asset = load_asset(asset_id)
		if asset:
			loaded.append(asset_id)
		else:
			failed.append(asset_id)

	if callback.is_valid():
		callback.call({"loaded": loaded, "failed": failed})

## ============================================================================
## PUBLIC API - Cache Management
## ============================================================================

## Clear asset cache
func clear_cache() -> void:
	_asset_cache.clear()
	_current_cache_size = 0

	# Clear cache directory
	var dir = DirAccess.open(_cache_dir)
	if dir:
		for file in dir.get_files():
			dir.remove(file)

## Clear specific asset from cache
func clear_asset_cache(asset_id: String) -> void:
	if _asset_cache.has(asset_id):
		var cached = _asset_cache[asset_id]
		_current_cache_size -= cached.get("size", 0)
		_asset_cache.erase(asset_id)

		# Remove file
		var file_path = _cache_dir + asset_id
		if FileAccess.file_exists(file_path):
			DirAccess.remove_absolute(file_path)

## Get cache statistics
func get_cache_stats() -> Dictionary:
	return {
		"cached_assets": _asset_cache.size(),
		"cache_size_mb": _current_cache_size / (1024.0 * 1024.0),
		"max_cache_size_mb": _max_cache_size / (1024.0 * 1024.0),
		"cache_usage": float(_current_cache_size) / _max_cache_size
	}

## Set maximum cache size
func set_max_cache_size(size_bytes: int) -> void:
	_max_cache_size = size_bytes
	_enforce_cache_limit()

## ============================================================================
## PUBLIC API - Procedural Generation
## ============================================================================

## Generate texture procedurally
func generate_texture(config: Dictionary) -> ImageTexture:
	var size = config.get("size", Vector2i(512, 512))
	var noise_type = config.get("noise_type", "perlin")
	var seed_value = config.get("seed", randi())

	var image = Image.new()
	image.create(size.x, size.y, false, Image.FORMAT_RGBA8)

	# Simple noise generation
	for y in range(size.y):
		for x in range(size.x):
			var noise_value = _generate_noise(x, y, noise_type, seed_value, config)
			var color = Color(noise_value, noise_value, noise_value, 1.0)
			image.set_pixel(x, y, color)

	var texture = ImageTexture.new()
	texture.set_image(image)

	return texture

## Generate mesh procedurally
func generate_mesh(config: Dictionary) -> Mesh:
	var mesh_type = config.get("type", "plane")
	var size = config.get("size", Vector2(1, 1))

	match mesh_type:
		"plane":
			return _generate_plane_mesh(size, config)
		"box":
			return _generate_box_mesh(config.get("extents", Vector3(1, 1, 1)))
		"sphere":
			return _generate_sphere_mesh(config.get("radius", 1.0), config.get("rings", 16))
		_:
			return null

## ============================================================================
## INTERNAL - Asset Loading Callbacks
## ============================================================================

func _on_remote_asset_loaded(asset_id: String, http: HTTPRequest, result: int, response_code: int, _headers: PackedStringArray, _body: PackedByteArray) -> void:
	_loading_requests.erase(asset_id)

	if result != HTTPRequest.RESULT_SUCCESS or response_code != 200:
		asset_loading_failed.emit(asset_id, "HTTP error: " + str(response_code))
		http.queue_free()
		return

	# Move temp file to cache
	var temp_path = _cache_dir + asset_id + ".tmp"
	var cache_path = _cache_dir + asset_id

	var dir = DirAccess.open(_cache_dir)
	if dir:
		dir.rename(temp_path, cache_path)

	# Determine asset type from extension
	var ext = asset_id.get_extension()
	var asset: Node = null

	match ext:
		"tscn":
			asset = load(cache_path).instantiate()
		"png", "jpg", "jpeg", "webp":
			var image = Image.new()
			if image.load(cache_path) == OK:
				var texture = ImageTexture.new()
				texture.set_image(image)
				asset = texture
		"glb", "gltf":
			var gltf_document = GLTFDocument.new()
			var gltf_state = GLTFState.new()
			if gltf_document.append_from_file(cache_path, gltf_state) == OK:
				asset = gltf_document.generate_scene(gltf_state)
		_:
			# Try generic load
			asset = load(cache_path)

	if asset:
		_cache_asset(asset_id, asset, {"path": cache_path})
		asset_loaded.emit(asset_id, asset)

	http.queue_free()

## ============================================================================
## INTERNAL - Cache Management
## ============================================================================

func _cache_asset(asset_id: String, asset: Node, asset_info: Dictionary) -> void:
	var size = 0

	# Estimate asset size
	if asset is Texture2D:
		var texture = asset as Texture2D
		size = texture.get_width() * texture.get_height() * 4  # RGBA

	# Check cache limit
	if _current_cache_size + size > _max_cache_size:
		_enforce_cache_limit()

	_asset_cache[asset_id] = {
		"asset": asset,
		"size": size,
		"timestamp": Time.get_unix_time_from_system(),
		"info": asset_info
	}

	_current_cache_size += size
	asset_cached.emit(asset_id, asset_info.get("path", ""))

func _enforce_cache_limit() -> void:
	if _current_cache_size <= _max_cache_size:
		return

	# Sort by access time (LRU)
	var sorted_assets = []
	for asset_id in _asset_cache.keys():
		sorted_assets.append({
			"id": asset_id,
			"timestamp": _asset_cache[asset_id]["timestamp"]
		})

	sorted_assets.sort_custom(func(a, b): return a["timestamp"] < b["timestamp"])

	# Remove oldest assets until under limit
	while _current_cache_size > _max_cache_size * 0.9 and not sorted_assets.is_empty():
		var oldest = sorted_assets.pop_front()
		clear_asset_cache(oldest["id"])

## ============================================================================
## INTERNAL - Utilities
## ============================================================================

func _generate_asset_id_from_url(url: String) -> String:
	var md5 = Marshalls.raw_to_md5(url.to_utf8_buffer())
	return md5.substr(0, 16)

func _find_best_quality_variant(variants: Dictionary, requested_quality: int) -> String:
	# Map SuperInstance quality levels to variant keys
	var quality_keys = {
		0: "low",      # LOW
		1: "medium",   # MEDIUM
		2: "high",     # HIGH
		3: "ultra"     # ULTRA
	}

	var requested_key = quality_keys.get(requested_quality, "medium")

	# Try exact match
	if variants.has(requested_key):
		return variants[requested_key]

	# Fall back to nearest available quality
	var qualities = ["low", "medium", "high", "ultra"]
	var requested_idx = qualities.find(requested_key)

	# Search downward first
	for i in range(requested_idx, -1, -1):
		if variants.has(qualities[i]):
			return variants[qualities[i]]

	# Search upward
	for i in range(requested_idx, qualities.size()):
		if variants.has(qualities[i]):
			return variants[qualities[i]]

	# Return first available
	for key in variants.keys():
		return variants[key]

	return ""

func _generate_noise(x: int, y: int, noise_type: String, seed: int, config: Dictionary) -> float:
	match noise_type:
		"perlin":
			return _perlin_noise(x, y, seed, config)
		"checkerboard":
			return _checkerboard_noise(x, y, config)
		"random":
			seed = (x * 374761393 + y * 668265263 + seed) & 0x7FFFFFFF
			seed = (seed ^ (seed >> 13)) * 1274126177
			seed = (seed ^ (seed >> 13)) * 435278293
			return (seed * (1.0 / 4294967296.0))
		_:
			return 0.5

func _perlin_noise(x: int, y: int, seed: int, config: Dictionary) -> float:
	var scale = config.get("scale", 0.1)
	var octaves = config.get("octaves", 4)
	var persistence = config.get("persistence", 0.5)

	var total = 0.0
	var frequency = scale
	var amplitude = 1.0
	var max_value = 0.0

	for i in range(octaves):
		total += _noise(x * frequency + seed, y * frequency) * amplitude
		max_value += amplitude
		amplitude *= persistence
		frequency *= 2.0

	return total / max_value

func _noise(x: float, y: float) -> float:
	# Simple value noise
	var ix = int(floor(x))
	var iy = int(floor(y))

	var fx = x - ix
	var fy = y - iy

	# Smooth interpolation
	var u = _smooth(fx)
	var v = _smooth(fy)

	# Hash corners
	var a = _hash(ix, iy)
	var b = _hash(ix + 1, iy)
	var c = _hash(ix, iy + 1)
	var d = _hash(ix + 1, iy + 1)

	# Blend
	return _lerp(_lerp(a, b, u), _lerp(c, d, u), v)

func _hash(x: int, y: int) -> float:
	var n = x * 374761393 + y * 668265263
	n = (n ^ (n >> 13)) * 1274126177
	n = (n ^ (n >> 13)) * 435278293
	return (n * (1.0 / 4294967296.0))

func _smooth(t: float) -> float:
	return t * t * (3.0 - 2.0 * t)

func _lerp(a: float, b: float, t: float) -> float:
	return a + t * (b - a)

func _checkerboard_noise(x: int, y: int, config: Dictionary) -> float:
	var size = config.get("checker_size", 8)
	return 1.0 if ((x / size + y / size) % 2) == 0 else 0.0

func _generate_plane_mesh(size: Vector2, config: Dictionary) -> ArrayMesh:
	var mesh = ArrayMesh.new()
	var st = SurfaceTool.new()

	st.begin(Mesh.PRIMITIVE_TRIANGLES)

	var segments = config.get("segments", 1)
	var half_w = size.x / 2.0
	var half_h = size.y / 2.0

	for y in range(segments + 1):
		for x in range(segments + 1):
			var px = (x / float(segments)) * size.x - half_w
			var py = (y / float(segments)) * size.y - half_h
			var uv = Vector2(x / float(segments), y / float(segments))

			st.add_uv(uv)
			st.add_vertex(Vector3(px, 0, py))

	for y in range(segments):
		for x in range(segments):
			var i = y * (segments + 1) + x

			st.add_index(i)
			st.add_index(i + segments + 2)
			st.add_index(i + 1)

			st.add_index(i)
			st.add_index(i + segments + 1)
			st.add_index(i + segments + 2)

	st.generate_normals()
	st.generate_tangents()
	st.commit(mesh)

	return mesh

func _generate_box_mesh(extents: Vector3) -> ArrayMesh:
	var mesh = ArrayMesh.new()
	var st = SurfaceTool.new()

	st.begin(Mesh.PRIMITIVE_TRIANGLES)

	# Generate 6 faces for the box
	var faces = [
		{"normal": Vector3(0, 0, 1), "tangent": Vector3(1, 0, 0), "binormal": Vector3(0, 1, 0)},
		{"normal": Vector3(0, 0, -1), "tangent": Vector3(-1, 0, 0), "binormal": Vector3(0, 1, 0)},
		{"normal": Vector3(0, 1, 0), "tangent": Vector3(1, 0, 0), "binormal": Vector3(0, 0, -1)},
		{"normal": Vector3(0, -1, 0), "tangent": Vector3(1, 0, 0), "binormal": Vector3(0, 0, 1)},
		{"normal": Vector3(1, 0, 0), "tangent": Vector3(0, 0, -1), "binormal": Vector3(0, 1, 0)},
		{"normal": Vector3(-1, 0, 0), "tangent": Vector3(0, 0, 1), "binormal": Vector3(0, 1, 0)}
	]

	for face in faces:
		_add_quad(st, face["normal"], face["tangent"], face["binormal"], extents)

	st.index()
	st.generate_normals()
	st.generate_tangents()
	st.commit(mesh)

	return mesh

func _add_quad(st: SurfaceTool, normal: Vector3, tangent: Vector3, binormal: Vector3, extents: Vector3) -> void:
	var e = extents

	var corners = [
		(-tangent - binormal) * e + normal * e,
		(tangent - binormal) * e + normal * e,
		(tangent + binormal) * e + normal * e,
		(-tangent + binormal) * e + normal * e
	]

	var uvs = [Vector2(0, 0), Vector2(1, 0), Vector2(1, 1), Vector2(0, 1)]

	for i in range(4):
		st.add_uv(uvs[i])
		st.add_vertex(corners[i])

	var base = st.get_last_vertex_count() - 4
	st.add_index(base)
	st.add_index(base + 1)
	st.add_index(base + 2)

	st.add_index(base)
	st.add_index(base + 2)
	st.add_index(base + 3)

func _generate_sphere_mesh(radius: float, rings: int) -> ArrayMesh:
	var mesh = ArrayMesh.new()
	var st = SurfaceTool.new()

	st.begin(Mesh.PRIMITIVE_TRIANGLES)

	for ring in range(rings + 1):
		var row_angle = PI * ring / rings
		var z = cos(row_angle) * radius
		var row_radius = sin(row_angle) * radius

		for col in range(rings * 2 + 1):
			var col_angle = 2.0 * PI * col / (rings * 2)
			var x = cos(col_angle) * row_radius
			var y = sin(col_angle) * row_radius

			var u = float(col) / (rings * 2)
			var v = float(ring) / rings

			st.add_uv(Vector2(u, v))
			st.add_vertex(Vector3(x, z, y))

	for ring in range(rings):
		for col in range(rings * 2):
			var i = ring * (rings * 2 + 1) + col

			st.add_index(i)
			st.add_index(i + rings * 2 + 1)
			st.add_index(i + 1)

			st.add_index(i + 1)
			st.add_index(i + rings * 2 + 1)
			st.add_index(i + rings * 2 + 2)

	st.generate_normals()
	st.generate_tangents()
	st.commit(mesh)

	return mesh

## ============================================================================
## INITIALIZATION
## ============================================================================

func _ready() -> void:
	# Create cache directory
	var dir = DirAccess.open("user://")
	if not dir.dir_exists("assets"):
		dir.make_dir("assets")
	if not dir.dir_exists("assets/cache"):
		dir.make_dir("assets/cache")

	# Load asset registry from disk if available
	_load_asset_registry()
