import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { installModels, thaw } from './models.js'
import { finishes, loadSurfaces, project, reflectSky, surfaces, weathered } from './surfaces.js'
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
function sign(scene,text,x,y,z,w,h,bg='#14212c',fg='#f4f3df') {
  // The label of a desk is shown on its screen.
  const desk=blocks.find(b=>b.kind==='desk' && Math.abs(b.x-x)<.01 && Math.abs(b.z-z)<.1)
  if(desk) return display(scene,text,x,desk.y+1.345*desk.h,desk.z+.026*desk.d,.965*consoleWidth(desk)/1.1,.53*desk.h,bg,fg,level.id>6)
  // Bright coloured text is a screen. All other signs are painted: they have a frame, screws and dirt, and they need light.
  const tones=[1,3,5].map(i=>parseInt(fg.slice(i,i+2),16)),painted=Math.max(...tones)-Math.min(...tones)<96
  const wide=384,high=Math.round(wide*h/w)
  const map=texture(wide,ctx=>{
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
  },high)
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
    colors.push(.84*shade,.92*shade,shade)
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

function terrain(scene,rng,map,branches,nature,bark,sprays) {
  const wide=level.east+111,deep=level.south+118,cx=(level.east-31)/2,cz=(level.south-38)/2
  // One metre between the points in the play area. The land outside needs fewer points.
  function lines(from,to,near,far) {
    const list=[]
    for(let at=from;at<to;at+=at<near-3?Math.min(4,near-at):at<far?1:4) list.push(at)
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
    const ripple=!roughSnow?0:Math.sin(x*1.2+z*.6)*.035+Math.cos(z*1.8-x*.61)*.03
    // Draw the river bed below the bridge and the yard below the truck. Movement keeps the deck and the truck floor.
    const bed=level===kestrel && Math.abs(x)<3 && z>92 && z<114, bay=level===blackwing && x>69 && x<79 && Math.abs(z-7)<1.6
    pos.setXYZ(i,x,(bay?0:ground(bed?3:x,z))+rough*(Math.sin(x*.2+z*.1)*.24+rng()*.13)+ripple,z)
    const road=level===blackwing?x>29 || Math.abs(x)<7:
      level!==kestrel?false:z>50?Math.abs(x-3*Math.sin(z*.09))<2.9:Math.min(Math.abs(x),Math.abs(z-5),Math.abs(z+12))<3 && z<25 && z> -25 && Math.abs(x)<25
    const shade=road?.58+rng()*.17:.81+rng()*.13
    const ice=level===kestrel && z>=98 && z<=108 && Math.abs(x)<26
    colors.push(shade*(ice?.35:.84),shade*(ice?.62:.92),shade*(ice?.73:1))
  }
  // The full grid used two random values for each point. Skip the rest, so that the trees keep their places.
  for(let i=pos.count*2;i<(wide+1)*(deep+1)*2;i++) rng()
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.computeVertexNormals()
  map.repeat.set(wide/5,deep/5)
  const material=surface(map,true,level.id===5?finishes.sand:finishes[map.name])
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
}

function gravel(stone,rng,{x,z,w,d},chip) {
  for(let i=0;i<26;i++) {
    const a=rng()*Math.PI*2,r=.08+rng()**3*.53
    const u=x+Math.cos(a)*w*.52,v=z+Math.sin(a)*d*.53
    if(chip) stone.shape(chip,0xabb2b8,u,ground(u,v),v,r,r*.78,r*1.2,new T.Quaternion().setFromAxisAngle(up,a))
    else stone.stone(level.id===5?0xd9bda6:0xabb2b8,u,ground(u,v),v,r,r*.78,r*1.2)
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

function archive(scene,b,glass) {
  const {atlas,paint,decals}=surfaces(texture)
  const art=decals(scene,atlas(512,[
    ['chart',320,224,paint.chart({title:'BLACKWING'})],
    ['meters',192,128,paint.panel()],
    ['grille',128,64,paint.grille()],
    ['pool',64,64,paint.soft({colour:[156,220,248],alpha:.32})],
    ['wash',64,64,paint.soft({colour:[165,215,236],alpha:.42,shape:'band'})]
  ]))
  art.slab(b,steel,'chart',5,1.94,-6.79,2.1,1.48)
  art.slab(b,black,'meters',9,1.95,-6.79,1.8,1.2)
  for(const x of [5,9]) {
    art.quad('grille',x,.47,-6.8,1.15,.44)
    b.box(black,x,2.82,-6.64,2.24,.11,.4)
    glass.box(0xccf2ff,x,2.753,-6.66,2.07,.04,.17)
    art.light('wash',x,1.84,-6.74,2.4,1.82)
    art.light('pool',x,.039,-5.33,3.7,2.96,0,-Math.PI/2)
  }
  art.finish()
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

function supplyRoom(scene,{x,z,w,d,h,door,cache},b,glass,cement,supplies,place,{Shutter}) {
  const teal=0x52ffd7
  cement.box(0x8d9698,x,.025,z,w,.05,d)
  cement.box(0xa9afae,x,h-.05,z,w-.1,.05,d-.1)
  for(const side of [-1,1]) b.box(steel,x+side*w*.3,h-.12,z,.09,.1,d-.2)
  b.box(black,door.x,(h+2.45)/2,door.z,1.86,h-2.45,.28)
  place('Frame',door.x,0,door.z)
  glass.box(teal,door.x,2.482,door.z+.3,1.75,.045,.03)
  // The shutter slides inside the wall. The case remains after collection.
  const shutter=group(scene,door.x,0,door.z)
  mesh(shutter,Shutter.geometry,Shutter.material).receiveShadow=true
  sign(shutter,'+ SUPPLY',0,1.42,.125,1.21,.42,'#103732','#8affdc')
  place('Shelf',x,0,cache.z)
  glass.box(0xffe6bd,x,h-.16,z,2.7,.1,.36)
  sign(scene,'FIELD SUPPLIES',x,2.19,z-d/2+.15,2.53,.48)
  const stock=group(scene,x,.9,cache.z)
  stock.add(supplies.clone())
  glow(stock,0,-.2,.54,teal,.72).material.opacity=.45
  return {shutter,stock}
}

// Long dark fibres on grey wood. The vertex colours give the tone of each plank.
function boards() {
  const grain=texture(256,ctx=>{
    ctx.fillStyle='#b9b2aa'
    ctx.fillRect(0,0,256,256)
    for(let i=0;i<900;i++) {
      const y=i*73%256,x=i*151%256,w=60+i*37%180
      ctx.fillStyle=i%3?'#2a201b2e':'#ffffff26'
      for(const u of [0,-256]) ctx.fillRect(x+u,y,w,1+i%2)
    }
  })
  grain.wrapS=grain.wrapT=T.RepeatWrapping
  grain.anisotropy=4
  return grain
}
function river(scene,b,glass,wood,{Kite,Rotor,Fan}) {
  // The deck and ice below share the same heights as movement and ballistics.
  for(let i=0;i<60;i++) wood.box([0x8d7562,0x6f5b4b,0x7d6857,0x94806f][i*7%4],0,-.035-(i*5%7)*.003,91.2+i*.4,5.4,.22,.375)
  for(const [kind,x,y,z,w,h,d] of kestrel.bridgeRails) {
    if(kind==='lamp') {
      glass.box(0xffb044,x,y,z,w,h,d)
      glow(scene,x,y+.05,z,0xff8424,2.5)
    } else {
      b.box(kind==='bar'?paint:steel,x,y,z,w,h,d)
      if(kind==='post' && z<114.5) b.beam(steel,x,.14,z,x,-2.85,z+2.875,.12)
    }
  }
  for(const side of [-1,1]) {
    for(const z of [169,179]) {
      const a=3+side*4.25,y=ground(a,z)
      // A burning signal flare in the snow.
      b.beam(0x9c3a26,a,y-.08,z,a+side*.05,y+.36,z+.03,.035)
      b.beam(0xe6e0d0,a+side*.036,y+.24,z+.02,a+side*.042,y+.29,z+.024,.039)
      glass.box(0xffd9b0,a+side*.054,y+.39,z+.032,.05,.07,.05)
      burn(scene,a+side*.06,z+.03,.46,0xff4f20,3)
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
      if(w>d && !layer) sign(scene,'BW  /  '+(210+i),x+w/2+.06,y+.4,z,1.3,.36).rotation.y=Math.PI/2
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
  for(const [x,z] of [[62,10],[51.8,-14.9],[37,10],[74,-23]]) {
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

function airbase(scene,b,glass,cement,rng,place,umbra) {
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
      ctx.fillStyle=i%2?'#ffffff12':'#060c1530'
      ctx.fillRect(rng()*512,rng()*2048,1+rng(),1+rng())
    }
    ctx.fillStyle='#0d101720'
    for(let i=0;i<180;i++) ctx.fillRect((i%2?174:317)+rng()*24,rng()*2010,1+rng()*3,40+rng()*210)
  },2048)
  surface.anisotropy=8
  const runway=mesh(scene,new T.PlaneGeometry(14,60).rotateX(-Math.PI/2),
    weathered(new T.MeshLambertMaterial({map:surface}),{stain:[.3,.34,.3,.2],polish:[.02,.55,0]}),0,.04,-8)
  runway.receiveShadow=true
  const lamps=group(scene),bulbs=batch(lamps)
  for(const side of [-1,1]) {
    for(let z=-37;z<21;z+=3.6) {
      box(steel,side*6.78,.13,z,.19,.2,.19)
      bulbs.box(0x96eeff,side*6.78,.28,z,.16,.16,.16)
      glow(lamps,side*6.78,.33,z,0x26bfff,1.1)
    }
  }
  bulbs.finish().material=new T.MeshBasicMaterial({vertexColors:true})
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
  place('Cabinet',-12,0,16.7,1,1,.72)
  sign(scene,'GRID',-12,1.95,16.917,1.1,.34,'#aa391d')

  // The command bunker has a concrete lid and a ramp below apron level.
  cement.box(0x707c87,21,.04,-2,10.36,1.14,8.36)
  cement.box(0x83898c,21,-3.07,-2,10,.18,8)
  // A strip of concrete covers the edge between the lid and the ground.
  cement.box(0x8b959c,21,.02,-6.5,11.9,.1,.7)
  for(const side of [-1,1]) {
    cement.box(0x8b959c,21+side*5.55,.02,-2.1,.75,.1,8.2)
    cement.box(0x8b959c,21+side*4.05,.02,2.35,3.75,.1,.65)
  }
  sign(scene,'COMMAND   /   B2',21,.04,2.22,3.5,.68,'#13364b','#87eeff')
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
      glass.box(0xffe2b4,x,-.63,z,1.94,.05,.18)
      glow(scene,x,-.72,z,0xffc27a,2.6).material.opacity=.34
    }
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
  const dome=new T.CylinderGeometry(156,156,460,64,22,true)
  const {uv,position:wall}=dome.attributes
  for(let i=0;i<uv.count;i++) {
    // Fold the clouds back above the top of the image. With 22 rows, one row of vertices is exactly at that edge.
    const v=.5+(uv.getY(i)-.5)*460/168
    uv.setY(i,v>.999?1-(v-1)*(first?.3:.4):v)
    // Above the image, the wall curves in to a closed top.
    const height=(wall.getY(i)-83.6)/146.4
    if(height>0) {
      const r=Math.sqrt(Math.max(0,1-height*height))
      wall.setX(i,wall.getX(i)*r)
      wall.setZ(i,wall.getZ(i)*r)
    }
  }
  const sky=mesh(scene,dome,
    new T.MeshBasicMaterial({map:skyMap,side:T.BackSide,fog:false}))
  // The image runs to one point at the top. A soft spot in the mean colour of the upper edge hides that.
  const edge={1:0x758ba2,2:0x24415d,3:0x253f4a,4:0xf0b09b,5:0xf37a42,7:0xde7e6f,8:0x294a69}[level.id]??0
  const spot=texture(64,ctx=>{
    const fade=ctx.createRadialGradient(32,32,0,32,32,32)
    for(const [at,alpha] of [[0,1],[.4,.95],[.7,.5],[1,0]]) fade.addColorStop(at,'rgba(255,255,255,'+alpha+')')
    ctx.fillStyle=fade
    ctx.fillRect(0,0,64,64)
  })
  mesh(sky,new T.CircleGeometry(95,32).rotateX(Math.PI/2),new T.MeshBasicMaterial({map:spot,color:edge,transparent:true,depthWrite:false,fog:false}),0,198,0)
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
  for(const rock of rocks) stone.shape(rock.geometry,level.id===5?0xb99c86:0xffffff,0,0,0,1,1,1)
  const frost=powder.clone()
  if(!level.skipTerrain) terrain(scene,rng,level.id===3?concrete.clone():powder,trees,nature,bark,sprays)
  await rest()
  const b=batch(scene), glass=batch(scene), {box,beam}=b
  const cap=snowy?ice:cement,capColor=snowy?0xffffff:0x939ea9
  const {place,finish}=fixtures(scene,parts,glass)
  const lights=[]
  const wire=texture(64,ctx=>{
    ctx.strokeStyle='#253743'
    ctx.lineWidth=3
    ctx.beginPath()
    ctx.moveTo(0,0); ctx.lineTo(64,64); ctx.moveTo(64,0); ctx.lineTo(0,64); ctx.stroke()
  })
  wire.wrapS=wire.wrapT=T.RepeatWrapping
  const net=new T.MeshBasicMaterial({map:wire,side:T.DoubleSide,transparent:true,opacity:.58,depthWrite:false})
  const aircraft=first?river(scene,b,glass,wood,field):null
  // Pier of the bridge.
  if(first) cement.box(0x9ca3a6,0,-1.6,103,4.6,2.9,22.6)
  const umbra=contactShade()
  if(second || level.id===5) mesh(field.Hauler,new T.PlaneGeometry(11,5),umbra,1.4,.048,0).rotation.x=-Math.PI/2
  if(second) freight(scene,b,glass,metal,field.Hauler)
  const rooms=cabins.map(c=>supplyRoom(scene,c,b,glass,cement,field.Supplies,place,parts))
  const crates=blocks.filter(o=>o.kind==='crate')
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
      cap.box(capColor,x,h+.18,z,w+.53,.18,d+.53)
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
        // The light lies flat on the wall. A sprite would turn to the player and come through the wall.
        const shine=mesh(scene,new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:flare,color:0xff922e,blending:T.AdditiveBlending,transparent:true,depthWrite:false,fog:false}),x+w*.25,h*.59,front+side*.21)
        shine.rotation.y=side>0?0:Math.PI
        shine.scale.setScalar(w*.65)
        shine.material.opacity=.38
        shine.scale.y*=.58
        // Not deeper than the glass: the eyes of the player come very close to this wall.
        box(steel,x+w*.25,h*.59-.55,front+side*.09,w*.39,.08,.09)
      }
      box(steel,x-1,h+.66,z,2.3,.83,1.65)
      cap.box(capColor,x-1,h+1.12,z,2.36,.14,1.7)
      for(let j=0;j<6;j++) box(black,x-1,h+.4+j*.1,z+.84,2,.045,.05)
    } else if(kind==='crate') {
      // On a slope, no corner stands above the ground.
      const low=Math.min(...[-1,1].flatMap(u=>[-1,1].map(v=>ground(x+u*w/2,z+v*d/2))))
      for(let i=0;i<Math.round(h/1.3);i++) {
        const model=covered(x,z)?dry:cases
        model.setMatrixAt(model.userData.next++,new T.Matrix4().makeTranslation(x,low+i*1.24+.62,z))
      }
    } else if(kind==='rock') {
      gravel(rubble,rng,{x,z,w,d},nature?.Chip.geometry)
    } else if(kind==='barrier') {
      cement.box(0xdbdddf,x,.54,z,w,1.08,d)
      cap.box(capColor,x,1.15,z,w+.04,.16,d+.04)
      for(let j=-w/2+.25;j<w/2;j+=.65) box(paint,x+j,.87,z,.31,.23,d+.03)
    } else if(kind==='desk') {
      const middle=consoleWidth({w}),end=(w-middle)/2
      place('Console',x,y,z,middle/1.1,h,d)
      if(end) for(const side of [-1,1]) place('Bay',x+side*(middle+end)/2,y,z,end,h,d)
      // Arms hold the master reels in front of the deck.
      if(level.id===7 && end) for(const side of [-.27,.27]) beam(black,x+side,y+.92,z+.3,x+side,y+1.21,z+.48,.035)
    } else if(kind==='pole') box(steel,x,h/2,z,w,h,d)
  }
  for(const [x,z] of level.towers) {
    lights.push(glow(scene,x,12.21,z,0xff3617,3.5))
    for(const side of [-1,1]) glow(scene,x+side,8.1,z+1.74,0xffba66,2.8).material.opacity=.48
  }
  const runway=second?airbase(scene,b,glass,cement,rng,place,umbra):null
  if(first) {
    const {x,z}=level.relay
    box(black,x,1.55,z+.43,1.24,.83,.16)
    sign(scene,'CCTV  /  LINK',x,1.62,z+.34,1.12,.48,'#16424b','#70ffdd').rotation.y=Math.PI
    for(let i=-1;i<=1;i++) glass.box(0xff9b36,x+.26*i,1.29,z+.34,.15,.06,.03)
    cement.box(0x9ca3a6,7,0,-3,10,.06,8)
    box(steel,7,3.68,-3,10.7,.28,8.7)
    ice.box(0xffffff,7,3.88,-3,10.76,.14,8.76)
    box(black,7,3.08,1,2.1,1,.32)
    sign(scene,'04',4,1.94,1.18,1.9,1.45,'#495966')
    sign(scene,'OPERATIONS',7,3.15,1.17,2.04,.51)
    archive(scene,b,glass)
    sign(scene,'ARCHIVE',7,1.32,-5.94,.88,.51,'#16424b','#70ffdd')
    for (const [x,z,text] of [[-11.1,11.63,'CCTV'],[-11,-15,'RDR']]) {
      place('Cabinet',x,0,z,.86)
      sign(scene,text,x,1.95,z+.297,.95,.34)
    }
    sign(scene,'SECURITY',-11.7,2.98,11.7,2.35,.61,'#af4028')
    sign(scene,'07',14.7,2.1,15.19,1.71,1.62)
    // The pedestal of the radar stays clear of the dish. The turntable carries it.
    b.shape(new T.CylinderGeometry(.34,.62,3.1,10),0x5d6b74,-11,4.2,-18,1,1,1)
    b.shape(new T.CylinderGeometry(1,1,1,16),steel,-11,2.8,-18,1.05,.3,1.05)
    b.shape(new T.CylinderGeometry(1,1,1,16),steel,-11,5.85,-18,.62,.26,.62)
    beam(steel,-11,5.9,-18,-11,6.8,-18,.24)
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
      let last=[x,y,z]
      for(let i=1;i<=10;i++) {
        const f=i/10,point=[x+(u-x)*f,y+(v-y)*f-5*f*(1-f),z+(w-z)*f]
        beam(black,...last,...point,.032)
        last=point
      }
    }
  }
  for(const [x,z] of level.lamps) {
    place('Lamp',x,0,z)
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
      beam([0x7d7a62,0x918a6c,0x6b6d58][i%3],a,y-.08,c,a+rng()*.5,y+rng()*.76,c+.1,.007)
    }
  }
  await rest()
  const grove=level.id===4 && {...named(woods),bark,sprays,sycamore}
  if(level.id===3) reflectSky(skyMap,level.lamps.map(([x,z])=>new T.Vector3(x,5.43,z+.28)))
  const animate=level.build?.({scene,T,grove,surface,shaft,b,stone,metal,glass,cement,ice,field,granite,trees,wear,glow,group,mesh,sign,batch,tower,texture,rng,lights,ground,blocks,sky,sun,ambient})
  await rest()
  finish()
  const panes=glass.finish()
  if(panes) panes.material=new T.MeshBasicMaterial({vertexColors:true})
  await rest()
  stone.finish(granite,3,{rock:true,cover:snowy?[0xdbe5ef,.5]:undefined})
  if(snowy) rubble.finish(granite,3,{rock:true,cover:[0,9]})
  await rest()
  ice.finish(frost,5)?.material.emissive.set(0x414a55)
  await rest()
  cement.finish(concrete)
  await rest()
  metal.finish(siding,2.6)
  if(first) wood.finish(boards(),1.5,{...finishes.planks,flat:true})
  await rest()
  b.finish()
  // Keep authored display colours, sky and additive lights independent of exposure.
  scene.traverse(({material})=>{
    if(material?.isMeshBasicMaterial || material?.isSpriteMaterial) material.toneMapped=false
  })
  return {sky,lights,rooms,runway,aircraft,animate,wear,pickups:pickupView(scene,field,umbra),dish:first?radar(scene):null}
}
