import * as T from 'three'
import { ground, level, eye } from './mission.js'

const front=new T.Vector3(0,0,1),along=new T.Vector3(),middle=new T.Vector3()
const facing=new T.Quaternion(),spin=new T.Quaternion()

function painted(draw) {
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=128
  draw(canvas.getContext('2d'))
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  return map
}
function mottling(seed) {
  const grit=Float32Array.from({length:128*128},()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5)
  function patch(x,y) {
    const i=Math.floor(x)+128*Math.floor(y),u=x%1,v=y%1
    return (1-v)*((1-u)*grit[i]+u*grit[i+1])+v*((1-u)*grit[i+128]+u*grit[i+129])
  }
  return {grit,patch}
}

const ringTexture=()=>painted(ctx=>{
  const image=ctx.createImageData(128,128),pixels=image.data
  const {grit,patch}=mottling(281)
  for(let i=0;i<grit.length;i++) {
    const u=i%128,v=i>>7,x=u-63.5,y=v-63.5
    const roll=patch(u/22,v/22),chop=patch(19+u/6,25+v/6)
    const crest=(Math.hypot(x,y)+7*roll+2.8*chop-48)/6.9
    // Only parts of the moving edge reflect the sky.
    pixels[4*i]=pixels[4*i+1]=pixels[4*i+2]=255
    pixels[4*i+3]=193*Math.max(0,1-crest*crest)*(.59+.008*y+1.29*roll+.75*chop)
  }
  ctx.putImageData(image,0,0)
})

function ripple() {
  const map=painted(ctx=>{
    // The inner crest is at radius .18, or 23 pixels. The advancing rim stays on the flat outer row.
    const image=ctx.createImageData(128,128),pixels=image.data
    const band=(d,w)=>Math.max(0,1-(d/w)**2)
    const {grit,patch}=mottling(613)
    for(let i=0;i<grit.length;i++) {
      const u=i%128,v=i>>7,x=u-63.5,y=v-63.5
      const roll=patch(u/13,v/13),foam=patch(18+u/5,21+v/5)
      const chop=patch(35+u/2,43+v/2)
      const d=Math.hypot(x,y)+10*roll+4.2*foam+1.8*chop+grit[i]
      const broken=Math.max(0,.31+2.08*roll+1.35*foam+1.16*grit[i])
      const froth=Math.max(0,.28+chop+.83*grit[i])
      pixels[4*i]=255*band(d-23,10)*(.46+froth)
      pixels[4*i+1]=255*(band(d-53,2.9)*broken+band(d-28,17)*froth*Math.max(0,.53+1.2*foam))
      pixels[4*i+2]=255*(band(d-49,4.1)+.6*band(d-16,6))*broken
      pixels[4*i+3]=255
    }
    ctx.putImageData(image,0,0)
  })
  map.colorSpace=T.NoColorSpace
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{map:{value:map}},
    vertexShader:`
      varying vec2 tile,fade;
      void main(){
        tile=uv;
        fade=instanceColor.rg;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D map;
      varying vec2 tile,fade;
      void main(){
        vec3 wave=texture2D(map,tile).rgb;
        float foam=wave.r*(1.-smoothstep(.19,.72,fade.y))+wave.g*(.59+.41*fade.y);
        float trough=wave.b*.59;
        vec3 white=${level.id===3?'vec3(.38,.52,.62)':'vec3(.78,.93,1.)'};
        vec3 color=mix(vec3(.009,.033,.048),white,foam/max(.001,foam+trough));
        gl_FragColor=vec4(color,min(1.,foam+trough)*fade.x);
        #include <colorspace_fragment>
      }`
  })
  material.map=map
  return material
}

function dropCrowns(scene,capacity) {
  const crown=new T.BufferGeometry(),vertices=[]
  for(let i=0;i<13;i++) {
    const a=i*Math.PI*2/13,b=(i+1)*Math.PI*2/13
    const x=Math.cos(a),z=Math.sin(a),u=Math.cos(b),v=Math.sin(b)
    const left=.13+.052*Math.cos(5*a),right=.13+.052*Math.cos(5*b)
    const h=.21+.36*(.5+.5*Math.sin(i*8))**2,r=.47+.07*Math.cos(i*5)
    // A thin sheet carries the pointed tips. A bead breaks off each one.
    vertices.push(x*.3,left,z*.3,x*.37-z*.09,h,z*.37+x*.09,u*.3,right,v*.3,
      x*.19,0,z*.19,x*.3,left,z*.3,u*.3,right,v*.3,
      x*.19,0,z*.19,u*.3,right,v*.3,u*.19,0,v*.19,
      x*r,h+.04,z*r,x*r-z*.039,h*1.25+.06,z*r+x*.039,x*r+z*.038,h+.08,z*r-x*.038)
  }
  crown.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  const crowns=pool(scene,capacity,crown,new T.MeshBasicMaterial({color:0xc1ddf1,side:T.DoubleSide,
    transparent:true,opacity:.36,blending:T.AdditiveBlending,depthWrite:false}))
  crowns.material.forceSinglePass=true
  return crowns
}
// A bullet lifts the inner edge of its own ripple. Rain keeps its separate small crowns.
function splashes(scene,capacity,rain=false) {
  const wave=rain?new T.PlaneGeometry():new T.RingGeometry(.02,.5,16,3)
  if(!rain) for(let i=0;i<=16;i++) {
    const a=i*Math.PI/8
    wave.attributes.position.setZ(17+i,.49+.24*Math.cos(3*a)+.21*Math.sin(7*a)+.11*Math.sin(5*a))
  }
  const rings=pool(scene,capacity,wave.rotateX(-Math.PI/2),
    rain?new T.MeshBasicMaterial({toneMapped:false,map:ringTexture(),color:0xcfe4f4,transparent:true,blending:T.AdditiveBlending,depthWrite:false}):ripple())
  if(!rain) rings.renderOrder=.5 // Above the transparent stream and under the spray.
  const crowns=rain && dropCrowns(scene,capacity)
  const matrix=new T.Matrix4(),fade=new T.Color()
  function rainPose(p,w,h) {
    // Turn the reflections with each drop, follow the slope and lean downwind.
    const x=p.cos*w,z=p.sin*w
    return matrix.set(x,.16*h,z,p.x, x*p.slope,h,z*p.slope,p.y, -z,0,x,p.z, 0,0,0,1)
  }
  function draw(pos,f,size,ring,angle=0) {
    const w=size*(.24+.76*(rain?f:Math.sqrt(f)))
    if(ring && rings.count<capacity) {
      if(rain) {
        rainPose(pos,w,1)
        const glint=(.2+size)*(1-f*f),lamp=pos.light
        fade.setRGB(glint*(.65+.95*lamp),glint*(.82+.3*lamp),glint*(1-.43*lamp))
      } else {
        const height=f<.56?.24*Math.sin(f*Math.PI/.56)*(1-.55*f):0
        matrix.makeRotationY(angle).scale(along.set(w,height,w*(1-.12*f)))
        fade.setRGB(.92*(1-f*f),f,0)
      }
      rings.setMatrixAt(rings.count,matrix.setPosition(pos.x,pos.y,pos.z))
      rings.setColorAt(rings.count++,fade)
      rings.instanceMatrix.needsUpdate=rings.instanceColor.needsUpdate=true
    }
    if(rain && f<.54 && crowns.count<capacity) {
      const t=f/.54,height=size*4*t*(1-t)*(.67-.35*t)
      crowns.setMatrixAt(crowns.count++,rainPose(pos,size*(.2+.36*t),height))
      crowns.instanceMatrix.needsUpdate=true
    }
  }
  rings.setColorAt(0,white)
  return {draw,clear(){rings.count=0;if(rain) crowns.count=0}}
}

function createSplashes(scene,covered) {
  const size=216,spray=splashes(scene,size,true)
  const drops=Array.from({length:size},()=>({x:0,y:-99,z:0,age:0,span:0}))
  function land(drop,ring) {
    const {x,z}=drop
    if(covered(x,z)) {drop.y=-99;return}
    // The walkable ground stops at the quay. The dock continues past the slip.
    let y=ground(x,z)
    drop.slope=0
    if(x>=44 && x<50 && Math.abs(z-45)<5.8) y=.01
    else if(x<47 && Math.abs(z-61)<4) y=.02
    else if(x>44 || z<(x<-12?-40:-38)) y=waterHeight(x,z)
    else if(y>0 && y<3.2) {
      drop.slope=x<20?3.2/8.5:-3.2/9
      y+=.075 // Gangway planks sit above the walking line.
    } else if(y<0 && y>-2.4) {
      drop.slope=-.4
      y+=.012
    }
    drop.y=y+.006
    if(ring) {
      drop.light=0
      for(const [u,v] of level.lamps) drop.light=Math.max(drop.light,1-((x-u)**2+(z-v)**2)*.042)
    }
  }
  return (p,dt)=>{
    spray.clear()
    for(let i=0;i<size;i++) {
      const drop=drops[i]
      drop.age+=dt
      if(drop.age>=drop.span) {
        // Place more drops close to the player, where the crown is visible.
        const a=Math.random()*6.28,r=1.6+8*Math.random()
        drop.sin=Math.sin(a)
        drop.cos=Math.cos(a)
        drop.x=p.x+drop.sin*r
        drop.z=p.z+drop.cos*r
        land(drop,i%6===0)
        drop.age=drop.span?0:Math.random()*.22
        drop.span=.22+Math.random()*.2
        drop.size=(.122+.9*(drop.span-.22))*(drop.y<-2.7?1.25:1)
      }
      if(drop.y>-90) spray.draw(drop,drop.age/drop.span,drop.size,i%6===0)
    }
  }
}

const saturate=t=>Math.max(0,Math.min(1,t))
const holeTexture=()=>painted(ctx=>{
  const image=ctx.createImageData(128,128),pixels=image.data
  const {grit,patch}=mottling(173)
  for(let i=0;i<grit.length;i++) {
    const u=i%128,v=i>>7,x=u-63.5,y=v-63.5,r=Math.hypot(x,y)
    // A small pit opens onto broken aggregate. Dust lets the wall show through.
    const flake=patch(u/13,v/13),stone=patch(17+u/4,21+v/4),grain=grit[i]
    const pit=saturate((9-r+6*stone+2*grain)/5)
    const chip=saturate((23-r+26*flake+10*stone+5*grain)/4)
    const face=45*(.3*x+y)/(r+2)+83*stone+60*grain
    const shade=17+(1-pit)*(109+chip*face+22*grain)
    pixels[4*i]=shade+5
    pixels[4*i+1]=shade+2
    pixels[4*i+2]=shade-4
    pixels[4*i+3]=115*pit+157*chip+75*saturate(1-r/62)**2*(1+flake+grain)
  }
  ctx.putImageData(image,0,0)
})
const scorchTexture=()=>painted(ctx=>{
  // Vary the ash at three scales, from loose patches down to individual grains.
  const image=ctx.createImageData(128,128),pixels=image.data
  const {grit,patch}=mottling(71)
  for(let i=0;i<grit.length;i++) {
    const x=i%128,y=i>>7,r=Math.hypot(x-63.5,y-63.5)/62
    const soot=patch(x/16,y/16),ash=patch(37+(x+.4*y)/5,49+(y-.4*x)/5)
    const density=1.1-1.32*r+.96*soot+.64*ash+.38*grit[i]
    const shade=37+31*r-28*soot+22*grit[i]
    pixels[4*i]=shade+4
    pixels[4*i+1]=shade
    pixels[4*i+2]=shade-3
    pixels[4*i+3]=198*Math.min(1,density)*Math.max(0,1-r*r)
  }
  ctx.putImageData(image,0,0)
})

// Every pool has a fixed size. The oldest entry is replaced first.
function pool(scene,size,geometry,material) {
  const mesh=new T.InstancedMesh(geometry,material,size)
  mesh.frustumCulled=false
  mesh.count=0
  scene.add(mesh)
  return mesh
}

const up=new T.Vector3(0,1,0),normal=new T.Vector3(),point=new T.Vector3()
const tint=new T.Color(),white=new T.Color()
const start={SR4:-1.04,K9:-.76,V9:-.79,M12:-.97}
const power={SR4:.45,V9:.26,K9:9,M12:16}

// Each tile contains the light from the right, above and in front, or emitted fire.
function atlas(name) {
  const map=new T.TextureLoader().load('./assets/tex/'+name+'.webp')
  map.generateMipmaps=false
  map.minFilter=T.LinearFilter
  return map
}
export function loadEffects() {
  return {clouds:atlas('smoke'),flames:atlas('fire')}
}
function volume(scene,size,map,sun,fire=false) {
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{sheet:{value:map},sun:{value:sun.color.clone().multiplyScalar(sun.intensity)},
      direction:{value:sun.position.clone().sub(sun.target.position).normalize()}},
    defines:fire?{FLAME:1}:{},
    vertexShader:`
      uniform vec3 direction;
      varying vec2 tile;
      varying vec4 colorFade, frameLight;
      varying float clearance,softness;
      void main(){
        vec4 shape=instanceMatrix[0], plane=instanceMatrix[1];
        float c=cos(shape.z),s=sin(shape.z);
        mat2 turn=mat2(c,s,-s,c);
        vec4 center=viewMatrix*vec4(instanceMatrix[3].xyz,1.);
        vec2 offset=turn*(position.xy*shape.xy);
        bool column=shape.y>shape.x;
        #ifndef FLAME
          // The four jets already follow their projected velocity.
          column=shape.y!=shape.x && shape.y>.31*shape.x && shape.w<12.;
        #endif
        if(column){
          // Project a round column. Viewed end-on, its height falls to its diameter.
          vec3 axis=mat3(viewMatrix)*plane.xyz;
          float along=dot(axis,center.xyz);
          float endOn=clamp(along*along/max(.0001,dot(center.xyz,center.xyz)),0.,1.);
          float height=sqrt(mix(shape.y*shape.y,shape.x*shape.x,endOn));
          vec2 rise=axis.xy*(-center.z)+center.xy*axis.z;
          #ifdef FLAME
            rise=turn*rise;
          #endif
          // Smoke rolls inside the column. Its long axis stays with the flow.
          vec2 p=turn*position.xy;
          offset=shape.x*p+rise*((height-shape.x)*dot(p,rise)/max(.0001,dot(rise,rise)));
        }
        softness=instanceMatrix[3].w;
        // Cull very close clouds before a single quad can fill the screen.
        float nearFade=smoothstep(.08,.52,-center.z/shape.y);
        offset*=nearFade;
        // Bow the middle of the cloud towards the eye so a nearby edge cuts into it.
        float depth=.095*min(shape.x,shape.y)*max(0.,1.-4.*dot(position.xy,position.xy))*nearFade;
        gl_Position=projectionMatrix*(center+vec4(offset,depth,0.));
        vec3 delta=vec3(offset,depth)*mat3(viewMatrix);
        clearance=(dot(delta,plane.xyz)+plane.w)/shape.y;
        vec3 light=mat3(viewMatrix)*direction;
        light.xy=light.xy*turn;
        frameLight=vec4(light,shape.w);
        colorFade=instanceMatrix[2];
        colorFade.a*=nearFade;
        tile=uv*.974+.013;
      }`,
    fragmentShader:`
      uniform sampler2D sheet;
      uniform vec3 sun;
      varying vec2 tile;
      varying vec4 colorFade, frameLight;
      varying float clearance,softness;
      vec4 sampleTile(float n){
        return texture2D(sheet,(tile+vec2(mod(n,4.),3.-floor(n*.25)))*.25);
      }
      void main(){
        float f=frameLight.w,t=fract(f);
        vec4 a=sampleTile(floor(f)),b=sampleTile(ceil(f));
        // Empty pixels in the next frame must not darken the edge of the plume.
        float opacity=mix(a.a,b.a,t);
        vec4 gas=vec4(mix(a.rgb,b.rgb,t*b.a/max(.001,opacity)),opacity);
        #ifdef FLAME
          vec3 rgb=gas.rgb*gas.rgb*1.37;
          if(colorFade.g>colorFade.r*3.) rgb=vec3(gas.g,gas.r,gas.r)*1.7;
          gas.a*=smoothstep(.08,.36,gas.r);
        #else
          if(softness>0.){
            float radius=length(tile-.5);
            gas.a*=1.-smoothstep(.18,.46,radius);
            if(softness>1.) gas.a*=1.-smoothstep(.0,.37,radius);
          }
          vec3 dir=frameLight.xyz;
          vec3 lit=mix(1.-gas.rgb,gas.rgb,step(vec3(0.),dir));
          float direct=dot(lit,dir*dir);
          float fold=.3*gas.g+.7*gas.b;
          vec3 rgb=vec3(.065,.079,.096)+sun*(.04+.88*direct*direct+.48*fold);
          rgb*=.48+.83*smoothstep(.16,.77,gas.g);
          // Scattered light fills the shadow in fine powder.
          if(softness>0.) rgb=mix(rgb,vec3(.15,.18,.2)+sun*(.27+.49*fold),.45);
        #endif
        gl_FragColor=vec4(rgb*colorFade.rgb,gas.a*colorFade.a*smoothstep(0.,softness>0.?.29:.14,clearance));
        #include <colorspace_fragment>
      }`
  })
  // Keep the atlas in the same upload and disposal path as the scene textures.
  material.map=map
  const mesh=pool(scene,size,new T.PlaneGeometry(1,1,2,2),material)
  mesh.renderOrder=fire?2:1
  const matrix=new T.Matrix4()
  // A billboard needs no object rotation. Use the free matrix columns for its data.
  // Smoke uses twelve frames. The last row holds four separate jets.
  function add(pos,w,h,angle,f,color,alpha,n=up,d=h,softness=0) {
    if(alpha<=0 || mesh.count>=size) return
    matrix.set(w,n.x,color.r,pos.x,
      h,n.y,color.g,pos.y,
      angle,n.z,color.b,pos.z,
      f>1?f:f*(fire?15:11),d,alpha,softness)
    mesh.setMatrixAt(mesh.count++,matrix)
    mesh.instanceMatrix.needsUpdate=true
  }
  return {add,material,clear(){mesh.count=0}}
}

function streakPool(scene,size) {
  const mesh=pool(scene,size,new T.CylinderGeometry(.5,.35,1,5,1,true).rotateX(Math.PI/2),
    new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      vertexShader:`
        varying vec4 glow;
        void main(){
          glow=vec4(instanceColor,uv.y);
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec4 glow;
        void main(){
          vec3 heat=mix(vec3(1.,.21,.018),vec3(1.,.98,.84),smoothstep(.48,1.,glow.a));
          gl_FragColor=vec4(glow.rgb*heat,smoothstep(0.,.68,glow.a));
          #include <colorspace_fragment>
        }`
    }))
  mesh.setColorAt(0,white)
  mesh.renderOrder=3
  const piece=new T.Object3D()
  function draw(pos,velocity,length,width,color) {
    along.copy(velocity).normalize()
    piece.position.copy(pos).addScaledVector(along,-length*.5)
    piece.quaternion.setFromUnitVectors(front,along)
    piece.scale.set(width,width,length)
    piece.updateMatrix()
    mesh.setMatrixAt(mesh.count,piece.matrix)
    mesh.setColorAt(mesh.count++,color)
    mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
  }
  return {draw,clear(){mesh.count=0}}
}

const rimTexture=()=>painted(ctx=>{
  const image=ctx.createImageData(128,128),pixels=image.data
  const {grit,patch}=mottling(359)
  for(let i=0;i<grit.length;i++) {
    const u=i%128,v=i>>7,x=u-63.5,y=v-63.5,r=Math.hypot(x,y)
    // The raised edge catches light on one side. Scrapes follow the torn paint.
    const fold=patch(u/9,v/9),scrape=patch(21+u/7,36+v/2)+.42*grit[i]
    const pit=saturate((10-r+4*fold+3*scrape)/3)
    const lip=saturate((16-r+13*fold+8*scrape+.18*x)/3)
    const shine=saturate(.4+(.75*x-.5*y)/(r+1)+1.2*scrape)
    const shade=16+(1-pit)*(31+lip*(38+111*shine)+25*scrape)
    pixels[4*i]=shade
    pixels[4*i+1]=shade+1
    pixels[4*i+2]=shade+4
    pixels[4*i+3]=177*pit+lip*(113+91*shine)+108*saturate(1-r/57)**2*(1+fold+scrape)
  }
  ctx.putImageData(image,0,0)
})
// A flat stamp cuts through the drift at a rock. Copy only the ground
// triangles under each mark, including the snow above the collision surface.
function burns(scene,land,material) {
  const sizes=[0,0,0,0],limit=256*3,capacity=limit*sizes.length
  const position=new T.BufferAttribute(new Float32Array(capacity*3),3)
  const uv=new T.BufferAttribute(new Float32Array(capacity*2),2)
  const geo=new T.BufferGeometry().setAttribute('position',position).setAttribute('uv',uv)
  // Keep the original depth at a bank where two surfaces cross.
  material.polygonOffsetFactor=0
  material.polygonOffsetUnits=-2
  const scorch=pool(scene,1,geo,material)
  const surface=land.attributes.position,faces=land.index.array
  const local=new T.Matrix4(),p=new T.Vector3(),bounds=new T.Box2()
  const stamp=new T.Box2(new T.Vector2(-.5,-.5),new T.Vector2(.5,.5))
  let count=0
  function outside(i,axis,low,high) {
    const a=surface.array[faces[i]*3+axis],b=surface.array[faces[i+1]*3+axis],c=surface.array[faces[i+2]*3+axis]
    return Math.max(a,b,c)<low || Math.min(a,b,c)>high
  }
  return piece=>{
    const {x,z}=piece.position,r=.5*Math.hypot(piece.scale.x,piece.scale.y)
    const removed=sizes.shift()
    if(removed) {
      position.array.copyWithin(0,removed*3,count*3)
      uv.array.copyWithin(0,removed*2,count*2)
      count-=removed
    }
    const first=count
    local.copy(piece.matrix).invert()
    for(let i=0;i<faces.length && count<first+limit;i+=3) {
      if(outside(i,0,x-r,x+r) || outside(i,2,z-r,z+r)) continue
      bounds.makeEmpty()
      for(let j=i;j<i+3;j++) {
        p.fromBufferAttribute(surface,faces[j])
        position.setXYZ(count,p.x,p.y+.0015,p.z)
        p.applyMatrix4(local)
        bounds.expandByPoint(p)
        uv.setXY(count++,.5+p.x,.5+p.y)
      }
      if(!bounds.intersectsBox(stamp)) count-=3
    }
    sizes.push(count-first)
    geo.setDrawRange(0,count)
    position.needsUpdate=uv.needsUpdate=true
    scorch.count=1
  }
}

function decals(scene) {
  const flat=map=>new T.MeshBasicMaterial({toneMapped:false,map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3})
  const holes=pool(scene,40,new T.PlaneGeometry(),flat(holeTexture()))
  const steel=pool(scene,24,new T.PlaneGeometry(),flat(rimTexture()))
  const land=scene.children.find(o=>o.material?.aoMap)?.geometry
  const piece=new T.Object3D()
  const scorch=land?burns(scene,land,flat(scorchTexture())):pool(scene,4,new T.PlaneGeometry(),flat(scorchTexture()))
  let hole=0,burn=0,rim=0
  return (hit,n,blast,metal)=>{
    piece.position.copy(hit).addScaledVector(n,.012)
    if(blast) piece.position.y=ground(hit.x,hit.z)+.025
    facing.setFromUnitVectors(front,n)
    piece.quaternion.copy(facing).multiply(spin.setFromAxisAngle(front,Math.random()*6.28))
    const size=(blast?5:metal?.125:.21)*(.83+Math.random()*.34)
    piece.scale.set(size,size*(.8+.4*Math.random()),1)
    piece.updateMatrix()
    if(blast && land) return scorch(piece)
    const target=blast?scorch:metal?steel:holes,index=blast?burn++:metal?rim++:hole++
    target.setMatrixAt(index%target.instanceMatrix.count,piece.matrix)
    target.count=Math.min(index+1,target.instanceMatrix.count)
    target.instanceMatrix.needsUpdate=true
  }
}

function waterHeight(x,z) {
  return level.id===3?-2.8:ground(x,z)-.45
}
const shades={snow:0xe9f6ff,metal:0x92989c,gear:0x717c82,stone:0xadb6be,sand:0xa49c92,water:0xcdefff,blast:0x423c38}
function debris(scene,streaks) {
  const mesh=pool(scene,96,new T.DodecahedronGeometry(1),new T.MeshLambertMaterial())
  mesh.setColorAt(0,white)
  const grains=pool(scene,192,new T.DodecahedronGeometry(1),new T.MeshBasicMaterial({toneMapped:false,
    transparent:true,opacity:level.id===3 || level.id===4?.57:1}))
  grains.setColorAt(0,white)
  const particles=Array.from({length:96},()=>({point:new T.Vector3(),velocity:new T.Vector3(),life:0,color:new T.Color()}))
  const piece=new T.Object3D()
  let cursor=0
  function scatter(hit,n,kind,covered) {
    const blast=kind==='blast',metal=kind==='metal',gear=kind==='gear',snow=kind==='snow',water=kind==='water'
    const sand=kind==='sand'
    for(let i=0;i<(gear?6:blast?50:metal?17:13);i++) {
      const p=particles[cursor++%particles.length]
      p.hot=(metal || blast) && i%4!==0
      const speed=(blast?12:metal?11:gear?1.9:water?4.2:4.5)*(.4+Math.random()*.9)
      p.point.copy(hit).addScaledVector(n,gear?.16:.045)
      p.velocity.set(Math.random()-.5,Math.random()-.37,Math.random()-.5)
      p.velocity.addScaledVector(n,.25+Math.random()*.52-p.velocity.dot(n)).multiplyScalar(speed)
      if(blast) p.velocity.y*=.72
      p.life=.16+Math.random()*(blast?.68:gear?.11:.31)
      p.size=(gear?.009:metal?.011:snow?.03:blast?.045:water?.019:.023)*(.38+Math.random())
      p.color.set(shades[kind]).multiplyScalar(.45+Math.random()*.85)
      p.drag=snow?3.6:gear?5:.65
      p.bounce=p.hot
      p.split=false
      p.shutter=.005+Math.random()*(metal?.013:.023)
      p.water=water
      p.grain=(snow && hit.material!=='blast') || sand || water
      p.snow=snow
      if(water) {
        p.size=.008+Math.random()*.014
        p.life=.83
        p.color.set(level.id===3?0xcde4f4:i%5?0xbdddf1:0xf4fbff)
      } else if(p.grain) {
        p.size*=snow?.58:.9
        const grain=Math.random()
        p.color.set(snow?0xc5dbed:0xaa724b).multiplyScalar(snow?.74+.35*grain:.42+1.12*grain)
      } else if(kind==='stone') {
        p.grain=covered
        p.size*=.13+.43*Math.random()
        p.color.set(0xa9a6a1).multiplyScalar(.6+.6*Math.random())
      }
    }
  }
  function animate(dt) {
    let count=0
    grains.count=0
    for(const p of particles) {
      if((p.life-=dt)<=0) continue
      const v=p.velocity
      p.point.addScaledVector(v,dt)
      v.multiplyScalar(Math.exp(-p.drag*dt))
      v.y-=9.81*dt
      const floor=p.water?waterHeight(p.point.x,p.point.z):ground(p.point.x,p.point.z)
      if(p.point.y<floor) {
        if(!p.bounce) {p.life=0;continue}
        p.point.y=floor+.005
        v.multiplyScalar(.56)
        v.y=Math.abs(v.y)
        p.bounce=false
        p.split=Math.random()<.42
      }
      if(p.grain) {
        const r=p.size*Math.min(1,p.life*8)
        piece.position.copy(p.point)
        if(p.water) {
          piece.quaternion.setFromUnitVectors(up,along.copy(v).normalize())
          piece.scale.set(r,r*(1+Math.min(1.55,v.length()*.42)),r)
        } else {
          piece.rotation.set(0,0,p.life*24+v.x)
          piece.scale.set(r,r*.76,r)
        }
        piece.updateMatrix()
        grains.setMatrixAt(grains.count,piece.matrix)
        grains.setColorAt(grains.count++,p.color)
        if(p.snow && p.life<.24) {
          piece.position.addScaledVector(v,(.24-p.life)*.42)
          piece.scale.multiplyScalar(.52)
          piece.updateMatrix()
          grains.setMatrixAt(grains.count,piece.matrix)
          grains.setColorAt(grains.count++,p.color)
        }
        continue
      }
      if(p.hot) {
        const heat=Math.min(1,p.life*6)
        tint.setRGB(2.1*heat,1.25*heat*heat,.82*heat*heat*heat)
        streaks.draw(p.point,v,v.length()*p.shutter,.0045*heat,tint)
        if(p.split) {
          middle.set(v.x*.58,v.y*1.6,v.z)
          streaks.draw(p.point,middle,v.length()*.016,.004,tint)
        }
        continue
      }
      piece.position.copy(p.point)
      piece.rotation.set(v.z+p.life*14,p.life*25,v.x)
      piece.scale.set(1,.46,.72).multiplyScalar(p.size*Math.min(1,p.life*7))
      piece.updateMatrix()
      mesh.setMatrixAt(count,piece.matrix)
      mesh.setColorAt(count++,p.color)
    }
    if(grains.count) grains.instanceMatrix.needsUpdate=grains.instanceColor.needsUpdate=true
    mesh.count=count
    if(count) mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
  }
  return {scatter,animate}
}

function wreck(smoke,fire,streaks,base,t) {
  for(let i=0;i<7;i++) {
    const f=(t*.11+i/7)%1,w=3.15+f*10.6
    point.set(base.x+f*(9+7*f)+Math.sin(i*3+t*.52)*(.23+f*1.5),base.y+f*17,base.z-f*(4+4*f))
    // Follow the curve of the plume without the small eddies.
    normal.set(9+14*f,17,-4-8*f).normalize()
    tint.set(0x2c2927).multiplyScalar(.84+.4*f+.23*Math.sin(i*3+t*.48))
    smoke.add(point,w,w*1.72,i*2.4+t*(i%2?.21:-.18),f,tint,.94*(1-f)*Math.min(1,f*11),normal)
  }
  for(let i=0;i<4;i++) {
    const f=(t*1.25+i*.25)%1
    point.set(base.x+Math.sin(i*4)*.68+f*.85,base.y-.37+f*1.83,base.z+Math.cos(i*4)*.52)
    fire.add(point,1.84-f*.95,2.96+f+Math.sin(i*5+t*9)*.34,-.31+Math.sin(i+t*5)*.25,f*.93,white,Math.sin(f*Math.PI))
  }
  for(let i=0;i<15;i++) {
    const f=(t*.46+i*.127)%1
    point.set(base.x+Math.sin(i*7+t*2)*f+f*f*2,base.y+f*4,base.z+Math.cos(i*9)*f)
    tint.setRGB(2,.64,.15).multiplyScalar(1-f)
    streaks.draw(point,up,.077,.021,tint)
  }
}

function spindrift(smoke,player,t) {
  // Integrate the storm wind. The player only selects the nearest copy of each sheet.
  const gust=.5+(Math.sin(t*1.6)+.5*Math.sin(t*3.1))/3
  const wind=8*t-3/1.6*Math.cos(t*1.6)-1.5/3.1*Math.cos(t*3.1)
  const cross=-1.18/.74*Math.cos(t*.74)
  tint.set(0xe6f3ff)
  for(let i=0;i<9;i++) {
    const eddy=Math.sin(t*1.6+i*2.4)
    const u=wind+i*12.51-.325*Math.cos(t*2+i*2.4),v=cross+i*28/9+.36*eddy
    const x=u+32*Math.round((player.x-u)/32),z=v+28*Math.round((player.z-v)/28)
    // Fade at both wrap edges and near the eye, regardless of view direction.
    const dx=x-player.x,dz=z-player.z
    const edge=Math.min(1,(16-Math.abs(dx))*.5,(14-Math.abs(dz))*.55,(dx*dx+dz*dz)/12)
    const fade=Math.cos(dx*Math.PI/32)*edge*edge*(3-2*edge)
    // A crest gathers powder on the way up and spreads out as it settles.
    const y=ground(x,z),wave=.28*x+.17*z+.36*y+2.4*i,lift=.5+.5*Math.sin(wave)
    const rise=.09+.07*gust+(.15+.08*gust)*lift
    const w=9.1+2.15*gust-1.5*lift+.73*eddy,h=.92+.23*gust+.36*lift
    point.set(x,y+rise,z)
    smoke.add(point,w,h,.067*Math.cos(wave)+.024*eddy,.5+.45*eddy,tint,(.15+gust*.21)*fade,up,rise+.20*h,2)
  }
}

function signal(smoke,fire,streaks,flare,t) {
  const base=flare.position
  const pulse=Math.sin(t*31)*Math.sin(t*17)
  flare.scale.setScalar(.88+.2*pulse)
  // Let the rising smoke turn together at the flare. The wind breaks it
  // into separate eddies higher up the column.
  const turn=t*2.4
  for(let i=0;i<13;i++) {
    const f=(t*.17+i/13)%1,gust=t*1.12-4.6*f
    const w=.22+f*(5.13+.86*Math.sin(i*2.17+t*1.2)+.43*Math.cos(gust))
    const neck=Math.max(0,1-3*f),follow=neck*neck*(3-2*neck)
    const c=Math.cos(turn-10*f),s=Math.sin(turn-10*f)
    const curl=.96*f*follow,free=f*(1-follow)
    const bend=4.4+1.19*Math.sin(gust),veer=.91*Math.cos(gust)
    point.set(base.x+f*f*bend+curl*c+Math.sin(i*2.1+t*1.2)*free*.83,
      base.y+f*(6.1-1.5*neck*neck),base.z+f*f*veer+curl*s+Math.sin(i*1.7+t*.5)*free*.83)
    tint.setRGB(.014+f*f*.54,.39+.21*f,.09+.41*f).multiplyScalar(.82+.36*Math.sin(i*5+t*.85))
    // Aim the long axis along the tangent. Narrow the rising stem without
    // changing its side area or its opacity.
    const slope=.96*(follow-18*f*neck*(1-neck)),width=1-.09*follow
    normal.set(2*f*bend-5.474*f*f*Math.cos(gust)+slope*c+10*curl*s,
      6.1-1.5*neck*(1-9*f),2*f*veer+4.186*f*f*Math.sin(gust)+slope*s-10*curl*c).normalize()
    smoke.add(point,w*width,w*1.29/width,i*2.4+t*(i%2?.21:-.18),f,tint,Math.min(1,f*33)*(1-f*f)*(.7+.25*f),normal,point.y-base.y+.13)
  }
  // Anchor the first curl at the flame. Its smoke rolls more slowly than the fire.
  normal.set(.96*Math.cos(turn),4.6,.96*Math.sin(turn)).normalize()
  point.copy(base).addScaledVector(normal,.23)
  tint.setRGB(.034,.28,.1)
  smoke.add(point,.34,.82,t*.93,.37+.18*Math.sin(turn),tint,.58,normal)
  tint.setRGB(.22,1.98,1.07)
  point.copy(base)
  point.y+=.11
  fire.add(point,.23,.62,.12*pulse,.24+.13*pulse,tint,.83)
  for(let i=0;i<9;i++) {
    const f=(t*2+i*.37)%1
    along.set(Math.sin(i*17)*.64,2.1-f*4,Math.cos(i*5)*.48)
    point.copy(base).addScaledVector(along,f*.5)
    point.y+=f*f
    streaks.draw(point,along,.045*(1-f),.012,tint)
  }
}

export function createEffects(scene,sun,flare,{clouds,flames}) {
  const spray=(level.id===3 || level.id===4) && splashes(scene,10)
  const engine=scene.getObjectByName('Wreck fire')?.position
  const flashes=scene.getObjectsByProperty('name','Guard flash')
  const smoke=volume(scene,76,clouds,sun),fire=volume(scene,20,flames,sun,true)
  const streaks=streakPool(scene,228),bits=debris(scene,streaks),mark=decals(scene)
  const light=new T.PointLight(0xffa850,0,13,1.6)
  scene.add(light)
  const puffs=Array.from({length:34},()=>({pos:new T.Vector3(),velocity:new T.Vector3(),n:new T.Vector3(),color:new T.Color(),span:0,age:0}))
  const shots=Array.from({length:12},()=>({from:new T.Vector3(),delta:new T.Vector3(),age:0,span:0}))
  let puff=0,shot=0
  function cloud(hit,n,color,size,span,alpha,speed) {
    const p=puffs[puff++%puffs.length]
    p.pos.copy(hit).addScaledVector(n,.06)
    p.n.copy(n)
    p.velocity.copy(n).multiplyScalar(speed)
    p.flash=false
    p.water=false
    p.color.set(color)
    if(level.id===3) {
      let light=0
      for(const lamp of level.lamps) {
        const d=(lamp[0]-hit.x)**2+(lamp[1]-hit.z)**2+(5.43-hit.y)**2
        light=Math.max(light,1-d/68)
      }
      p.color.r*=1+light*2.1
      p.color.g*=1+light
    }
    p.age=0
    p.span=span
    p.alpha=alpha
    p.size=size
    p.angle=Math.random()*6.28
    p.distance=.06
    p.softness=0
    p.jetTile=0
    p.stretch=1
    return p
  }
  function explosion(hit) {
    // Eject narrow fans of earth before the rolling cloud overtakes them.
    for(let i=0;i<6;i++) {
      const a=i*2.4,jet=cloud(hit,up,0x73685b,.85,.57,.9,3+Math.random()*6)
      jet.velocity.x=Math.sin(a)*9
      jet.velocity.z=Math.cos(a)*9
      jet.stretch=3
      jet.jetTile=12+i%4
    }
    for(let i=0;i<8;i++) {
      const a=i*.7854
      const p=cloud(hit,up,level.id===5?0xb59678:0xb5bbc2,2.8,1.12,.8,.82)
      p.velocity.set(Math.sin(a)*9,.46,Math.cos(a)*9)
      p.stretch=.42
      p.angle=0
    }
    if(level.id<3 || level.id===8) bits.scatter(hit,up,'snow')
    for(let i=0;i<7;i++) {
      const p=cloud(hit,up,i%2?0x706b69:0x45403d,3.85+Math.random(),2.4+i*.22,.97,1.08+i*.72)
      p.stretch=1.03+.21*(i%3)
      p.velocity.x=Math.sin(i*2.4)*2.71
      p.velocity.z=Math.cos(i*2.4)*2.5
    }
    cloud(hit,up,0x514e4b,2.55,2.15,.93,.46).stretch=1.17
    const {x,z}=hit
    normal.set(ground(x-.5,z)-ground(x+.5,z),1,ground(x,z-.5)-ground(x,z+.5)).normalize()
    mark(hit,normal,true,false)
  }
  function impact(hit) {
    let kind=hit.material,covered=false
    // The terrain test reports snow on every map. Only change the visual material.
    if(kind==='snow' && level.id>2 && level.id<8) {
      kind=level.id===5?'sand':'stone'
      const {x,z}=hit
      if(!hit.normal && level.id===4 && Math.abs(x-31)<1.5) {
        // The footbridge and the stone road cover the stream.
        const wood=Math.abs(z+21)<=1
        covered=wood || Math.abs(z-33)<=2.6
        if(wood) hit=point.set(x,ground(x,z)+.09,z)
        if(!covered) kind='water'
      }
      if(!hit.normal && level.id===3 && (x>44 || z<-38)) {
        kind='water'
        if(Math.abs(z-45)<5.7) {
          // The concrete slip runs past the quay edge down to the water.
          const slip=-2.9+.15/Math.cos(.17)-(x-47)*Math.tan(.17)
          if(slip>waterHeight(x,z)) {
            covered=true
            kind='stone'
            hit=point.set(x,slip,z)
          }
        }
      }
    }
    if(hit.normal) normal.fromArray(hit.normal)
    else if(kind==='gear' || kind==='metal') normal.set(-hit.dx,-hit.dy,-hit.dz)
    else normal.copy(up)
    if(kind==='water') {
      point.copy(hit)
      point.y=waterHeight(hit.x,hit.z)
      hit=point
    }
    // Keep dry grit in the same batch as nearby drops.
    bits.scatter(hit,normal,kind,covered)
    if(kind==='blast') return explosion(hit)
    if(kind==='water') {
      const splash=cloud(hit,up,0xd8f3ff,.42,.54,.44,0)
      splash.water=true
      splash.pos.y=hit.y+.014
      return
    }
    const metal=kind==='metal',gear=kind==='gear',snow=kind==='snow'
    const sand=kind==='sand',powder=snow||sand
    const shade=snow?0xcde2ff:shades[kind]
    const size=gear?.46:metal?.38:sand?1.62:snow?1.52:.77
    const span=gear?.32:metal?.41:powder?.81:.49
    const speed=gear?.9:sand?.5:snow?.76:1.33
    const dust=cloud(hit,normal,shade,size,span,metal?.33:powder?.69:.39,speed)
    dust.flash=metal
    if(powder) dust.softness=1
    if(gear) dust.pos.addScaledVector(normal,.13)
    if(!gear && !metal) {
      const jet=cloud(hit,normal,shade,size*(snow?.63:sand?.95:.83),powder?.41:.24,powder?.94:.51,snow?2.1:1.4)
      jet.stretch=snow?1.89:sand?1.48:1.15
      // Snow rises as a soft column. Sand and stone fan out instead.
      if(snow) {
        jet.angle=.5*Math.random()-.25
        jet.softness=1
      } else jet.jetTile=12+Math.floor(Math.random()*4)
    }
    if(!gear && !snow && hit.normal) mark(hit,normal,false,metal)
  }
  function tracer(from,to,width=.02) {
    const p=shots[shot++%shots.length]
    p.from.copy(from)
    // Incoming streaks start at the muzzle on the posed arm. The game gives a point near it.
    if(width>.02) {
      let nearest=.5**2
      for(const flash of flashes) if(flash.visible) {
        const d=flash.getWorldPosition(point).distanceToSquared(from)
        if(d>=nearest) continue
        nearest=d
        p.from.copy(point)
      }
    }
    p.delta.subVectors(to,p.from)
    p.age=0
    p.width=width
    p.span=Math.max(.045,Math.min(.13,from.distanceTo(to)/420))
  }
  function breath(guards,player,t) {
    if(level.id>2 && level.id!==8) return
    for(let i=0;i<guards.length;i++) {
      const g=guards[i],f=(t*.49+i*.37)%1
      if(!g.hp || f>.43 || (g.x-player.x)**2+(g.z-player.z)**2>196) continue
      const r=.18+.72*f
      point.set(g.x+Math.sin(g.yaw)*r+f*f,ground(g.x,g.z)+1.67+f*.22,g.z-Math.cos(g.yaw)*r)
      smoke.add(point,r,r*.76,i+f,f*2,white,.19*Math.sin(f*7.3))
    }
  }
  function animate(dt,t,camera,{player,blast,guards}) {
    smoke.clear()
    fire.clear()
    streaks.clear()
    bits.animate(dt)
    if(spray) spray.clear()
    signal(smoke,fire,streaks,flare,t)
    if(level.id===8) spindrift(smoke,player,t)
    if(engine) wreck(smoke,fire,streaks,engine,t)
    facing.copy(camera.quaternion).invert()
    for(const p of puffs) {
      if(p.age>=p.span) continue
      const f=p.age/p.span
      if(p.water) {
        spray.draw(p.pos,f,1.46,true,p.angle)
        if(level.id===3) tint.setRGB(1.39,1.7,1.98)
        else tint.setRGB(.35,.74,1.2)
        // The jet images have a common root at the waterline. Project each tilted axis into the view.
        const t=f/.58,rise=t<1?4*t*(1-t)*(1.3-.6*t):0
        if(f<.58) for(let i=0;i<3;i++) {
          const a=p.angle+(i===2?2.71:i?0:1.13)+.19*Math.cos(p.angle+i)
          const lean=(i===0?.12:i===1?.62:1.08)*(.82+.64*t)
          const lift=i===0?1.14:i===1?.81:.57
          const h=.036+lift*rise*(1+.14*Math.sin(p.angle-i*2)-i*t*.23)
          const w=(i?.32:.49)*(1+.32*t)
          along.set(Math.sin(a)*lean,1,Math.cos(a)*lean)
          point.copy(p.pos).addScaledVector(along,h*.39)
          along.applyQuaternion(facing)
          const span=Math.hypot(h*along.x,h*along.y,w*along.z)
          smoke.add(point,w,span,Math.atan2(-along.x,along.y),12+(i+Math.floor(p.angle))%4,tint,(level.id===3?.96:.82)*(1-.23*t)*(1-t*t),up,h*.39)
        }
        point.copy(p.pos)
        point.y+=.045+.044*rise
        const width=.39+.56*Math.sqrt(f)
        smoke.add(point,width,width*.34,p.angle+.41*f,f,tint,.53*(1-f),up,.12,1)
        p.age+=dt
        continue
      }
      const grow=p.span>1?.28+.72*Math.sqrt(f):.035+.965*Math.sqrt(f)
      const w=p.size*grow
      if(p.jetTile) {
        along.copy(p.velocity).applyQuaternion(facing)
        const angle=Math.atan2(-along.x,along.y)+.16*Math.sin(p.angle)
        const side=Math.hypot(along.x,along.y)/Math.max(.001,along.length())
        const h=w*p.stretch,height=w+(h-w)*side
        const rise=p.span>.5?p.distance:p.distance*Math.min(1,f*1.42)
        point.copy(p.pos).addScaledVector(p.n,h*.39+rise-p.distance)
        smoke.add(point,w,height,angle,p.jetTile,p.color,p.alpha*(1-f),p.n,rise+h*.39)
      } else {
        const fade=p.span>1?Math.exp(-3.8*f*f)*(1-f):1-f
        const angle=p.angle+f*(p.stretch<1?.06:.66)
        smoke.add(p.pos,w,w*p.stretch,angle,p.span>1?Math.sqrt(f):f,p.color,p.alpha*fade,p.n,p.distance,p.softness)
      }
      if(p.flash) {
        fire.add(p.pos,.19,.19,p.angle,.03,white,1)
        p.flash=false
      }
      p.age+=dt
      p.velocity.multiplyScalar(Math.exp(-dt*(p.span>1?1.8:3.1)))
      p.velocity.y+=dt*(p.span>1?1.68:-.72)
      p.velocity.x+=dt*(level.id===8?2:.43)
      p.distance+=p.velocity.dot(p.n)*dt
      p.pos.addScaledVector(p.velocity,dt)
    }
    breath(guards,player,t)
    for(const p of shots) {
      if(p.age>=p.span) continue
      const f=p.age/p.span,d=p.delta.length(),length=Math.min(8,d*.58)
      p.age+=dt
      const head=Math.min(1,f+length/Math.max(.001,d))
      middle.copy(p.from).addScaledVector(p.delta,head)
      // Limit the apparent width at the nearer end as a tracer passes the camera.
      normal.copy(front).applyQuaternion(camera.quaternion)
      const depth=normal.dot(camera.position)-Math.max(normal.dot(p.from)+normal.dot(p.delta)*f,normal.dot(middle))
      const width=Math.min(p.width,.017*Math.max(.56,depth)/camera.projectionMatrix.elements[5])
      tint.setRGB(1,.86,.64).multiplyScalar(1-.5*f*f)
      streaks.draw(middle,p.delta,Math.min(length,d*(1-f)),width,tint)
    }
    const since=t-(player.lastShot??-1),age=t-(blast?.time??-1)
    light.intensity=power[player.weapon]*Math.max(0,1-since/.06)
    if(light.intensity) light.position.set(.15,-.1,-1.1).applyQuaternion(camera.quaternion).add(camera.position)
    if(age<.21) {
      light.position.copy(blast)
      light.position.y+=.75
      light.intensity=105*(1-age/.21)**3
    }
    if(age<.2) {
      const flash=Math.max(0,1-age/.033)
      const f=age/.2,w=(1.65+2.7*Math.sqrt(f))*(1+.4*flash)
      point.copy(blast)
      point.y+=w*.31
      tint.setScalar(1+.8*flash)
      fire.add(point,w,w*.86,.3+f*.35,.08+.91*f,tint,1-f*f,up,w*.31)
    }
  }
  return {impact,tracer,animate,clouds,flames,sun}
}

function brass(fore) {
  // One lathe, with the same rings for the grooves, shoulder and open mouth of each case.
  const sides=12,rows=17,shape=new T.BufferGeometry(),faces=[]
  const position=new T.BufferAttribute(new Float32Array(sides*rows*3),3)
  const color=new T.BufferAttribute(new Float32Array(sides*rows*3),3)
  for(let j=1;j<rows;j++) for(let i=0;i<sides;i++) {
    const a=j*sides+i,b=j*sides+(i+1)%sides
    if(j>1) faces.push(a-sides,b-sides,a)
    if(j<rows-1) faces.push(a,b-sides,b)
  }
  shape.setAttribute('position',position).setAttribute('color',color).setIndex(faces)
  const shell=new T.Mesh(shape,new T.MeshStandardMaterial({vertexColors:true}))
  fore.add(shell)
  let last
  return weapon=>{
    if(last===weapon) return shell
    last=weapon
    const hull=weapon==='M12',pistol=weapon==='V9'
    const [r,len,mouth]=hull?[11.4,70,10]:pistol?[5,19,4.75]:weapon==='K9'?[4.9,42,3.2]:[6,50,4.25]
    const body=hull?10.3:r-.08,lip=hull?2.35:1.14,neck=hull || pistol?mouth:body*.93
    const brass=0xaa8045,worn=0xe7ad5d,wall=hull?0x84261f:brass
    const profile=[
      [0,0,0x76736a],[r*.32,0,0xa39982],[r*.39,.14,0x3e3226],[r*.45,0,brass],
      [r-.36,0,brass],[r,.4,worn],[r,lip,brass],[body-.72,lip+.34,0x66421f],
      [body-.72,lip+1,0x75512a],[body,lip+1.72,worn],[body,hull?12.5:5,brass],
      [neck,hull?12.8:len-9,wall],[mouth,len-5,hull?wall:0xac7f40],
      [mouth,len-.3,hull?0xb13a2e:worn],[mouth-.55,len,hull?0x66221b:brass],
      [mouth-.65,len-7,0x251911],[0,len-8,0x110e0d]
    ]
    for(let j=0;j<rows;j++) {
      const [radius,y,tone]=profile[j]
      for(let i=0;i<sides;i++) {
        const a=i*2*Math.PI/sides,k=j*sides+i
        position.setXYZ(k,radius*.001*Math.sin(a),(y-len*.5)*.001,radius*.001*Math.cos(a))
        tint.set(tone).multiplyScalar(1+.1*Math.sin(3*a+.7*j)+.065*Math.sin(5*a-j))
        color.setXYZ(k,tint.r,tint.g,tint.b)
      }
    }
    position.needsUpdate=color.needsUpdate=true
    shape.computeVertexNormals()
    shape.computeBoundingSphere()
    shell.material.metalness=hull?.3:.76
    shell.material.roughness=hull?.43:.29
    return shell
  }
}

export function createMuzzle(fore,gun,eyeCam,{clouds,flames,sun}) {
  const smoke=volume(fore,7,clouds,sun),fire=volume(fore,5,flames,sun,true)
  fire.material.blending=T.AdditiveBlending
  const sparks=streakPool(fore,6),casing=brass(fore)
  const gas=Array.from({length:6},()=>({pos:new T.Vector3(),born:-1,rotation:new T.Quaternion()}))
  const barrel=new T.Vector3(),offset=new T.Vector3()
  let lastShot,ejected,angle=0,width=0,index=0
  return (p,age,t,camera)=>{
    smoke.clear()
    fire.clear()
    sparks.clear()
    const brake=p.weapon==='K9',hull=p.weapon==='M12',pistol=p.weapon==='V9',loud=brake||hull
    barrel.set(0,brake?.012:hull?.004:pistol?.014:0,start[p.weapon]).applyQuaternion(gun.quaternion).add(gun.position)
    if(age<.12 && lastShot!==p.lastShot) {
      lastShot=p.lastShot
      angle=Math.random()*6.28
      width=(brake?.25:hull?.337:pistol?.038:.054)*(.83+.34*Math.random())
      const puff=gas[index++%gas.length]
      puff.pos.copy(barrel).sub(eyeCam.position).applyQuaternion(camera.quaternion).add(camera.position)
      puff.rotation.copy(camera.quaternion).multiply(gun.quaternion)
      puff.reach=brake?.42:hull?.47:pistol?.22:.29
      puff.angle=angle
      puff.born=t
    }
    const flash=Math.max(0,1-age/(loud?.045:.026))
    if(flash) {
      const f=1-flash,w=width*(1.15-.36*flash)
      point.set(0,0,-.33*w*f).applyQuaternion(gun.quaternion).add(barrel)
      fire.add(point,w*.85,w*(brake?.5:.78),angle*.04+.19*f,.32*f,white,flash*(hull?.66:.89))
      if(loud) {
        for(let i=0;i<3;i++) {
          const phase=angle+i*2.4,vent=brake?(i===0?.54:i===1?3.28:2.5):phase
          const a=vent+.18*Math.sin(phase+f),strength=.5+.5*Math.cos(phase*1.7)
          const r=w*(.15+.14*strength+.1*f)
          point.set(Math.cos(a)*r,Math.sin(a)*r,-w*((brake?.03:.26)+f*(.21+.37*strength)))
            .applyQuaternion(gun.quaternion).add(barrel)
          fire.add(point,r*2.05,w*(brake?.16:.26),a,.11+.39*f+i*.04,white,flash*(.36+.29*strength),up,w)
        }
      }
    }
    facing.copy(camera.quaternion).invert()
    if(loud && age<.095) {
      const shot=gas[(index+gas.length-1)%gas.length],f=age/.095
      for(let i=0;i<6;i++) {
        const a=angle+2.4*i+.24*Math.sin(3*angle+i),heat=.5+.5*Math.cos(1.74*i+angle)
        const speed=1.6+1.85*heat
        along.set(Math.cos(a),Math.sin(a),-.57-.82*heat).applyQuaternion(shot.rotation)
        point.copy(shot.pos).sub(camera.position).addScaledVector(along,.044+age*speed*(1-.2*f))
        point.y-=4.905*age*age
        along.y-=9.81*age/(speed*(1-.4*f))
        point.applyQuaternion(facing).add(eyeCam.position)
        tint.setRGB(1.3,1-.37*f,.84-.52*f).multiplyScalar((.7+.65*heat)*(1-f*f))
        sparks.draw(point,along.applyQuaternion(facing),(.032+.038*heat)*(1-.47*f),.0024+.0009*heat,tint)
      }
    }
    // The foreground camera is fixed. Bring the sky direction into its frame.
    smoke.material.uniforms.direction.value.copy(sun.position).sub(sun.target.position).normalize().applyQuaternion(facing)
    for(const puff of gas) {
      const f=(t-puff.born)/.54
      if(f>=1 || f<0) continue
      // The jet slows along the original bore. Its edges curl back as warm gas rises.
      const roll=1-Math.exp(-5*f),a=puff.angle+roll+1.9*f
      const w=.071+.28*Math.sqrt(f)+.043*roll
      normal.set(.24*Math.cos(a),.19*Math.sin(a),-1).applyQuaternion(puff.rotation)
      point.copy(puff.pos).sub(camera.position).addScaledVector(normal,puff.reach*roll+.045*f)
      point.x+=f*(.11+.05*Math.cos(puff.angle))
      point.y+=f*(.075+.12*f)
      point.applyQuaternion(facing).add(eyeCam.position)
      normal.y+=2.25*roll*roll
      normal.normalize().applyQuaternion(facing)
      tint.setRGB(.81+flash*1.72,.84+flash*.64,.9-flash*.19)
      smoke.add(point,w,w*(1.93-.66*roll),puff.angle+.85*roll+.4*f,f,tint,.59*(1-f)**1.55,normal)
    }
    const shell=casing(p.weapon),e=age-(hull?.28:0)
    shell.visible=e>=0 && e<.21
    if(shell.visible) {
      if(ejected!==p.lastShot) {
        ejected=p.lastShot
        if(pistol) offset.set(.01,.039,-.48)
        else if(hull) offset.set(.035,.004,-.338)
        else if(brake) offset.set(.029,.01,-.353)
        else offset.set(.029,.004,-.392)
        offset.applyQuaternion(gun.quaternion).add(gun.position)
      }
      // A short kick clears the port before the case tumbles freely to the right.
      const kick=1-Math.max(0,1-e/.038)**2,drift=Math.sin(angle)
      const speed=(pistol?2.27:hull?1.56:brake?1.31:1.69)+.09*drift
      shell.position.set((pistol?.029:.017)*kick+e*speed,e*(1.38+.19*drift-4.905*e),e*(.13+.11*Math.cos(angle))).add(offset)
      shell.rotation.set(-1.48+e*((hull?21:29)+4*drift),angle+e*(53+12*drift),-.93+.25*Math.cos(angle)+e*1.4,'ZXY')
      point.set(0,(hull?.032:pistol?.008:.02)*(1-e/.21),0).applyQuaternion(shell.quaternion).add(shell.position)
      point.x-=e*.38
      point.y+=e*.08
      smoke.add(point,.03+e*.45,.022+e*.26,angle+e*2.6,e*4,white,.14*(1-e/.21))
    }
    return flash*power[p.weapon]*.31
  }
}


function raindrops(points) {
  return new T.LineSegments(points,new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{lamps:{value:level.lamps.map(([x,z])=>new T.Vector3(x,5.43,z))}},
    vertexShader:`
      uniform vec3 lamps[${level.lamps.length}];
      varying vec4 drop;
      varying float tail;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        float light=0.;
        for(int i=0;i<${level.lamps.length};i++){
          vec3 delta=lamps[i]-position;
          light=max(light,1.-dot(delta,delta)*.023);
        }
        float seed=fract(float(gl_VertexID/2)*.618034);
        // A line is one pixel wide. Reduce its coverage as the drop recedes.
        float coverage=1.-.22*smoothstep(3.,14.,-p.z);
        tail=float(gl_VertexID%2);
        drop=vec4(mix(vec3(.61,.77,.92),vec3(1.,.91,.72),light),
          (1.-smoothstep(10.,21.,-p.z))*(.45+.46*seed+.32*light)*coverage);
      }`,
    fragmentShader:`
      varying vec4 drop;
      varying float tail;
      void main(){
        float fade=smoothstep(0.,.14,tail)*(1.-smoothstep(.39,1.,tail));
        gl_FragColor=vec4(drop.rgb,drop.a*fade);
      }`
  }))
}
function snowflakes(points,storm) {
  return new T.Points(points,new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{height:{value:1},wind:{value:new T.Vector3()}},
    vertexShader:`
      uniform float height;
      uniform vec3 wind;
      varying vec2 direction;
      varying vec3 flake;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        float depth=max(1.,-p.z);
        float seed=fract(float(gl_VertexID)*.618034);
        // Project the same velocity used to move the flake, including motion towards the camera.
        float i=3.*float(gl_VertexID),t=wind.y;
        float fall=-1.1-mod(i,5.)*.29;
        ${storm?'if(gl_VertexID%5==0) fall=.84*cos(t*3.+i);':''}
        vec3 drift=mat3(viewMatrix)*vec3(wind.x+.65*sin(t*2.+i),fall,wind.z+.58*cos(i+t*1.6));
        vec2 velocity=drift.xy+p.xy*(drift.z/depth);
        float speed=length(velocity);
        direction=speed>.001?velocity/speed:vec2(1.,0.);
        float blur=1.-smoothstep(1.,5.,depth);
        float diameter=${storm?'.019+.033*seed+.07*blur':'.024+.056*seed+.077*blur'};
        float size=diameter+speed*(.011+.009*seed);
        gl_PointSize=clamp(height*size/depth,1.,72.);
        gl_Position=projectionMatrix*p;
        flake=vec3(blur,size/diameter,(1.-smoothstep(10.,16.,depth))*(.49+.53*seed)*clamp(.78+wind.x*.025,.78,1.15));
      }`,
    fragmentShader:`
      varying vec3 flake;
      varying vec2 direction;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;
        q.y=-q.y;
        float u=dot(q,direction),v=dot(q,vec2(-direction.y,direction.x))*flake.y;
        float r=length(vec2(u,v));
        float a=1.-smoothstep(${storm?'.27':'.42'}*(1.-flake.x),1.,r);
        gl_FragColor=vec4(.87,.94,1.,a*flake.z*(1.-.7*flake.x)*(.93+.07*u));
      }`
  }))
}
export function createWeather(scene,player,covered) {
  const rain=level.id===3,storm=level.id===8
  if(!rain && !storm && level.id>2) return
  const splash=rain && createSplashes(scene,covered)
  const stride=rain?6:3,count=rain?1500:storm?4100:1950
  const span=rain?26:storm?22:27
  const flakes=new Float32Array(stride*count),points=new T.BufferGeometry()
  for(let i=0;i<count;i++) {
    flakes[i*stride]=player.x+(Math.random()-.5)*span
    flakes[i*stride+1]=eye(player)+(Math.random()-.5)*span
    flakes[i*stride+2]=player.z+(Math.random()-.5)*span
  }
  points.setAttribute('position',new T.BufferAttribute(flakes,3))
  const weather=rain?raindrops(points):snowflakes(points,storm)
  weather.frustumCulled=false
  // The resolution can change during play. The flakes keep their size on the screen.
  if(!rain) weather.onBeforeRender=renderer=>{weather.material.uniforms.height.value=renderer.domElement.height}
  scene.add(weather)
  return (p,t,dt)=>{
    const y=eye(p),gust=Math.sin(t*1.6)+.5*Math.sin(t*3.1)
    const wind=storm?8+gust*3:rain?1.15+gust*.36:1.45+gust*.56
    const cross=rain?3.65+gust*.81:(storm?1.18:.44)*Math.sin(t*.74)
    // Pack the time between the two horizontal wind components.
    if(!rain) weather.material.uniforms.wind.value.set(wind,t,cross)
    for(let i=0;i<flakes.length;i+=stride) {
      const speed=rain?8.6+i%11*.36:1.1+i%5*.29
      const vx=wind+Math.sin(t*2+i)*(rain?.25:.65)
      const vz=rain?cross:cross+Math.cos(i+t*1.6)*.58
      flakes[i]+=dt*vx
      flakes[i+1]-=dt*speed
      flakes[i+2]+=dt*vz
      for(let j=0;j<3;j++) {
        const diff=flakes[i+j]-(j===0?p.x:j===1?y:p.z)
        if(Math.abs(diff)>span*.5) {
          flakes[i+j]-=Math.round(diff/span)*span
          // Break up repeated sheets when the wind carries flakes around the box.
          if(j<2) flakes[i+2]+=span*((i*67%251)/251-.5)
        }
      }
      const x=flakes[i],z=flakes[i+2]
      if(storm && i%15===0) flakes[i+1]=ground(x,z)+.3+.28*Math.sin(t*3+i)
      if((x-p.x)**2+(z-p.z)**2<1 || (level.id===2 && x>=72 && x<80 && Math.abs(z-7)<1.7) || covered(x,z)) {
        flakes[i+1]=y+span*(.46+(i%23)*.0018)
      }
      if(rain) {
        flakes[i+3]=x-vx*.029
        flakes[i+4]=flakes[i+1]+speed*.029
        flakes[i+5]=z-vz*.029
      }
    }
    points.attributes.position.needsUpdate=true
    if(splash) splash(p,dt)
  }
}
