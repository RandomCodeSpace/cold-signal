// North is -Z. Bearings increase clockwise from north.
export const objectives = [
  { x: -11, z: 12.5, name: 'Disable cameras', action: 'Cut power' },
  { x: 7, z: -4.8, name: 'Steal intel', action: 'Copy intel' },
  { x: -11, z: -14.5, name: 'Sabotage radar', action: 'Overload' },
  { x: 22, z: -34, name: 'Reach extraction', action: 'Extract' }
]
const routes = [
  [[-5, 15], [8, 15], [8, 10], [-5, 10]],
  [[-20, 10], [-20, -9], [-16, -9], [-16, 10]],
  [[17, 4], [1, 4], [1, 8], [17, 8]],
  [[-5, -9], [12, -9], [12, -14], [-5, -14]],
  [[-19, -22], [3, -22], [3, -19], [-19, -19]],
  [[21, -19], [21, -2], [17, -2], [17, -19]]
]
export const cameras = [
  { x: 3, z: 17, yaw: Math.PI }, { x: -2, z: -7, yaw: 2.5 },
  { x: 16, z: -21, yaw: -2.3 }
]
export const clamp = (n, min, max) => Math.max(min, Math.min(n, max))
export const angle = n => Math.atan2(Math.sin(n), Math.cos(n))
export const bearing = (a, b) => Math.atan2(b.x - a.x, a.z - b.z)
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export function ground(x, z) {
  const t = clamp((z - 22) / 23, 0, 1)
  return 8 * t * t * (3 - 2 * t) + Math.max(0, Math.abs(x) - 31) * .31
    + Math.max(0, -z - 38) * .18
}

export const blocks = []
function block(kind, x, z, w, d, h) {
  blocks.push({ kind, x, z, w, d, h, left:x-w/2, right:x+w/2, near:z-d/2, far:z+d/2 })
}
for (const [x,z,w,d] of [
  [-24,18,6,.25], [-10,18,14,.25], [15,18,24,.25], [-27,-4,.25,44],
  [27,10,.25,16], [27,-15,.25,22], [-6,-26,42,.25], [24,-26,6,.25]
]) block('fence',x,z,w,d,2.7)
for (const [x,z,w,d,h] of [[-11,8,8,7,3.7],[15,12,9,6,4.4],[-10,-4,7,8,4],
  [9,-19,8,6,4.5],[-11,-18,6,6,2.7]]) block('building',x,z,w,d,h)
// Operations has a south entrance and an east exit.
for (const [x,z,w,d] of [[7,-7,10,.3],[2,-3,.3,8],[4,1,4,.3],[10,1,4,.3],
  [12,0,.3,2],[12,-5,.3,4]]) block('wall',x,z,w,d,3.6)
block('desk',7,-6,3,1,.96)
for (const [x,z,w,d] of [[-5,23,5,1],[6,21,4,1],[-4,5,4,1],[2,-13,1,5],
  [-20,-14,5,1],[16,-10,1,5],[10,-24,6,1],[23,-28,4,1]]) block('barrier',x,z,w,d,1.23)
for (const [x,z,h] of [[-15,22,2.5],[-16,21,1.3],[12,20,1.4],[-23,3,2.6],[-21.5,3,1.3],
  [-7,2,1.4],[0,12,1.3],[5,7,1.4],[13,-6,2.5],[14.5,-6,1.3],[-4,-16,2.5],
  [-17,-18,1.3],[19,-23,2.6],[17.5,-23,1.3],[23,7,2.6]]) block('crate',x,z,1.5,1.5,h)
for (const [x,z,w,d,h] of [[-7,41,5,4,2],[6,39,4,4,2],[-2,33,4,3,1.7],[-12,30,5,4,2],
  [13,29,6,5,2],[26,34,6,6,4],[-25,37,7,8,4],[-28,-31,6,6,3],[6,-33,5,5,2.5]]) block('rock',x,z,w,d,h)
for (const c of cameras) block('pole',c.x,c.z,.28,.28,3.6)
for (const b of blocks) b.y = ground(b.x,b.z)

export function blocked(x,z,r=.36) {
  return Math.abs(x)>31 || z < -38 || z > 49 ||
    blocks.some(b=>x>b.left-r && x<b.right+r && z>b.near-r && z<b.far+r)
}

// Return distance to the first solid along a unit ray. Chain link passes light and rounds.
export function trace(x,y,z,dx,dy,dz,limit,walk=false,impact) {
  const r = walk ? .37 : 0
  const ix = 1/(dx || 1e-9), iz = 1/(dz || 1e-9), iy = 1/(dy || 1e-9)
  for (const b of blocks) {
    if (!walk && b.kind==='fence') continue
    const a = (b.left-r-x)*ix, c = (b.right+r-x)*ix
    const e = (b.near-r-z)*iz, f = (b.far+r-z)*iz
    let start = Math.max(0,Math.min(a,c),Math.min(e,f))
    let end = Math.min(Math.max(a,c),Math.max(e,f))
    if (!walk) {
      start = Math.max(start,Math.min((-2-y)*iy,(b.y+b.h-y)*iy))
      end = Math.min(end,Math.max((-2-y)*iy,(b.y+b.h-y)*iy))
    }
    if (start <= end && start < limit) {
      limit = start
      if(impact) impact.material=b.kind==='pole'||b.kind==='crate'?'metal':'stone'
    }
  }
  if (!walk && (impact || z>22 || z+dz*limit>22)) {
    const step=.5/Math.max(1,Math.hypot(dx,dy,dz))
    const below=t=>y+dy*t<ground(x+dx*t,z+dz*t)
    for(let i=0;i<limit;i+=step) {
      let end=Math.min(i+step,limit)
      if(!below(end)) continue
      if(!impact) return i
      impact.material='snow'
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
function visible(a,y,b,by) {
  return trace(a.x,y,a.z,b.x-a.x,by-y,b.z-a.z,1)===1
}
const cell = (x,z) => (Math.round(z)+38)*63+Math.round(x)+31
const grid = Array.from({length:63*88},(_,i)=> {
  const x=i%63-31,z=Math.floor(i/63)-38
  return {x,z,wall:blocked(x,z,.38)}
})
// A shared grid allows guards to reach the last reported position around buildings.
function nextStep(g,goal) {
  if (trace(g.x,0,g.z,goal.x-g.x,0,goal.z-g.z,1,true)===1) return goal
  const source=cell(g.x,g.z), queue=[source], via=new Int16Array(grid.length).fill(-1)
  via[source]=source
  let best=source
  for (let i=0;i<queue.length;i++) {
    const n=queue[i]
    if (distance(grid[n],goal)<distance(grid[best],goal)) best=n
    if (distance(grid[best],goal)<.8) break
    for (const j of [n-63,n+63,n-1,n+1]) {
      if (via[j]!==-1 || grid[j].wall || Math.abs(grid[j].x-grid[n].x)>1) continue
      via[j]=n
      queue.push(j)
    }
  }
  while (via[best]!==source) best=via[best]
  return grid[best]
}

export function mission() {
  return {
    player:{x:0,z:45,yaw:0,pitch:-.16,hp:100,crouch:false,ammo:12,reserve:72,reload:0,cool:0},
    guards:routes.map((route,i)=>({x:route[0][0],z:route[0][1],yaw:i%2?0:Math.PI/2,
      hp:2,index:1,suspicion:0,search:0,fire:0,plan:0})),
    cameras:cameras.map(c=>({...c,broken:false,suspicion:0})),
    time:0,stage:0,alarm:0,alarms:0,shots:0,kills:0,hold:0,quiet:0
  }
}
export function eye(p) { return ground(p.x,p.z)+(p.crouch?.94:1.65) }
export function canUse(s) {
  const p=s.player, o=objectives[s.stage]
  return o && distance(p,o)<(s.stage===3?3.5:2.25) && visible(p,eye(p),o,1.2)
}
export function reload(p,signal) {
  if (!p.reload && p.ammo<12 && p.reserve) {
    p.reload=1.55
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
    s.guards.forEach((g,i)=>{g.fire=.55+.18*i})
    signal('alarm')
  }
  if (s.alarm<7.5) {
    for (const g of s.guards) if (g.hp && distance(g,s.player)<39) investigate(g,s.player,8)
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
function shoot(s,signal,scope) {
  const p=s.player
  if (p.cool || p.reload) return
  if (!p.ammo) return reload(p,signal)
  p.ammo--
  p.cool=.235
  s.shots++
  const {pitch,yaw}=sight(p)
  const y=eye(p), dx=Math.sin(yaw)*Math.cos(pitch), dz=-Math.cos(yaw)*Math.cos(pitch), dy=Math.sin(pitch)
  const strength=(p.crouch?.68:1)*(scope?.74:1)
  impulse(p,1.24*strength,.32*Math.sin(s.shots*2)*strength,-.24*strength)
  p.lastShot=s.time
  signal('fire')
  const impact={dx,dy,dz}
  let range=trace(p.x,y,p.z,dx,dy,dz,110,false,impact), target, height
  for (const c of [...s.guards,...s.cameras]) {
    if (c.hp===0 || c.broken || (c.broken===false && s.stage)) continue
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
      target.strike={time:s.time,dx,dz,height}
      target.hp=height>1.5?0:target.hp-1
      if (!target.hp) s.kills++
      else {
        investigate(target,p,6)
        target.suspicion=.85
      }
    } else {
      impact.material='metal'
      target.broken=true
    }
    signal(target.hp?'hit':'down')
  }
  for (const g of s.guards) {
    if (g.hp && (distance(g,p)<13 || Math.hypot(g.x-p.x-dx*range,g.z-p.z-dz*range)<4))
      investigate(g,p,6)
  }
  if(impact.material) signal('impact',{...impact,x:p.x+dx*range,y:y+dy*range,z:p.z+dz*range})
}
function detect(s,g,y,arc,range,dt,signal) {
  const p=s.player,d=distance(g,p)
  const seen=d<range && (d<2.2 || Math.abs(angle(bearing(g,p)-g.yaw))<arc)
    && visible(g,y,p,eye(p)-.09)
  const rate=(p.crouch?.49:.92)*(1.75-d/range)
  g.suspicion=clamp(g.suspicion+dt*(seen?(s.alarm?3:rate):-.55),0,1)
  if (seen && g.suspicion>=1) alarm(s,signal)
  return seen
}
function patrol(s,g,i,dt,noise,signal) {
  if(g.strike && s.time-g.strike.time<.25) return
  const p=s.player,d=distance(g,p)
  const seen=detect(s,g,ground(g.x,g.z)+1.6,g.search?1.3:.84,(p.crouch?18:29)+(g.search?10:0),dt,signal)
  g.fire=Math.max(0,g.fire-dt)
  if (seen && g.suspicion>=1) {
    g.yaw=bearing(g,p)
    investigate(g,p,8)
    if (!g.fire) {
      g.fire=1.62+i*.055
      g.lastShot=s.time
      const side=Math.sin(bearing(p,g)-p.yaw)
      const force=d<10?1:.72
      impulse(p,-1.26*force,-side*force,side*1.8*force)
      p.hp=Math.max(0,p.hp-(d<10?15:9))
      s.quiet=0
      signal('damage',g)
    }
    return
  }
  if (seen && g.suspicion>.15) {
    g.yaw=bearing(g,p)
    return
  }
  if (noise>d && !s.alarm) investigate(g,p,4)
  g.search=Math.max(0,g.search-dt)
  const route=routes[i], [x,z]=route[g.index]
  const goal=g.search?g.goal:{x,z}
  if (distance(g,goal)<.65) {
    if (g.search) g.yaw+=dt*1.6
    else g.index=(g.index+1)%route.length
    g.plan=0
    return
  }
  g.plan-=dt
  if (g.plan<=0 || distance(g,g.step)<.18) {
    g.step=nextStep(g,goal)
    g.plan=.45
  }
  const dir=bearing(g,g.step), move=dt*(g.search?2.7:1.26)
  g.yaw+=clamp(angle(dir-g.yaw),-dt*4,dt*4)
  if (Math.abs(angle(dir-g.yaw))<.7) moveActor(g,Math.sin(dir)*move,-Math.cos(dir)*move)
}
function moveActor(p,dx,dz) {
  if (!blocked(p.x+dx,p.z)) p.x+=dx
  if (!blocked(p.x,p.z+dz)) p.z+=dz
}
export function tick(s,input,dt,signal) {
  if (!s.player.hp || s.stage===4) return
  s.time+=dt
  s.quiet+=dt
  s.alarm=Math.max(0,s.alarm-dt)
  const p=s.player
  if (s.quiet>7) p.hp=Math.min(100,p.hp+dt*5)
  p.cool=Math.max(0,p.cool-dt)
  if (p.reload) {
    p.reload=Math.max(0,p.reload-dt)
    if (!p.reload) {
      const n=Math.min(12-p.ammo,p.reserve)
      p.ammo+=n
      p.reserve-=n
    }
  }
  if (input.fire) shoot(s,signal,input.scope)
  if(p.recoil) settle(p.recoil,dt)
  const speed=(input.scope?1.6:p.crouch?2.1:4.65)*dt
  const sin=Math.sin(p.yaw), cos=Math.cos(p.yaw)
  moveActor(p,(cos*input.x+sin*input.z)*speed,(sin*input.x-cos*input.z)*speed)
  const noise=p.crouch || input.scope?0:Math.hypot(input.x,input.z)*7
  if (!s.stage) s.cameras.forEach((c,i)=>{
    c.yaw=cameras[i].yaw+Math.sin(s.time*.74+i)*.86
    if (!c.broken) detect(s,c,3.6,.52,22,dt*1.35,signal)
  })
  s.guards.forEach((g,i)=>{ if (g.hp) patrol(s,g,i,dt,noise,signal) })
  if (!p.hp) return signal('dead')
  s.hold=input.use && canUse(s)?s.hold+dt:0
  if (s.hold>=1.15) {
    s.hold=0
    s.stage++
    p.reserve+=s.stage===1?24:0
    signal(s.stage===4?'win':'checkpoint')
  }
}
