import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { installModels } from './models.js'
import { kestrel, blackwing } from './levels.js'
import { blocks, cabins, ground, rocks, level, objectives } from './mission.js'

const steel=0x374755, black=0x162027, paint=0xc24729, white=0xa5b2b9
const up=new T.Vector3(0,1,0)
const matte=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
const cube=new T.BoxGeometry(), rod=new T.CylinderGeometry(1,1,1,8)
const rock=new T.DodecahedronGeometry(1)
export function group(parent,x=0,y=0,z=0) {
  const g=new T.Group()
  parent.add(g)
  g.position.set(x,y,z)
  return g
}
function mesh(parent,geometry,material,x=0,y=0,z=0) {
  const m=new T.Mesh(geometry,material)
  parent.add(m)
  m.position.set(x,y,z)
  return m
}
// Bake rigid parts together, keeping local transforms only for moving groups.
export function batch(parent) {
  const parts=[]
  function shape(geometry,color,x,y,z,w,h,d,rot) {
    const part=geometry.index?geometry.toNonIndexed():geometry.clone()
    part.deleteAttribute('uv')
    part.scale(w,h,d)
    if (rot) part.applyQuaternion(rot)
    part.translate(x,y,z)
    const rgb=new T.Color(color), colors=new Float32Array(part.attributes.position.count*3)
    for(let i=0;i<colors.length;i+=3) rgb.toArray(colors,i)
    part.setAttribute('color',new T.BufferAttribute(colors,3))
    parts.push(part)
  }
  function beam(color,x,y,z,a,b,c,r) {
    const v=new T.Vector3(a-x,b-y,c-z)
    shape(rod,color,(x+a)/2,(y+b)/2,(z+c)/2,r,v.length(),r,new T.Quaternion().setFromUnitVectors(up,v.normalize()))
  }
  function finish(map,metres=4) {
    if(!parts.length) return null
    const geometry=mergeGeometries(parts)
    if(map) project(geometry,metres)
    const model=mesh(parent,geometry,map?new T.MeshLambertMaterial({map,vertexColors:true}):matte)
    model.castShadow=model.receiveShadow=true
    parts.length=0
    return model
  }
  return {box:shape.bind(null,cube),stone:shape.bind(null,rock),beam,shape,finish}
}
function texture(size,draw,height=size) {
  const canvas=document.createElement('canvas')
  canvas.width=size
  canvas.height=height
  draw(canvas.getContext('2d'),size)
  const t=new T.CanvasTexture(canvas)
  t.colorSpace=T.SRGBColorSpace
  return t
}
function sign(scene,text,x,y,z,w,h,bg='#14212c',fg='#f4f3df') {
  const map=texture(256,ctx=>{
    ctx.fillStyle=bg
    ctx.fillRect(0,0,256,256)
    ctx.fillStyle=fg
    ctx.font='bold '+Math.min(86,168*h/w)+'px sans-serif'
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.fillText(text,128,128*h/w,231)
  },Math.round(256*h/w))
  map.anisotropy=4
  return mesh(scene,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}),x,y,z)
}
const flare=texture(128,ctx=>{
  const gradient=ctx.createRadialGradient(64,64,0,64,64,64)
  for (const [at,alpha] of [[0,1],[.08,.86],[.2,.32],[.6,.09],[1,0]]) gradient.addColorStop(at,'rgba(255,255,255,'+alpha+')')
  ctx.fillStyle=gradient
  ctx.fillRect(0,0,128,128)
})
export function glow(parent,x,y,z,color,size) {
  const sprite=new T.Sprite(new T.SpriteMaterial({map:flare,color,blending:T.AdditiveBlending,depthWrite:false,fog:false}))
  parent.add(sprite)
  sprite.position.set(x,y,z)
  sprite.scale.setScalar(size)
  return sprite
}

// Project in world metres so adjacent wall sections share the same texture scale.
export function project(geo,metres) {
  const {position:p,normal:n}=geo.attributes
  const uv=new T.BufferAttribute(new Float32Array(p.count*2),2)
  for(let i=0;i<p.count;i++) {
    const top=Math.abs(n.getY(i))>.65
    const u=!top && Math.abs(n.getX(i))>Math.abs(n.getZ(i))?p.getZ(i):p.getX(i)
    uv.setXY(i,u/metres,(top?-p.getZ(i):p.getY(i))/metres)
  }
  geo.setAttribute('uv',uv)
}

function groundShading(wide,deep,cx,cz) {
  const shading=texture(1024,(ctx,size)=>{
    ctx.fillStyle='#fff'
    ctx.fillRect(0,0,size,size)
    ctx.translate(size/2,size/2)
    ctx.scale(size/wide,size/deep)
    ctx.translate(-cx,-cz)
    // Bake contact shadows in terrain coordinates once, including the outer fence.
    for(const {kind,x,z,w,d} of blocks) {
      if(kind==='pole') continue
      const spread=kind==='fence'?.4:kind==='building'?2.6:1.3
      for(let i=9;i>=0;i--) {
        const r=spread*i/9
        ctx.fillStyle=kind==='fence'?'#0001':'#0002'
        ctx.beginPath()
        ctx.roundRect(x-w/2-r,z-d/2-r,w+2*r,d+2*r,kind==='rock'?Math.min(w,d)*.38+r:r)
        ctx.fill()
      }
    }
    if(level!==kestrel) return
    // Paired wheel tracks turn through the gate into the service yard.
    for(const offset of [-.91,.91]) {
      ctx.beginPath()
      ctx.moveTo(-28,26+offset)
      ctx.bezierCurveTo(-7,26+offset,offset,30,offset,17)
      ctx.bezierCurveTo(offset,3,offset,5+offset,20,5+offset)
      for (const [width,shade] of [[.74,'#0002'],[.4,'#0004'],[.33,'#0005']]) {
        ctx.lineWidth=width
        ctx.strokeStyle=shade
        if(width<.4) ctx.setLineDash([.13,.14])
        ctx.stroke()
      }
      ctx.setLineDash([])
    }
  })
  shading.colorSpace=T.NoColorSpace
  return shading
}

function terrain(scene,rng,map,branches) {
  const wide=level.east+111,deep=level.south+118,cx=(level.east-31)/2,cz=(level.south-38)/2
  const geo=new T.PlaneGeometry(wide,deep,wide,deep).rotateX(-Math.PI/2).translate(cx,0,cz)
  const pos=geo.attributes.position, colors=[]
  for(let i=0;i<pos.count;i++) {
    const x=pos.getX(i),z=pos.getZ(i)
    const rough=Math.min(8,Math.max(0,x-level.east,-x-31,z-level.south,-z-38))
    const ripple=level!==kestrel && (level!==blackwing || z<22)?0:Math.sin(x*1.2+z*.6)*.035+Math.cos(z*1.8-x*.61)*.03
    pos.setY(i,ground(x,z)+rough*(Math.sin(x*.2+z*.1)*.24+rng()*.13)+ripple)
    const road=level===blackwing?x>29 || Math.abs(x)<7:
      level!==kestrel?false:z>50?Math.abs(x-3*Math.sin(z*.09))<2.9:Math.min(Math.abs(x),Math.abs(z-5),Math.abs(z+12))<3 && z<25 && z> -25 && Math.abs(x)<25
    const shade=road?.58+rng()*.17:.81+rng()*.13
    const ice=level===kestrel && z>=98 && z<=108
    colors.push(shade*(ice?.35:.84),shade*(ice?.62:.92),shade*(ice?.73:1))
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.computeVertexNormals()
  map.repeat.set(wide/5,deep/5)
  const material=new T.MeshLambertMaterial({map,aoMap:groundShading(wide,deep,cx,cz),emissive:level===blackwing?0x151f31:0x434c56,vertexColors:true})
  if(level.id===3) {
    material.color.set(0x687782)
    material.emissive.set(0x111c24)
  }
  if(level.id===5) {
    material.color.set(0xe5a561)
    material.emissive.set(0x62321a)
  }
  mesh(scene,geo,material).receiveShadow=true
  if(level.id===5 || level.id===3) return
  // Each crossed pair shares one of three silhouettes in the same texture.
  const trees=[]
  function spruce(x,z,h) {
    const y=ground(x,z)-.75
    const rotation=rng()*Math.PI,variant=Math.floor(rng()*3)
    for (let j=0;j<2;j++) {
      const tree=new T.PlaneGeometry(h*(.4+rng()*.14),h)
      const uv=tree.attributes.uv
      for(let k=0;k<uv.count;k++) uv.setX(k,(variant+.025+uv.getX(k)*.95)/3)
      trees.push(tree.rotateY(rotation+j*Math.PI/2).translate(x,y+h/2,z))
    }
  }
  for(let i=0;i<(level===blackwing?850:1900);i++) {
    const x=(rng()-.5)*wide+cx,z=(rng()-.5)*deep+cz
    if(x>-32 && x<level.east+1 && z>-39 && z<level.south+1) continue
    spruce(x,z,6+rng()*14)
  }
  for(const block of blocks) if(block.kind==='pine') spruce(block.x,block.z,10+rng()*8)
  const forest=mesh(scene,mergeGeometries(trees),new T.MeshBasicMaterial({map:branches,color:level===blackwing?0x344361:0x93a3ad,side:T.DoubleSide,alphaTest:.34}))
  forest.castShadow=true
}

function gravel(stone,rng,{x,z,w,d}) {
  for(let i=0;i<26;i++) {
    const a=rng()*Math.PI*2,r=.08+rng()**3*.53
    const u=x+Math.cos(a)*w*.52,v=z+Math.sin(a)*d*.53
    stone.stone(0xabb2b8,u,ground(u,v),v,r,r*.78,r*1.2)
  }
}

function tower(batch,x,y,z,height) {
  batch.box(steel,x,y+height/2,z,.21,height,.21)
  for(let i=0;i<height;i+=3) {
    const r=1.3-i/height, next=1.3-(i+3)/height
    const color=i%6?0x677583:paint
    for(const side of [-1,1]) {
      for(const dir of [-1,1]) {
        batch.beam(color,x+r*side,y+i,z+r*dir,x+next*side,y+i+3,z+next*dir,.085)
        batch.beam(color,x+r*side,y+i,z+r*dir,x-next*side,y+i+3,z+next*dir,.046)
        batch.beam(color,x+r*side,y+i,z+r*dir,x+next*side,y+i+3,z-next*dir,.046)
      }
      batch.box(color,x,y+i,z+r*side,r*2,.1,.1)
      batch.box(color,x+r*side,y+i,z,.1,.1,r*2)
    }
  }
  for(const side of [-1,1]) {
    batch.beam(steel,x,y+height-2,z,x+side*1.06,y+height-2,z,.06)
    batch.box(white,x+side*1.06,y+height-2,z,.21,2.14,.36)
  }
  batch.box(steel,x,y+height,z,1.3,.3,1.3)
  batch.beam(white,x,y+height,z,x,y+height+1.5,z,.06)
}
function radar(scene) {
  const pivot=group(scene,-11,6.8,-18)
  const dish=group(pivot)
  dish.rotation.x=-.92
  const b=batch(dish)
  const bowl=new T.LatheGeometry(Array.from({length:9},(_,i)=>new T.Vector2(i*.61,i*i*.025)),36)
  b.shape(bowl,0x778a94,0,0,0,1,1,1)
  for(let i=0;i<24;i++) {
    const x=4.88*Math.sin(i*Math.PI/12),z=4.88*Math.cos(i*Math.PI/12)
    b.beam(steel,0,-.7,0,x,1.6,z,.073)
    b.beam(white,x,1.6,z,4.88*Math.sin((i+1)*Math.PI/12),1.6,4.88*Math.cos((i+1)*Math.PI/12),.07)
    if (i%6===0) b.beam(steel,x,1.6,z,0,4.8,0,.085)
  }
  b.box(black,0,4.8,0,.65,1,.65)
  b.finish()
  return pivot
}

function pickupView(scene,field) {
  const labels={},items=group(scene)
  let shown
  function label(name) {
    if(!labels[name]) {
      const map=texture(256,ctx=>{
        ctx.fillStyle='#09211fee'
        ctx.fillRect(0,0,256,66)
        ctx.fillStyle='#76ffda'
        ctx.fillRect(0,0,7,66)
        ctx.font='bold 43px monospace'
        ctx.textAlign='center'
        ctx.fillText(name.toUpperCase(),128,48)
        ctx.beginPath()
        ctx.moveTo(109,66)
        ctx.lineTo(147,66)
        ctx.lineTo(128,85)
        ctx.fill()
      },88)
      labels[name]=new T.SpriteMaterial({map,depthWrite:false,fog:false})
    }
    return new T.Sprite(labels[name])
  }
  return ({pickups,player},scope)=>{
    // The list changes only on a kill, a pickup or a checkpoint restore.
    if(shown!==pickups) {
      shown=pickups
      items.clear()
      for(const {x,z,item,dropped} of pickups) {
        const node=group(items,x,ground(x,z)+.045,z)
        node.add(label(item))
        // Fallen guards already have a weapon in their hands.
        if(!dropped) {
          const model=field[item].clone()
          if(item==='medkit') model.rotation.y=-level.spawn.yaw
          node.add(model)
        }
      }
    }
    for(const node of items.children) {
      const d=Math.hypot(player.x-node.position.x,player.z-node.position.z)
      node.visible=d<30
      const tag=node.children[0]
      tag.visible=!scope && d>1.4 && d<15
      if(!tag.visible) continue
      const w=Math.min(2.5,d*.2)
      tag.scale.set(w,w*88/256,1)
      tag.position.y=.72+w*.17
    }
  }
}

function supplyRoom(scene,{x,z,w,d,h,door,cache},b,metal,glass,supplies) {
  const teal=0x52ffd7
  b.box(steel,x,.025,z,w,.05,d)
  b.box(black,door.x,(h+2.45)/2,door.z,1.86,h-2.45,.28)
  for(const side of [-1,1]) b.box(steel,door.x+side*.93,1.24,door.z,.12,2.48,.46)
  b.box(black,door.x,2.49,door.z,2.1,.16,.58)
  glass.box(teal,door.x,2.48,door.z+.3,1.75,.065,.03)
  const shutter=group(scene,door.x,0,door.z)
  const frame=batch(shutter)
  frame.box(0x53616a,0,1.23,0,1.8,2.46,.18)
  for(let i=1;i<12;i++) frame.box(steel,0,.2*i,0,1.8,.025,.235)
  frame.box(black,0,1.42,.12,1.25,.62,.04)
  frame.finish().castShadow=false
  sign(shutter,'+ SUPPLY',0,1.42,.15,1.21,.42,'#103732','#8affdc')

  // The shutter slides inside the wall. The case remains after collection.
  metal.box(0x747f84,x,.41,cache.z,2.6,.82,1)
  b.box(black,x,.84,cache.z,2.68,.09,1.04)
  b.box(steel,x,1.3,cache.z-.46,2.64,.94,.13)
  for(let i=0;i<6;i++) b.box(black,x,.99+i*.13,cache.z-.385,2.48,.022,.04)
  glass.box(0xffe6bd,x,h-.16,z,2.7,.1,.36)
  sign(scene,'FIELD SUPPLIES',x,2.19,z-d/2+.15,2.53,.48)
  const stock=group(scene,x,.9,cache.z)
  stock.add(supplies.clone())
  glow(stock,0,-.2,.54,teal,.72).material.opacity=.45
  return {shutter,stock}
}

function river(scene,b,glass,{Kite,Rotor,Fan}) {
  // The deck and ice below share the same heights as movement and ballistics.
  for(let i=0;i<60;i++) b.box(i%3?0x725947:0x524437,0,-.035,91.2+i*.4,5.4,.22,.39)
  for(const side of [-1,1]) {
    const x=2.54*side
    for(let i=0;i<=8;i++) {
      const z=91.5+i*2.875
      b.box(steel,x,-1,z,.19,4.4,.2)
      if(i<8) b.beam(steel,x,.14,z,x,-2.85,z+2.875,.12)
      if(i%4===0) {
        glass.box(0xffb044,x,1.31,z,.13,.22,.13)
        glow(scene,x,1.36,z,0xff8424,2.5)
      }
    }
    for(const y of [.5,1.1]) b.box(paint,x,y,103,.12,.1,23.3)
    for(const z of [169,179]) {
      const a=3+side*4.25,y=ground(a,z)
      b.box(steel,a,y+.24,z,.15,.64,.15)
      glow(scene,a,y+.62,z,0xff4f20,3)
    }
  }
  // A departing utility helicopter marks the drop site.
  const heli=group(scene)
  heli.add(Kite,Rotor,Fan)
  Rotor.position.y=1.67
  Fan.position.set(.21,1.42,7)
  for(const side of [-1,1]) glow(heli,side*1.32,.5,.7,side>0?0x20ffc0:0xff3810,.82)
  return t=>{
    heli.visible=t<15
    heli.position.set(-1-t*2.9,14.15+Math.min(t,7)*1.8,157-t*4.5-.39*t*t)
    heli.rotation.set(-.08,.94-.08*Math.min(7,t),.08*Math.cos(t))
    Rotor.rotation.y=t*33
    Fan.rotation.x=t*49
  }
}

function freight(scene,b,glass,metal,truck) {
  const colors=[0xd94d29,0x416788,0x82989c,0xc99551]
  for(const [i,[x,z,w,d,h]] of level.containers.entries()) {
    for(let layer=0;layer<h/2.8;layer++) {
      const color=colors[(i+layer)%4],y=layer*2.8+1.4
      metal.box(color,x,y,z,w,2.78,d)
      for(const dy of [-1.28,1.28]) b.box(steel,x,y+dy,z,w+.08,.15,d+.08)
      for(const side of [-1,1]) {
        for(let a=-5;a<=5;a++) {
          const offset=a*.081
          b.box(steel,x+(w>d?offset*w:side*1.5),y,z+(w>d?side*1.5:offset*d),.092,2.5,.092)
        }
        b.box(white,x+w/2+.04,y,z+side*.72,.08,2.4,.07)
      }
      if(w>d && !layer) sign(scene,'BW  /  '+(210+i),x+w/2+.06,y+.4,z,1.63,.42).rotation.y=Math.PI/2
    }
  }
  // Service truck with an open tailgate and a ramp into the cargo lane.
  truck.position.set(74.5,0,7)
  truck.castShadow=truck.receiveShadow=true
  scene.add(truck)
  for(let i=0;i<23;i++) {
    const x=69.05+i*.133
    b.box(steel,x,ground(x,7)-.05,7,.14,.16,2.93)
  }
  for(const side of [-1,1]) {
    const z=7+1.26*side
    for(const x of [72.22,74,75.97]) {
      glass.box(0xff6334,x,3.305,z,.42,.073,.025)
      glow(scene,x,3.305,z-side*.08,0xff3821,1.46)
    }
    for(let x=32;x<69;x+=2.5) b.box(0xffc865,x,.045,7+side*2.3,1.8,.04,.15)
  }
  const light=new T.PointLight(0xff471b,6,5)
  light.position.set(73.6,3.2,7)
  scene.add(light)
  for(const [x,z] of [[62,10],[47,-14],[37,10],[74,-23]]) {
    b.beam(steel,x,0,z,x,8.4,z,.13)
    b.box(black,x,8.32,z,1.9,.62,.45)
    glass.box(0xfff1c2,x,8.28,z,1.78,.49,.51)
    glow(scene,x+.4,8.27,z,0xffb260,6.3)
  }
  const flood=new T.PointLight(0xffb865,130,27)
  flood.position.set(53,7,1)
  scene.add(flood)
  sign(scene,'DISPATCH  /  04',48,2.33,-15.45,6,1.12,'#95341b')
}

function airbase(scene,b,glass,cement,rng) {
  const {box,beam}=b
  const surface=texture(512,ctx=>{
    ctx.fillStyle='#343c49'
    ctx.fillRect(0,0,512,2048)
    for(let x=0;x<512;x+=128) for(let z=0;z<2048;z+=128) {
      ctx.fillStyle='rgba(212,222,232,'+rng()*.09+')'
      ctx.fillRect(x,z,126,126)
    }
    ctx.fillStyle='#e1e1cf'
    for(let j=30;j<1570;j+=160) ctx.fillRect(250,j,12,99)
    for(const x of [15,490]) ctx.fillRect(x,5,6,2038)
    for(let j=0;j<12;j++) ctx.fillRect(52+j*35,1860,22,133)
    ctx.font='bold 154px sans-serif'
    ctx.textAlign='center'
    ctx.fillText('36',256,1790)
    ctx.fillStyle='#f7b240'
    for(const x of [45,463]) ctx.fillRect(x,0,4,2048)
    for(let i=0;i<28000;i++) {
      ctx.fillStyle=i%2?'#ffffff10':'#060c1550'
      ctx.fillRect(rng()*512,rng()*2048,1+rng()*3,1+rng()*4)
    }
    ctx.fillStyle='#0d101720'
    for(let i=0;i<180;i++) ctx.fillRect((i%2?174:317)+rng()*24,rng()*2010,1+rng()*3,40+rng()*210)
  },2048)
  surface.anisotropy=8
  const runway=mesh(scene,new T.PlaneGeometry(14,60),new T.MeshLambertMaterial({map:surface}),0,.04,-8)
  runway.rotation.x=-Math.PI/2
  runway.receiveShadow=true
  const lamps=group(scene),bulbs=batch(lamps)
  for(const side of [-1,1]) {
    for(let z=-37;z<21;z+=3.6) {
      box(steel,side*6.78,.13,z,.19,.2,.19)
      bulbs.box(0x96eeff,side*6.78,.28,z,.16,.16,.16)
      glow(lamps,side*6.78,.33,z,0x26bfff,1.85)
    }
  }
  bulbs.finish().material=new T.MeshBasicMaterial({vertexColors:true})
  const shade=texture(128,ctx=>{
    const gradient=ctx.createRadialGradient(64,64,1,64,64,64)
    gradient.addColorStop(0,'#02050acd')
    gradient.addColorStop(.6,'#02050a84')
    gradient.addColorStop(1,'#02050a00')
    ctx.fillStyle=gradient
    ctx.fillRect(0,0,128,128)
  })
  const umbra=new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false})
  for(const [x,z] of level.hangars) {
    mesh(scene,new T.PlaneGeometry(5.7,14),umbra,x,.085,z).rotation.x=-Math.PI/2
    mesh(scene,new T.PlaneGeometry(11,4.4),umbra,x,.086,z-1.25).rotation.x=-Math.PI/2
    sign(scene,x<0?'02':'01',x-2.3,2.3,z-7.82,3.72,2.69,'#263544','#b3c2c7')
    for(const j of [-4,0,4]) {
      for(const side of [-1,1]) {
        glass.box(0xffe3ae,x+4*side,4.33,z+j,2.7,.05,.17)
        glow(scene,x+4*side,4.22,z+j,0xffca79,2.25).material.opacity=.38
      }
    }
    cement.box(0x747985,x,-.02,z,16,.16,16)
    for(const side of [-1,1]) {
      const a=x+side*5.55
      box(0xffac24,a,.067,z,.09,.01,15.6)
      for(let i=0;i<5;i++) box(0xf1eee0,a+side*.49,.07,z-6+i*3,.86,.02,.1)
      sign(scene,x<0?'02':'01',x+side*6.8,2.58,z+8.21,1.82,1.58,'#ac3819')
      glow(scene,x+side*4.1,5.62,z+8.3,0xffac51,3.1)
    }
    for(let i=-2;i<=2;i++) box(0xd9ac56,x,.071,z+i*3,.12,.02,1.64)
  }
  sign(scene,'FLIGHT DATA',-21,1.32,-15.79,.91,.5,'#16424b','#70ffdd')
  sign(scene,'GRID',-12,1.62,16.76,.95,.6,'#aa391d')
  box(black,-12,1.13,16.72,1.04,.52,.15)
  for(let i=-1;i<=1;i++) glass.box(0xff9833,-12+i*.3,1.14,16.8,.16,.27,.06)

  // The command bunker has a concrete lid and a ramp below apron level.
  cement.box(0x707c87,21,.03,-2,10.4,1.14,8.4)
  cement.box(0x83898c,21,-3.04,-2,10,.18,8)
  sign(scene,'COMMAND   /   B2',21,.04,2.22,3.5,.68,'#13364b','#87eeff')
  sign(scene,'TARGETS',21,-1.68,-5.12,.91,.5,'#16424b','#70ffdd')
  for(const x of [19,23]) {
    beam(0x60caff,x,-2.64,2,x,.36,10,.066)
    for(let j=0;j<5;j++) {
      const z=2.5+j*1.78,y=ground(21,z)+.38
      glass.box(0x77e4ff,x+(x===19?.21:-.21),y,z,.04,.12,.64)
      glow(scene,x+(x===19?.27:-.27),y,z,0x49bcff,1.1)
    }
    for(const z of [-4,-1,1]) glass.box(0xffd296,x,-.61,z,2,.11,.16)
  }
  for(const side of [-1,1]) {
    for(let i=0;i<3;i++) {
      beam(steel,21+side*(3+.2*i),-.72,-5.8,21+side*(3+.2*i),-.72,1.85,.08)
      const x=21+side*(1.6+i*1.06)
      box(black,x,-1.87,-5.69,.94,2.24,.24)
      for(let j=0;j<9;j++) {
        box(steel,x,-2.79+j*.23,-5.54,.85,.14,.08)
        glass.box(j%3?0x5fffd7:0xff7342,x+.3,-2.79+j*.23,-5.48,.12,.055,.03)
      }
    }
  }
  return lamps
}

export async function scenery(scene) {
  const first=level===kestrel,second=level===blackwing
  const models=new GLTFLoader()
  const [props,contact]=await Promise.all([
    models.loadAsync('./assets/field.glb'),level.id===4 && models.loadAsync('./assets/aurel.glb'),
    installModels(scene,path=>models.loadAsync(path))
  ])
  const field=Object.fromEntries(props.scene.children.map(part=>[part.name,part]))
  if(contact) field.Aurel=contact.scene
  let seed=second?4517:1238
  const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const loader=new T.TextureLoader()
  const [skyMap,trees,powder,granite,concrete,siding]=await Promise.all(
    ['ridge','spruce','snow','granite','concrete','siding'].map(async name=>{
      const map=await loader.loadAsync('./assets/'+name+'.webp')
      map.colorSpace=T.SRGBColorSpace
      if(name!=='ridge' && name!=='spruce') {
        map.wrapS=map.wrapT=T.MirroredRepeatWrapping
        map.anisotropy=4
      }
      return map
    }))
  const wear=texture(512,ctx=>{
    ctx.fillStyle='#fff'
    ctx.fillRect(0,0,512,512)
    ctx.globalAlpha=.36
    ctx.drawImage(concrete.image,0,0,512,512)
    ctx.globalAlpha=.15
    ctx.drawImage(granite.image,0,0,512,512)
  })
  wear.wrapS=wear.wrapT=T.MirroredRepeatWrapping
  wear.anisotropy=4
  for(const part of props.scene.children) {
    project(part.geometry,1.27)
    part.material.map=wear
    part.material.color.setScalar(2.13)
  }
  skyMap.wrapS=T.MirroredRepeatWrapping
  skyMap.repeat.set(-2,1)
  skyMap.offset.x=second?.82:.55
  const dome=new T.CylinderGeometry(156,156,460,96,4,true)
  const uv=dome.attributes.uv
  for(let i=0;i<uv.count;i++) uv.setY(i,.5+(uv.getY(i)-.5)*460/168)
  const sky=mesh(scene,dome,
    new T.MeshBasicMaterial({map:skyMap,side:T.BackSide,fog:false}))
  scene.background=new T.Color(0x5f758c)
  scene.fog=new T.FogExp2(0x94aabc,.0118)
  const ambient=new T.HemisphereLight(0xc9e0fc,0x97afc7,second?.96:1.95)
  scene.add(ambient)
  const sun=new T.DirectionalLight(0xfff0df,1.69)
  sun.position.set(35,44,-26)
  if(second) {
    sky.material.color.set(0x425885)
    scene.fog.color.set(0x263755)
    sun.position.set(-36,42,-42)
    sun.color.set(0x93beff)
    sun.intensity=1.3
    const moon=mesh(sky,new T.SphereGeometry(3,24,16),new T.MeshBasicMaterial({color:0xe0faff,fog:false}),-112,31,-38)
    glow(moon,0,0,0,0x91beff,52)
  }
  // Sky tint, haze, sun and reflected light at each hour.
  const weather={
    3:[0x64819a,0x537183,.017,0xb1d3f6,.85,1.32],
    4:[0xffe6ba,0xc6b1a2,.011,0xffcb91,2.2,1.75],
    5:[0xf8c594,0xe4ad78,.013,0xffe2b6,2.5,1.85],
    6:[0x112632,0x142936,.014,0x8dcaff,.5,1.6],
    7:[0xffad78,0x9c796c,.009,0xffb671,2.1,1.75],
    8:[0x859fc4,0x92a8c1,.021,0xaecfff,1.1,1.75]
  }[level.id]
  if(weather) {
    const [tint,haze,density,direct,power,fill]=weather
    sky.material.color.set(tint)
    scene.fog.color.set(haze)
    scene.background.set(haze)
    scene.fog.density=density
    sun.color.set(direct)
    sun.intensity=power
    ambient.intensity=fill
  }
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-84,right:84,bottom:-104,top:104,near:.5,far:335})
  sun.shadow.mapSize.set(1536,1536)
  sun.shadow.bias=-.00035
  sun.shadow.normalBias=.045
  if(second) sun.target.position.x=25
  else if(first) sun.target.position.z=70
  else sun.target.position.set((level.east-31)/2,0,(level.south-38)/2)
  sun.position.multiplyScalar(2.6).add(sun.target.position)
  scene.add(sun,sun.target)
  const ice=batch(scene),stone=batch(scene),cement=batch(scene),metal=batch(scene)
  for(const [i,rock] of rocks.entries()) {
    const surface=i%2?ice:stone
    surface.shape(rock.geometry,0xffffff,0,0,0,1,1,1)
  }
  const frost=powder.clone()
  if(!level.skipTerrain) terrain(scene,rng,level.id===3?concrete.clone():powder,trees)
  const b=batch(scene), glass=batch(scene), {box,beam}=b
  const lights=[]
  const wire=texture(64,ctx=>{
    ctx.strokeStyle='#253743'
    ctx.lineWidth=3
    ctx.beginPath()
    ctx.moveTo(0,0); ctx.lineTo(64,64); ctx.moveTo(64,0); ctx.lineTo(0,64); ctx.stroke()
  })
  wire.wrapS=wire.wrapT=T.RepeatWrapping
  const net=new T.MeshBasicMaterial({map:wire,side:T.DoubleSide,transparent:true,opacity:.58,depthWrite:false})
  const aircraft=first?river(scene,b,glass,field):null
  if(second) freight(scene,b,glass,metal,field.Hauler)
  const rooms=cabins.map(c=>supplyRoom(scene,c,b,metal,glass,field.Supplies))
  const crates=blocks.filter(o=>o.kind==='crate')
  const stacks=crates.reduce((n,o)=>n+Math.round(o.h/1.3),0)
  const cases=new T.InstancedMesh(field.Crate.geometry,field.Crate.material,stacks)
  cases.castShadow=cases.receiveShadow=true
  scene.add(cases)
  let index=0
  for(const {x,y,z,w,h,d,kind} of [...blocks,...cabins]) {
    if(['door','cache','hangar','jet','hauler','watchtower'].includes(kind)) continue
    if(kind==='radio') {
      box(steel,x,y+.47,z,w,h,d)
      box(black,x,y+.99,z,w+.07,.1,d+.05)
      box(steel,x,y+1.32,z,.94,.57,.12)
      const display=texture(256,ctx=>{
        ctx.fillStyle='#291819'
        ctx.fillRect(0,0,256,128)
        ctx.fillStyle='#ff9966'
        ctx.font='bold 20px monospace'
        ctx.fillText(level.radio??(second?'LINK  /  BW 04':'REC  /  16:12'),13,27)
        ctx.fillRect(12,39,232,2)
        for(let i=0;i<57;i++) {
          const h=5+Math.abs(Math.sin(i*2.76)*Math.cos(i*.4))*60
          ctx.fillRect(14+i*4,83-h/2,2,h)
        }
      },128)
      mesh(scene,new T.PlaneGeometry(.84,.43),new T.MeshBasicMaterial({map:display}),x,y+1.32,z+.065)
      beam(black,x+.6,y+1,z,x+.6,y+2.25,z,.03)
      glow(scene,x+.6,y+2.24,z,0xff5c24,2.9)
      sign(scene,level.radio??(second?'DISPATCH':'REC  /  07'),x,y+.68,z+.413,1.34,.35)
    } else if(kind==='pine') {
      beam(0x312820,x,y-.38,z,x,y+9,z,.25)
    } else if(['rail','container','trailer','cab'].includes(kind)) continue
    else if (kind==='fence') {
      const len=Math.max(w,d),side=w<d,n=Math.ceil(len/3)
      const panel=new T.PlaneGeometry(len,h)
      const uv=panel.attributes.uv
      for(let j=0;j<uv.count;j++) uv.setXY(j,uv.getX(j)*len*4,uv.getY(j)*8)
      mesh(scene,panel,net,x,h/2,z).rotation.y=side?Math.PI/2:0
      for(let j=0;j<=n;j++) {
        const t=(j/n-.5)*len
        box(steel,x+(side?0:t),1.48,z+(side?t:0),.115,2.96,.115)
      }
      for(const level of [.14,2.65,2.91]) box(steel,x,level,z,side?.08:w,.07,side?d:.08)
    } else if(kind==='bunker') {
      cement.box(0x888f9a,x,y+h/2,z,w,h,d)
      box(0x368ed0,x,.35,z,w+.035,.22,d+.035)
    } else if(kind==='wall') {
      cement.box(0xd2dce1,x,h*.5,z,w,h,d)
      cement.box(0x778592,x,.42,z,w+.08,.84,d+.08)
      box(paint,x,h-.65,z,w+.06,.18,d+.06)
    } else if(kind==='cabin'||kind==='building') {
      if(kind==='building') cement.box(0xb9c7ce,x,h*.5,z,w,h,d)
      box(black,x,h,z,w+.45,.24,d+.45)
      ice.box(0xffffff,x,h+.18,z,w+.53,.18,d+.53)
      for(let j=-w/2;j<=w/2;j+=.65) box(steel,x+j,h*.5,z-d/2-.15,.05,h,.06)
      for(let j=-d/2;j<=d/2;j+=1.45) {
        for(const side of [-1,1]) box(steel,x+side*(w/2+.14),h*.5,z+j,.075,h,.12)
      }
      if(z===-18) continue
      for(const side of [-1,1]) {
        const front=z+side*(d/2+.19)
        box(black,x+w*.25,h*.59,front,w*.36,1.12,.18)
        for(let i=0;i<4;i++) {
          const center=x+w*(.12+.086*i)
          glass.box(i===2?0xffbd73:0xffa652,center,h*.59,front+side*.1,w*.073,.82,.06)
          box(steel,center,h*.59+.17,front+side*.14,w*.073,.045,.02)
        }
        const shine=glow(scene,x+w*.25,h*.59,front+side*.21,0xff922e,w*.65)
        shine.material.opacity=.38
        shine.scale.y*=.58
        box(steel,x+w*.25,h*.59-.55,front+side*.14,w*.39,.08,.22)
      }
      box(steel,x-1,h+.66,z,2.3,.83,1.65)
      ice.box(0xffffff,x-1,h+1.12,z,2.36,.14,1.7)
      for(let j=0;j<6;j++) box(black,x-1,h+.4+j*.1,z+.84,2,.045,.05)
    } else if(kind==='crate') {
      for(let i=0;i<Math.round(h/1.3);i++) {
        cases.setMatrixAt(index++,new T.Matrix4().makeTranslation(x,y+i*1.24+.62,z))
      }
    } else if(kind==='rock') {
      gravel(stone,rng,{x,z,w,d})
    } else if(kind==='barrier') {
      cement.box(0xdbdddf,x,.54,z,w,1.08,d)
      ice.box(0xffffff,x,1.15,z,w+.04,.16,d+.04)
      for(let j=-w/2+.25;j<w/2;j+=.65) box(paint,x+j,.87,z,.31,.23,d+.03)
    } else if(kind==='desk') {
      box(steel,x,y+.48,z,w,h,d)
      box(black,x,y+1.32,z,.97,.7,.09)
    } else if(kind==='pole') box(steel,x,h/2,z,w,h,d)
  }
  for(const [x,z] of level.towers) {
    lights.push(glow(scene,x,12.21,z,0xff3617,3.5))
    for(const side of [-1,1]) glow(scene,x+side,8.1,z+1.74,0xffba66,2.8).material.opacity=.48
  }
  const runway=second?airbase(scene,b,glass,cement,rng):null
  if(first) {
    const {x,z}=level.relay
    box(black,x,1.55,z+.43,1.24,.83,.16)
    sign(scene,'CCTV  /  LINK',x,1.62,z+.34,1.12,.48,'#16424b','#70ffdd').rotation.y=Math.PI
    for(let i=-1;i<=1;i++) glass.box(0xff9b36,x+.26*i,1.29,z+.34,.15,.06,.03)
    box(steel,7,3.68,-3,10.7,.28,8.7)
    ice.box(0xffffff,7,3.88,-3,10.76,.14,8.76)
    box(black,7,3.08,1,2.1,1,.3)
    sign(scene,'04',4,1.94,1.18,1.9,1.45,'#495966')
    sign(scene,'OPERATIONS',7,3.15,1.17,2.04,.51)
    sign(scene,'ARCHIVE',7,1.32,-5.94,.88,.51,'#16424b','#70ffdd')
    for (const [x,z,text] of [[-11,11.8,'CCTV'],[-11,-14.7,'RDR']]) {
      box(black,x,1.17,z,1.32,2,.62)
      box(white,x,1.2,z+.32,1.16,1.74,.1)
      sign(scene,text,x,1.61,z+.39,1,.52)
      for(let j=0;j<4;j++) box(j===3?paint:steel,x-.36+j*.24,1.08,z+.4,.15,.29,.1)
      box(black,x,.72,z+.4,.91,.13,.08)
    }
    sign(scene,'SECURITY',-11.3,2.98,11.7,2.35,.61,'#af4028')
    sign(scene,'07',15,2.1,15.19,1.71,1.62)
    box(steel,-11,4.65,-18,1.86,4,1.86)
    for(const [x,y,z,h] of [[9,4.6,-19,18],[-10,4,-4,9],[15,4.55,12,6]]) {
      tower(b,x,y,z,h)
      lights.push(glow(scene,x,y+h+1.6,z,0xff3316,3))
    }
    // Suspended supply lines between the lights and the radio masts.
    for(const [x,y,z,u,v,w] of [[-17.5,5.5,18,-17,5.5,1],[-17,5.5,1,-10,8,-4],
      [3,5.5,18,15,8,12],[15,8,12,26,5.5,2],[26,5.5,2,15,5.5,-26],[15,5.5,-26,9,9,-19]]) {
      let last=[x,y,z]
      for(let i=1;i<=10;i++) {
        const f=i/10,point=[x+(u-x)*f,y+(v-y)*f-5*f*(1-f),z+(w-z)*f]
        beam(black,...last,...point,.032)
        last=point
      }
    }
  }
  const lamps=level.lamps??(second?[[-23,20],[4,20],[19,20],[-25,-1],[25,-10],[-18,-29],[19,-29]]:[[-17.5,18],[3,18],[26,2],[-26,-15],[15,-26],[6,1],[-17,1]])
  for(const [x,z] of lamps) {
    beam(steel,x,0,z,x,5.6,z,.085)
    box(steel,x,5.58,z,.84,.25,.48)
    box(0xffdc8c,x,5.5,z,.76,.16,.51)
    glow(scene,x,5.43,z+.28,0xffac52,3.4)
  }
  const exit=objectives.at(-1)
  for(const z of [exit.z-2,exit.z+2]) for(const x of [exit.x-2,exit.x+2]) {
    box(steel,x,.42,z,.16,.84,.16)
    glow(scene,x,.89,z,0x29ffaf,2)
  }
  if(first || second) for(const [x,z] of [[-8,46],[9,43],[-18,36],[21,39],[-10,27],[9,26]]) {
    for(let i=0;i<32;i++) {
      const a=x+rng()*6-3,c=z+rng()*4-2,y=ground(a,c)
      beam(0x48524d,a,y-.08,c,a+rng()*.5,y+rng()*.76,c+.1,.018)
    }
  }
  const animate=level.build?.({scene,T,b,metal,glass,cement,ice,field,granite,trees,wear,glow,group,mesh,sign,batch,tower,texture,rng,lights,ground,blocks,sky,sun,ambient})
  const panes=glass.finish()
  if(panes) panes.material=new T.MeshBasicMaterial({vertexColors:true})
  stone.finish(granite,3)
  ice.finish(frost,5)?.material.emissive.set(level.id===5?0x4c2b19:0x4c545e)
  cement.finish(concrete)
  metal.finish(siding,2.6)
  b.finish()
  return {sky,lights,rooms,runway,aircraft,animate,wear,pickups:pickupView(scene,field),dish:first?radar(scene):null}
}
