import { outcrop, traceCover } from './rocks.js'
import { campaign, kestrel, blackwing } from './levels.js'

// One mission is active. Rendering, navigation and ballistics share its geometry.
export let chapter, level, objectives, cameras, blocks, cabins, rocks, covers
let solids, grid, width
// Two indexes over blocks and solids. They keep the cost of a sight line low on large maps.
let walls, screens
// Shots throw sparks from these blocks.
const steel=new Set(['pole','post','crate','bridgeRail','container','trailer','cab','door','rail','van','coach','hull','steel','cargo','winch','crane','cage','mast','tank','drum','drums','genset','pump','lorry','bowser','engine','duct','train','rack','switchboard','vent'])
// The same patrol order sets the guard's appearance, behaviour and carried gear.
const guardGear=[
  {role:0,item:'K9'}, {role:1,item:'SR4'}, {role:2,item:'M12',extra:'grenade'},
  {role:0,item:'V9',extra:'medkit'}, {role:0,item:'K9'}
]
const gearFor=i=>guardGear[i%guardGear.length]
export const roleIndex=i=>gearFor(i).role
export const guns={
  SR4:{name:'Suppressed rifle',size:12,reload:1.55,interval:.235,range:170,noise:14,kick:1,zoom:.27,sound:'fire'},
  V9:{name:'Quiet pistol',size:10,reload:1.1,autoReload:true,interval:.18,range:35,noise:6,kick:.62,zoom:.68,sound:'pistol'},
  K9:{name:'Automatic',size:30,reload:1.85,autoReload:true,interval:.095,range:92,noise:41,kick:.7,zoom:.56,sound:'burst'},
  M12:{name:'Shotgun',size:6,reload:2.2,interval:.76,range:26,noise:52,kick:2.2,zoom:.72,sound:'shotgun'}
}
// Automatic medkits and reloads start in this chapter.
export const assistChapter=2
// A medkit restores 60, so none of it is wasted at 40.
const lowHealth=40
export const autoReloads=id=>level.id>=assistChapter && !!guns[id].autoReload
export const clamp = (n, min, max) => Math.max(min, Math.min(n, max))
export const angle = n => Math.atan2(Math.sin(n), Math.cos(n))
export const bearing = (a, b) => Math.atan2(b.x - a.x, a.z - b.z)
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export function ground(x, z) {
  if(level!==kestrel && level!==blackwing) return level.ground?.(x,z)??0
  if(level===blackwing) {
    if(x>69 && x<79 && Math.abs(z-7)<1.6) return clamp((x-69)/3,0,1)
    if(x>=16 && x<=26 && z>=-6 && z<=2) return -3
    if(x>=19 && x<=23 && z>2 && z<10) return (z-10)*.375
    return Math.max(0,x-82,-31-x,z-24,-38-z)*.3
  }
  if(z>45) {
    const t=clamp((77-z)/32,0,1)
    const bank=clamp((Math.abs(z-103)-5)/6,0,1)
    const valley=Math.abs(x)<2.6?0:3*(bank-1)
    return valley+8*t*t*(3-2*t)+Math.max(0,z-122)*.18+Math.max(0,Math.abs(x)-24)*.54*clamp((z-45)/10,0,1)
  }
  const t = clamp((z - 22) / 23, 0, 1)
  return 8 * t * t * (3 - 2 * t) + Math.max(0, Math.abs(x) - 31) * .31
    + Math.max(0, -z - 38) * .18
}

function bounds(x,z,w,d) {
  return {left:x-w/2,right:x+w/2,near:z-d/2,far:z+d/2}
}
function block(kind, x, z, w, d, h, door) {
  blocks.push({ kind, door, x, z, w, d, h, ...bounds(x,z,w,d) })
}
function supplyRoom([x,z,w,d,h],id) {
  const door={x:x-w/4,z:z+d/2}
  const cache={x,z:z-d/2+1}
  block('wall',x,z-d/2,w,.26,h)
  for(const side of [-1,1]) block('wall',x+side*w/2,z,.26,d,h)
  block('wall',x-3*w/8-.45,door.z,w/4-.9,.26,h)
  block('wall',x+w/8+.45,door.z,w*3/4-.9,.26,h)
  block('door',door.x,door.z,1.8,.26,h,id)
  block('cache',cache.x,cache.z,2.6,1,.82)
  return {x,z,w,d,h,door,cache,id,kind:'cabin'}
}

function operations() {
  block('building',-11,-18,6,6,2.7)
  // Operations has a south entrance and an east exit.
  for (const [x,z,w,d] of [[7,-7,10,.3],[2,-3,.3,8],[4,1,4,.3],[10,1,4,.3],
    [12,0,.3,2],[12,-5,.3,4]]) block('wall',x,z,w,d,3.6)
  block('desk',7,-6,3,1,.96)
}

function airfield() {
  for(const [x,z] of level.hangars) {
    for(const side of [-1,1]) {
      block('hangar',x+8*side,z,.4,16,4.6)
      block('hangar',x+6.8*side,z+8,2.4,.4,4.5)
    }
    block('hangar',x-2.15,z-8,11.7,.3,4.6)
    block('hangar',x+7.15,z-8,1.7,.3,4.6)
    block('jet',x,z+.6,2.6,11.9,3.5)
    block('jet',x,z-1.65,10.2,2.6,1.55)
  }
  // Two retaining walls border the ramp. The room is three metres below the apron.
  for(const [x,z,w,d] of [[19,6,.4,8],[23,6,.4,8],[16,-2,.4,8],[26,-2,.4,8],
    [21,-6,10,.4],[17.5,2,3,.4],[24.5,2,3,.4]]) block('bunker',x,z,w,d,3.6)
  block('desk',-21,-15.85,3,1,.96)
  block('desk',21,-5.18,3,1,.96)
  block('crate',24,-3,1.5,1.5,1.3)
}

export function selectMission(id) {
  chapter=campaign[id-1]??campaign[0]
  level=chapter.level
  objectives=level.objectives
  cameras=level.cameras
  blocks=[]
  for(const fence of level.fences) block('fence',...fence,2.7)
  cabins=level.cabins.map(supplyRoom)
  const start=objectives[0]
  block('radio',start.x,start.z-1.05,1.7,.8,.95)
  if(level===blackwing) {
    airfield()
    for(const cargo of level.containers) block('container',...cargo)
    for(const side of [-1,1]) block('trailer',74.5,7+side*1.53,5.1,.26,3.7) // Thinner sides fit between two points of the path grid.
    block('cab',78.5,7,3,3.2,3.75)
  } else if(level===kestrel) {
    operations()
    for(const side of [-1,1]) block('rail',side*2.55,103,.18,23,1.12)
    // Keep the central trail and the river bed open.
    for(let i=0;i<115;i++) {
      const x=(i%2?1:-1)*(5+24*((i*47)%113)/113),z=51+(i*71)%133
      if(Math.abs(z-103)<13 || Math.hypot(x+6,z-119)<5 || level.routes.slice(16).some(route=>route.some(([u,v])=>Math.hypot(x-u,z-v)<2))) continue
      block('pine',x,z,.54,.54,10)
    }
  }
  for(const obstacle of level.extra??[]) block(...obstacle)
  for(const wall of level.barriers) block('barrier',...wall,1.23)
  for(const [x,z,h] of level.crates) block('crate',x,z,1.5,1.5,h)
  for(const rock of level.rocks) block('rock',...rock)
  for(const c of cameras) block('pole',c.x,c.z,.28,.28,3.6)
  for(const [x,z] of level.lamps) block('post',x,z,.28,.28,5.3)
  for(const [x,z] of level.towers) block('watchtower',x,z,3,3,6.5)
  for(const [x,z,side] of level.trucks) block('hauler',x,z,side?7:2.5,side?2.5:7,2.9)
  for(const b of blocks) b.y=b.kind==='bunker'?-3:ground(b.x,b.z)
  rocks=blocks.filter(b=>b.kind==='rock').flatMap(outcrop)
  covers=rocks.slice()
  solids=blocks.filter(b=>!['rock','fence','hauler','watchtower','hangar','jet'].includes(b.kind)
    && !(level===kestrel && b.kind==='rail'))
  for(const {x,z,w,d,h,door} of cabins) {
    solids.push({...bounds(x,z,w+.45,d+.45),bottom:h-.12,y:0,h:h+.27})
    solids.push({...bounds(door.x,door.z,1.8,.28),bottom:2.45,y:0,h})
  }
  if(level===blackwing) {
    solids.push({...bounds(21,-2,10.4,8.4),bottom:-.54,y:0,h:.6})
    solids.push({...bounds(74.5,7,5,3.2),bottom:3.65,y:0,h:3.82})
  }
  else if(level===kestrel) {
    // The continuous edge blocks walking. Only the metalwork blocks shots and sight.
    for(const [,x,y,z,w,h,d] of level.bridgeRails) {
      solids.push({...bounds(x,z,w,d),kind:'bridgeRail',bottom:y-h/2,y:0,h:y+h/2})
    }
  }
  for(const [x,z,w,d,bottom,h] of level.roofs??[]) solids.push({...bounds(x,z,w,d),bottom,y:0,h})
  walls=index(blocks)
  screens=index(solids)
  shells=[]
  enclosed=0
  width=level.east+32
  grid=Array.from({length:width*(level.south+39)},(_,i)=> {
    const x=i%width-31,z=Math.floor(i/width)-38
    const door=cabins.findIndex(c=>Math.abs(x-c.door.x)<1.28 && Math.abs(z-c.door.z)<.51)
    return {x,z,door,wall:blocked(x,z,.38,[door])}
  })
  areas=null
  connect([])
}

// Squares of 4 m list the boxes that a ray or a person in them can touch.
// The outer squares have no outer edge, so each position has a square.
const square=4,reach=.5
function index(boxes) {
  const west=Math.min(...boxes.map(b=>b.left)),east=Math.max(...boxes.map(b=>b.right))
  const north=Math.min(...boxes.map(b=>b.near)),south=Math.max(...boxes.map(b=>b.far))
  const columns=Math.ceil((east-west)/square)+1,rows=Math.ceil((south-north)/square)+1
  const map={west,north,columns,rows,boxes,squares:Array.from({length:columns*rows},()=>[]),seen:new Uint32Array(boxes.length),pass:0}
  boxes.forEach((b,i)=>{
    const last=column(map,b.right+reach),end=row(map,b.far+reach)
    for(let v=row(map,b.near-reach);v<=end;v++) {
      for(let u=column(map,b.left-reach);u<=last;u++) map.squares[v*columns+u].push(i)
    }
  })
  return map
}
function column(map,x) { return Math.max(0,Math.min(map.columns-1,(x-map.west)/square|0)) }
function row(map,z) { return Math.max(0,Math.min(map.rows-1,(z-map.north)/square|0)) }

export function blocked(x,z,r=.36,open=[]) {
  if(x < (level.west??-31) || x>level.east || z < -38 || z > level.south) return true
  for(const i of walls.squares[row(walls,z)*walls.columns+column(walls,x)]) {
    const b=blocks[i]
    if(x>b.left-r && x<b.right+r && z>b.near-r && z<b.far+r && !(b.kind==='door' && open.includes(b.door))) return true
  }
  return false
}

// Return distance to the first solid along a unit ray. Chain link passes light and rounds.
export function trace(x,y,z,dx,dy,dz,limit,walk=false,impact,open=[],r=walk ? .37 : 0) {
  limit=sweep(walk?walls:screens,x,y,z,dx,dy,dz,limit,walk,impact,open,r)
  return walk?limit:dig(x,y,z,dx,dy,dz,shelter(x,y,z,dx,dy,dz,limit,impact),impact)
}
// The first box along the ray. Visit the squares in order and stop at the first hit.
function sweep(map,x,y,z,dx,dy,dz,limit,walk,impact,open,r) {
  const ix = 1/(dx || 1e-9), iz = 1/(dz || 1e-9), iy = 1/(dy || 1e-9)
  const {boxes,squares,columns,rows,seen}=map,pass=map.pass=map.pass+1>>>0
  let u=column(map,x),v=row(map,z),first=-1
  const du=dx>0?1:-1,dv=dz>0?1:-1
  let nextU=dx?(map.west+square*(u+(dx>0))-x)/dx:Infinity
  let nextV=dz?(map.north+square*(v+(dz>0))-z)/dz:Infinity
  for(;;) {
    for(const i of squares[v*columns+u]) {
      if(seen[i]===pass) continue
      seen[i]=pass
      const b=boxes[i]
      const a = (b.left-r-x)*ix, c = (b.right+r-x)*ix
      const e = (b.near-r-z)*iz, f = (b.far+r-z)*iz
      let start = Math.max(0,Math.min(a,c),Math.min(e,f))
      let end = Math.min(Math.max(a,c),Math.max(e,f))
      // At the same distance the earlier box wins, as in the order of the list.
      if (start>end || start>limit || (start===limit && i>first)) continue
      let vertical=false
      if (!walk) {
        const low=((b.bottom??-99)-y)*iy, high=(b.y+b.h-y)*iy
        vertical=Math.min(low,high)>start
        start = Math.max(start,Math.min(low,high))
        end = Math.min(end,Math.max(low,high))
        if (start>end || start>limit || (start===limit && i>first)) continue
      }
      if (b.kind==='door' && open.includes(b.door)) continue
      limit = start
      first = i
      if(impact) {
        impact.material=steel.has(b.kind)?'metal':'stone'
        impact.vertical=vertical
        // Marks need a flat face that matches the visible surface.
        const side=Math.min(a,c)>Math.min(e,f)
        impact.normal=['desk','radio','pole','post','bridgeRail'].includes(b.kind)?null:
          vertical?[0,-Math.sign(dy),0]:side?[-Math.sign(dx),0,0]:[0,0,-Math.sign(dz)]
      }
    }
    if(nextU<nextV) {
      if(nextU>limit) break
      u+=du
      if(u<0 || u>=columns) break
      nextU+=square*du/dx
    } else {
      if(!(nextV<=limit)) break
      v+=dv
      if(v<0 || v>=rows) break
      nextV+=square*dv/dz
    }
  }
  return limit
}
// World bounds of the covers. The two meshes of a rock share one, because traceCover uses their order.
let shells=[],enclosed=0
const near=[]
function enclose() {
  shells=[]
  for(let i=0;i<covers.length;i++) {
    const {min,max}=covers[i].geometry.boundingBox.clone().applyMatrix4(covers[i].matrixWorld)
    const last=i<rocks.length && i%2?shells.pop():{meshes:[],left:Infinity,right:-Infinity,low:Infinity,high:-Infinity,near:Infinity,far:-Infinity}
    last.meshes.push(covers[i])
    // One centimetre covers the rounding in the exact test.
    last.left=Math.min(last.left,min.x-.01)
    last.right=Math.max(last.right,max.x+.01)
    last.low=Math.min(last.low,min.y-.01)
    last.high=Math.max(last.high,max.y+.01)
    last.near=Math.min(last.near,min.z-.01)
    last.far=Math.max(last.far,max.z+.01)
    shells.push(last)
  }
  enclosed=covers.length
}
// Test the exact triangles only for the rocks and vehicles that the ray can touch.
function shelter(x,y,z,dx,dy,dz,limit,impact) {
  // The vehicles join the covers after their models load.
  if(enclosed!==covers.length) enclose()
  const ix = 1/(dx || 1e-9), iz = 1/(dz || 1e-9), iy = 1/(dy || 1e-9)
  near.length=0
  for(const b of shells) {
    const a=(b.left-x)*ix,c=(b.right-x)*ix,e=(b.near-z)*iz,f=(b.far-z)*iz
    const start=Math.max(0,Math.min(a,c),Math.min(e,f)),end=Math.min(limit,Math.max(a,c),Math.max(e,f))
    if(start>end) continue
    const low=(b.low-y)*iy,high=(b.high-y)*iy
    if(Math.max(start,Math.min(low,high))<=Math.min(end,Math.max(low,high))) near.push(...b.meshes)
  }
  return near.length?traceCover(near,x,y,z,dx,dy,dz,limit,impact):limit
}
function dig(x,y,z,dx,dy,dz,limit,impact) {
  if (impact || level.ground || (level===blackwing && (x>69 || x+dx*limit>69 || y<0 || y+dy*limit<0)) || z>22 || z+dz*limit>22) {
    const step=.5/Math.max(1,Math.hypot(dx,dy,dz))
    const below=t=>y+dy*t<ground(x+dx*t,z+dz*t)
    for(let i=0;i<limit;i+=step) {
      let end=Math.min(i+step,limit)
      if(!below(end)) continue
      if(!impact) return i
      impact.material='snow'
      impact.vertical=true
      impact.normal=null
      let start=i
      for(let j=0;j<7;j++) {
        const mid=(start+end)/2
        if(below(mid)) end=mid
        else start=mid
      }
      return start
    }
  }
  return limit
}
// The cheapest test comes first, and the first obstacle ends the work.
function visible(a,y,b,by,open) {
  const dx=b.x-a.x,dy=by-y,dz=b.z-a.z
  return sweep(screens,a.x,y,a.z,dx,dy,dz,1,false,null,open,0)===1 &&
    shelter(a.x,y,a.z,dx,dy,dz,1)===1 && dig(a.x,y,a.z,dx,dy,dz,1)===1
}
const cell = (x,z) => (Math.round(z)+38)*width+Math.round(x)+31
// A shared grid allows guards to reach the last reported position around buildings.
// Cells with the same area number connect. An open door can join two areas.
let areas,doors,fields
// Neighbours in the search order: north, south, west, east.
function beside(n) {
  const x=n%width,found=[]
  if(n>=width && areas[n-width]) found.push(n-width)
  if(n+width<grid.length && areas[n+width]) found.push(n+width)
  if(x>0 && areas[n-1]) found.push(n-1)
  if(x<width-1 && areas[n+1]) found.push(n+1)
  return found
}
function connect(open) {
  const key=open.join()
  if(areas && key===doors) return
  doors=key
  fields=[]
  areas=new Uint16Array(grid.length)
  const queue=new Uint16Array(grid.length),free=Uint8Array.from(grid,c=>!c.wall && (c.door<0 || open.includes(c.door))?1:0)
  let area=0
  for(let n=0;n<grid.length;n++) {
    if(!free[n]) continue
    area++
    let head=0,tail=1
    queue[0]=n
    free[n]=0
    while(head<tail) {
      const c=queue[head++],x=c%width
      areas[c]=area
      if(c>=width && free[c-width]) free[queue[tail++]=c-width]=0
      if(c+width<grid.length && free[c+width]) free[queue[tail++]=c+width]=0
      if(x>0 && free[c-1]) free[queue[tail++]=c-1]=0
      if(x<width-1 && free[c+1]) free[queue[tail++]=c+1]=0
    }
  }
}
// Steps from the cells nearest to a goal, measured outwards from them. Guards with the same goal share one field.
function field(goal,within) {
  const key=goal.x+' '+goal.z+' '+within
  const known=fields.findIndex(f=>f.key===key)
  if(known>=0) {
    const [f]=fields.splice(known,1)
    fields.unshift(f)
    return f
  }
  // Reuse the memory of the oldest field.
  const f=fields.length<16?{steps:new Int16Array(grid.length),queue:new Uint16Array(grid.length)}:fields.pop()
  fields.unshift(f)
  const x=clamp(Math.round(goal.x),-31,width-32),z=clamp(Math.round(goal.z),-38,level.south)
  let best=Infinity
  const ends=[]
  function visit(u,v) {
    if(u<-31 || u>width-32 || v<-38 || v>level.south) return
    const n=cell(u,v)
    if(!areas[n] || !within.includes(areas[n])) return
    const d=distance(grid[n],goal)
    // Each cell closer than .8 ends a search. Else only the nearest cells do.
    if(d>best && d>=.8) return
    if(d<best && best>=.8) ends.length=0
    ends.push(n)
    best=Math.min(best,d)
  }
  // Search in growing rings. A cell in ring r is at least r-gap from the goal.
  const gap=distance({x,z},goal)
  for(let r=0;r-gap<=Math.max(best,.8);r++) {
    for(let u=x-r;u<=x+r;u++) {
      visit(u,z-r)
      if(r) visit(u,z+r)
    }
    for(let v=z-r+1;v<z+r;v++) {
      visit(x-r,v)
      visit(x+r,v)
    }
  }
  f.key=key
  f.near=best
  f.head=0
  f.tail=ends.length
  f.steps.fill(-1)
  ends.forEach((n,i)=>{f.queue[i]=n;f.steps[n]=0})
  return f
}
// Continue the search only until each of these cells has its number of steps.
function measure(f,cells) {
  const {steps,queue}=f
  let {head,tail}=f
  while(head<tail && cells.some(n=>steps[n]<0)) {
    // Ask again only after some cells, because the question costs more than a cell.
    for(let i=0;i<32 && head<tail;i++) {
      const c=queue[head++],x=c%width,next=steps[c]+1
      if(c>=width && areas[c-width] && steps[c-width]<0) steps[queue[tail++]=c-width]=next
      if(c+width<grid.length && areas[c+width] && steps[c+width]<0) steps[queue[tail++]=c+width]=next
      if(x>0 && areas[c-1] && steps[c-1]<0) steps[queue[tail++]=c-1]=next
      if(x<width-1 && areas[c+1] && steps[c+1]<0) steps[queue[tail++]=c+1]=next
    }
  }
  f.head=head
  f.tail=tail
}
// The nearest open point that a guard can walk to in a straight line: a cell, or a point straight ahead in a narrow gap.
function wayOut(g,free,area) {
  const x=Math.round(g.x),z=Math.round(g.z),near=[]
  const add=p=>{
    const n=areas[cell(p.x,p.z)]
    if(area?n===area:n) near.push(p)
  }
  for(let u=Math.max(-31,x-6);u<=Math.min(width-32,x+6);u++) {
    add({x:u,z:g.z})
    for(let v=Math.max(-38,z-6);v<=Math.min(level.south,z+6);v++) add(grid[cell(u,v)])
  }
  for(let v=Math.max(-38,z-6);v<=Math.min(level.south,z+6);v++) add({x:g.x,z:v})
  return near.sort((a,b)=>distance(a,g)-distance(b,g)).find(free)
}
function nextStep(g,goal,open) {
  if (sweep(walls,g.x,0,g.z,goal.x-g.x,0,goal.z-g.z,1,true,null,open,.37)===1) return goal
  connect(open)
  const source=cell(g.x,g.z),here=grid[source],gap=distance(here,goal)
  const free=p=>sweep(walls,g.x,0,g.z,p.x-g.x,0,p.z-g.z,1,true,null,open,.36)===1
  // The nearest cell of a guard in a corner or a narrow gap can be in a wall. Its neighbours can be behind that wall.
  let exits=beside(source)
  if(here.wall) exits=exits.filter(n=>free(grid[n]))
  // A pocket between two blocks can have an entrance that is too narrow for the grid.
  const area=areas[cell(goal.x,goal.z)],out=area && exits.every(n=>areas[n]!==area) && wayOut(g,free,area)
  if(out) return out
  if(gap<.8 || !exits.length) return here.wall?wayOut(g,free) ?? here:here
  const f=field(goal,[...new Set(exits.map(n=>areas[n]))].sort())
  if(gap<=f.near && f.near>=.8) return here
  measure(f,exits)
  // On equal routes the first direction wins.
  let best=-1
  for(const n of exits) if(f.steps[n]>=0 && (best<0 || f.steps[n]<f.steps[best])) best=n
  return grid[best]
}

selectMission(1)

export function mission(stage=0) {
  const posted=level.routes.length-(stage<4?(level.reserves??0):0)
  return {
    story:true,
    player:{hp:100,crouch:false,prone:false,meds:0,grenades:0,reload:0,cool:0,...level.spawn,
      weapon:Object.keys(chapter.arms)[0],
      guns:Object.fromEntries(Object.entries(chapter.arms).map(([id,reserve])=>[id,{ammo:guns[id].size,reserve}]))},
    guards:level.routes.map((route,i)=>({x:route[0][0],z:route[0][1],yaw:level===kestrel && i<6?(i%2?0:Math.PI/2):Math.atan2(route[1][0]-route[0][0],route[0][1]-route[1][1]),
      hp:i>=posted?0:roleIndex(i)===2?4:2,reserve:i>=posted,index:1,suspicion:0,search:0,fire:0,plan:0})),
    cameras:cameras.map(c=>({...c,broken:false,suspicion:0})),
    pickups:level.pickups.map(([x,z,item])=>({x,z,item})),
    open:[],looted:[],time:0,stage,alarm:0,alarms:0,shots:0,kills:0,hold:0
  }
}
export function restore(saved) {
  const fresh=mission(saved?.stage)
  if(!saved) return fresh
  const copy=structuredClone(saved)
  // Checkpoints made before the camp expansion have six patrols and no inventory.
  if(!copy.story) {
    // Older saves already passed the new approach and stored one spare gun.
    copy.stage=(copy.stage||0)+1
    const p=copy.player
    p.weapon=p.auto?'K9':'SR4'
    p.guns={V9:{ammo:10,reserve:20},[p.weapon]:{ammo:p.ammo??12,reserve:p.reserve??24}}
    if(p.other) p.guns[p.auto?'SR4':'K9']=p.other
    delete p.other
    delete p.auto
    delete p.ammo
    delete p.reserve
  }
  if(!copy.pickups) {
    copy.guards?.forEach((g,i)=>{
      if(g.hp===0 && !g.reserve) fresh.pickups.push(guardDrop(g,i))
    })
  }
  const state={...fresh,...copy,calm:3,player:{...fresh.player,...copy.player,hp:100},
    guards:fresh.guards.map((g,i)=>copy.guards?.[i]??g),cameras:fresh.cameras.map((c,i)=>copy.cameras?.[i]??c)}
  if(!usable(state)) return mission()
  // A place can be closed after an update of the chapter.
  if(blocked(state.player.x,state.player.z,.3,state.open)) Object.assign(state.player,level.spawn)
  return state
}
// A damaged save or a save of a different chapter would stop the game in the first step.
function usable(s) {
  const count=n=>Number.isFinite(n) && n>=0,place=o=>Number.isFinite(o?.x) && Number.isFinite(o.z),p=s.player
  return (s.chapter??level.id)===level.id && [0,1,2,3,4].includes(s.stage) && count(s.time)
    && place(p) && Number.isFinite(p.yaw) && Number.isFinite(p.pitch) && count(p.meds) && count(p.grenades)
    && !!p.guns?.[p.weapon] && Object.entries(p.guns).every(([id,mag])=>guns[id] && count(mag?.ammo) && count(mag.reserve))
    && [s.pickups,s.open,s.looted].every(Array.isArray)
    && s.cameras.every(place) && s.pickups.every(o=>place(o) && (o.item in guns || ['ammo','medkit','grenade'].includes(o.item)))
    && s.guards.every((g,i)=>place(g) && Number.isFinite(g.yaw) && count(g.hp) && !!level.routes[i][g.index])
}
// The state for a retry. Guards that know nothing stay where they are. After an alarm, each guard starts
// at the point of its patrol that is farthest from the player.
export function checkpoint(s) {
  const copy=structuredClone(s),fresh=mission(s.stage)
  Object.assign(copy,{alarm:0,frag:null,chapter:level.id})
  copy.guards=copy.guards.map((g,i)=>{
    if(!g.hp) return g
    if(!s.alarm && !g.search && distance(g,s.player)>4) return {...g,suspicion:0}
    const route=level.routes[i],far=route.reduce((a,b)=>Math.hypot(b[0]-s.player.x,b[1]-s.player.z)>Math.hypot(a[0]-s.player.x,a[1]-s.player.z)?b:a)
    const index=(route.indexOf(far)+1)%route.length,[x,z]=far,[u,v]=route[index]
    return {...fresh.guards[i],x,z,index,yaw:Math.atan2(u-x,z-v)}
  })
  return copy
}
export function eye(p) { return ground(p.x,p.z)+(p.prone?.4:p.crouch?.94:1.65) }
export function stance(p,name) {
  const enabled=!p[name]
  p.crouch=p.prone=false
  p[name]=enabled
}
export function target(s) {
  const o=objectives[s.stage]
  if(s.stage===1 && level.relay && distance(s.player,level.relay)<distance(s.player,o)) return level.relay
  return o
}
export function canUse(s) {
  const p=s.player,o=target(s)
  return o && distance(p,o)<(s.stage===4?3.5:2.25) && visible(p,eye(p),o,ground(o.x,o.z)+1.2,s.open)
}
export function interaction(s) {
  const p=s.player,o=target(s)
  if(s.broadcast!=null) return null
  let best=canUse(s)?{action:o.action,distance:distance(p,o),seconds:1.15}:null
  for(const {door,cache,id} of cabins) {
    if(s.looted.includes(id)) continue
    const inside=s.open.includes(id)
    const target=inside?cache:door
    const d=distance(p,target)
    if(d>2.1 || (best && d>=best.distance)) continue
    if(inside && !visible(p,eye(p),cache,1.2,s.open)) continue
    best={action:inside?'Loot supplies':'Open door',seconds:inside?.65:.38,id,distance:d}
  }
  return best
}

// Keep the hold action available at an objective, door or supply case.
export function nearbyPickup(s,use=interaction(s)) {
  const p=s.player
  if(use || !p.hp) return null
  let nearest=null,range=2.4
  for(const pickup of s.pickups) {
    const d=distance(p,pickup)
    if(d>range) continue
    const {x,z}=pickup,y=ground(x,z)
    if(Math.abs(y-ground(p.x,p.z))>1.25 || !visible(p,eye(p),pickup,y+.25,s.open)) continue
    // A fence can pass bullets but must still block a pickup.
    if(trace(p.x,0,p.z,x-p.x,0,z-p.z,1,true,null,s.open,0)<1) continue
    nearest=pickup
    range=d
  }
  return nearest
}

export function pickupName(p,{item,extra}) {
  const name=item==='ammo'?p.weapon+' ammo':p.guns[item]?item+' ammo':item
  return name+(extra?' + '+extra:'')
}

export function collect(s) {
  const pickup=nearbyPickup(s)
  if(!pickup) return
  s.pickups=s.pickups.filter(other=>other!==pickup)
  const {item,extra}=pickup,p=s.player
  if(extra==='grenade') p.grenades++
  if(extra==='medkit') p.meds++
  if(item==='medkit') {
    p.meds++
    return 'Medkit +1'
  }
  if(item==='grenade') {
    p.grenades++
    return 'Grenade +1'
  }
  const id=item==='ammo'?p.weapon:item
  const size=guns[id].size,bonus=extra?' + '+extra:''
  if(p.guns[id]) {
    p.guns[id].reserve+=size
    return id+' ammo +'+size+bonus
  }
  p.guns[id]={ammo:size,reserve:0}
  swap(p,id)
  return id+' equipped / '+size+' rounds'+bonus
}

function interact(s,input,dt,signal) {
  const channel=objectives[s.stage]
  if(s.broadcast!=null) {
    if(distance(s.player,channel)<=channel.radius) s.broadcast+=dt
    if(s.broadcast>=channel.duration) {
      delete s.broadcast
      s.stage++
      signal('checkpoint')
    }
    return
  }
  const use=input.use && interaction(s)
  if(!use || s.action!==use.action) s.hold=0
  s.action=use?.action
  if(!use) return
  s.hold+=dt
  if(s.hold<use.seconds) return
  s.hold=0
  const p=s.player
  if(use.id===undefined) {
    if(channel.duration) {
      s.broadcast=0
      for(const [i,g] of s.guards.entries()) {
        const relief=g.reserve
        if(relief) {
          g.hp=roleIndex(i)===2?4:2
          g.reserve=false
        }
        if(g.hp && (relief || distance(g,channel)<38)) investigate(g,channel,channel.duration+4)
      }
      signal('broadcast')
      return
    }
    s.stage++
    if(channel.escape) s.deadline=s.time+channel.escape
    if(channel.divert) s.diverted=s.time
    if(channel.unlock!=null) s.open.push(channel.unlock)
    if(s.stage===1) {
      const found=chapter.reward
      p.guns[found]??={ammo:guns[found].size,reserve:0}
      p.guns[found].reserve+=guns[found].size
      p.meds++
    }
    signal(s.stage===5?'win':'checkpoint')
  } else if(!s.open.includes(use.id)) {
    s.open.push(use.id)
    signal('door')
  } else {
    s.looted.push(use.id)
    p.meds++
    p.grenades++
    const found=Object.keys(guns).find(id=>!p.guns[id])
    if(found) p.guns[found]={ammo:guns[found].size,reserve:0}
    for(const [id,mag] of Object.entries(p.guns)) mag.reserve+=guns[id].size
    signal('loot',found)
  }
}
export function nextGun(p) {
  const ids=Object.keys(p.guns)
  return ids[(ids.indexOf(p.weapon)+1)%ids.length]
}
export function swap(p,id=nextGun(p)) {
  if(!p.guns[id] || p.weapon===id) return
  p.weapon=id
  p.reload=0
  p.cool=Math.max(p.cool,.24)
  delete p.lastShot
}
export function heal(p) {
  if(!p.meds || p.hp<=0 || p.hp>=100) return false
  p.meds--
  p.hp=Math.min(100,p.hp+60)
  return true
}
export function reload(p,signal) {
  const mag=p.guns[p.weapon],gun=guns[p.weapon]
  if (!p.reload && mag.ammo<gun.size && mag.reserve) {
    p.reload=gun.reload
    signal('reload')
  }
}
function investigate(g,p,seconds) {
  g.goal={x:p.x,z:p.z}
  g.search=seconds
  g.plan=0
}
function alarm(s,signal) {
  if (!s.alarm) {
    s.alarms++
    s.guards.forEach((g,i)=>{g.fire=.55+.14*(i%5)})
    signal('alarm')
  }
  if (s.alarm<7.5) {
    for (const g of s.guards) if (g.hp && distance(g,s.player)<26) investigate(g,s.player,8)
  }
  s.alarm=8
}
// Exact critically damped spring step. Mouse and touch deltas stay independent
// of the temporary offsets so recovery cannot undo a player's aim adjustment.
function impulse(p,pitch,yaw,roll) {
  const r=p.recoil??={pitch:0,yaw:0,roll:0,vPitch:0,vYaw:0,vRoll:0}
  r.vPitch=clamp(r.vPitch+pitch,-1.8,1.8)
  r.vYaw=clamp(r.vYaw+yaw,-1.3,1.3)
  r.vRoll=clamp(r.vRoll+roll,-2,2)
}
function settle(r,dt) {
  const rate=17,decay=Math.exp(-rate*dt)
  function step(axis,velocity) {
    const v=r[velocity]+rate*r[axis]
    r[axis]=(r[axis]+v*dt)*decay
    r[velocity]=(r[velocity]-rate*v*dt)*decay
  }
  step('pitch','vPitch')
  step('yaw','vYaw')
  step('roll','vRoll')
}
export function sight(p) {
  return {pitch:p.pitch+(p.recoil?.pitch||0),yaw:p.yaw+(p.recoil?.yaw||0),roll:p.recoil?.roll||0}
}
export function throwGrenade(s) {
  const p=s.player
  if(!p.grenades || s.frag || !p.hp) return
  const {yaw,pitch}=sight(p),elevation=clamp(pitch+.27,-.95,1.25)
  const speed=14*Math.cos(elevation)
  p.grenades--
  s.frag={x:p.x,y:eye(p),z:p.z,vx:Math.sin(yaw)*speed,vy:14*Math.sin(elevation),vz:-Math.cos(yaw)*speed,fuse:1.9}
}

function guardDrop(g,i) {
  const {item,extra}=gearFor(i)
  return {x:g.x,z:g.z,item,extra,dropped:true}
}
function downGuard(s,g) {
  g.hp=0
  s.kills++
  s.pickups=s.pickups.concat(guardDrop(g,s.guards.indexOf(g)))
}

function grenade(s,dt,signal) {
  const f=s.frag
  f.vy-=9.81*dt
  const dx=f.vx*dt,dy=f.vy*dt,dz=f.vz*dt
  const contact={}
  const hit=trace(f.x,f.y,f.z,dx,dy,dz,1,false,contact,s.open)
  const travel=hit<1?Math.max(0,hit-.01):1
  f.x+=dx*travel
  f.y+=dy*travel
  f.z+=dz*travel
  const floor=ground(f.x,f.z)+.1
  if(f.y<floor || (hit<1 && contact.vertical)) {
    f.y=Math.max(f.y,floor)
    f.vy*=-.26
    f.vx*=.58
    f.vz*=.58
  } else if(hit<1) {
    f.vx*=-.25
    f.vz*=-.25
  }
  f.fuse-=dt
  if(f.fuse>0) return
  s.frag=null
  s.blast={x:f.x,y:f.y,z:f.z,time:s.time}
  signal('blast',f)
  for(const g of s.guards) {
    if(!g.hp) continue
    const d=Math.max(.01,distance(f,g))
    if(Math.hypot(d,ground(g.x,g.z)+1-f.y)<6 && visible(f,f.y,g,ground(g.x,g.z)+1,s.open)) {
      downGuard(s,g)
      g.strike={time:s.time,dx:(g.x-f.x)/d,dz:(g.z-f.z)/d,height:1}
      signal('down')
    } else if(d<32) investigate(g,f,7)
  }
  const p=s.player,d=Math.hypot(distance(p,f),eye(p)-f.y)
  if(d<6 && visible(f,f.y,p,eye(p),s.open)) {
    p.hp=Math.max(0,p.hp-Math.round(24*(6-d)))
    impulse(p,1.65,0,1)
    signal('damage',f)
  }
}

function shoot(s,signal,scope,triggerAim) {
  const p=s.player
  if (p.cool>0 || p.reload) return
  const mag=p.guns[p.weapon],gun=guns[p.weapon]
  if (!mag.ammo) return
  mag.ammo--
  s.calm=0
  // The wait can end between two steps. Subtract the rest, so the rate is the same at each frame rate.
  p.cool+=gun.interval
  s.shots++
  const {pitch,yaw}=triggerAim??sight(p)
  const strength=(p.prone?.42:p.crouch?.68:1)*(scope?.74:1)*gun.kick
  impulse(p,1.24*strength,.32*Math.sin(s.shots*2)*strength,-.24*strength)
  p.lastShot=s.time
  signal(gun.sound)
  round(s,signal,yaw,pitch,gun)
  if(p.weapon==='M12') {
    for(let i=0;i<6;i++) {
      const a=i*Math.PI/3+s.shots
      round(s,signal,yaw+.041*Math.cos(a),pitch+.041*Math.sin(a),gun)
    }
  }
}
function round(s,signal,yaw,pitch,gun) {
  const p=s.player,y=eye(p),dx=Math.sin(yaw)*Math.cos(pitch),dz=-Math.cos(yaw)*Math.cos(pitch),dy=Math.sin(pitch)
  const impact={dx,dy,dz}
  let range=trace(p.x,y,p.z,dx,dy,dz,gun.range,false,impact,s.open),target,height
  for (const c of [...s.guards,...s.cameras]) {
    if (c.hp===0 || c.broken || (c.broken===false && s.stage>=2)) continue
    const x=c.x-p.x,z=c.z-p.z, t=(x*dx+z*dz)/(dx*dx+dz*dz)
    const h=y+dy*t-ground(c.x,c.z)
    const radius=c.hp?(h>1.5?.225:h<.85?.25:.35):.44
    if (t<=0 || t>range+(c.hp?0:.21) || Math.hypot(x-dx*t,z-dz*t)>radius) continue
    if (c.hp ? h<0 || h>1.97 : Math.abs(h-3.6)>.4) continue
    range=t
    target=c
    height=h
  }
  if (target) {
    if (target.hp) {
      impact.material='gear'
      impact.normal=null
      target.strike={time:s.time,dx,dz,height}
      target.hp=height>1.5?0:target.hp-1
      if (!target.hp) downGuard(s,target)
      else {
        investigate(target,p,6)
        target.suspicion=.85
      }
    } else {
      impact.material='metal'
      impact.normal=null
      target.broken=true
    }
    signal(target.hp?'hit':'down')
  }
  for (const g of s.guards) {
    if(!g.hp) continue
    const nearby=Math.hypot(g.x-p.x-dx*range,g.z-p.z-dz*range)<6
    if(nearby || distance(g,p)<gun.noise) {
      investigate(g,p,7)
      g.suspicion=Math.max(g.suspicion,nearby?.68:.36)
    }
  }
  if(impact.material) signal('impact',{...impact,x:p.x+dx*range,y:y+dy*range,z:p.z+dz*range})
}
function detect(s,g,y,arc,range,dt,signal) {
  const p=s.player,d=distance(g,p)
  const seen=!s.calm && d<range && (d<2.2 || Math.abs(angle(bearing(g,p)-g.yaw))<arc)
    && visible(g,y,p,eye(p)-.09,s.open)
  const rate=(p.prone?.31:p.crouch?.49:.92)*(1.75-d/range)
  g.suspicion=clamp(g.suspicion+dt*(seen?(s.alarm?3:rate):-.55),0,1)
  if (seen && g.suspicion>=1) alarm(s,signal)
  return seen
}
function patrol(s,g,i,dt,noise,signal) {
  if(g.strike && s.time-g.strike.time<.25) return
  const p=s.player,d=distance(g,p)
  const uphill=Math.max(0,ground(p.x,p.z)-ground(g.x,g.z))
  const scout=roleIndex(i)===1,heavy=roleIndex(i)===2
  const range=g.search?(scout?72:52):Math.max(6,(p.prone?11:p.crouch?18:31)*(scout?1.55:1)-uphill*1.2)
  const seen=detect(s,g,ground(g.x,g.z)+1.6,g.search?1.45:scout?1.18:.93,range,dt,signal)
  g.aim=seen?Math.atan2(eye(p)-ground(g.x,g.z)-1.46,d):0
  g.fire=Math.max(0,g.fire-dt)
  if (seen && g.suspicion>=1) {
    g.yaw=bearing(g,p)
    investigate(g,p,8)
    if (!g.fire) {
      if(heavy) g.burst=!g.burst
      g.fire=scout?2.15:heavy?(g.burst?.21:1.55):1.12+(i%5)*.065
      g.lastShot=s.time
      const side=Math.sin(bearing(p,g)-p.yaw)
      const force=d<10?1:.72
      impulse(p,-1.26*force,-side*force,side*1.8*force)
      p.hp=Math.max(0,p.hp-(scout?25:heavy?(d<15?14:8):d<10?17:11))
      signal('damage',g)
    } else if(heavy && d>5) {
      moveActor(g,Math.sin(g.yaw)*dt*2.4,-Math.cos(g.yaw)*dt*2.4,s.open)
    } else if(!scout && d>4 && g.fire>.42) {
      // Sidestep between shots without moving through cover.
      const side=Math.sin(s.time*1.7+i)*dt*1.55
      moveActor(g,Math.cos(g.yaw)*side,Math.sin(g.yaw)*side,s.open)
    }
    return
  }
  if (seen && g.suspicion>.15) {
    g.yaw=bearing(g,p)
    return
  }
  if (noise*(scout?1.7:1)>d && !s.alarm) investigate(g,p,4)
  g.search=Math.max(0,g.search-dt)
  if(!g.search && g.wait>0) {
    g.wait-=dt
    g.yaw+=dt*Math.cos(g.wait*4)
    return
  }
  const route=level.routes[i], [x,z]=route[g.index]
  const goal=g.search?g.goal:{x,z}
  if (distance(g,goal)<.65) {
    if (g.search) g.yaw+=dt*1.6
    else {
      g.index=(g.index+1)%route.length
      g.wait=.45+((i+g.index)%4)*.35
    }
    g.plan=0
    return
  }
  g.plan-=dt
  if (g.plan<=0 || distance(g,g.step)<.18) {
    g.step=nextStep(g,goal,s.open)
    g.plan=.45
  }
  const dir=bearing(g,g.step), move=dt*(g.search?(scout?3.8:3.05):1.1+(i%4)*.13)
  g.yaw+=clamp(angle(dir-g.yaw),-dt*4,dt*4)
  if (Math.abs(angle(dir-g.yaw))<.7) moveActor(g,Math.sin(dir)*move,-Math.cos(dir)*move,s.open)
}
function moveActor(p,dx,dz,open) {
  if (!blocked(p.x+dx,p.z,.36,open)) p.x+=dx
  if (!blocked(p.x,p.z+dz,.36,open)) p.z+=dz
}
export function tick(s,input,dt,signal) {
  if (!s.player.hp || s.stage===5) return
  s.time+=dt
  if(s.deadline && s.time>=s.deadline) {
    s.player.hp=0
    return signal('dead')
  }
  s.alarm=Math.max(0,s.alarm-dt)
  const p=s.player
  if (level.id>=assistChapter && p.hp<=lowHealth && heal(p)) signal('heal')
  p.cool=Math.max(-dt,p.cool-dt)
  s.calm=Math.max(0,(s.calm||0)-dt)
  // Let the last shot finish before the reload animation starts.
  if (p.cool<=0 && autoReloads(p.weapon) && !p.guns[p.weapon].ammo) reload(p,signal)
  if (p.reload) {
    p.reload=Math.max(0,p.reload-dt)
    if (!p.reload) {
      const mag=p.guns[p.weapon],n=Math.min(guns[p.weapon].size-mag.ammo,mag.reserve)
      mag.ammo+=n
      mag.reserve-=n
    }
  }
  if(s.frag) grenade(s,dt,signal)
  if(!p.hp) return signal('dead')
  if (input.fire || input.triggerAim) shoot(s,signal,input.scope,input.triggerAim)
  if(p.recoil) settle(p.recoil,dt)
  const speed=(p.prone?.95:input.scope?1.6:p.crouch?2.1:4.65)*dt
  const sin=Math.sin(p.yaw), cos=Math.cos(p.yaw)
  moveActor(p,(cos*input.x+sin*input.z)*speed,(sin*input.x-cos*input.z)*speed,s.open)
  const noise=p.prone || p.crouch || input.scope?0:Math.hypot(input.x,input.z)*7
  if (s.stage<2) s.cameras.forEach((c,i)=>{
    c.yaw=cameras[i].yaw+Math.sin(s.time*.74+i)*.86
    if (!c.broken) detect(s,c,3.6,.52,22,dt*1.35,signal)
  })
  s.guards.forEach((g,i)=>{ if (g.hp && p.hp) patrol(s,g,i,dt,noise,signal) })
  if (!p.hp) return signal('dead')
  interact(s,input,dt,signal)
}
