// SuperInstance.AI - 3D Token Shader (OpenRTS Tier)
// Volumetric glow with ray tracing support
// Target: OpenRTS Tier (RTX AI PC)

shader_type spatial;
render_mode blend_add, cull_disabled, unshaded, shadows_disabled;

// ============================================================================
// Uniforms
// ============================================================================

uniform float attention : hint_range(0.0, 1.0) = 0.5;
uniform float pulse_speed : hint_range(0.0, 5.0) = 1.0;
uniform vec4 color_base : source_color = vec4(0.46, 0.73, 1.0, 1.0);
uniform float emissive_intensity : hint_range(0.0, 5.0) = 1.0;

// ============================================================================
// Vertex Shader
// ============================================================================

void vertex() {
    // Add subtle pulse to vertex positions
    float pulse = sin(TIME * pulse_speed) * 0.05 * attention;
    VERTEX += NORMAL * pulse;
}

// ============================================================================
// Fragment Shader
// ============================================================================

void fragment() {
    // Calculate fresnel effect for edge glow
    vec3 view_dir = normalize(VIEW);
    float fresnel = pow(1.0 - abs(dot(NORMAL, view_dir)), 2.0);

    // Base emission
    vec3 emission = color_base.rgb * emissive_intensity;

    // Add attention-based glow
    float attention_glow = attention * 2.0;
    emission += color_base.rgb * attention_glow;

    // Combine with fresnel for volumetric feel
    emission += color_base.rgb * fresnel * attention;

    // Pulsing effect
    float pulse = sin(TIME * pulse_speed) * 0.3 + 0.7;
    emission *= pulse;

    // Set output
    EMISSION = emission;
    ALBEDO = color_base.rgb;
    ALPHA = smoothstep(0.5, 1.0, attention + fresnel * 0.5);

    // Roughness and metallic for PBR
    ROUGHNESS = 0.3;
    METALLIC = 0.0;
}
