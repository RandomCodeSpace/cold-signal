import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { batch, group, glow, scenery, project } from './scenery.js'
import { level, target, ground, eye, objectives, clamp, sight, cabins, guns } from './mission.js'

import { createEffects, createSplashes, flakeTexture, flashTexture, smokeTexture } from './effects.js'
import { soldier, guardKit } from './guard.js'
import { arrived, progress } from './models.js'

// Reflections for the gun. The sky tint keeps metal consistent with the chapter.
function reflections(renderer) {
  const room=new T.Scene(),box=new T.BoxGeometry()
  const panel=(color,power,x,y,z,w,h,d)=>{
    const part=new T.Mesh(box,new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(power),side:T.DoubleSide}))
    part.position.set(x,y,z)
    part.scale.set(w,h,d)
    room.add(part)
  }
  panel(0x39434d,1,0,0,0,20,20,20)
  panel(0xffffff,3.4,0,9,-2,13,.2,9)
  panel(0xffffff,2.1,-9,2,1,.2,7,5)
  panel(0xffffff,1.2,9,1,-4,.2,3,11)
  const generator=new T.PMREMGenerator(renderer),{render}=renderer
  // Start the compilation of these shaders without a picture. They are complete when the files arrive.
  renderer.render=(scene,camera)=>{renderer.compile(scene,camera)}
  generator.fromScene(room,.035).dispose()
  renderer.render=render
  return tint=>{
    for(const {material} of room.children) material.color.multiply(tint)
    const map=generator.fromScene(room,.035).texture
    generator.dispose()
    return map
  }
}

const textures=material=>Object.values(material??{}).filter(value=>value?.isTexture)
// The browser decodes these files outside the main thread and turns them for WebGL, which cannot turn an ImageBitmap.
let turned=false
const decoding={premultiplyAlpha:'none',colorSpaceConversion:'none',get imageOrientation() {turned=true;return 'flipY'}}
async function decode(url) {
  const file=await fetch(url,{cache:'force-cache'})
  const bitmap=await createImageBitmap(await file.blob(),decoding)
  if(turned) return bitmap // An old browser does not read this option.
}
// Send all images to the graphics memory, a few at a time. An image element would decode again during the upload.
async function upload(renderer,roots,rest) {
  const sources=new Map()
  for(const root of roots) root.traverse(({material})=>{
    for(const map of textures(material)) sources.set(map.source,(sources.get(map.source)??new Set()).add(map))
  })
  const waiting=[...sources]
  async function next() {
    for(let entry;entry=waiting.pop();) {
      const [source,maps]=entry,image=source.data
      const bitmap=image instanceof HTMLImageElement && await decode(image.src).catch(()=>{})
      await rest()
      if(bitmap) {
        source.data=bitmap
        for(const map of maps) map.flipY=false
      }
      for(const map of maps) renderer.initTexture(map)
      if(!bitmap) continue
      // The image element is small. The renderer needs it again if the browser takes the graphics memory.
      source.data=image
      for(const map of maps) map.flipY=true
      bitmap.close()
    }
  }
  await Promise.all([next(),next(),next()])
}

// The browser compiles shaders in parallel. The first use of an incomplete one would stop the page.
async function compiled({info:{programs}},rest,report) {
  for(;;) {
    const part=programs.filter(program=>program.isReady()).length/programs.length
    report?.(part)
    if(part===1) return
    await new Promise(done=>setTimeout(done,10))
    await rest()
  }
}

// The shadow pass has its own materials. Compile equal ones first, so that it finds complete programs.
function compileShadows(renderer,scene,camera) {
  const casters=new T.Group(),known=new Set(),target=new T.WebGLRenderTarget(1,1),{fog}=scene
  scene.traverse(part=>{
    if(!part.castShadow || !part.material) return
    const {side,map,alphaTest}=part.material,key=[part.type,part.isInstancedMesh,side,!!map,alphaTest].join()
    if(known.has(key)) return
    known.add(key)
    const twin=part.clone(false)
    twin.material=new T.MeshDepthMaterial({side:[T.BackSide,T.FrontSide,T.DoubleSide][side],map,alphaTest})
    casters.add(twin)
  })
  scene.fog=null
  renderer.setRenderTarget(target)
  renderer.compile(casters,camera,scene)
  renderer.setRenderTarget(null)
  scene.fog=fog
}

// `rest` gives the browser time between two parts of the work. It fails if the player selected another chapter.
export async function createView(state,rest) {
  const renderer=new T.WebGLRenderer({antialias:true,alpha:false})
  renderer.debug.checkShaderErrors=false // Each check waits for the graphics process.
  const roots=[new T.Scene(),new T.Scene()],listeners=new AbortController()
  function dispose() {
    listeners.abort()
    // Some materials and textures belong to all chapters. They must not keep this renderer.
    for(const root of roots) root.traverse(({geometry,material})=>{
      geometry?.dispose()
      for(const map of textures(material)) map.dispose()
      material?.dispose()
    })
    renderer.dispose()
    renderer.forceContextLoss()
    renderer.domElement.remove()
  }
  try {
    return {...await build(state,rest,renderer,...roots,listeners.signal),canvas:renderer.domElement,dispose,
      lost:()=>renderer.getContext().isContextLost()}
  } catch(error) {
    dispose()
    throw error
  }
}

async function build(state,rest,renderer,scene,fore,signal) {
  renderer.toneMapping=T.ReinhardToneMapping
  renderer.toneMappingExposure=[1.36,1.55,1.4,1.22,1.22,1.65,1.24,1.48][level.id-1]
  renderer.shadowMap.enabled=true
  renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.needsUpdate=true
  renderer.autoClear=false
  const camera=new T.PerspectiveCamera(60,1,.05,285),eyeCam=new T.PerspectiveCamera(57,1,.015,3)
  eyeCam.position.set(-.15,.166,.018)
  const light=new T.DirectionalLight(0xfff4de,2.6)
  light.position.set(-2,4,-2)
  const fill=new T.HemisphereLight(0xe7f4ff,0xa7c5e0,1.35)
  fore.add(light,fill)
  const reflect=reflections(renderer)
  const [world,model,cloth,guardModel,loadout]=await Promise.all([
    scenery(scene,rest),new GLTFLoader().loadAsync('./assets/rifle.glb'),
    new T.TextureLoader().loadAsync('./assets/ripstop.webp'),new GLTFLoader().loadAsync('./assets/guard.glb'),
    new GLTFLoader().loadAsync('./assets/loadout.glb')
  ])
  await rest()
  await compiled(renderer,rest)
  // Light the gun with the colours of the chapter, but keep it easy to see.
  const sun=scene.children.find(part=>part.isDirectionalLight)
  light.color.lerp(sun.color,.6)
  const tint=scene.fog.color.clone()
  tint.multiplyScalar(1/Math.max(tint.r,tint.g,tint.b)).lerp(new T.Color(0xffffff),.55)
  fill.color.multiply(tint)
  fore.environment=reflect(tint)
  fore.environmentIntensity=.85
  await rest()
  cloth.colorSpace=T.SRGBColorSpace
  cloth.wrapS=cloth.wrapT=T.MirroredRepeatWrapping
  // The gun exports have vertex colours only. Project the cloth along the forearm in model space.
  const finished=new Set()
  function dress(part) {
    const material=part.material
    if(!material) return
    const first=!finished.has(material)
    finished.add(material)
    if(material.name==='Ripstop') {
      const pos=part.geometry.attributes.position
      const uv=new T.BufferAttribute(new Float32Array(pos.count*2),2)
      for(let i=0;i<pos.count;i++) {
        const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
        uv.setXY(i,(x-y)*2.4,(x+y-z)*1.8)
      }
      part.geometry.setAttribute('uv',uv)
      material.map=cloth
      if(first) material.color.multiplyScalar(4)
    } else if(material.name==='Parkerized') {
      project(part.geometry,.35)
      material.map=world.wear
      material.color.setScalar(1.7)
    } else if(material.name==='Polymer') {
      // Moulded parts have a fine, shallow grain.
      project(part.geometry,.12)
      material.map=material.bumpMap=world.wear
      material.bumpScale=.8
      material.color.setScalar(1.7)
    } else if(material.name==='Elastomer' && loadout.scene.getObjectById(part.id)) {
      // Glove leather. A fine scale turns the concrete grain into creases.
      project(part.geometry,.085)
      material.map=material.bumpMap=world.wear
      material.bumpScale=2.4
      material.color.setScalar(1.5)
    }
  }
  model.scene.traverse(dress)
  loadout.scene.traverse(dress)
  await rest()
  const gun=group(fore)
  gun.add(model.scene,loadout.scene)
  const {K9,V9,M12,Support,Slide,Pump}=Object.fromEntries(loadout.scene.children.map(part=>[part.name,part]))
  const weapons={SR4:model.scene,K9,V9,M12}
  const grenade=group(scene),shell=batch(grenade)
  shell.stone(0x475b33,0,0,0,.105,.13,.105)
  shell.box(0x1c2527,0,.12,0,.11,.065,.082)
  shell.finish().castShadow=false
  glow(grenade,0,.18,0,0xff3923,.7)
  const blast=glow(scene,0,0,0,0xff9a2c,9)
  const kits=guardKit(guardModel.scene,cloth)
  const guards=state.guards.map((_,i)=>soldier(scene,kits,i,glow))
  const barrel=new T.CylinderGeometry(1,1,1,16).rotateX(Math.PI/2)
  const cameras=state.cameras.map(()=>{
    const body=group(scene), b=batch(body)
    b.box(0xaeb8bd,0,0,-.12,.36,.27,.7)
    b.box(0xc9d1d5,0,.17,-.18,.45,.045,.92)
    b.box(0x2a343a,0,0,.25,.3,.21,.06)
    b.box(0x2a343a,0,-.2,-.02,.11,.2,.13)
    for(const [color,r,z,long] of [[0x20292e,.125,-.53,.16],[0x8d979c,.105,-.6,.05],[0x07141f,.082,-.62,.03]]) b.shape(barrel,color,0,-.01,z,r,r,long)
    b.box(0x5b1008,.12,.085,-.475,.045,.045,.02)
    b.finish().castShadow=false
    return {body,lamp:glow(body,.12,.085,-.53,0xff290d,.95)}
  })
  const exit=objectives.at(-1)
  // Signal smoke leaves one flare, widens and drifts with the wind.
  const plume=smokeTexture()
  const smoke=Array.from({length:14},(_,i)=>{
    const puff=new T.Sprite(new T.SpriteMaterial({toneMapped:false,map:plume,transparent:true,depthWrite:false,rotation:i*2.4}))
    scene.add(puff)
    return puff
  })
  const flare=glow(scene,exit.x,ground(exit.x,exit.z)+.3,exit.z,0x37efa8,2.4)
  const fresh=new T.Color(0x3df0a4),stale=new T.Color(0x8fb3a6)
  const effects=createEffects(scene)
  const flash=new T.Sprite(new T.SpriteMaterial({toneMapped:false,map:flashTexture(),color:0xffc27a,blending:T.AdditiveBlending,depthWrite:false}))
  const wisp=new T.Sprite(new T.SpriteMaterial({toneMapped:false,map:smokeTexture(),color:0xbfc4c8,depthWrite:false}))
  gun.add(flash,wisp)
  // This light stays in the scene at zero power. A new light would recompile every shader.
  const muzzle=new T.PointLight(0xffa850,0,13,1.6)
  scene.add(muzzle)
  const from=new T.Vector3(),to=new T.Vector3()
  const heard=state.guards.map(g=>g.lastShot)
  // Suppressed guns show a small flash.
  const blaze={SR4:.13,V9:.1,K9:.27,M12:.4},power={SR4:3,V9:2,K9:8,M12:13}
  let lastShot,shade=1
  const casing=new T.Mesh(new T.CylinderGeometry(.004,.0045,.026,8),new T.MeshStandardMaterial({color:0xeeba67,metalness:.38}))
  fore.add(casing)
  let walk=0
  const rain=level.id===3,storm=level.id===8
  const stride=rain?6:3
  const flakes=new Float32Array(stride*(rain?1500:storm?2750:level.id<3?1050:0))
  for(let i=0;i<flakes.length;i+=stride) {
    flakes[i]=state.player.x+Math.random()*36-18
    flakes[i+1]=eye(state.player)+Math.random()*36-18
    flakes[i+2]=state.player.z+Math.random()*36-18
  }
  const points=new T.BufferGeometry()
  points.setAttribute('position',new T.BufferAttribute(flakes,3))
  const weather=rain?
    new T.LineSegments(points,new T.LineBasicMaterial({color:0xc2dff6,transparent:true,opacity:.33,depthWrite:false})):
    new T.Points(points,new T.PointsMaterial({color:0xf1fbff,map:flakeTexture(),size:storm?.105:.074,transparent:true,opacity:.8,depthWrite:false}))
  weather.frustumCulled=false
  if(flakes.length) scene.add(weather)
  let scale=1
  function resize() {
    const w=document.body.clientWidth,h=document.body.clientHeight
    renderer.setDrawingBufferSize(w,h,Math.min(devicePixelRatio,1.8,Math.sqrt(1650000/(w*h)))*scale)
    camera.aspect=eyeCam.aspect=w/h
    eyeCam.updateProjectionMatrix()
  }
  resize()
  addEventListener('resize',resize,{signal})
  const covered=(x,z)=>level.roofs?.some(([cx,cz,w,d])=>Math.abs(x-cx)<w/2 && Math.abs(z-cz)<d/2) ||
    level.hangars.some(([hx,hz])=>Math.abs(hx-x)<8 && Math.abs(hz-z)<8) ||
    cabins.some(c=>Math.abs(x-c.x)<c.w/2 && Math.abs(z-c.z)<c.d/2)
  const splash=rain && createSplashes(scene,covered)
  // The camera can be above the muzzle, so start slightly low and to the right.
  function impact(hit) {
    if(hit.material!=='blast') {
      from.set(.13,-.12,-.9).applyQuaternion(camera.quaternion).add(camera.position)
      effects.tracer(from,to.set(hit.x,hit.y,hit.z),.012)
    }
    effects.impact(hit)
  }
  const projected=new T.Vector3(),calm=matchMedia('(prefers-reduced-motion: reduce)')
  function render(s,input,dt) {
    const p=s.player,t=s.time+(s.fall||0),pace=Math.hypot(input.x,input.z)
    walk+=dt*(p.prone?3:p.crouch?6:10)*pace
    const aim=sight(p),fall=s.fall||0
    const drop=Math.min(eye(p)-ground(p.x,p.z)-.28,4.905*fall*fall)
    camera.position.set(p.x,eye(p)-drop,p.z)
    const sway=calm.matches?0:1
    camera.rotation.set(aim.pitch-.22*fall*sway,-aim.yaw,(aim.roll-.77*fall)*sway,'YXZ')
    const fov=clamp(95/camera.aspect,53,69)
    camera.fov=input.scope?fov*guns[p.weapon].zoom:fov
    camera.updateProjectionMatrix()
    world.rooms.forEach(({shutter,stock},id)=>{
      const open=s.open.includes(id),x=cabins[id].door.x
      shutter.position.x=open?Math.min(x+1.86,shutter.position.x+dt*6):x
      stock.visible=!s.looted.includes(id)
    })
    grenade.visible=!!s.frag
    if(s.frag) {
      grenade.position.copy(s.frag)
      grenade.rotation.x=t*10
    }
    const age=t-(s.blast?.time??-1)
    blast.visible=age<.48
    if(blast.visible) {
      blast.position.copy(s.blast)
      blast.position.y+=.5
      blast.scale.setScalar(7+age*22)
      blast.material.opacity=(1-age/.48)**2
    }
    world.sky.position.copy(camera.position)
    world.sky.position.y+=5
    world.aircraft?.(t)
    world.animate?.(s,t,dt)
    world.pickups(s,input.scope)
    if(world.runway) world.runway.visible=s.stage<2
    if (world.dish && s.stage<4) world.dish.rotation.y=Math.PI+.76*Math.cos(t*.36)
    world.lights.forEach(l=>l.visible=s.stage<(world.runway?2:4) && t%1.6<1)
    smoke.forEach((m,i)=>{
      const f=(t*.16+i/14)%1
      m.position.set(exit.x+f*f*4.2+Math.sin(i*2.1+t*.6)*f*.5,flare.position.y+f*6.2,exit.z+Math.sin(i*1.7+t*.5)*f*.9)
      m.scale.setScalar(.7+f*4.4)
      m.material.color.lerpColors(fresh,stale,f)
      m.material.opacity=Math.min(1,f*9)*(1-f)**1.4*.95
      m.material.rotation=i*2.4+t*(i%2?.12:-.12)
    })
    flare.scale.setScalar(2.2+.5*Math.sin(t*31)*Math.sin(t*17))
    cameras.forEach(({body,lamp},i)=>{
      const c=s.cameras[i]
      body.position.set(c.x,3.6,c.z)
      lamp.visible=s.stage<2&&!c.broken
      body.rotation.set(lamp.visible?-.24:-1.1,-c.yaw,0,'YXZ')
    })
    guards.forEach((animate,i)=>{
      const g=s.guards[i]
      animate(g,ground(g.x,g.z),t,p,input.scope)
      if(g.lastShot!==heard[i] && t-g.lastShot<.1) {
        heard[i]=g.lastShot
        from.set(g.x+Math.sin(g.yaw)*.8,ground(g.x,g.z)+1.42,g.z-Math.cos(g.yaw)*.8)
        // Pass beside the camera so the streak shows where the shot came from.
        to.set(i%2?.42:-.42,-.1,0).applyQuaternion(camera.quaternion).add(camera.position)
        effects.tracer(from,to,.03)
      }
    })
    for (let i=0;i<flakes.length;i+=stride) {
      flakes[i]+=dt*(storm?8+Math.sin(t)*4:rain?3:1.5)
      flakes[i+1]-=dt*(rain?19:1.4+i%5*.3)
      for(let j=0;j<3;j++) {
        const diff=flakes[i+j]-(j===0?p.x:j===1?eye(p):p.z)
        if(Math.abs(diff)>18) flakes[i+j]-=Math.round(diff/36)*36
      }
      // Keep flakes outside the near plane and out of the covered rooms.
      const x=flakes[i],z=flakes[i+2]
      if((x-p.x)**2+(z-p.z)**2<1 || (world.runway && (ground(x,z)<-2.9 || (x>=72 && x<80 && Math.abs(z-7)<1.7))) ||
        covered(x,z)) {
        flakes[i+1]=eye(p)+17
      }
      if(rain) {
        flakes[i+3]=x-.09
        flakes[i+4]=flakes[i+1]+.57
        flakes[i+5]=z
      }
    }
    points.attributes.position.needsUpdate=true
    effects.animate(dt)
    if(splash) splash(p,dt)
    const since=t-(p.lastShot??-1)
    muzzle.intensity=since<.07?power[p.weapon]*(1-since/.07):0
    if(muzzle.intensity) muzzle.position.set(.15,-.1,-1.1).applyQuaternion(camera.quaternion).add(camera.position)
    renderer.clear()
    renderer.render(scene,camera)
    if(!input.scope) {
      for(const id in weapons) weapons[id].visible=id===p.weapon
      flash.position.z={SR4:-1.04,K9:-.76,V9:-.79,M12:-.97}[p.weapon]
      const reload=Math.sin(p.reload/guns[p.weapon].reload*Math.PI)
      const age=t-(p.lastShot??-1)
      Slide.visible=V9.visible
      Slide.position.z=.038*Math.sin(Math.min(1,age/.12)*Math.PI)
      Pump.visible=M12.visible
      Pump.position.z=.105*Math.sin(clamp((age-.18)/.4,0,1)*Math.PI)
      Support.visible=M12.visible || K9.visible
      Support.position.set(0,M12.visible?-.04:0,M12.visible?Pump.position.z:0)
      const kick=age<.235 ? 32*age*Math.exp(1-32*age) : 0
      gun.position.set(Math.sin(walk)*.009*pace*sway,(Math.sin(t*1.74)*.002+Math.cos(2*walk)*.005*pace)*sway-.08*reload-.46*fall,kick*.05)
      if(p.weapon==='V9') {
        gun.position.y+=.041
        gun.position.x+=.021
      }
      gun.rotation.set(kick*.052-reload*.36-aim.pitch*.06,reload*.26,-reload*.55-aim.roll*.7+(p.prone?.115:0)+(p.weapon==='V9'?.11:0))
      flash.visible=age<.055
      if(flash.visible && p.lastShot!==lastShot) {
        lastShot=p.lastShot
        flash.material.rotation=Math.random()*6.28
        flash.scale.setScalar(blaze[p.weapon]*(.8+Math.random()*.4))
      }
      const haze=age/.5
      wisp.visible=haze<1
      wisp.position.set(.01,.03+haze*.07,flash.position.z+.02)
      wisp.scale.setScalar(.05+haze*.16)
      wisp.material.opacity=.3*(1-haze)**2
      // Dim the gun under a roof and brighten it during a shot.
      shade+=((covered(p.x,p.z)?.55:1)-shade)*Math.min(1,dt*5)
      light.intensity=2.6*shade
      fill.intensity=1.35*(.6+.4*shade)+(flash.visible?blaze[p.weapon]*4:0)
      fore.environmentIntensity=.85*shade
      const ejection=age-(M12.visible?.28:0)
      casing.visible=ejection>=0 && ejection<.21
      if(casing.visible) {
        casing.position.set(.04+1.85*ejection,.026+1.14*ejection-4.905*ejection*ejection,-.4+.35*ejection)
        casing.rotation.set(ejection*26,ejection*31,ejection*18)
      }
      renderer.clearDepth()
      renderer.render(fore,eyeCam)
    }
    const o=target(s)
    if(o) return projected.set(o.x,ground(o.x,o.z)+2.3,o.z).project(camera)
  }
  // Draw every object once during loading. The first shot or turn then has no shader or texture to prepare.
  function warm() {
    render(state,{x:0,z:0},0)
    const saved=[]
    for(const root of [scene,fore]) root.traverse(part=>{
      const {visible,frustumCulled,count}=part
      saved.push([part,{visible,frustumCulled,...part.isInstancedMesh && {count}}])
      if(!part.isLight) part.visible=true
      part.frustumCulled=false
      if(part.isInstancedMesh) part.count=Math.max(1,count)
    })
    renderer.clear()
    renderer.render(scene,camera)
    renderer.render(fore,eyeCam)
    for(const [part,values] of saved) Object.assign(part,values)
    renderer.shadowMap.needsUpdate=true
  }
  // Some chapters exchange their materials after the first load.
  await arrived()
  await new Promise(done=>setTimeout(done))
  await rest()
  // The browser compiles all shaders at the same time while the images go to the graphics memory.
  world.pickups(state)
  if(splash) splash(state.player,0)
  renderer.compile(scene,camera)
  await rest()
  renderer.compile(fore,eyeCam)
  compileShadows(renderer,scene,camera)
  await upload(renderer,[scene,fore],rest)
  await compiled(renderer,rest,part=>{progress.shaders=part})
  warm()
  await rest()
  T.Cache.clear()
  function detail(value) {
    scale=value
    resize()
  }
  return {render,impact,detail}
}
