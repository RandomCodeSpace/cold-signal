import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { blocks, ground } from './mission.js'

const snow=0xe3ecf2, steel=0x374755, black=0x162027, paint=0xc24729, white=0xa5b2b9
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
  function finish() {
    const model=mesh(parent,mergeGeometries(parts),matte)
    model.castShadow=model.receiveShadow=true
    parts.length=0
    return model
  }
  return {box:shape.bind(null,cube),stone:shape.bind(null,rock),beam,shape,finish}
}
function texture(size,draw) {
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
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
    ctx.scale(1,w/h)
    ctx.fillText(text,128,128*h/w,231)
  })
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

function terrain(scene,rng) {
  const geo=new T.PlaneGeometry(180,180,180,180).rotateX(-Math.PI/2)
  const pos=geo.attributes.position, colors=[]
  for(let i=0;i<pos.count;i++) {
    const x=pos.getX(i),z=pos.getZ(i)
    const rough=Math.min(6,Math.max(0,Math.abs(x)-32,Math.abs(z)-49))
    pos.setY(i,ground(x,z)+rough*(Math.sin(x*.2+z*.1)*.24+rng()*.1))
    const road=Math.min(Math.abs(x),Math.abs(z-5),Math.abs(z+12))<3 && z<25 && z> -25 && Math.abs(x)<25
    const shade=road?.65+rng()*.13:.91+rng()*.09
    colors.push(shade*.74,shade*.83,shade*.9)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.computeVertexNormals()
  const map=texture(512,(ctx,n)=>{
    ctx.fillStyle='#eee'
    ctx.fillRect(0,0,n,n)
    for (let i=0;i<40000;i++) {
      ctx.fillStyle=rng()<.6?'#60769420':'#ffffffaa'
      ctx.fillRect(rng()*n,rng()*n,rng()*4,rng()*2)
    }
  })
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.repeat.set(26,26)
  mesh(scene,geo,new T.MeshLambertMaterial({map,vertexColors:true})).receiveShadow=true
  // Crossed fir silhouettes keep the distant forest to one draw call.
  const branches=texture(512,ctx=>{
    ctx.strokeStyle='#28373e'
    ctx.lineCap='round'
    function line(x,y,u,v,width,color) {
      ctx.strokeStyle=color
      ctx.lineWidth=width
      ctx.beginPath()
      ctx.moveTo(x,y)
      ctx.lineTo(u,v)
      ctx.stroke()
    }
    line(256,20,256,512,10,'#172b33')
    for(let i=0;i<170;i++) {
      const y=460-i*2.6, len=(i%2?1:-1)*(8+y*.45)*(.22+rng()*.78)
      const slope=.08+rng()*.46
      const tint=rng()<.6?'#20363c':'#324751'
      for(let j=0;j<38;j++) {
        const f=j/38,x=256+len*f,z=y+Math.abs(len)*(f*slope-.22*f*f)
        const h=(rng()*.6+.4)*(12+y*.066)*(1-f*.57)
        const a=x+(rng()-.32)*h*Math.sign(len)
        line(x,z,a,z+h,5,tint)
        line(x,z,a,z-h*.44,5,tint)
        if(rng()>.3) line(x,z-3,a,z-h*.46-3,2+rng()*4,rng()>.45?'#8ca2af':'#607a87')
      }
    }
  })
  const trees=[]
  for (let i=0;i<520;i++) {
    const x=rng()*138-69,z=rng()*136-66
    if (Math.abs(x)<32 && z>-39 && z<51) continue
    const y=ground(x,z)-1,h=4+rng()*11
    const rotation=rng()*Math.PI
    for (let j=0;j<2;j++) trees.push(new T.PlaneGeometry(h*.47,h)
      .rotateY(rotation+j*Math.PI/2).translate(x,y+h/2,z))
  }
  mesh(scene,mergeGeometries(trees),new T.MeshBasicMaterial({map:branches,side:T.DoubleSide,alphaTest:.43}))
}

function tower(batch,x,y,z,height) {
  for(let i=0;i<height;i+=3) {
    const r=1.3-i/height, next=1.3-(i+3)/height
    const color=i%6?white:paint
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

export async function scenery(scene) {
  let seed=1238
  const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const skyMap=await new T.TextureLoader().loadAsync('./assets/ridge.webp')
  skyMap.colorSpace=T.SRGBColorSpace
  skyMap.wrapS=T.MirroredRepeatWrapping
  skyMap.repeat.set(-2,1)
  skyMap.offset.x=.55
  const dome=new T.CylinderGeometry(156,156,460,96,4,true)
  const uv=dome.attributes.uv
  for(let i=0;i<uv.count;i++) uv.setY(i,.5+(uv.getY(i)-.5)*460/168)
  const sky=mesh(scene,dome,
    new T.MeshBasicMaterial({map:skyMap,side:T.BackSide,fog:false}))
  scene.background=new T.Color(0x5f758c)
  scene.fog=new T.FogExp2(0x9eb5c9,.0105)
  scene.add(new T.HemisphereLight(0xdcefff,0x9daabb,1.68))
  const sun=new T.DirectionalLight(0xfff2da,2.04)
  sun.position.set(35,44,-26)
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-48,right:48,bottom:-50,top:50,near:.5,far:145})
  sun.shadow.mapSize.set(1536,1536)
  sun.shadow.bias=-.00035
  sun.shadow.normalBias=.045
  scene.add(sun)
  terrain(scene,rng)
  const b=batch(scene), {box,beam}=b
  const lights=[]
  const wire=texture(64,ctx=>{
    ctx.strokeStyle='#253743'
    ctx.lineWidth=3
    ctx.beginPath()
    ctx.moveTo(0,0); ctx.lineTo(64,64); ctx.moveTo(64,0); ctx.lineTo(0,64); ctx.stroke()
  })
  wire.wrapS=wire.wrapT=T.RepeatWrapping
  const net=new T.MeshBasicMaterial({map:wire,side:T.DoubleSide,transparent:true,opacity:.58,depthWrite:false})
  for(const {x,y,z,w,h,d,kind} of blocks) {
    if (kind==='fence') {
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
    } else if(kind==='building'||kind==='wall') {
      box(kind==='wall'?0x697780:0x52616b,x,h*.5,z,w,h,d)
      box(steel,x,.42,z,w+.08,.84,d+.08)
      box(paint,x,h-.65,z,w+.06,.18,d+.06)
      if(kind==='wall') continue
      box(black,x,h,z,w+.45,.24,d+.45)
      box(snow,x,h+.18,z,w+.53,.18,d+.53)
      for(let j=-w/2;j<=w/2;j+=.43) box(0x46545e,x+j,h*.5,z,.045,h,d+.055)
      for(let j=-d/2;j<=d/2;j+=1.45) box(steel,x,h*.5,z+j,w+.14,h,.12)
      if(z===-18) continue
      for(const side of [-1,1]) {
        const front=z+side*(d/2+.09)
        box(black,x+w*.25,h*.59,front,w*.36,1.12,.18)
        for(let i=0;i<4;i++) box(0xffbd70,x+w*(.12+.086*i),h*.59,front+side*.1,w*.073,.82,.06)
        box(black,x-w*.25,1.2,front,1.55,2.4,.17)
        box(steel,x-w*.25,1.14,front+side*.09,1.36,2.28,.09)
      }
      box(steel,x-1,h+.66,z,2.3,.83,1.65)
      box(snow,x-1,h+1.12,z,2.36,.14,1.7)
      for(let j=0;j<6;j++) box(black,x-1,h+.4+j*.1,z+.84,2,.045,.05)
    } else if(kind==='crate') {
      for(let i=0;i<Math.round(h/1.3);i++) {
        const level=i*1.24+.62
        box(0x635945,x,level,z,w,1.24,d)
        for(const v of [-.55,.55]) {
          box(0x2e3532,x+v,level,z,.11,1.28,d+.05)
          box(0x393d36,x,level+v,z,w+.07,.09,d+.08)
        }
        box(0xd6c698,x,level+.12,z+.76,.41,.22,.03)
      }
      box(snow,x,h-.02,z,w+.05,.11,d+.05)
    } else if(kind==='rock') {
      b.stone(steel,x,y+.2,z,w*.67,h,d*.65)
      b.stone(snow,x,y+h*.58,z,w*.55,h*.55,d*.53)
    } else if(kind==='barrier') {
      box(0x78848b,x,.54,z,w,1.08,d)
      box(snow,x,1.15,z,w+.04,.16,d+.04)
      for(let j=-w/2+.25;j<w/2;j+=.65) box(paint,x+j,.87,z,.31,.23,d+.03)
    } else if(kind==='desk') {
      box(steel,x,.48,z,w,h,d)
      box(black,x,1.32,z,.97,.7,.09)
    } else box(steel,x,h/2,z,w,h,d)
  }
  box(steel,7,3.68,-3,10.7,.28,8.7)
  box(snow,7,3.88,-3,10.76,.14,8.76)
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
  sign(scene,'SECURITY',-11,2.79,11.62,2.35,.61,'#af4028')
  sign(scene,'07',15,2.1,15.14,1.71,1.62)
  box(steel,-11,4.65,-18,1.86,4,1.86)
  for(const [x,y,z,h] of [[9,4.6,-19,18],[-10,4,-4,9],[15,4.55,12,6]]) {
    tower(b,x,y,z,h)
    lights.push(glow(scene,x,y+h+1.6,z,0xff3316,3))
  }
  for(const [x,z] of [[-17.5,18],[3,18],[26,2],[-26,-15],[15,-26],[6,1],[-17,1]]) {
    beam(steel,x,0,z,x,5.6,z,.085)
    box(steel,x,5.58,z,.84,.25,.48)
    box(0xffdc8c,x,5.5,z,.76,.16,.51)
    glow(scene,x,5.43,z+.28,0xffac52,3.4)
  }
  for(const z of [-36,-32]) for(const x of [20,24]) {
    box(steel,x,.42,z,.16,.84,.16)
    glow(scene,x,.89,z,0x29ffaf,2)
  }
  for(const [x,z] of [[-8,46],[9,43],[-18,36],[21,39],[-10,27],[9,26]]) {
    for(let i=0;i<32;i++) {
      const a=x+rng()*6-3,c=z+rng()*4-2,y=ground(a,c)
      beam(0x48524d,a,y-.08,c,a+rng()*.5,y+rng()*.76,c+.1,.018)
    }
  }
  b.finish()
  return {sky,lights,dish:radar(scene)}
}
