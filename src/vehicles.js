import * as T from 'three'

function coachwork(shader,sky) {
  shader.uniforms.horizon={value:sky}
  shader.uniforms.turn={value:new T.Vector2(sky.repeat.x,sky.offset.x)}
  shader.fragmentShader='uniform sampler2D horizon; uniform vec2 turn;\n'+shader.fragmentShader
    .replace('#include <normal_fragment_maps>',`
      vec2 panel=vNormalMapUv;
      vec2 scale=vec2(1.);
      // Tile only the riveted section. Keep derivatives continuous at its edges.
      if(panel.x>1.5){
        scale=vec2(88./512.,120./256.);
        panel=vec2(415./512.,15./256.)+fract(panel)*scale;
      }
      vec3 surface=textureGrad(normalMap,panel,dFdx(vNormalMapUv)*scale,dFdy(vNormalMapUv)*scale).rgb;
      vec2 slope=surface.rg*2.-1.;
      normal=normalize(tbn*vec3(slope,sqrt(saturate(1.-dot(slope,slope)))));
      float paint=surface.b/.6;
      diffuseColor.rgb*=paint;
      roughnessFactor=clamp(roughnessFactor+.45*(1.-paint),.3,.87);
      if(vNormalMapUv.x< -1.){
        vec3 eye=normalize(vViewPosition);
        vec3 ray=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
        // Diffuse the top row of the sky where all directions meet above the canopy.
        float pole=smoothstep(.44,.96,ray.y);
        vec2 uv=vec2(atan(ray.x,ray.z)*.15915*turn.x+turn.y,clamp(.5+.94*ray.y,.23,.99));
        vec3 clouds=textureLod(horizon,uv,2.4+3.*pole).rgb;
        vec3 ceiling=textureLod(horizon,vec2(.5,.97),6.).rgb;
        float rim=1.-saturate(dot(eye,normal));
        float cab=step(-2.,vNormalMapUv.x);
        float reflection=(.19+.62*pow(rim,4.))*(1.-.53*cab);
        float light=smoothstep(-.18,.095,ray.y);
        vec3 reflected=mix(clouds,ceiling,pole);
        float grey=dot(reflected,vec3(.21,.72,.07));
        reflected=mix(reflected,vec3(grey),.39*cab);
        totalEmissiveRadiance+=reflected*vec3(.49,.94,1.04)*reflection*light;
        diffuseColor.rgb*=.34;
        roughnessFactor=.225;
        metalnessFactor=.05;
      }
    `)
}

export async function finish({Hauler,Kite},loader,sky) {
  const map=await loader.loadAsync('./assets/tex/field-n.webp')
  map.channel=1
  map.wrapS=T.RepeatWrapping
  for(const {geometry,material} of [Hauler,Kite]) {
    // Leave the first UV set free for the projected weathering.
    geometry.setAttribute('uv1',geometry.getAttribute('uv'))
    material.normalMap=map
    material.onBeforeCompile=shader=>coachwork(shader,sky)
  }
}
