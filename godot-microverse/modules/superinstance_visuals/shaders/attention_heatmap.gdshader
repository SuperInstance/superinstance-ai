// SuperInstance.AI - Attention Heatmap Shader
// Visualizes neural network attention weights as color intensity
// Target: MicroVerse Tier (2D)

shader_type canvas_item;
render_mode blend_mix;

// ============================================================================
// Uniforms
// ============================================================================

uniform sampler2D attention_data;           // Texture containing attention weights
uniform float intensity : hint_range(0.0, 2.0) = 1.0;     // Overall intensity
uniform float threshold : hint_range(0.0, 1.0) = 0.1;     // Minimum attention to show
uniform bool use_gradient = true;            // Use gradient color mapping
uniform vec4 color_low : source_color = vec4(0.0, 0.5, 1.0, 1.0);     // Blue (low attention)
uniform vec4 color_mid : source_color = vec4(1.0, 0.8, 0.2, 1.0);     // Gold (mid attention)
uniform vec4 color_high : source_color = vec4(1.0, 0.2, 0.1, 1.0);    // Red (high attention)

// ============================================================================
// Fragment Shader
// ============================================================================

void fragment() {
    // Sample attention value (using red channel)
    float attention = texture(attention_data, UV).r;

    // Apply threshold
    attention = max(0.0, attention - threshold) / (1.0 - threshold);

    // Scale intensity
    attention *= intensity;

    // Color mapping based on attention level
    vec3 final_color;

    if (use_gradient) {
        if (attention < 0.5) {
            // Low to Mid gradient
            float t = attention * 2.0;
            final_color = mix(color_low.rgb, color_mid.rgb, t);
        } else {
            // Mid to High gradient
            float t = (attention - 0.5) * 2.0;
            final_color = mix(color_mid.rgb, color_high.rgb, t);
        }
    } else {
        // Simple intensity
        final_color = vec3(attention);
    }

    // Add subtle grid pattern for cell boundaries
    vec2 grid = abs(fract(UV * 16.0 - 0.5) - 0.5) / fwidth(UV * 16.0);
    float grid_line = min(grid.x, grid.y);
    float grid_alpha = 1.0 - min(grid_line, 1.0);

    // Combine heatmap with grid
    final_color = mix(final_color, vec3(0.0), grid_alpha * 0.2);

    // Final alpha based on attention level
    float alpha = smoothstep(0.0, 0.1, attention);

    COLOR = vec4(final_color, alpha);
}
