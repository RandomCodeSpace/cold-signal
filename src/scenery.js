import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { blocks, cabins, ground, rocks } from './mission.js'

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
function project(geo,metres) {
  const {position:p,normal:n}=geo.attributes
  const uv=new T.BufferAttribute(new Float32Array(p.count*2),2)
  for(let i=0;i<p.count;i++) {
    const top=Math.abs(n.getY(i))>.65
    const u=!top && Math.abs(n.getX(i))>Math.abs(n.getZ(i))?p.getZ(i):p.getX(i)
    uv.setXY(i,u/metres,(top?-p.getZ(i):p.getY(i))/metres)
  }
  geo.setAttribute('uv',uv)
}

function groundShading() {
  const shading=texture(1024,(ctx,size)=>{
    ctx.fillStyle='#fff'
    ctx.fillRect(0,0,size,size)
    ctx.translate(size/2,size/2)
    ctx.scale(size/108,size/108)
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
  shading.repeat.setScalar(180/108)
  shading.offset.setScalar((1-180/108)/2)
  return shading
}

function terrain(scene,rng,map,branches) {
  const geo=new T.PlaneGeometry(180,180,180,180).rotateX(-Math.PI/2)
  const pos=geo.attributes.position, colors=[]
  for(let i=0;i<pos.count;i++) {
    const x=pos.getX(i),z=pos.getZ(i)
    const rough=Math.min(8,Math.max(0,Math.abs(x)-30,Math.abs(z)-44))
    const ripple=Math.sin(x*1.2+z*.6)*.035+Math.cos(z*1.8-x*.61)*.03
    pos.setY(i,ground(x,z)+rough*(Math.sin(x*.2+z*.1)*.24+rng()*.13)+ripple)
    const road=Math.min(Math.abs(x),Math.abs(z-5),Math.abs(z+12))<3 && z<25 && z> -25 && Math.abs(x)<25
    const shade=road?.58+rng()*.17:.81+rng()*.13
    colors.push(shade*.84,shade*.92,shade)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.computeVertexNormals()
  map.repeat.setScalar(36)
  const material=new T.MeshLambertMaterial({map,aoMap:groundShading(),emissive:0x434c56,vertexColors:true})
  mesh(scene,geo,material).receiveShadow=true
  // Each crossed pair shares one of three silhouettes in the same texture.
  const trees=[]
  for (let i=0;i<910;i++) {
    const x=rng()*138-69,z=rng()*136-66
    if (Math.abs(x)<32 && z>-39 && z<51) continue
    const y=ground(x,z)-1,h=5+rng()*12
    const rotation=rng()*Math.PI,variant=Math.floor(rng()*3)
    for (let j=0;j<2;j++) {
      const tree=new T.PlaneGeometry(h*(.4+rng()*.14),h)
      const uv=tree.attributes.uv
      for(let k=0;k<uv.count;k++) uv.setX(k,(variant+.025+uv.getX(k)*.95)/3)
      trees.push(tree.rotateY(rotation+j*Math.PI/2).translate(x,y+h/2,z))
    }
  }
  mesh(scene,mergeGeometries(trees),new T.MeshBasicMaterial({map:branches,color:0x93a3ad,side:T.DoubleSide,alphaTest:.34}))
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

function supplyRoom(scene,{x,z,w,d,h,door,cache},b,metal,glass) {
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
  const kit=batch(stock)
  kit.box(0xbb452b,-.86,.22,0,.58,.44,.35)
  kit.box(black,-.86,.47,0,.23,.08,.07)
  for(const a of [-1.08,-.64]) kit.box(steel,a,.22,0,.04,.46,.36)
  kit.box(0xffffff,-.86,.22,.18,.26,.08,.02)
  kit.box(0xffffff,-.86,.22,.18,.08,.26,.02)
  kit.box(0x61707b,.04,.32,0,.82,.16,.14)
  kit.box(black,-.4,.29,0,.17,.22,.13)
  kit.box(black,-.14,.15,0,.11,.28,.12)
  kit.box(steel,.12,.14,0,.13,.28,.1)
  kit.box(black,-.02,.455,0,.14,.12,.09)
  for(let i=0;i<6;i++) kit.box(black,.19+i*.04,.32,.071,.018,.07,.01)
  kit.beam(black,.4,.34,0,.76,.34,0,.04)
  for(const a of [.88,1.12]) {
    kit.stone(0x526339,a,.15,0,.12,.16,.12)
    kit.box(0xd6ae59,a,.22,0,.2,.03,.2)
    kit.box(steel,a,.3,0,.12,.07,.1)
    kit.box(black,a+.04,.35,0,.16,.024,.045)
  }
  kit.box(teal,0,-.2,.51,2.42,.07,.03)
  kit.finish().castShadow=false
  glow(stock,0,-.2,.54,teal,.72).material.opacity=.45
  return {shutter,stock}
}

export async function scenery(scene) {
  let seed=1238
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
  skyMap.wrapS=T.MirroredRepeatWrapping
  skyMap.repeat.set(-2,1)
  skyMap.offset.x=.55
  const dome=new T.CylinderGeometry(156,156,460,96,4,true)
  const uv=dome.attributes.uv
  for(let i=0;i<uv.count;i++) uv.setY(i,.5+(uv.getY(i)-.5)*460/168)
  const sky=mesh(scene,dome,
    new T.MeshBasicMaterial({map:skyMap,side:T.BackSide,fog:false}))
  scene.background=new T.Color(0x5f758c)
  scene.fog=new T.FogExp2(0x94aabc,.0118)
  scene.add(new T.HemisphereLight(0xc9e0fc,0x97afc7,1.95))
  const sun=new T.DirectionalLight(0xfff0df,1.69)
  sun.position.set(35,44,-26)
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-48,right:48,bottom:-50,top:50,near:.5,far:145})
  sun.shadow.mapSize.set(1536,1536)
  sun.shadow.bias=-.00035
  sun.shadow.normalBias=.045
  scene.add(sun)
  const ice=batch(scene),stone=batch(scene),cement=batch(scene),metal=batch(scene)
  for(const [i,rock] of rocks.entries()) {
    const surface=i%2?ice:stone
    surface.shape(rock.geometry,0xffffff,0,0,0,1,1,1)
  }
  const frost=powder.clone()
  terrain(scene,rng,powder,trees)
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
  const rooms=cabins.map(c=>supplyRoom(scene,c,b,metal,glass))
  for(const {x,y,z,w,h,d,kind} of [...blocks,...cabins]) {
    if(kind==='door'||kind==='cache') continue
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
        const level=i*1.24+.62
        metal.box(0xb1a48a,x,level,z,w,1.24,d)
        for(const v of [-.55,.55]) {
          box(0x2e3532,x+v,level,z,.11,1.28,d+.05)
          box(0x393d36,x,level+v,z,w+.07,.09,d+.08)
        }
        box(0xd6c698,x,level+.12,z+.76,.41,.22,.03)
      }
      ice.box(0xffffff,x,h-.02,z,w+.05,.11,d+.05)
    } else if(kind==='rock') {
      gravel(stone,rng,{x,z,w,d})
    } else if(kind==='barrier') {
      cement.box(0xdbdddf,x,.54,z,w,1.08,d)
      ice.box(0xffffff,x,1.15,z,w+.04,.16,d+.04)
      for(let j=-w/2+.25;j<w/2;j+=.65) box(paint,x+j,.87,z,.31,.23,d+.03)
    } else if(kind==='desk') {
      box(steel,x,.48,z,w,h,d)
      box(black,x,1.32,z,.97,.7,.09)
    } else box(steel,x,h/2,z,w,h,d)
  }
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
  const panes=glass.finish()
  panes.material=new T.MeshBasicMaterial({vertexColors:true})
  stone.finish(granite,3)
  ice.finish(frost,5).material.emissive.set(0x4c545e)
  cement.finish(concrete)
  metal.finish(siding,2.6)
  b.finish()
  return {sky,lights,rooms,dish:radar(scene)}
}
