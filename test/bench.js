// CPU benchmark for the game rules and the guard animation. It is not a test, so `npm test` skips it.
// node test/bench.js [--src=../src] [--chapters=1,2] [--mode=patrol,alarm] [--ticks=3000] [--seed=0] [--hash] [--json]
// --src compares two versions of the game. --hash prints a digest of the game state instead of times.
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { createRequire } from 'node:module'

const options=Object.fromEntries(process.argv.slice(2).map(a=>a.replace(/^--/,'').split('=')))
if(!process.env.NODE_TEST_CONTEXT) await main()

async function main() {
  const src=options.src?pathToFileURL(resolve(options.src)+'/'):new URL('../src/',import.meta.url)
  // The two versions must each use their own copy of Three.js.
  const three=pathToFileURL(createRequire(new URL('game.js',src)).resolve('three')).href.replace('three.cjs','three.module.js')
  const T=await import(three)
  const { GLTFLoader }=await import(new URL('../examples/jsm/loaders/GLTFLoader.js',three))
  const m=await import(new URL('mission.js',src))
  const { installModels }=await import(new URL('models.js',src))
  const { guardGeometry, soldier }=await import(new URL('guard.js',src))
  const { drawMap }=await import(new URL('map.js',src))
  const load=async path=>{
    const data=await readFile(new URL('../'+path,src))
    return new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'')
  }
  const guardModel=(await load('assets/guard.glb')).scene
  const ticks=Number(options.ticks??3000)
  const list=(value,all)=>value?value.split(','):all
  const rows=[]
  for(const id of list(options.chapters,['1','2','3','4','5','6','7','8']).map(Number)) {
    for(const mode of list(options.mode,['patrol','alarm'])) {
      const began=performance.now()
      m.selectMission(id)
      const loading=performance.now()-began
      await installModels(new T.Scene(),load)
      const run=()=>play({T,m,soldier,drawMap,kits:guardGeometry(guardModel),mode,id})
      if('hash' in options) rows.push({chapter:id,mode,...run()})
      else {
        // The first pass lets the compiler finish. Its times do not count.
        run()
        rows.push({chapter:id,mode,load:loading,...run()})
      }
    }
  }
  if('json' in options) console.log(JSON.stringify(rows))
  else console.table(rows)

  function play({T,m,soldier,drawMap,kits,mode,id}) {
    let seed=id*7919+(mode==='alarm'?1:0)+1000*Number(options.seed??0)
    // Mulberry32. The same input runs in each version.
    const rng=()=>{
      let t=seed+=0x6d2b79f5
      t=Math.imul(t^t>>>15,t|1)
      t^=t+Math.imul(t^t>>>7,t|61)
      return ((t^t>>>14)>>>0)/4294967296
    }
    const alarm=mode==='alarm',s=m.mission(),p=s.player,{level}=m
    const digest='hash' in options && createHash('sha256')
    const input={x:0,z:0,scope:false,fire:false,use:false}
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(53,2.1,.05,285)
    const kitSet=kits.map(kit=>({...kit,material:new T.MeshBasicMaterial(),muzzle:-1}))
    kitSet.shade=new T.MeshBasicMaterial()
    const glow=(parent,x,y,z)=>{
      const sprite=new T.Sprite()
      sprite.position.set(x,y,z)
      parent.add(sprite)
      return sprite
    }
    const guards=s.guards.map((_,i)=>soldier(scene,kitSet,i,glow))
    const bodies=scene.children.filter(part=>part.isSkinnedMesh)
    const frustum=new T.Frustum(),clip=new T.Matrix4()
    const sketch=new Proxy({},{get:(o,k)=>o[k]??=()=>({addColorStop() {}}),set:(o,k,v)=>(k in o && typeof o[k]!=='function' || (o[k]=v),true)})
    const canvas=sketch.canvas={width:192,height:192,getContext:()=>sketch}
    globalThis.document={createElement:()=>({getContext:()=>sketch})}
    // Places the player at doors, supplies, terminals and patrol corners in turn.
    const places=[...m.cabins.flatMap(c=>[{x:c.door.x,z:c.door.z+1.2},{x:c.cache.x,z:c.cache.z+1.45}]),
      ...level.objectives,...level.routes.map(r=>({x:r[0][0],z:r[0][1]}))]
    const shot=[],drawn=[]
    let nextMap=0,events=''
    const signal=(kind,data)=>{if(digest) events+=kind+JSON.stringify(data??null)}
    const dt=1/60
    for(let i=0;i<ticks;i++) {
      if(i%20===0) {
        input.x=Math.round(rng()*2-1)*(alarm?1:.5)
        input.z=Math.round(rng()*2-1)*(alarm?1:.5)
        const length=Math.max(1,Math.hypot(input.x,input.z))
        input.x/=length
        input.z/=length
        input.scope=rng()<.2
        // Stand still after each move so that doors, supplies and terminals finish.
        if(alarm && i%240<100) input.x=input.z=0
      }
      p.yaw=m.angle(p.yaw+(rng()-.5)*.12)
      p.crouch=!alarm
      if(alarm) {
        if(i%240===0) {
          // Each second place is the current objective, so all stages of a chapter run.
          const {x,z}=i%480?places[Math.floor(rng()*places.length)]:m.target(s)
          Object.assign(p,{x,z,hp:100})
          p.meds=p.grenades=2
          // Return the fallen guards to their patrols.
          s.guards.forEach((g,j)=>{if(!g.hp && !g.reserve) Object.assign(g,{hp:m.roleIndex(j)===2?4:2,x:level.routes[j][0][0],z:level.routes[j][0][1]})})
        }
        s.alarm=Math.max(s.alarm,7.6)
        p.hp=Math.max(p.hp,60)
        delete s.deadline
        // Each guard looks for the player. This is the same change that a loud shot makes.
        if(i%45===0) for(const g of s.guards) if(g.hp) Object.assign(g,{goal:{x:p.x,z:p.z},search:7,plan:0})
        input.fire=rng()<.04
        input.use=i%240<150 && s.stage<4
        if(i%400===50) m.throwGrenade(s)
        if(i%300===299) m.swap(p)
        for(const mag of Object.values(p.guns)) mag.reserve=Math.max(mag.reserve,20)
      }
      const a=performance.now()
      m.tick(s,input,dt,signal)
      const b=performance.now()
      const use=m.interaction(s),pickup=m.nearbyPickup(s,use)
      const {pitch,yaw,roll}=m.sight(p)
      camera.position.set(p.x,m.eye(p),p.z)
      camera.rotation.set(pitch,-yaw,roll,'YXZ')
      for(let j=0;j<guards.length;j++) {
        const g=s.guards[j]
        guards[j](g,m.ground(g.x,g.z),s.time,p,input.scope)
      }
      // The renderer does this work for each frame.
      scene.updateMatrixWorld()
      camera.updateMatrixWorld()
      frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
      for(const body of bodies) if(body.visible && frustum.intersectsObject(body)) body.skeleton.update()
      if(s.time>=nextMap) {
        drawMap(canvas,s)
        nextMap=s.time+.12
      }
      const c=performance.now()
      shot.push(b-a)
      drawn.push(c-a)
      if(digest) {
        digest.update(events+JSON.stringify(s)+JSON.stringify([use,pickup]))
        events=''
      }
      if(alarm && pickup && i%30===0) m.collect(s)
    }
    // The model loader looks for this name to find a browser.
    delete globalThis.document
    if(digest) return {stage:s.stage,kills:s.kills,shots:s.shots,open:s.open.length,hash:digest.digest('hex').slice(0,24)}
    const at=(times,f)=>Number(times.toSorted((a,b)=>a-b)[Math.min(times.length-1,Math.floor(times.length*f))].toFixed(4))
    return {guards:s.guards.length,tick50:at(shot,.5),tick95:at(shot,.95),tickMax:at(shot,1),frame50:at(drawn,.5),frame95:at(drawn,.95),frameMax:at(drawn,1)}
  }
}
