import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Scene } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { installModels } from '../src/models.js'
import { blocked, eye, ground, interaction, level, mission, restore, selectMission, tick, trace } from '../src/mission.js'

async function deploy(id) {
  selectMission(id)
  const loader=new GLTFLoader()
  await installModels(new Scene(),async path=>{
    const data=await readFile(new URL('../'+path,import.meta.url))
    return loader.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'')
  })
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
  assert.ok(trace(23.4,1.6,-10,0,0,1,10)<3)
  assert.equal(trace(23.4,3.6,-10,0,0,1,10),10)
  Object.assign(s.player,{x:23.4,z:-9.6})
  assert.equal(interaction(s).action,'Disconnect relay')
  assert.deepEqual(hold(s,23.4,-9.6),['checkpoint'])
  assert.equal(s.stage,1)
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
  Object.assign(s.player,{x:21,z:11})
  for(let i=0;i<77;i++) tick(s,{x:0,z:1},1/30,()=>{})
  assert.ok(s.player.z<0)
  assert.equal(ground(21,s.player.z),-3)
  assert.ok(eye(s.player)<0)
  assert.ok(trace(21,-1.4,0,0,1,0,4)<1)
})

test('Blackwing saves the full escape window, fails on timeout and allows extraction on retry',async()=>{
  const s=await deploy(2)
  for(const [x,z] of [[-12,17.6],[-21,-14.4],[21,-3.6]]) {
    assert.deepEqual(hold(s,x,z),['checkpoint'])
  }
  assert.equal(s.stage,3)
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
