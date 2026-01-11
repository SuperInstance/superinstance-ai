shader_type spatial;
render_mode unshaded, cull_disabled;

uniform vec4 color : source_color = vec4(0.055, 0.647, 0.914, 1.0);
uniform float highlight : hint_range(0.0, 1.0) = 0.0;
uniform float time : source_time;

void fragment() {
	vec3 base_color = color.rgb;
	float glow = sin(time * 3.0) * 0.1 + 0.9;

	vec3 final_color = mix(base_color, vec3(1.0, 1.0, 0.5), highlight * 0.5);
	final_color *= glow;

	ALBEDO = final_color;
	EMISSION = final_color * (0.5 + highlight);
	ALPHA = color.a;
}
