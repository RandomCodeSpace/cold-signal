import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Scene } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { campaign } from '../src/levels.js'
import { installModels } from '../src/models.js'
import { blocked, collect, eye, ground, guns, interaction, level, mission, nearbyPickup, restore, selectMission, tick, trace } from '../src/mission.js'

async function loadModel(path) {
  const data=await readFile(new URL('../'+path,import.meta.url))
  return new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'')
}

test('field and weapon parts can be placed and animated independently',async()=>{
  for(const [file,names] of [
    ['field',['Kite','Rotor','Fan','Hauler','Crate','Supplies','medkit','ammo','grenade','K9','SR4','M12']],
    ['loadout',['K9','V9','M12','Slide','Pump']]
  ]) {
    const {scene}=await loadModel('assets/'+file+'.glb')
    for(const name of names) {
      const part=scene.children.find(child=>child.name===name)
      assert.ok(part,name)
      // A part with several finishes loads as a group with one mesh for each finish.
      const meshes=part.isMesh?[part]:part.children
      assert.ok(meshes.length && meshes.every(mesh=>mesh.isMesh),name)
      for(const {geometry:{attributes:{color,position}}} of meshes) assert.equal(color?.count,position.count,name)
    }
  }
})

test('the hands share one small atlas and stay light',async()=>{
  const data=await readFile(new URL('../assets/hands.glb',import.meta.url))
  assert.ok(data.length<900e3)
  const {meshes,accessors,materials,images}=JSON.parse(data.subarray(20,20+data.readUInt32LE(12)))
  assert.deepEqual(meshes.map(mesh=>mesh.name),['Support','Right','Left'])
  assert.equal(materials.length,1)
  assert.deepEqual(images.map(image=>image.mimeType),Array(3).fill('image/webp'))
  const triangles=meshes.map(({primitives:[{attributes,indices},...more]})=>{
    assert.ok(!more.length && 'NORMAL' in attributes && 'TEXCOORD_0' in attributes)
    return accessors[indices].count/3
  })
  assert.ok(triangles[0]<=5000 && triangles[1]+triangles[2]<=6000)
})

async function deploy(id) {
  selectMission(id)
  await installModels(new Scene(),loadModel)
  const state=mission()
  for(const patrol of level.routes) {
    for(const [x,z] of patrol) assert.ok(!blocked(x,z),level.name+' patrol at '+[x,z])
  }
  for(const g of state.guards) g.hp=0
  state.cameras=[]
  return state
}

function hold(s,x,z) {
  Object.assign(s.player,{x,z})
  const events=[]
  for(let i=0;i<36;i++) tick(s,{x:0,z:0,use:true},1/30,k=>events.push(k))
  return events
}

test('the Kestrel truck protects the player and provides a second camera cutoff',async()=>{
  const s=await deploy(1)
  assert.deepEqual(hold(s,-6,119),['checkpoint'])
  assert.ok(trace(23.4,1.6,-10,0,0,1,10)<3)
  assert.equal(trace(23.4,3.6,-10,0,0,1,10),10)
  Object.assign(s.player,{x:23.4,z:-9.6})
  assert.equal(interaction(s).action,'Disconnect relay')
  assert.deepEqual(hold(s,23.4,-9.6),['checkpoint'])
  assert.equal(s.stage,2)
  assert.deepEqual(hold(s,-11,12.5),[])
})

test('Blackwing has two hangar exits, solid aircraft and a walkable ramp under the roof',async()=>{
  const s=await deploy(2)
  for(const [x,z] of level.hangars) {
    for(const walk of [true,false]) {
      assert.equal(trace(x+4,1.6,z+9,0,0,-1,3,walk),3)
      assert.equal(trace(x+5,1.6,z-7,0,0,-1,3,walk),3)
      assert.ok(trace(x,1.6,z+9,0,0,-1,10,walk)<10)
      assert.ok(trace(x-9,1.6,z,1,0,0,3,walk)<3)
    }
  }
  Object.assign(s.player,{x:21,z:11,yaw:0})
  for(let i=0;i<77;i++) tick(s,{x:0,z:1},1/30,()=>{})
  assert.ok(s.player.z<0)
  assert.equal(ground(21,s.player.z),-3)
  assert.ok(eye(s.player)<0)
  assert.ok(trace(21,-1.4,0,0,1,0,4)<1)
})

test('Blackwing saves the full escape window, fails on timeout and allows extraction on retry',async()=>{
  const s=await deploy(2)
  for(const [x,z] of [[48,-11],[-12,17.6],[-21,-14.4],[21,-3.6]]) {
    assert.deepEqual(hold(s,x,z),['checkpoint'])
  }
  assert.equal(s.stage,4)
  assert.ok(s.deadline-s.time>89.9)
  const saved=structuredClone(s)
  const events=[]
  s.time=s.deadline-.01
  tick(s,{x:0,z:0},1/30,k=>events.push(k))
  assert.deepEqual(events,['dead'])
  assert.equal(s.player.hp,0)
  const retry=restore(saved)
  assert.ok(retry.deadline-retry.time>89.9)
  assert.deepEqual(hold(retry,-21,-34),['win'])
})

test('every chapter starts behind cover with its own loadout',async()=>{
  for(const [i,chapter] of campaign.entries()) {
    const id=i+1
    assert.equal(chapter.level.id,id)
    const s=await deploy(id),p=s.player
    s.guards=mission().guards
    s.cameras=mission().cameras
    for(let i=0;i<300;i++) tick(s,{x:0,z:0},1/30,()=>{})
    assert.equal(s.alarms,0,level.name)
    assert.equal(p.hp,100,level.name)
    assert.deepEqual(Object.keys(p.guns),Object.keys(chapter.arms))
    assert.ok(!blocked(p.x,p.z))
    if(id===1) {
      assert.ok(p.z>150)
      assert.ok(ground(0,103)-ground(10,103)>2)
      assert.ok(!blocked(0,103) && !blocked(10,103))
    } else if(id===2) {
      assert.equal(p.weapon,'V9')
      assert.equal(ground(p.x,p.z),1)
      for(let i=0;i<45;i++) tick(s,{x:0,z:1},1/30,()=>{})
      assert.ok(p.x<69)
      assert.equal(ground(p.x,p.z),0)
    }
  }
})

test('each chapter has accessible equipment and all four types of guard ammunition',async()=>{
  for(const {level} of campaign) {
    const s=await deploy(level.id),p=s.player
    const items=s.pickups.map(o=>o.item)
    for(const name of ['medkit','grenade','ammo']) assert.ok(items.includes(name))
    assert.ok(items.some(id=>guns[id] && !p.guns[id]))
    for(const pickup of s.pickups) {
      const {x,z,item}=pickup
      assert.ok(!blocked(x,z),level.name+' '+item)
      Object.assign(p,{x,z})
      assert.equal(nearbyPickup(s),pickup,level.name+' '+item)
      const {meds,grenades,weapon}=p,reserve=p.guns[weapon].reserve
      assert.ok(collect(s))
      if(item==='medkit') assert.equal(p.meds,meds+1)
      else if(item==='grenade') assert.equal(p.grenades,grenades+1)
      else if(item==='ammo') assert.equal(p.guns[weapon].reserve,reserve+guns[weapon].size)
      else assert.equal(p.weapon,item)
    }
    assert.deepEqual(restore(s).pickups,[])
    // Saves made before pickups use the same gear as newly defeated patrols.
    delete s.pickups
    const drops=restore(s).pickups.filter(o=>o.dropped)
    assert.deepEqual(new Set(drops.map(o=>o.item)),new Set(Object.keys(guns)))
    assert.equal(drops.length,s.guards.filter(g=>!g.reserve).length)
  }
})

test('existing Blackwing checkpoints retain ammo, unlocks and the escape timer',()=>{
  selectMission(2)
  const legacy={stage:3,time:42,deadline:132,open:[1],looted:[1],guards:[],
    player:{x:21,z:-4,ammo:5,reserve:17,auto:true,other:{ammo:4,reserve:8}}}
  const s=restore(legacy)
  assert.equal(s.stage,4)
  assert.equal(s.player.weapon,'K9')
  assert.deepEqual(s.player.guns.K9,{ammo:5,reserve:17})
  assert.deepEqual(s.player.guns.SR4,legacy.player.other)
  assert.deepEqual(s.looted,[1])
  assert.equal(s.deadline-s.time,90)
  assert.equal(restore(s).stage,4)
})

test('the six new chapters preserve objectives and equipment through checkpoint retries',async()=>{
  for(let id=3;id<=8;id++) {
    let s=await deploy(id)
    if(id===5) assert.deepEqual(Object.keys(s.player.guns),['V9'])
    const {objectives,name}=level
    for(const [stage,{x,z,duration}] of objectives.entries()) {
      assert.ok(!blocked(x,z),name+' objective '+stage)
      const events=hold(s,x,z)
      if(duration) {
        assert.deepEqual(events,['broadcast'])
        const relief=s.guards.filter(g=>g.hp)
        assert.equal(relief.length,4)
        for(const g of relief) {
          assert.ok(g.search>0)
          g.hp=0
        }
        const sent=s.broadcast
        s.player.x=x+10
        for(let i=0;i<60;i++) tick(s,{x:0,z:0},1/30,()=>{})
        assert.equal(s.broadcast,sent)
        s.player.x=x
        for(let i=0;i<duration*30;i++) tick(s,{x:0,z:0},1/30,k=>events.push(k))
        assert.equal(s.broadcast,undefined)
      }
      assert.equal(events.at(-1),stage===4?'win':'checkpoint',name)
      assert.equal(s.stage,stage+1)
      if(stage===4) break
      const retry=restore(s)
      assert.deepEqual(retry.player.guns,s.player.guns)
      assert.ok(retry.player.guns[campaign[id-1].reward])
      assert.equal(retry.stage,s.stage)
      if(id===4) assert.equal(blocked(39.5,-25.6,.36,retry.open),stage<3)
      if(id===7 && stage===2) {
        assert.ok(retry.deadline-retry.time>74.9)
        s.time=s.deadline
        tick(s,{x:0,z:0},1/30,()=>{})
        assert.equal(s.player.hp,0)
        assert.equal(retry.player.hp,100)
      }
      s=retry
    }
  }
})
