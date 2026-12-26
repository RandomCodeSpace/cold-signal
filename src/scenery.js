import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { installModels, thaw } from './models.js'
import { finishes, loadSurfaces, project, reflectSky, weathered } from './surfaces.js'
import { weld } from './rocks.js'
import { kestrel, blackwing } from './levels.js'
import { blocks, cabins, ground, rocks, level, objectives } from './mission.js'

const steel=0x374755, black=0x162027, paint=0xc24729, white=0xa5b2b9
const up=new T.Vector3(0,1,0)
// Painted steel and other parts without a texture. The dirt and the highlight come from the shader.
const matte=weathered(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),{stain:[.2,.16,.1,.45],polish:[.025,.5,0]})
const cube=new T.BoxGeometry(), rod=new T.CylinderGeometry(1,1,1,8)
const rock=weld(new T.DodecahedronGeometry(1))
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

// Each cut across the length joins eight points. The end faces need only four.
// Keep the normals of the flat faces so the bevel catches a soft highlight.
function bevel(w,h,d,r,steps=1) {
  const points=[],normals=[],indices=[]
  let last
  for(let i=0;i<=steps+2;i++) {
    const end=i===0?-1:i===steps+2?1:0,ring=[]
    const x=end?end*w/2:(w-2*r)*((i-1)/steps-.5)
    for(const [a,b] of [[1,1],[-1,1],[-1,-1],[1,-1]]) {
      const y=a*(h/2-r),z=b*(d/2-r),k=points.length/3
      if(end) {
        points.push(x,y,z)
        normals.push(end,0,0)
        ring.push(k,k)
      } else {
        points.push(x,y+a*r,z,x,y,z+b*r)
        normals.push(0,a,0,0,0,b)
        if(a===b) ring.push(k,k+1)
        else ring.push(k+1,k)
      }
    }
    if(end<0) indices.push(0,2,1,0,3,2)
    if(end>0) indices.push(ring[0],ring[2],ring[4],ring[0],ring[4],ring[6])
    if(last) for(let k=0;k<8;k++) {
      const j=(k+1)%8
      if(last[k]!==last[j]) indices.push(last[k],last[j],ring[j])
      if(ring[k]!==ring[j]) indices.push(last[k],ring[j],ring[k])
    }
    last=ring
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  geo.setIndex(indices)
  return geo
}

// A light above a post must face the camera from either side. Keep the flare clear of the metal.
const lampOffset=new T.Vector3()
function faceLamp(renderer,scene,camera) {
  lampOffset.subVectors(camera.position,this.position)
  // Bring the flare forward without changing its size on the screen.
  const amount=Math.min(.48,.54/lampOffset.length()),size=this.scale.x*(1-amount)
  this.matrixWorld.makeScale(size,size,1).setPosition(lampOffset.multiplyScalar(amount).add(this.position))
}

function exitPost() {
  const post=bevel(.92,.16,.16,.012,3).rotateZ(Math.PI/2).translate(0,.38,0)
  const {position}=post.attributes,colors=[]
  for(let i=0;i<position.count;i++) {
    const y=position.getY(i),lens=y>.4
    // Move the two intermediate rings to the lip below the lens. The foot extends into the snow.
    if(y>.1 && y<.8) position.setY(i,lens?.778:.77)
    if(lens) position.setXYZ(i,position.getX(i)*.91,position.getY(i),position.getZ(i)*.91)
    const gain=lens?(y<.8?1.3:2.5):(y<0?.46:1.32)
    new T.Color(lens?0x62ffbf:steel).multiplyScalar(gain).toArray(colors,3*i)
  }
  post.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return post
}

// Bake rigid parts together, keeping local transforms only for moving groups.
export function batch(parent) {
  const parts=[]
  function shape(geometry,color,x,y,z,w,h,d,rot) {
    const part=geometry.clone()
    part.deleteAttribute('uv')
    // Parts without an index get a plain one, because all parts of a batch need the same form.
    if(!part.index) part.setIndex(Array.from({length:part.attributes.position.count},(_,i)=>i))
    part.scale(w,h,d)
    if (rot) part.applyQuaternion(rot)
    part.translate(x,y,z)
    // Blender parts pass null to keep their own vertex colours.
    if(color!==null) {
      const rgb=new T.Color(color), colors=new Float32Array(part.attributes.position.count*3)
      for(let i=0;i<colors.length;i+=3) rgb.toArray(colors,i)
      part.setAttribute('color',new T.BufferAttribute(colors,3))
    }
    parts.push(part)
  }
  function beam(color,x,y,z,a,b,c,r) {
    const v=new T.Vector3(a-x,b-y,c-z)
    shape(rod,color,(x+a)/2,(y+b)/2,(z+c)/2,r,v.length(),r,new T.Quaternion().setFromUnitVectors(up,v.normalize()))
  }
  // `look` is a finished material or holds the arguments of `weathered`. A rock look projects the texture in the shader.
  function finish(map,metres=4,look) {
    if(!parts.length) return null
    const geometry=mergeGeometries(parts)
    if(map) project(geometry,metres)
    if(map?.name==='concrete') {
      // Vary weathering over several panels. Keep the formwork joints aligned.
      const {position,normal,color}=geometry.attributes
      for(let i=0;i<position.count;i++) {
        if(Math.abs(normal.getY(i))>.65) continue
        const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
        const shade=.82+.16*Math.min(1,Math.max(0,y)/3)+.12*Math.sin(.41*x+.32*z)
        color.setXYZ(i,color.getX(i)*shade,color.getY(i)*shade,color.getZ(i)*shade)
      }
    }
    const model=mesh(parent,geometry,look?.isMaterial?look:map?surface(map,true,{...finishes[map.name],metres,...look}):matte)
    model.castShadow=model.receiveShadow=true
    parts.length=0
    return model
  }
  return {box:shape.bind(null,cube),stone:shape.bind(null,rock),beam,shape,finish}
}
// The relief of each image. Images without a finished relief file get one from their pixels: fine lines and wider
// grooves. The ground and snow caps share the pixels but use different UV transforms.
const relief=new WeakMap()
// A flat normal map keeps the same shader where relief is not necessary. It also saves the slow read of the pixels.
const plain=new T.DataTexture(new Uint8Array([128,128,255,255]),1,1)
plain.needsUpdate=true
function surface(map,vertexColors=true,{flat,...look}={}) {
  let normal=flat?plain:relief.get(map.source)
  if(!normal) {
    const width=Math.min(512,map.image.width),height=Math.min(512,map.image.height)
    const canvas=document.createElement('canvas')
    canvas.width=width
    canvas.height=height
    const ctx=canvas.getContext('2d')
    ctx.drawImage(map.image,0,0,width,height)
    const pixels=ctx.getImageData(0,0,width,height)
    const data=pixels.data,grey=new Uint8Array(width*height)
    for(let i=0;i<grey.length;i++) grey[i]=data[4*i+1]
    const depth=128/1.25
    for(let y=0,i=0;y<height;y++) for(let x=0;x<width;x++,i++) {
      const dx=Math.min(3,x,width-1-x),dy=width*Math.min(3,y,height-1-y)
      const u=dx?grey[i-1]-grey[i+1]+.45*(grey[i-dx]-grey[i+dx]):0
      const v=dy?grey[i+width]-grey[i-width]+.45*(grey[i+dy]-grey[i-dy]):0
      const k=127/Math.sqrt(u*u+v*v+depth*depth)
      data[4*i]=128+u*k
      data[4*i+1]=128+v*k
      data[4*i+2]=128+depth*k
      data[4*i+3]=255
    }
    ctx.putImageData(pixels,0,0)
    normal=new T.CanvasTexture(canvas)
    normal.wrapS=map.wrapS
    normal.wrapT=map.wrapT
    relief.set(map.source,normal)
  }
  const normalMap=normal.clone()
  normalMap.repeat.copy(map.repeat)
  return weathered(new T.MeshLambertMaterial({map,normalMap,vertexColors}),{projected:vertexColors,...look})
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
// A lit panel: the name on top, then a signal trace or a site map, under scanlines.
function display(parent,text,x,y,z,w,h,bg,fg,trace) {
  const high=Math.round(512*h/w)
  const map=texture(512,ctx=>{
    ctx.fillStyle=bg
    ctx.fillRect(0,0,512,high)
    const lamp=ctx.createRadialGradient(256,high*.45,20,256,high*.45,330)
    lamp.addColorStop(0,fg+'38')
    lamp.addColorStop(1,'#0009')
    ctx.fillStyle=lamp
    ctx.fillRect(0,0,512,high)
    ctx.fillStyle=ctx.strokeStyle=ctx.shadowColor=fg
    ctx.shadowBlur=12
    ctx.font='bold '+high*.42+'px sans-serif'
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.fillText(text,256,high*.27,464)
    ctx.shadowBlur=5
    const top=high*.53,tall=high*.4,mid=top+tall/2
    ctx.fillRect(24,top-8,464,3)
    ctx.lineWidth=2
    if(trace) {
      for(let i=0;i<66;i++) {
        const size=4+Math.abs(Math.sin(i*2.76)*Math.cos(i*.4+text.length))*tall*.9
        ctx.fillRect(26+i*7,mid-size/2,4,size)
      }
    } else {
      // Contours, a dashed approach and a marked target beside a status column.
      ctx.save()
      ctx.beginPath()
      ctx.rect(24,top,330,tall)
      ctx.clip()
      ctx.globalAlpha=.5
      for(let ring=1;ring<8;ring++) {
        ctx.beginPath()
        for(let i=0;i<=40;i++) {
          const a=i*Math.PI/20,reach=ring*22*(1+.22*Math.sin(a*3+ring*.3)+.12*Math.cos(a*5))
          ctx.lineTo(232+reach*1.5*Math.cos(a),mid+reach*.62*Math.sin(a))
        }
        ctx.stroke()
      }
      ctx.globalAlpha=1
      ctx.lineWidth=4
      ctx.setLineDash([14,9])
      ctx.beginPath()
      ctx.moveTo(30,top+tall)
      ctx.lineTo(104,mid+12)
      ctx.lineTo(168,mid+20)
      ctx.lineTo(232,mid)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.strokeRect(218,mid-14,28,28)
      ctx.fillRect(228,mid-4,8,8)
      ctx.restore()
      for(let i=0;i<5;i++) {
        ctx.globalAlpha=i===1?1:.55
        ctx.fillRect(376,top+6+i*tall*.2,112*(.45+.5*Math.abs(Math.sin(i*2.1+text.length))),tall*.09)
      }
      ctx.globalAlpha=1
    }
    ctx.shadowBlur=0
    ctx.fillStyle='#0004'
    for(let i=0;i<high;i+=4) ctx.fillRect(0,i,512,1.6)
  },high)
  map.anisotropy=4
  glow(parent,x,y,z+.14,fg,w*1.9).material.opacity=.2
  return mesh(parent,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}),x,y,z)
}
// Narrow desks stretch the console. Wide desks add an equipment bay at each end.
const consoleWidth=desk=>desk.w<1.8?desk.w:1.1
function sign(scene,text,x,y,z,w,h,bg='#14212c',fg='#f4f3df',scale=1) {
  // The label of a desk is shown on its screen.
  const desk=blocks.find(b=>b.kind==='desk' && Math.abs(b.x-x)<.01 && Math.abs(b.z-z)<.1)
  if(desk) return display(scene,text,x,desk.y+1.345*desk.h,desk.z+.026*desk.d,.965*consoleWidth(desk)/1.1,.53*desk.h,bg,fg,level.id>6)
  // Bright coloured text is a screen. All other signs are painted: they have a frame, screws and dirt, and they need light.
  const tones=[1,3,5].map(i=>parseInt(fg.slice(i,i+2),16)),painted=Math.max(...tones)-Math.min(...tones)<96
  const wide=384,high=Math.round(wide*h/w)
  const map=texture(wide*scale,ctx=>{
    ctx.scale(scale,scale)
    ctx.fillStyle=bg
    ctx.fillRect(0,0,wide,high)
    ctx.fillStyle=fg
    ctx.font='bold '+Math.min(129,252*h/w)+'px sans-serif'
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.fillText(text,wide/2,high/2,346)
    if(!painted) return
    ctx.strokeStyle='#0005'
    ctx.lineWidth=6
    ctx.strokeRect(0,0,wide,high)
    for(let i=0;i<46;i++) {
      ctx.fillStyle=i%3?'#0000000d':'#ffffff0b'
      ctx.fillRect(i*97%wide,0,1+i%4,high*(.2+i*37%80/100))
    }
    for(const u of [11,wide-11]) for(const v of [11,high-11]) {
      ctx.fillStyle='#0008'
      ctx.beginPath()
      ctx.arc(u,v+1,4.5,0,7)
      ctx.fill()
      ctx.fillStyle='#b9c0c4'
      ctx.beginPath()
      ctx.arc(u,v,3.2,0,7)
      ctx.fill()
    }
  },high*scale)
  map.anisotropy=4
  const face=painted?new T.MeshLambertMaterial({map,emissiveMap:map,emissive:0x5c5c5c}):new T.MeshBasicMaterial({map})
  return mesh(scene,new T.PlaneGeometry(w,h),face,x,y,z)
}
const flare=texture(128,ctx=>{
  const gradient=ctx.createRadialGradient(64,64,0,64,64,64)
  for (const [at,alpha] of [[0,1],[.08,.86],[.2,.32],[.6,.09],[1,0]]) gradient.addColorStop(at,'rgba(255,255,255,'+alpha+')')
  ctx.fillStyle=gradient
  ctx.fillRect(0,0,128,128)
})
export function glow(parent,x,y,z,color,size) {
  const sprite=new T.Sprite(new T.SpriteMaterial({toneMapped:false,map:flare,color,blending:T.AdditiveBlending,depthWrite:false,fog:false}))
  parent.add(sprite)
  sprite.position.set(x,y,z)
  sprite.scale.setScalar(size)
  return sprite
}
// A light just above the ground. The ground would cut a large sprite in a hard line, so a flat disc carries the light there.
export function burn(scene,x,z,height,color,size) {
  const y=ground(x,z),disc=new T.PlaneGeometry(size,size,4,4).rotateX(-Math.PI/2),{position}=disc.attributes
  for(let i=0;i<position.count;i++) position.setY(i,ground(x+position.getX(i),z+position.getZ(i))-y+.06)
  mesh(scene,disc,new T.MeshBasicMaterial({map:flare,color,blending:T.AdditiveBlending,transparent:true,opacity:.5,depthWrite:false,fog:false}),x,y,z)
  return glow(scene,x,y+height,z,color,height*3)
}

// Each kind of fixture is one instanced draw. Its lamps join the unshaded batch.
function fixtures(scene,parts,glass) {
  const places={}
  function place(name,x,y,z,w=1,h=1,d=1) {
    (places[name]??=[]).push(new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z))
    const lamps=parts[name+'Lit']
    if(lamps) glass.shape(lamps.geometry,null,x,y,z,w,h,d)
  }
  function finish() {
    for(const name in places) {
      const {geometry,material}=parts[name]
      const all=new T.InstancedMesh(geometry,material,places[name].length)
      places[name].forEach((matrix,i)=>all.setMatrixAt(i,matrix))
      all.castShadow=all.receiveShadow=true
      scene.add(all)
    }
  }
  return {place,finish}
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
      if(kind==='pole' || kind==='post') continue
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

// No snow or rain falls at these places.
export function covered(x,z) {
  return level.roofs?.some(([cx,cz,w,d])=>Math.abs(x-cx)<w/2 && Math.abs(z-cz)<d/2) ||
    level.hangars.some(([hx,hz])=>Math.abs(hx-x)<8 && Math.abs(hz-z)<8) ||
    cabins.some(c=>Math.abs(x-c.x)<c.w/2 && Math.abs(z-c.z)<c.d/2) || level===blackwing && ground(x,z)<-2.9
}
function indoors(x,z) {
  if(level===kestrel && x>=2 && x<=12 && z>=-7 && z<=1) return true
  return cabins.some(c=>Math.abs(x-c.x)<=c.w/2 && Math.abs(z-c.z)<=c.d/2)
}

// Low banks share the terrain UVs and shadows, outside the movement and cover meshes.
function drifts(wide,deep,cx,cz) {
  const points=[],uv=[],colors=[],indices=[]
  function vertex(x,z,h,shade) {
    points.push(x,ground(x,z)+h,z)
    uv.push(.5+(x-cx)/wide,.5-(z-cz)/deep)
    if(level===kestrel) colors.push(shade,0,0)
    else colors.push(.84*shade,.92*shade,shade)
  }
  function bank(x,z,dx,dz,height,i) {
    const t=.78+.18*Math.sin(x*3+z)+.15*Math.cos(z*4-x)
    const n=points.length/3
    vertex(x,z,height*t,.62)
    vertex(x+dx*.4*t,z+dz*.4*t,height*t*.67,.77)
    vertex(x+dx*t,z+dz*t,-.085,.9)
    if(i) for(let j=n;j<n+2;j++) indices.push(j-3,j,j-2,j,j+1,j-2)
  }
  for(const {kind,x,z,w,d} of blocks) {
    if(kind==='pine' || kind==='rock') {
      const tree=kind==='pine',count=tree?10:24
      for(let i=0;i<=count;i++) {
        const angle=2*Math.PI*i/count,u=Math.cos(angle),v=Math.sin(angle)
        const r=tree?.39:.44
        bank(x+u*w*r,z+v*d*r,u*(tree?.88:w*.3+.75),v*(tree?.88:d*.3+.75),tree?.31:.39,i)
      }
    } else if(['wall','building','fort','barrier'].includes(kind)) {
      const outside=(u,v)=>kind!=='wall' || !indoors(x+u*(w/2+.1),z+v*(d/2+.1))
      for(const side of [-1,1]) for(const alongX of [true,false]) {
        if(!outside(alongX?0:side,alongX?side:0)) continue
        const len=alongX?w:d,n=Math.ceil(len/.85)
        for(let i=0;i<=n;i++) {
          const a=(.5-i/n)*side
          if(alongX) bank(x+a*w,z+side*d/2,0,side*.67,.23,i)
          else bank(x+side*w/2,z-a*d,side*.67,0,.23,i)
        }
      }
      // A quarter of a cone joins two sides. Beside an open doorway the bank ends at the wall.
      for(const u of [-1,1]) for(const v of [-1,1]) {
        const [atX,atZ]=[outside(u,0),outside(0,v)],turn=u*v>0
        if(!atX && !atZ) continue
        for(let i=0;i<=4;i++) {
          const angle=(turn?i:4-i)*Math.PI/8,size=.67*(atX?1:Math.sin(angle))*(atZ?1:Math.cos(angle))
          bank(x+u*w/2,z+v*d/2,u*Math.cos(angle)*size,v*Math.sin(angle)*size,.23,i)
        }
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setIndex(indices)
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.computeVertexNormals()
  return geo
}

function snowRipple(x,z) {
  return Math.sin(x*1.2+z*.6)*.035+Math.cos(z*1.8-x*.61)*.03
}

// Each cell in the two planes starts at its north-west corner.
function cutFloor(geo,remove) {
  const order=geo.index.array,p=geo.attributes.position
  let count=0
  for(let i=0;i<order.length;i+=6) {
    const a=order[i]
    if(remove(p.getX(a),p.getZ(a))) continue
    for(let j=0;j<6;j++) order[count++]=order[i+j]
  }
  geo.setIndex(new T.BufferAttribute(order.subarray(0,count),1))
}

function shaded(geo,tint,gain) {
  const p=geo.attributes.position,colors=[],rgb=new T.Color(tint)
  for(let i=0;i<p.count;i++) {
    const a=gain(p.getX(i),p.getY(i),p.getZ(i))
    colors.push(rgb.r*a,rgb.g*a,rgb.b*a)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return geo
}

// Extend the panel back to its support. Keep the original printed face at z=0.
function mounted(panel,depth) {
  const {width:w,height:h}=panel.geometry.parameters
  const geo=bevel(w,h,depth,Math.min(.006,depth/3)).translate(0,0,-depth/2)
  const p=geo.attributes.position,uv=[]
  // Keep the printed face as the centre while allowing for the rolled edges behind it.
  const point=new T.Vector3()
  let radius=0
  for(let i=0;i<p.count;i++) {
    point.fromBufferAttribute(p,i)
    // The rear face has the plain finish from the painted margin.
    if(geo.attributes.normal.getZ(i)<0) uv.push(.052,.5)
    else uv.push(.5+point.x/w,.5+point.y/h)
    radius=Math.max(radius,point.lengthSq())
  }
  geo.boundingSphere=new T.Sphere(new T.Vector3(),Math.sqrt(radius))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  panel.geometry=geo
}

// Omit the buried floor faces and the ends hidden by the roof and foundation.
function omitFaces(box,...hidden) {
  const order=[]
  for(const [i,{start,count}] of box.groups.entries()) {
    if(!hidden.includes(i)) order.push(...box.index.array.subarray(start,start+count))
  }
  box.clearGroups()
  return box.setIndex(order)
}

function casing(w,h,d,tint) {
  const shell=new T.BoxGeometry(w,h,d,1,2,1),p=shell.attributes.position
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    if(y<0) p.setXYZ(i,x-Math.sign(x)*.013,y,z-Math.sign(z)*.013)
    else if(!y) p.setY(i,-h/2+.014)
  }
  shell.computeVertexNormals()
  return shaded(shell,tint,(_,y)=>y< -h/2+.007?.65:y<0?1.28:.81)
}

function roofCap(cap,snowy,x,y,z,w,h,d) {
  if(!snowy) {
    cap.shape(casing(w,h,d,0x939ea9).rotateX(Math.PI),null,x,y,z,1,1,1)
    return
  }
  const snow=bevel(w,h,d,h*.25,Math.ceil(w/2.4)),p=snow.attributes.position
  for(let i=0;i<p.count;i++) {
    const u=x+p.getX(i),v=z+p.getZ(i),a=p.getY(i)
    if(a>0) p.setY(i,a-Math.max(0,.008+.009*Math.sin(2.1*u+v)+.006*Math.cos(3.4*v-u)))
  }
  cap.shape(snow,0xffffff,x,y,z,1,1,1)
}

function wallStrip() {
  const fold=new T.PlaneGeometry(1,1,3,1).toNonIndexed(),p=fold.attributes.position
  for(let i=0;i<p.count;i++) {
    const u=p.getX(i),edge=Math.abs(u)>.4
    p.setXYZ(i,edge?u:u*1.84,p.getY(i),edge?-.007:.029)
  }
  fold.computeVertexNormals()
  return shaded(fold,0x52626d,(x,y,z)=>(z<0?.42:x<0?1.19:.91)*(y<0?.61:1))
}

function roofBlade() {
  const blade=new T.PlaneGeometry(2,1,1,2),p=blade.attributes.position
  for(let i=0;i<p.count;i++) {
    const y=p.getY(i)
    p.setXYZ(i,p.getX(i),y>0?.036:y<0?-.033:-.014,y>0?-.024:.025)
  }
  blade.computeVertexNormals()
  return shaded(blade,0x283641,(_,y)=>y>0?.56:y<-.02?.73:1.56)
}

function roomFloor(cement,x,z,w,d,tint) {
  // On a steel deck only the bottom 5 mm of the cabin sits below the tread.
  const depth=level.id===7?.04:.1
  const slab=new T.BoxGeometry(w,depth,d,3,1,3),p=slab.attributes.position
  for(let i=0;i<p.count;i++) {
    const u=p.getX(i),v=p.getZ(i)
    if(Math.abs(u)<w*.4) p.setX(i,Math.sign(u)*(w/2-.62))
    if(Math.abs(v)<d*.4) p.setZ(i,Math.sign(v)*(d/2-.62))
  }
  shaded(slab,tint,(u,y,v)=>y<0?.46:(Math.abs(u)>w/2-.1 || Math.abs(v)>d/2-.1)?.52:1.06)
  cement.shape(omitFaces(slab,3),null,x,.03-depth/2,z,1,1,1)
}

// Paint the bands on the same concrete as the walls, with a dark foot and a shaded soffit.
function roomWall(cement,x,y,z,w,h,d,buried) {
  const span=!buried && Math.max(w,d)>3?2:1
  const shell=new T.BoxGeometry(w,5,d,w>d?span:1,5,d>w?span:1)
  const wall=(buried?shell:omitFaces(shell,2,3)).translate(0,2.5,0).toNonIndexed()
  const p=wall.attributes.position,colors=[]
  const stops=buried?[0,.28,2.4,3.24,3.46,h]:[level.id===7?-.01:-.07,.16,.84,h-.74,h-.56,h]
  const body=new T.Color(buried?0x949ba3:0xd2dce1),skirt=new T.Color(0x778592)
  const band=new T.Color(buried?0x368ed0:paint).lerp(body,.033).multiplyScalar(2.85)
  for(let i=0;i<p.count;i+=3) {
    const row=(p.getY(i)+p.getY(i+1)+p.getY(i+2))/3
    const tint=row>=3 && row<4?band:!buried && row<2?skirt:body
    for(let j=i;j<i+3;j++) {
      const k=p.getY(j),u=p.getX(j),v=p.getZ(j),lip=!buried && k<=2?.012:0
      const end=span>1 && Math.abs(w>d?u:v)>.1
      const corner=end?(indoors(x+u,z+v)?.73:.88):1
      const a=corner*(k===0?.41:k===5?.65:k===1?.88:1)
      p.setXYZ(j,u+Math.sign(u)*lip,stops[k],v+Math.sign(v)*lip)
      colors.push(tint.r*a,tint.g*a,tint.b*a)
    }
  }
  wall.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  cement.shape(wall,null,x,y,z,1,1,1)
}

function bunkerFloor(cement) {
  const across=[-5,-4.38,-2,-1.41,0,1.41,2,4.38,5],along=[-6,-5.31,-4,-2.5,-1,1,2,2.6,6,9.3,10]
  const slab=new T.PlaneGeometry(1,1,across.length-1,along.length-1)
  const p=slab.attributes.position
  for(let i=0;i<p.count;i++) {
    const x=across[i%across.length],z=along[i/across.length|0]
    p.setXYZ(i,z===10?Math.round(x):x,ground(21,z)+.02*Math.min(1,(10-z)/8),z)
  }
  cutFloor(slab,(x,z)=>z>=2 && (x< -2 || x>=2))
  slab.computeVertexNormals()
  shaded(slab,0x92999d,(x,y,z)=>{
    const edge=Math.abs(x)>4.9 || z===-6 || z>=2 && Math.abs(x)>=2
    const underStrip=Math.hypot(Math.abs(x)-2,Math.min(Math.abs(z+4),Math.abs(z+1),Math.abs(z-1)))
    return (edge?.48:1)*(.94+.47*T.MathUtils.smoothstep(z,1,10)+.25/(1+underStrip*underStrip))
  })
  cement.shape(slab,null,21,0,0,1,1,1)
}

function terrain(scene,rng,map,branches,nature,bark,sprays) {
  const wide=level.east+111,deep=level.south+118,cx=(level.east-31)/2,cz=(level.south-38)/2
  // One metre between the points in the play area. The land outside needs fewer points.
  function lines(from,to,near,far) {
    // The canyon hides most of the land beyond its walls.
    const list=[],step=level.id===5?6:4
    for(let at=from;at<to;at+=at<near-3?Math.min(step,near-at):at<far?1:step) list.push(at)
    return [...list,to]
  }
  const left=cx-wide/2,back=cz-deep/2
  const across=lines(left,left+wide,-33,level.east+2),along=lines(back,back+deep,-40,level.south+2)
  const geo=new T.PlaneGeometry(wide,deep,across.length-1,along.length-1).rotateX(-Math.PI/2)
  const pos=geo.attributes.position,uv=geo.attributes.uv,colors=[]
  for(let i=0;i<pos.count;i++) {
    const x=across[i%across.length],z=along[i/across.length|0]
    uv.setXY(i,(x-left)/wide,1-(z-back)/deep)
    const rough=Math.min(8,Math.max(0,x-level.east,-x-31,z-level.south,-z-38))
    const roughSnow=level===kestrel ? !indoors(x,z) : level===blackwing && z>=22
    // The two ends of the deck rest in the snow. Keep the crust below the planks.
    const deck=level===kestrel && Math.abs(x)<=3 && Math.abs(z-103)<=12
    const ripple=!roughSnow?0:deck?-.024:snowRipple(x,z)
    // Draw the river bed below the bridge and the yard below the truck. Movement keeps the deck and the truck floor.
    const bed=level===kestrel && Math.abs(x)<3 && z>92 && z<114, bay=level===blackwing && x>69 && x<79 && Math.abs(z-7)<1.6
    pos.setXYZ(i,x,(bay?0:ground(bed?3:x,z))+rough*(Math.sin(x*.2+z*.1)*.24+rng()*.13)+ripple,z)
    if(level===kestrel) {
      // The three channels hold snow brightness, compaction and distance inside the river.
      const road=z>50?Math.abs(x-3*Math.sin(z*.09)):
        Math.max(Math.min(Math.abs(x),Math.abs(z-5),Math.abs(z+12)),Math.abs(x)-22,Math.abs(z)-22)
      const bank=Math.min(5.2-Math.abs(z-103),26-Math.abs(x),Math.abs(x)-2.25)
      colors.push(.87+rng()*.1,1-T.MathUtils.smoothstep(road,1.7,4),T.MathUtils.clamp(bank*.52,0,1))
    } else {
      const road=level===blackwing && (x>29 || Math.abs(x)<7)
      const shade=road?.58+rng()*.17:.81+rng()*.13
      colors.push(.84*shade,.92*shade,shade)
    }
  }
  // The ramp and the bunker floor share one concrete surface instead of snow.
  if(level===blackwing) cutFloor(geo,(x,z)=>
    x>=16 && x<26 && z>=-6 && z<2 || x>=19 && x<23 && z>=2 && z<10)
  // The full grid used two random values for each point. Skip the rest, so that the trees keep their places.
  for(let i=pos.count*2;i<(wide+1)*(deep+1)*2;i++) rng()
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.computeVertexNormals()
  map.repeat.set(wide/5,deep/5)
  const material=surface(map,true,level.id===5?finishes.sand:finishes[map.name])
  if(nature) material.defines.SNOW=''
  if(level===kestrel) material.defines.FROZEN=''
  material.aoMap=groundShading(wide,deep,cx,cz)
  material.emissive.set(level===blackwing?0x151f31:0x434c56)
  if(level.id===3) {
    material.color.set(0x687782)
    material.emissive.set(0x111c24)
  }
  if(level.id===5) {
    material.color.set(0xe5a561)
    material.emissive.set(0x62321a)
  }
  if(nature) material.color.set(0xe3e9ed)
  const land=nature?mergeGeometries([geo,drifts(wide,deep,cx,cz)]):geo
  mesh(scene,land,material).receiveShadow=true
  if(!nature) return
  // Use real trunks in the play area and the first four metres beyond it.
  // Consume the same random values for both forms to preserve the level layout.
  const trees=[],near={Trunk:[],Spruce0:[],Spruce1:[],Stump:[]}
  const pose=new T.Object3D()
  function spruce(x,z,h) {
    const y=ground(x,z)
    const rotation=rng()*Math.PI,variant=Math.floor(rng()*3)
    const widths=[.4+rng()*.14,.4+rng()*.14]
    const distance=Math.max(-31-x,x-level.east,-38-z,z-level.south)
    if(distance<4) {
      const stump=distance>1 && h<8
      const name=stump?'Stump':rotation<Math.PI/2?'Spruce0':'Spruce1'
      // The rough ground outside the play area can lie lower.
      pose.position.set(x,y-.3*Math.max(0,distance),z)
      pose.rotation.y=rotation*2
      pose.scale.set(1,stump?1:Math.max(.88,h/13),1)
      pose.updateMatrix()
      const matrix=pose.matrix.clone()
      near[name].push(matrix)
      if(!stump) near.Trunk.push(matrix)
      return
    }
    for (let j=0;j<2;j++) {
      const tree=new T.PlaneGeometry(h*widths[j],h)
      const uv=tree.attributes.uv
      for(let k=0;k<uv.count;k++) uv.setX(k,(variant+.025+uv.getX(k)*.95)/3)
      trees.push(tree.rotateY(rotation+j*Math.PI/2).translate(x,y-.75+h/2,z))
    }
  }
  for(let i=0;i<(level===blackwing?850:1900);i++) {
    const x=(rng()-.5)*wide+cx,z=(rng()-.5)*deep+cz
    if(x>-32 && x<level.east+1 && z>-39 && z<level.south+1) continue
    spruce(x,z,6+rng()*14)
  }
  for(const block of blocks) if(block.kind==='pine') spruce(block.x,block.z,10+rng()*8)
  const wood=surface(bark,false)
  wood.color.set(0xd3c9bc)
  sprays.anisotropy=2
  const needles=new T.MeshLambertMaterial({map:sprays,side:T.DoubleSide,alphaTest:.4})
  // A spray seen from its edge shows only grey streaks, so it fades out before that.
  needles.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',
      'diffuseColor.a*=smoothstep(.05,.25,abs(dot(normalize(vNormal),normalize(vViewPosition))));\n#include <alphatest_fragment>')
  }
  for(const [name,poses] of Object.entries(near)) {
    if(!poses.length) continue
    const material=name.startsWith('Spruce')?needles:wood
    const model=new T.InstancedMesh(nature[name].geometry,material,poses.length)
    poses.forEach((pose,i)=>model.setMatrixAt(i,pose))
    model.castShadow=model.receiveShadow=true
    scene.add(model)
  }
  const forest=mesh(scene,mergeGeometries(trees),new T.MeshBasicMaterial({map:branches,color:level===blackwing?0x344361:0x93a3ad,side:T.DoubleSide,alphaTest:.34}))
  forest.castShadow=true
  return land
}

// Index just the ground and drift triangles below the six patches. The snow grid
// outside the fence has larger cells and can differ from ground() by over a metre.
function grassSurface(land,patches) {
  const p=land.attributes.position,order=land.index.array,rows={}
  for(const [x,z] of patches) for(let j=z-2;j<=z+2;j++) {
    const row=rows[j]??={}
    for(let i=x-3;i<=x+3;i++) row[i]=[]
  }
  for(let k=0;k<order.length;k+=3) {
    const a=order[k],b=order[k+1],c=order[k+2],az=p.getZ(a),bz=p.getZ(b),cz=p.getZ(c)
    for(let j=Math.floor(Math.min(az,bz,cz));j<=Math.max(az,bz,cz);j++) {
      const row=rows[j]
      if(!row) continue
      const ax=p.getX(a),bx=p.getX(b),cx=p.getX(c)
      for(let i=Math.floor(Math.min(ax,bx,cx));i<=Math.max(ax,bx,cx);i++) row[i]?.push(k)
    }
  }
  const ray=new T.Ray(new T.Vector3(),new T.Vector3(0,-1,0)),hit=new T.Vector3()
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
  return (x,z)=>{
    ray.origin.set(x,32,z)
    let y=-Infinity
    for(const k of rows[Math.floor(z)][Math.floor(x)]) {
      a.fromBufferAttribute(p,order[k])
      b.fromBufferAttribute(p,order[k+1])
      c.fromBufferAttribute(p,order[k+2])
      if(ray.intersectTriangle(a,b,c,false,hit)) y=Math.max(y,hit.y)
    }
    return y
  }
}

function winterGrass(batch,rng,land) {
  const patches=[[-8,46],[9,43],[-18,36],[21,39],[-10,27],[9,26]]
  const snow=grassSurface(land,patches)
  const points=[],colors=[],indices=[]
  const straw=[0x997e56,0xb19769,0x88744f].map(t=>new T.Color(t))
  function vertex(x,y,z,tint,light) {
    points.push(x,y,z)
    colors.push(tint.r*light,tint.g*light,tint.b*light)
  }
  for(const [x,z] of patches) {
    for(let i=0;i<32;i++) {
      const a=x+rng()*6-3,c=z+rng()*4-2,lean=rng()*.5,h=Math.max(.018,rng()*.76)
      const tint=straw[i%3],phase=3.1*a-4.7*c,flex=.37+lean*2.2+.54*Math.cos(phase)
      const foot=snow(a,c),slant=.22+.21*Math.cos(phase*1.7)+Math.max(0,.45-h*2)
      // A folded blade starts upright. Its outer part bows down to a single point.
      for(let j=0;j<=5;j++) {
        const t=j/5,s=t*(t+slant*(1-t)),k=points.length/3
        const u=a+lean*s,v=c+.1*s+.117*Math.sin(phase)*t*(1-t)
        const y=j?Math.max(foot,snow(u,v))+h*t*(1+flex*(1-t)):foot-.023
        const light=.41+.79*Math.sqrt(t)
        if(j===5) {
          vertex(u,y,v,tint,light)
          indices.push(k-3,k-2,k,k-2,k-1,k)
          break
        }
        const w=(.0076+.0014*Math.sin(phase))*(1-.76*t*t)
        const dx=w*Math.cos(phase+t),dz=w*Math.sin(phase+t)
        vertex(u-dx,y,v-dz,tint,light*.87)
        vertex(u-dz*.36,y,v+dx*.36,tint,light*1.12)
        vertex(u+dx,y,v+dz,tint,light)
        if(j) for(const p of [k,k+1]) indices.push(p-3,p-2,p,p,p-2,p+1)
      }
    }
  }
  const blades=new T.BufferGeometry()
  blades.setAttribute('position',new T.Float32BufferAttribute(points,3))
  blades.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  blades.setIndex(indices)
  blades.computeVertexNormals()
  batch.shape(blades,null,0,0,0,1,1,1)
}

function gravel(stone,rng,{x,z,w,d},chip) {
  for(let i=0;i<26;i++) {
    const a=rng()*Math.PI*2,r=.08+rng()**3*.53
    const u=x+Math.cos(a)*w*.52,v=z+Math.sin(a)*d*.53
    if(chip) stone.shape(chip,0xabb2b8,u,ground(u,v),v,r,r*.78,r*1.2,new T.Quaternion().setFromAxisAngle(up,a))
    else stone.stone(level.id===5?0xd9bda6:0xabb2b8,u,ground(u,v),v,r,r*.78,r*1.2)
  }
}

// Keep the feet on the plinth. Each bay tapers to meet the four legs of the one above.
function tower(b,x,y,z,height,footX=1.3,footZ=1.3,opening=0) {
  const tube=new T.CylinderGeometry(1,1,1,8,1,true)
  const brace=omitFaces(new T.BoxGeometry(),2,3)
  const tip=omitFaces(new T.CylinderGeometry(.037,.062,1,8),2)
  function strut(geo,tint,x,y,z,u,v,t,w) {
    const dir=new T.Vector3(u-x,v-y,t-z),length=dir.length()
    b.shape(geo,tint,(x+u)/2,(y+v)/2,(z+t)/2,w,length,w,new T.Quaternion().setFromUnitVectors(up,dir.normalize()))
  }
  function panel(x,y,z,w,h,d,color) {
    const skin=shaded(bevel(w,h,d,.024),color,(_,v,t)=>v<0?.65:t>0?1.22:1)
    b.shape(skin,null,x,y,z,1,1,1)
  }
  panel(x,y+height/2,z,.21,height,.21,steel)
  // The broadcast mast has a vertical first bay. Its front ties clear the equipment doors.
  const start=opening?3:0
  for(let i=0;i<height;i+=3) {
    const lo=Math.max(i-start,0)/(height-start),hi=(i+3-start)/(height-start)
    const rx=footX-(footX-.3)*lo,rz=footZ-(footZ-.3)*lo
    const ux=footX-(footX-.3)*hi,uz=footZ-(footZ-.3)*hi
    const color=i%6?0x677583:paint,base=y+i || -.01,top=y+i+3
    for(const a of [-1,1]) {
      for(const c of [-1,1]) {
        const X=x+rx*a,Z=z+rz*c
        strut(tube,color,X,base,Z,x+ux*a,top,z+uz*c,.085)
        const sill=opening && !i && c>0?opening:base
        strut(brace,color,X,sill,Z,x-ux*a,top,z+uz*c,.081)
        strut(brace,color,X,base,Z,x+ux*a,top,z-uz*c,.081)
      }
      const sill=opening && !i && a>0?opening:y+i
      strut(brace,color,x-rx,sill,z+rz*a,x+rx,sill,z+rz*a,.1)
      strut(brace,color,x+rx*a,y+i,z-rz,x+rx*a,y+i,z+rz,.1)
    }
  }
  for(const side of [-1,1]) {
    strut(brace,steel,x,y+height-2,z,x+side*1.06,y+height-2,z,.106)
    panel(x+side*1.06,y+height-2,z,.21,2.14,.36,white)
  }
  panel(x,y+height,z,1.3,.3,1.3,steel)
  strut(tip,white,x,y+height,z,x,y+height+1.5,z,1)
}

function radar(scene) {
  const pivot=group(scene,-11,6.8,-18)
  const dish=group(pivot)
  dish.rotation.x=-.92
  const b=batch(dish)
  const bowl=new T.LatheGeometry(Array.from({length:9},(_,i)=>new T.Vector2(i*.61,i*i*.025)),72)
  shaded(bowl,0x9baab1,(x,y,z)=>.86+y*.13-z*.028)
  b.shape(bowl,null,0,0,0,1,1,1)
  const rim=new T.LatheGeometry([[4.813,1.55],[4.837,1.656],[4.929,1.656],[4.95,1.54],[4.84,1.515],[4.813,1.55]]
    .map(([x,y])=>new T.Vector2(x,y)),3,0,Math.PI/12)
  shaded(rim,0xbac5ce,(_,y)=>y>1.6?1.18:.74)
  // Each rib follows the same eight chords as the bowl. The top is against the skin.
  const rib=new T.BoxGeometry(.087,1,4.88,1,1,8),p=rib.attributes.position
  const cuts=rib.groups,order=rib.index.array
  rib.setIndex([...order.slice(0,cuts[2].start),...order.slice(cuts[3].start,cuts[4].start),...order.slice(cuts[5].start)])
  for(let i=0;i<p.count;i++) {
    const r=Math.max(.18,p.getZ(i)+2.44),f=r/4.88
    const top=r<.61?r*.025/.61:1.6*f*f
    p.setXYZ(i,p.getX(i),top-(p.getY(i)<0?.069+.31*(1-f):0),r)
  }
  rib.computeVertexNormals()
  shaded(rib,0x677987,(x,y,z)=>.78+.05*z+(x>0?.1:0))
  for(let i=0;i<24;i++) {
    const a=i*Math.PI/12,turn=new T.Quaternion().setFromAxisAngle(up,a)
    b.shape(rib,null,0,0,0,1,1,1,turn)
    b.shape(rim,null,0,0,0,1,1,1,turn)
    if(i%6===0) b.beam(steel,4.88*Math.sin(a),1.6,4.88*Math.cos(a),0,4.8,0,.068)
  }
  const feed=new T.LatheGeometry([[0,4.3],[.29,4.3],[.325,4.34],[.325,4.42],[.224,4.6],[.224,5.22],[.18,5.3],[0,5.3]]
    .map(([x,y])=>new T.Vector2(x,y)),16)
  shaded(feed,0x2d3a43,(_,y)=>y<4.33?.39:y<4.52?2.12:1)
  b.shape(feed,null,0,0,0,1,1,1)
  b.finish()
  return pivot
}

function contactShade() {
  const shade=texture(128,ctx=>{
    const gradient=ctx.createRadialGradient(64,64,1,64,64,64)
    gradient.addColorStop(0,'#02050acd')
    gradient.addColorStop(.6,'#02050a84')
    gradient.addColorStop(1,'#02050a00')
    ctx.fillStyle=gradient
    ctx.fillRect(0,0,128,128)
  })
  return new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false})
}

function pickupView(scene,field,umbra) {
  const plane=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
  function shadow(parent,x,z,w,d) {
    const patch=mesh(parent,plane,umbra)
    patch.matrixAutoUpdate=false
    patch.matrix.makeScale(w,1,d).setPosition(x-parent.position.x,ground(x,z)+.065-parent.position.y,z-parent.position.z)
    // Follow the slope of the snow and the loading ramp.
    patch.matrix.elements[1]=w*(ground(x+.5,z)-ground(x-.5,z))
    patch.matrix.elements[9]=d*(ground(x,z+.5)-ground(x,z-.5))
  }
  for(const {x,z,w,d,kind} of blocks) {
    if(kind==='desk' || kind==='radio') shadow(scene,x,z,w*1.65,d*1.95)
  }
  const labels={},items=group(scene)
  let shown
  const teal='#76ffda',dark='#09211fd9'
  const tag=(map,wide,high)=>{
    const sprite=new T.SpriteMaterial({map,depthWrite:false,fog:false})
    return {sprite,wide,high}
  }
  // A small diamond marks an item from a distance.
  const mark=tag(texture(64,ctx=>{
    ctx.translate(32,32)
    ctx.rotate(Math.PI/4)
    ctx.fillStyle=dark
    ctx.fillRect(-20,-20,40,40)
    ctx.strokeStyle=ctx.fillStyle=teal
    ctx.lineWidth=5
    ctx.strokeRect(-17,-17,34,34)
    ctx.fillRect(-7,-7,14,14)
  }),.03,.03)
  // The name replaces it near the item.
  function label(name) {
    if(!labels[name]) {
      const text=name.toUpperCase(),wide=26*text.length+28
      labels[name]=tag(texture(wide,ctx=>{
        ctx.fillStyle=dark
        ctx.fillRect(0,0,wide,54)
        ctx.fillStyle=teal
        ctx.fillRect(0,50,wide,4)
        ctx.font='bold 42px monospace'
        ctx.textAlign='center'
        ctx.fillText(text,wide/2,39)
      },54),wide*.00064,54*.00064)
    }
    return labels[name]
  }
  return ({pickups,player},scope)=>{
    // The list changes only on a kill, a pickup or a checkpoint restore.
    if(shown!==pickups) {
      shown=pickups
      items.clear()
      for(const {x,z,item,dropped} of pickups) {
        const node=group(items,x,ground(x,z)+.045,z)
        const tags=[mark,label(item)]
        node.add(...tags.map(({sprite})=>new T.Sprite(sprite)))
        node.userData.tags=tags
        // Fallen guards already have a weapon in their hands.
        if(!dropped) {
          const model=field[item].clone()
          if(item==='medkit') model.rotation.y=-level.spawn.yaw
          node.add(model)
          if(item==='medkit' || item==='ammo') shadow(node,x,z,1.15,.94)
        }
      }
    }
    for(const node of items.children) {
      const d=Math.hypot(player.x-node.position.x,player.z-node.position.z)
      node.visible=d<30
      const near=d<4.5
      for(const [i,{wide,high}] of node.userData.tags.entries()) {
        const sprite=node.children[i]
        sprite.visible=!scope && d>1.4 && d<15 && near===(i===1)
        if(!sprite.visible) continue
        // Keep the same size on the screen at each distance.
        sprite.scale.set(d*wide,d*high,1)
        sprite.position.y=.66+d*high/2
      }
    }
  }
}

// Sample the falloff at the edges of the glass and behind each sash.
// The outside row turns back into the frame.
const rim=[[-.5,.16],[-.45,.78],[0,1],[.45,.78],[.5,.16]]
function litGlass(tint,across,down) {
  const face=new T.PlaneGeometry(1,1,across.length-1,down.length-1)
  const {position}=face.attributes,colors=[],light=new T.Color(tint),sky=new T.Color(0xa7bccb)
  let i=0
  for(const [y,b] of down) for(const [x,a] of across) {
    const edge=Math.abs(x)===.5 || Math.abs(y)===.5
    position.setXYZ(i,x,-y,edge?-.5:.5)
    light.clone().lerp(sky,Math.max(0,-y)*.55).multiplyScalar(a*b).toArray(colors,i*3)
    i++
  }
  face.computeVertexNormals()
  face.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return face
}

function splitWindow(tint) {
  const mullion=[[-.5,.18],[-.46,.72],[-.27,.93],[-.06,.77],[0,.21],[.06,.86],[.23,1],[.46,.8],[.5,.18]]
  return litGlass(tint,mullion,rim)
}

// The transparent corners of a square reach well past the halo. Cut them
// along the tangents of the circle so only the lit area enters the view.
function halo(w,h) {
  const r=(Math.SQRT2-1)/2,face=new T.BufferGeometry(),points=[],uv=[]
  for(const [u,v] of [[.5,r],[r,.5],[-r,.5],[-.5,r],[-.5,-r],[-r,-.5],[r,-.5],[.5,-r]]) {
    points.push(w*u,h*v,0)
    uv.push(u+.5,v+.5)
  }
  face.setIndex([0,1,2,0,2,3,0,3,4,0,4,5,0,5,6,0,6,7])
  face.setAttribute('position',new T.Float32BufferAttribute(points,3))
  face.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  return face
}

// Keep the glow parallel to the glass. A sprite cuts through the pane at a shallow angle.
function panelGlow(scene,x,y,z,w,h,color,opacity) {
  return mesh(scene,halo(w,h),new T.MeshBasicMaterial({map:flare,color,
    blending:T.AdditiveBlending,transparent:true,depthWrite:false,fog:false,opacity}),x,y,z)
}

function ceilingStrip(glass,tint,x,y,z,w,h,d) {
  const length=[[-.5,.2],[-.47,.87],[-.3,1.08],[.3,1.08],[.47,.87],[.5,.2]]
  glass.shape(litGlass(tint,length,rim).rotateX(Math.PI/2),null,x,y,z,w,h,d)
}

function supplyRoom(scene,{x,z,w,d,h,door,cache},b,glass,cement,supplies,place,{Shutter}) {
  const teal=0x52ffd7
  roomFloor(cement,x,z,w,d,0x969e9e)
  // The lining extends 1 cm below the black roof. Bake the spill from the strip into its underside.
  const lining=new T.PlaneGeometry(w-.1,d-.1,6,4).rotateX(Math.PI/2),{position}=lining.attributes,colors=[]
  const warm=new T.Color(0xffdfb2)
  for(let i=0;i<position.count;i++) {
    const end=Math.max(0,Math.abs(position.getX(i))-1.1),along=position.getZ(i)
    const light=1/(1+end*end+along*along)
    new T.Color(0xa9afae).lerp(warm,light*.7).multiplyScalar(.77+1.65*light).toArray(colors,i*3)
  }
  lining.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  cement.shape(lining,null,x,h-.13,z,1,1,1)
  for(const side of [-1,1]) b.box(steel,x+side*w*.3,h-.12,z,.09,.1,d-.2)
  b.shape(omitFaces(casing(1.86,h-2.45,.28,0x28353f),2),null,door.x,(h+2.45)/2,door.z,1,1,1)
  place('Frame',door.x,0,door.z)
  glass.box(teal,door.x,2.482,door.z+.3,1.75,.045,.03)
  // The shutter slides inside the wall. The case remains after collection.
  const shutter=group(scene,door.x,0,door.z)
  mesh(shutter,Shutter.geometry,Shutter.material).receiveShadow=true
  sign(shutter,'+ SUPPLY',0,1.42,.125,1.21,.42,'#103732','#8affdc')
  place('Shelf',x,0,cache.z)
  ceilingStrip(glass,0xffe6bd,x,h-.16,z,2.7,.1,.36)
  mounted(sign(scene,'FIELD SUPPLIES',x,2.19,z-d/2+.15,2.53,.48),.024)
  const stock=group(scene,x,.9,cache.z)
  stock.add(supplies.clone())
  panelGlow(stock,0,-.2,.54,.92,.4,teal,.43)
  return {shutter,stock}
}

// Split the face at the paint edges. The paint follows the concrete grain and cannot flicker against it.
function barrier(cement,cap,snowy,x,base,z,w,d) {
  const a=w/2,b=d/2,r=.023,points=[],colors=[],indices=[]
  const foot=snowy?-.07-base:0
  const rim=[[-a+r,b],[a-r,b],[a,b-r],[a,-b+r],[a-r,-b],[-a+r,-b],[-a,-b+r],[-a,b-r]]
  const cuts=[]
  for(let j=-a+.25;j<a;j+=.65) cuts.push(j-.155,j+.155)
  const wall=new T.Color(0xdbdddf),ink=new T.Color(paint).lerp(wall,.035).multiplyScalar(2.85)
  function panel([u,v],[s,t],low,high,tint=wall) {
    const k=points.length/3
    points.push(u,low,v,s,low,t,s,high,t,u,high,v)
    indices.push(k,k+1,k+2,k,k+2,k+3)
    for(let j=0;j<4;j++) {
      const weather=Math.sin(3.8*(x+points[3*(k+j)])+2.7*(z+points[3*(k+j)+2]))
      const shade=tint===ink?.93+.13*weather:low===foot && j<2?.51+.09*weather:1
      colors.push(tint.r*shade,tint.g*shade,tint.b*shade)
    }
  }
  for(const [i,p] of rim.entries()) {
    const q=rim[(i+1)%8]
    panel(p,q,foot,.755)
    panel(p,q,.985,1.08)
    const marks=cuts.filter(u=>(u-p[0])*(u-q[0])<0).map(u=>[u,p[1]])
    if(p[0]>q[0]) marks.reverse()
    let from=p
    for(const to of [...marks,q]) {
      const mid=(from[0]+to[0])/2
      panel(from,to,.755,.985,cuts.filter(u=>u<mid).length%2?ink:wall)
      from=to
    }
  }
  // The bottom face is buried. The top still shows under the rounded edge of the cap.
  const k=points.length/3
  for(const [u,v] of rim) {
    points.push(u,1.08,v)
    colors.push(wall.r,wall.g,wall.b)
  }
  for(let i=1;i<7;i++) indices.push(k,k+i,k+i+1)
  const body=new T.BufferGeometry()
  body.setAttribute('position',new T.Float32BufferAttribute(points,3))
  body.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  body.setIndex(indices)
  body.computeVertexNormals()
  cement.shape(body,null,x,base,z,1,1,1)

  const long=Math.max(w,d)+.04,short=Math.min(w,d)+.04
  const lid=bevel(long,.16,short,snowy?.03:.019,snowy?Math.ceil(long/1.08):1)
  if(w<d) lid.rotateY(Math.PI/2)
  if(snowy) {
    const p=lid.attributes.position
    for(let i=0;i<p.count;i++) {
      const u=x+p.getX(i),v=z+p.getZ(i),y=p.getY(i)
      // The lower shoulder meets the concrete. Wind rounds the upper one unevenly.
      if(y<0) p.setY(i,Math.min(y,-.072))
      else p.setY(i,y-Math.max(0,.008+.011*Math.sin(2.31*u+2.74*v)+.006*Math.cos(3.1*v-u)))
    }
  }
  cap.shape(lid,snowy?0xffffff:0x939ea9,x,base+1.15,z,1,1,1)
}

// A tile of weathered timber. Fine fibres bend around the knots.
function boards() {
  let seed=5517
  const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  function band(w,h) {
    const cells=Float32Array.from({length:w*h},()=>rng()-.5)
    return (x,y)=>{
      const u=x*w,v=(1+y)*h,i=u|0,j=v|0,k=(i+1)%w,a=j%h*w,b=(j+1)%h*w
      const high=cells[a+i]+(cells[a+k]-cells[a+i])*(u-i)
      const low=cells[b+i]+(cells[b+k]-cells[b+i])*(u-i)
      return high+(low-high)*(v-j)
    }
  }
  const wash=band(8,9),rings=band(5,63),fibres=band(17,233)
  const grain=texture(768,(ctx,w)=>{
    const pixels=ctx.createImageData(w,256),data=pixels.data
    const cx=[84,173,106],cy=[144,42,207]
    for(let y=0,i=0;y<256;y++) for(let x=0;x<w;x++,i+=4) {
      const u=x/w,v=y/256,faded=wash(u,v),k=x>>8
      const dx=x%256-cx[k],dy=y-cy[k]
      const bend=Math.max(0,1-dx*dx/3600-dy*dy/480),knot=Math.max(0,1-dx*dx/120-dy*dy/62)
      const cut=v+.018*faded-.003*dy*bend*bend
      const l=184+48*faded+40*rings(u,cut)+65*fibres(u,cut)+(rng()-.5)*24-knot*72
      data[i]=l+8
      data[i+1]=l
      data[i+2]=l-9
      data[i+3]=255
    }
    ctx.putImageData(pixels,0,0)
  },256)
  grain.wrapS=grain.wrapT=T.RepeatWrapping
  grain.repeat.y=3
  grain.anisotropy=4
  return grain
}

function bridgeDeck(wood) {
  const plank=new T.BoxGeometry(5.4,.18,.384,2,1,3).translate(0,-.025,0)
  const p=plank.attributes.position
  for(let i=0;i<p.count;i++) {
    const z=p.getZ(i)
    if(Math.abs(z)<.18) p.setZ(i,Math.sign(z)*.184)
    else if(p.getY(i)>0) p.setY(i,p.getY(i)-.008)
  }
  plank.computeVertexNormals()
  const worn=new T.Color(0xaca293)
  for(let i=0;i<60;i++) {
    const tint=new T.Color(0x887565).lerp(worn,.5+.46*Math.sin(i*11.71+i*i*.17))
    wood.shape(plank,tint,0,-.035-(i*5%7)*.003,91.2+i*.4,1,1,1)
  }
}

function finishDeck(wood) {
  const {position,normal,color,uv}=wood.finish(boards(),4.2,{...finishes.planks,relief:.45}).geometry.attributes
  // Cut each plank from a different part of the grain. Wear is strongest along the centre of the crossing.
  for(let i=0;i<position.count;i++) {
    const board=Math.round((position.getZ(i)-91.2)/.4)
    uv.setXY(i,uv.getX(i)+Math.sin(board*73.71),uv.getY(i)+Math.cos(board*91.2))
    const shade=normal.getY(i)<.4?.6:Math.abs(position.getX(i))>2.6?.77:1.17
    color.setXYZ(i,color.getX(i)*shade,color.getY(i)*shade,color.getZ(i)*shade)
  }
}

// One colour per ring lets the base darken where it meets the ground.
function turned(profile,n) {
  const geo=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),n),colors=[]
  for(let i=0;i<=n;i++) for(const [,,color] of profile) new T.Color(color).toArray(colors,colors.length)
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  if(!profile.at(-1)[0]) {
    // The last ring closes at a point, so only half of its triangles have area.
    const step=(profile.length-1)*6
    geo.setIndex(Array.from(geo.index.array).filter((_,i)=>i%step<step-3))
  }
  return geo
}

function bridgeLens() {
  return turned([[.48,-.5,0x693d1e],[.5,-.39,0xf68c26],[.49,.16,0xffd578],[.4,.4,0xffbc46],[0,.5,0xffe5a0]],12)
}

function river(scene,b,glass,wood,{Kite,Rotor,Fan}) {
  bridgeDeck(wood)
  const lens=bridgeLens()
  for(const [kind,x,y,z,w,h,d] of kestrel.bridgeRails) {
    if(kind==='lamp') {
      glass.shape(lens,null,x,y,z,w,h,d)
      const light=glow(scene,x,y+.05,z,0xff912d,2.5)
      light.material.opacity=.52
      light.onBeforeRender=faceLamp
    } else if(kind==='bar') {
      b.shape(bevel(d,h,w,.014).rotateY(Math.PI/2),0xac5034,x,y,z,1,1,1)
    } else {
      b.shape(bevel(h,w,d,.014).rotateZ(Math.PI/2),steel,x,y,z,1,1,1)
      // Seat the brace below the deck, inside the post.
      if(z<114.5) b.beam(steel,x,-.14,z,x,-2.85,z+2.875,.09)
    }
  }
  // Keep the paper sleeve and hot tip concentric with the tilted casing.
  const casing=turned([[.033,-.446,0x5b251c],[.035,-.32,0xad3722],[.035,-.038,0xc64927],
    [.033,-.003,0x60211c],[.02,0,0x471511]],10)
  const band=turned([[.034,-.122,0x987970],[.037,-.118,0xddd4c5],[.037,-.073,0xf3e9d3],[.034,-.07,0x94756c]],10)
  const tip=turned([[.026,-.006,0xff772a],[.025,.031,0xffdfb1],[0,.067,0xfff5d4]],10)
  for(const side of [-1,1]) {
    const tilt=new T.Quaternion().setFromUnitVectors(up,new T.Vector3(side*.05,.44,.03).normalize())
    for(const z of [169,179]) {
      const a=3+side*4.25,x=a+side*.05,y=ground(a,z)+.36
      b.shape(casing,null,x,y,z+.03,1,1,1,tilt)
      b.shape(band,null,x,y,z+.03,1,1,1,tilt)
      glass.shape(tip,null,x,y,z+.03,1,1,1,tilt)
      burn(scene,a+side*.06,z+.03,.46,0xff4f20,3).onBeforeRender=faceLamp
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

// One long side and one end. Fold the sheet at the existing ribs and leave
// its top and bottom inside the rails, which close both openings.
function cargoWall(length,color,doors) {
  const end=length/2-.018,profile=[[-end,-1.45]]
  if(doors) profile.push([-end,-.024],[-end+.015,-.01],[-end+.015,.01],[-end,.024])
  profile.push([-end,1.45],[-end+.024,1.474])
  for(let i=-5;i<=5;i++) {
    const x=i*.081*length
    profile.push([x-.21,1.474],[x-.13,1.524],[x+.13,1.524],[x+.21,1.474])
  }
  profile.push([end-.024,1.474],[end,1.45])
  const sheet=new T.PlaneGeometry(1,2.54,profile.length-1)
  const {position}=sheet.attributes,tint=new T.Color(color),colors=[]
  for(let i=0;i<position.count;i++) {
    const j=i%profile.length,[x,z]=profile[j],y=position.getY(i)
    position.setXYZ(i,x,y,z)
    const fold=doors && (j===2 || j===3)?.16:z>1.5?1.4:z===1.474?.76:1.12
    const shade=(y>0?1.12:.89)*fold
    colors.push(tint.r*shade,tint.g*shade,tint.b*shade)
  }
  sheet.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const wall=sheet.toNonIndexed()
  wall.computeVertexNormals()
  return wall
}

function lanePaint(b,x,z) {
  const dash=new T.PlaneGeometry(1.8,.15,8).rotateX(-Math.PI/2)
  const {position}=dash.attributes,dust=new T.Color(0x89939d),colors=[]
  for(let i=0;i<position.count;i++) {
    const wear=Math.sin(x*3.6+z+i*2.3)**4
    position.setZ(i,position.getZ(i)*(1-.05*wear))
    new T.Color(0xffc865).lerp(dust,.54*wear).toArray(colors,i*3)
  }
  dash.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  b.shape(dash,null,x,.004,z,1,1,1)
}

function freight(scene,b,glass,metal,truck) {
  const colors=[0xd94d29,0x416788,0x82989c,0xc99551]
  const bar=new T.CylinderGeometry(.031,.031,2.54,10,1,true),rim=[],n=bar.attributes.normal
  for(let i=0;i<n.count;i++) {
    const shade=.32+.95*Math.abs(n.getX(i))**4
    new T.Color(0xa9b4b9).multiplyScalar(shade).toArray(rim,i*3)
  }
  bar.setAttribute('color',new T.Float32BufferAttribute(rim,3))
  const across=bar.clone().rotateY(Math.PI/2)
  for(const [i,[x,z,w,d,h]] of level.containers.entries()) {
    const rail=bevel(w+.06,.15,d+.06,.014)
    for(let layer=0;layer<h/2.8;layer++) {
      const color=colors[(i+layer)%4],y=layer*2.8+1.4
      for(const doors of [false,true]) {
        const wall=cargoWall(Math.max(w,d),color,doors)
        wall.rotateY((w>d?Math.PI:Math.PI/2)+(doors?0:Math.PI))
        metal.shape(wall,null,x,y,z,1,1,1)
      }
      const frame=new T.Color(0x687783).lerp(new T.Color(color),.25)
      for(const side of [-1,1]) {
        metal.shape(rail,frame,x,y+side*1.325,z,1,1,1)
        if(w>d) b.shape(bar,null,x+w/2,y,z+side*.72,1,1,1)
        else b.shape(across,null,x+side*.72,y,z+d/2,1,1,1)
      }
      if(w>d && !layer) sign(scene,'BW  /  '+(210+i),x+w/2-.013,y+.4,z,1.3,.36).rotation.y=Math.PI/2
    }
  }
  // Service truck with an open tailgate and a ramp into the cargo lane.
  truck.position.set(74.5,0,7)
  truck.castShadow=truck.receiveShadow=true
  scene.add(truck)
  // Match the one-in-three slope without opening gaps between treads.
  const tread=bevel(.14,.16,2.93,.011)
  tread.applyMatrix4(new T.Matrix4().makeShear(1/3,0,0,0,0,0))
  for(let i=0;i<23;i++) {
    const x=69.05+i*.133
    b.shape(tread,0x465866,x,ground(x,7)-.068,7,1,1,1)
  }
  for(const side of [-1,1]) {
    const z=7+1.26*side
    for(const x of [72.22,74,75.97]) {
      glass.box(0xff6334,x,3.305,z,.42,.073,.025)
      glow(scene,x,3.305,z-side*.08,0xff3821,1.46)
    }
    for(let x=32;x<69;x+=2.5) lanePaint(b,x,7+side*2.3)
  }
  const light=new T.PointLight(0xff471b,6,5)
  light.position.set(73.6,3.2,7)
  scene.add(light)
  const pole=shaded(new T.CylinderGeometry(.095,.13,8.16,12,2,true),0x586878,(_,y)=>y<0?.47:y>0?1.46:1)
  const hood=shaded(bevel(1.9,.62,.45,.035),0x293541,(_,y)=>y<-.25?1.55:1)
  // Both opal faces sit just proud of the metal. The rim hides their edges.
  const panes=omitFaces(new T.BoxGeometry(1.78,.49,.454,4,2),0,1,2,3)
  shaded(panes,0xffefc6,(x,y)=>1.33-.56*x*x-8*y*y)
  for(const [x,z] of [[62,10],[51.8,-14.9],[37,10],[74,-23]]) {
    b.shape(pole,null,x,4.07,z,1,1,1)
    b.shape(hood,null,x,8.32,z,1,1,1)
    glass.shape(panes,null,x,8.3,z,1,1,1)
    glow(scene,x+.4,8.27,z,0xffb260,6.3).onBeforeRender=faceLamp
  }
  const flood=new T.PointLight(0xffb865,130,27)
  flood.position.set(53,7,1)
  scene.add(flood)
  mounted(sign(scene,'DISPATCH  /  04',48,2.33,-15.45,6,1.12,'#95341b','#f4f3df',3),.042)
}

function runwayWear(ctx) {
  const {width,height}=ctx.canvas,pixels=ctx.getImageData(0,0,width,height),a=pixels.data
  let seed=1357
  // The aggregate shows through the paint. The same sealed joints cross every stripe.
  for(let z=0,i=0;z<height;z++) for(let x=0;x<width;x++,i+=4) {
    seed=Math.imul(seed,1664525)+1013904223|0
    const grit=(seed>>>24)/255,joint=Math.max(x%128,z%128)
    const pigment=a[i]>140 && grit<.045?.69:.9+.2*grit
    const gain=pigment*(joint===127?.64:joint===126?.9:1)
    for(let c=i;c<i+3;c++) a[c]*=gain
  }
  ctx.putImageData(pixels,0,0)
}

function hangarPaint(b,x,z,w,d,tint) {
  const line=new T.PlaneGeometry(w,d,w>d?2:1,d>w?Math.ceil(d/.65):1).rotateX(-Math.PI/2)
  shaded(line,tint,(u,_,v)=>.93-.42*Math.sin(46*u+7*v+3*x+z)**6)
  b.shape(line,null,x,.063,z,1,1,1)
}

function airbase(scene,b,glass,cement,rng,place,umbra) {
  const {box,beam}=b
  const surface=texture(512,ctx=>{
    ctx.fillStyle='#343c49'
    ctx.fillRect(0,0,512,2048)
    for(let x=0;x<512;x+=128) for(let z=0;z<2048;z+=128) {
      ctx.fillStyle='rgba(212,222,232,'+rng()*.09+')'
      ctx.fillRect(x,z,128,128)
    }
    ctx.fillStyle='#e1e1cff2'
    for(let j=30;j<1570;j+=160) ctx.fillRect(250,j,12,99)
    for(const x of [15,490]) ctx.fillRect(x,5,6,2038)
    for(let j=0;j<12;j++) ctx.fillRect(52+j*35,1860,22,133)
    ctx.font='bold 154px sans-serif'
    ctx.textAlign='center'
    ctx.fillText('36',256,1790)
    ctx.fillStyle='#f7b240f5'
    for(const x of [45,463]) ctx.fillRect(x,0,4,2048)
    for(let i=0;i<28000;i++) {
      ctx.fillStyle=i%2?'#ffffff12':'#060c1530'
      ctx.fillRect(rng()*512,rng()*2048,1+rng(),1+rng())
    }
    // The tyre picks up gradually and leaves less rubber as it spins up.
    for(let i=0;i<180;i++) {
      const x=(i%2?174:317)+rng()*24,z=rng()*2010,w=1+rng()*3,d=40+rng()*210
      const track=ctx.createLinearGradient(0,z,0,z+d)
      track.addColorStop(0,'#0d101700')
      track.addColorStop(.52,'#0d101728')
      track.addColorStop(.91,'#0d10174a')
      track.addColorStop(1,'#0d101700')
      ctx.fillStyle=track
      ctx.fillRect(x,z,w,d)
    }
    runwayWear(ctx)
  },2048)
  surface.anisotropy=8
  const runway=mesh(scene,new T.PlaneGeometry(14,60).rotateX(-Math.PI/2),
    weathered(new T.MeshLambertMaterial({map:surface}),{stain:[.3,.34,.3,.2],polish:[.02,.55,0]}),0,.04,-8)
  runway.receiveShadow=true
  const lamps=group(scene),bulbs=batch(lamps)
  const shoe=turned([[.095,.026,0x203142],[.054,.156,0x5a7080],[.079,.206,0x263d50]],8)
  const dome=turned([[.079,.206,0x2c6e9e],[.075,.303,0x67deff],[.053,.348,0xa5f4ff],[0,.36,0xd6faff]],8)
  for(const side of [-1,1]) {
    for(let z=-37;z<21;z+=3.6) {
      b.shape(shoe,null,side*6.78,0,z,1,1,1)
      bulbs.shape(dome,null,side*6.78,0,z,1,1,1)
      glow(lamps,side*6.78,.33,z,0x26bfff,1.1).onBeforeRender=faceLamp
    }
  }
  bulbs.finish().material=new T.MeshBasicMaterial({vertexColors:true})
  for(const [x,z] of level.hangars) {
    mesh(scene,new T.PlaneGeometry(5.7,14),umbra,x,.085,z).rotation.x=-Math.PI/2
    mesh(scene,new T.PlaneGeometry(11,4.4),umbra,x,.086,z-1.25).rotation.x=-Math.PI/2
    mounted(sign(scene,x<0?'02':'01',x-2.3,2.3,z-7.82,3.72,2.69,'#263544','#b3c2c7'),.038)
    for(const j of [-4,0,4]) {
      for(const side of [-1,1]) {
        glass.box(0xffe3ae,x+4*side,4.33,z+j,2.7,.05,.17)
        glow(scene,x+4*side,4.22,z+j,0xffca79,2.25).material.opacity=.38
      }
    }
    cement.box(0x747985,x,-.02,z,16,.16,16)
    for(const side of [-1,1]) {
      const a=x+side*5.55
      hangarPaint(b,a,z,.09,15.6,0xffac24)
      for(let i=0;i<5;i++) hangarPaint(b,a+side*.49,z-6+i*3,.86,.1,0xf1eee0)
      mounted(sign(scene,x<0?'02':'01',x+side*6.8,2.58,z+8.21,1.82,1.58,'#ac3819'),.062)
      glow(scene,x+side*4.1,5.62,z+8.3,0xffac51,3.1)
    }
    for(let i=-2;i<=2;i++) hangarPaint(b,x,z+i*3,.12,1.64,0xd9ac56)
  }
  const panel=sign(scene,'FLIGHT DATA',-21,1.32,-15.79,.91,.5,'#16424b','#70ffdd')
  // The glass sits behind the existing deep sun hood.
  const image=panel.material.map.image,ctx=image.getContext('2d')
  const shade=ctx.createLinearGradient(0,0,0,image.height)
  shade.addColorStop(0,'#020812a3')
  shade.addColorStop(.12,'#02081222')
  shade.addColorStop(.53,'#0e344000')
  shade.addColorStop(.95,'#02081212')
  shade.addColorStop(1,'#02081266')
  ctx.fillStyle=shade
  ctx.fillRect(0,0,image.width,image.height)
  place('Cabinet',-12,0,16.7,1,1,.72)
  sign(scene,'GRID',-12,1.95,16.917,1.1,.34,'#aa391d')

  // The command bunker has a concrete lid and a ramp below apron level.
  const lid=shaded(bevel(10.36,1.14,8.36,.02),0x818b93,(_,y)=>.91+y*.31)
  cement.shape(lid,null,21,.04,-2,1,1,1)
  bunkerFloor(cement)
  // A strip of concrete covers the edge between the lid and the ground.
  cement.box(0x8b959c,21,.02,-6.5,11.9,.1,.7)
  for(const side of [-1,1]) {
    cement.box(0x8b959c,21+side*5.55,.02,-2.1,.75,.1,8.2)
    cement.box(0x8b959c,21+side*4.05,.02,2.35,3.75,.1,.65)
  }
  mounted(sign(scene,'COMMAND   /   B2',21,.04,2.22,3.5,.68,'#13364b','#87eeff',2),.046)
  sign(scene,'TARGETS',21,-1.68,-5.12,.91,.5,'#16424b','#70ffdd')
  for(const x of [19,23]) {
    beam(0x60caff,x,-2.64,2,x,.36,10,.066)
    for(let j=0;j<5;j++) {
      const z=2.5+j*1.78,y=ground(21,z)+.38
      glass.box(0x77e4ff,x+(x===19?.21:-.21),y,z,.04,.12,.64)
      glow(scene,x+(x===19?.27:-.27),y,z,0x49bcff,.5)
    }
    for(const z of [-4,-1,1]) {
      box(steel,x,-.57,z,2.2,.08,.34)
      for(const side of [-1,1]) box(black,x+side*1.04,-.62,z,.1,.12,.26)
      ceilingStrip(glass,0xffe2b4,x,-.63,z,1.94,.05,.18)
      panelGlow(scene,x,-.69,z,2.6,1.5,0xffc27a,.34).rotation.x=Math.PI/2
    }
  }
  // Steel chassis have a rolled front edge. The rear is inside the rack.
  const frame=shaded(bevel(.94,2.24,.246,.016),0x243039,(u,y,z)=>z<0?.56:.97+y*.18)
  const tray=new T.BoxGeometry(.87,.186,.09,1,3,1),p=tray.attributes.position
  tray.setIndex(Array.from(tray.index.array.subarray(0,tray.groups[5].start)))
  for(let i=0;i<p.count;i++) {
    const y=p.getY(i),z=p.getZ(i)
    if(Math.abs(y)<.08) p.setY(i,Math.sign(y)*.079)
    else if(z>0) p.setZ(i,.031)
  }
  tray.computeVertexNormals()
  const pipe=new T.CylinderGeometry(.08,.08,7.7,10,1,true).rotateX(Math.PI/2)
  for(const side of [-1,1]) {
    for(let i=0;i<3;i++) {
      b.shape(pipe,steel,21+side*(3+.2*i),-.72,-1.98,1,1,1)
      const x=21+side*(1.6+i*1.06)
      b.shape(frame,null,x,-1.87,-5.69,1,1,1)
      for(let j=0;j<9;j++) {
        const light=.78+j*.045+.08*Math.cos(4*x+j)
        shaded(tray,0x4b5a64,(u,y,z)=>light*(z<0?.32:y>.08?1.68:y<-.08?.46:y>0?1.07:.87))
        b.shape(tray,null,x,-2.79+j*.23,-5.535,1,1,1)
        glass.box(j%3?0x5fffd7:0xff7342,x+.3,-2.79+j*.23,-5.48,.12,.055,.03)
      }
    }
  }
  return lamps
}

// A light beam that fades at its outline and with distance. The narrow end of the cone has v=1.
function shaft(color,opacity) {
  return new T.ShaderMaterial({
    uniforms:{color:{value:new T.Color(color)},opacity:{value:opacity}},
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
    vertexShader:`varying vec3 n,eye;
      varying float reach;
      void main() {
        vec4 view=modelViewMatrix*vec4(position,1.);
        n=normalMatrix*normal;
        eye=view.xyz;
        reach=uv.y;
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`uniform vec3 color;
      uniform float opacity;
      varying vec3 n,eye;
      varying float reach;
      void main() {
        float facing=abs(dot(normalize(n),normalize(eye)));
        gl_FragColor=vec4(color,opacity*facing*facing*reach*smoothstep(0.,2.,length(eye)));
        #include <colorspace_fragment>
      }`
  })
}

// The skids bear on the highest flat face. The snow above it compresses under the next crate.
function crateFit(geometry) {
  const {min,max}=geometry.boundingBox,{position}=geometry.attributes,order=geometry.index.array
  let lid=min.y
  for(let i=0;i<order.length;i+=3) {
    const y=position.getY(order[i])
    if(y>lid && y===position.getY(order[i+1]) && y===position.getY(order[i+2])) lid=y
  }
  return {width:max.x-min.x,depth:max.z-min.z,foot:min.y,rise:lid-min.y,cap:(max.y-lid)/2}
}

// The skids stretch down uneven slopes. The default sphere uses that large scale
// in every direction. Fit the cases once to avoid drawing a whole yard off screen.
function caseBounds(model) {
  if(!model) return
  model.computeBoundingSphere()
  const {center}=model.boundingSphere,{position}=model.geometry.attributes
  const point=new T.Vector3(),pose=new T.Matrix4()
  let radius=0
  for(let i=0;i<model.count;i++) {
    model.getMatrixAt(i,pose)
    for(let j=0;j<position.count;j++) {
      point.fromBufferAttribute(position,j).applyMatrix4(pose)
      radius=Math.max(radius,point.distanceToSquared(center))
    }
  }
  model.boundingSphere.radius=Math.sqrt(radius)+.001
}

// The two wires bend around one another. A narrow highlight follows the upper edge.
function chainLink(ctx) {
  for(const side of [1,-1]) for(const [y,width,color] of [[0,2.3,'#2e3b44'],[-.55,.9,'#acbbc2']]) {
    ctx.setTransform(side,0,0,1,side<0?64:0,y)
    ctx.beginPath()
    for(const x of [0,64]) {
      ctx.moveTo(x+16,-16)
      ctx.lineTo(x,-4)
      ctx.quadraticCurveTo(x-5,0,x,4)
      ctx.lineTo(x+32,28)
      ctx.quadraticCurveTo(x+37,32,x+32,36)
      ctx.lineTo(x,60)
      ctx.quadraticCurveTo(x-5,64,x,68)
      ctx.lineTo(x+16,80)
    }
    ctx.strokeStyle=color
    ctx.lineWidth=width
    ctx.stroke()
  }
}

// `rest` gives the browser time between two parts of the work. It fails if the player selected another chapter.
export async function scenery(scene,rest) {
  const first=level===kestrel,second=level===blackwing
  const models=new GLTFLoader()
  const snowy=first || second || level.id===8
  const loader=new T.TextureLoader()
  // Kestrel uses the ridge. Underground hides the sky behind rock.
  const horizon={2:'airbase',3:'harbour',4:'village',5:'canyon',7:'freight',8:'fortress'}[level.id]
  const textures=[horizon?'sky/'+horizon:'ridge','spruce','snow','granite','concrete','siding']
  if(snowy) textures.push('bark','branches')
  if(level.id===4) textures.push('bark','foliage','sycamore')
  const [props,terminals,contact,woods,maps,reliefs]=await Promise.all([
    models.loadAsync('./assets/field.glb'),models.loadAsync('./assets/props.glb'),level.id===4 && models.loadAsync('./assets/aurel.glb'),
    (snowy || level.id===4) && models.loadAsync('./assets/'+(snowy?'nature':'grove')+'.glb'),
    Promise.all(textures.map(name=>loader.loadAsync('./assets/'+name+'.webp'))),
    Promise.all(textures.map(name=>/snow|granite|concrete|siding|bark/.test(name) && loader.loadAsync('./assets/tex/'+name+'-n.webp'))),
    installModels(scene,path=>models.loadAsync(path)),loadSurfaces(level.surfaces)
  ])
  const named=file=>Object.fromEntries(file.scene.children.map(part=>[part.name,part]))
  const field=named(props),parts=named(terminals)
  // The file bounds include the empty corners above the controls and beside each antenna.
  for(const part of terminals.scene.children) part.geometry.computeBoundingSphere()
  await import('./vehicles.js').then(v=>v.finish(field,loader,maps[0]))
  thaw(field.Crate.geometry)
  if(contact) field.Aurel=contact.scene
  const nature=snowy?named(woods):null
  let seed=second?4517:1238
  const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const [skyMap,trees,powder,granite,concrete,siding,bark,sprays,sycamore]=maps
  for(const [i,map] of maps.entries()) {
    map.name=textures[i]
    map.colorSpace=T.SRGBColorSpace
    if(map!==skyMap && map!==trees && map!==sprays) {
      map.wrapS=map.wrapT=T.RepeatWrapping
      map.anisotropy=4
    }
    if(!reliefs[i]) continue
    reliefs[i].wrapS=reliefs[i].wrapT=T.RepeatWrapping
    relief.set(map.source,reliefs[i])
  }
  const wear=texture(512,ctx=>{
    ctx.fillStyle='#fff'
    ctx.fillRect(0,0,512,512)
    ctx.globalAlpha=.36
    ctx.drawImage(concrete.image,0,0,512,512)
    ctx.globalAlpha=.15
    ctx.drawImage(granite.image,0,0,512,512)
  })
  wear.wrapS=wear.wrapT=T.RepeatWrapping
  // Some materials show `wear` only until their own images arrive.
  relief.set(wear.source,plain)
  wear.anisotropy=4
  for(const part of [...props.scene.children,...terminals.scene.children]) {
    project(part.geometry,1.27)
    part.material.map=wear
    part.material.color.setScalar(2.13)
  }
  skyMap.wrapS=horizon?T.RepeatWrapping:T.MirroredRepeatWrapping
  skyMap.repeat.set(-2,1)
  skyMap.offset.x=second?.82:.55
  const dome=new T.CylinderGeometry(156,156,460,64,8,true)
  const {uv,position:wall}=dome.attributes
  for(let i=0;i<uv.count;i++) {
    // One straight band keeps the horizon. The other seven close the dome above 25 degrees.
    const row=uv.getY(i)*8
    if(row>0) {
      const tilt=(row-1)*Math.PI/14,r=row===8?0:Math.cos(tilt)
      wall.setXYZ(i,wall.getX(i)*r,68.25+161.75*Math.sin(tilt),wall.getZ(i)*r)
    }
    uv.setY(i,.5+wall.getY(i)/168)
  }
  const sky=mesh(scene,dome,
    new T.MeshBasicMaterial({map:skyMap,side:T.BackSide,fog:false}))
  // Keep the bright cloud edges at sunset. The harbour image also has fine rain
  // streaks that run the wrong way overhead, so sample a coarser mip there.
  const rain=level.id===3,sunset=[4,5,7].includes(level.id)
  const patch=rain?[.73,.842,.37,.24]:sunset?[.31,.842,.39,.24]:[.45,.875,.16,.18]
  sky.material.onBeforeCompile=shader=>{
    shader.uniforms.cloudPatch={value:new T.Vector4(...patch)}
    shader.uniforms.cloudMip={value:rain?2:0}
    const clouds='varying vec2 clouds;\n'
    shader.vertexShader='uniform vec4 cloudPatch;\n'+clouds+shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
      clouds=cloudPatch.xy+cloudPatch.zw*position.xz/(length(position)+position.y);`)
    shader.fragmentShader='uniform float cloudMip;\n'+clouds+shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 uvSky=vMapUv;
      float t=clamp((uvSky.y-.90625)/.1875,0.,1.);
      uvSky.y-=.09375*t*t;
      vec4 sky=texture2D(map,uvSky);
      if(t>0.) sky=mix(sky,textureLod(map,clouds,cloudMip),smoothstep(0.,1.,t));
      diffuseColor*=sky;`)
  }
  scene.background=new T.Color(0x5f758c)
  scene.fog=new T.FogExp2(0x94aabc,.0118)
  const ambient=new T.HemisphereLight(0xc9e0fc,first?0x798a9c:0x97afc7,second?.96:1.95)
  scene.add(ambient)
  const sun=new T.DirectionalLight(0xfff0df,1.69)
  sun.position.set(35,44,-26)
  if(second) {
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
    8:[0x859fc4,0x33455f,.021,0xaecfff,1.1,1.75]
  }[level.id]
  if(weather) {
    const [tint,haze,density,direct,power,fill]=weather
    // The painted skies already have the light of their hour.
    if(!horizon) sky.material.color.set(tint)
    scene.fog.color.set(haze)
    scene.background.set(haze)
    scene.fog.density=density
    sun.color.set(direct)
    sun.intensity=power
    ambient.intensity=fill
  }
  sun.castShadow=true
  const reach=level.id===5?100:first?112:84 // Chapter 1 starts 106 m from the middle.
  Object.assign(sun.shadow.camera,{left:-reach,right:reach,bottom:-104,top:104,near:.5,far:335})
  sun.shadow.mapSize.set(1536,1536)
  sun.shadow.bias=-.00035
  sun.shadow.normalBias=.045
  if(second) sun.target.position.x=25
  else if(first) sun.target.position.z=70
  else sun.target.position.set((level.east-31)/2,0,(level.south-38)/2)
  sun.position.multiplyScalar(2.6).add(sun.target.position)
  scene.add(sun,sun.target)
  const ice=batch(scene),stone=batch(scene),cement=batch(scene),metal=batch(scene),wood=batch(scene)
  // Snow would hide the small stones, so they have a material without a cover.
  const rubble=snowy?batch(scene):stone
  // The shader puts the snow on the rock and on its cap, so their triangles do not show at the snow line.
  for(const rock of rocks) stone.shape(rock.surface(level.id===5?0xb99c86:0xffffff),null,0,0,0,1,1,1)
  const frost=powder.clone()
  const land=!level.skipTerrain && terrain(scene,rng,level.id===3?concrete.clone():powder,trees,nature,bark,sprays)
  await rest()
  const b=batch(scene), glass=batch(scene), {box,beam}=b
  const cap=snowy?ice:cement,strip=wallStrip(),blade=roofBlade()
  const {place,finish}=fixtures(scene,parts,glass)
  const lights=[]
  const wire=texture(64,chainLink)
  wire.wrapS=wire.wrapT=T.RepeatWrapping
  wire.anisotropy=4
  const net=new T.MeshBasicMaterial({map:wire,side:T.DoubleSide,transparent:true,opacity:.62,depthWrite:false})
  // Each panel is flat. Only one side can face the camera.
  net.forceSinglePass=true
  net.color.copy(sun.color).lerp(ambient.color,.55).multiplyScalar(ambient.intensity*.6)
  const fenceRail=new T.CylinderGeometry(.038,.038,1,6,1,true)
  const fencePost=new T.CylinderGeometry(.058,.058,3.03,6)
  // The foot of each post sits below the lowest ripple of snow. Omit its hidden cap.
  fencePost.setIndex(Array.from(fencePost.index.array.subarray(0,fencePost.groups[2].start)))
  const aircraft=first?river(scene,b,glass,wood,field):null
  // Pier of the bridge.
  if(first) cement.box(0x9ca3a6,0,-1.6,103,4.6,2.9,22.6)
  const umbra=contactShade()
  if(second || level.id===5) mesh(field.Hauler,new T.PlaneGeometry(11,5),umbra,1.4,.048,0).rotation.x=-Math.PI/2
  if(second) freight(scene,b,glass,metal,field.Hauler)
  const rooms=cabins.map(c=>supplyRoom(scene,c,b,glass,cement,field.Supplies,place,parts))
  const crates=blocks.filter(o=>o.kind==='crate'),fit=crateFit(field.Crate.geometry)
  // Crates in a building have no snow.
  const [cases,dry]=[false,true].map(inside=>{
    const stacks=crates.reduce((n,o)=>n+(!!covered(o.x,o.z)===inside?Math.round(o.h/1.3):0),0)
    if(!stacks) return
    const model=new T.InstancedMesh(inside?thaw(field.Crate.geometry.clone(),0x46513f):field.Crate.geometry,field.Crate.material,stacks)
    model.castShadow=model.receiveShadow=true
    model.userData.next=0
    scene.add(model)
    return model
  })
  for(const {x,y,z,w,h,d,kind} of [...blocks,...cabins]) {
    if(['door','cache','hangar','jet','hauler','watchtower'].includes(kind)) continue
    if(kind==='radio') {
      place('Radio',x,y,z)
      display(scene,level.radio??(second?'LINK  /  BW 04':'REC  /  16:12'),x-.15,y+1.32,z+.108,.84,.43,'#291819','#ff9966',true)
      glow(scene,x+.6,y+2.24,z,0xff5c24,2.9)
      sign(scene,level.radio??(second?'DISPATCH':'REC  /  07'),x,y+.68,z+.413,1.34,.35)
    } else if(['pine','rail','container','trailer','cab'].includes(kind)) continue
    else if (kind==='fence') {
      const len=Math.max(w,d),side=w<d,n=Math.ceil(len/3),bottom=.14,top=2.65
      const panel=new T.PlaneGeometry(len,h)
      const {uv,position}=panel.attributes
      // Keep the bounds of the complete panel while trimming the wire to the two rails.
      panel.computeBoundingSphere()
      for(let j=0;j<uv.count;j++) {
        position.setY(j,bottom-h/2+(top-bottom)*uv.getY(j))
        uv.setXY(j,uv.getX(j)*len*10,uv.getY(j)*25)
      }
      mesh(scene,panel,net,x,h/2,z).rotation.y=side?Math.PI/2:0
      for(let j=0;j<=n;j++) {
        const t=(j/n-.5)*len
        b.shape(fencePost,0x768189,x+(side?0:t),1.445,z+(side?t:0),1,1,1)
      }
      const turn=new T.Quaternion().setFromUnitVectors(up,new T.Vector3(side?0:1,0,side?1:0))
      for(const level of [bottom,top,2.91]) b.shape(fenceRail,0x849198,x,level,z,1,len,1,turn)
    } else if(kind==='bunker'||kind==='wall') {
      roomWall(cement,x,y,z,w,h,d,kind==='bunker')
    } else if(kind==='cabin'||kind==='building') {
      const solid=kind==='building',wall=solid?0:.13
      if(solid) {
        const body=shaded(new T.BoxGeometry(w,h+.07,d,1,3,1),0xb9c7ce,(_,y)=>y< -h*.4?.48:y>h*.4?.66:1)
        cement.shape(body,null,x,(h-.07)/2,z,1,1,1)
      }
      b.shape(omitFaces(casing(w+.45,.24,d+.45,0x293640),2),null,x,h,z,1,1,1)
      roofCap(cap,snowy,x,h+.18,z,w+.53,.18,d+.53)
      const turn=new T.Quaternion().setFromAxisAngle(up,Math.PI)
      for(let j=-w/2;j<=w/2;j+=.65) {
        const u=T.MathUtils.clamp(j,-w/2+.025,w/2-.025)
        b.shape(strip,null,x+u,h*.5,z-d/2-wall,.05,h+.14,1,turn)
      }
      for(const side of [-1,1]) {
        turn.setFromAxisAngle(up,side*Math.PI/2)
        for(let j=-d/2;j<=d/2;j+=1.45) {
          const v=T.MathUtils.clamp(j,-d/2+.06,d/2-.06)
          b.shape(strip,null,x+side*(w/2+wall),h*.5,z+v,.12,h+.14,1,turn)
        }
      }
      if(solid) continue
      for(const side of [-1,1]) {
        const front=z+side*(d/2+.19)
        box(black,x+w*.25,h*.59,front,w*.36,1.12,.18)
        const sash=[[-.5,.23],[-.44,.88],[-.207,.26],[-.13,.84],[.11,1],[.42,.67],[.5,.14]]
        for(let i=0;i<4;i++) {
          const center=x+w*(.12+.086*i),tint=[0xe8b780,0xf7bd80,0xffd899,0xe7b079][i]
          const pane=litGlass(tint,rim,sash)
          if(side<0) pane.rotateY(Math.PI)
          glass.shape(pane,null,center,h*.59,front+side*.1,w*.073,.82,.06)
          box(steel,center,h*.59+.17,front+side*.14,w*.073,.045,.02)
        }
        panelGlow(scene,x+w*.25,h*.59,front+side*.21,w*.65,w*.377,0xffa450,.21).rotation.y=side>0?0:Math.PI
        // Not deeper than the glass: the eyes of the player come very close to this wall.
        box(steel,x+w*.25,h*.59-.55,front+side*.09,w*.39,.08,.09)
      }
      b.shape(omitFaces(casing(2.3,.83,1.65,0x465661),2,3),null,x-1,h+.66,z,1,1,1)
      roofCap(cap,snowy,x-1,h+1.12,z,2.36,.14,1.7)
      for(let j=0;j<6;j++) b.shape(blade,null,x-1,h+.4+j*.1,z+.84,1,1,1)
    } else if(kind==='crate') {
      const model=covered(x,z)?dry:cases,count=Math.round(h/1.3)
      let low=Math.min(...[-1,1].flatMap(u=>[-1,1].map(v=>ground(x+u*w/2,z+v*d/2))))
      // Include the low points of the one-metre snow grid and the inset train deck.
      if(first) for(let u=Math.floor(x-w/2);u<=Math.ceil(x+w/2);u++) {
        for(let v=Math.floor(z-d/2);v<=Math.ceil(z+d/2);v++) low=Math.min(low,ground(u,v)+snowRipple(u,v))
      }
      if(level.id===7) low-=.005
      // Only the bottom case reaches down into the slope. The other lids stay level.
      const scale=h/(count*fit.rise+fit.cap),pose=new T.Matrix4()
      for(let i=0;i<count;i++) {
        const base=i?y+i*fit.rise*scale:low,sy=i?scale:scale+(y-low)/fit.rise
        pose.makeScale(w/fit.width,sy,d/fit.depth)
        model.setMatrixAt(model.userData.next++,pose.setPosition(x,base-fit.foot*sy,z))
      }
    } else if(kind==='rock') {
      gravel(rubble,rng,{x,z,w,d},nature?.Chip.geometry)
    } else if(kind==='barrier') {
      barrier(cement,cap,snowy,x,y,z,w,d)
    } else if(kind==='desk') {
      const middle=consoleWidth({w}),end=(w-middle)/2
      place('Console',x,y,z,middle/1.1,h,d)
      if(end) for(const side of [-1,1]) place('Bay',x+side*(middle+end)/2,y,z,end,h,d)
      // Arms hold the master reels in front of the deck.
      if(level.id===7 && end) for(const side of [-.6,.6]) beam(black,x+side,y+.9,z+.3,x+side,y+1.21,z+.48,.022)
    } else if(kind==='pole') box(steel,x,h/2,z,w,h,d)
  }
  for(const [x,z] of level.towers) {
    lights.push(glow(scene,x,12.21,z,0xff3617,3.5))
    for(const side of [-1,1]) glow(scene,x+side,8.1,z+1.74,0xffba66,2.8).material.opacity=.48
  }
  const runway=second?airbase(scene,b,glass,cement,rng,place,umbra):null
  if(first) {
    const {x,z}=level.relay
    const relay=shaded(bevel(1.24,.83,.174,.024),0x27323a,(u,y,v)=>v>0?.52:.97+y*.54)
    b.shape(relay,null,x,1.55,z+.429,1,1,1)
    const panel=sign(scene,'CCTV  /  LINK',x,1.62,z+.34,1.12,.48,'#16424b','#70ffdd',2)
    mounted(panel,.005)
    panel.rotation.y=Math.PI
    for(let i=-1;i<=1;i++) glass.box(0xff9b36,x+.26*i,1.29,z+.34,.15,.06,.03)
    roomFloor(cement,7,-3,10,8,0x9ca3a6)
    b.shape(shaded(bevel(10.7,.28,8.7,.023),steel,(_,y)=>y<0?.8:1.22),null,7,3.68,-3,1,1,1)
    roofCap(ice,true,7,3.88,-3,10.76,.14,8.76)
    b.shape(shaded(bevel(2.1,1,.32,.014),0x222d35,(_,y)=>1-y*.53),null,7,3.08,1,1,1,1)
    mounted(sign(scene,'04',4,1.94,1.18,1.9,1.45,'#495966'),.035)
    mounted(sign(scene,'OPERATIONS',7,3.15,1.17,2.04,.51),.014)
    sign(scene,'ARCHIVE',7,1.32,-5.94,.88,.51,'#16424b','#70ffdd')
    for (const [x,z,text] of [[-11.1,11.63,'CCTV'],[-11,-15,'RDR']]) {
      place('Cabinet',x,0,z,.86)
      sign(scene,text,x,1.95,z+.297,.95,.34)
    }
    mounted(sign(scene,'SECURITY',-11.7,2.98,11.7,2.35,.61,'#af4028'),.074)
    mounted(sign(scene,'07',14.7,2.1,15.19,1.71,1.62),.064)
    // The pedestal of the radar stays clear of the dish. The turntable carries it.
    const stand=new T.CylinderGeometry(.34,.62,3.1,24,2,true)
    shaded(stand,0x65747d,(_,y)=>y< -1?.52:y>1?.76:1.11)
    b.shape(stand,null,-11,4.2,-18,1,1,1)
    const flange=new T.CylinderGeometry(1,1,1,24,3),p=flange.attributes.position
    for(let i=0;i<p.count;i++) {
      const u=p.getX(i),v=p.getY(i),w=p.getZ(i)
      if(Math.abs(v)>.4) p.setXYZ(i,u*.956,v,w*.956)
      else p.setY(i,Math.sign(v)*.38)
    }
    flange.computeVertexNormals()
    shaded(flange,0x485965,(_,y)=>1+y*.63)
    b.shape(flange,null,-11,2.8,-18,1.05,.3,1.05)
    b.shape(flange,null,-11,5.85,-18,.62,.26,.62)
    beam(steel,-11,5.9,-18,-11,6.46,-18,.24)
    for(let i=0;i<4;i++) {
      const u=Math.sin(i*Math.PI/2+.78),v=Math.cos(i*Math.PI/2+.78)
      beam(0x46525a,-11+u*.95,2.95,-18+v*.95,-11+u*.36,4.7,-18+v*.36,.06)
    }
    for(const [x,y,z,h] of [[9,4.6,-19,18],[-10,4,-4,9],[15,4.55,12,6]]) {
      tower(b,x,y,z,h)
      lights.push(glow(scene,x,y+h+1.6,z,0xff3316,3))
    }
    // Suspended supply lines between the lights and the radio masts.
    for(const [x,y,z,u,v,w] of [[-17.5,5.5,18,-17,5.5,1],[-17,5.5,1,-10,8,-4],
      [3,5.5,18,15,8,12],[15,8,12,26,5.5,2],[26,5.5,2,15,5.5,-26],[15,5.5,-26,9,9,-19]]) {
      const path=new T.QuadraticBezierCurve3(new T.Vector3(x,y,z),
        new T.Vector3((x+u)/2,(y+v)/2-2.5,(z+w)/2),new T.Vector3(u,v,w))
      b.shape(new T.TubeGeometry(path,14,.032,5),black,0,0,0,1,1,1)
    }
  }
  for(const [x,z] of level.lamps) {
    place('Lamp',x,0,z)
    glow(scene,x,5.43,z+.28,0xffac52,3.4).onBeforeRender=faceLamp
  }
  const exit=objectives.at(-1),post=exitPost()
  for(const z of [exit.z-2,exit.z+2]) for(const x of [exit.x-2,exit.x+2]) {
    b.shape(post,null,x,0,z,1,1,1)
    const beacon=glow(scene,x,.89,z,0x29ffaf,2)
    beacon.material.opacity=.74
    beacon.onBeforeRender=faceLamp
  }
  if(first || second) winterGrass(b,rng,land)
  await rest()
  caseBounds(cases)
  caseBounds(dry)
  const grove=level.id===4 && {...named(woods),bark,sprays,sycamore}
  if(level.id===3) reflectSky(skyMap,level.lamps.map(([x,z])=>new T.Vector3(x,5.43,z+.28)))
  const animate=level.build?.({scene,T,bevel,faceLamp,omitFaces,mounted,shaded,grove,surface,shaft,splitWindow,panelGlow,b,stone,metal,glass,cement,ice,field,granite,trees,wear,glow,group,mesh,sign,batch,tower,texture,rng,lights,ground,blocks,sky,sun,ambient})
  await rest()
  finish()
  const panes=glass.finish()
  if(panes) panes.material=new T.MeshBasicMaterial({vertexColors:true})
  await rest()
  stone.finish(granite,3,{rock:true,cover:snowy?[0xdbe5ef,.5]:undefined})
  if(snowy) rubble.finish(granite,3,{rock:true,beds:[1.82,1.4],cover:[0xabbac4,.925]})
  await rest()
  ice.finish(frost,5)?.material.emissive.set(0x414a55)
  await rest()
  cement.finish(concrete)
  await rest()
  siding.repeat.x=.5
  const panels=metal.finish(siding,second?2.8:2.6)
  if(panels) panels.material.defines.ENAMEL=second?1:2
  if(first) finishDeck(wood)
  await rest()
  b.finish()
  // Keep authored display colours, sky and additive lights independent of exposure.
  scene.traverse(({material})=>{
    if(material?.isMeshBasicMaterial || material?.isSpriteMaterial) material.toneMapped=false
  })
  return {sky,lights,rooms,runway,aircraft,animate,wear,pickups:pickupView(scene,field,umbra),dish:first?radar(scene):null}
}
