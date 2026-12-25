import test from 'node:test'
import assert from 'node:assert/strict'
import { campaign } from '../src/levels.js'
import { blocked, blocks, cabins, checkpoint, distance, ground, level, mission, objectives, restore, selectMission, swap, tick, trace } from '../src/mission.js'

const still={x:0,z:0}
function open(id) {
  selectMission(id)
  const s=mission()
  s.cameras=[]
  return s
}
test.afterEach(()=>selectMission(1))

test('a wreck on a slope hides the player',()=>{
  selectMission(8)
  assert.ok(trace(-8,ground(-8,65)+1.6,65,0,ground(-8,73.2)-ground(-8,65)-.75,8.2,1)<1)
})

test('a person next to a rock is not inside it',()=>{
  for(const {level:{id,name}} of campaign) {
    selectMission(id)
    for(const b of blocks.filter(b=>b.kind==='rock')) for(let i=0;i<10;i++) {
      const u=b.left+(b.right-b.left)*i/9,v=b.near+(b.far-b.near)*i/9
      for(const [x,z] of [[u,b.near-.37],[u,b.far+.37],[b.left-.37,v],[b.right+.37,v]]) {
        if(blocked(x,z)) continue
        for(const h of [.9,1.55]) {
          const y=ground(x,z)+h
          // From inside, a ray leaves the rock without a hit, but a ray from above hits it.
          assert.ok(trace(x,y+40,z,0,-40,0,1)===1 || trace(x,y,z,0,40,0,1)<1,name+' '+[x,z,h])
        }
      }
    }
  }
})

test('no wall fits between two points of the path grid',()=>{
  for(const {level:{id,name}} of campaign) {
    selectMission(id)
    for(let x=-31;x<level.east;x++) for(let z=-38;z<level.south;z++) for(const [u,v] of [[1,0],[0,1]]) {
      if(blocked(x,z,.38) || blocked(x+u,z+v,.38)) continue
      assert.equal(trace(x,0,z,u,0,v,1,true,null,[],.36),1,name+' '+[x,z])
    }
  }
})

test('the ground in Kestrel Pass has no steps',()=>{
  selectMission(1)
  for(let x=-31;x<=level.east;x+=2) for(let z=-38;z<level.south;z+=.25) {
    assert.ok(Math.abs(ground(x,z+.25)-ground(x,z))<.75,[x,z].join())
  }
})

test('reserve guards start where the player cannot see them',()=>{
  for(const {level:{id,name,reserves,routes,objectives}} of campaign) {
    if(!reserves) continue
    selectMission(id)
    const mast=objectives.find(o=>o.duration)
    for(const [[x,z]] of routes.slice(-reserves)) for(let i=0;i<24;i++) for(const far of [0,mast.radius/2,mast.radius]) {
      const u=mast.x+Math.sin(i*.262)*far,v=mast.z+Math.cos(i*.262)*far,y=ground(u,v)+1.65
      if(!blocked(u,v)) assert.ok(trace(u,y,v,x-u,ground(x,z)+1.6-y,z-v,1)<1,name+' '+[x,z]+' from '+[u,v])
    }
  }
})

test('a guard in a narrow gap finds the way out',()=>{
  for(const [id,x,z] of [[5,5.5,95.7],[3,34,-19.75]]) {
    const s=open(id),[g]=s.guards
    s.guards.length=1
    Object.assign(g,{x,z})
    s.player.prone=true
    const [u,v]=level.routes[0][g.index],before=distance(g,{x:u,z:v})
    for(let i=0;i<600;i++) tick(s,still,1/30,()=>{})
    assert.ok(distance(g,{x,z})>3,level.name+' '+[g.x,g.z,before])
  }
})

test('a weapon change does not shorten the wait between two shots',()=>{
  const s=open(1),p=s.player
  s.guards=[]
  p.guns.M12={ammo:6,reserve:0}
  p.weapon='M12'
  let shots=0
  for(let i=0;i<90;i++) tick(s,{...still,fire:true},1/60,kind=>{
    if(kind!=='shotgun') return
    shots++
    swap(p,'SR4')
    swap(p,'M12')
  })
  assert.equal(shots,2)
})

test('the rate of fire is the same at each frame rate',()=>{
  const count=rate=>{
    const s=open(2)
    s.guards=[]
    s.player.weapon='K9'
    for(let i=0;i<rate*2;i++) tick(s,{...still,fire:true},1/rate,()=>{})
    return s.shots
  }
  for(const rate of [30,45,60,120]) assert.ok(Math.abs(count(rate)-2/.095)<1.5,rate+' frames: '+count(rate))
})

test('a retry keeps calm patrols in place and gives the player time after an alarm',()=>{
  const s=open(2),[g,near]=s.guards
  g.x+=.5
  const calm=checkpoint(s)
  assert.deepEqual([calm.guards[0].x,calm.guards[0].z],[g.x,g.z])
  s.alarm=9
  Object.assign(near,{search:8,goal:{x:s.player.x,z:s.player.z},x:s.player.x-3,z:s.player.z})
  const retry=restore(checkpoint(s))
  assert.equal(retry.alarm,0)
  for(const [i,guard] of retry.guards.entries()) {
    if(!guard.hp) continue
    assert.equal(guard.search,0)
    const farthest=Math.max(...level.routes[i].map(([x,z])=>distance({x,z},s.player)))
    assert.ok(distance(guard,s.player)>=farthest-1e-9)
  }
  // A guard in front of the player waits for three seconds, but not after a shot.
  for(const fire of [false,true]) {
    const next=restore(checkpoint(s)),[guard]=next.guards
    next.guards.length=1
    next.cameras=[]
    // The shot goes past the guard.
    Object.assign(guard,{x:next.player.x-1.5,z:next.player.z,wait:9})
    next.player.yaw+=Math.PI
    let hits=0
    for(let i=0;i<80;i++) tick(next,{...still,fire:fire && !i},1/30,kind=>{if(kind==='damage') hits++})
    assert.equal(hits>0,fire)
  }
})

test('a damaged save or a save of a different chapter starts the chapter again',()=>{
  selectMission(3)
  const other=checkpoint(mission(2))
  selectMission(2)
  const good=JSON.parse(JSON.stringify(checkpoint(mission(2))))
  assert.equal(restore(good).stage,2)
  const damage=[
    other,
    {...good,stage:9},
    {...good,stage:'2'},
    {...good,time:null},
    {...good,player:{...good.player,x:null}},
    {...good,player:{...good.player,weapon:'none'}},
    {...good,player:{...good.player,guns:{V9:null}}},
    {...good,pickups:[{x:1,z:1,item:'none'}]},
    {...good,open:{}},
    {...good,guards:good.guards.map(g=>({...g,index:99}))}
  ]
  for(const [i,saved] of damage.entries()) {
    const s=restore(saved)
    assert.equal(s.stage,0,'save '+i)
    tick(s,still,1/30,()=>{})
  }
  // A wall can stand at the saved place after an update.
  let x=-31,z=0
  while(!blocked(x,z,.3)) x++
  const s=restore({...good,player:{...good.player,x,z}})
  assert.equal(s.stage,2)
  assert.deepEqual([s.player.x,s.player.z],[level.spawn.x,level.spawn.z])
})

test('the player can walk from the start to every task, item and patrol point',()=>{
  for(const {level:{id}} of campaign) {
    selectMission(id)
    const doors=cabins.map((_,i)=>i),free=(x,z)=>!blocked(x,z,.38,doors),seen=new Set(),queue=[]
    const visit=(x,z)=>{
      const key=x+','+z
      if(seen.has(key) || !free(x,z)) return
      seen.add(key)
      queue.push([x,z])
    }
    const around=(x,z)=>[0,1].flatMap(i=>[0,1].map(j=>[Math.floor(x)+i,Math.floor(z)+j]))
    for(const [x,z] of around(level.spawn.x,level.spawn.z)) visit(x,z)
    for(const [x,z] of queue) for(const [u,v] of [[1,0],[-1,0],[0,1],[0,-1]]) visit(x+u,z+v)
    const places=[...objectives.map(o=>[o.x,o.z,o.radius??2.4]),...level.pickups.map(([x,z])=>[x,z,2]),...level.routes.flat().map(([x,z])=>[x,z,1])]
    for(const [x,z,reach] of places) {
      const near=[]
      for(let u=Math.floor(x-reach);u<=x+reach;u++) for(let v=Math.floor(z-reach);v<=z+reach;v++) if(Math.hypot(u-x,v-z)<=reach) near.push(u+','+v)
      assert(near.some(key=>seen.has(key)),level.name+' at '+[x,z])
    }
  }
})
