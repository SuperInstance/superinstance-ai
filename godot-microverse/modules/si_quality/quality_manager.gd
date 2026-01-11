extends Node

## SuperInstance Quality Manager
##
## Manages quality settings and hardware detection for the
## SuperInstance fork of Microverse.
##
## Quality Levels:
## 0 - LOW: Integrated GPU, minimal features
## 1 - MEDIUM: Discrete GPU, standard features
## 2 - HIGH: GTX/RTX, enhanced features
## 3 - ULTRA: RTX 3080+, maximum quality

## Quality level enumeration
enum QualityLevel {
	LOW,
	MEDIUM,
	HIGH,
	ULTRA
}

## Current quality level
var current_quality: QualityLevel = QualityLevel.MEDIUM

## Hardware info
var hardware_info: Dictionary = {}

## Auto-adjustment
var auto_adjust: bool = true

## Target FPS
var target_fps: float = 60.0

## Minimum acceptable FPS
var min_fps: float = 50.0

## Performance monitoring
var frame_times: Array = []
var max_samples: int = 60

## Signal when quality changes
signal quality_changed(new_quality: QualityLevel, old_quality: QualityLevel)

## Signal when hardware is detected
signal hardware_detected(info: Dictionary)

## Signal for performance warning
signal performance_warning(current_fps: float)

## ============================================================================
## INITIALIZATION
## ============================================================================

func _ready() -> void:
	_detect_hardware()
	_apply_recommended_quality()

func _process(_delta: float) -> void:
	if not auto_adjust:
		return

	if Engine.get_process_frames() % 10 == 0:
		_monitor_performance()

## ============================================================================
## HARDWARE DETECTION
## ============================================================================

func _detect_hardware() -> void:
	hardware_info = {
		"os": OS.get_name(),
		"processor": OS.get_processor_name(),
		"processor_count": OS.get_processor_count(),
		"gpu": OS.get_video_adapter_name(),
		"gpu_vendor": OS.get_video_adapter_vendor(),
		"vram_estimated": _estimate_vram(OS.get_video_adapter_name())
	}

	hardware_detected.emit(hardware_info)

func _estimate_vram(gpu_name: String) -> int:
	gpu_name = gpu_name.to_lower()

	# NVIDIA
	if "rtx 4090" in gpu_name: return 24
	if "rtx 4080" in gpu_name: return 16
	if "rtx 4070" in gpu_name: return 12
	if "rtx 4060" in gpu_name: return 8
	if "rtx 3090" in gpu_name: return 24
	if "rtx 3080" in gpu_name: return 10
	if "rtx 3070" in gpu_name: return 8
	if "rtx 3060" in gpu_name: return 12
	if "rtx 2080" in gpu_name: return 8
	if "rtx 2070" in gpu_name: return 8
	if "rtx 2060" in gpu_name: return 6
	if "gtx 1660" in gpu_name: return 6
	if "gtx 1650" in gpu_name: return 4

	# AMD
	if "rx 7900" in gpu_name: return 24
	if "rx 7800" in gpu_name: return 16
	if "rx 6900" in gpu_name: return 16
	if "rx 6800" in gpu_name: return 16
	if "rx 6700" in gpu_name: return 12
	if "rx 6600" in gpu_name: return 8

	# Intel
	if "arc a770" in gpu_name: return 16
	if "arc a750" in gpu_name: return 8

	return 4  # Default

## ============================================================================
## QUALITY MANAGEMENT
## ============================================================================

## Get recommended quality level
func get_recommended_quality() -> QualityLevel:
	var vram = hardware_info.get("vram_estimated", 0)
	var gpu = hardware_info.get("gpu", "").to_lower()

	# Ultra: RTX 3080+ or 10GB+ VRAM
	if ("rtx 3080" in gpu or "rtx 3090" in gpu or "rtx 40" in gpu) or vram >= 10:
		return QualityLevel.ULTRA

	# High: RTX 2060+ or 6GB+ VRAM
	if ("rtx" in gpu or "rx 6800" in gpu or "rx 7800" in gpu) or vram >= 6:
		return QualityLevel.HIGH

	# Medium: Discrete GPU or 4GB+ VRAM
	if ("gtx" in gpu or "rx" in gpu or "arc" in gpu) or vram >= 4:
		return QualityLevel.MEDIUM

	return QualityLevel.LOW

## Apply quality settings
func apply_quality_settings(quality: QualityLevel) -> void:
	var old = current_quality
	current_quality = quality

	var viewport = get_viewport()

	match quality:
		QualityLevel.LOW:
			_apply_low_settings(viewport)
		QualityLevel.MEDIUM:
			_apply_medium_settings(viewport)
		QualityLevel.HIGH:
			_apply_high_settings(viewport)
		QualityLevel.ULTRA:
			_apply_ultra_settings(viewport)

	quality_changed.emit(quality, old)

## Get current quality
func get_quality() -> QualityLevel:
	return current_quality

## Set auto-adjustment
func set_auto_adjust(enabled: bool) -> void:
	auto_adjust = enabled

## ============================================================================
## SETTINGS APPLICATION
## ============================================================================

func _apply_low_settings(viewport: Viewport) -> void:
	viewport.msaa_3d = Viewport.MSAA_DISABLED
	viewport.shadow_atlas_size = 1024
	viewport.use_tone_mapping = false
	viewport.screen_space_aa = Viewport.SCREEN_SPACE_AA_DISABLED

func _apply_medium_settings(viewport: Viewport) -> void:
	viewport.msaa_3d = Viewport.MSAA_2X
	viewport.shadow_atlas_size = 2048
	viewport.use_tone_mapping = true
	viewport.screen_space_aa = Viewport.SCREEN_SPACE_AA_FXAA

func _apply_high_settings(viewport: Viewport) -> void:
	viewport.msaa_3d = Viewport.MSAA_4X
	viewport.shadow_atlas_size = 4096
	viewport.use_tone_mapping = true
	viewport.screen_space_aa = Viewport.SCREEN_SPACE_AA_FXAA

func _apply_ultra_settings(viewport: Viewport) -> void:
	viewport.msaa_3d = Viewport.MSAA_8X
	viewport.shadow_atlas_size = 8192
	viewport.use_tone_mapping = true
	viewport.screen_space_aa = Viewport.SCREEN_SPACE_AA_FXAA

## ============================================================================
## PERFORMANCE MONITORING
## ============================================================================

func _monitor_performance() -> void:
	var fps = Engine.get_frames_per_second()
	frame_times.append(fps)

	if frame_times.size() > max_samples:
		frame_times.pop_front()

	if frame_times.size() < max_samples / 2:
		return

	var avg = 0.0
	for f in frame_times:
		avg += f
	avg /= frame_times.size()

	if avg < min_fps and current_quality > QualityLevel.LOW:
		_decrease_quality()
	elif avg > target_fps * 1.2 and current_quality < QualityLevel.ULTRA:
		_increase_quality()

func _decrease_quality() -> void:
	if current_quality > QualityLevel.LOW:
		apply_quality_settings(current_quality - 1)

func _increase_quality() -> void:
	if current_quality < QualityLevel.ULTRA:
		apply_quality_settings(current_quality + 1)

func _apply_recommended_quality() -> void:
	var recommended = get_recommended_quality()
	apply_quality_settings(recommended)

## ============================================================================
## PUBLIC API
## ============================================================================

func get_quality_level() -> int:
	return current_quality

func get_quality_name() -> String:
	return QualityLevel.keys()[current_quality]

func get_target_fps() -> float:
	return target_fps

func set_target_fps(fps: float) -> void:
	target_fps = fps
	min_fps = fps * 0.85

func get_performance_stats() -> Dictionary:
	return {
		"quality": get_quality_name(),
		"quality_level": current_quality,
		"current_fps": Engine.get_frames_per_second(),
		"target_fps": target_fps,
		"hardware": hardware_info
	}
