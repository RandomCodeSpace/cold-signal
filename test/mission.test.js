import test from 'node:test'
import assert from 'node:assert/strict'
import { mission, objectives, reload, sight, tick, bearing, ground, eye, distance, trace, cabins, interaction, collect, pickupName, nearbyPickup, restore, stance, swap, heal, throwGrenade, selectMission } from '../src/mission.js'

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
  assert.deepEqual(events,['checkpoint','checkpoint','checkpoint','checkpoint','win'])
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

test('the ridge sightline permits a headshot and a reload transfers only missing rounds',()=>{
  const s=mission(),p=s.player,g=s.guards[0]
  assert.deepEqual(p.guns.SR4,{ammo:12,reserve:60})
  Object.assign(p,{x:0,z:45})
  p.yaw=bearing(p,g)
  p.pitch=Math.atan2(ground(g.x,g.z)+1.65-eye(p),distance(p,g))
  advance(s,1,{fire:true})
  assert.equal(g.hp,0)
  assert.equal(s.kills,1)
  assert.equal(p.guns.SR4.ammo,11)
  advance(s,1,{fire:true})
  assert.equal(s.shots,1)
  reload(p,()=>{})
  advance(s,48)
  assert.equal(p.guns.SR4.ammo,12)
  assert.equal(p.guns.SR4.reserve,59)
})

test('the first shot uses the sight at trigger press even if aim changes before the frame',()=>{
  const s=mission(),p=s.player,g=s.guards[17]
  Object.assign(p,{x:0,z:138,yaw:0,pitch:Math.atan2(-ground(0,138),50)})
  const triggerAim=sight(p)
  p.yaw=.025
  advance(s,1,{scope:true,triggerAim})
  assert.equal(g.hp,0)
  assert.equal(p.yaw,.025)
  const shots=[]
  advance(s,9,{fire:true,scope:true},(kind,hit)=>{if(kind==='impact') shots.push(hit)})
  assert.ok(shots[0].dx>.02)
})

test('the Kestrel bridge stops movement but shots pass between the metal bars',()=>{
  for(const side of [-1,1]) {
    const s=mission(),p=s.player,g=s.guards[17]
    Object.assign(p,{x:side*10,z:104,yaw:-side*Math.PI/2,pitch:Math.atan2(3,10)})
    Object.assign(g,{x:0,z:104})
    advance(s,1,{fire:true,scope:true})
    assert.equal(g.hp,0)
    assert.ok(trace(0,0,104,side,0,0,4,true)<3)
    for(const [height,z] of [[.5,104],[1.1,104],[.85,103]]) {
      const contact={}
      assert.ok(trace(0,height,z,side,0,0,4,false,contact)<3)
      assert.equal(contact.material,'metal')
    }
  }
})

test('each guard drops one load of the correct ammunition and can only be looted once',()=>{
  for(const [i,id,size,extra] of [[0,'K9',30],[1,'SR4',12],[2,'M12',6,'grenade'],[3,'V9',10,'medkit']]) {
    const s=mission(),p=s.player,g=s.guards[i]
    s.guards.forEach(other=>{if(other!==g) other.hp=0})
    Object.assign(p,{x:0,z:86,yaw:0,pitch:0})
    Object.assign(g,{x:0,z:81})
    advance(s,1,{fire:true})
    assert.equal(g.hp,0)
    assert.equal(collect(s),undefined)
    p.z=83
    const drop=nearbyPickup(s)
    assert.equal(drop.item,id)
    assert.equal(drop.extra,extra)
    const had=p.guns[id]
    const label=id+(had?' ammo':'')+(extra?' + '+extra:'')
    assert.equal(pickupName(p,drop),label)
    const reserve=had?.reserve,ammo=had?.ammo
    assert.ok(collect(s))
    if(had) assert.deepEqual(p.guns[id],{ammo,reserve:reserve+size})
    else {
      assert.equal(p.weapon,id)
      assert.deepEqual(p.guns[id],{ammo:size,reserve:0})
    }
    assert.equal(p.grenades,extra==='grenade'?1:0)
    assert.equal(p.meds,extra==='medkit'?1:0)
    assert.equal(collect(restore(JSON.parse(JSON.stringify(s)))),undefined)
  }
})

test('closed walls and fences block pickups and objectives keep their hold action',()=>{
  const s=mission()
  for(const [x,z,dx,dz] of [[2,-3,1,0],[-10,18,0,1]]) {
    Object.assign(s.player,{x:x-dx,z:z-dz})
    s.pickups=[{x:x+dx,z:z+dz,item:'medkit'}]
    assert.equal(collect(s),undefined)
  }
  const {x,z}=objectives[0]
  Object.assign(s.player,{x,z})
  s.pickups=[{x,z,item:'medkit'}]
  assert.equal(collect(s),undefined)
  advance(s,36,{use:true})
  assert.equal(s.stage,1)
  assert.ok(collect(s))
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
    p.pitch=-.5 // Aim at the snowfield before the rock.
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
    Object.assign(p,{x:0,z:15,yaw:0})
    Object.assign(s.guards[0],{x:side*4,z:15,yaw:-side*Math.PI/2,suspicion:1})
    advance(s,20)
    assert.equal(p.hp,83)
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

test('a scoped shot clears the edge of the ridge rock but not its center',()=>{
  for(const [x,clear] of [[-3.5,true],[-2,false]]) {
    const s=mission(),p=s.player,g=s.guards[0]
    Object.assign(p,{x,z:35,crouch:true})
    p.yaw=bearing(p,g)
    p.pitch=Math.atan2(1.65-eye(p),distance(p,g))
    let hit
    advance(s,1,{fire:true,scope:true},(kind,v)=>{if(kind==='impact') hit=v})
    assert.equal(g.hp,clear?0:2)
    assert.equal(hit.material==='gear',clear)
    assert.equal(trace(g.x,1.65,g.z,x-g.x,eye(p)-1.65,35-g.z,1)===1,clear)
  }
})

test('a wounded guard returns fire at a visible shooter on the ridge',()=>{
  const s=mission(),p=s.player,g=s.guards[0]
  assert.equal(s.guards.length,22)
  Object.assign(p,{x:0,z:45})
  s.guards.length=1
  s.cameras=[]
  p.yaw=bearing(p,g)
  p.pitch=Math.atan2(1.2-eye(p),distance(p,g))
  advance(s,1,{fire:true,scope:true})
  assert.equal(g.hp,1)
  advance(s,45)
  assert.equal(s.alarms,1)
  assert.ok(p.hp<100)
})

test('going prone lowers the sight, quiets movement and reduces kick',()=>{
  const s=mission(),p=s.player
  Object.assign(p,{x:-9,z:15})
  stance(p,'crouch')
  const low=eye(p)
  stance(p,'prone')
  assert.ok(!p.crouch && eye(p)<low)
  advance(s,15,{x:1})
  assert.equal(s.guards[0].search,0)
  assert.ok(p.x>-9 && p.x<-8.5)
  advance(s,1,{fire:true})
  const kick=sight(p).pitch-p.pitch
  stance(p,'prone')
  assert.ok(!p.prone && eye(p)>low)
  advance(s,30)
  advance(s,1,{fire:true})
  assert.ok(sight(p).pitch-p.pitch>kick*2)
})

test('each supply door blocks movement and shots until opened, then its case can be looted once',()=>{
  const s=mission(),p=s.player
  const initial=p.guns.SR4.reserve
  s.guards=[]
  s.cameras=[]
  for(const {door,cache,id} of cabins) {
    Object.assign(p,{x:door.x,z:door.z+1.5,yaw:0})
    const across=()=>trace(door.x,1,door.z+1,0,0,-2,1,false,null,s.open)
    assert.ok(across()<1)
    advance(s,15,{z:1})
    assert.ok(p.z>door.z)
    assert.equal(interaction(s).action,'Open door')
    advance(s,12,{use:true})
    assert.ok(s.open.includes(id))
    assert.equal(across(),1)
    advance(s,16,{z:1})
    assert.ok(p.z<door.z)
    const aim={x:cache.x,z:cache.z+1.45}
    p.yaw=bearing(p,aim)
    advance(s,Math.round(distance(p,aim)*30/4.65),{z:1})
    assert.equal(interaction(s).action,'Loot supplies')
    advance(s,50,{use:true})
    assert.equal(interaction(s),null)
    assert.equal(p.meds,id+1)
    assert.equal(p.grenades,id+1)
    assert.equal(p.guns.K9.reserve,30*(id+1))
  }
  const saved=restore(JSON.parse(JSON.stringify(s)))
  assert.deepEqual(saved.looted,s.looted)
  assert.deepEqual(saved.open,s.open)
  assert.deepEqual(saved.player.guns,p.guns)
  assert.deepEqual(saved.player.guns.SR4,{ammo:12,reserve:initial+12*cabins.length})
  swap(p,'K9')
  advance(s,8)
  advance(s,10,{fire:true})
  assert.equal(p.guns.K9.ammo,26)
  swap(p)
  assert.equal(p.weapon,'M12')
  swap(p)
  assert.equal(p.weapon,'SR4')
  assert.equal(p.guns.SR4.ammo,12)
  swap(p,'K9')
  assert.equal(p.guns.K9.ammo,26)
  assert.equal(heal(p),false)
  p.hp=61
  assert.equal(heal(p),true)
  assert.equal(p.hp,100)
  assert.equal(p.meds,3)
})

test('grenades bounce off the roof and the blast respects walls',()=>{
  const s=mission(),p=s.player
  s.guards.length=1
  s.cameras=[]
  const room=cabins[0],g=s.guards[0]
  Object.assign(p,{x:room.x,z:room.z,pitch:1.2,grenades:2})
  throwGrenade(s)
  throwGrenade(s)
  advance(s,7)
  assert.equal(p.grenades,1)
  assert.ok(s.frag.y<room.h && s.frag.vy<0)
  Object.assign(g,{x:room.x+1,z:room.z+4})
  Object.assign(s.frag,{x:g.x,y:.4,z:g.z-1,vx:0,vy:0,vz:0,fuse:.01})
  advance(s,1)
  assert.equal(g.hp,2)
  assert.ok(p.hp<100)
  throwGrenade(s)
  Object.assign(s.frag,{x:g.x,y:.4,z:g.z+.5,fuse:.01})
  advance(s,1)
  assert.equal(g.hp,0)
  assert.equal(p.grenades,0)
  assert.equal(s.kills,1)
  assert.equal(s.pickups.at(-1).item,'K9')
})

test('a six-guard checkpoint retains progress and adds the new patrols and inventory',()=>{
  const s=mission()
  s.guards[0].hp=0
  const saved={player:{ammo:7},stage:2,guards:s.guards.slice(0,6)}
  const next=restore(saved)
  assert.equal(next.guards.length,22)
  assert.equal(next.guards[0].hp,0)
  assert.equal(next.stage,3)
  assert.equal(next.player.guns.SR4.ammo,7)
  assert.equal(next.player.meds,0)
  assert.deepEqual(next.open,[])
})

test('a shotgun shell fires a spread and a weapon change cancels its reload',()=>{
  const s=mission(),p=s.player
  s.guards=[]
  s.cameras=[]
  p.guns.M12={ammo:6,reserve:2}
  swap(p,'M12')
  p.pitch=-.6
  advance(s,8)
  const hits=[]
  advance(s,1,{fire:true},(kind,impact)=>{if(kind==='impact') hits.push(impact)})
  assert.equal(hits.length,7)
  assert.ok(new Set(hits.map(h=>h.dx)).size>3)
  assert.equal(s.shots,1)
  reload(p,()=>{})
  advance(s,20)
  swap(p,'V9')
  advance(s,60)
  assert.deepEqual(p.guns.M12,{ammo:5,reserve:2})
  assert.deepEqual(p.guns.V9,{ammo:10,reserve:20})
  swap(p,'M12')
  reload(p,()=>{})
  advance(s,68)
  assert.deepEqual(p.guns.M12,{ammo:6,reserve:1})
})

test('scouts hear more distant footsteps and heavy guards fire twice per burst',()=>{
  for(const i of [0,1,2]) {
    const s=mission(),g=s.guards[i],p=s.player
    for(const other of s.guards) if(other!==g) other.hp=0
    s.cameras=[]
    Object.assign(g,{x:-6,z:15,yaw:Math.PI/2,wait:2})
    Object.assign(p,{x:-16,z:15,yaw:0})
    advance(s,1,{x:1})
    assert.equal(g.search>0,i===1)
    assert.equal(g.hp,i===2?4:2)
    Object.assign(p,{x:-2,z:15})
    g.suspicion=1
    const shots=[]
    advance(s,44,{},kind=>{if(kind==='damage') shots.push(s.time)})
    assert.equal(shots.length,i===2?2:1)
    if(i===1) assert.equal(p.hp,75)
  }
})

test('low health uses a medkit automatically only from chapter 2 and never recovers without one',t=>{
  t.after(()=>selectMission(1))
  for(const id of [1,2,8]) {
    selectMission(id)
    const s=mission(),p=s.player,events=[]
    const log=kind=>events.push(kind)
    s.guards=[]
    s.cameras=[]
    p.meds=1
    p.hp=41
    advance(s,600,{},log)
    assert.equal(p.hp,41)
    p.hp=40
    advance(s,600,{},log)
    assert.equal(p.hp,id<2?40:100)
    assert.equal(p.meds,id<2?1:0)
    assert.deepEqual(events,id<2?[]:['heal'])
    p.meds=0
    p.hp=20
    advance(s,600)
    assert.equal(p.hp,20)
  }
})

test('only the V9 and K9 reload when empty, and only from chapter 2',t=>{
  t.after(()=>selectMission(1))
  for(const chapter of [1,2,8]) for(const id of ['V9','K9','SR4','M12']) {
    selectMission(chapter)
    const s=mission(),p=s.player,events=[]
    s.guards=[]
    s.cameras=[]
    p.guns[id]={ammo:2,reserve:5}
    p.weapon=id
    advance(s,1,{fire:true})
    advance(s,90)
    // A partly used magazine never reloads by itself.
    assert.equal(p.guns[id].ammo,1)
    advance(s,1,{fire:true})
    assert.equal(p.guns[id].ammo,0)
    advance(s,90,{},kind=>events.push(kind))
    const automatic=chapter>1 && (id==='V9' || id==='K9')
    assert.deepEqual(events,automatic?['reload']:[])
    assert.deepEqual(p.guns[id],automatic?{ammo:5,reserve:0}:{ammo:0,reserve:5})
    // Holding fire on an empty manual gun must not reload it either.
    if(!automatic) {
      advance(s,90,{fire:true})
      assert.equal(p.guns[id].ammo,0)
      reload(p,()=>{})
      advance(s,90)
      assert.equal(p.guns[id].ammo,5)
    }
  }
})
