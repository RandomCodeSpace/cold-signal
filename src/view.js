import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { batch, group, glow, scenery } from './scenery.js'
import { ground, eye, objectives, clamp } from './mission.js'

import { soldier } from './guard.js'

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
  const [world,model]=await Promise.all([scenery(scene),new GLTFLoader().loadAsync('./assets/rifle.glb')])
  const gun=group(fore)
  gun.add(model.scene)
  const guards=state.guards.map(()=>soldier(scene))
  const cameras=state.cameras.map(()=>{
    const body=group(scene), b=batch(body)
    b.box(0x16232c,0,0,-.13,.44,.33,.78)
    b.box(0xb9c5cb,0,.17,-.16,.53,.09,.95)
    b.finish().castShadow=false
    return {body,lamp:glow(body,0,0,-.56,0xff290d,1.12)}
  })
  const smoke=Array.from({length:9},()=>glow(scene,22,1,-34,0x37efa8,3))
  const sparks=glow(scene,0,0,0,0xffbb66,.52)
  let sparkTime=0,kick=0,walk=0
  const flakes=new Float32Array(1050*3)
  for(let i=0;i<flakes.length;i++) flakes[i]=Math.random()*36-18
  const points=new T.BufferGeometry()
  points.setAttribute('position',new T.BufferAttribute(flakes,3))
  const snow=new T.Points(points,new T.PointsMaterial({color:0xf1fbff,size:.046,transparent:true,opacity:.66,depthWrite:false}))
  scene.add(snow)
  function resize() {
    const w=innerWidth,h=innerHeight
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.8,Math.sqrt(1650000/(w*h))))
    renderer.setSize(w,h,false)
    camera.aspect=eyeCam.aspect=w/h
    eyeCam.fov=w<h?83:57
    eyeCam.updateProjectionMatrix()
  }
  resize()
  addEventListener('resize',resize)
  document.body.prepend(renderer.domElement)
  const projected=new T.Vector3()
  function render(s,input,dt) {
    const p=s.player,t=s.time,pace=Math.hypot(input.x,input.z)
    walk+=dt*(p.crouch?6:10)*pace
    kick=Math.max(0,kick-dt*7)
    sparkTime-=dt
    sparks.visible=sparkTime>0
    camera.position.set(p.x,eye(p),p.z)
    camera.rotation.set(p.pitch,-p.yaw,0,'YXZ')
    const fov=camera.aspect<1?83:clamp(95/camera.aspect,53,69)
    camera.fov=input.scope?fov*.27:fov
    camera.updateProjectionMatrix()
    world.sky.position.copy(camera.position)
    world.sky.position.y+=5
    if (s.stage<3) world.dish.rotation.y=Math.PI+.76*Math.cos(t*.36)
    world.lights.forEach(l=>l.visible=s.stage<3 && t%1.6<1)
    smoke.forEach((m,i)=>{
      const f=(t*.42+i/9)%1
      m.position.set(22+f*2, .2+f*5,-34+Math.sin(i+t)*.45)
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
      animate(g,ground(g.x,g.z),t,dt,i)
    })
    for (let i=0;i<flakes.length;i+=3) {
      flakes[i]+=dt*1.5
      flakes[i+1]-=dt*(1.4+i%5*.3)
      for(let j=0;j<3;j++) {
        const diff=flakes[i+j]-(j===0?p.x:j===1?eye(p):p.z)
        if(diff>18) flakes[i+j]-=36
        if(diff< -18) flakes[i+j]+=36
      }
    }
    points.attributes.position.needsUpdate=true
    snow.frustumCulled=false
    renderer.clear()
    renderer.render(scene,camera)
    if(!input.scope) {
      const reload=Math.sin(p.reload/1.55*Math.PI)
      gun.position.set(Math.sin(walk)*.009*pace,Math.sin(t*1.74)*.002+Math.cos(2*walk)*.005*pace-.08*reload,kick*.056)
      gun.rotation.set(kick*.047-reload*.36,reload*.26,-reload*.55)
      renderer.clearDepth()
      renderer.render(fore,eyeCam)
    }
    const o=objectives[s.stage]
    if(o) return projected.set(o.x,2.3,o.z).project(camera)
  }
  return {render,fire(){kick=1},impact(v){sparks.position.copy(v);sparkTime=.12}}
}
