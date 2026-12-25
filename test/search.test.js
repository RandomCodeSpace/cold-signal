import test from 'node:test'
import assert from 'node:assert/strict'
import { campaign } from '../src/levels.js'
import { traceCover } from '../src/rocks.js'
import { blocked, blocks, cabins, covers, distance, level, mission, selectMission, tick, trace } from '../src/mission.js'

// The fast searches must give the same result as these simple ones, which check every box and every cell.
const inside=(b,x,z,r)=>x>b.left-r && x<b.right+r && z>b.near-r && z<b.far+r
const closed=(b,open)=>!(b.kind==='door' && open.includes(b.door))
function allBlocked(x,z,r,open) {
  return x<(level.west??-31) || x>level.east || z<-38 || z>level.south || blocks.some(b=>closed(b,open) && inside(b,x,z,r))
}
function allWalls(x,z,dx,dz,limit,open,r=.37) {
  const ix=1/(dx||1e-9),iz=1/(dz||1e-9)
  for(const b of blocks) {
    if(!closed(b,open)) continue
    const a=(b.left-r-x)*ix,c=(b.right+r-x)*ix,e=(b.near-r-z)*iz,f=(b.far+r-z)*iz
    const start=Math.max(0,Math.min(a,c),Math.min(e,f)),end=Math.min(Math.max(a,c),Math.max(e,f))
    if(start<=end && start<limit) limit=start
  }
  return limit
}
function map() {
  const width=level.east+32
  return {width,cells:Array.from({length:width*(level.south+39)},(_,i)=>{
    const x=i%width-31,z=Math.floor(i/width)-38
    const door=cabins.findIndex(c=>Math.abs(x-c.door.x)<1.28 && Math.abs(z-c.door.z)<.51)
    return {x,z,door,wall:allBlocked(x,z,.38,[door])}
  })}
}
function flood({width,cells},g,goal,open) {
  if(allWalls(g.x,g.z,goal.x-g.x,goal.z-g.z,1,open)===1) return goal
  const source=(Math.round(g.z)+38)*width+Math.round(g.x)+31,queue=[source],via=new Map([[source,source]])
  let best=source
  for(const n of queue) {
    if(distance(cells[n],goal)<distance(cells[best],goal)) best=n
    if(distance(cells[best],goal)<.8) break
    for(const j of [n-width,n+width,n-1,n+1]) {
      const c=cells[j]
      if(!c || via.has(j) || c.wall || Math.abs(c.x-cells[n].x)>1 || (c.door>=0 && !open.includes(c.door))) continue
      via.set(j,n)
      queue.push(j)
    }
  }
  while(via.get(best)!==source) best=via.get(best)
  return cells[best]
}
let seed=1
const random=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
const place=()=>({x:(level.west??-31)+random()*(level.east-(level.west??-31)),z:-38+random()*(level.south+38)})

for(const {level:{id,name}} of campaign) test(name+': the box index and the shared routes match a full search',t=>{
  t.after(()=>selectMission(1))
  selectMission(id)
  const doors=cabins.map(c=>c.id)
  for(let i=0;i<4000;i++) {
    const {x,z}=place(),open=random()<.3?doors:[]
    assert.equal(blocked(x,z,.36,open),allBlocked(x,z,.36,open))
    const a=random()*7,far=random()<.5?4:90
    // Rays along an axis lie on the edges of the squares.
    const [dx,dz]=i%5?[Math.sin(a),Math.cos(a)]:[[1,0],[-1,0],[0,1],[0,-1]][i%4]
    assert.equal(trace(x,0,z,dx,0,dz,far,true,null,open),allWalls(x,z,dx,dz,far,open))
    if(i%4) continue
    const y=1+random()*3,dy=random()*.4-.2
    assert.ok(trace(x,y,z,dx,dy,dz,far)<=traceCover(covers,x,y,z,dx,dy,dz,far),'a rock is missing')
  }
  const world=map()
  for(let i=0;i<60;i++) {
    const s=mission(),[g]=s.guards
    s.guards.length=1
    s.cameras=[]
    s.open=random()<.3?doors:[]
    // Goals in walls and in closed rooms are the difficult ones.
    do Object.assign(g,place()); while(blocked(g.x,g.z))
    Object.assign(g,{goal:place(),search:7,plan:0,suspicion:0})
    // The player waits behind the guard.
    Object.assign(s.player,level.spawn,{prone:true})
    g.yaw=Math.atan2(g.x-s.player.x,s.player.z-g.z)
    if(distance(g,g.goal)<.65 || distance(g,s.player)<4) continue
    const from={x:g.x,z:g.z}
    tick(s,{x:0,z:0},1/60,()=>{})
    const {x,z}=flood(world,from,g.goal,s.open)
    assert.deepEqual([g.step.x,g.step.z],[x,z],JSON.stringify([from,g.goal]))
  }
})
