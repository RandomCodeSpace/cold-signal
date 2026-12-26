import { finishes } from './surfaces.js'

// The train is the frame of reference for movement, gunfire and checkpoints.
const cars=[112,92,72,52,32,12,-8,-28]
const freightBoxes=[
  [0,104,4.8,5,3.2],[-1.5,93,4.8,8,3.4],[1.2,83,4.6,4.8,3.4],
  [-1.6,60,4.9,6,3.2],[1.6,46,4.8,8,3.4],[0,23,4.7,5,3.5],
  [-1.5,-5,5,5,2.9],[1.4,-16,5,6,3.5]
]
const rails=[-1,1].map(side=>['sill',side*4.55,42,.17,160,.16])

// Project the merged batch once. Keep the shared wear map until both images arrive.
export function finishSurface(T,parts,wear,name,metres,gain=1,look=finishes[name]) {
  const model=parts.finish(wear,metres,look),{material}=model
  const loader=new T.TextureLoader()
  Promise.all(['','-n'].map(s=>loader.loadAsync('./assets/tex/'+name+s+'.webp'))).then(([map,normalMap])=>{
    for(const t of [map,normalMap]) t.wrapS=t.wrapT=T.RepeatWrapping
    map.anisotropy=4
    map.colorSpace=T.SRGBColorSpace
    material.color.setScalar(gain)
    material.map=map
    material.normalMap=normalMap
    material.needsUpdate=true
  }).catch(error=>console.warn('Using fallback for '+name,error))
  return model
}

// Cut all wagon markings from a single sheet, including the route numbers.
function markings(T,scene,mesh,texture) {
  const map=texture(1024,ctx=>{
    ctx.fillStyle='#fffbe8'
    ctx.textBaseline='middle'
    // A trace of paint keeps the letter edges light in the small mipmaps.
    ctx.globalAlpha=.008
    ctx.fillRect(0,0,1024,1024)
    ctx.globalAlpha=1
    for(let i=0;i<8;i++) {
      const y=i*128
      ctx.font='bold 116px monospace'
      ctx.fillText('0'+(8-i),15,y+66,134)
      ctx.font='bold 54px monospace'
      ctx.fillText('DF  '+(48510+17*i)+' - '+(i+1),226,y+35)
      ctx.font='bold 41px monospace'
      ctx.fillText('TARE  26 400 KG',230,y+96)
      // Place the stencil breaks through the counters, clear of the thin strokes.
      for(const x of [47,114]) ctx.clearRect(x,y,3,128)
      for(let x=242;x<650;x+=65) ctx.clearRect(x,y,2,67)
      for(let x=242;x<620;x+=49) ctx.clearRect(x,y+67,2,61)
    }
  })
  map.anisotropy=4
  const positions=[],uv=[]
  function stamp(i,x,y,z,side,serial=false) {
    const w=serial?1.32:.54,h=serial?.38:.45
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]) {
      const d=(u-.5)*w
      positions.push(x+(side?0:d),y+(v-.5)*h,z-side*d)
      uv.push((serial?220+u*450:u*160)/1024,1-(i+1-v)/8)
    }
  }
  function finish() {
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.computeVertexNormals()
    mesh(scene,g,new T.MeshLambertMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}))
  }
  return {stamp,finish}
}

// The bottoms of the plates and the backs of the bolted fittings are buried.
function openBase(g) {
  const n=g.attributes.normal
  g.setIndex(Array.from(g.index.array).filter(i=>n.getY(i)>-.999))
  g.clearGroups()
  return g
}

// Pressed steel narrows at the exposed face. Turn the same section to face the doors.
function pressing(T) {
  const g=new T.BoxGeometry(),p=g.attributes.position
  for(let i=0;i<p.count;i++) if(p.getY(i)>0) p.setXYZ(i,p.getX(i)*.73,.5,p.getZ(i)*.73)
  g.computeVertexNormals()
  return g
}

function markerLens(T,bevel) {
  const lens=bevel(.18,.098,.19,.023),{position,normal}=lens.attributes,colors=[]
  for(let i=0;i<position.count;i++) {
    const y=position.getY(i)
    const c=normal.getY(i)>.8?0xff9b54:y<0?0xb82610:Math.abs(normal.getX(i))>.9?0xf94a19:0xff712c
    new T.Color(c).toArray(colors,3*i)
  }
  lens.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return lens
}

// The tread darkens where it meets the sill and the end plates.
function floorPlate(T) {
  const g=new T.BoxGeometry(1,1,1,3,1,3),p=g.attributes.position,colors=[]
  const steel=new T.Color(0xe5e5e4)
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),z=p.getZ(i)
    if(Math.abs(x)<.5) p.setX(i,2.5*x)
    if(Math.abs(z)<.5) p.setZ(i,2.85*z)
    steel.clone().multiplyScalar((Math.abs(x)===.5?.54:1)*(Math.abs(z)===.5?.61:1)).toArray(colors,i*3)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return g
}

// The sliding sheet returns into its frame. Rain streaks the paint at the guides and sill.
function vanPanel(T,paint,serial,sliding=false) {
  const g=sliding?new T.PlaneGeometry(1,1,3,3).rotateY(Math.PI/2):openBase(new T.BoxGeometry(1,1,1,6,3))
  const p=g.attributes.position,coat=new T.Color(paint),oxide=new T.Color(0x804329),colors=[]
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),edge=Math.abs(sliding?z:x)===.5
    const wear=.5+.5*Math.sin(serial*3+17*x+21*z+5*y)
    let light=y===-.5?.29:y===.5?.52:1.04+.13*y+.09*wear
    if(Math.abs(y)<.5) p.setY(i,2.22*y)
    if(sliding) {
      if(!edge) p.setZ(i,z*2.77)
      p.setX(i,edge || Math.abs(y)===.5?.41:.5)
    } else if(!edge) {
      if(x) p.setX(i,Math.sign(x)*(Math.abs(x)>.25?.41:.028))
      else if(z>0) {
        p.setZ(i,.498)
        light*=.48
      }
    }
    const rust=(edge?.33:y===-.5?.46:.02)*wear
    coat.clone().lerp(oxide,rust).multiplyScalar(light*(edge?.56:1)).toArray(colors,3*i)
  }
  g.computeVertexNormals()
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return g
}

// The paint fails first at the welded corners. The middle of each rail still has its coat.
function vanRail(T,paint,serial) {
  const g=new T.BoxGeometry(1,1,1,1,1,3),p=g.attributes.position,colors=[]
  const zinc=new T.Color(paint),rust=new T.Color(0x9e572d)
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),end=Math.abs(z)===.5
    if(!end) p.setZ(i,z*2.46)
    const stain=.79+.19*Math.sin(5*x+37*z+serial)
    zinc.clone().lerp(rust,(end?.91:.16)*stain).multiplyScalar(.75+.65*y).toArray(colors,3*i)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return g
}

// Window glass with a reflection of the evening sky.
function glazing(T) {
  const pane=new T.PlaneGeometry(1,1,3,2).toNonIndexed(),{position}=pane.attributes,shades=[]
  const low=new T.Color(0x18222c),high=new T.Color(0xc08a80)
  for(let i=0;i<position.count;i++) {
    const t=.5+.7*position.getY(i)-.45*position.getX(i)
    low.clone().lerp(high,Math.min(1,Math.max(0,t))**2.2).toArray(shades,i*3)
  }
  pane.setAttribute('color',new T.Float32BufferAttribute(shades,3))
  return pane
}

// The cab fittings sit against a plate. Only the exposed face turns in.
function fitting(T,w,h,d,r) {
  const g=openBase(new T.BoxGeometry(w,d,h)).rotateX(Math.PI/2),p=g.attributes.position
  for(let i=0;i<p.count;i++) if(p.getZ(i)>0) {
    const x=p.getX(i),y=p.getY(i)
    p.setXY(i,x-Math.sign(x)*r,y-Math.sign(y)*r)
  }
  g.computeVertexNormals()
  return g
}

// The row at the centre of a turned face needs only one triangle per sector.
function turnedPart(T,rows,steps) {
  const g=new T.LatheGeometry(rows.map(([r,h])=>new T.Vector2(r,h)),steps)
  const colors=[],n=rows.length
  for(let i=0;i<g.attributes.position.count;i++) new T.Color(rows[i%n][2]).toArray(colors,i*3)
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  if(!rows[n-1][0]) {
    const indices=g.index.array,order=[]
    for(let i=0;i<indices.length;i+=6) {
      order.push(indices[i],indices[i+1],indices[i+2])
      if(indices[i+3]%n!==n-1) order.push(indices[i+3],indices[i+4],indices[i+5])
    }
    g.setIndex(order)
  }
  return g
}

// The lower fold of each louvre faces the player. Its top enters the recess.
function louvre(T) {
  const g=new T.BufferGeometry(),points=[],colors=[]
  for(const x of [-.5,.5]) for(const [y,z,paint] of [[.5,-.5,0x273238],[-.29,.5,0xa4afb1],[-.5,.5,0x48545b]]) {
    points.push(x,y,z)
    new T.Color(paint).toArray(colors,colors.length)
  }
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex([0,2,1,3,4,5,0,1,4,0,4,3,1,2,5,1,5,4,2,0,3,2,3,5])
  const faces=g.toNonIndexed()
  faces.computeVertexNormals()
  return faces
}

function windscreen(T) {
  const pane=new T.PlaneGeometry(1,1,3,3),p=pane.attributes.position,colors=[]
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),edge=Math.abs(x)===.5 || Math.abs(y)===.5
    p.setXY(i,Math.abs(x)<.5?x*2.8:x,Math.abs(y)<.5?y*2.67:y)
    const sky=.48+.87*y-.33*x
    new T.Color(0x16252f).lerp(new T.Color(0xc89583),sky*sky).multiplyScalar(edge?.33:1).toArray(colors,i*3)
  }
  pane.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return pane
}

// One profile keeps the blade on the glass and lifts the crank over the lower seal.
function screenWiper(T) {
  const outline=[[-.239,-.366],[-.177,-.366],[-.158,-.328],[-.156,-.28],
    [.084,.052],[.074,-.196],[.108,-.196],[.135,.502],[.102,.502],
    [.088,.127],[.044,.116],[-.203,-.266],[-.235,-.293]]
  const profile=new T.Shape(outline.map(([x,y])=>new T.Vector2(x,y)))
  const g=new T.ExtrudeGeometry(profile,{depth:1,bevelEnabled:false}),colors=[]
  const {position:p,normal}=g.attributes
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),foot=y<-.25,blade=x>.07 && (y<0 || y>.2)
    const depth=foot?.084:blade?.019:.042
    p.setZ(i,p.getZ(i)?depth:y<-.35?-.012:0)
    const tint=normal.getZ(i)===0?0x667075:blade?0x12181b:foot?0x323c41:0x20272c
    new T.Color(tint).toArray(colors,3*i)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  return g
}

function lensFace(T,g,tint) {
  const p=g.attributes.position,colors=[]
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),centre=!x && !y
    p.setZ(i,centre?1:0)
    new T.Color(tint).multiplyScalar(centre?1.46:.68+.54*y-.19*x).toArray(colors,3*i)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  return g
}

function cabPaint(T,w,h,d,tint) {
  const g=new T.BoxGeometry(w,h,d,1,3),p=g.attributes.position,colors=[]
  for(let i=0;i<p.count;i++) {
    const y=p.getY(i)/h,edge=Math.abs(y)>.4
    if(!edge) p.setY(i,y*h*2.22)
    new T.Color(tint).multiplyScalar(edge?(y<0?.51:.69):1.03+y*.32).toArray(colors,3*i)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return g
}

// A rolled shoulder joins the roof to the cab sides.
function engineRoof(T,w,h,d,drop,under) {
  const g=new T.BoxGeometry(w,h,d,4),p=g.attributes.position,colors=[]
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),u=Math.abs(x)/w,y=p.getY(i)
    const shoulder=u>.4?1:x?.14:0
    p.setXY(i,u>.4?x:x*1.64,y-(y<0?under:drop)*shoulder)
    new T.Color(y<0?0x414d54:0x808e93).multiplyScalar(.93+.29*shoulder).toArray(colors,i*3)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  return g
}

function engineShell(T) {
  const g=new T.BoxGeometry(4.22,5,20.8,3,5,3),p=g.attributes.position,colors=[]
  const rows=[[-1.65,10.4,.51],[-1.34,10.4,.89],[-.02,10.4,1.03],[.11,10.49,1.04],[.79,10.4,.92],[1.65,10.284,.57]]
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),z=p.getZ(i),[y,end,tone]=rows[p.getY(i)+2.5]
    const corner=Math.abs(x)>2 && Math.abs(z)>10
    const width=Math.abs(x)>2?2.11:1.906,length=Math.abs(z)>10?end:end-.24
    p.setXYZ(i,Math.sign(x)*(width-(corner?.068:0)),y,Math.sign(z)*(length-(corner?.11:0)))
    new T.Color(0xd74e31).multiplyScalar(tone*(corner?.84:1)).toArray(colors,i*3)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  return g
}

function sideGlass(T) {
  const g=new T.BoxGeometry(4.28,1.27,3.7,1,3,3),p=g.attributes.position,colors=[]
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const frame=Math.abs(y)>.6 || Math.abs(z)>1.8
    const u=Math.abs(y)>.6?y:2.53*y,v=Math.abs(z)>1.8?z:2.76*z
    p.setXYZ(i,frame?x:x*.994,u,v*(1-u*.08))
    const sky=.42+.64*y+.12*z
    const color=frame?new T.Color(0x29353e):new T.Color(0x23323f).lerp(new T.Color(0xcf9282),sky*sky)
    color.toArray(colors,3*i)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  return g
}

// The coach roof and its ribs follow the same curve down to the window posts.
function canopy(T,w,h,d,roof) {
  const g=new T.BoxGeometry(w,h,d,6),{position:p,normal:n}=g.attributes,colors=[]
  if(!roof) {
    g.setIndex(Array.from(g.index.array).filter(i=>n.getY(i)<=0 && !n.getX(i)))
    g.clearGroups()
  }
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),step=Math.round(6*Math.abs(x)/w)
    const a=[0,1.9,2.55,w/2][step],drop=[0,0,.052,.052+.2*(a-2.55)][step]
    p.setXYZ(i,Math.sign(x)*a,p.getY(i)-drop,p.getZ(i))
    const enamel=roof && n.getY(i)<0
    new T.Color(roof?enamel?0xe2d7c0:0x80949e:0xa49880).multiplyScalar(1-drop*2.3).toArray(colors,i*3)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  return g
}

// One bent strap supports the three rails below and the raised rail at the front.
function rackBrace(T) {
  const g=new T.BoxGeometry(2,3,.058,1,3),p=g.attributes.position
  const corners=[[.28,.44,.02,-.02],[0,.14,.024,-.01],[0,0,.024,.024],[.28,0,0,.024]]
  for(let i=0;i<p.count;i++) {
    const [x,y,a,b]=corners[1.5-p.getY(i)],s=p.getX(i)
    p.setXY(i,x+a*s,y+b*s)
  }
  g.computeVertexNormals()
  return g
}

// The grain runs along the aisle. Wear is strongest down the middle and shade collects under the seats.
function coachFloor(T) {
  const floor=new T.PlaneGeometry(5.94,14,10,12).rotateX(-Math.PI/2),p=floor.attributes.position,shades=[]
  for(let i=0;i<p.count;i++) {
    const x=Math.abs(p.getX(i)),edge=Math.min(1,(2.98-x)*1.15)
    // Turn both thresholds down to the steel deck.
    const row=Math.round(p.getZ(i)*6/7),endRow=Math.abs(row)===6,z=endRow?p.getZ(i):row*1.39
    if(endRow) p.setY(i,-.017)
    else p.setZ(i,z)
    const seat=.64+.36*Math.min(1,(2.96-x)*1.26),end=1-.26*Math.max(0,Math.abs(z)-6)
    const desk=1-.38*Math.max(0,1-Math.abs(z+4.2))*Math.max(0,Math.min(1,1.8-x))
    new T.Color(0xffe2bd).multiplyScalar((.31+.8*edge)*seat*end*desk).toArray(shades,i*3)
  }
  floor.computeVertexNormals()
  floor.setAttribute('color',new T.Float32BufferAttribute(shades,3))
  return floor
}

// Both halves of the folded blind taper towards their backing. Daylight catches the lower lip.
function blind(T) {
  const g=openBase(new T.BoxGeometry()).rotateZ(Math.PI),p=g.attributes.position,colors=[]
  for(let i=0;i<p.count;i++) {
    const y=p.getY(i)
    if(y>0) p.setX(i,p.getX(i)*.74)
    new T.Color(y>0?0x415565:0xb1bbb9).toArray(colors,i*3)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  return g
}

function upholstery(T,bevel) {
  const pad=new T.BoxGeometry(1.8,.13,.38,4,2),back=bevel(.87,.62,.15,.048)
  const head=new T.BoxGeometry(.78,.138,.092,1,1,2)
  for(const g of [pad,back,head]) {
    const {position:p,normal:n}=g.attributes,colors=[]
    if(g!==back) {
      // The pad and headrest are pressed into the surfaces behind them.
      g.setIndex(Array.from(g.index.array).filter(i=>n.getZ(i)>=0 && (g!==pad || n.getY(i)>=0)))
      g.clearGroups()
    }
    for(let i=0;i<p.count;i++) {
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      let shade=1
      if(g===pad) {
        const hollow=Math.abs(x)>.2 && Math.abs(x)<.7
        p.setXYZ(i,y?x*.98:x,y>0 && hollow?y-.014:y,y && z>0?z-.03:z)
        shade=y<0?.48:z<0?.65:Math.abs(x)>.88?.7:1.13
      } else if(g===back) {
        p.setXYZ(i,x*(y>0?.976:1),y<0?y-.019:y,z>0?z-.072*y:z)
        shade=y<-.3?.38:y>.3?.74:z>.07?1.13:.58
      } else {
        p.setXYZ(i,x*(z>0?.94:1),y*(z>0?.64:1),z?z:.022)
        shade=z>0?1.1:y<0?.49:.87
      }
      new T.Color(g===pad?0x52988e:g===back?0x457f7b:0xb3c6b1).multiplyScalar(shade).toArray(colors,i*3)
    }
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    if(g!==back) g.computeVertexNormals()
  }
  return {pad,back,head}
}

// The three windows pass through the flange. The dark winding sits behind them.
function reelFace(T,ports) {
  const face=new T.Shape()
  for(let i=0;i<32;i++) {
    const a=i*Math.PI/16
    if(!i) face.moveTo(0,.19)
    else face.lineTo(.19*Math.sin(a),.19*Math.cos(a))
  }
  for(const [x,y] of ports) {
    const hole=new T.Path()
    hole.absarc(x,y,.043,0,2*Math.PI,false)
    face.holes.push(hole)
  }
  return new T.ExtrudeGeometry(face,{depth:.02,curveSegments:8,bevelEnabled:false})
}

// A continuous section needs no end caps or buried base. The foot sits on the sleepers
// and the worn crown meets the wheels at the same height as before.
function runningRail(T,outside) {
  const half=[[.085,0],[.085,.014],[.018,.039],[.018,.087],[.047,.098],[.047,.129],[.032,.14]]
  const profile=[...half.map(([x,y])=>[-x,y]),...half.reverse()]
  const tones=[0x584238,0x947059,0x664b3e,0x423b37,0x7d7268,0x9f9d92,0xbfc2bf]
  // On the tracks beside the train the far web and foot are always hidden by the crown.
  const faces=outside?half.length+1:profile.length-1
  const rail=new T.BufferGeometry(),positions=[],colors=[]
  for(let i=0;i<faces;i++) {
    const tint=new T.Color(tones[Math.min(i,profile.length-2-i)])
    for(const [j,z] of [[i,-48],[i,48],[i+1,48],[i,-48],[i+1,48],[i+1,-48]]) {
      positions.push(...profile[j],z)
      tint.toArray(colors,colors.length)
    }
  }
  rail.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  rail.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  rail.computeVertexNormals()
  return rail
}

// The first quarter of the tile carries fine soil. The rest covers the ballast
// and four sleeper intervals. Contact shading travels with the track.
function trackBed(T,texture) {
  const grit=texture(512,(ctx,n)=>{
    ctx.fillStyle='#999'
    ctx.fillRect(0,0,n,n)
  })
  grit.wrapT=T.RepeatWrapping
  grit.anisotropy=4
  new T.ImageLoader().loadAsync('./assets/tex/sand.webp').then(image=>{
    const ctx=grit.image.getContext('2d')
    for(let y=0;y<512;y+=128) ctx.drawImage(image,0,y,128,128)
    ctx.drawImage(image,128,0,384,512)
    const pixels=ctx.getImageData(0,0,512,512),p=pixels.data
    for(let y=0;y<512;y++) {
      const gap=Math.abs((y+64.5)%128-64)
      const contact=Math.max(0,Math.min(1,(27-gap)/9))
      for(let x=0;x<512;x++) {
        const i=4*(y*512+x),grain=.3*p[i]+.59*p[i+1]+.11*p[i+2]-154
        let value=166+1.7*grain
        if(x>=128) {
          const d=Math.abs(x+.5-320)/56
          const rail=Math.max(0,1-Math.abs(d-1.5)*3.6)
          const tie=contact*Math.max(0,Math.min(1,(2.18-d)*9))
          value=(173+2.1*grain)*(1-.36*rail*rail)*(1-.32*tie)
        }
        p[i]=p[i+1]=p[i+2]=value
      }
    }
    ctx.putImageData(pixels,0,0)
    grit.needsUpdate=true
  }).catch(error=>console.warn('Using fallback for sand',error))
  return grit
}

// One rock bank beside the line. The rows repeat after 96 m, so the passing sections join.
const profile=[[0,-.25],[.5,.36],[1.3,.72],[2.7,.97],[5,1.07],[9,.95],[15,.82],[24,.68],[36,.5],[50,-.3]]
function bank(T,side,rng) {
  const rows=32,turn=2*Math.PI/rows,phase=side*1.7
  const grid=Array.from({length:rows},(_,j)=>{
    const a=j*turn
    const foot=17.2+1.4*Math.sin(2*a+phase)+.9*Math.sin(5*a-phase)
    const crest=Math.max(.8,4+2.5*Math.sin(a+phase)+1.7*Math.sin(3*a+2*phase)+1.3*Math.sin(7*a))
    return profile.map(([out,up],i)=>{
      const rough=i?Math.min(1.5,.5+out*.12):0
      return new T.Vector3(side*(foot+out+rough*(rng()-.5)),-1.83+crest*up+rough*(rng()-.5),j*3+(i?1.6*(rng()-.5):0))
    })
  })
  const at=(j,i)=>{
    const turns=Math.floor(j/rows)
    return grid[j-turns*rows][i].clone().add(new T.Vector3(0,0,turns*96))
  }
  const vertex=(j,i)=>{
    const point=at(j,i),last=profile.length-1
    const normal=at(j+1,i).sub(at(j-1,i)).cross(at(j,Math.min(last,i+1)).sub(at(j,Math.max(0,i-1)))).multiplyScalar(side).normalize()
    return {point,normal}
  }
  const positions=[],normals=[],colors=[]
  // Snow lies on the flat parts. The left bank faces away from the sun and needs more light.
  const stone=new T.Color(side<0?0xd8c2ac:0xc9b19b).multiplyScalar(side<0?1.7:1.15),snow=new T.Color(0xf0e2e6).multiplyScalar(side<0?6:5.2)
  const cover=Array.from({length:rows*profile.length},rng)
  for(let j=0;j<rows;j++) for(let i=0;i<profile.length-1;i++) {
    const corners=[[j,i],[j+1,i],[j,i+1],[j,i+1],[j+1,i],[j+1,i+1]]
    if(side<0) corners.reverse()
    const points=corners.map(([u,v])=>vertex(u,v))
    for(const [k,{point,normal}] of points.entries()) {
      const [u,v]=corners[k],first=k<3?0:3,face=points[first+1].point.clone().sub(points[first].point).cross(points[first+2].point.clone().sub(points[first].point)).normalize()
      // The snow follows the smooth normal. For the light, half of the face normal keeps the edges of the rock.
      const amount=Math.min(1,Math.max(0,(normal.y-.62)*4+.8*(cover[u%rows*profile.length+v]-.5)))
      normal.add(face).normalize()
      point.toArray(positions,positions.length)
      normal.toArray(normals,normals.length)
      stone.clone().lerp(snow,amount).toArray(colors,colors.length)
    }
  }
  const geometry=new T.BufferGeometry()
  for(const [name,values] of Object.entries({position:positions,normal:normals,color:colors})) geometry.setAttribute(name,new T.Float32BufferAttribute(values,3))
  // Find the surface at a row and a column of the grid. Both can have fractions.
  function surface(row,column) {
    const j=Math.floor(row),i=Math.floor(column),t=column-i
    return at(j,i).lerp(at(j,i+1),t).lerp(at(j+1,i).lerp(at(j+1,i+1),t),row-j)
  }
  return {geometry,surface}
}

export const freight={
  name:'Dead Freight',id:7,west:-4.5,east:5,south:122,skipTerrain:true,
  spawn:{x:0,z:121,yaw:0,pitch:.09},time:'20:12',title:'No scheduled stops',
  pickups:[[-1,116,'medkit'],[-2.7,110,'SR4'],[2.6,87,'ammo'],[-1.5,53,'grenade'],[.5,39,'medkit'],[2,3,'ammo']],
  story:'You catch the last ladder as the train clears the mine. The master tape is in the yellow courier coach. Once you take it, get to the locomotive before the train reaches the fortress scanner.',
  briefing:'Climb the rear ramp. Follow the white numbers down the train. The outside walkways bypass the sealed cargo. Cut the camera feed in car 06. Enter the yellow coach through the south door. Once you have the tape, you have 75 seconds to uncouple the escort and reach the engine.',
  radio:'CAR 08',transmission:'Mara • You have one tunnel left. Look for the yellow doors.',
  objectives:[
    {x:2.25,z:110,name:'Find courier car',action:'Scan manifest'},
    {x:-3.1,z:68,name:'Blind the cameras',action:'Pull fuse'},
    {x:0,z:9,name:'Take master tape',action:'Eject reel',escape:75},
    {x:2.7,z:-9,name:'Cut off escort',action:'Trip points',divert:true},
    {x:0,z:-31.5,name:'Reach the engine',action:'Take controls'}
  ],
  expired:'Scan detected',
  messages:['Courier located','Cameras offline','Tape secured. Scanner in 75s','Escort diverted'],
  cameras:[{x:3.97,z:89,yaw:-2.8},{x:-4,z:55,yaw:2.65},{x:3.97,z:27,yaw:-2.65}],
  hangars:[],rocks:[],towers:[],trucks:[],fences:[],lamps:[],
  cabins:[[0,73,5.4,6,3.4]],
  crates:[[-2.7,112,1.3],[2.5,98.5,2.6],[-2.65,86,1.3],[1.7,64,1.3],[-2.7,51,2.6],
    [-1,39,1.3],[2,31,2.6],[2,16,1.3],[2,1,1.3],[-1,-11,1.3],[-2.7,-25,2.6]],
  barriers:[],
  extra:[...rails,...freightBoxes.map(box=>['van',...box]),
    ['sill',0,122,9,.2,.12],['engine',0,-36,8.7,4,4.1],
    ['desk',-3.1,66.9,1.5,.8,1],['desk',0,7.8,2.8,.8,1],['desk',2.7,-10.2,1.1,.8,1],
    ...[-1,1].flatMap(d=>[['coach',3.03*d,12,.17,14,3.5],['coach',2*d,19,2,.22,3.5],['coach',2*d,5,2,.22,3.5]])],
  roofs:[[0,12,6.3,14.3,3.46,3.72]],
  routes:[
    [[-3.6,99],[1,99.8],[1,101]],[[3,91],[3,96]],[[0,87],[-1,87],[-1,80]],
    [[3.55,78],[3.55,67]], [[-3.7,65],[-3.7,72]], [[3,60],[3,56],[0,55]],
    [[-2.9,47],[-2.9,41]], [[2,40],[2,34]], [[-2.5,33],[-2.5,28]], [[3.5,22],[3.5,30]],
    [[-3.7,15],[-3.7,24]], [[-.8,10],[-.8,15]], [[3.6,5],[3.6,18]],
    [[-2,1],[0,1],[0,-1]],[[3,-3],[3,-8]], [[-3,-14],[-3,-21]],
    [[1,-23],[3,-23],[3,-27]], [[-2,-32],[2,-32]]
  ],
  ground(x,z) {return -Math.max(0,z-116)*.23},
  drawMap(c) {
    c.fillStyle='#385463'
    for(const z of cars) c.fillRect(-4.4,z-9.6,8.8,19.2)
  },
  build({scene,T,b,glass,ice,glow,panelGlow,group,batch,bevel,mounted,sign,blocks,sky,sun,rng,mesh,texture,trees,granite,wear}) {
    const dark=0x20272c,steel=0x87969c,yellow=0xffb543,red=0xda5535
    const sides=[-1,1],plate=batch(scene),frame=batch(scene),rust=batch(scene)
    const wood=batch(scene),cloth=batch(scene),labels=markings(T,scene,mesh,texture)
    const drum=new T.CylinderGeometry(1,1,1,24),pane=glazing(T)
    const turned=(x,y,z)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z))
    const deck=openBase(floorPlate(T)),joint=bevel(8.8,.05,.79,.017),stripe=new T.PlaneGeometry().rotateX(-Math.PI/2)
    const lens=markerLens(T,bevel),socket=pressing(T),board=bevel(.64,.54,.05,.012)
    const foot=openBase(socket.clone())
    // Both ends of these tubes sit inside their mountings.
    const tube=new T.CylinderGeometry(1,1,1,8,1,true),forward=turned(Math.PI/2,0,0)
    for(const [i,z] of cars.entries()) {
      const end=i===0?116:z+9.7,mid=(z-9.7+end)/2,length=end-z+9.7
      rust.box(0x987f75,0,-.46,mid,8.89,.78,length)
      plate.shape(deck,null,0,-.045,mid,8.89,.08,length)
      if(i) {
        frame.box(dark,0,-.32,z,5.4,.45,20)
        for(const s of sides) {
          const x=s*3.67
          rust.shape(tube,0xc6ada0,x,-.28,end+.295,.16,.87,.16,forward)
          frame.box(steel,x,-.28,end+.3,.46,.41,.15)
        }
      }
      plate.shape(joint,0xd4cbc1,0,-.012,z-9.93,1,1,1)
      for(const s of sides) {
        frame.shape(stripe,yellow,s*4.22,0,mid,.14,1,length)
        frame.box(steel,s*4.4,-.095,mid,.13,.22,length)
        for(const h of [.56,1.1]) {
          frame.beam(0xabb6bb,s*4.4,h,end-.1,s*4.4,h,z-9.6,.041)
          if(!i) frame.beam(0xabb6bb,s*4.4,h,end-.1,s*4.4,h-1.3,z+9.6,.041)
        }
        for(let j=-9;j<=9;j+=3) {
          const y=freight.ground(0,z+j)
          frame.shape(tube,yellow,s*4.4,y+.59,z+j,.052,.9,.052)
          rust.shape(foot,0xb8a499,s*4.4,y+.086,z+j,.19,.23,.19)
          frame.shape(socket,steel,s*4.4,y+1.02,z+j,.15,.13,.15)
        }
        for(const side of sides) {
          const x=s*4.27,u=z+side*9.4,y=freight.ground(x,u)
          frame.shape(foot,0x37434a,x,y+.37,u,.236,.8,.26)
          glass.shape(lens,null,x,y+.813,u,1,1,1)
        }
        for(let j=-2;j<=2;j++) {
          const u=z+j*3.8,a=freight.ground(0,u-.8),drop=a-freight.ground(0,u+.8)
          b.box(dark,s*4.27,a-.32-drop/2,u,.45,.51,Math.hypot(1.6,drop),turned(Math.atan(drop/1.6),0,0))
        }
      }
      const y=.73+freight.ground(0,z+9.28)
      frame.shape(board,0x263847,-3.95,y,z+9.28,1,1,1)
      labels.stamp(i,-3.95,y,z+9.307,0)
    }
    const windshield=windscreen(T),wiper=screenWiper(T),fin=louvre(T)
    // The front of the locomotive. The wall is at z=-34 and the parts stay close to it.
    function cab() {
      const wall=-34,slash=new T.BufferGeometry()
      slash.setAttribute('position',new T.Float32BufferAttribute([-.5,-.5,0,0,-.5,0,.5,.5,0,-.5,-.5,0,.5,.5,0,0,.5,0],3))
      slash.computeVertexNormals()
      const rubber=new T.PlaneGeometry(2.5,1.32).translate(0,0,.04)
      const buffer=turnedPart(T,[
        [.101,-.042,0x24292e],[.221,-.026,0x3f464a],[.23,.019,0x969488],
        [.207,.031,0x61625e],[0,.035,0x343431]
      ],16)
      const horn=turnedPart(T,[
        [.062,-.31,dark],[.059,.147,0x555d60],[.112,.297,steel],[.099,.31,0x5b5958],[0,.21,0x0b0c0d]
      ],10).translate(0,0,.042)
      const marker=lensFace(T,new T.PlaneGeometry(1,1,2,2),0xff4225)
      for(const s of sides) {
        const x=s*2.55
        // Keep the grain of the painted steel off the rubber.
        b.shape(rubber,0x12191e,x,2.38,wall+.03,1,1,1)
        glass.shape(windshield,null,x,2.38,wall+.08,2.3,1.12,1)
        for(const side of sides) {
          frame.shape(fitting(T,2.54,.12,.14,.015),steel,x,2.38+side*.62,wall+.07,1,1,1)
          frame.shape(fitting(T,.12,1.12,.14,.015),steel,x+side*1.21,2.38,wall+.07,1,1,1)
        }
        frame.shape(fitting(T,.07,1.12,.06,.008),dark,x,2.38,wall+.09,1,1,1)
        frame.shape(fitting(T,2.64,.06,.34,.011),0x353e43,x,3.09,wall+.17,1,1,1)
        b.shape(wiper,null,x-.36,2.13,wall+.081,1,1,1)
        // Headlight housings, buffer beam and buffers.
        frame.shape(fitting(T,.64,.48,.14,.035),dark,s*3.72,3.6,wall+.04,1,1,1)
        frame.shape(fitting(T,3.64,.5,.1,.009),dark,s*2.51,.42,wall+.03,1,1,1)
        for(let j=0;j<7;j++) frame.shape(slash,yellow,s*2.51-1.5+j*.5,.42,wall+.082,.46,.48,1)
        frame.shape(tube,0x545e63,s*3.1,.42,wall+.18,.114,.212,.114,forward)
        frame.shape(buffer,null,s*3.1,.42,wall+.31,1,1,1,forward)
        frame.shape(fitting(T,.26,.34,.12,.02),dark,s*4.08,1.02,wall+.05,1,1,1)
        glass.shape(marker,null,s*4.08,1.02,wall+.111,.17,.23,.019)
        // Handrails beside the door.
        frame.shape(tube,yellow,s*.72,1.51,wall+.24,.026,1.68,.026)
        for(const y of [.68,2.34]) frame.shape(fitting(T,.075,.075,.291,.012),0xd89e3f,s*.72,y,wall+.12,1,1,1)
        // Horns on the roof.
        frame.shape(horn,null,s*.24,4.28,wall-.19,1,1,1,forward)
      }
      frame.shape(openBase(new T.BoxGeometry(.7,.158,.3)).translate(0,-.019,0),dark,0,4.16,wall-.3,1,1,1)
      frame.box(yellow,0,3.24,wall,8.73,.09,.05)
      frame.box(steel,0,3.93,wall+.06,8.76,.1,.2)
      // The door has a window, hinges, a handle and a step. A lamp marks it.
      frame.shape(fitting(T,1.26,2.524,.1,.022),steel,0,1.42,wall+.03,1,1,1)
      frame.shape(cabPaint(T,1,2.3,.12,0xc04a2f),null,0,1.37,wall+.05,1,1,1)
      frame.shape(fitting(T,.62,.66,.077,.014),dark,0,1.98,wall+.1,1,1,1)
      glass.shape(windshield,null,0,1.98,wall+.14,.5,.54,1)
      frame.shape(fitting(T,.86,.36,.03,.007),steel,0,.46,wall+.11,1,1,1)
      frame.shape(grip,0xc6c4b9,.37,1.24,wall+.15,1,.8,2)
      for(const y of [.6,1.4,2.2]) frame.shape(fitting(T,.12,.2,.08,.015),0x394044,-.53,y,wall+.1,1,1,1)
      plate.shape(openBase(new T.BoxGeometry(1.36,.168,.36)).translate(0,-.024,0),0xd8d6c9,0,.1,wall+.16,1,1,1)
      frame.shape(fitting(T,.78,.14,.26,.014),dark,0,2.88,wall+.12,1,1,1)
      glass.box(0xffe2a8,0,2.79,wall+.12,.66,.05,.18)
      // The controls are on the left. The ladder to the roof is on the right.
      frame.shape(fitting(T,.4,.72,.16,.016),steel,-1.02,1.36,wall+.07,1,1,1)
      frame.shape(fitting(T,.33,.64,.02,.006),dark,-1.02,1.36,wall+.15,1,1,1)
      for(const [j,color] of [0x5dffa8,0xffc04d,0xff5030].entries()) {
        const jewel=lensFace(T,new T.CircleGeometry(.5,12),color)
        glass.shape(jewel,null,-1.12+j*.1,1.59,wall+.161,.062,.062,.016)
      }
      frame.shape(fitting(T,.24,.09,.012,.003),0xe8dfc4,-1.02,1.45,wall+.165,1,1,1)
      const toggle=turnedPart(T,[
        [.045,-.045,0x28282b],[.041,.009,steel],[.013,.032,0x616563],[.012,.077,0xd9ddd7],
        [.026,.089,0xa63419],[.026,.149,red],[.019,.165,0xf56847],[0,.17,0xb3391d]
      ],10)
      frame.shape(toggle,null,-1.02,1.2,wall+.16,1,1,1,turned(Math.atan2(.11,.13),0,0))
      for(const s of sides) frame.box(steel,1.02+s*.18,2.24,wall+.2,.05,4,.05)
      const rung=new T.CylinderGeometry(.022,.022,.36,6,1,true).rotateZ(Math.PI/2)
      for(let j=0;j<12;j++) frame.shape(rung,0xa5a8a5,1.02,.42+j*.32,wall+.2,1,1,1)
      for(const y of [.6,2.2,3.7]) frame.shape(fitting(T,.4,.057,.2,.008),0x5f696f,1.02,y,wall+.1,1,1,1)
      // Number plate and engine vent below the windows.
      frame.shape(fitting(T,2.52,.73,.092,.014),steel,-2.55,1.25,wall+.04,1,1,1)
      frame.shape(fitting(T,2.2,.78,.1,.012),dark,2.55,1.22,wall+.03,1,1,1)
      for(let j=0;j<6;j++) frame.shape(fin,null,2.55,.93+j*.116,wall+.09,2.08,.089,.058)
    }
    // The rear ladder opens onto a sloping loading plate.
    const slope=turned(Math.atan(.23),0,0),length=6*Math.hypot(1,.23)
    const cleat=bevel(8.19,.045,.07,.012)
    // Allow for the tilted end face so the top of the ramp meets the flat deck.
    plate.shape(deck,null,0,freight.ground(0,119)-.051,119,8.88,.09,length+.021,slope)
    for(const s of sides) frame.shape(stripe,yellow,s*4.22,freight.ground(0,119),119,.14,1,length,slope)
    for(let z=116.2;z<122;z+=.55) frame.shape(cleat,steel,0,freight.ground(0,z),z,1,1,1,slope)
    const bolt=openBase(new T.CylinderGeometry(.029,.034,.014,6)).rotateX(Math.PI/2)
    const latch=bevel(.35,.062,.06,.014)
    // The folded edges of each rib disappear into the wall and the end rails.
    const rib=new T.PlaneGeometry(1,1,3),p=rib.attributes.position
    for(let i=0;i<p.count;i++) p.setZ(i,Math.abs(p.getX(i))<.5?1:-.05)
    rib.computeVertexNormals()
    const grip=new T.BoxGeometry(.056,.43,.026,1,3),q=grip.attributes.position
    for(let i=0;i<q.count;i++) {
      const y=q.getY(i),end=Math.abs(y)>.2
      q.setY(i,end?y:y*2.2)
      q.setZ(i,q.getZ(i)+(end?-.027:.017))
    }
    grip.computeVertexNormals()
    const jamb=bevel(.13,3.46,.29,.012),slat=blind(T),lower=openBase(new T.BoxGeometry())
    let serial=0
    for(const {kind,x,z,w,d,h} of blocks) {
      if(kind==='van') {
        const paint=z>90?red:z>30?0x49859c:0x76917a,front=z+d/2
        const edge=bevel(.2,h,.18,.017),primer=new T.Color(paint).lerp(new T.Color(0x746259),.42)
        const sliding=vanPanel(T,paint,serial,true),rail=vanRail(T,paint,serial)
        frame.shape(vanPanel(T,paint,serial),null,x,h/2-.004,z,w,h+.008,d)
        frame.box(dark,x,h/2,front,.046,h,.06)
        labels.stamp(cars.findIndex(center=>Math.abs(center-z)<=10),x+.44,1.94,front+.003,0)
        for(const s of sides) {
          const post=x+s*(w/2-.09)
          frame.shape(edge,primer,post,h/2,front,1,1,1)
          for(const y of [.26,.7,h-.68,h-.26]) {
            frame.shape(bolt,0xc3c7c5,post,y,front+.096,1,1,1)
            frame.shape(foot,steel,post-s*.2,y,front+.036,.34,.08,.114,forward)
          }
          for(const j of sides) {
            const u=x+s*w*.27+j*.29
            frame.shape(tube,0xb1b9ba,u,h/2,front+.06,.034,h-.32,.034)
            for(const y of [.38,1.2,h-.37]) frame.shape(foot,0x3d484e,u,y,front+.086,.17,.184,.128,forward)
            frame.shape(latch,0xc6c3ad,u-s*.16,1.2,front+.19,1,1,1)
          }
          for(const y of [.13,h-.12]) {
            frame.box(dark,x,y,z+s*d/2,w,.18,.19)
            frame.shape(rail,null,x+s*w/2,y,z,.12,.18,d) // Wider than the ribs.
          }
          const wall=x+s*w/2,out=turned(0,s*Math.PI/2,0)
          for(let j=.2;j<d;j+=.62) frame.shape(rib,paint,wall,h/2,z-d/2+j,.175,h-.32,.05,out)
          frame.box(dark,wall,1.53,z,.15,2.7,2.56)
          frame.shape(sliding,null,wall,1.53,z,.17,2.59,2.42,s<0?turned(0,Math.PI,0):null)
          for(const y of [.27,2.79]) frame.box(steel,wall,y,z,.23,.09,2.91)
          frame.shape(grip,0xabb6bb,wall+s*.104,1.24,z+.94,1,1,1,out)
          labels.stamp(serial,wall+s*.088,2.19,z-.33,s,true)
        }
        serial++
      } else if(kind==='coach') {
        frame.shape(lower,0xecaa41,x,h/2,z,w,h,d)
        frame.shape(lower,0x334953,x,.4,z,w+.035,.8,d+.035)
        frame.box(0xffe4b1,x,2.79,z,w+.04,.13,d+.04)
        if(w>d) {
          frame.shape(jamb,0x354449,Math.sign(x)*1.055,1.73,z,1,1,1)
          frame.box(0xb4a383,x,1.72,z,1.34,1.27,.26)
          frame.box(dark,x,1.72,z,1.21,1.15,.27)
          for(let j=-3;j<=3;j++) frame.shape(slat,null,x,1.72+j*.14,z,.31,.099,1.12,turned(0,Math.PI/2,0))
          frame.box(0xcfb98f,x,.79,z,1.82,.076,.29)
        }
      } else if(kind==='desk') {
        sign(scene,z<0?'RELEASE':z<20?'MASTER':'OPTICS',x,1.31,z+.065,.95,.42,'#181923','#f9c565')
      }
    }
    labels.finish()
    frame.shape(canopy(T,6.28,.26,14.36,true),null,0,3.59,12,1,1,1)
    wood.shape(coachFloor(T),null,0,.012,12,1,1,1)
    const {pad,back,head}=upholstery(T,bevel),arm=new T.BoxGeometry(.34,.065,.09,1,2)
    const hand=arm.attributes.position
    for(let i=0;i<hand.count;i++) if(hand.getY(i)>0) hand.setXYZ(i,.91*hand.getX(i),.032,.73*hand.getZ(i))
    arm.computeVertexNormals()
    const support=new T.BoxGeometry(.31,.37,.05),ends=support.attributes.position
    for(let i=0;i<ends.count;i++) if(ends.getY(i)<0) ends.setX(i,ends.getX(i)*.38+.057)
    support.computeVertexNormals()
    const brass=0xc7af7b,brace=rackBrace(T),ribCap=canopy(T,5.88,.11,.12,false)
    for(const s of sides) {
      const inward=turned(0,-s*Math.PI/2,0),outward=turned(0,s>0?0:Math.PI,0)
      wood.box(0xe1ac7d,s*2.92,.62,12,.08,1.22,13.8)
      for(const y of [.15,1.23,2.54,3.27]) frame.box(y<1?dark:brass,s*2.9,y,12,.13,.075,13.8)
      frame.box(0xffe0ad,s*2.932,2.97,12,.07,.78,13.8)
      // A shallow parcel rack and closed blinds keep the solid sides opaque.
      for(const x of [2.62,2.72,2.82]) frame.shape(tube,brass,s*x,2.62,12,.026,13.82,.026,forward)
      frame.shape(tube,brass,s*2.62,2.74,12,.029,13.82,.029,forward)
      for(let i=0;i<6;i++) {
        const z=6.25+2.3*i
        frame.box(0x362e27,s*3.03,1.88,z,.24,1.2,1.92)
        // Evening light between the slats. The backing stays solid.
        frame.box(0x2b3941,s*3.03,1.88,z,.26,1.04,1.77)
        glass.shape(pane,null,s*2.892,1.88,z,1.76,1.03,1,inward)
        for(let j=-3;j<=3;j++) frame.shape(slat,null,s*3.03,1.88+j*.14,z,.34,.105,1.764)
        for(const dz of [-.58,.58]) frame.box(0x383d41,s*2.85,1.88,z+dz,.027,1.05,.036)
        // Fold-down seats. Leave the crate bay clear.
        if(s>0 && i===4) continue
        frame.box(dark,s*2.77,.39,z,.34,.13,1.84)
        cloth.shape(pad,null,s*2.77,.5,z,1,1,1,inward)
        for(const dz of [-.45,.45]) {
          cloth.shape(back,null,s*2.84,.87,z+dz,1,1,1,inward)
          cloth.shape(head,null,s*2.77,1.08,z+dz,1,1,1,inward)
          frame.box(dark,s*2.8,.23,z+dz,.17,.24,.072)
        }
        for(const dz of [-.91,.91]) {
          frame.shape(support,0x7e7565,s*2.77,.59,z+dz,1,1,1,outward)
          wood.shape(arm,0xffd096,s*2.77,.79,z+dz,1,1,1)
        }
      }
    }
    for(let i=0;i<=6;i++) {
      const z=5.1+i*2.3
      frame.shape(ribCap,null,0,3.41,z,1,1,1)
      for(const s of sides) {
        frame.box(0x6c6556,s*2.88,1.75,z,.15,3.5,.12)
        frame.shape(brace,brass,s*2.62,2.6,z,1,1,1,turned(0,s>0?0:Math.PI,0))
      }
    }
    const lamp=pressing(T).rotateX(Math.PI)
    const edge=lamp.attributes.position
    for(let i=0;i<edge.count;i++) if(edge.getY(i)<0) edge.setX(i,edge.getX(i)*1.29)
    lamp.computeVertexNormals()
    for(const z of [7.4,12,16.6]) {
      frame.shape(lamp,0x413a30,0,3.34,z,2,.12,.4)
      for(const dz of [-.08,.08]) glass.shape(lamp,0xffe7b1,0,3.26,z+dz,1.78,.05,.11)
      const light=new T.PointLight(0xffd49c,42,4.65)
      light.position.set(0,3.09,z)
      scene.add(light)
    }
    frame.box(yellow,0,3,19,2.2,.95,.24)
    mounted(sign(scene,'COURIER   /   03',0,3,19.15,2.7,.59),.042)
    const reel=group(scene,0,1.21,8.28),spool=batch(reel)
    const ports=[0,1,2].map(i=>[.11*Math.sin(i*2.094),.11*Math.cos(i*2.094)])
    const flange=reelFace(T,ports),port=new T.CircleGeometry(.045,16)
    const hub=openBase(new T.CylinderGeometry(.042,.054,.03,16)).rotateX(Math.PI/2)
    const carrier=bevel(.38,.28,.32,.023)
    for(const s of sides) {
      const x=.86*s
      frame.beam(steel,.6*s,1.21,8.28,x,1.21,8.28,.022)
      frame.shape(carrier,0x343a3d,x,1.13,8.12,1,1,1)
      spool.shape(drum,0x704733,x,0,.045,.17,.09,.17,forward)
      spool.shape(flange,0xcbd0c8,x,0,.09,1,1,1)
      spool.shape(hub,0x434a4c,x,0,.125,1,1,1)
      for(const [u,v] of ports) spool.shape(port,0x36271f,x+u,v,.0905,1,1,1)
    }
    spool.finish()
    frame.shape(cabPaint(T,8.7,4.012,4,red),null,0,2,-36,1,1,1)
    cab()
    finishSurface(T,frame,wear,'steel',1.3,2.35,{stain:[.32,.085,.08,.42],relief:.44,polish:[.043,.61,.04]})
    finishSurface(T,rust,wear,'rust',2.5,1.3)
    finishSurface(T,plate,wear,'treadplate',.8,1.8)
    const boards=finishSurface(T,wood,wear,'planks',1.2,2.65)
    // Turn the projection axes with the grain so the normal map still follows the grooves.
    boards.geometry.rotateY(Math.PI/2)
    boards.rotation.y=-Math.PI/2
    const {position:grain,normal,uv}=boards.geometry.attributes
    for(let i=0;i<grain.count;i++) {
      const x=grain.getX(i),y=grain.getY(i),z=grain.getZ(i)
      if(normal.getY(i)>.9 && y<.02) uv.setXY(i,x/1.93-.08*Math.sin(3.7*z),-z/1.09)
      else if(Math.abs(normal.getY(i))>.65) uv.setXY(i,x/1.3,.08-(z-Math.sign(z)*2.77)/2.8)
      else if(Math.abs(normal.getX(i))>.7) uv.setX(i,-uv.getX(i))
    }
    finishSurface(T,cloth,wear,'fabric',.33,2.9)
    ice.shape(engineRoof(T,8.8,.15,4.1,.042,0),0xc9ced2,0,4,-36,1,1,1)
    const beamLens=lensFace(T,new T.PlaneGeometry(1,1,2,2),0xffebad)
    for(const s of sides) {
      glass.shape(beamLens,null,s*3.72,3.6,-33.889,.44,.3,.039)
      panelGlow(scene,s*3.72,3.6,-33.845,2.2,1.85,0xffa240,1)
    }
    mounted(sign(scene,'M  /  91',-2.55,1.25,-33.91,2.4,.61,'#14212c','#f4f3df',2),.009)
    sign(scene,'DANGER    25 kV',0,2.53,106.68,2.1,.57,'#d9a12c','#201a13')
    // Rails, sleepers, catenary and rock cuts pass the cars at 65 km/h.
    const scenery=group(scene),track=batch(scenery),cliffs=batch(scenery)
    const banks={[-1]:bank(T,-1,rng),1:bank(T,1,rng)}
    // The gravel hides all but the top of a sleeper and its two long sides. Under the train the top is enough.
    const sleeper=new T.BufferGeometry(),plank=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
    sleeper.setAttribute('position',new T.Float32BufferAttribute([[-.5,.5,.5,.4],[.5,.4,.5,-.4],[.5,-.4,-.5,-.5]].flatMap(
      ([y,z,h,d])=>[-.5,y,z,.5,y,z,.5,h,d,-.5,y,z,.5,h,d,-.5,h,d]),3))
    sleeper.computeVertexNormals()
    const timber=new T.Color(0x685344),rail=runningRail(T,false),outer=runningRail(T,true)
    for(let z=0;z<96;z+=1.5) for(const s of [-1,0,1]) {
      const phase=z*Math.PI/48+s*2
      const tone=timber.clone().multiplyScalar(1+.16*Math.sin(11*phase)+.1*Math.cos(3*phase))
      if(s) track.shape(sleeper,tone,s*10.5,-1.62,z,4.1,.09,.5)
      else track.shape(plank,tone,0,-1.575,z,5.6,1,.44)
    }
    for(const s of sides) {
      track.shape(rail,null,s*2.2,-1.575,48,1,1,1)
      for(const x of [9,12]) track.shape(outer,null,s*x,-1.575,48,1,1,1,s<0?turned(0,Math.PI,0):null)
      cliffs.shape(banks[s].geometry,null,0,0,0,1,1,1)
      for(const z of [0,32,64]) {
        track.box(steel,7.7*s,3.8,z,.34,11.3,.36)
        track.beam(dark,7.7*s,6.3,z,s*4.7,9.2,z,.14)
        for(let j=0;j<4;j++) track.box(yellow,7.7*s,j*.48,z,.38,.18,.41)
        track.beam(0x242528,s*2,8.13,z,s*2,8.13,z+32,.045)
        track.box(steel,2*s,8.65,z,.23,1.13,.2)
        if(s===1) track.box(dark,0,9.1,z,15.7,.33,.32)
      }
    }
    const grit=trackBed(T,texture)
    const soil=new T.Color(0x947a69),gravel=new T.Color(0xb9aea6),slush=new T.Color(0xf4e6ea).multiplyScalar(1.7)
    const land={position:[],normal:[],color:[],uv:[]}
    function strip([x,y,z,first,left=8],[u,v,w,last,right=120],repeat=12) {
      // A level or sloping rectangle from the left edge to the right edge.
      const up=new T.Vector3(y-v,u-x,0).normalize()
      for(const [a,b,c,shade] of [[x,y,w,first[1]],[u,v,w,last[1]],[u,v,z,last[0]],[x,y,w,first[1]],[u,v,z,last[0]],[x,y,z,first[0]]]) {
        land.position.push(a,b,c)
        land.normal.push(...up)
        land.color.push(shade.r,shade.g,shade.b)
        land.uv.push((a===x?left:right)/512,c/repeat)
      }
    }
    const plain=[soil,soil],stony=[gravel,gravel]
    // Keep the texture joins in the soil under the sloping shoulders.
    let start=-13.6
    for(const end of [-7.7,-3.7,3.7,7.7,13.6]) {
      strip([start,-1.84,0,plain],[end,-1.84,96,plain])
      start=end
    }
    for(const [x,top,foot] of [[-10.5,2.3,3.2],[0,3.1,4],[10.5,2.3,3.2]]) {
      // The middle pair is wider. Keep the dark bands directly under all six rail feet.
      const gauge=x?1.5:2.2
      const points=[[-foot,-3.2],[-top,-2.3],[-gauge,-1.5],[gauge,1.5],[top,2.3],[foot,3.2]]
      const edge=([d,at],z)=>[x+d,Math.abs(d)===foot?-1.88:-1.61,z,Math.abs(d)===foot?plain:stony,320+at*56]
      for(let i=1;i<points.length;i++) strip(edge(points[i-1],0),edge(points[i],96),6)
    }
    // Snow stays in patches between the line and the rock.
    for(const s of sides) {
      const verge=[13.5,15.2,17,21]
      const drift=Array.from({length:16},()=>verge.map((_,i)=>{
        const amount=i?Math.max(0,Math.min(1,rng()*1.5-.75+i*.22)):0
        return soil.clone().lerp(slush,amount*amount*(3-2*amount))
      }))
      const edge=(j,i)=>[drift[j][i],drift[(j+1)%16][i]]
      for(let j=0;j<16;j++) for(let i=0;i<3;i++) {
        const ends=[[s*verge[i],i],[s*verge[i+1],i+1]].sort((a,b)=>a[0]-b[0])
        const [[x,a],[u,b]]=ends
        strip([x,-1.83,j*6,edge(j,a),a%2?120:8],[u,-1.83,j*6+6,edge(j,b),b%2?120:8])
      }
      const pale=slush.clone().multiplyScalar(.62),far=[pale,pale]
      strip([s>0?21:-100,-1.83,0,far],[s>0?100:-21,-1.83,96,far])
    }
    const earth=new T.BufferGeometry()
    for(const [name,values] of Object.entries(land)) earth.setAttribute(name,new T.Float32BufferAttribute(values,name==='uv'?2:3))
    mesh(scenery,earth,new T.MeshLambertMaterial({map:grit,vertexColors:true}))
    track.finish()
    // The pattern repeats after one section of 96 metres, so the passing sections join without a line.
    const rock=cliffs.finish(granite,4,{rock:true,stain:[.36,.34,.4,0],relief:1.6,polish:[.01,.3,0]})
    // The shadow map is drawn once. The rock moves, so it must not show old shadows.
    rock.receiveShadow=false
    // Two crossed planes for each tree. All three trees of the image are used.
    const woods={position:[],uv:[]}
    for(let i=0;i<64;i++) {
      // Small trees stand in front of the rock and tall trees stand on it.
      const side=i%2?1:-1,low=i%5===0,h=low?4+2*rng():7+10*rng(),kind=i%3,turn=rng()*Math.PI
      const {x:middle,y,z}=banks[side].surface(rng()*32,low?0:2.8+5.6*rng()),x=low?middle-side*.6:middle
      for(let j=0;j<2;j++) {
        const half=h*(.2+.07*rng()),dx=half*Math.cos(turn+j*Math.PI/2),dz=half*Math.sin(turn+j*Math.PI/2)
        for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]) {
          woods.position.push(x+dx*(2*u-1),(low?-2:y-.5)+v*h,z+dz*(2*u-1))
          woods.uv.push((kind+.025+u*.95)/3,v)
        }
      }
    }
    const forest=new T.BufferGeometry()
    forest.setAttribute('position',new T.Float32BufferAttribute(woods.position,3))
    forest.setAttribute('uv',new T.Float32BufferAttribute(woods.uv,2))
    mesh(scenery,forest,new T.MeshBasicMaterial({map:trees,color:0xe0bfae,alphaTest:.34,side:T.DoubleSide}))
    const passing=[scenery]
    for(let k=-3;k<=2;k++) if(k) {
      const section=scenery.clone()
      scene.add(section)
      section.position.z=k*96
      passing.push(section)
    }
    const offsets=passing.map(m=>m.position.z)
    // The escort runs on the right-hand track until the switch is thrown.
    const escort=group(scene,10.5,0,0),engine=batch(escort)
    const sill=new T.BoxGeometry(4.6,.64,11,1,1,11),edgeLine=sill.attributes.position
    const skirt=[6.24,6.86,7.18,9.62,9.97,10.5]
    // Open the skirt over the wheels. Both ends stay on the bogie frame.
    for(let i=0;i<edgeLine.count;i++) {
      const z=edgeLine.getZ(i),u=skirt[Math.abs(z)-.5]
      edgeLine.setZ(i,Math.sign(z)*u)
      if(edgeLine.getY(i)<0 && u>7 && u<9.8) edgeLine.setY(i,-.135)
    }
    sill.computeVertexNormals()
    engine.shape(sill,0x30393e,0,-.32,0,1,1,1)
    engine.shape(bevel(3.4,.62,5.6,.075),0x272c2e,0,-.92,0,1,1,1)
    engine.shape(engineShell(T),null,0,1.61,0,1,1,1)
    engine.shape(engineRoof(T,4.26,.4,20.5,.167,.14),null,0,3.26,0,1,1,1)
    const band=new T.BoxGeometry(4.25,.37,20.87,3,1,3),bandEdge=band.attributes.position
    for(let i=0;i<bandEdge.count;i++) {
      const x=bandEdge.getX(i),z=bandEdge.getZ(i)
      const corner=Math.abs(x)>2 && Math.abs(z)>10
      bandEdge.setX(i,Math.sign(x)*(corner?2.057:Math.abs(x)>2?2.125:1.921))
      bandEdge.setZ(i,Math.sign(z)*(corner?10.325:Math.abs(z)>10?10.435:10.195))
    }
    band.computeVertexNormals()
    engine.shape(band,0xeab148,0,.6,0,1,1,1)
    const sidePane=sideGlass(T),cap=engineRoof(T,4.41,.22,3.86,.189,.201)
    const rolling=new T.CylinderGeometry(.5,.5,.16,20),rim=rolling.attributes.position,wheelColors=[]
    for(let i=0;i<rim.count;i++) {
      const tread=Math.abs(rolling.attributes.normal.getY(i))<.5
      const shade=tread?0x848378:Math.hypot(rim.getX(i),rim.getZ(i))>.2?0x555d61:0x101416
      new T.Color(shade).toArray(wheelColors,3*i)
    }
    rolling.setAttribute('color',new T.Float32BufferAttribute(wheelColors,3))
    const axle=openBase(new T.CylinderGeometry(.148,.176,.213,10))
    for(const z of [-8.4,8.4]) {
      engine.shape(sidePane,null,0,2.39,z,1,1,1)
      for(const x of [-1.65,-.73,.73,1.65]) {
        engine.box(steel,x,2.38,z, .12,1.4,3.74)
      }
      // Two axles on each bogie. The wheels stand on the rails at x=9 and x=12.
      for(const s of sides) {
        for(const dz of [-1.15,1.15]) {
          const across=turned(0,0,-s*Math.PI/2)
          engine.shape(rolling,null,s*1.5,-.935,z+dz,1,1,1,across)
          engine.shape(axle,0x323a40,s*1.6,-.935,z+dz,1,1,1,across)
        }
        engine.box(0x394348,s*1.74,-.74,z,.107,.28,3.5)
      }
      engine.shape(cap,null,0,3.55,z,1,1,1)
    }
    const recess=fitting(T,.754,1.32,.11,.026),left=turned(0,-Math.PI/2,0)
    for(let i=-5;i<=5;i++) {
      engine.shape(recess,0x161c20,-2.13,1.77,i,1,1,1,left)
      for(let k=-3;k<=3;k++) engine.shape(fin,null,-2.2,1.77+.16*k,i,.685,.125,.066,left)
    }
    // Windscreens and buffers at both ends.
    const buffer=turnedPart(T,[
      [.132,-.205,0x2d343a],[.109,.091,0x696c69],[.235,.116,0x353c40],
      [.25,.152,0x757677],[.217,.169,0x51555a],[0,.178,0x3b3b39]
    ],14)
    for(const s of sides) {
      const tilt=.134,rake=turned(-s*tilt,s>0?0:Math.PI,0)
      engine.shape(fitting(T,3.8,1.24,.12,.024),0x5e696e,0,2.4,s*10.4,1,1,1,rake)
      for(const x of [-.93,.93]) {
        engine.shape(windshield,null,x,2.4,s*10.464,1.7,1.02,1,rake)
        engine.shape(wiper,null,x-.2,2.16,s*(10.465+.24*Math.tan(tilt)),.85,.88,.68,rake)
        engine.shape(buffer,null,x*1.5,-.3,s*10.68,1,1,1,turned(s*Math.PI/2,0,0))
      }
      engine.box(dark,0,-.86,s*10.2,3.7,.5,.3)
    }
    const headlamp=turnedPart(T,[
      [.233,-.068,0x343b3d],[.233,.033,0x868279],[.191,.066,0x55402b],
      [.167,.07,0xe69f52],[0,.083,0xfff5b8]
    ],16)
    for(const x of [-1.52,1.52]) {
      engine.shape(headlamp,null,x,1.21,10.46,1,1,1,forward)
      panelGlow(escort,x,1.21,10.548,1.62,1.98,0xffba65,1)
    }
    engine.finish(wear,2.1)
    const sideNumber=sign(escort,'E  /  42',-2.15,1.24,8.35,2.57,.67,'#712018')
    mounted(sideNumber,.044)
    sideNumber.rotation.y=-Math.PI/2
    mounted(sign(escort,'E  /  42',0,1.26,10.44,1.72,.58),.044)
    sun.position.set(-70,33,46)
    // The whole halo must stay inside the sky cylinder.
    glow(sky,-44.1,12.6,-90.3,0xff9141,80.5).material.opacity=.62
    return (s,t)=>{
      reel.visible=s.stage<3
      const braking=t-(s.diverted??t)
      escort.position.z=-11+Math.sin(t*.4)*2+braking*Math.min(braking,16)
      escort.visible=braking<11
      passing.forEach((m,i)=>m.position.z=offsets[i]+(18*t)%96)
    }
  }
}
