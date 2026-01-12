// SuperInstance.AI - Token Flow Shader (2D)
// Visualizes AI token processing with attention-based glow effects
// Target: MicroVerse Tier (Mobile/Tablet 2D)

shader_type canvas_item;
render_mode blend_add, unshaded;

// ============================================================================
// Uniforms - Animation Control
// ============================================================================

uniform float attention : hint_range(0.0, 1.0) = 0.5;     // Attention weight (0-1)
uniform float time_speed : hint_range(0.0, 5.0) = 1.0;    // Animation speed multiplier
uniform float pulse_intensity : hint_range(0.0, 1.0) = 0.5; // Pulse strength
uniform vec4 color_neutral : source_color = vec4(0.46, 0.73, 1.0, 1.0);    // #74B9FF
uniform vec4 color_attention : source_color = vec4(0.88, 0.44, 0.33, 1.0); // #E17055
uniform vec4 color_output : source_color = vec4(0.0, 0.81, 0.79, 1.0);     // #00CEC9
uniform vec4 color_special : source_color = vec4(0.91, 0.26, 0.58, 1.0);   // #E84393
uniform int token_type : hint_range(0, 4) = 0;           // 0=neutral, 1=attention, 2=output, 3=special, 4=suppressed

// ============================================================================
// Varyings
// ============================================================================

varying vec2 world_pos;
varying vec2 uv_center;

// ============================================================================
// Vertex Shader
// ============================================================================

void vertex() {
    world_pos = VERTEX;
    uv_center = UV - vec2(0.5);
}

// ============================================================================
// Helper Functions
// ============================================================================

// Smooth noise for organic movement
float noise(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

// Smooth pulse function
float pulse(float t, float speed, float intensity) {
    float phase = TIME * speed;
    return 1.0 + sin(phase) * intensity * 0.5 + sin(phase * 2.3) * intensity * 0.3;
}

// Glow effect based on distance from center
float glow(float dist, float intensity) {
    float glow_radius = 1.0 + intensity * 0.5;
    return smoothstep(glow_radius, 0.0, dist) * intensity;
}

// Token merge animation (squash and stretch)
vec2 merge_transform(vec2 uv, float merge_progress) {
    float squash = 1.0 + merge_progress * 0.3;
    float stretch = 1.0 - merge_progress * 0.2;
    return uv * vec2(squash, stretch);
}

// ============================================================================
// Fragment Shader
// ============================================================================

void fragment() {
    // Get base color from token type
    vec4 base_color;
    float base_alpha = 1.0;

    if (token_type == 0) {
        base_color = color_neutral;
    } else if (token_type == 1) {
        base_color = color_attention;
    } else if (token_type == 2) {
        base_color = color_output;
    } else if (token_type == 3) {
        base_color = color_special;
    } else {
        // Suppressed - gray and dim
        base_color = vec4(0.39, 0.43, 0.45, 1.0); // #636E72
        base_alpha = 0.5;
    }

    // Calculate distance from center for glow
    float dist = length(uv_center);

    // Apply pulse animation
    float pulse_value = pulse(TIME, time_speed, pulse_intensity);

    // Calculate glow based on attention weight
    float glow_intensity = mix(0.3, 1.0, attention) * pulse_value;
    float glow_value = glow(dist, glow_intensity);

    // Add subtle inner highlight
    float inner_glow = smoothstep(0.5, 0.0, dist) * 0.5;

    // Combine effects
    vec3 final_color = base_color.rgb;
    final_color += base_color.rgb * glow_value * 2.0;
    final_color += vec3(1.0) * inner_glow;

    // Edge highlight for attention tokens
    if (token_type == 1 && dist > 0.3 && dist < 0.5) {
        float edge = smoothstep(0.3, 0.4, dist) * smoothstep(0.5, 0.4, dist);
        final_color += color_attention.rgb * edge * attention * 2.0;
    }

    // Animated noise for "thinking" effect on output tokens
    if (token_type == 2) {
        float noise_value = noise(uv * 10.0 + TIME * time_speed);
        final_color += noise_value * 0.1 * attention;
    }

    // Special token shimmer effect
    if (token_type == 3) {
        float shimmer = sin(uv_center.x * 20.0 + TIME * 5.0) *
                       sin(uv_center.y * 20.0 + TIME * 3.0);
        final_color += shimmer * 0.2;
    }

    // Set final alpha with fade at edges for smooth glow
    float alpha = base_alpha * (1.0 - smoothstep(0.4, 0.5, dist));
    alpha += glow_value * 0.5;

    COLOR = vec4(final_color, alpha);
}
