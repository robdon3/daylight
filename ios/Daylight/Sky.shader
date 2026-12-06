// The sky behind the page's header, drawn by the GPU. This is Metal shading language. It is kept as plain text and compiled on the phone
// when the app starts (Sky.swift), so building the app does not need Xcode's separate Metal toolchain download.
// The website steps between four fixed gradients (night, dawn, day, dusk). Here the same colors are blended continuously by how far the sun is
// from rising or setting, so the sky warms toward sunset and darkens after it without a jump, and a little noise keeps the dark blues from banding.

#include <metal_stdlib>
using namespace metal;

struct SkyState {
    float band;        // how tall the header is, in pixels: the gradient runs from the top of the screen to the bottom of the header
    float up;          // 1 while the sun is up, 0 while it is down
    float toRise;      // minutes from sunrise (either side of it); large when there is none today
    float toSet;       // minutes from sunset
    float grey;        // 0 for a clear sky, 1 for an overcast one
};

struct Corner {
    float4 position [[position]];
};

// One triangle that covers the screen.
vertex Corner sky_vertex(uint id [[vertex_id]]) {
    Corner out;
    out.position = float4(float((id << 1) & 2) * 2.0 - 1.0, float(id & 2) * 2.0 - 1.0, 0.0, 1.0);
    return out;
}

static float3 hex(uint v) { return float3(float((v >> 16) & 0xff), float((v >> 8) & 0xff), float(v & 0xff)) / 255.0; }

// A gradient of four colors, the two middle ones at p1 and p2 of the way down.
static float3 ramp(float t, float3 a, float3 b, float3 c, float3 d, float p1, float p2) {
    if (t < p1) return mix(a, b, t / p1);
    if (t < p2) return mix(b, c, (t - p1) / (p2 - p1));
    return mix(c, d, (t - p2) / (1.0 - p2));
}

fragment float4 sky_fragment(Corner in [[stage_in]], constant SkyState &sky [[buffer(0)]]) {
    float t = clamp(in.position.y / max(sky.band, 1.0), 0.0, 1.0);

    // The website's own colors (style.css, --sky).
    float3 night = ramp(t, hex(0x0b1026), hex(0x12193a), hex(0x1a2145), hex(0x232b55), 0.35, 0.70);
    float3 dawn  = ramp(t, hex(0x27356b), hex(0x8a5a8c), hex(0xf08a5d), hex(0xffd59e), 0.45, 0.78);
    float3 dusk  = ramp(t, hex(0x25275c), hex(0x7d4a86), hex(0xe0697a), hex(0xffb067), 0.42, 0.72);
    float3 clear = ramp(t, hex(0x2f8fdf), hex(0x4ea3e6), hex(0x6db7ee), hex(0xb5ddf6), 0.30, 0.60);
    float3 cloud = ramp(t, hex(0x5d7186), hex(0x7588a0), hex(0x8d9fb1), hex(0xc2ccd6), 0.30, 0.60);

    float3 base = mix(night, mix(clear, cloud, sky.grey), sky.up);
    float nearRise = 1.0 - smoothstep(22.0, 58.0, sky.toRise);      // full color at the moment itself, gone within the hour
    float nearSet = 1.0 - smoothstep(22.0, 58.0, sky.toSet);
    float3 color = mix(mix(base, dawn, nearRise), dusk, nearSet);

    // Half a step of noise, so 8-bit color does not show as bands in the dark gradients.
    float grain = fract(sin(dot(floor(in.position.xy), float2(12.9898, 78.233))) * 43758.5453) - 0.5;
    return float4(color + grain / 255.0, 1.0);
}
