import { target, level, blocks, cabins, objectives, roleIndex } from './mission.js'

// Maps are north-up. Canvas units below are metres in the mission's XZ plane.
// The land, buildings and doors change only when a door opens or a room is empty.
function drawLand(c,s,scale,dx,dz) {
  const west=level.west??-31
  const w=level.east-west,h=level.south+38
  c.setTransform(1,0,0,1,0,0)
  c.fillStyle='#0f202a'
  c.fillRect(0,0,c.canvas.width,c.canvas.height)
  c.setTransform(scale,0,0,scale,dx,dz)
  c.fillStyle='#1c3340'
  c.fillRect(west,-38,w,h)
  c.fillStyle='#829fac22'
  for(let i=-40;i<=Math.max(w,h);i+=10) {
    if(i>=west && i<=level.east) c.fillRect(i,-38,.13,h)
    c.fillRect(west,i,w,.13)
  }
  level.drawMap?.(c,s)
  if(level.id===1) {
    c.fillStyle='#3f788a'
    c.fillRect(-31,98,w,10)
    c.fillStyle='#966e4d'
    c.fillRect(-2.6,91.5,5.2,23)
  }
  if(level.hangars.length) {
    c.fillStyle='#101d29'
    c.fillRect(-7,-38,14,60)
    c.fillStyle='#62717c'
    for(let z=-36;z<20;z+=4) c.fillRect(-.28,z,.56,2)
    c.fillStyle='#235783'
    c.fillRect(16,-6,10,8)
    c.fillRect(19,2,4,8)
  }
  for(const b of blocks) {
    c.fillStyle=b.kind==='fence'?'#adc0bf':['wall','hangar','bunker','building'].includes(b.kind)?'#a3b5be':'#506672'
    if(b.kind==='door'||b.kind==='cache') continue
    if(b.kind==='pine') c.fillStyle='#397467'
    const w=Math.max(b.w,.88),d=Math.max(b.d,.88)
    c.fillRect(b.x-w/2,b.z-d/2,w,d)
  }
  for(const room of cabins) {
    c.fillStyle='#506672'
    c.fillRect(room.x-room.w/2,room.z-room.d/2,room.w,room.d)
    c.fillStyle=s.open.includes(room.id)?'#142a35':'#67f4ce'
    c.fillRect(room.door.x-.9,room.door.z-.5,1.8,1)
    if(s.looted.includes(room.id)) continue
    c.fillStyle='#67f4ce'
    c.fillRect(room.x-1.7,room.z-.47,3.4,.94)
    c.fillRect(room.x-.47,room.z-1.7,.94,3.4)
  }
}

// The small map shows 52 m and draws eight times each second, so it copies the land from one picture.
let picture,pictured
function copyLand(c,s,scale,x,z) {
  const {width,height}=c.canvas,view=52
  // Whole pixels keep the copy as sharp as a new drawing.
  const left=Math.floor(((level.west??-31)-view/2)*scale)-1,top=Math.floor((-38-view/2)*scale)-1
  const key=[level.id,width,height,s.open,'',s.looted].join()
  if(key!==pictured) {
    pictured=key
    picture??=document.createElement('canvas')
    picture.width=Math.ceil((level.east+view/2)*scale)+2-left
    picture.height=Math.ceil((level.south+view/2)*scale)+2-top
    drawLand(picture.getContext('2d'),s,scale,-left,-top)
  }
  c.setTransform(1,0,0,1,0,0)
  c.drawImage(picture,Math.round(width/2-x*scale)+left,Math.round(height/2-z*scale)+top)
}

export function drawMap(canvas,s,full=false) {
  const c=canvas.getContext('2d'),p=s.player
  const west=level.west??-31
  const w=level.east-west,h=level.south+38
  const scale=full?Math.min(canvas.height/(h+14),canvas.width/(w+14)):canvas.height/52
  const unit=full?canvas.height/scale/(w>h?77:104):1
  const x=full?(level.east+west)/2:Math.round(p.x*scale)/scale,z=full?(level.south-38)/2:Math.round(p.z*scale)/scale
  const dx=canvas.width/2-x*scale,dz=canvas.height/2-z*scale
  if(full) drawLand(c,s,scale,dx,dz)
  else copyLand(c,s,scale,x,z)
  c.setTransform(scale,0,0,scale,dx,dz)
  if(s.stage<2) for(const a of s.cameras) if(!a.broken) {
    c.fillStyle='#ffab4338'
    c.beginPath()
    c.moveTo(a.x,a.z)
    c.arc(a.x,a.z,22,a.yaw-Math.PI/2-.52,a.yaw-Math.PI/2+.52)
    c.fill()
  }
  c.save()
  c.fillStyle='#67f4ce'
  c.strokeStyle='#092726'
  c.lineWidth=.36*unit
  for(const {x,z} of s.pickups) {
    const r=full?1.24*unit:1.95
    c.beginPath()
    c.moveTo(x,z-r)
    c.lineTo(x+r,z)
    c.lineTo(x,z+r)
    c.lineTo(x-r,z)
    c.closePath()
    c.fill()
    c.stroke()
  }
  c.restore()
  function dot(x,z,r,color) {
    c.fillStyle=color
    c.beginPath()
    c.arc(x,z,r,0,Math.PI*2)
    c.fill()
  }
  const colors=['#ff6747','#ffe071','#db98ff']
  for(const [i,g] of s.guards.entries()) if(g.hp) {
    c.strokeStyle=colors[roleIndex(i)]
    c.lineWidth=.52
    c.beginPath()
    c.moveTo(g.x,g.z)
    c.lineTo(g.x+2.45*Math.sin(g.yaw),g.z-2.45*Math.cos(g.yaw))
    c.stroke()
    dot(g.x,g.z,full?.78*unit:1.24,colors[roleIndex(i)])
  }
  function pin(o,i) {
    const ratio=full?1:Math.min(1,21/Math.hypot(o.x-x,o.z-z))
    const u=x+(o.x-x)*ratio,v=z+(o.z-z)*ratio
    dot(u,v,full?2.2*unit:1.85,i===s.stage?'#ffdb85':i<s.stage?'#518678':'#839ca6')
    if(full) {
      c.font='bold '+3.4*unit+'px monospace'
      c.textAlign='center'
      c.textBaseline='middle'
      c.fillStyle='#0b1a24'
      c.fillText(i+1,u,v+.16)
    }
  }
  if(s.broadcast!=null) {
    const o=target(s)
    c.beginPath()
    c.arc(o.x,o.z,o.radius,0,2*Math.PI)
    c.strokeStyle='#ffdb85'
    c.lineWidth=.25
    c.stroke()
  }
  if(full) {
    objectives.forEach(pin)
    if(level.relay) pin(level.relay,1)
  } else pin(target(s),s.stage)
  c.translate(full?p.x:x,full?p.z:z)
  c.rotate(p.yaw)
  c.scale(unit,unit)
  c.fillStyle='#94dbff29'
  c.beginPath()
  c.moveTo(0,0)
  c.arc(0,0,12,-2.35,-.79)
  c.fill()
  c.beginPath()
  c.moveTo(0,-3)
  c.lineTo(2.05,2.23)
  c.lineTo(0,1.36)
  c.lineTo(-2.05,2.23)
  c.closePath()
  c.strokeStyle='#0a1720'
  c.lineWidth=.9
  c.stroke()
  c.fillStyle='white'
  c.fill()
}
