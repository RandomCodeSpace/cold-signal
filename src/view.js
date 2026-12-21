import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { batch, group, glow, scenery } from './scenery.js'
import { level, target, ground, eye, objectives, clamp, sight, cabins } from './mission.js'

import { soldier, guardKit } from './guard.js'

// One short-lived burst per shot. Debris reflects off the surface towards the
// shooter and falls under gravity. Snow scatters upwards instead.
function debris(scene) {
  const mesh=new T.InstancedMesh(new T.IcosahedronGeometry(1),new T.MeshBasicMaterial(),32)
  mesh.frustumCulled=false
  mesh.count=0
  scene.add(mesh)
  const particles=Array.from({length:mesh.instanceMatrix.count},()=>({
    point:new T.Vector3(),velocity:new T.Vector3(),life:0
  }))
  const piece=new T.Object3D()
  let cursor=0
  function impact(hit) {
    const snow=hit.material==='snow',metal=hit.material==='metal',gear=hit.material==='gear'
    const color=new T.Color({snow:0xeffaff,metal:0xffb14f,gear:0x45525f,stone:0x8b9194}[hit.material])
    for(let i=0;i<(gear?6:16);i++) {
      const p=particles[cursor++%particles.length]
      const speed=metal?4.4:gear?1.6:2.6
      p.point.set(hit.x-hit.dx*.09,hit.y-hit.dy*.09,hit.z-hit.dz*.09)
      p.velocity.set(Math.random()-.5-hit.dx*.43,Math.random()+(snow?.45:0),Math.random()-.5-hit.dz*.43).multiplyScalar(speed)
      p.life=.22+Math.random()*.24
      p.size=(gear?.018:.043)*(.5+Math.random())
      p.color=color
    }
  }
  function animate(dt) {
    let count=0
    for(const p of particles) {
      if((p.life-=dt)<=0) continue
      p.point.addScaledVector(p.velocity,dt)
      p.point.y-=4.905*dt*dt
      p.velocity.y-=9.81*dt
      if(p.point.y<ground(p.point.x,p.point.z)) {p.life=0;continue}
      piece.position.copy(p.point)
      piece.scale.setScalar(p.size*Math.min(1,p.life*6))
      piece.updateMatrix()
      mesh.setMatrixAt(count,piece.matrix)
      mesh.setColorAt(count++,p.color)
    }
    mesh.count=count
    if(count) mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
  }
  return {impact,animate}
}

function compactGun(parent) {
  const root=group(parent),b=batch(root)
  const steel=0x414b52,black=0x101820,trim=0xbe8135
  b.box(black,0,-.017,-.24,.084,.123,.34)
  b.box(steel,0,.024,-.36,.086,.072,.44)
  b.box(black,0,-.017,-.49,.08,.066,.22)
  b.beam(steel,0,.01,-.53,0,.01,-.72,.019)
  b.beam(black,0,.01,-.68,0,.01,-.75,.027)
  b.box(steel,0,-.14,-.38,.048,.22,.081)
  for(let i=0;i<26;i++) b.box(black,0,.067,-.126-i*.017,.065,.012,.01)
  for(const side of [-1,1]) {
    for(let i=0;i<7;i++) b.box(black,.043*side,.028,-.4-i*.026,.006,.031,.018)
    b.box(black,.038*side,.117,-.34,.012,.097,.049)
    b.box(trim,.04*side,.015,-.218,.012,.06,.012)
    b.box(steel,.019*side,.092,-.566,.009,.056,.012)
  }
  b.box(black,0,.166,-.34,.088,.015,.049)
  b.box(0xff532e,0,.091,-.565,.006,.037,.009)
  b.beam(0x414e58,-.24,-.25,-.18,-.073,-.081,-.477,.071)
  b.beam(black,-.09,-.1,-.445,-.072,-.072,-.486,.065)
  b.stone(black,-.041,-.055,-.5,.066,.056,.088)
  for(let i=0;i<4;i++) b.beam(0x283039,-.067,-.05,-.466-i*.024,-.051,.006,-.466-i*.024,.016)
  b.finish()
  return root
}

export async function createView(state) {
  const renderer=new T.WebGLRenderer({antialias:true,alpha:false})
  renderer.shadowMap.enabled=true
  renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.needsUpdate=true
  renderer.autoClear=false
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(60,1,.05,285)
  const fore=new T.Scene(), eyeCam=new T.PerspectiveCamera(57,1,.015,3)
  eyeCam.position.set(-.15,.166,.018)
  const light=new T.DirectionalLight(0xfff4de,2.6)
  light.position.set(-2,4,-2)
  fore.add(light,new T.HemisphereLight(0xe7f4ff,0xa7c5e0,1.7))
  const [world,model,cloth,guardModel]=await Promise.all([
    scenery(scene),new GLTFLoader().loadAsync('./assets/rifle.glb'),
    new T.TextureLoader().loadAsync('./assets/ripstop.webp'),new GLTFLoader().loadAsync('./assets/guard.glb')
  ])
  cloth.colorSpace=T.SRGBColorSpace
  cloth.wrapS=cloth.wrapT=T.MirroredRepeatWrapping
  // The rifle export has vertex colours only. Project along the forearm in model space.
  model.scene.traverse(part=>{
    if(part.material?.name!=='Ripstop') return
    const pos=part.geometry.attributes.position
    const uv=new T.BufferAttribute(new Float32Array(pos.count*2),2)
    for(let i=0;i<pos.count;i++) {
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
      uv.setXY(i,(x-y)*2.4,(x+y-z)*1.8)
    }
    part.geometry.setAttribute('uv',uv)
    part.material.map=cloth
    part.material.color.multiplyScalar(4)
  })
  const gun=group(fore)
  gun.add(model.scene)
  const automatic=compactGun(gun)
  const grenade=group(scene),shell=batch(grenade)
  shell.stone(0x475b33,0,0,0,.105,.13,.105)
  shell.box(0x1c2527,0,.12,0,.11,.065,.082)
  shell.finish().castShadow=false
  glow(grenade,0,.18,0,0xff3923,.7)
  const blast=glow(scene,0,0,0,0xff9a2c,9)
  const kits=guardKit(guardModel.scene,cloth)
  const guards=state.guards.map((_,i)=>soldier(scene,kits,i,glow))
  const cameras=state.cameras.map(()=>{
    const body=group(scene), b=batch(body)
    b.box(0x16232c,0,0,-.13,.44,.33,.78)
    b.box(0xb9c5cb,0,.17,-.16,.53,.09,.95)
    b.finish().castShadow=false
    return {body,lamp:glow(body,0,0,-.56,0xff290d,1.12)}
  })
  const exit=objectives[3]
  const smoke=Array.from({length:9},()=>glow(scene,exit.x,1,exit.z,0x37efa8,3))
  const chips=debris(scene)
  const flash=glow(gun,0,0,-1.04,0xffb568,.22)
  const casing=new T.Mesh(new T.CylinderGeometry(.006,.006,.044,8),new T.MeshStandardMaterial({color:0xeeba67,metalness:.38}))
  fore.add(casing)
  let walk=0
  const flakes=new Float32Array(1050*3)
  for(let i=0;i<flakes.length;i++) flakes[i]=Math.random()*36-18
  const points=new T.BufferGeometry()
  points.setAttribute('position',new T.BufferAttribute(flakes,3))
  const snow=new T.Points(points,new T.PointsMaterial({color:0xf1fbff,size:.046,transparent:true,opacity:.66,depthWrite:false}))
  scene.add(snow)
  function resize() {
    const w=document.body.clientWidth,h=document.body.clientHeight
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.8,Math.sqrt(1650000/(w*h))))
    renderer.setSize(w,h,false)
    camera.aspect=eyeCam.aspect=w/h
    eyeCam.updateProjectionMatrix()
  }
  resize()
  addEventListener('resize',resize)
  document.body.prepend(renderer.domElement)
  const projected=new T.Vector3()
  function render(s,input,dt) {
    const p=s.player,t=s.time+(s.fall||0),pace=Math.hypot(input.x,input.z)
    walk+=dt*(p.prone?3:p.crouch?6:10)*pace
    chips.animate(dt)
    const aim=sight(p),fall=s.fall||0
    const drop=Math.min(eye(p)-ground(p.x,p.z)-.28,4.905*fall*fall)
    camera.position.set(p.x,eye(p)-drop,p.z)
    camera.rotation.set(aim.pitch-.22*fall,-aim.yaw,aim.roll-.77*fall,'YXZ')
    const fov=clamp(95/camera.aspect,53,69)
    camera.fov=input.scope?fov*.27:fov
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
    if(world.runway) world.runway.visible=s.stage===0
    if (world.dish && s.stage<3) world.dish.rotation.y=Math.PI+.76*Math.cos(t*.36)
    world.lights.forEach(l=>l.visible=s.stage<(world.runway?1:3) && t%1.6<1)
    smoke.forEach((m,i)=>{
      const f=(t*.42+i/9)%1
      m.position.set(exit.x+f*2, .2+f*5,exit.z+Math.sin(i+t)*.45)
      m.material.opacity=(1-f)*.85
    })
    cameras.forEach(({body,lamp},i)=>{
      const c=s.cameras[i]
      body.position.set(c.x,3.6,c.z)
      lamp.visible=!s.stage&&!c.broken
      body.rotation.set(lamp.visible?-.24:-1.1,-c.yaw,0,'YXZ')
    })
    guards.forEach((animate,i)=>{
      const g=s.guards[i]
      animate(g,ground(g.x,g.z),t,p,input.scope)
    })
    for (let i=0;i<flakes.length;i+=3) {
      flakes[i]+=dt*1.5
      flakes[i+1]-=dt*(1.4+i%5*.3)
      for(let j=0;j<3;j++) {
        const diff=flakes[i+j]-(j===0?p.x:j===1?eye(p):p.z)
        if(diff>18) flakes[i+j]-=36
        if(diff< -18) flakes[i+j]+=36
      }
      // Keep flakes outside the near plane and out of the covered rooms.
      const x=flakes[i],z=flakes[i+2]
      if((x-p.x)**2+(z-p.z)**2<1 || ground(x,z)<-2.9 ||
        level.hangars.some(([hx,hz])=>Math.abs(hx-x)<8 && Math.abs(hz-z)<8) ||
        cabins.some(c=>Math.abs(x-c.x)<c.w/2 && Math.abs(z-c.z)<c.d/2)) {
        flakes[i+1]=eye(p)+17
      }
    }
    points.attributes.position.needsUpdate=true
    snow.frustumCulled=false
    renderer.clear()
    renderer.render(scene,camera)
    if(!input.scope) {
      automatic.visible=p.auto
      model.scene.visible=!p.auto
      flash.position.z=p.auto?-.76:-1.04
      const reload=Math.sin(p.reload/1.55*Math.PI)
      const age=t-(p.lastShot??-1)
      const kick=age<.235 ? 32*age*Math.exp(1-32*age) : 0
      gun.position.set(Math.sin(walk)*.009*pace,Math.sin(t*1.74)*.002+Math.cos(2*walk)*.005*pace-.08*reload-.46*fall,kick*.05)
      gun.rotation.set(kick*.052-reload*.36-aim.pitch*.06,reload*.26,-reload*.55-aim.roll*.7+(p.prone?.115:0))
      flash.visible=age<.055
      casing.visible=age<.21
      if(casing.visible) {
        casing.position.set(.04+1.85*age,.026+1.14*age-4.905*age*age,-.4+.35*age)
        casing.rotation.set(age*26,age*31,age*18)
      }
      renderer.clearDepth()
      renderer.render(fore,eyeCam)
    }
    const o=target(s)
    if(o) return projected.set(o.x,ground(o.x,o.z)+2.3,o.z).project(camera)
  }
  function dispose() {
    removeEventListener('resize',resize)
    renderer.dispose()
    renderer.forceContextLoss()
    renderer.domElement.remove()
  }
  return {render,impact:chips.impact,dispose}
}
