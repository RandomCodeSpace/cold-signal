import test from 'node:test'
import assert from 'node:assert/strict'
import { mission, objectives, reload, tick, bearing, ground, eye, distance, trace } from '../src/mission.js'

function advance(s,frames,input={},signal=()=>{}) {
  for(let i=0;i<frames;i++) tick(s,{x:0,z:0,...input},1/30,signal)
}
test('an uninterrupted hold at each terminal is required, then extraction ends the mission',()=>{
  const s=mission(),events=[]
  s.guards=[]
  for (const [i,{x,z}] of objectives.entries()) {
    Object.assign(s.player,{x,z})
    advance(s,25,{use:true})
    advance(s,1)
    advance(s,20,{use:true})
    assert.equal(s.stage,i)
    advance(s,16,{use:true},k=>events.push(k))
    assert.equal(s.stage,i+1)
  }
  assert.deepEqual(events,['checkpoint','checkpoint','checkpoint','win'])
  const time=s.time
  advance(s,60)
  assert.equal(s.time,time)
})

test('the west gap allows entry and the fence stops movement but passes shots',()=>{
  const s=mission()
  s.guards=[]
  s.cameras=[]
  Object.assign(s.player,{x:-10,z:20})
  advance(s,25,{z:1})
  assert.ok(s.player.z>18)
  assert.equal(trace(-10,1,20,0,0,-1,5),5)
  Object.assign(s.player,{x:-19,z:20})
  advance(s,25,{z:1})
  assert.ok(s.player.z<18)
  assert.ok(trace(-10,1,15,0,0,-1,5)<5)
})

test('the opening sightline permits a headshot and a reload transfers only missing rounds',()=>{
  const s=mission(),p=s.player,g=s.guards[0]
  p.yaw=bearing(p,g)
  p.pitch=Math.atan2(ground(g.x,g.z)+1.65-eye(p),distance(p,g))
  advance(s,1,{fire:true})
  assert.equal(g.hp,0)
  assert.equal(s.kills,1)
  assert.equal(p.ammo,11)
  advance(s,1,{fire:true})
  assert.equal(s.shots,1)
  reload(p,()=>{})
  advance(s,48)
  assert.equal(p.ammo,12)
  assert.equal(p.reserve,71)
})

test('guards hear footsteps behind them but ignore crouched movement',()=>{
  for (const crouch of [false,true]) {
    const s=mission()
    Object.assign(s.player,{x:-9,z:15,crouch})
    advance(s,2,{x:1})
    assert.equal(s.guards[0].search>0,!crouch)
  }
})

test('line of sight triggers an alarm, then solid cover ends the search',()=>{
  const s=mission()
  s.guards.length=1
  s.cameras=[]
  Object.assign(s.player,{x:-1,z:15})
  advance(s,35)
  assert.equal(s.alarms,1)
  assert.equal(s.player.hp,100)
  advance(s,30)
  assert.ok(s.player.hp<100)
  Object.assign(s.player,{x:-14,z:2})
  advance(s,300)
  assert.equal(s.alarm,0)
  assert.equal(s.guards[0].search,0)
})
