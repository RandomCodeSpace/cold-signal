import test from 'node:test'
import assert from 'node:assert/strict'
import { mission, objectives, reload, sight, tick, bearing, ground, eye, distance, trace } from '../src/mission.js'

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

test('the first round follows the sight, then recoil settles without changing manual aim',()=>{
  function burst(crouch,hz) {
    const s=mission(),p=s.player,impacts=[]
    p.crouch=crouch
    p.pitch=-.38
    const signal=(k,v)=>{if(k==='impact') impacts.push(v)}
    for(let i=0;i<hz/15;i++) tick(s,{x:0,z:0,fire:true},1/hz,signal)
    const kick=sight(p).pitch-p.pitch
    assert.equal(impacts[0].dy,Math.sin(p.pitch))
    assert.equal(impacts[0].material,'snow')
    assert.ok(Math.abs(impacts[0].y-ground(impacts[0].x,impacts[0].z))<.01)
    for(let i=0;i<hz/4;i++) tick(s,{x:0,z:0,fire:true},1/hz,signal)
    assert.ok(impacts[1].dy>impacts[0].dy)
    p.pitch=.35
    advance(s,30)
    assert.ok(Math.abs(sight(p).pitch-.35)<.00001)
    return kick
  }
  const standing=burst(false,60)
  assert.ok(standing>0 && burst(true,60)<standing)
  assert.ok(Math.abs(standing-burst(false,120))<1e-8)
})

test('side hits deflect aim away from the shooter and recovery restores it',()=>{
  for (const side of [-1,1]) {
    const s=mission(),p=s.player
    s.cameras=[]
    s.guards.length=1
    Object.assign(p,{x:0,z:15})
    Object.assign(s.guards[0],{x:side*4,z:15,yaw:-side*Math.PI/2,suspicion:1})
    advance(s,20)
    assert.equal(p.hp,85)
    assert.ok(sight(p).yaw*side<0)
    assert.ok(sight(p).roll*side>0)
    s.guards=[]
    advance(s,30)
    assert.ok(Math.abs(sight(p).yaw)<.00001)
  }
})

test('a torso hit interrupts return fire and records the impact direction',()=>{
  const s=mission(),p=s.player,g=s.guards[0]
  s.guards.length=1
  s.cameras=[]
  Object.assign(p,{x:-1,z:15,yaw:-Math.PI/2,pitch:-.12})
  g.suspicion=1
  advance(s,1,{fire:true})
  assert.equal(g.hp,1)
  assert.ok(g.strike.dx<-.9 && g.strike.height>1)
  advance(s,6)
  assert.equal(s.alarms,0)
  assert.equal(p.hp,100)
})
