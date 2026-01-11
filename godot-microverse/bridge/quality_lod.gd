extends Node

## SuperInstance Quality/LOD Manager
##
## Handles hardware detection, quality scaling, and level-of-detail management
## for the SuperInstance fork of Microverse. Automatically adjusts quality
## based on hardware capabilities and performance metrics.
##
## Features:
## - Automatic hardware detection
## - Quality level management
## - LOD system for 3D objects
## - Performance monitoring
## - Dynamic quality adjustment

## Reference to the main bridge
var bridge: Node

## Current quality level
var current_quality: int = 1  # Default to MEDIUM

## Target quality level (for transitions)
var target_quality: int = 1

## Hardware information
var hardware_info: Dictionary = {}

## Performance monitoring
var frame_times: Array = []
var max_frame_samples: int = 60
var current_fps: float = 60.0
var target_fps: float = 60.0
var min_fps: float = 50.0

## Auto-adjustment settings
var auto_adjust: bool = true
var adjustment_cooldown: float = 30.0  # Seconds between adjustments
var last_adjustment_time: float = 0.0

## LOD multipliers per quality level
var lod_multipliers: Dictionary = {
	0: 0.25,  # LOW - 25% distance
	1: 0.5,   # MEDIUM - 50% distance
	2: 1.0,   # HIGH - 100% distance
	3: 2.0    # ULTRA - 200% distance
}

## Quality level enumeration (must match SIBridge.QualityLevel)
enum QualityLevel {
	LOW,      # Integrated GPU, minimal features
	MEDIUM,   # Discrete GPU, standard features
	HIGH,     # GTX/RTX, enhanced features
	ULTRA     # RTX 3080+, maximum quality
}

## Signal emitted when quality level changes
signal quality_changed(new_quality: QualityLevel, old_quality: QualityLevel)

## Signal emitted when hardware is detected
signal hardware_detected(info: Dictionary)

## Signal emitted when performance warning occurs
signal performance_warning(fps: float)

## ============================================================================
## PUBLIC API - Hardware Detection
## ============================================================================

## Detect system hardware capabilities
func detect_hardware() -> Dictionary:
	var info = HardwareInfo.new()

	# OS information
	info.os = OS.get_name()
	info.os_version = OS.get_version()

	# CPU information
	info.processor_name = OS.get_processor_name()
	info.processor_count = OS.get_processor_count()
	info.processor_speed = OS.get_processor_feature("simd")  # SIMD support

	# GPU information
	info.video_adapter = OS.get_video_adapter_name()
	info.video_adapter_vendor = OS.get_video_adapter_vendor()

	# Memory information
	info.memory_total_mb = OS.get_static_memory_usage()  # Approximation
	info.memory_available_mb = OS.get_static_memory_peak_usage()

	# Detect NVIDIA features
	if info.video_adapter_vendor.contains("NVIDIA"):
		info.vendor = "NVIDIA"
		info.has_cuda = _check_cuda_available()
		info.has_dlss = _check_dlss_available(info.video_adapter)
		info.rtx_capable = info.video_adapter.contains("RTX")
	elif info.video_adapter_vendor.contains("AMD"):
		info.vendor = "AMD"
		info.has_fsr = true  # Most AMD GPUs support FSR
	elif info.video_adapter_vendor.contains("Intel"):
		info.vendor = "Intel"
		info.has_xess = true  # XeSS support
	else:
		info.vendor = "Unknown"

	# Estimate VRAM (heuristic based on GPU name)
	info.estimated_vram_gb = _estimate_vram(info.video_adapter)

	hardware_info = info.to_dict()
	hardware_detected.emit(hardware_info)

	return hardware_info

## Get recommended quality level based on hardware
func get_recommended_quality() -> QualityLevel:
	if hardware_info.is_empty():
		detect_hardware()

	var vram = hardware_info.get("estimated_vram_gb", 0)
	var vendor = hardware_info.get("vendor", "")
	var adapter = hardware_info.get("video_adapter", "")

	# NVIDIA RTX 3080+ or equivalent
	if (vendor == "NVIDIA" and adapter.contains("RTX 40") or
		adapter.contains("RTX 3090") or adapter.contains("RTX 3080")) or vram >= 10:
		return QualityLevel.ULTRA

	# NVIDIA RTX 2060+ or equivalent
	if (vendor == "NVIDIA" and adapter.contains("RTX")) or
		(vendor == "AMD" and adapter.contains("RX 6000")) or
		(vendor == "Intel" and adapter.contains("Arc")) or vram >= 6:
		return QualityLevel.HIGH

	# Discrete GPU
	if (vendor == "NVIDIA" and (adapter.contains("GTX") or adapter.contains("GT"))) or
		(vendor == "AMD" and adapter.contains("RX")) or vram >= 4:
		return QualityLevel.MEDIUM

	# Integrated GPU or unknown
	return QualityLevel.LOW

## Check if CUDA is available (placeholder)
func _check_cuda_available() -> bool:
	# In a real implementation, this would check for CUDA runtime
	# For now, return false as we need native plugin support
	return false

## Check if DLSS is available
func _check_dlss_available(adapter_name: String) -> bool:
	# DLSS requires RTX cards
	return adapter_name.contains("RTX") and OS.has_feature("dx12") or OS.has_feature("vulkan")

## Estimate VRAM based on GPU name
func _estimate_vram(adapter_name: String) -> int:
	# NVIDIA cards
	if adapter_name.contains("RTX 4090"): return 24
	if adapter_name.contains("RTX 4080"): return 16
	if adapter_name.contains("RTX 4070"): return 12
	if adapter_name.contains("RTX 4060"): return 8
	if adapter_name.contains("RTX 3090"): return 24
	if adapter_name.contains("RTX 3080"): return 10
	if adapter_name.contains("RTX 3070"): return 8
	if adapter_name.contains("RTX 3060"): return 12
	if adapter_name.contains("RTX 2080"): return 8
	if adapter_name.contains("RTX 2070"): return 8
	if adapter_name.contains("RTX 2060"): return 6
	if adapter_name.contains("GTX 1660"): return 6
	if adapter_name.contains("GTX 1650"): return 4

	# AMD cards
	if adapter_name.contains("RX 7900"): return 24
	if adapter_name.contains("RX 7800"): return 16
	if adapter_name.contains("RX 7700"): return 16
	if adapter_name.contains("RX 6900"): return 16
	if adapter_name.contains("RX 6800"): return 16
	if adapter_name.contains("RX 6700"): return 12
	if adapter_name.contains("RX 6600"): return 8

	# Intel Arc
	if adapter_name.contains("Arc A770"): return 16
	if adapter_name.contains("Arc A750"): return 8

	return 4  # Default assumption

## ============================================================================
## PUBLIC API - Quality Management
## ============================================================================

## Apply quality settings
func apply_quality_settings(quality: QualityLevel) -> void:
	var old_quality = current_quality
	current_quality = quality
	target_quality = quality

	# Get viewport
	var viewport = get_viewport()

	# Apply settings based on quality level
	match quality:
		QualityLevel.LOW:
			_apply_low_settings(viewport)
		QualityLevel.MEDIUM:
			_apply_medium_settings(viewport)
		QualityLevel.HIGH:
			_apply_high_settings(viewport)
		QualityLevel.ULTRA:
			_apply_ultra_settings(viewport)

	# Update LOD distances
	_update_lod_distances()

	quality_changed.emit(quality, old_quality)

## Force quality level (bypasses auto-adjustment temporarily)
func force_quality(quality: QualityLevel, duration: float = 0.0) -> void:
	apply_quality_settings(quality)

	if duration > 0:
		# Restore auto-adjustment after duration
		await get_tree().create_timer(duration).timeout
		if auto_adjust:
			_check_performance_and_adjust()

## Get current quality level
func get_quality() -> QualityLevel:
	return current_quality as QualityLevel

## Enable/disable automatic quality adjustment
func set_auto_adjust(enabled: bool) -> void:
	auto_adjust = enabled
	if enabled:
		_check_performance_and_adjust()

## ============================================================================
## PUBLIC API - LOD System
## ============================================================================

## Get LOD multiplier for current quality
func get_lod_multiplier() -> float:
	return lod_multipliers.get(current_quality, 1.0)

## Calculate LOD distance for an object
func calculate_lod_distance(base_distance: float) -> float:
	return base_distance * get_lod_multiplier()

## Update LOD distances for all objects in a scene
func update_scene_lods(scene: Node) -> void:
	var lod_objects = scene.find_children("*", "LOD", true, false)

	for lod in lod_objects:
		if lod.has_method("set_lod_multiplier"):
			lod.set_lod_multiplier(get_lod_multiplier())

## ============================================================================
## PUBLIC API - Performance Monitoring
## ============================================================================

## Start performance monitoring
func start_monitoring() -> void:
	set_process(true)

## Stop performance monitoring
func stop_monitoring() -> void:
	set_process(false)

## Get current FPS
func get_fps() -> float:
	return current_fps

## Get performance statistics
func get_performance_stats() -> Dictionary:
	return {
		"fps": current_fps,
		"frame_time_ms": 1000.0 / current_fps if current_fps > 0 else 0,
		"quality": QualityLevel.keys()[current_quality],
		"target_fps": target_fps,
		"sample_count": frame_times.size()
	}

## Set target FPS
func set_target_fps(fps: float) -> void:
	target_fps = fps
	min_fps = fps * 0.85  # Warn if below 85% of target

## ============================================================================
## INTERNAL - Quality Application
## ============================================================================

func _apply_low_settings(viewport: Viewport) -> void:
	# Disable MSAA
	viewport.msaa_3d = Viewport.MSAA_DISABLED

	# Low shadow quality
	viewport.shadow_atlas_size = 1024
	viewport.positional_shadow_atlas_size = 1024

	# Disable some effects
	viewport.use_tone_mapping = false
	viewport.screen_space_aa = Viewport.SCREEN_SPACE_AA_DISABLED

	# Set reflection atlas to minimum
	viewport.vrs_mode = Viewport.VRS_DISABLED

	# Low resolution reflections
	if ProjectSettings.has_setting("rendering/reflections/sky_reflections/texture_resolution"):
		ProjectSettings.set_setting("rendering/reflections/sky_reflections/texture_resolution", 0)

func _apply_medium_settings(viewport: Viewport) -> void:
	# 2x MSAA
	viewport.msaa_3d = Viewport.MSAA_2X

	# Medium shadow quality
	viewport.shadow_atlas_size = 2048
	viewport.positional_shadow_atlas_size = 2048

	# Enable basic effects
	viewport.use_tone_mapping = true
	viewport.screen_space_aa = Viewport.SCREEN_SPACE_AA_FXAA

	# Medium resolution reflections
	if ProjectSettings.has_setting("rendering/reflections/sky_reflections/texture_resolution"):
		ProjectSettings.set_setting("rendering/reflections/sky_reflections/texture_resolution", 1)

func _apply_high_settings(viewport: Viewport) -> void:
	# 4x MSAA
	viewport.msaa_3d = Viewport.MSAA_4X

	# High shadow quality
	viewport.shadow_atlas_size = 4096
	viewport.positional_shadow_atlas_size = 4096

	# Enable effects
	viewport.use_tone_mapping = true
	viewport.screen_space_aa = Viewport.SCREEN_SPACE_AA_FXAA

	# High resolution reflections
	if ProjectSettings.has_setting("rendering/reflections/sky_reflections/texture_resolution"):
		ProjectSettings.set_setting("rendering/reflections/sky_reflections/texture_resolution", 2)

func _apply_ultra_settings(viewport: Viewport) -> void:
	# 8x MSAA (if supported)
	viewport.msaa_3d = Viewport.MSAA_8X

	# Maximum shadow quality
	viewport.shadow_atlas_size = 8192
	viewport.positional_shadow_atlas_size = 8192

	# Enable all effects
	viewport.use_tone_mapping = true
	viewport.screen_space_aa = Viewport.SCREEN_SPACE_AA_FXAA

	# Maximum resolution reflections
	if ProjectSettings.has_setting("rendering/reflections/sky_reflections/texture_resolution"):
		ProjectSettings.set_setting("rendering/reflections/sky_reflections/texture_resolution", 3)

	# Enable VRS if available
	if OS.has_feature("vrs"):
		viewport.vrs_mode = Viewport.VRS_TEXTURE

## Update LOD distances for all materials
func _update_lod_distances() -> void:
	var multiplier = get_lod_multiplier()

	# Update global LOD settings if available
	if ProjectSettings.has_setting("rendering/geometry/anti_aliasing/quality"):
		# This is a placeholder - in real implementation we'd have actual LOD settings
		pass

## ============================================================================
## INTERNAL - Performance Monitoring
## ============================================================================

func _process(_delta: float) -> void:
	# Record frame time
	var current_frame_time = Engine.get_frames_drawn() / float(OS.get_ticks_usec())

	# Sample FPS
	if Engine.get_process_frames() % 10 == 0:
		current_fps = Engine.get_frames_per_second()

		# Add to samples
		frame_times.append(current_fps)
		if frame_times.size() > max_frame_samples:
			frame_times.pop_front()

		# Check performance
		if auto_adjust:
			_check_performance_and_adjust()

func _check_performance_and_adjust() -> void:
	var current_time = Time.get_unix_time_from_system()

	# Check cooldown
	if current_time - last_adjustment_time < adjustment_cooldown:
		return

	# Calculate average FPS
	if frame_times.size() < max_frame_samples / 2:
		return  # Not enough data

	var avg_fps = 0.0
	for fps in frame_times:
		avg_fps += fps
	avg_fps /= frame_times.size()

	# Adjust quality if needed
	if avg_fps < min_fps and current_quality > QualityLevel.LOW:
		# Performance is poor, decrease quality
		apply_quality_settings(current_quality - 1)
		last_adjustment_time = current_time
		_log_debug("Performance warning (%.1f FPS), decreasing quality to %s" % [
			avg_fps, QualityLevel.keys()[current_quality]
		])
		performance_warning.emit(avg_fps)

	elif avg_fps > target_fps * 1.2 and current_quality < QualityLevel.ULTRA:
		# Performance is good, can increase quality
		apply_quality_settings(current_quality + 1)
		last_adjustment_time = current_time
		_log_debug("Performance good (%.1f FPS), increasing quality to %s" % [
			avg_fps, QualityLevel.keys()[current_quality]
		])

## ============================================================================
## INTERNAL - Utilities
## ============================================================================

func _log_debug(message: String) -> void:
	if bridge and bridge.has_method("get_config"):
		if bridge.get_config("debug_quality", false):
			print("[QualityLOD] %s" % message)
	else:
		print("[QualityLOD] %s" % message)

## ============================================================================
## INITIALIZATION
## ============================================================================

func _ready() -> void:
	# Detect hardware
	detect_hardware()

	# Get recommended quality
	var recommended = get_recommended_quality()
	_log_debug("Recommended quality: %s" % QualityLevel.keys()[recommended])

	# Apply recommended quality
	apply_quality_settings(recommended)

	# Start monitoring
	start_monitoring()

## ============================================================================
## HARDWARE INFO CLASS
## ============================================================================

class HardwareInfo:
	var os: String = ""
	var os_version: Dictionary = {}
	var processor_name: String = ""
	var processor_count: int = 0
	var processor_speed: String = ""
	var video_adapter: String = ""
	var video_adapter_vendor: String = ""
	var vendor: String = ""
	var memory_total_mb: int = 0
	var memory_available_mb: int = 0
	var estimated_vram_gb: int = 0
	var has_cuda: bool = false
	var has_dlss: bool = false
	var has_fsr: bool = false
	var has_xess: bool = false
	var rtx_capable: bool = false

	func to_dict() -> Dictionary:
		return {
			"os": os,
			"os_version": os_version,
			"processor_name": processor_name,
			"processor_count": processor_count,
			"processor_speed": processor_speed,
			"video_adapter": video_adapter,
			"video_adapter_vendor": video_adapter_vendor,
			"vendor": vendor,
			"memory_total_mb": memory_total_mb,
			"memory_available_mb": memory_available_mb,
			"estimated_vram_gb": estimated_vram_gb,
			"has_cuda": has_cuda,
			"has_dlss": has_dlss,
			"has_fsr": has_fsr,
			"has_xess": has_xess,
			"rtx_capable": rtx_capable
		}
