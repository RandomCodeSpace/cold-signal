#include <metal_stdlib>
using namespace metal;

float gas(float3 p, constant float4 *cells, texture3d<float> noise, float age) {
    constexpr sampler linearNoise(filter::linear, address::repeat);
    bool jet = age < 0;
    float3 q = p * .056 - float3(.012,.042,0) * age;
    float4 curl = noise.sample(linearNoise,q) - .5;
    for (int i=1;i<6;i++) {
        q = q.yzx * 2.06 + curl.xyz * .018;
        curl += (noise.sample(linearNoise,q)-.5) * exp2(-.79*i);
    }
    p += curl.xyz * (jet ? .12 : .35 + age*.23);
    float d = 0;
    for (int i=0;i<32;i++) {
        float4 c = cells[i];
        float3 v = (p-c.xyz)/c.w;
        float w = saturate(1.-dot(v,v)*.6);
        d += w*w;
    }
    return saturate(d*.73+curl.w*.52-.09) * smoothstep(0.,.18,d);
}

kernel void volume(constant float4 *cells, device uchar4 *pixels, constant int &fire,
                   texture3d<float> noise, uint2 id [[thread_position_in_grid]]) {
    int frame = id.x/256 + 4*(id.y/256);
    cells += 32*frame;
    float age = fire ? frame/15. : frame<12 ? frame/11. : -float(frame);
    float2 xy = ((float2(id%256)+.5)/128.-1.)*float2(1,-1);
    float3 rgb = 0;
    float a = 0;
    for (int i=0;i<96 && a<.995;i++) {
        float3 p = float3(xy,1.-i/48.);
        float d = gas(p,cells,noise,age);
        if (age<0.) {
            float h = p.y+.81;
            float rays = 0.;
            for (int j=3;j<32;j+=4) {
                float3 v = cells[j].xyz+float3(0,.81,0);
                float dist = length(p.xz-v.xz*h/v.y);
                rays += (1.-smoothstep(.003,.032,dist))*(1.-smoothstep(.6,1.19,h/v.y));
            }
            d = saturate(d*(1.-smoothstep(.28,1.58,h))+rays*1.6)*smoothstep(-.05,.05,h);
        }
        if (d<.001) continue;
        float3 light = 0;
        for (int j=1;j<=5;j++) {
            float h = .026*j*j;
            light.x += gas(p+float3(h,0,0),cells,noise,age);
            light.y += gas(p+float3(0,h,0),cells,noise,age);
            light.z += gas(p+float3(0,0,h),cells,noise,age);
        }
        light = exp(-light*.61);
        if (fire) {
            float heat = saturate(.68+d*.61-length(p)*.61-age*.89-light.y*.15);
            // Approximate incandescent soot from the dark fringe to the hot core.
            light = mix(float3(.11,.10,.09),float3(.95,.52,.16),smoothstep(.08,.52,heat));
            light = mix(light,float3(1.,.98,.86),smoothstep(.45,.98,heat));
        }
        float weight = (1.-a)*d*(fire?.38:.22);
        rgb += weight*light;
        a += weight;
    }
    float edge = 1.-smoothstep(.79,.98,length(xy));
    pixels[id.y*1024+id.x] = uchar4(255.*saturate(float4(rgb/max(a,.001),a*edge)));
}
