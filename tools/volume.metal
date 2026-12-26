#include <metal_stdlib>
using namespace metal;

float gas(float3 p, constant float4 *cells, texture3d<float> noise, float age, bool fire) {
    constexpr sampler linearNoise(filter::linear, address::repeat);
    bool jet = age < 0;
    float height = p.y+.81;
    float3 q = p * .056 - float3(.012,.042,0) * age;
    if (jet) q.y += .036*p.y;
    float4 roll = noise.sample(linearNoise,q) - .5;
    float4 curl = roll;
    for (int i=1;i<6;i++) {
        q = q.yzx * 2.06 + curl.xyz * .018;
        curl += (noise.sample(linearNoise,q)-.5) * exp2(-.79*i);
    }
    if (fire) {
        // Large eddies draw the hot centre up and cooler gas into the sides.
        float tip = smoothstep(.13,1.3,height);
        p += curl.xyz*(.36+.27*age);
        p.y -= (.065+.16*tip)*curl.w;
        p.xz += .08*float2(-roll.z,roll.x)*tip;
    } else if (jet) {
        // The base stays close to the impact. The tips mix with more air.
        float spread = smoothstep(.03,1.22,height);
        p += curl.xyz * (.08+.26*spread);
        p.xz *= 1.-.15*spread;
    } else p += curl.xyz * (.35 + age*.23);
    float d = 0;
    for (int i=0;i<32;i++) {
        float4 c = cells[i];
        float3 v = (p-c.xyz)/c.w;
        if (fire) {
            // Draw each rising parcel into a point above its broad base.
            float lift = smoothstep(-.12,.30,c.y)*saturate(v.y);
            v.xz *= 1.+.45*lift;
            v.y *= 1.-.18*lift;
        } else if (jet) {
            // Stretch each parcel along its own path. Stagger the centres to break up the rows.
            v.xz -= (.72*v.y/(c.y+.81))*c.xz;
            float offset = fract(dot(c.xyz,float3(7.1,4.3,2.6)))-.5;
            v.y = (v.y+offset)*(c.y>.1 ? 1.15 : .53);
        }
        float w = saturate(1.-dot(v,v)*.6);
        d += w*w;
    }
    if (jet) {
        float plume = saturate(d*.69+curl.w*.62-.08)*smoothstep(.0,.26,d);
        return plume*smoothstep(-.05,.06,height)*(1.-smoothstep(.32,1.62,height));
    }
    return saturate(d*.73+curl.w*(fire?.58:.52)-.09) * smoothstep(0.,.18,d);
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
        float d = gas(p,cells,noise,age,fire!=0);
        if (d<.001) continue;
        float3 light = 0;
        for (int j=1;j<=5;j++) {
            float h = .026*j*j;
            light.x += gas(p+float3(h,0,0),cells,noise,age,fire!=0);
            light.y += gas(p+float3(0,h,0),cells,noise,age,fire!=0);
            light.z += gas(p+float3(0,0,h),cells,noise,age,fire!=0);
        }
        light = exp(-light*.61);
        if (fire) {
            // Hot core, amber edge, then cooling soot.
            float heat = saturate(.78+.67*d-.66*length(p)-age*1.04-light.y*.18);
            light = mix(float3(.107,.098,.09),float3(.98,.46,.09),smoothstep(.1,.51,heat));
            light = mix(light,float3(1.,.98,.87),smoothstep(.43,.9,heat));
            d *= .5+.5*smoothstep(.08,.28,heat);
        }
        float weight = (1.-a)*d*(fire?.38:.22);
        rgb += weight*light;
        a += weight;
    }
    float edge = 1.-smoothstep(.79,.98,length(xy));
    pixels[id.y*1024+id.x] = uchar4(255.*saturate(float4(rgb/max(a,.001),a*edge)));
}
