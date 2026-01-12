// SuperInstance.AI - Neural Network Layer Visualization Shader
// Shows neurons and connections in a neural network layer
// Target: All tiers

shader_type canvas_item;
render_mode blend_add, unshaded;

// ============================================================================
// Uniforms
// ============================================================================

uniform vec2 layer_size = vec2(10.0, 10.0);      // Number of neurons (x, y)
uniform float neuron_radius : hint_range(0.0, 0.5) = 0.3;
uniform vec4 color_neuron_off : source_color = vec4(0.2, 0.2, 0.3, 1.0);
uniform vec4 color_neuron_on : source_color = vec4(0.4, 0.36, 0.91, 1.0);  // Cognitive purple
uniform float activation_falloff : hint_range(0.1, 5.0) = 1.0;

// Activation data (passed as texture or uniform array)
uniform sampler2D activation_texture;

// ============================================================================
// Fragment Shader
// ============================================================================

void fragment() {
    // Calculate which neuron this pixel belongs to
    vec2 neuron_uv = UV * layer_size;
    vec2 neuron_index = floor(neuron_uv);
    vec2 local_uv = fract(neuron_uv) - 0.5;

    // Sample activation for this neuron
    vec2 activation_uv = (neuron_index + 0.5) / layer_size;
    float activation = texture(activation_texture, activation_uv).r;

    // Calculate distance from neuron center
    float dist = length(local_uv);

    // Create neuron circle
    float neuron = smoothstep(neuron_radius, neuron_radius * 0.8, dist);

    // Add glow based on activation
    float glow_radius = neuron_radius * (1.0 + activation * activation_falloff);
    float glow = smoothstep(glow_radius, 0.0, dist) * activation;

    // Mix colors based on activation
    vec3 final_color = mix(color_neuron_off.rgb, color_neuron_on.rgb, activation);
    final_color *= neuron + glow * 2.0;

    // Add connection lines between neurons (horizontal only for input/output layers)
    vec2 connection_uv = fract(UV * layer_size);
    float connection = 0.0;

    if (connection_uv.x > 0.45 && connection_uv.x < 0.55) {
        float y_dist = abs(fract(UV.y * layer_size.y) - 0.5) * 2.0;
        connection = exp(-y_dist * 5.0) * 0.3;
    }

    final_color += color_neuron_on.rgb * connection * activation;

    float alpha = neuron + glow + connection;

    COLOR = vec4(final_color, alpha);
}
