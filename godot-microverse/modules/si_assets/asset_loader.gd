extends Node

## SuperInstance Asset Loader
##
## Handles runtime asset loading with support for quality variants,
## remote assets, and caching.
##
## Features:
## - Quality-based asset loading
## - Remote CDN asset loading
## - Asset caching
## - Async loading with progress tracking
## - Fallback support

## Signal emitted when asset is loaded
signal asset_loaded(asset_id: String, asset: Variant)

## Signal emitted when loading fails
signal load_failed(asset_id: String, error: String)

## Signal for loading progress
signal load_progress(asset_id: String, progress: float)

## Asset registry
var _assets: Dictionary = {}

## Quality variants (asset_id -> quality -> path)
var _quality_variants: Dictionary = {}

## Cache
var _cache: Dictionary = {}

## Loading requests
var _loading: Dictionary = {}

## Current quality level
var _current_quality: int = 1  # MEDIUM

## ============================================================================
## REGISTRATION
## ============================================================================

## Register an asset
func register(asset_id: String, path: String, asset_type: String = "scene") -> void:
	_assets[asset_id] = {
		"path": path,
		"type": asset_type,
		"remote": path.begins_with("http://") or path.begins_with("https://")
	}

## Register quality variants
func register_quality_variants(asset_id: String, variants: Dictionary) -> void:
	_quality_variants[asset_id] = variants

## Set quality level
func set_quality(level: int) -> void:
	_current_quality = clamp(level, 0, 3)

## ============================================================================
## LOADING
## ============================================================================

## Load an asset
func load(asset_id: String) -> Variant:
	# Check cache
	if _cache.has(asset_id):
		return _cache[asset_id]

	# Check if registered
	if not _assets.has(asset_id):
		load_failed.emit(asset_id, "Asset not registered")
		return null

	var asset_info = _assets[asset_id]

	# Load based on type
	if asset_info["remote"]:
		return await load_remote(asset_id)
	else:
		return load_local(asset_id)

## Load local asset
func load_local(asset_id: String) -> Variant:
	if not _assets.has(asset_id):
		return null

	var asset_info = _assets[asset_id]
	var path = asset_info["path"]
	var asset_type = asset_info.get("type", "scene")

	match asset_type:
		"scene":
			var packed = load(path)
			if packed:
				var instance = packed.instantiate()
				_cache_asset(asset_id, instance)
				asset_loaded.emit(asset_id, instance)
				return instance
		"texture", "material", "mesh":
			var resource = load(path)
			if resource:
				_cache_asset(asset_id, resource)
				asset_loaded.emit(asset_id, resource)
				return resource

	load_failed.emit(asset_id, "Failed to load: " + path)
	return null

## Load remote asset
func load_remote(asset_id: String) -> Variant:
	if not _assets.has(asset_id):
		return null

	var asset_info = _assets[asset_id]
	var url = asset_info["path"]

	if _loading.has(asset_id):
		await asset_loaded
		return _cache.get(asset_id)

	# Create HTTP request
	var http = HTTPRequest.new()
	add_child(http)
	_loading[asset_id] = http

	var temp_path = "user://assets/temp/" + asset_id + ".tmp"
	DirAccess.make_dir_absolute("user://assets/temp/")

	http.request_completed.connect(_on_remote_loaded.bind(asset_id, http))
	http.download_file = temp_path
	http.request(url)

	await http.request_completed

	if _cache.has(asset_id):
		return _cache[asset_id]

	return null

## Load with quality variant
func load_with_quality(asset_id: String, quality: int = -1) -> Variant:
	var q = quality if quality >= 0 else _current_quality

	if _quality_variants.has(asset_id):
		var variants = _quality_variants[asset_id]
		var quality_keys = ["low", "medium", "high", "ultra"]
		var key = quality_keys[q]

		if variants.has(key):
			# Temporarily override path
			var original = ""
			if _assets.has(asset_id):
				original = _assets[asset_id]["path"]
				_assets[asset_id]["path"] = variants[key]

			var result = load(asset_id)

			if not original.is_empty():
				_assets[asset_id]["path"] = original

			return result

	return load(asset_id)

## ============================================================================
## CACHE MANAGEMENT
## ============================================================================

func _cache_asset(asset_id: String, asset: Variant) -> void:
	_cache[asset_id] = asset

func clear_cache(asset_id: String = "") -> void:
	if asset_id.is_empty():
		_cache.clear()
	else:
		_cache.erase(asset_id)

## ============================================================================
## CALLBACKS
## ============================================================================

func _on_remote_loaded(asset_id: String, http: HTTPRequest, result: int, code: int, _headers: PackedStringArray, _body: PackedByteArray) -> void:
	_loading.erase(asset_id)
	http.queue_free()

	if result != HTTPRequest.RESULT_SUCCESS or code != 200:
		load_failed.emit(asset_id, "HTTP error: " + str(code))
		return

	var temp_path = http.download_file
	var ext = asset_id.get_extension()

	match ext:
		"tscn":
			var packed = load(temp_path)
			if packed:
				var instance = packed.instantiate()
				_cache_asset(asset_id, instance)
				asset_loaded.emit(asset_id, instance)
		"png", "jpg", "webp":
			var image = Image.new()
			if image.load(temp_path) == OK:
				var texture = ImageTexture.new()
				texture.set_image(image)
				_cache_asset(asset_id, texture)
				asset_loaded.emit(asset_id, texture)
		_:
			var resource = load(temp_path)
			if resource:
				_cache_asset(asset_id, resource)
				asset_loaded.emit(asset_id, resource)

	# Cleanup temp file
	DirAccess.remove_absolute(temp_path)
