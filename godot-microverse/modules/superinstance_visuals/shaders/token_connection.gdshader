// SuperInstance.AI - Token Connection/Path Shader
// Visualizes token flow between neural network layers
// Target: MicroVerse Tier (2D)

shader_type canvas_item;
render_mode blend_add, unshaded;

// ============================================================================
// Uniforms
// ============================================================================

uniform vec4 color_connection : source_color = vec4(0.46, 0.73, 1.0, 1.0); // Base connection color
uniform float flow_speed : hint_range(0.0, 10.0) = 2.0;          // Flow animation speed
uniform float flow_intensity : hint_range(0.0, 1.0) = 0.8;      // Brightness of flowing particles
uniform float connection_strength : hint_range(0.0, 1.0) = 0.5;  // Overall opacity
uniform vec2 direction = vec2(1.0, 0.0);                         // Flow direction
uniform float dash_size : hint_range(0.01, 1.0) = 0.1;           // Size of flowing segments
uniform float dash_spacing : hint_range(0.01, 1.0) = 0.2;        // Spacing between segments

// ============================================================================
// Varyings
// ============================================================================

varying vec2 world_pos;

// ============================================================================
// Vertex Shader
// ============================================================================

void vertex() {
    world_pos = VERTEX;
}

// ============================================================================
// Fragment Shader
// ============================================================================

void fragment() {
    // Project position onto flow direction
    float flow_pos = dot(UV, direction);

    // Create flowing dashes
    float flow_pattern = fract(flow_pos - TIME * flow_speed);
    float dash = smoothstep(dash_size + dash_spacing, dash_size, flow_pattern) *
                 smoothstep(0.0, dash_size, flow_pattern);

    // Add subtle glow around the line
    float dist_from_center = abs(UV.y - 0.5) * 2.0;
    float glow = exp(-dist_from_center * 3.0);

    // Base line (always visible)
    float base_line = exp(-dist_from_center * 10.0);

    // Combine effects
    float combined = base_line * 0.3 + dash * flow_intensity * glow;

    // Add particle effect at dash leading edge
    float particle_edge = smoothstep(0.0, 0.05, flow_pattern) * smoothstep(dash_size, dash_size - 0.05, flow_pattern);
    combined += particle_edge * flow_intensity * 2.0;

    vec3 final_color = color_connection.rgb * combined;
    float alpha = connection_strength * combined;

    COLOR = vec4(final_color, alpha);
}
