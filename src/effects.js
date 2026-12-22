import * as T from 'three'
import { ground } from './mission.js'

const front=new T.Vector3(0,0,1),along=new T.Vector3(),middle=new T.Vector3()
const facing=new T.Quaternion(),spin=new T.Quaternion()

function painted(draw) {
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=128
  draw(canvas.getContext('2d'))
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  return map
}
function radial(ctx,x,y,r,stops) {
  const fill=ctx.createRadialGradient(x,y,0,x,y,r)
  for(const [at,color] of stops) fill.addColorStop(at,color)
  ctx.fillStyle=fill
  ctx.fillRect(0,0,128,128)
}
export const flakeTexture=()=>painted(ctx=>radial(ctx,64,64,62,[[0,'#fff'],[.35,'#fffc'],[1,'#fff0']]))
// Six uneven spikes. The view turns the sprite for each shot.
export const flashTexture=()=>painted(ctx=>{
  ctx.translate(64,64)
  for(const [i,size] of [62,37,54,41,60,33].entries()) {
    ctx.save()
    ctx.rotate(i*Math.PI/3+.13*(i%2))
    const fill=ctx.createLinearGradient(0,0,size,0)
    fill.addColorStop(0,'#fff')
    fill.addColorStop(.4,'#fffa')
    fill.addColorStop(1,'#fff0')
    ctx.fillStyle=fill
    ctx.beginPath()
    ctx.moveTo(0,-9)
    ctx.quadraticCurveTo(size*.4,-6,size,0)
    ctx.quadraticCurveTo(size*.4,6,0,9)
    ctx.fill()
    ctx.restore()
  }
  ctx.translate(-64,-64)
  radial(ctx,64,64,27,[[0,'#fff'],[.4,'#fffc'],[1,'#fff0']])
})
export const smokeTexture=()=>painted(ctx=>{
  for(let i=0;i<13;i++) {
    const a=i*2.4,r=i?10+i*1.7:0
    radial(ctx,64+Math.cos(a)*r,64+Math.sin(a)*r,31-(i%4)*3,[[0,'#ffffff3c'],[.55,'#ffffff1c'],[1,'#fff0']])
  }
})
const ringTexture=()=>painted(ctx=>radial(ctx,64,64,62,[[0,'#fff6'],[.16,'#fff0'],[.6,'#fff0'],[.8,'#fffc'],[1,'#fff0']]))

// Rain rings on open ground near the player. Each ring moves to a new place when it fades.
export function createSplashes(scene,covered) {
  const size=140,rings=pool(scene,size,new T.PlaneGeometry().rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({toneMapped:false,map:ringTexture(),color:0xcfe4f4,transparent:true,opacity:.9,blending:T.AdditiveBlending,depthWrite:false}))
  const drops=Array.from({length:size},(_,i)=>({x:0,y:-99,z:0,age:i/size,span:0}))
  const matrix=new T.Matrix4(),fade=new T.Color()
  rings.count=size
  return (p,dt)=>{
    for(const [i,drop] of drops.entries()) {
      drop.age+=dt
      if(drop.age>=drop.span) {
        // The square root spreads the rings evenly over the circle.
        const a=Math.random()*6.28,r=1+12*Math.sqrt(Math.random())
        drop.x=p.x+Math.sin(a)*r
        drop.z=p.z+Math.cos(a)*r
        drop.y=covered(drop.x,drop.z)?-99:ground(drop.x,drop.z)+.055
        drop.age=0
        drop.span=.22+Math.random()*.2
      }
      const f=drop.age/drop.span,w=.05+.24*f
      rings.setMatrixAt(i,matrix.makeScale(w,1,w).setPosition(drop.x,drop.y,drop.z))
      rings.setColorAt(i,fade.setScalar(1-f))
    }
    rings.instanceMatrix.needsUpdate=rings.instanceColor.needsUpdate=true
  }
}
const holeTexture=()=>painted(ctx=>{
  radial(ctx,64,64,62,[[0,'#0000'],[.2,'#5d5b56c0'],[.45,'#7b79734c'],[1,'#7b797300']])
  ctx.strokeStyle='#17181a8c'
  for(let i=0;i<9;i++) {
    const a=i*.71+.3*Math.sin(i*5),r=27+17*Math.abs(Math.sin(i*2.7))
    ctx.lineWidth=1.3+i%3
    ctx.beginPath()
    ctx.moveTo(64+Math.cos(a)*12,64+Math.sin(a)*12)
    ctx.lineTo(64+Math.cos(a+.17)*r*.6,64+Math.sin(a+.17)*r*.6)
    ctx.lineTo(64+Math.cos(a)*r,64+Math.sin(a)*r)
    ctx.stroke()
  }
  radial(ctx,64,64,19,[[0,'#050607'],[.62,'#0c0d0ef2'],[1,'#0c0d0e00']])
})
const scorchTexture=()=>painted(ctx=>{
  radial(ctx,64,64,63,[[0,'#07080af0'],[.35,'#0b0c0ec0'],[.7,'#0b0c0e48'],[1,'#0b0c0e00']])
})

// Every pool has a fixed size. The oldest entry is replaced first.
function pool(scene,size,geometry,material) {
  const mesh=new T.InstancedMesh(geometry,material,size)
  mesh.frustumCulled=false
  mesh.count=0
  scene.add(mesh)
  return mesh
}

// Debris reflects off the surface towards the shooter and falls under gravity.
// Snow scatters upwards instead.
export function createEffects(scene) {
  const mesh=pool(scene,64,new T.IcosahedronGeometry(1),new T.MeshBasicMaterial({toneMapped:false}))
  // Colours change the shader, so set one before the first draw.
  mesh.setColorAt(0,new T.Color())
  const particles=Array.from({length:64},()=>({point:new T.Vector3(),velocity:new T.Vector3(),life:0}))
  const piece=new T.Object3D()
  const shades={snow:0xeffaff,metal:0xffb14f,gear:0x45525f,stone:0x8b9194,blast:0xff9a3c}
  let cursor=0

  const flat=map=>new T.MeshBasicMaterial({toneMapped:false,map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3})
  const holes=pool(scene,40,new T.PlaneGeometry(),flat(holeTexture()))
  const scorch=pool(scene,4,new T.PlaneGeometry(),flat(scorchTexture()))
  let hole=0,burn=0
  function mark(target,index,hit,size) {
    piece.position.set(hit.x+hit.normal[0]*.012,hit.y+hit.normal[1]*.012,hit.z+hit.normal[2]*.012)
    facing.setFromUnitVectors(front,along.fromArray(hit.normal))
    piece.quaternion.copy(facing).multiply(spin.setFromAxisAngle(front,Math.random()*6.28))
    piece.scale.setScalar(size)
    piece.updateMatrix()
    target.setMatrixAt(index%target.instanceMatrix.count,piece.matrix)
    target.count=Math.min(index+1,target.instanceMatrix.count)
    target.instanceMatrix.needsUpdate=true
  }

  const smoke=smokeTexture()
  const puffs=Array.from({length:12},()=>{
    const sprite=new T.Sprite(new T.SpriteMaterial({toneMapped:false,map:smoke,transparent:true,depthWrite:false}))
    sprite.visible=false
    scene.add(sprite)
    return {sprite,velocity:new T.Vector3(),age:0,span:1}
  })
  let puff=0
  function cloud(hit,color,size,span,alpha,spread=0) {
    const p=puffs[puff++%puffs.length]
    const normal=hit.normal??[-hit.dx,-hit.dy,-hit.dz]
    p.sprite.position.set(hit.x+normal[0]*.08+(Math.random()-.5)*spread,hit.y+normal[1]*.08+Math.random()*spread*.6,hit.z+normal[2]*.08+(Math.random()-.5)*spread)
    p.velocity.fromArray(normal).multiplyScalar(.7)
    p.velocity.y+=.3+spread*.4
    p.sprite.material.color.set(color)
    p.sprite.material.rotation=Math.random()*6.28
    Object.assign(p,{age:0,span,size,alpha})
  }

  function impact(hit) {
    const {material}=hit,blast=material==='blast'
    const snow=material==='snow',metal=material==='metal',gear=material==='gear'
    const color=new T.Color(shades[material])
    for(let i=0;i<(gear?6:blast?34:14);i++) {
      const p=particles[cursor++%particles.length]
      const speed=blast?8:metal?4.4:gear?1.6:2.6
      p.point.set(hit.x-hit.dx*.09,hit.y-hit.dy*.09,hit.z-hit.dz*.09)
      p.velocity.set(Math.random()-.5-hit.dx*.43,Math.random()+(snow?.45:0),Math.random()-.5-hit.dz*.43).multiplyScalar(speed)
      p.life=.22+Math.random()*(blast?.5:.24)
      p.size=(gear?.018:metal?.024:snow?.04:.027)*(.5+Math.random())
      p.color=color
    }
    if(blast) {
      for(let i=0;i<6;i++) cloud(hit,i%2?0x3d3b39:0x6a645c,2.6+Math.random()*1.6,1.5+Math.random()*.7,.62,2.2)
      mark(scorch,burn++,{...hit,y:ground(hit.x,hit.z),normal:[0,1,0]},4.6)
      return
    }
    if(gear) return
    cloud(hit,snow?0xe7f1f8:metal?0x767b80:0xa8a49c,snow?.7:metal?.32:.55,snow?.6:.5,metal?.3:.52)
    if(!snow && hit.normal) mark(holes,hole++,hit,metal?.1:.19)
  }

  const streaks=pool(scene,12,new T.CylinderGeometry(.5,.5,1,5,1,true).rotateX(Math.PI/2),
    new T.MeshBasicMaterial({toneMapped:false,color:0xffd9a0,transparent:true,opacity:.72,blending:T.AdditiveBlending,depthWrite:false}))
  const shots=[]
  // A bright segment travels along the path of the shot.
  function tracer(from,to,width=.02) {
    if(shots.length===12) shots.shift()
    shots.push({from:from.clone(),to:to.clone(),width,age:0,span:Math.max(.045,Math.min(.13,from.distanceTo(to)/420))})
  }

  function animate(dt) {
    let count=0
    for(const p of particles) {
      if((p.life-=dt)<=0) continue
      p.point.addScaledVector(p.velocity,dt)
      p.point.y-=4.905*dt*dt
      p.velocity.y-=9.81*dt
      if(p.point.y<ground(p.point.x,p.point.z)) {p.life=0;continue}
      piece.position.copy(p.point)
      piece.quaternion.identity()
      piece.scale.setScalar(p.size*Math.min(1,p.life*6))
      piece.updateMatrix()
      mesh.setMatrixAt(count,piece.matrix)
      mesh.setColorAt(count++,p.color)
    }
    mesh.count=count
    if(count) mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true

    for(const p of puffs) {
      const f=(p.age+=dt)/p.span
      p.sprite.visible=f<1 && !!p.size
      if(!p.sprite.visible) continue
      p.velocity.multiplyScalar(Math.exp(-dt*2.6))
      p.sprite.position.addScaledVector(p.velocity,dt)
      p.sprite.scale.setScalar(p.size*(.3+.7*Math.sqrt(f)))
      p.sprite.material.opacity=p.alpha*(1-f)**1.5
    }

    let live=0
    for(let i=shots.length-1;i>=0;i--) {
      const shot=shots[i],f=shot.age/shot.span
      shot.age+=dt
      if(f>=1) {shots.splice(i,1);continue}
      along.subVectors(shot.to,shot.from)
      const distance=along.length()
      const tail=Math.max(0,f-.05)*distance,head=Math.min(distance,tail+Math.min(9,distance*.6))
      along.divideScalar(distance)
      piece.position.copy(middle.copy(shot.from).addScaledVector(along,(tail+head)/2))
      piece.quaternion.setFromUnitVectors(front,along)
      piece.scale.set(shot.width,shot.width,head-tail)
      piece.updateMatrix()
      streaks.setMatrixAt(live++,piece.matrix)
    }
    streaks.count=live
    if(live) streaks.instanceMatrix.needsUpdate=true
  }
  return {impact,tracer,animate}
}
