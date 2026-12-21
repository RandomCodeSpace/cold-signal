import { target, level, blocks, cabins, objectives } from './mission.js'

// Both maps are north-up. Canvas units below are metres in the mission's XZ plane.
export function drawMap(canvas,s,full=false) {
  const c=canvas.getContext('2d'),p=s.player
  const scale=canvas.height/(full?96:52)
  const x=full?0:p.x,z=full?5:p.z
  c.setTransform(scale,0,0,scale,canvas.width/2-x*scale,canvas.height/2-z*scale)
  c.fillStyle='#0f202a'
  c.fillRect(x-55,z-55,110,110)
  c.fillStyle='#1c3340'
  c.fillRect(-31,-38,62,87)
  c.fillStyle='#829fac22'
  for(let i=-40;i<=50;i+=10) {
    c.fillRect(i,-45,.13,100)
    c.fillRect(-42,i,84,.13)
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
    const w=Math.max(b.w,.65),d=Math.max(b.d,.65)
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
  if(!s.stage) for(const a of s.cameras) if(!a.broken) {
    c.fillStyle='#ffab4338'
    c.beginPath()
    c.moveTo(a.x,a.z)
    c.arc(a.x,a.z,22,a.yaw-Math.PI/2-.52,a.yaw-Math.PI/2+.52)
    c.fill()
  }
  function dot(x,z,r,color) {
    c.fillStyle=color
    c.beginPath()
    c.arc(x,z,r,0,Math.PI*2)
    c.fill()
  }
  for(const g of s.guards) if(g.hp) {
    c.strokeStyle='#ff7054'
    c.lineWidth=.52
    c.beginPath()
    c.moveTo(g.x,g.z)
    c.lineTo(g.x+2.45*Math.sin(g.yaw),g.z-2.45*Math.cos(g.yaw))
    c.stroke()
    dot(g.x,g.z,full?.84:1.24,'#ff6747')
  }
  function pin(o,i) {
    const ratio=full?1:Math.min(1,21/Math.hypot(o.x-x,o.z-z))
    const u=x+(o.x-x)*ratio,v=z+(o.z-z)*ratio
    dot(u,v,full?2.2:1.85,i===s.stage?'#ffdb85':i<s.stage?'#518678':'#839ca6')
    if(full) {
      c.font='bold 3.4px monospace'
      c.textAlign='center'
      c.textBaseline='middle'
      c.fillStyle='#0b1a24'
      c.fillText(i+1,u,v+.16)
    }
  }
  if(full) {
    objectives.forEach(pin)
    if(level.relay) pin(level.relay,0)
  } else pin(target(s),s.stage)
  c.translate(p.x,p.z)
  c.rotate(p.yaw)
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
