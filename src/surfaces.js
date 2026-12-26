// Shared surfaces and painted detail for chapters 3 to 8.
// `surface` supplies every large tiling material, so one function selects its source.
// `atlas` and `decals` put doors, windows, papers and instrument faces into one texture
// and one or two draw calls for each chapter.
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// ---- Weathering. Every large surface shares this shader patch, so a chapter compiles few programs. ----

// One small tile of noise breaks up every surface. Red and green hold the slope of a fine grain,
// blue holds its height and alpha holds broad stains.
function grainTile() {
  const n=256,data=new Uint8Array(n*n*4),fine=new Float32Array(n*n),broad=new Float32Array(n*n)
  let seed=20611
  const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  function octave(out,cells,gain) {
    const grid=Float32Array.from({length:cells*cells},()=>rng()*gain-gain/2),step=cells/n
    const near=new Uint8Array(n),next=new Uint8Array(n),part=new Float32Array(n)
    for(let x=0;x<n;x++) {
      const f=x*step%1
      near[x]=x*step
      next[x]=(near[x]+1)%cells
      part[x]=f*f*(3-2*f)
    }
    for(let y=0,i=0;y<n;y++) {
      const a=near[y]*cells,b=next[y]*cells,ty=part[y]
      for(let x=0;x<n;x++,i++) {
        const k=near[x],l=next[x],tx=part[x],top=grid[a+k]+(grid[a+l]-grid[a+k])*tx,low=grid[b+k]+(grid[b+l]-grid[b+k])*tx
        out[i]+=top+(low-top)*ty
      }
    }
  }
  for(const [cells,gain] of [[5,.62],[11,.44],[23,.3],[47,.2],[97,.12]]) octave(broad,cells,gain)
  for(const [cells,gain] of [[31,.4],[64,.45],[128,.4]]) octave(fine,cells,gain)
  const byte=v=>Math.max(0,Math.min(255,v*255+.5))
  for(let y=0,i=0;y<n;y++) for(let x=0;x<n;x++,i++) {
    const row=y*n,left=row+(x+n-1)%n,right=row+(x+1)%n,below=(y+n-1)%n*n+x,above=(y+1)%n*n+x
    data[i*4]=byte(.5+fine[left]-fine[right])
    data[i*4+1]=byte(.5+fine[below]-fine[above])
    data[i*4+2]=byte(.5+fine[i])
    data[i*4+3]=byte(.5+broad[i])
  }
  const tile=new T.DataTexture(data,n,n)
  tile.wrapS=tile.wrapT=T.RepeatWrapping
  tile.magFilter=T.LinearFilter
  tile.minFilter=T.LinearMipmapLinearFilter
  tile.generateMipmaps=true
  tile.needsUpdate=true
  return tile
}
const shared={grain:{value:null},heavens:{value:null},turn:{value:new T.Vector2()},bulbs:{value:[]}}
// Wet ground reflects the painted sky and the lamps of the chapter.
export function reflectSky(map,lamps) {
  shared.heavens.value=map
  shared.turn.value.set(map.repeat.x,map.offset.x)
  shared.bulbs.value=lamps
}

// Four fixed taps, each filtered over four texels. The original turns five taps with sines for every pixel.
const shadows=T.ShaderChunk.shadowmap_pars_fragment,taps=/float phi = [\s\S]*?\) \* 0\.2;/
T.ShaderChunk.shadowmap_pars_fragment=shadows.replace(taps,`vec4 spread = vec4( - .9, - .3, .3, .9 ) * radius.x;
				shadow = (
					texture( shadowMap, vec3( shadowCoord.xy + spread.yx, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + spread.wy, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + spread.zw, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + spread.xz, shadowCoord.z ) )
				) * 0.25;`)

const include=(...names)=>names.map(name=>'#include <'+name+'>\n').join('')
const fragment=`uniform vec3 diffuse,emissive;
uniform float opacity;
${include('common','color_pars_fragment','uv_pars_fragment','map_pars_fragment','alphatest_pars_fragment','aomap_pars_fragment',
  'fog_pars_fragment','lights_pars_begin','normal_pars_fragment','shadowmap_pars_fragment','normalmap_pars_fragment')}
varying vec3 vViewPosition,vSpot,vFace;
uniform mat3 normalMatrix;
uniform sampler2D grain;
uniform vec4 stain,cover;
uniform vec3 polish;
uniform float tile;
uniform vec2 beds;
#ifdef WET
  uniform sampler2D heavens;
  uniform vec2 turn;
  uniform vec3 bulbs[WET];
#endif
void main() {
  vec4 diffuseColor=vec4(diffuse,opacity);
  float gleam=polish.y;
  // The top uses x and -z and the sides use one horizontal axis and y. This agrees with \`project\` below.
  #ifdef ROCK
    // Blend the two planes that face the surface most. The third plane always has no weight.
    // The true face of the triangle has a share in the choice, so a smooth normal cannot stretch the texture.
    vec3 at=vSpot*tile;
    #ifdef SANDSTONE
      // The sediment continues around corners. Both faces follow the same gentle dip.
      vec4 bed=texture2D(grain,vSpot.xz*.018+vSpot.y*vec2(.004,.007));
      at.y+=dot(vSpot.xz,vec2(.012,.023))+.22*(bed.a-.5);
    #endif
    vec3 gx=dFdx(at),gy=dFdy(at),facing=normalize(vFace),flank=abs(facing);
    flank=normalize(flank*(abs(cross(gx,gy))/(length(cross(gx,gy))+1e-12)+.04));
    #ifdef SANDSTONE
      flank=normalize(mix(flank,abs(facing),.42));
    #endif
    bool topA=flank.x<flank.y && flank.x<flank.z,topB=!topA && flank.z<flank.y;
    vec3 share=saturate((flank-.5773)*2.366);
    float a=topA?share.y:share.x,b=topB?share.y:share.z,k=(a+1e-4)/(a+b+2e-4);
    // Most of the rock needs only one plane. The graphics card then reads half of the textures.
    k=k>.98?1.:k<.02?0.:k;
    vec2 ua=topA?vec2(at.x,-at.z):at.zy,ax=topA?vec2(gx.x,-gx.z):gx.zy,ay=topA?vec2(gy.x,-gy.z):gy.zy;
    vec2 ub=topB?vec2(at.x,-at.z):at.xy,bx=topB?vec2(gx.x,-gx.z):gx.xy,by=topB?vec2(gy.x,-gy.z):gy.xy;
    vec3 skin=vec3(0.),ta=vec3(0.),tb=vec3(0.);
    if(k>0.) {
      skin+=k*textureGrad(map,ua,ax,ay).rgb;
      ta=textureGrad(normalMap,ua,ax,ay).xyz*2.-1.;
    }
    if(k<1.) {
      skin+=(1.-k)*textureGrad(map,ub,bx,by).rgb;
      tb=textureGrad(normalMap,ub,bx,by).xyz*2.-1.;
    }
    #ifdef SANDSTONE
      // Broad mineral streaks cross the finer beds on the cliff face.
      skin*=mix(vec3(.79,.65,.54),vec3(1.16,1.33,1.34),smoothstep(.22,.77,bed.a));
      // Erosion cuts across the beds on the underside and top of an overhang.
      float worn=smoothstep(.42,.94,flank.y);
      skin=mix(skin,vec3(.31,.092,.042)*(.68+.66*bed.a),worn*.49);
    #endif
    diffuseColor.rgb*=skin;
    bool first=k>.5;
    float close=GRAIN/tile;
    vec4 fine=textureGrad(grain,(first?ua:ub)*close,(first?ax:bx)*close,(first?ay:by)*close);
    vec4 broad=texture2D(grain,vSpot.xz*beds.x+vSpot.y*vec2(.04,beds.y));
    vec2 grit=(fine.xy*2.-1.)*stain.z;
    ta.xy=ta.xy*normalScale+grit;
    tb.xy=tb.xy*normalScale+grit;
    vec3 bump=facing*mix(tb.z,ta.z,k)+k*(topA?vec3(ta.x,0.,-ta.y):vec3(0.,ta.y,ta.x))+(1.-k)*(topB?vec3(tb.x,0.,-tb.y):vec3(tb.xy,0.));
  #else
    vec3 facing=vFace,flank=abs(facing);
    bool top=flank.y>.65;
    vec2 spot=top?vec2(vSpot.x,-vSpot.z):vec2(vSpot.x+vSpot.z,vSpot.y);
    vec4 fine=texture2D(grain,spot*GRAIN);
    #ifdef SNOW
      // Snow streams along the wind and collects on the sheltered side of the drifts.
      vec4 broad=texture2D(grain,mat2(.035,.017,-.008,.083)*spot);
    #elif defined(SAND)
      vec4 broad=texture2D(grain,mat2(.084,-.024,.032,.059)*spot);
    #else
      // Rain draws the stains down the walls.
      vec4 broad=texture2D(grain,spot*(top?vec2(.043):vec2(.19,.047)));
    #endif
    #ifdef USE_MAP
      vec2 surfaceUv=vMapUv;
      #ifdef SNOW
        // Both maps follow the curve of the wind across the drifts.
        surfaceUv+=vec2(.055,.082)*(broad.a-.5);
      #elif defined(SAND)
        surfaceUv+=vec2(.09,-.073)*(broad.a-.5);
      #elif defined(ENAMEL)
        // Leave the welds at the rails and vary the spacing of dents between them.
        float mid=1.-smoothstep(.12,.44,abs(fract(vMapUv.y)-.5));
        surfaceUv+=vec2(.06,.28)*mid*(broad.a-.5);
      #endif
      vec4 coat=texture2D(map,surfaceUv);
      #ifdef ENAMEL
        // The galvanised store is clad from eaves to floor, without stacked joints.
        float zinc=smoothstep(.4,.63,min(vColor.r,min(vColor.g,vColor.b)));
        coat.rgb=mix(coat.rgb,vec3(.318+.07*(broad.a-.5)),zinc*.94);
      #endif
      diffuseColor*=coat;
    #endif
  #endif
  #ifdef FROZEN
    float drift=.52*broad.a+.27*broad.b+.21*fine.a;
    float trail=smoothstep(.02,.95,vColor.g+.87*(.5-drift));
    diffuseColor.rgb*=mix(vec3(.94,.97,1.),vec3(.34,.43,.56),trail)*vColor.r;
  #elif defined(SAND)
    // Wind exposes the gravel on the road and piles the fines in its lee.
    float pack=smoothstep(.05,.94,vColor.b+.58*(broad.a-.5));
    float loose=smoothstep(.25,.67,.83*broad.a+.17*fine.a)*(1.-.81*pack);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.81,.416,.168),.59*loose);
    diffuseColor.rgb*=vColor.r*(1.-vec3(.0,.52,.59)*vColor.g)*(.89+.15*loose+.11*pack);
  #elif defined(USE_COLOR)
    diffuseColor.rgb*=vColor.rgb;
    #ifdef WET
      // The yellow lines use a gain above one. A coat of paint fills the pits in the asphalt.
      float paint=saturate(vColor.r-1.);
      diffuseColor.rgb=mix(diffuseColor.rgb,vColor.rgb*.09,.62*paint);
    #endif
  #endif
  ${include('alphatest_fragment')}
  diffuseColor.rgb*=(1.+stain.x*(broad.a*2.-1.)+stain.y*(fine.b*2.-1.))*mix(vec3(.95,1.,1.05),vec3(1.05,1.,.95),broad.a);
  diffuseColor.rgb*=1.-vec3(.48,.58,.66)*(stain.w*smoothstep(.54,.8,broad.a*.55+fine.b*.45));
  #ifdef ENAMEL
    // At the bottom rail, road dirt dulls the paint. Chips interrupt the colour of the coat.
    float foot=1.-smoothstep(.04,.29,fract(vMapUv.y)+.075*(broad.a-.5));
    gleam-=.31*foot*(1.-zinc);
    float oxide=smoothstep(.025,.23,coat.r-coat.b);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.14,.047,.018),oxide);
  #endif
  #ifdef COVER
    // Snow, sand or dust rests on the parts that face up. The rock is damp and dark along its edge.
    #ifdef SANDSTONE
      float rest=smoothstep(cover.a-.08,cover.a+.2,bump.y*.35+facing.y*.65+(broad.a-.5)*.54+(fine.b-.5)*.24);
    #else
      float rest=smoothstep(cover.a,cover.a+.13,bump.y*.35+facing.y*.65+(broad.a-.5)*.75+(fine.b-.5)*.12);
    #endif
    diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.5*min(1.,rest*3.)),cover.rgb*(.84+.32*broad.a),rest);
    bump=mix(bump,facing+vec3(fine.x-.5,0.,fine.y-.5)*.35,rest);
    gleam=mix(gleam,.3,rest);
  #endif
  #ifndef ROCK
    #if defined(USE_NORMALMAP_TANGENTSPACE)
      vec3 slope=texture2D(normalMap,surfaceUv).xyz*2.-1.;
      #ifdef SNOW
        // Creases on the lee side catch blue skylight.
        float fold=smoothstep(.08,.5,slope.y);
        diffuseColor.rgb*=vec3(1.04)-vec3(.32,.27,.19)*fold;
      #elif defined(ENAMEL)
        slope.xy*=mix(.15,1.,smoothstep(.17,.61,broad.a))*(1.-.67*zinc);
      #endif
      slope.xy=slope.xy*normalScale+(fine.xy*2.-1.)*stain.z;
    #else
      vec3 slope=vec3((fine.xy*2.-1.)*stain.z,1.);
    #endif
    #if defined(ENAMEL) && ENAMEL == 2
      // Distant harbour panels have the same flat-topped folds as the formed cargo walls.
      float u=vMapUv.x*14.,section=fract(u)-.5;
      float across=abs(section),rib=1.-smoothstep(.18,.34,across);
      float fade=1.-smoothstep(.1,.49,fwidth(u));
      float flankSlope=smoothstep(.16,.2,across)*(1.-smoothstep(.32,.36,across));
      slope.x+=sign(section)*flankSlope*.73*fade;
      diffuseColor.rgb*=1.+fade*(.51*rib-.26);
    #endif
    #ifdef FROZEN
      slope.xy*=(.42+1.35*drift)*(1.-.46*trail);
      gleam=.52+.16*trail-.29*drift;
      if(vColor.b>0.) {
        // Snow collects at the banks. Clear patches show deeper blue and reflect a smoother sky.
        float ice=smoothstep(.05,.92,vColor.b*(1.9-1.9*drift));
        float frost=smoothstep(.34,.72,drift+.19*(fine.b-.5));
        vec3 blue=vec3(.052,.141,.194)+vec3(.14,.19,.23)*frost;
        blue*=.73+.32*diffuseColor.g+.34*(fine.b-.5);
        diffuseColor.rgb=mix(diffuseColor.rgb,blue,ice*(.92-.33*frost));
        float clear=ice*(1.-.82*frost);
        facing=mix(facing,vec3(0.,1.,0.),.85*clear);
        slope.xy*=1.-.7*clear;
        gleam=mix(gleam,.89,clear);
      }
    #elif defined(SAND)
      // Rougher grains show through the tight crust. Loose sand has low wind ripples.
      float lee=smoothstep(.025,.35,slope.y);
      diffuseColor.rgb*=1.+(.115-.5*lee)*(.2+.8*loose);
      slope.xy*=1.07-.42*pack;
      gleam=.18+.11*pack+.1*(.5-broad.a);
    #elif defined(USE_AOMAP)
      slope.xy*=mix(.25,1.7,broad.a);
      gleam+=.35*(.5-broad.a);
    #endif
    #ifdef WET
      // Water stands in the low places. It is smooth and hides the stones below.
      float pool=smoothstep(.56,.62,broad.a)*smoothstep(.96,.99,facing.y);
      gleam=mix(gleam,.96,pool);
      slope.xy*=(1.-.93*pool)*(1.-.33*paint);
      diffuseColor.rgb*=mix(.8,.34,pool);
    #endif
    vec3 bump=facing*slope.z+(top?vec3(slope.x,0.,-slope.y):flank.x>flank.z?vec3(0.,slope.y,slope.x):vec3(slope.xy,0.));
  #endif
  vec3 glow=emissive*(diffuseColor.g*2.);
  #ifdef PROJECTED
    vec3 normal=normalize(normalMatrix*bump);
    #ifdef DOUBLE_SIDED
      normal*=gl_FrontFacing?1.:-1.;
    #endif
  #else
    vec3 normal=normalize(getTangentFrame(-vViewPosition,normalize(vNormal),vMapUv)*slope);
  #endif

  // Skip every lamp that is dark or out of reach, and the shadow on faces that the sun does not reach.
  vec3 eye=normalize(vViewPosition),glint=vec3(0.),light=ambientLightColor;
  float lobe=exp2(1.5+7.5*gleam);
  #if NUM_HEMI_LIGHTS > 0
    light+=mix(hemisphereLights[0].groundColor,hemisphereLights[0].skyColor,.5*dot(normal,hemisphereLights[0].direction)+.5);
  #endif
  #ifdef USE_AOMAP
    vec2 occlusion=texture2D(aoMap,vAoMapUv).rg;
    float shade=(occlusion.g-1.)*aoMapIntensity+1.;
    #ifdef SAND
      // Red over grey stores the contact shadow under a wheel or timber foot.
      diffuseColor.rgb*=1.-.65*(occlusion.r-occlusion.g);
    #endif
    light*=shade;
  #endif
  #if NUM_POINT_LIGHTS > 0
    for(int i=0;i<NUM_POINT_LIGHTS;i++) {
      vec3 to=pointLights[i].position+vViewPosition;
      float far=dot(to,to),end=pointLights[i].distance,edge=end>0.?far/(end*end):0.;
      if(edge<1. && pointLights[i].color.r>0.) {
        float front=dot(normal,to);
        if(front>0.) {
          float near=inversesqrt(far);
          to*=near;
          edge=1.-edge*edge;
          vec3 ray=pointLights[i].color*(edge*edge*front*near/max(pow(far,.5*pointLights[i].decay),.01));
          light+=ray;
          // Only wet ground and wet rock show the highlight of each lamp.
          #if defined(WET) || defined(DAMP)
            glint+=ray*exp2(lobe*(dot(normal,normalize(to+eye))-1.));
          #endif
        }
      }
    }
  #endif
  #if NUM_DIR_LIGHTS > 0
    float sun=dot(normal,directionalLights[0].direction);
    if(sun>0.) {
      #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
        if(receiveShadow) sun*=getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,directionalLightShadows[0].shadowIntensity,
          directionalLightShadows[0].shadowBias,directionalLightShadows[0].shadowRadius,vDirectionalShadowCoord[0]);
      #endif
      vec3 ray=directionalLights[0].color*sun;
      light+=ray;
      glint+=ray*exp2(lobe*(dot(normal,normalize(directionalLights[0].direction+eye))-1.));
    }
  #endif

  vec3 base=mix(vec3(polish.x),diffuseColor.rgb,polish.z);
  float graze=1.-saturate(dot(normal,eye));
  graze*=graze;
  graze*=graze;
  vec3 mirror=base+max(gleam*gleam-base,0.)*graze,ray=reflect(-eye,normal),seen=vec3(0.);
  #ifdef WET
    ray=inverseTransformDirection(ray,viewMatrix);
    float reach=1./max(.05,length(ray.xz)),rise=.5+.93*max(0.,ray.y)*reach;
    seen=textureLod(heavens,vec2(atan(ray.x,ray.z)*.15915*turn.x+turn.y,rise>1.?max(.5,1.4-rise*.4):rise),mix(6.,1.5,gleam)).rgb;
    // Lamps draw long streaks over the wet ground.
    float narrow=exp2(mix(4.,9.5,gleam));
    for(int i=0;i<WET;i++) {
      vec3 to=bulbs[i]-vSpot;
      float far=inversesqrt(dot(to,to));
      seen+=vec3(1.,.62,.3)*(exp2(narrow*(dot(to,ray)*far-1.))*min(1.,far*9.)*2.6);
    }
  #elif NUM_HEMI_LIGHTS > 0
    seen=mix(hemisphereLights[0].groundColor,hemisphereLights[0].skyColor,smoothstep(-.2,.6,dot(ray,hemisphereLights[0].direction)))*(.7*RECIPROCAL_PI);
  #endif
  // Faces that look down do not see the sky.
  seen*=min(1.,1.+facing.y);
  #ifdef USE_AOMAP
    seen*=shade;
  #endif
  vec3 outgoingLight=light*diffuseColor.rgb*(RECIPROCAL_PI*(1.-.7*polish.z))+glow+mirror*(seen+glint*(lobe*.055+.16));
  ${include('opaque_fragment','tonemapping_fragment','colorspace_fragment','fog_fragment')}
}`

function patch(shader) {
  shared.grain.value??=grainTile()
  Object.assign(shader.uniforms,shared,this.userData.look)
  shader.vertexShader='varying vec3 vSpot,vFace;\n'+shader.vertexShader.replace(include('begin_vertex'),include('begin_vertex')+`
    #ifdef USE_INSTANCING
      vSpot=(instanceMatrix*vec4(position,1.)).xyz;
      vFace=mat3(instanceMatrix)*normal;
    #else
      vSpot=position;
      vFace=normal;
    #endif
`)
  shader.fragmentShader=fragment
}
const cacheKey=()=>'weathered'
// Add stains, a fine grain near the camera and reflections to a Lambert material.
// `stain` is the contrast of the broad stains and of the grain, the relief of the grain and the amount of rust and dirt.
// `polish` is the reflection seen from the front, the smoothness and the share of bare metal.
// `rock` blends the projection. It also needs `metres` for one tile. `beds` stretches the stains of rock into layers. `cover` is [colour, threshold] of what rests on top.
// `relief` scales the normal map. `wet` is the number of lamps that the puddles reflect. `damp` rock has a highlight for each lamp.
export function weathered(material,{stain=[.16,.14,.16,0],polish=[.04,.3,0],rock=false,metres=3,beds=[.0625,.083],relief=1,cover,wet=0,damp=false,projected=true}={}) {
  const [colour,edge]=cover??[0xffffff,9]
  material.userData.look={stain:{value:new T.Vector4(...stain)},polish:{value:new T.Vector3(...polish)},tile:{value:1/metres},beds:{value:new T.Vector2(...beds)},
    cover:{value:new T.Vector4(...new T.Color(colour).toArray(),edge)}}
  material.defines={...material.defines,GRAIN:'2.75',...rock && {ROCK:''},...cover && {COVER:''},...(rock || projected) && {PROJECTED:''},...wet && {WET:wet},...damp && {DAMP:''}}
  material.normalScale.setScalar(relief)
  material.onBeforeCompile=patch
  material.customProgramCacheKey=cacheKey
  return material
}

// Project in world metres so adjacent wall sections share the same texture scale.
// Each triangle uses one plane. On round parts, two triangles that use different planes get separate corners.
export function project(geo,metres) {
  const {position:p,normal:n}=geo.attributes,order=geo.index && Uint32Array.from(geo.index.array)
  const count=order?order.length:p.count,planes=new Int8Array(p.count).fill(-1),twins=new Map(),extra=[]
  for(let i=0;i<count;i+=3) {
    let x=0,y=0,z=0
    for(let k=i;k<i+3;k++) {
      const j=order?order[k]:k
      x+=n.getX(j)
      y+=n.getY(j)
      z+=n.getZ(j)
    }
    const plane=Math.abs(y)>.65*Math.sqrt(x*x+y*y+z*z)?0:Math.abs(x)>Math.abs(z)?1:2
    for(let k=i;k<i+3;k++) {
      const j=order?order[k]:k
      if(planes[j]<0) planes[j]=plane
      if(planes[j]===plane) continue
      const key=j*3+plane
      if(!twins.has(key)) {
        twins.set(key,p.count+extra.length)
        extra.push([j,plane])
      }
      order[k]=twins.get(key)
    }
  }
  if(extra.length) {
    geo.setIndex(new T.BufferAttribute(p.count+extra.length>65535?order:Uint16Array.from(order),1))
    for(const [name,old] of Object.entries(geo.attributes)) {
      const {itemSize:size,array,normalized}=old,longer=new array.constructor((p.count+extra.length)*size)
      longer.set(array)
      extra.forEach(([j],k)=>{for(let c=0;c<size;c++) longer[(p.count+k)*size+c]=array[j*size+c]})
      geo.setAttribute(name,new T.BufferAttribute(longer,size,normalized))
    }
  }
  const at=geo.attributes.position,uv=new Float32Array(at.count*2)
  for(let i=0;i<at.count;i++) {
    const plane=i<p.count?planes[i]:extra[i-p.count][1]
    uv[i*2]=(plane===1?at.getZ(i):at.getX(i))/metres
    uv[i*2+1]=(plane?at.getY(i):-at.getZ(i))/metres
  }
  geo.setAttribute('uv',new T.BufferAttribute(uv,2))
}

// Metres for each tile, then a gain that keeps dark images readable at night.
const tiles={planks:[1.2,2.7],plaster:[2.5,1.05],masonry:[2,1.25],steel:[1,1.8],asphalt:[2.5,1.8]}
// Stains, then the reflection of each surface. The arguments of `weathered` give the meaning.
export const finishes={
  granite:{stain:[.24,.2,.32,0],polish:[.02,.42,0]},
  snow:{stain:[.1,.06,.2,0],polish:[.02,.45,0]},
  sand:{stain:[.2,.2,.24,0],polish:[.012,.25,0]},
  concrete:{stain:[.22,.12,.08,.3],polish:[.018,.34,0]},
  siding:{stain:[.085,.07,.035,.14],polish:[.043,.61,.04],relief:.86},
  planks:{stain:[.26,.22,.2,.3],polish:[.02,.36,0]},
  plaster:{stain:[.24,.1,.12,.3],polish:[.012,.2,0]},
  masonry:{stain:[.26,.16,.2,.25],polish:[.02,.3,0]},
  steel:{stain:[.2,.16,.08,.5],polish:[.04,.55,.15]},
  treadplate:{stain:[.26,.14,.06,.3],polish:[.05,.6,.3]},
  rust:{stain:[.2,.2,.2,0],polish:[.015,.3,0]},
  fabric:{stain:[.16,.1,.08,0],polish:[.01,.15,0]},
  asphalt:{stain:[.2,.18,.2,0],polish:[.02,.4,0]}
}
const loaded={}
// Load the images before a level is built. The service worker keeps them for offline play.
export async function loadSurfaces(names=[]) {
  const loader=new T.TextureLoader()
  await Promise.all(names.map(async name=>{
    const [map,normalMap]=await Promise.all(['','-n'].map(end=>loader.loadAsync('./assets/tex/'+name+end+'.webp')))
    map.colorSpace=T.SRGBColorSpace
    for(const image of [map,normalMap]) image.wrapS=image.wrapT=T.RepeatWrapping
    map.anisotropy=4 // The relief looks the same without it and costs less.
    loaded[name]={map,normalMap}
  }))
}

export function surfaces(texture,seed=977) {
  let state=seed
  const rng=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
  const between=(a,b)=>a+rng()*(b-a)
  const rgb=(r,g,b,a=1)=>'rgba('+(r|0)+','+(g|0)+','+(b|0)+','+a+')'
  const grey=(v,a=1)=>rgb(v,v,v,a)
  const TAU=Math.PI*2

  // Smooth noise that repeats at the tile edge. Low cell counts give broad stains.
  function clouds(ctx,w,h,cells,alpha,{mode='multiply',lo=120,hi=255,stretch=1}={}) {
    const small=ctx.canvas.ownerDocument.createElement('canvas')
    const cw=cells,ch=Math.max(1,Math.round(cells/stretch))
    small.width=cw*2
    small.height=ch*2
    const pen=small.getContext('2d'),data=pen.createImageData(cw,ch)
    for(let i=0;i<cw*ch;i++) {
      const v=between(lo,hi)
      data.data.set([v,v,v,255],i*4)
    }
    for(const [x,y] of [[0,0],[cw,0],[0,ch],[cw,ch]]) pen.putImageData(data,x,y)
    ctx.save()
    ctx.globalAlpha=alpha
    ctx.globalCompositeOperation=mode
    ctx.imageSmoothingQuality='high'
    ctx.drawImage(small,cw/2,ch/2,cw,ch,0,0,w,h)
    ctx.restore()
  }
  function speckle(ctx,w,h,count,alpha,size=1.6) {
    for(let i=0;i<count;i++) {
      ctx.fillStyle=i%2?grey(0,alpha*rng()):grey(255,alpha*rng())
      ctx.fillRect(rng()*w,rng()*h,.6+rng()*size,.6+rng()*size)
    }
  }
  // A raised or sunk rectangle lit from the top left.
  function bevel(ctx,x,y,w,h,depth=2,raised=true,strength=.4) {
    const light=grey(255,strength),dark=grey(0,strength)
    ctx.fillStyle=raised?light:dark
    ctx.fillRect(x,y,w,depth)
    ctx.fillRect(x,y,depth,h)
    ctx.fillStyle=raised?dark:light
    ctx.fillRect(x,y+h-depth,w,depth)
    ctx.fillRect(x+w-depth,y,depth,h)
  }
  // Soft shade under the top rail and against the two uprights.
  function recess(ctx,x,y,w,h) {
    const side=ctx.createLinearGradient(x,0,x+w,0)
    side.addColorStop(0,grey(0,.35))
    side.addColorStop(.12,grey(0,0))
    side.addColorStop(.88,grey(0,0))
    side.addColorStop(1,grey(0,.28))
    ctx.fillStyle=side
    ctx.fillRect(x,y,w,h)
    const top=ctx.createLinearGradient(0,y,0,y+h)
    top.addColorStop(0,grey(0,.46))
    top.addColorStop(.16,grey(0,0))
    top.addColorStop(.93,grey(0,0))
    top.addColorStop(1,grey(0,.18))
    ctx.fillStyle=top
    ctx.fillRect(x,y,w,h)
  }
  function screw(ctx,x,y,r=3) {
    ctx.fillStyle='#3c4144'
    ctx.beginPath()
    ctx.arc(x,y,r,0,TAU)
    ctx.fill()
    ctx.fillStyle='#cfd4d6'
    ctx.beginPath()
    ctx.arc(x-r*.25,y-r*.25,r*.62,0,TAU)
    ctx.fill()
    ctx.strokeStyle='#2a2e30'
    ctx.lineWidth=Math.max(1,r*.3)
    ctx.beginPath()
    ctx.moveTo(x-r*.6,y+r*.4)
    ctx.lineTo(x+r*.6,y-r*.4)
    ctx.stroke()
  }
  // Very shallow bends darken the edge of a sheet without moving the printed lines.
  function paper(ctx,x,y,w,h) {
    const page=ctx.createLinearGradient(x,y,x+w,y+h*.12)
    page.addColorStop(0,'#663e1e4b')
    page.addColorStop(.13,'#9153180c')
    page.addColorStop(.4,'#fff9e728')
    page.addColorStop(.92,'#8d643220')
    page.addColorStop(1,'#fff5d63b')
    ctx.fillStyle=page
    ctx.fillRect(x,y,w,h)
  }
  // Rows of short dashes read as typed text at a distance.
  function typed(ctx,x,y,w,rows,pitch,ink='#3a3a3a') {
    ctx.fillStyle=ink
    for(let i=0;i<rows;i++) {
      let u=x
      const end=x+w*(i===rows-1?between(.3,.7):between(.82,1))
      while(u<end) {
        const len=between(pitch*.6,pitch*3)
        ctx.fillRect(u,y+i*pitch,Math.min(len,end-u),Math.max(1,pitch*.34))
        u+=len+pitch*.55
      }
    }
  }

  // The one source of every large tiling material. `metres` is the width of one tile.
  // `tint` multiplies the texture and the vertex colours of the batch.
  // `sheen` from 0 to 1 gives a wet or polished surface that reflects the key light.
  function surface(name,{metres,tint=0xffffff,sheen=0,wet=0,...look}={}) {
    const [scale,gain]=tiles[name],{map,normalMap}=loaded[name]
    const material=new T.MeshLambertMaterial({map,normalMap,color:new T.Color(tint).multiplyScalar(gain),vertexColors:true})
    if(sheen) look.polish=[.03+.03*sheen,.4+.3*sheen,.2*sheen]
    return {map,metres:metres??scale,material:weathered(material,{...finishes[name],...look,wet})}
  }
  // Bake a batch from scenery.js with one of the surfaces.
  function skin(batch,name,options) {
    const {map,metres,material}=surface(name,options)
    return batch.finish(map,metres,material)
  }

  // ---- Painted detail. Each painter fills one cell of an atlas. ----
  const paint={
    // Framed and panelled timber door with a lock plate and a scuffed kick rail.
    door({base=[112,78,52],panels=[2,2],glass=false,brass=[196,160,92],handle=1,recessed=false}={}) {
      return (ctx,w,h)=>{
        const [r,g,b]=base,stile=w*.14,[cols,rows]=panels
        ctx.fillStyle=rgb(r,g,b)
        ctx.fillRect(0,0,w,h)
        if(recessed) {
          ctx.save()
          ctx.translate(w,0)
          ctx.rotate(Math.PI/2)
          clouds(ctx,h,w,24,.54,{lo:120,stretch:.08})
          ctx.restore()
        } else clouds(ctx,w,h,24,.35,{lo:120,stretch:.08})
        const rails=[stile,...Array.from({length:rows-1},(_,i)=>h*(.1+.8*(i+1)/rows*(rows===2 && i===0?.9:1))),h-stile*1.7]
        for(let j=0;j<rows;j++) for(let i=0;i<cols;i++) {
          const x=stile+i*(w-stile*2+stile*.5)/cols,pw=(w-stile*2-stile*.5*(cols-1))/cols
          const y=rails[j]+(j?stile*.55:0),ph=rails[j+1]-y
          if(glass && j===0) {
            const sky=ctx.createLinearGradient(x,y,x+pw,y+ph)
            sky.addColorStop(0,'#1d2a30')
            sky.addColorStop(.5,'#3c4e55')
            sky.addColorStop(.52,'#27353b')
            sky.addColorStop(1,'#141d21')
            ctx.fillStyle=sky
            ctx.fillRect(x,y,pw,ph)
          } else {
            ctx.fillStyle=rgb(0,0,0,.18)
            ctx.fillRect(x,y,pw,ph)
            const inset=Math.max(3,w*.035)
            ctx.fillStyle=rgb(255,235,205,.12)
            ctx.fillRect(x+inset,y+inset,pw-inset*2,ph-inset*2)
            bevel(ctx,x+inset,y+inset,pw-inset*2,ph-inset*2,2,true,.25)
          }
          if(recessed) recess(ctx,x,y,pw,ph)
          bevel(ctx,x,y,pw,ph,Math.max(2,w*.02),false,recessed?.27:.45)
        }
        const scuff=ctx.createLinearGradient(0,h*.84,0,h)
        scuff.addColorStop(0,rgb(0,0,0,0))
        scuff.addColorStop(1,rgb(20,14,10,.5))
        ctx.fillStyle=scuff
        ctx.fillRect(0,h*.84,w,h*.16)
        for(let i=0;i<14;i++) {
          ctx.fillStyle=rgb(235,215,185,between(.08,.2))
          ctx.fillRect(rng()*w,h*between(.86,.99),between(6,26),1.5)
        }
        const hx=handle>0?w-stile*.5:stile*.5,hy=h*.54
        ctx.fillStyle=rgb(brass[0]*.55,brass[1]*.55,brass[2]*.55)
        ctx.fillRect(hx-w*.035,hy-h*.045,w*.07,h*.09)
        ctx.fillStyle=rgb(...brass)
        ctx.fillRect(hx-w*.028,hy-h*.04,w*.056,h*.08)
        ctx.fillStyle=rgb(0,0,0,.4)
        ctx.beginPath()
        ctx.arc(hx+1.5,hy-h*.012+2,w*.034,0,TAU)
        ctx.fill()
        ctx.fillStyle=rgb(brass[0]*1.15,brass[1]*1.15,brass[2]*1.1)
        ctx.beginPath()
        if(recessed) {
          const knob=ctx.createRadialGradient(hx-1,hy-h*.012-1,0,hx,hy-h*.012,w*.03)
          knob.addColorStop(0,'#ffebbc')
          knob.addColorStop(.52,rgb(...brass))
          knob.addColorStop(1,'#5a4226')
          ctx.fillStyle=knob
        }
        ctx.arc(hx,hy-h*.012,w*.03,0,TAU)
        ctx.fill()
        ctx.fillStyle='#1a1410'
        ctx.fillRect(hx-1.5,hy+h*.014,3,h*.014)
        if(recessed) recess(ctx,0,0,w,h)
        bevel(ctx,0,0,w,h,2,true,.3)
      }
    },
    // Riveted steel door: dogs, a porthole or a stencil, and runs of rust.
    hatch({base=[205,210,208],porthole=true,text='',wheel=false,stripe=null}={}) {
      return (ctx,w,h)=>{
        ctx.fillStyle=rgb(...base)
        ctx.fillRect(0,0,w,h)
        clouds(ctx,w,h,6,.25,{lo:150})
        const m=w*.07
        ctx.strokeStyle=grey(0,.5)
        ctx.lineWidth=3
        ctx.beginPath()
        ctx.roundRect(m,m,w-m*2,h-m*2,w*.14)
        ctx.stroke()
        ctx.strokeStyle=grey(255,.5)
        ctx.lineWidth=1.5
        ctx.beginPath()
        ctx.roundRect(m+3,m+3,w-m*2-6,h-m*2-6,w*.13)
        ctx.stroke()
        if(stripe) {
          ctx.fillStyle=stripe
          ctx.fillRect(m+5,h*.66,w-m*2-10,h*.05)
        }
        for(const [x,y] of [[m,h*.2],[m,h*.5],[m,h*.8],[w-m,h*.2],[w-m,h*.5],[w-m,h*.8]]) {
          const side=x<w/2?1:-1
          ctx.fillStyle=grey(0,.4)
          ctx.fillRect(x-(side>0?2:w*.13-2),y-3,w*.13,9)
          ctx.fillStyle='#4a5052'
          ctx.fillRect(x-(side>0?4:w*.13-4),y-5,w*.13,8)
          ctx.fillStyle=grey(255,.3)
          ctx.fillRect(x-(side>0?4:w*.13-4),y-5,w*.13,2)
          screw(ctx,x,y-1,4)
        }
        if(porthole) {
          const cx=w/2,cy=h*.3,r=w*.17
          ctx.fillStyle='#3d4346'
          ctx.beginPath()
          ctx.arc(cx,cy,r*1.3,0,TAU)
          ctx.fill()
          ctx.strokeStyle=grey(255,.35)
          ctx.lineWidth=2
          ctx.beginPath()
          ctx.arc(cx,cy,r*1.24,3.6,5.6)
          ctx.stroke()
          const pane=ctx.createLinearGradient(cx-r,cy-r,cx+r,cy+r)
          pane.addColorStop(0,'#0f1a20')
          pane.addColorStop(.45,'#31454e')
          pane.addColorStop(.5,'#1a272e')
          pane.addColorStop(1,'#0a1014')
          ctx.fillStyle=pane
          ctx.beginPath()
          ctx.arc(cx,cy,r,0,TAU)
          ctx.fill()
          for(let i=0;i<8;i++) screw(ctx,cx+Math.cos(i*TAU/8)*r*1.15,cy+Math.sin(i*TAU/8)*r*1.15,2)
        }
        if(wheel) {
          const cx=w/2,cy=h*.52,r=w*.16
          ctx.strokeStyle=grey(0,.4)
          ctx.lineWidth=6
          ctx.beginPath()
          ctx.arc(cx+2,cy+2,r,0,TAU)
          ctx.stroke()
          ctx.strokeStyle='#5a6064'
          ctx.lineWidth=5
          ctx.beginPath()
          ctx.arc(cx,cy,r,0,TAU)
          for(let i=0;i<3;i++) {
            ctx.moveTo(cx,cy)
            ctx.lineTo(cx+Math.cos(i*TAU/3+.4)*r,cy+Math.sin(i*TAU/3+.4)*r)
          }
          ctx.stroke()
          screw(ctx,cx,cy,5)
        }
        if(text) {
          ctx.fillStyle=grey(20,.78)
          ctx.font='bold '+Math.round(w*.12)+'px sans-serif'
          ctx.textAlign='center'
          ctx.fillText(text,w/2,h*.62,w*.7)
        }
        for(let i=0;i<16;i++) {
          const x=m+rng()*(w-m*2),y=rng()*h*.7,len=between(h*.05,h*.24)
          const run=ctx.createLinearGradient(0,y,0,y+len)
          run.addColorStop(0,rgb(120,62,30,between(.2,.5)))
          run.addColorStop(1,rgb(120,62,30,0))
          ctx.fillStyle=run
          ctx.fillRect(x,y,between(1,3),len)
        }
        const grime=ctx.createLinearGradient(0,h*.86,0,h)
        grime.addColorStop(0,grey(0,0))
        grime.addColorStop(1,grey(0,.4))
        ctx.fillStyle=grime
        ctx.fillRect(0,h*.86,w,h*.14)
      }
    },
    // Glazed window. `lit` shows a curtained room, otherwise the panes reflect the sky.
    window({frame=[226,220,206],cols=2,rows=3,lit=false,sky=['#1b272d','#4b5d63','#2a383e','#11181c'],curtain=[150,58,44],recessed=false}={}) {
      return (ctx,w,h)=>{
        ctx.fillStyle=rgb(...frame)
        ctx.fillRect(0,0,w,h)
        const f=w*.09,x0=f,y0=f,gw=w-f*2,gh=h-f*2
        if(lit) {
          const warm=ctx.createRadialGradient(w*.5,h*.62,2,w*.5,h*.6,h*.7)
          warm.addColorStop(0,'#fff0c4')
          warm.addColorStop(.5,'#f3bd6c')
          warm.addColorStop(1,'#9c5a2a')
          ctx.fillStyle=warm
          ctx.fillRect(x0,y0,gw,gh)
          for(const side of [0,1]) {
            ctx.fillStyle=rgb(...curtain,.86)
            ctx.beginPath()
            const x=side?x0+gw:x0,d=side?-1:1
            ctx.moveTo(x,y0)
            ctx.lineTo(x+d*gw*.34,y0)
            ctx.quadraticCurveTo(x+d*gw*.3,y0+gh*.5,x+d*gw*.12,y0+gh)
            ctx.lineTo(x,y0+gh)
            ctx.fill()
            for(let k=1;k<4;k++) {
              ctx.fillStyle=grey(0,.16)
              ctx.fillRect(x+d*gw*.07*k,y0,2,gh*(1-.1*k))
            }
          }
          ctx.fillStyle=rgb(60,30,16,.5)
          ctx.fillRect(x0+gw*.42,y0+gh*.74,gw*.16,gh*.26)
          ctx.beginPath()
          ctx.ellipse(x0+gw*.5,y0+gh*.7,gw*.16,gh*.07,0,0,TAU)
          ctx.fill()
        } else {
          const pane=ctx.createLinearGradient(x0,y0,x0+gw,y0+gh)
          const stops=recessed?[0,.35,.58,1]:[0,.46,.5,1]
          sky.forEach((c,i)=>pane.addColorStop(stops[i],c))
          ctx.fillStyle=pane
          ctx.fillRect(x0,y0,gw,gh)
          ctx.fillStyle=grey(255,.08)
          ctx.beginPath()
          ctx.moveTo(x0+gw*.1,y0+gh)
          ctx.lineTo(x0+gw*.5,y0)
          ctx.lineTo(x0+gw*.72,y0)
          ctx.lineTo(x0+gw*.32,y0+gh)
          ctx.fill()
          ctx.fillStyle=rgb(210,205,190,.2)
          ctx.fillRect(x0,y0,gw*.22,gh)
          ctx.fillRect(x0+gw*.8,y0,gw*.2,gh)
        }
        bevel(ctx,x0,y0,gw,gh,Math.max(2,w*.025),false,.5)
        ctx.fillStyle=rgb(...frame)
        const bar=Math.max(3,w*.045)
        for(let i=1;i<cols;i++) ctx.fillRect(x0+gw*i/cols-bar/2,y0,bar,gh)
        for(let j=1;j<rows;j++) ctx.fillRect(x0,y0+gh*j/rows-bar/2,gw,bar)
        ctx.fillStyle=grey(0,.25)
        for(let i=1;i<cols;i++) ctx.fillRect(x0+gw*i/cols+bar/2,y0,1.5,gh)
        for(let j=1;j<rows;j++) ctx.fillRect(x0,y0+gh*j/rows+bar/2,gw,1.5)
        if(recessed) {
          for(let i=0;i<cols;i++) for(let j=0;j<rows;j++) {
            recess(ctx,x0+i*gw/cols+bar/2,y0+j*gh/rows+bar/2,gw/cols-bar,gh/rows-bar)
          }
          recess(ctx,0,0,w,h)
        }
        clouds(ctx,w,h,8,.16,{lo:150})
        bevel(ctx,0,0,w,h,2,true,.3)
      }
    },
    // One louvred shutter leaf.
    shutter({base=[63,111,142]}={}) {
      return (ctx,w,h)=>{
        ctx.fillStyle=rgb(...base)
        ctx.fillRect(0,0,w,h)
        const f=w*.14
        for(const [y0,y1] of [[f,h*.5-f/2],[h*.5+f/2,h-f]]) {
          const slat=(y1-y0)/11
          for(let i=0;i<11;i++) {
            const y=y0+i*slat,shade=ctx.createLinearGradient(0,y,0,y+slat)
            shade.addColorStop(0,grey(0,.68))
            shade.addColorStop(.28,grey(0,.24))
            shade.addColorStop(.75,grey(0,.04))
            shade.addColorStop(.89,grey(255,.28))
            shade.addColorStop(1,grey(0,.54))
            ctx.fillStyle=shade
            ctx.fillRect(f,y,w-f*2,slat)
          }
          recess(ctx,f,y0,w-f*2,y1-y0)
          bevel(ctx,f,y0,w-f*2,y1-y0,2,false,.29)
        }
        clouds(ctx,w,h,10,.22,{lo:140})
        for(let i=0;i<10;i++) {
          ctx.fillStyle=rgb(240,232,214,between(.1,.3))
          ctx.fillRect(rng()*w,rng()*h,between(2,7),between(1,3))
        }
        for(const y of [h*.12,h*.88]) {
          ctx.fillStyle='#22262a'
          ctx.fillRect(0,y-4,w*.2,8)
          screw(ctx,w*.1,y,2)
        }
        bevel(ctx,0,0,w,h,2,true,.35)
      }
    },
    // Instrument panel: round gauges, toggle switches, lamps and label strips on enamel.
    panel({face=[52,60,62],dials=3,rows=1,lamps=['#49ffb0','#ffb347','#ff5b3a'],labels=true,switches=true}={}) {
      return (ctx,w,h)=>{
        ctx.fillStyle=rgb(...face)
        ctx.fillRect(0,0,w,h)
        clouds(ctx,w,h,8,.25,{lo:140})
        bevel(ctx,0,0,w,h,3,true,.4)
        for(const [x,y] of [[9,9],[w-9,9],[9,h-9],[w-9,h-9]]) screw(ctx,x,y,3.4)
        const top=h*(switches?.62:.9),cell=Math.min((w-24)/dials,(top-14)/rows),r=cell*.4
        for(let j=0;j<rows;j++) for(let i=0;i<dials;i++) {
          const cx=12+(w-24)*(i+.5)/dials,cy=12+(top-14)*(j+.5)/rows
          ctx.fillStyle=grey(0,.5)
          ctx.beginPath()
          ctx.arc(cx+2,cy+2,r*1.14,0,TAU)
          ctx.fill()
          ctx.fillStyle='#1c2022'
          ctx.beginPath()
          ctx.arc(cx,cy,r*1.12,0,TAU)
          ctx.fill()
          ctx.fillStyle=(i+j)%3===1?'#e9dfc0':'#e8ecea'
          ctx.beginPath()
          ctx.arc(cx,cy,r,0,TAU)
          ctx.fill()
          ctx.strokeStyle='#1c2022'
          for(let k=0;k<=20;k++) {
            const a=Math.PI*.75+k*Math.PI*1.5/20,long=k%5===0
            ctx.lineWidth=long?1.8:1
            ctx.beginPath()
            ctx.moveTo(cx+Math.cos(a)*r*.92,cy+Math.sin(a)*r*.92)
            ctx.lineTo(cx+Math.cos(a)*r*(long?.7:.8),cy+Math.sin(a)*r*(long?.7:.8))
            ctx.stroke()
          }
          ctx.strokeStyle='#c2331f'
          ctx.lineWidth=3
          ctx.beginPath()
          ctx.arc(cx,cy,r*.86,Math.PI*1.95,Math.PI*2.25)
          ctx.stroke()
          const a=Math.PI*.75+between(.15,.8)*Math.PI*1.5
          ctx.strokeStyle='#16191b'
          ctx.lineWidth=2
          ctx.beginPath()
          ctx.moveTo(cx-Math.cos(a)*r*.18,cy-Math.sin(a)*r*.18)
          ctx.lineTo(cx+Math.cos(a)*r*.74,cy+Math.sin(a)*r*.74)
          ctx.stroke()
          ctx.fillStyle='#16191b'
          ctx.beginPath()
          ctx.arc(cx,cy,r*.11,0,TAU)
          ctx.fill()
          ctx.fillRect(cx-r*.34,cy+r*.36,r*.68,r*.2)
          const shine=ctx.createLinearGradient(cx-r,cy-r,cx+r,cy+r)
          shine.addColorStop(0,grey(255,.34))
          shine.addColorStop(.4,grey(255,0))
          ctx.fillStyle=shine
          ctx.beginPath()
          ctx.arc(cx,cy,r,0,TAU)
          ctx.fill()
        }
        if(!switches) return
        const n=Math.max(4,Math.round(w/(h*.2))),y=h*.78
        for(let i=0;i<n;i++) {
          const x=14+(w-28)*(i+.5)/n,lamp=i%3===0
          if(labels) {
            ctx.fillStyle='#d9d3bd'
            ctx.fillRect(x-h*.07,y+h*.1,h*.14,h*.05)
            ctx.fillStyle='#2a2a2a'
            ctx.fillRect(x-h*.05,y+h*.118,h*.1,h*.014)
          }
          if(lamp) {
            ctx.fillStyle='#16191b'
            ctx.beginPath()
            ctx.arc(x,y,h*.05,0,TAU)
            ctx.fill()
            const glow=ctx.createRadialGradient(x-1,y-1,1,x,y,h*.04)
            glow.addColorStop(0,'#fff')
            glow.addColorStop(.4,lamps[(i/3|0)%lamps.length])
            glow.addColorStop(1,'#222')
            ctx.fillStyle=glow
            ctx.beginPath()
            ctx.arc(x,y,h*.04,0,TAU)
            ctx.fill()
          } else {
            ctx.fillStyle='#16191b'
            ctx.fillRect(x-h*.035,y-h*.045,h*.07,h*.09)
            const up=rng()<.5?-1:1
            ctx.strokeStyle=grey(0,.5)
            ctx.lineWidth=h*.035
            ctx.lineCap='round'
            ctx.beginPath()
            ctx.moveTo(x+1,y+1)
            ctx.lineTo(x+1,y+up*h*.06+1)
            ctx.stroke()
            ctx.strokeStyle='#cfd4d6'
            ctx.lineWidth=h*.028
            ctx.beginPath()
            ctx.moveTo(x,y)
            ctx.lineTo(x,y+up*h*.06)
            ctx.stroke()
          }
        }
      }
    },
    // Fuse board or breaker panel in an enamelled box.
    fuses({face=[58,64,66],cols=6,rows=2,handle='#b5321c',label='MAINS'}={}) {
      return (ctx,w,h)=>{
        ctx.fillStyle=rgb(...face)
        ctx.fillRect(0,0,w,h)
        clouds(ctx,w,h,8,.25,{lo:140})
        bevel(ctx,0,0,w,h,3,true,.4)
        ctx.fillStyle='#d9d3bd'
        ctx.fillRect(w*.08,h*.05,w*.5,h*.09)
        ctx.fillStyle='#22262a'
        ctx.font='bold '+Math.round(h*.07)+'px sans-serif'
        ctx.textBaseline='middle'
        ctx.fillText(label,w*.1,h*.098,w*.46)
        for(let j=0;j<rows;j++) for(let i=0;i<cols;i++) {
          const cw=(w*.84)/cols,ch=(h*.74)/rows,x=w*.08+i*cw,y=h*.2+j*ch
          ctx.fillStyle='#15181a'
          ctx.fillRect(x+2,y+2,cw-4,ch-6)
          ctx.fillStyle='#e6e1d2'
          ctx.fillRect(x+cw*.2,y+ch*.14,cw*.6,ch*.5)
          bevel(ctx,x+cw*.2,y+ch*.14,cw*.6,ch*.5,1.5,true,.4)
          ctx.fillStyle='#a8791f'
          ctx.fillRect(x+cw*.28,y+ch*.2,cw*.44,ch*.06)
          ctx.fillRect(x+cw*.28,y+ch*.52,cw*.44,ch*.06)
          ctx.fillStyle=(i+j*3)%4===1?'#ff6a3a':'#56e0a4'
          ctx.fillRect(x+cw*.38,y+ch*.72,cw*.24,ch*.1)
          ctx.fillStyle='#d9d3bd'
          ctx.fillRect(x+cw*.2,y+ch*.86,cw*.6,ch*.06)
        }
        ctx.fillStyle=grey(0,.4)
        ctx.fillRect(w*.72+2,h*.04+2,w*.2,h*.12)
        ctx.fillStyle=handle
        ctx.fillRect(w*.72,h*.04,w*.2,h*.12)
        bevel(ctx,w*.72,h*.04,w*.2,h*.12,2,true,.4)
      }
    },
    // Typed sheet with a heading, a rule and an optional stamp.
    sheet({page='#ece6d4',head='',stamp=null,ink='#3a3a3a',rows=12,ruled=false}={}) {
      return (ctx,w,h)=>{
        ctx.fillStyle=page
        ctx.fillRect(0,0,w,h)
        clouds(ctx,w,h,6,.14,{lo:170})
        paper(ctx,0,0,w,h)
        const m=w*.1
        ctx.fillStyle=ink
        if(head) {
          ctx.font='bold '+Math.round(h*.085)+'px sans-serif'
          ctx.textBaseline='top'
          ctx.fillText(head,m,h*.06,w-m*2)
          ctx.fillRect(m,h*.17,w-m*2,1.5)
        }
        const y=head?h*.22:h*.1,pitch=(h*.9-y)/rows
        if(ruled) {
          ctx.fillStyle=rgb(70,110,150,.35)
          for(let i=0;i<=rows;i++) ctx.fillRect(m*.5,y+i*pitch-pitch*.2,w-m,1)
          ctx.fillStyle=rgb(190,70,60,.45)
          ctx.fillRect(m*1.8,0,1,h)
        }
        typed(ctx,ruled?m*2.1:m,y,ruled?w-m*3:w-m*2,rows,pitch,ink)
        if(stamp) {
          ctx.save()
          ctx.translate(w*.66,h*.74)
          ctx.rotate(-.3)
          ctx.strokeStyle=rgb(170,40,30,.8)
          ctx.fillStyle=rgb(170,40,30,.8)
          ctx.lineWidth=2
          ctx.strokeRect(-w*.25,-h*.07,w*.5,h*.14)
          ctx.font='bold '+Math.round(h*.085)+'px sans-serif'
          ctx.textAlign='center'
          ctx.textBaseline='middle'
          ctx.fillText(stamp,0,0,w*.46)
          ctx.restore()
        }
        ctx.strokeStyle=grey(0,.25)
        ctx.strokeRect(.5,.5,w-1,h-1)
      }
    },
    // Chart of a coast or a valley: contours, soundings, a grid and one drawn course.
    chart({sea='#d6dfd6',land='#e3d6ac',ink='#51606a',course='#b5321c',title=''}={}) {
      return (ctx,w,h)=>{
        ctx.fillStyle=sea
        ctx.fillRect(0,0,w,h)
        ctx.strokeStyle=rgb(80,100,110,.3)
        ctx.lineWidth=1
        for(let i=1;i<8;i++) {
          ctx.beginPath()
          ctx.moveTo(w*i/8,0)
          ctx.lineTo(w*i/8,h)
          ctx.moveTo(0,h*i/8)
          ctx.lineTo(w,h*i/8)
          ctx.stroke()
        }
        const coast=[]
        for(let i=0;i<=12;i++) coast.push([w*i/12,h*(.42+.2*Math.sin(i*.9+1)+between(-.05,.05))])
        for(let k=0;k<5;k++) {
          ctx.beginPath()
          ctx.moveTo(0,0)
          for(const [x,y] of coast) ctx.lineTo(x,Math.max(0,y-k*h*.085))
          ctx.lineTo(w,0)
          if(k===0) {
            ctx.fillStyle=land
            ctx.fill()
          }
          ctx.strokeStyle=k?rgb(130,104,60,.5):ink
          ctx.lineWidth=k?1:2
          ctx.stroke()
        }
        ctx.fillStyle=ink
        ctx.font=Math.round(h*.045)+'px sans-serif'
        for(let i=0;i<26;i++) ctx.fillText(String(3+Math.floor(rng()*28)),rng()*w*.94,h*(.6+rng()*.38))
        const cx=w*.84,cy=h*.8,r=h*.12
        ctx.strokeStyle=ink
        ctx.lineWidth=1
        ctx.beginPath()
        ctx.arc(cx,cy,r,0,TAU)
        ctx.arc(cx,cy,r*.7,0,TAU)
        for(let i=0;i<16;i++) {
          const a=i*TAU/16,far=i%4?r*.86:r*1.15
          ctx.moveTo(cx+Math.cos(a)*r*.2,cy+Math.sin(a)*r*.2)
          ctx.lineTo(cx+Math.cos(a)*far,cy+Math.sin(a)*far)
        }
        ctx.stroke()
        ctx.strokeStyle=course
        ctx.lineWidth=2.4
        ctx.setLineDash([8,5])
        ctx.beginPath()
        ctx.moveTo(w*.08,h*.9)
        ctx.lineTo(w*.34,h*.72)
        ctx.lineTo(w*.52,h*.76)
        ctx.lineTo(w*.66,h*.6)
        ctx.stroke()
        ctx.setLineDash([])
        ctx.beginPath()
        ctx.arc(w*.66,h*.6,h*.03,0,TAU)
        ctx.stroke()
        if(title) {
          ctx.fillStyle='#f1ecdc'
          ctx.fillRect(w*.04,h*.05,w*.42,h*.13)
          ctx.strokeStyle=ink
          ctx.strokeRect(w*.04,h*.05,w*.42,h*.13)
          ctx.fillStyle=ink
          ctx.font='bold '+Math.round(h*.07)+'px sans-serif'
          ctx.textBaseline='middle'
          ctx.fillText(title,w*.06,h*.118,w*.38)
        }
        clouds(ctx,w,h,6,.16,{lo:160})
        ctx.fillStyle=grey(0,.1)
        ctx.fillRect(w/2-1,0,2,h)
        ctx.strokeStyle=grey(0,.35)
        ctx.strokeRect(.5,.5,w-1,h-1)
      }
    },
    // Cork board with pinned sheets, a photograph and a duty list.
    board({cork=[168,128,84],frame=[84,60,42],head='NOTICES'}={}) {
      return (ctx,w,h)=>{
        ctx.fillStyle=rgb(...frame)
        ctx.fillRect(0,0,w,h)
        bevel(ctx,0,0,w,h,3,true,.35)
        const f=Math.min(w,h)*.06
        ctx.fillStyle=rgb(...cork)
        ctx.fillRect(f,f,w-f*2,h-f*2)
        ctx.save()
        ctx.beginPath()
        ctx.rect(f,f,w-f*2,h-f*2)
        ctx.clip()
        speckle(ctx,w,h,1400,.34,1.4)
        recess(ctx,f,f,w-f*2,h-f*2)
        bevel(ctx,f,f,w-f*2,h-f*2,3,false,.45)
        const notes=Math.max(4,Math.round(w/h*4))
        for(let i=0;i<notes;i++) {
          const nw=between(.14,.22)*w*(4/notes)*.9+w*.05,nh=nw*between(1.1,1.5)
          const x=f+6+(w-f*2-12)*i/notes+between(0,6),y=f+6+between(0,Math.max(1,h-f*2-nh-12))
          ctx.save()
          ctx.translate(x+nw/2,y+nh/2)
          ctx.rotate(between(-.07,.07))
          ctx.fillStyle=grey(0,.16)
          ctx.fillRect(-nw/2+2,-nh/2+3,nw,nh)
          ctx.fillStyle=grey(0,.32)
          ctx.fillRect(-nw/2+1,-nh/2+1,nw,nh)
          if(i%4===2) {
            ctx.fillStyle='#e9e6dc'
            ctx.fillRect(-nw/2,-nh/2,nw,nh)
            const photo=ctx.createLinearGradient(0,-nh/2,0,nh/2)
            photo.addColorStop(0,'#8a8f8c')
            photo.addColorStop(.55,'#5a605e')
            photo.addColorStop(.56,'#34393a')
            photo.addColorStop(1,'#22262a')
            ctx.fillStyle=photo
            ctx.fillRect(-nw/2+3,-nh/2+3,nw-6,nh*.72)
          } else {
            ctx.fillStyle=['#ece6d4','#e4dcc0','#d8e0d8','#eed9b4'][i%4]
            ctx.fillRect(-nw/2,-nh/2,nw,nh)
            paper(ctx,-nw/2,-nh/2,nw,nh)
            if(i===0 && head) {
              ctx.fillStyle='#8f2f1a'
              ctx.font='bold '+Math.round(nw*.2)+'px sans-serif'
              ctx.textAlign='center'
              ctx.fillText(head,0,-nh*.26,nw*.86)
              typed(ctx,-nw*.4,-nh*.12,nw*.8,6,nh*.085)
            } else typed(ctx,-nw*.4,-nh*.36,nw*.8,8,nh*.09)
          }
          const yPin=-nh/2+5,cap=ctx.createRadialGradient(-1,yPin-1,.25,0,yPin,3)
          cap.addColorStop(0,'#f8f0cd')
          cap.addColorStop(.46,['#c2331f','#2f7f86','#d9a520'][i%3])
          cap.addColorStop(1,'#36211a')
          ctx.fillStyle=cap
          ctx.beginPath()
          ctx.arc(0,yPin,3,0,TAU)
          ctx.fill()
          ctx.restore()
        }
        ctx.restore()
      }
    },
    // A shelf of spines: ledgers, binders or tape boxes with paper labels.
    spines({colours=['#6d2f26','#2f4a5a','#3f5a3c','#7a6a3a','#4a3a52','#22282c'],back='#2a221c',label='#e4dcc0',lean=true,min=.045,max=.09,profile}={}) {
      return (ctx,w,h)=>{
        if(!profile) {
          ctx.fillStyle=back
          ctx.fillRect(0,0,w,h)
        }
        let x=2
        while(x<w-4) {
          const bw=Math.min(between(min,max)*w,w-x-2),bh=h*between(.72,.97),colour=colours[Math.floor(rng()*colours.length)]
          if(rng()<.07) {x+=bw*.7;continue}
          if(profile) {
            ctx.fillStyle=back
            ctx.fillRect(x,h-bh,bw,bh)
            profile.push([x/w,bh/h],[(x+bw-1)/w,bh/h])
          }
          ctx.save()
          if(lean && rng()<.08) {
            ctx.translate(x,h)
            ctx.rotate(.1)
            ctx.translate(-x,-h)
          }
          ctx.fillStyle=colour
          ctx.fillRect(x,h-bh,bw-1,bh)
          const round=ctx.createLinearGradient(x,0,x+bw,0)
          round.addColorStop(0,grey(0,.34))
          round.addColorStop(.12,grey(255,lean?.26:.1))
          round.addColorStop(.38,grey(255,.08))
          round.addColorStop(.76,grey(0,.06))
          round.addColorStop(1,grey(0,lean?.54:.33))
          ctx.fillStyle=round
          ctx.fillRect(x,h-bh,bw-1,bh)
          ctx.fillStyle=label
          ctx.fillRect(x+bw*.16,h-bh*.78,bw*.62,bh*.24)
          paper(ctx,x+bw*.16,h-bh*.78,bw*.62,bh*.24)
          ctx.fillStyle='#2a2a2a'
          for(let k=0;k<3;k++) ctx.fillRect(x+bw*.24,h-bh*(.74-k*.06),bw*.42,1.2)
          ctx.fillStyle=rgb(214,178,96,.59+.16*Math.sin(bh*3))
          ctx.fillRect(x,h-bh*.2,bw-1,1.5)
          ctx.fillRect(x,h-bh*.94,bw-1,1.5)
          ctx.restore()
          x+=bw
        }
        if(profile) ctx.globalCompositeOperation='source-atop'
        const shade=ctx.createLinearGradient(0,0,0,h*.3)
        shade.addColorStop(0,grey(0,.6))
        shade.addColorStop(1,grey(0,0))
        ctx.fillStyle=shade
        ctx.fillRect(0,0,w,h*.3)
      }
    },
    // Stencilled plate, crate end or hazard notice.
    stencil({base=[110,120,88],ink='#ece6d4',lines=['FRAGILE'],border=true,boards=0,hazard=false,mark=''}={}) {
      return (ctx,w,h)=>{
        ctx.fillStyle=rgb(...base)
        ctx.fillRect(0,0,w,h)
        if(boards) for(let i=0;i<boards;i++) {
          ctx.fillStyle=grey(i%2?255:0,.06+.05*rng())
          ctx.fillRect(0,h*i/boards,w,h/boards)
          ctx.fillStyle=grey(0,.45)
          ctx.fillRect(0,h*i/boards,w,1.5)
        }
        clouds(ctx,w,h,8,.3,{lo:130})
        if(hazard) {
          ctx.save()
          ctx.beginPath()
          ctx.rect(0,h*.82,w,h*.18)
          ctx.clip()
          for(let x=-h;x<w;x+=h*.2) {
            ctx.fillStyle='#1c1c1c'
            ctx.beginPath()
            ctx.moveTo(x,h)
            ctx.lineTo(x+h*.18,h*.82)
            ctx.lineTo(x+h*.28,h*.82)
            ctx.lineTo(x+h*.1,h)
            ctx.fill()
          }
          ctx.restore()
        }
        ctx.fillStyle=ink
        ctx.strokeStyle=ink
        ctx.textAlign='center'
        ctx.textBaseline='middle'
        const size=Math.min(h*.6/lines.length,w*.2)
        lines.forEach((text,i)=>{
          ctx.font='bold '+Math.round(i?size*.62:size)+'px sans-serif'
          ctx.fillText(text,w/2,h*(hazard?.42:.5)+(i-(lines.length-1)/2)*size*1.1,w*.84)
        })
        if(mark) {
          ctx.font='bold '+Math.round(h*.16)+'px monospace'
          ctx.textAlign='left'
          ctx.fillText(mark,w*.06,h*.14)
        }
        if(border) {
          ctx.lineWidth=Math.max(2,h*.025)
          ctx.strokeRect(w*.04,h*.07,w*.92,h*(hazard?.7:.86))
        }
        speckle(ctx,w,h,500,.3,2.5)
        bevel(ctx,0,0,w,h,2,true,.3)
      }
    },
    // Louvred vent or perforated speaker grille.
    grille({base=[70,78,82],holes=false,drain=false}={}) {
      return (ctx,w,h)=>{
        ctx.fillStyle=rgb(...base)
        ctx.fillRect(0,0,w,h)
        clouds(ctx,w,h,6,.25,{lo:140})
        const m=Math.min(w,h)*.1
        if(holes) {
          const step=Math.max(5,Math.min(w,h)/14)
          for(let y=m+step/2;y<h-m;y+=step) for(let x=m+step/2+((y/step|0)%2)*step/2;x<w-m;x+=step) {
            ctx.fillStyle='#0d1012'
            ctx.beginPath()
            ctx.arc(x,y,step*.3,0,TAU)
            ctx.fill()
            ctx.fillStyle=grey(255,.25)
            ctx.beginPath()
            ctx.arc(x+.8,y+.8,step*.3,.2,1.6)
            ctx.fill()
          }
        } else if(drain) {
          const pitch=(h-2*m)/9
          for(let i=0;i<9;i++) {
            const y=m+(i+.18)*pitch
            ctx.fillStyle='#9b9386'
            ctx.fillRect(m+2,y+pitch*.54,w-2*m-4,1.1)
            ctx.fillStyle='#0e0d0d'
            ctx.beginPath()
            ctx.roundRect(m+1,y,w-2*m-2,pitch*.58,1.3)
            ctx.fill()
          }
          recess(ctx,m,m,w-2*m,h-2*m)
        } else {
          const slat=Math.max(6,h/12)
          for(let y=m;y<h-m-1;y+=slat) {
            const shade=ctx.createLinearGradient(0,y,0,y+slat)
            shade.addColorStop(0,grey(255,.3))
            shade.addColorStop(.5,grey(0,.1))
            shade.addColorStop(.62,grey(0,.8))
            shade.addColorStop(1,grey(0,.5))
            ctx.fillStyle=shade
            ctx.fillRect(m,y,w-m*2,Math.min(slat,h-m-y))
          }
        }
        bevel(ctx,m,m,w-m*2,h-m*2,2,false,.5)
        for(const [x,y] of [[m/2,m/2],[w-m/2,m/2],[m/2,h-m/2],[w-m/2,h-m/2]]) screw(ctx,x,y,Math.max(2,m*.3))
        bevel(ctx,0,0,w,h,2,true,.4)
      }
    },
    // Cathode screen: rows of text, a trace or a block of camera feeds.
    screen({glass='#0a1a16',ink='#62ffd0',mode='text',head=''}={}) {
      return (ctx,w,h)=>{
        ctx.fillStyle='#1a1d1f'
        ctx.fillRect(0,0,w,h)
        const m=Math.min(w,h)*.07
        ctx.fillStyle=glass
        ctx.beginPath()
        ctx.roundRect(m,m,w-m*2,h-m*2,m)
        ctx.fill()
        ctx.save()
        ctx.clip()
        ctx.fillStyle=ink
        ctx.strokeStyle=ink
        if(head) {
          ctx.font='bold '+Math.round(h*.1)+'px monospace'
          ctx.textBaseline='top'
          ctx.fillText(head,m*1.8,m*1.6,w-m*4)
        }
        if(mode==='text') typed(ctx,m*1.8,h*.3,w-m*4,7,h*.085,ink)
        else if(mode==='trace') {
          ctx.globalAlpha=.3
          for(let i=1;i<6;i++) ctx.fillRect(m,h*i/6,w-m*2,1)
          for(let i=1;i<8;i++) ctx.fillRect(w*i/8,m,1,h-m*2)
          ctx.globalAlpha=1
          ctx.lineWidth=2
          ctx.beginPath()
          for(let x=m;x<w-m;x+=2) {
            const u=x/w*TAU
            ctx.lineTo(x,h*.6+Math.sin(u*3)*Math.sin(u*11+1)*h*.2)
          }
          ctx.stroke()
        } else {
          for(let i=0;i<4;i++) {
            const x=m*1.4+(i%2)*(w-m*2.8)/2,y=h*.26+(i>>1)*(h*.7-m)/2,cw=(w-m*2.8)/2-3,ch=(h*.7-m)/2-3
            ctx.globalAlpha=.25
            ctx.fillRect(x,y,cw,ch)
            ctx.globalAlpha=.6
            for(let k=0;k<4;k++) ctx.fillRect(x+rng()*cw*.7,y+ch*(.4+rng()*.4),cw*between(.1,.3),ch*between(.08,.3))
            ctx.globalAlpha=1
          }
        }
        ctx.globalAlpha=.12
        ctx.fillStyle='#000'
        for(let y=m;y<h-m;y+=3) ctx.fillRect(m,y,w-m*2,1)
        ctx.globalAlpha=1
        const shine=ctx.createLinearGradient(0,0,w,h)
        shine.addColorStop(0,grey(255,.16))
        shine.addColorStop(.35,grey(255,0))
        ctx.fillStyle=shine
        ctx.fillRect(0,0,w,h)
        ctx.restore()
        bevel(ctx,0,0,w,h,2,true,.4)
      }
    },
    // Tape reel seen from the side: flange, three windows, wound tape and a hub.
    reel({flange='#c9ced0',tape='#3a2a20',full=.8}={}) {
      return (ctx,w,h)=>{
        const cx=w/2,cy=h/2,r=w*.48
        ctx.clearRect(0,0,w,h)
        ctx.fillStyle=flange
        ctx.beginPath()
        ctx.arc(cx,cy,r,0,TAU)
        ctx.fill()
        const sheen=ctx.createLinearGradient(0,0,w,h)
        sheen.addColorStop(0,grey(255,.5))
        sheen.addColorStop(.5,grey(255,0))
        sheen.addColorStop(1,grey(0,.3))
        ctx.fillStyle=sheen
        ctx.beginPath()
        ctx.arc(cx,cy,r,0,TAU)
        ctx.fill()
        ctx.strokeStyle=grey(0,.4)
        ctx.lineWidth=2
        ctx.beginPath()
        ctx.arc(cx,cy,r-1,0,TAU)
        ctx.stroke()
        for(let i=0;i<3;i++) {
          const a=i*TAU/3
          ctx.save()
          ctx.beginPath()
          ctx.arc(cx,cy,r*.86,a+.22,a+TAU/3-.22)
          ctx.arc(cx,cy,r*.34,a+TAU/3-.4,a+.4,true)
          ctx.closePath()
          ctx.clip()
          ctx.fillStyle='#14181a'
          ctx.fillRect(0,0,w,h)
          ctx.fillStyle=tape
          ctx.beginPath()
          ctx.arc(cx,cy,r*(.34+.52*full),0,TAU)
          ctx.fill()
          ctx.strokeStyle=grey(255,.1)
          ctx.lineWidth=1
          for(let k=1;k<7;k++) {
            ctx.beginPath()
            ctx.arc(cx,cy,r*(.34+.52*full*k/7),0,TAU)
            ctx.stroke()
          }
          ctx.restore()
        }
        ctx.fillStyle='#8f9699'
        ctx.beginPath()
        ctx.arc(cx,cy,r*.2,0,TAU)
        ctx.fill()
        ctx.fillStyle='#14181a'
        for(let i=0;i<3;i++) {
          ctx.beginPath()
          ctx.arc(cx+Math.cos(i*TAU/3+.5)*r*.11,cy+Math.sin(i*TAU/3+.5)*r*.11,r*.035,0,TAU)
          ctx.fill()
        }
        ctx.beginPath()
        ctx.arc(cx,cy,r*.045,0,TAU)
        ctx.fill()
      }
    },
    // Draw in metres on the 3.7 by 1.24 m panel. The glass lamps and cord ends share this grid.
    jacks({face=[44,36,30],cols=10,rows=6}={}) {
      return (ctx,w,h)=>{
        ctx.fillStyle=rgb(...face)
        ctx.fillRect(0,0,w,h)
        clouds(ctx,w,h,18,.3,{lo:130,stretch:.15})
        bevel(ctx,0,0,w,h,3,true,.24)
        recess(ctx,0,0,w,h)
        ctx.translate(w/2,h/2)
        ctx.scale((w-3)/3.7,(h-3)/1.24)
        const disc=(x,y,r,c)=>{
          ctx.fillStyle=c
          ctx.beginPath()
          ctx.arc(x,y,r,0,TAU)
          ctx.fill()
        }
        for(let j=0;j<rows;j++) {
          const y=.37-(rows-1-j)*.17
          ctx.fillStyle='#bdb191'
          ctx.fillRect(-1.66,y+.123,3.32,.023)
          for(let i=0;i<cols;i++) {
            const x=.015+(i-(cols-1)/2)*.33
            const brass=ctx.createLinearGradient(x-.016,y+.023,x+.016,y+.11)
            brass.addColorStop(0,'#f3da91')
            brass.addColorStop(.44,'#a27637')
            brass.addColorStop(.7,'#69451d')
            brass.addColorStop(1,'#c69a50')
            disc(x,y+.075,.044,'#130e0a')
            disc(x,y+.07,.039,brass)
            disc(x,y+.07,.023,'#0c0a08')
            const on=rng()<.16
            disc(x,y,.023,on?(rng()<.3?'#ff6a3a':'#fff0b0'):'#50473b')
          }
        }
      }
    },
    // Woven rug with a border and a field of small lozenges.
    rug({field=[138,58,42],border=[214,186,128],accent=[40,56,70]}={}) {
      return (ctx,w,h)=>{
        const m=h*.1,dx=(w-2*m)/9,dy=(h-2*m)/6
        ctx.fillStyle=rgb(...border)
        ctx.fillRect(0,0,w,h)
        ctx.fillStyle=rgb(...accent)
        ctx.fillRect(m*.4,m*.52,w-m*.8,h-m*1.04)
        ctx.fillStyle=rgb(...field)
        ctx.fillRect(m,m,w-m*2,h-m*2)
        // Fit the same nine by six diamonds to the weft. The last row stays inside the border.
        for(let i=0;i<6;i++) for(let j=0;j<9;j++) {
          const x=m+dx*(j+.5),y=m+dy*(i+.5),bend=Math.sin(3*x+y)
          ctx.fillStyle=rgb(...((i+j)%2?border:accent))
          for(let k=-5.25;k<=5.25;k+=.5) {
            const r=(5.8-Math.abs(k))*(.8+bend*.065)
            ctx.fillRect(x-r+.09*bend*k,Math.floor(y)+k+.25,r*2,.5)
          }
        }
        clouds(ctx,w,h,6,.44,{lo:130})
        for(let i=0;i<w;i+=.5) {
          const yarn=Math.sin(i*i*.135)+Math.sin(i*1.72)
          ctx.fillStyle=grey(yarn<0?0:220,.036*Math.abs(yarn))
          ctx.fillRect(i,0,.5,h)
        }
        for(let y=0;y<h;y+=.5) {
          const weft=Math.sin(y*y*.51)+Math.sin(y*2.43)
          ctx.fillStyle=grey(weft<0?0:207,.043*Math.abs(weft))
          ctx.fillRect(0,y,w,.5)
        }
        for(const side of [0,h]) {
          const s=side?-1:1
          ctx.clearRect(0,side,w,s*4)
          for(let x=2;x<w;x+=5) {
            const twist=Math.sin(x*x*.18+side),tip=side+s*(.94+.84*Math.sin(x*3+side))
            ctx.fillStyle=rgb(...border.map(c=>c*(.81+.17*twist)))
            ctx.beginPath()
            ctx.moveTo(x-1,side+s*5)
            ctx.lineTo(x+twist-.3,tip)
            ctx.lineTo(x+twist+.5,tip)
            ctx.lineTo(x+twist+.65,tip+s*1.6)
            ctx.lineTo(x+twist+1.1,tip)
            ctx.lineTo(x+twist+1.75,tip+.55*s*twist)
            ctx.lineTo(x+3,side+s*5)
            ctx.fill()
          }
        }
      }
    },
    // Riveted number plate or name board.
    plate({base=[40,48,52],ink='#e9e2cf',text='03',small=''}={}) {
      return (ctx,w,h)=>{
        ctx.fillStyle=rgb(...base)
        ctx.fillRect(0,0,w,h)
        clouds(ctx,w,h,6,.25,{lo:140})
        bevel(ctx,0,0,w,h,3,true,.4)
        ctx.fillStyle=ink
        ctx.textAlign='center'
        ctx.textBaseline='middle'
        ctx.font='bold '+Math.round(h*(small?.46:.6))+'px sans-serif'
        ctx.fillText(text,w/2,h*(small?.42:.54),w*.84)
        if(small) {
          ctx.font='bold '+Math.round(h*.16)+'px sans-serif'
          ctx.fillText(small,w/2,h*.8,w*.84)
        }
        for(const [x,y] of [[8,8],[w-8,8],[8,h-8],[w-8,h-8]]) screw(ctx,x,y,3)
        speckle(ctx,w,h,300,.25,2)
      }
    },
    // Knotted net hung in folds. The gaps are transparent.
    net({cord=[58,92,70],mesh=14}={}) {
      return (ctx,w,h)=>{
        ctx.clearRect(0,0,w,h)
        // The atlas clips one and a half pixels from both sides. Close the twine at that seam.
        const repeat=w-3,step=repeat/Math.round(repeat/mesh),turn=2*Math.PI/repeat
        for(let k=0;k<2;k++) for(let i=-h;i<w+h;i+=step) {
          ctx.beginPath()
          for(let y=0;y<=h+4;y+=4) {
            const u=i+(k?y:h-y)*.53
            const sag=Math.sin(y/h*Math.PI)*(8*Math.sin(2*u*turn)+4*Math.sin(i*turn))
            ctx.lineTo(u+sag,y+1.2*Math.sin(15*u*turn))
          }
          ctx.lineWidth=3.7
          ctx.strokeStyle=rgb(...cord.map(v=>v*(k?.72:.49)))
          ctx.stroke()
          ctx.lineWidth=1.8
          ctx.strokeStyle=rgb(...cord.map(v=>v*(k?1.63:1.16)))
          ctx.stroke()
        }
        for(let i=0;i<6;i++) {
          const x=w*(i+.5)/6
          const fold=ctx.createLinearGradient(x-w/12,0,x+w/12,0)
          fold.addColorStop(0,grey(0,.5))
          fold.addColorStop(.5,grey(0,0))
          fold.addColorStop(1,grey(0,.5))
          ctx.globalCompositeOperation='source-atop'
          ctx.fillStyle=fold
          ctx.fillRect(x-w/12,0,w/6,h)
        }
        ctx.globalCompositeOperation='source-over'
        ctx.fillStyle=rgb(150,126,84)
        ctx.fillRect(0,0,w,5)
        ctx.fillStyle=grey(0,.4)
        ctx.fillRect(0,5,w,2)
      }
    },
    // Soft patch for `shade` and `light`: a round pool, a band that fades down or a dark border.
    soft({colour=[0,0,0],alpha=.6,shape='round'}={}) {
      return (ctx,w,h)=>{
        ctx.clearRect(0,0,w,h)
        const stop=(g,at,a)=>g.addColorStop(at,rgb(...colour,a))
        if(shape==='round' && !colour.some(Boolean)) {
          // A load casts a broad footprint. Keep the edge soft at the corners and clear at the cell border.
          ctx.fillStyle=grey(0,1-(1-alpha)**(1/18))
          for(let k=0;k<18;k++) {
            const inset=.035+.3*(k+.5)/18
            const r=Math.min(w,h)*(.31-.65*inset)
            ctx.beginPath()
            ctx.roundRect(w*inset,h*inset,w*(1-2*inset),h*(1-2*inset),r)
            ctx.fill()
          }
        } else if(shape==='round') {
          ctx.translate(w/2,h/2)
          ctx.scale(w/2,h/2)
          const pool=ctx.createRadialGradient(0,0,0,0,0,1)
          stop(pool,0,alpha)
          stop(pool,.35,alpha*.7)
          stop(pool,.75,alpha*.16)
          stop(pool,.96,0)
          ctx.fillStyle=pool
          ctx.fillRect(-1,-1,2,2)
        } else if(shape==='band') {
          const band=ctx.createLinearGradient(0,2,0,h-2)
          stop(band,0,alpha)
          stop(band,.5,alpha*.3)
          stop(band,1,0)
          ctx.fillStyle=band
          ctx.fillRect(0,2,w,h-4)
        } else {
          for(const [x0,y0,x1,y1] of [[0,0,w*.4,0],[w,0,w*.6,0],[0,0,0,h*.4],[0,h,0,h*.6]]) {
            const edge=ctx.createLinearGradient(x0,y0,x1,y1)
            stop(edge,0,alpha)
            stop(edge,.08,alpha*.8)
            stop(edge,.29,alpha*.32)
            stop(edge,.59,alpha*.08)
            stop(edge,1,0)
            ctx.fillStyle=edge
            ctx.fillRect(0,0,w,h)
          }
        }
      }
    },
    // Steel locker or cabinet front with vents, a card holder and a latch.
    locker({base=[96,112,104],doors=2}={}) {
      return (ctx,w,h)=>{
        ctx.fillStyle=rgb(...base)
        ctx.fillRect(0,0,w,h)
        clouds(ctx,w,h,8,.31,{lo:140})
        for(let i=0;i<doors;i++) {
          const x=w*i/doors+3,dw=w/doors-6
          const sheen=ctx.createLinearGradient(x,0,x+dw,0)
          sheen.addColorStop(0,'#10191c85')
          sheen.addColorStop(.12,'#d0e4e832')
          sheen.addColorStop(.48,'#e7e8d90a')
          sheen.addColorStop(.91,'#11191c26')
          sheen.addColorStop(1,'#131b2166')
          ctx.fillStyle=sheen
          ctx.fillRect(x,3,dw,h-6)
          bevel(ctx,x-1,2,dw+2,h-4,1,false,.54)
          bevel(ctx,x,3,dw,h-6,1.5,true,.31)
          // Each vent is pressed out of the door. The upper lip catches light over the slot.
          for(let k=0;k<5;k++) {
            const y=h*(.07+k*.028),pitch=h*.026
            const vent=ctx.createLinearGradient(0,y,0,y+pitch)
            vent.addColorStop(0,grey(255,.05))
            vent.addColorStop(.36,grey(255,.48))
            vent.addColorStop(.53,grey(255,.24))
            vent.addColorStop(.58,grey(0,.87))
            vent.addColorStop(1,grey(0,.47))
            ctx.fillStyle=vent
            ctx.beginPath()
            ctx.roundRect(x+dw*.22,y,dw*.56,pitch,[pitch*.45,pitch*.45,1,1])
            ctx.fill()
          }
          ctx.fillStyle='#e4dcc0'
          ctx.fillRect(x+dw*.3,h*.27,dw*.4,h*.06)
          bevel(ctx,x+dw*.3,h*.27,dw*.4,h*.06,1,false,.34)
          ctx.fillStyle='#2a2a2a'
          ctx.fillRect(x+dw*.36,h*.292,dw*.28,2)
          const handle=x+dw*.8,metal=ctx.createLinearGradient(handle,0,handle+dw*.09,0)
          metal.addColorStop(0,'#525f66')
          metal.addColorStop(.32,'#e4e3d8')
          metal.addColorStop(.7,'#adb7bb')
          metal.addColorStop(1,'#535e62')
          ctx.fillStyle=grey(0,.5)
          ctx.fillRect(handle+1,h*.48+2,dw*.09,h*.09)
          ctx.fillStyle=metal
          ctx.beginPath()
          ctx.roundRect(handle,h*.48,dw*.09,h*.09,1.3)
          ctx.fill()
          for(let k=0;k<8;k++) {
            ctx.fillStyle=rgb(40,30,24,between(.08,.23))
            const u=rng()*dw,y=h*between(.6,.98),len=Math.min(dw-u,between(4,14))
            ctx.beginPath()
            ctx.moveTo(x+u,y)
            ctx.lineTo(x+u+len,y+.8)
            ctx.lineTo(x+u,y+1.6)
            ctx.fill()
          }
        }
        const grime=ctx.createLinearGradient(0,h*.78,0,h)
        grime.addColorStop(0,grey(0,0))
        grime.addColorStop(.78,grey(0,.22))
        grime.addColorStop(1,grey(0,.66))
        ctx.fillStyle=grime
        ctx.fillRect(0,h*.78,w,h*.22)
      }
    }
  }

  // Reserve more pixels for a close view without changing the dimensions the painter uses.
  function closeup(name,w,h,scale,draw) {
    return [name,w*scale,h*scale,ctx=>{
      ctx.scale(scale,scale)
      draw(ctx,w,h)
    }]
  }

  // Pack cells in rows. A fixed slot fills a gap without changing the order of the paint or its random values.
  function atlas(size,cells) {
    const where={}
    const map=texture(size,ctx=>{
      let x=0,y=0,row=0
      for(const [name,w,h,draw,slot] of cells) {
        if(!slot && x+w>size) {
          x=0
          y+=row
          row=0
        }
        const [u,v]=slot || [x,y]
        if(u+w>size || v+h>size) throw new Error('Atlas is full at '+name)
        ctx.save()
        ctx.translate(u,v)
        ctx.beginPath()
        ctx.rect(0,0,w,h)
        ctx.clip()
        draw(ctx,w,h)
        ctx.restore()
        where[name]=[(u+1.5)/size,1-(v+h-1.5)/size,(u+w-1.5)/size,1-(v+1.5)/size]
        if(slot) continue
        x+=w
        row=Math.max(row,h)
      }
    })
    map.anisotropy=4
    return {map,where}
  }
  // Flat faces from an atlas. `quad` takes the light of the room and `glow` is self-lit.
  // `shade` darkens and `light` brightens what lies behind it, for contact shadows and light pools.
  // A yaw of zero faces +z. A pitch of -PI/2 lays the face on a table and PI/2 fixes it to a ceiling.
  function decals(parent,{map,where}) {
    const lists=[[],[],[],[]]
    const place=list=>(name,x,y,z,w,h,yaw=0,pitch=0,roll=0)=>{
      const [u0,v0,u1,v1]=where[name],face=new T.PlaneGeometry(w,h).toNonIndexed(),uv=face.attributes.uv
      for(let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)?u1:u0,uv.getY(i)?v1:v0)
      face.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,roll,'YXZ')),new T.Vector3(1,1,1)))
      list.push(face)
    }
    const [quad,glow,shade,light]=lists.map(place)
    // A thin panel on a wall with a painted face: an open door leaf, a cabinet or a framed board.
    function slab(batch,colour,name,x,y,z,w,h,yaw=0,depth=.05,face=quad) {
      const nx=Math.sin(yaw),nz=Math.cos(yaw),along=Math.abs(nz)>.5
      batch.box(colour,x,y,z,along?w:depth,h,along?depth:w)
      face(name,x+nx*(depth/2+.004),y,z+nz*(depth/2+.004),w-.03,h-.03,yaw)
    }
    function finish() {
      const offset={polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}
      const veil={...offset,transparent:true,depthWrite:false}
      const materials=[new T.MeshLambertMaterial({map,alphaTest:.5,...offset}),new T.MeshBasicMaterial({map,alphaTest:.5,...offset}),
        new T.MeshBasicMaterial({map,...veil}),new T.MeshBasicMaterial({map,...veil,blending:T.AdditiveBlending,fog:false})]
      return lists.map((list,i)=>{
        if(!list.length) return null
        const model=new T.Mesh(mergeGeometries(list),materials[i])
        model.receiveShadow=i===0
        model.renderOrder=i>1?1:0
        parent.add(model)
        return model
      })
    }
    return {quad,glow,shade,light,slab,finish}
  }
  return {surface,skin,paint,atlas,decals,closeup,rng}
}
