// Chapter 4. Orsa at first light. A hill village in two tiers, split by a mill stream.
const TOP=3, RAMPS=[[-14,-10],[2,8],[40,44]]

function ground(x,z) {
  if(z<=12) return TOP
  if(z<20) for(const [a,b] of RAMPS) if(x>=a && x<=b) return TOP*(20-z)/8
  return 0
}

const extra=[]
const solid=(kind,x,z,w,d,h)=>extra.push([kind,x,z,w,d,h])
// Straight wall between two points on one axis, leaving [from,to] openings along it.
function wall(kind,x0,z0,x1,z1,h,gaps=[],t=.4) {
  const alongX=z0===z1
  let start=alongX?x0:z0
  for(const [from,to] of [...gaps,[alongX?x1:z1,0]]) {
    const len=from-start, mid=(start+from)/2
    if(len>0) alongX?solid(kind,mid,z0,len,t,h):solid(kind,x0,mid,t,len,h)
    start=to
  }
}
function room(kind,x0,z0,x1,z1,h,{n=[],s=[],w=[],e=[]},t=.4) {
  wall(kind,x0,z0,x1,z0,h,n,t)
  wall(kind,x0,z1,x1,z1,h,s,t)
  wall(kind,x0,z0,x0,z1,h,w,t)
  wall(kind,x1,z0,x1,z1,h,e,t)
}

// Terrace wall, ramp parapets and the stream, crossed at three places.
wall('terrace',-31,12.2,48,12.2,TOP+1.1,[...RAMPS.slice(0,2),[29.5,32.5],RAMPS[2]])
for(const [a,b] of RAMPS) for(const x of [a-.2,b+.2]) solid('terrace',x,16,.4,8,1.2)
for(const [z0,z1] of [[-38,-22],[-20,12],[12,30.5],[35.5,56],[58,70]]) solid('stream',31,(z0+z1)/2,3,z1-z0,.6)
// Enterable buildings.
room('safehouse',-28,44,-20,52,6,{n:[[-25.5,-23.5]],e:[[48,50]]})
solid('table',-26,47.6,1.8,1,.8)
solid('bed',-27.2,50.6,1.2,2,.6)
room('exchange',12,18,22,28,6,{n:[[19,21]],s:[[15,17]]})
solid('switchboard',12.75,23,.7,4,2.2)
room('townhall',4,-32,16,-22,7.5,{s:[[9,11]],e:[[-28,-26]]})
solid('bureau',10,-30.6,3,1,1)
room('mill',33,-28,42.8,-18,7,{s:[[37,39]],w:[[-22,-20]]},.45)
// The two supply shutters occupy the first two door IDs.
const cell=2
extra.push(['door',39.5,-25.6,3,.08,2.4,cell])
for(const x of [38,41]) solid('cage',x,-26.6,.08,2,2.4)
solid('bench',39.5,-26.95,2,.5,.46)
solid('millstone',35.5,-23.5,2,2,1)
// Church, bell tower, houses and the small things in between.
solid('church',-8,-27,12,14,10)
solid('campanile',-16,-21,4,4,22)
const houses=[[-25,-13,8,6,7],[-25,-4,8,6,6.5],[-25,6,8,6,6],[-5,5,8,6,6.5],[15,5,8,6,6.5],[22,-6,6,8,7],
  [22,-30,6,8,6.5],[23,-17,6,6,6],[-20,24,8,6,6.5],[-4,22,6,6,6],[-22,36,6,8,6],[-10,46,6,6,6],
  [14,42,8,6,6],[24,42,6,6,6.5],[-2,48,6,6,6]]
for(const h of houses) solid('house',...h)
for(const z of [-35,-32.5,-30,-27.5,-25,-22.5]) solid('vines',-25.5,z,9,.5,1.2)
const olives=[[38,-34],[41,-34.5],[38,-12],[41,-8],[47,-12],[37,-3],[47,0],[40,3],[47,6],[8,-8],[47.3,27],[47.3,35],[47.3,43]]
for(const x of [38.5,42.5]) for(const z of [25,29,33,37,41,45]) olives.push([x,z])
for(const [x,z] of olives) solid('olive',x,z,.6,.6,3)
for(const [x,z] of [[-3,27],[7.5,41]]) solid('plane',x,z,.7,.7,4)
solid('fountain',2,34,4,4,1.1)
for(const z of [31.5,36.5]) solid('cafe',-2.5,z,.9,.9,.8)
solid('memorial',0,-11,2,2,3)
solid('well',-10,-8,2,2,1)
solid('sandbag',8,-19,3,.9,1)
solid('sandbag',3.5,-2.6,3,.9,1)
for(const [x,z] of [[36,56],[37,59.5],[45,64]]) solid('bale',x,z,1.6,1.6,1.4)

export const village={
  name:'The Informant', id:4,
  spawn:{x:-24.5,z:50.2,yaw:.1,pitch:.06}, east:48, south:70,
  pickups:[[-25.3,46,'medkit'],[-8,41,'M12'],[16,29.8,'ammo'],[12,-12,'grenade'],[24,-22,'medkit'],[39,32,'ammo']],
  time:'06:20', title:'Orsa at first light',
  story:'Mara recognised the name on the manifest. Aurel Dane, the village clockmaker, has been passing her information for years. He missed his dawn call. Leave the safe house and bring him back.',
  briefing:'Take the call on the safe house radio. The village cameras run through the telephone exchange on the square. The arrest log is in the town hall on the upper terrace. Climb by the main ramp, the west stair or the orchard track across the stream. The helicopter lands in the meadow past the ford.',
  transmission:'Mara • Aurel missed his check-in. A patrol took someone up the hill at first light.',
  radio:'SAFE / 4',
  messages:['Network on the line','Exchange cut, cameras dark','Log found: Aurel held at the mill','Aurel free: the cargo left by desert convoy. Helicopter inbound'],
  objectives:[
    {x:-21.5,z:45.8,name:'Answer the network',action:'Take the call'},
    {x:14,z:23,name:'Cut the exchange',action:'Pull the jacks'},
    {x:10,z:-29.3,name:'Read the arrest log',action:'Search the desk'},
    {x:39.5,z:-24.4,name:'Free Aurel',action:'Break the lock',unlock:cell},
    {x:41,z:62,name:'Board the helicopter',action:'Extract'}
  ],
  cameras:[{x:10.6,z:28.8,yaw:-2.3},{x:1.4,z:21,yaw:0},{x:26,z:37,yaw:Math.PI/2},{x:9,z:63.6,yaw:Math.PI}],
  cabins:[[14,56,7,5,3.4],[-10,62,7,5,3.4]],
  fences:[[-22,57.5,16,.25],[16,63,6,.25]],
  barriers:[[3.5,58,3,1],[6.5,62.5,3,1]],
  crates:[[17.5,51.5,2.6],[16,51.5,1.3],[-2,58,1.3],[14.5,-12,2.5],[14.5,-13.5,1.3],[35,-26.8,1.3]],
  rocks:[[44,56,4,3,1.6],[37,65,4,2.5,1.6],[46.5,-34,2.6,3,1.4],[-29,-37,3,2,1.2]],
  towers:[[-2,66]],
  trucks:[[12,66.5,1]],
  hangars:[],
  lamps:[[-6,30],[9.2,40.6],[-14,42],[1.2,24],[26,29.5],[-17,56],[8.6,52],[22,63]],
  extra,
  roofs:[[-24,48,8.4,8.4,3.2,6],[17,23,10.4,10.4,3.6,6.4],[10,-27,12.4,10.4,6.6,10.5],[37.9,-23,10.6,10.6,6.6,10]],
  routes:[
    [[-12,-17],[12,-17],[12,-4],[-12,-4]],
    [[6,-24.5],[14,-24.5],[14,-28],[6,-28]],
    [[2,-20.5],[18,-20.5]],
    [[-1,-35],[-1,-19.5]],
    [[-19.5,-36],[-19.5,-17],[-30,-17]],
    [[-29,-26.25],[-21.5,-26.25]],
    [[-17.5,-16],[-17.5,10],[-15,10]],
    [[1,10.5],[10,10.5],[10,-1],[1,-1]],
    [[27.6,-36],[27.6,10]],
    [[28.6,-21],[33.6,-21]],
    [[35,-20],[40.8,-20],[40.8,-23.5]],
    [[44,-36],[44,9],[36,9]],
    [[34,-31],[47,-31]],
    [[-5,29],[9,29],[9,39],[-5,39]],
    [[10,31],[28.5,31],[28.5,35],[10,35]],
    [[14,20],[20.5,20],[20.5,26],[14,26]],
    [[-29,22],[-29,41.5],[-14,41.5]],
    [[-3,55],[-15,55]],
    [[5,22],[5,57]],
    [[.5,60.2],[9.5,60.2]],
    [[9,50],[19.5,50],[19.5,61],[9,61]],
    [[27.5,22],[27.5,56]],
    [[36,22],[46,22],[46,47],[36,47]],
    [[34,52],[46.5,52],[46.5,68.5],[34,68.5]],
    [[20,50],[28,50],[28,64],[20,64]],
    [[-14,68],[-28,68],[-28,60],[-15,60]]
  ],
  ground,
  skipTerrain:true,
  drawMap(c) {
    c.fillStyle='#2a4a3c'
    c.fillRect(-45,-52,110,64.2)
    c.fillStyle='#55707a'
    for(const [x,z,w,d] of [[2,-2,6,22],[-14,-18,28,16],[-6,28,16,12],[2,20,6,50],[10,31,24,4],[-28,41,30,2],[16,-22,14,2]]) c.fillRect(x,z,w,d)
    c.fillStyle='#2f7fa6'
    c.fillRect(29.5,-52,3,130)
    c.fillStyle='#8d7a55'
    c.fillRect(29.5,30.5,3,5)
    c.fillRect(29.5,-22,3,2)
    c.strokeStyle='#ffdb85'
    c.lineWidth=.5
    c.beginPath()
    c.arc(41,62,4,0,Math.PI*2)
    c.stroke()
  },
  build({scene,T,b,glass,field,glow,group,mesh,sign,batch,texture}) {
    let seed=4242
    const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    const tile=(size,draw)=>{
      const map=texture(size,draw)
      map.wrapS=map.wrapT=T.RepeatWrapping
      map.anisotropy=4
      return map
    }
    const turn=(x,y,z,a)=>new T.Quaternion().setFromAxisAngle(new T.Vector3(x,y,z),a)
    const flat=geo=>{
      const g=geo.toNonIndexed()
      g.computeVertexNormals()
      return g
    }
    const gable=flat(new T.CylinderGeometry(1,1,1,3).rotateZ(Math.PI/2).rotateX(-Math.PI/2).translate(0,.5,0).scale(1,1/1.5,1/1.732))
    const spire=flat(new T.ConeGeometry(Math.SQRT1_2,1,4).rotateY(Math.PI/4).translate(0,.5,0))
    const drum=new T.CylinderGeometry(.5,.5,1,14), cone=new T.ConeGeometry(.5,1,10), cypress=new T.ConeGeometry(.5,1,6)
    const {box,beam,stone}=b
    const noise=(ctx,n,base,spots,count,size)=>{
      ctx.fillStyle=base
      ctx.fillRect(0,0,n,n)
      for(let i=0;i<count;i++) {
        ctx.fillStyle=spots[i%spots.length]
        ctx.fillRect(rng()*n,rng()*n,1+rng()*size,1+rng()*size)
      }
    }
    const grassMap=tile(256,(ctx,n)=>noise(ctx,n,'#c9d2b0',['#aab98a','#e0dcb8','#9fae80','#d8cfa8'],5000,4))
    const cobbleMap=tile(256,(ctx,n)=>{
      ctx.fillStyle='#6f6a63'
      ctx.fillRect(0,0,n,n)
      for(let y=0;y<n;y+=16) for(let x=-(y%32)/2;x<n;x+=16) {
        const v=170+rng()*60|0
        ctx.fillStyle='rgb('+v+','+(v*.95|0)+','+(v*.88|0)+')'
        ctx.beginPath()
        ctx.roundRect(x+1.5,y+1.5,13,13,4)
        ctx.fill()
      }
    })
    const plasterMap=tile(256,(ctx,n)=>noise(ctx,n,'#e9e4da',['#d6cfc2','#f4f0e8','#cfc6b6'],2600,9))
    const tileMap=tile(256,(ctx,n)=>{
      ctx.fillStyle='#7a4a38'
      ctx.fillRect(0,0,n,n)
      for(let y=0;y<n;y+=16) for(let x=(y%32)/2;x<n+16;x+=16) {
        const v=200+rng()*55|0
        const g=ctx.createLinearGradient(0,y,0,y+16)
        g.addColorStop(0,'rgb('+v+','+(v*.72|0)+','+(v*.58|0)+')')
        g.addColorStop(1,'rgb('+(v*.6|0)+','+(v*.4|0)+','+(v*.32|0)+')')
        ctx.fillStyle=g
        ctx.beginPath()
        ctx.ellipse(x,y+8,7.4,9,0,0,Math.PI*2)
        ctx.fill()
      }
    })
    const stoneMap=tile(256,(ctx,n)=>{
      ctx.fillStyle='#8d877c'
      ctx.fillRect(0,0,n,n)
      for(let y=0;y<n;y+=24) for(let x=-(y%48);x<n;x+=36+rng()*16) {
        const v=175+rng()*60|0
        ctx.fillStyle='rgb('+v+','+(v*.96|0)+','+(v*.88|0)+')'
        ctx.fillRect(x+2,y+2,30+rng()*10,20)
      }
    })
    const waterMap=tile(128,(ctx,n)=>noise(ctx,n,'#6f9fb0',['#a8d2de','#4f8597','#d8f0f4'],700,6))
    const terrain=batch(scene), street=batch(scene), plaster=batch(scene), tiles=batch(scene), masonry=batch(scene)

    // Ground: two tiers split by the stream channel, with ramps and paved streets.
    const grass=0xffffff, upper=0xf2f4ea
    terrain.box(grass,-35.75,-.3,86,130.5,.6,148)
    terrain.box(grass,90.25,-.3,86,115.5,.6,148)
    terrain.box(upper,-35.75,TOP/2-.3,-74,130.5,TOP+.6,172)
    terrain.box(upper,90.25,TOP/2-.3,-74,115.5,TOP+.6,172)
    for(const [y,z,d] of [[TOP-1,-74,172],[-1,86,148]]) masonry.box(0x6c6a60,31,y-.15,z,3,.3,d)
    for(const x of [29.35,32.65]) {
      masonry.box(0x9a948a,x,TOP/2-.6,-74,.3,TOP+.6,172)
      masonry.box(0x9a948a,x,-.6,86,.3,1.2,148)
    }
    masonry.box(0x6c6a60,31,.5,11.9,3,3,.2)
    const flow=new T.MeshLambertMaterial({map:waterMap,color:0x8fb9c4,transparent:true,opacity:.86})
    waterMap.repeat.set(1,40)
    for(const [y,z,d] of [[TOP-.45,-74,172],[-.45,86,148]]) {
      const surface=mesh(scene,new T.PlaneGeometry(3,d),flow,31,y,z)
      surface.rotation.x=-Math.PI/2
    }
    const fall=mesh(scene,new T.PlaneGeometry(3,TOP),new T.MeshBasicMaterial({map:waterMap,color:0xe8f6f8,transparent:true,opacity:.75}),31,TOP/2-.45,12.15)
    glow(scene,31,.2,13.2,0xffffff,4).material.opacity=.35
    for(const [x0,z0,x1,z1,y] of [[2,-2,8,12,TOP],[-14,-18,14,-2,TOP],[16,-22,29.5,-20,TOP],[-14,-2,-10,12,TOP],
      [2,20,8,70,0],[-6,28,10,40,0],[8,31,29.5,35,0],[-28,41,2,43,0],[40,20,44,50,0],[-12,20,-10,28,0]])
      street.box(0xd8d2c6,(x0+x1)/2,y+.01,(z0+z1)/2,x1-x0,.02,z1-z0)
    for(const [a,c] of RAMPS) {
      const mid=(a+c)/2
      street.box(0xcfc8bb,mid,TOP/2-.1,16,c-a,.25,Math.hypot(8,TOP),turn(1,0,0,Math.atan2(TOP,8)))
      for(let i=0;i<10;i++) box(0x8e877c,mid,TOP*(1-(i+.5)/10)+.04,12.4+i*.8,c-a-.1,.05,.08)
      for(const x of [a-.2,c+.2]) for(let i=0;i<4;i++) {
        const top=TOP*(1-i/4)+1.1
        masonry.box(0xb3ab9c,x,top/2,13+i*2,.4,top,2)
      }
    }
    for(const [,x,z,w,d,h] of extra.filter(e=>e[0]==='terrace' && e[4]<1)) {
      masonry.box(0xa8a092,x,h/2-.3,z,w,h+.6,d)
      box(0xc9c1b0,x,h-.25,z,w+.1,.12,d+.12)
    }
    // Footbridge to the mill, stone bridge on the bridge street and the ford.
    for(let z=-21.9;z<-20;z+=.3) b.box(0x7a6550,31,TOP+.04,z,3.4,.1,.26)
    for(const z of [-22,-20]) beam(0x5b4836,29.5,TOP+.95,z,32.6,TOP+.95,z,.05)
    masonry.box(0xb8af9e,31,-.3,33,3.6,.6,5.2)
    for(const z of [30.75,35.25]) masonry.box(0xc2b9a6,31,.45,z,3.4,.9,.4)
    for(let i=0;i<5;i++) stone(0xa39c90,30+i*.5-.5+(i%2)*.3,-.35,56.6+(i%3)*.4,.45,.25,.4)

    // Houses with tiled gables, shutters and flower boxes.
    const walls=[0xf0e2c4,0xe9c9a0,0xf3ece0,0xe5b7a2,0xd9dcc8], shutters=[0x3f6f8e,0x4f7d58,0x8a4a3a,0x356a74]
    function roof(x,y,z,w,d,rise,color=0xc9774f) {
      const alongX=w>=d, len=alongX?w:d, span=alongX?d:w
      const q=alongX?null:turn(0,1,0,Math.PI/2)
      tiles.shape(gable,color,x,y,z,len+.6,rise,span+.9,q)
      return alongX
    }
    function facade(x,y,z,w,d,h,i) {
      const shutter=shutters[i%4]
      for(const side of [-1,1]) {
        const alongX=w>=d, len=alongX?w:d
        for(let k=0;k<Math.floor(len/2.6);k++) {
          const u=-len/2+1.3+k*(len-2.6)/Math.max(1,Math.floor(len/2.6)-1)
          for(const level of h>5.4?[1.6,h-1.9]:[1.7]) {
            if(side>0 && level<2 && Math.abs(u)<1.2) continue
            const px=alongX?x+u:x+side*(w/2+.03), pz=alongX?z+side*(d/2+.03):z+u
            const lit=rng()<.25
            glass.box(lit?0xffd59a:0x33403f,px,y+level,pz,alongX?.8:.04,1.1,alongX?.04:.8)
            for(const s of [-1,1]) box(shutter,px+(alongX?s*.66:side*.04),y+level,pz+(alongX?side*.04:s*.66),alongX?.5:.06,1.15,alongX?.06:.5)
            if(level>2 && rng()<.6) {
              box(0x6a4a34,px+(alongX?0:side*.15),y+level-.65,pz+(alongX?side*.15:0),alongX?1:.3,.2,alongX?.3:1)
              box([0xd8434a,0xf0a63a,0xe86aa0][i%3],px+(alongX?0:side*.2),y+level-.47,pz+(alongX?side*.2:0),alongX?.9:.18,.18,alongX?.18:.9)
            }
          }
        }
      }
    }
    for(const [i,[x,z,w,d,h]] of houses.entries()) {
      const y=ground(x,z)
      plaster.box(walls[i%5],x,y+h/2-.25,z,w,h+.5,d)
      masonry.box(0xa59d8f,x,y+.3,z,w+.08,.6,d+.08)
      const alongX=roof(x,y+h,z,w,d,1.5+rng()*.6)
      facade(x,y,z,w,d,h,i)
      const front=z+d/2+.04
      box(0x5a3a28,x,y+1.1,front,1.1,2.2,.06)
      box(0xc9c1b0,x,y+2.28,front,1.4,.14,.2)
      const cx=x-w*.25, cz=z-d*.15
      masonry.box(0xbfb5a3,cx,y+h+1.3,cz,.7,1.6,.7)
      box(0x6e5d50,cx,y+h+2.15,cz,.85,.1,.85)
    }
    // Laundry between the lower houses, animated as one cloth strip each.
    const laundry=[]
    for(const [x0,z0,x1,z1,y] of [[-16,24,-7,22.5,4.6],[18,41,21,41,4.4],[-19,40,-13,46,4]]) {
      beam(0x2a2a2a,x0,y,z0,x1,y,z1,.012)
      const len=Math.hypot(x1-x0,z1-z0), n=Math.floor(len/.7)
      const geo=new T.PlaneGeometry(len*.9,.7,n*2,1)
      const colors=[]
      for(let k=0;k<geo.attributes.position.count;k++) {
        const c=new T.Color([0xf5f2ea,0x7fa6c8,0xe6c46a,0xd76a5a,0xf5f2ea][Math.floor((geo.attributes.position.getX(k)/len+.5)*5)%5])
        colors.push(c.r,c.g,c.b)
      }
      geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      const cloth=mesh(scene,geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),(x0+x1)/2,y-.38,(z0+z1)/2)
      cloth.rotation.y=-Math.atan2(z1-z0,x1-x0)
      laundry.push({cloth,rest:geo.attributes.position.array.slice()})
    }

    // Safe house: closed shutters, a lamp on the map table and an open front door.
    const sx=-24,sz=48
    for(const [,x,z,w,d,h] of extra.filter(e=>e[0]==='safehouse')) masonry.box(0xc9bda6,x,h/2-.25,z,w,h+.5,d)
    roof(sx,6,sz,8.4,8.4,2.2,0xb8694a)
    box(0x3b2e25,sx,3.15,sz,7.6,.15,7.6)
    for(let k=0;k<6;k++) box(0x4a3a2c,sx-3.4+k*1.36,3,sz,.2,.18,7.6)
    box(0x6b5440,-26,.78,47.6,1.8,.06,1)
    for(const [x,z] of [[-26.8,47.2],[-25.2,47.2],[-26.8,48],[-25.2,48]]) box(0x4a3a2c,x,.38,z,.07,.76,.07)
    box(0xe6dcc0,-26.2,.82,47.5,1,.01,.7)
    for(let k=0;k<5;k++) box(0xb8352a,-26.6+k*.18,.83,47.4+(k%2)*.2,.05,.01,.05)
    box(0x2a2a2a,-25.4,.9,47.8,.12,.2,.12)
    glow(scene,-25.4,1.15,47.8,0xffc070,2.6)
    box(0x7a5a40,-27.2,.3,50.6,1.2,.6,2)
    box(0xe8e0d0,-27.2,.65,50.6,1.1,.12,1.9)
    box(0x8a3a2a,-24.5,.01,49,3,.02,2)
    for(const z of [46,50]) {
      box(0x3f6f8e,-27.78,2,z,.06,1.3,1.1)
      glass.box(0xffe2a8,-27.75,2,z,.02,1.2,.04)
    }
    for(const z of [46,50]) box(0x3f6f8e,-28.23,2,z,.06,1.3,1.1)
    box(0x3f6f8e,-26.2,2,43.77,1.1,1.3,.06)
    box(0x3f6f8e,-26.2,2,44.23,1.1,1.3,.06)
    glass.box(0xffe2a8,-26.2,2,44.25,.04,1.2,.02)
    box(0x4a3a2c,-25.9,1.1,44,.3,2.2,.12)
    box(0x5a3a28,-25.2,1.1,43.4,.08,2.2,1)
    sign(scene,'MAP  /  ORSA',-23,1.9,51.78,1.5,.9,'#e6dcc0','#3a2e24').rotation.y=Math.PI

    // Telephone exchange: wires to the square and the switchboard inside.
    for(const [,x,z,w,d,h] of extra.filter(e=>e[0]==='exchange')) plaster.box(0xe3d2b0,x,h/2-.25,z,w,h+.5,d)
    roof(17,6,23,10.4,10.4,1.8)
    box(0x3b3430,17,3.65,23,9.6,.12,9.6)
    sign(scene,'POST  &  TELEGRAPH',16,4.3,28.24,4.6,.6,'#2f4f5e','#f2e6c8')
    for(let k=0;k<3;k++) glass.box(0x33403f,13.5+k*3.5,4.5,18-.24,1,1.1,.04)
    box(0x2b2520,12.75,1.1,23,.7,2.2,4)
    for(let k=0;k<40;k++) glass.box(k%7?0xfff0b0:0xff5b2e,13.12,.8+(k%5)*.3,21.3+(k/5|0)*.45,.02,.08,.08)
    for(let k=0;k<6;k++) beam(0x1b1b1b,13.15,.9+k*.2,21.6+k*.5,13.15,1.5-k*.1,22.4+k*.3,.012)
    sign(scene,'SWITCHBOARD',13.12,2.05,23,1.6,.3,'#2b2520','#e8d7a8').rotation.y=Math.PI/2
    glow(scene,15,3.2,23,0xffd59a,3).material.opacity=.4
    for(const [x,z] of [[11.4,29.4],[9.6,20.5],[1.6,44]]) {
      beam(0x5b4836,x,0,z,x,6.4,z,.1)
      box(0x5b4836,x,6.2,z,1.2,.1,.1)
    }
    for(const [x0,z0,x1,z1] of [[12,25,11.4,29.4],[12,21,9.6,20.5],[11.4,29.4,1.6,44]]) {
      let last=[x0,6.2,z0]
      for(let k=1;k<=6;k++) {
        const f=k/6, point=[x0+(x1-x0)*f,6.2-1.2*f*(1-f)*4*.3,z0+(z1-z0)*f]
        beam(0x1b1b1b,...last,...point,.012)
        last=point
      }
    }

    // Square: fountain, cafe and two plane trees.
    masonry.shape(new T.CylinderGeometry(2,2.1,.8,8),0xbfb5a3,2,.4,34,1,1,1)
    b.shape(new T.CylinderGeometry(1.8,1.8,.05,8),0x6fa7b8,2,.72,34,1,1,1)
    masonry.shape(drum,0xbfb5a3,2,1.3,34,.5,1.8,.5)
    masonry.shape(drum,0xbfb5a3,2,2.25,34,1.2,.15,1.2)
    const spray=mesh(scene,new T.ConeGeometry(.6,1.2,10,1,true),new T.MeshBasicMaterial({color:0xdff4f8,transparent:true,opacity:.45,depthWrite:false}),2,2.85,34)
    for(const z of [31.5,36.5]) {
      box(0x2d3a3e,-2.5,.77,z,.9,.05,.9)
      beam(0x2d3a3e,-2.5,0,z,-2.5,2.2,z,.03)
      b.shape(cone,[0xd8434a,0x3f6f8e][z>34?1:0],-2.5,2.3,z,2.6,.5,2.6)
      for(const s of [-1,1]) box(0x2d3a3e,-2.5+s*.8,.42,z,.4,.84,.4)
    }
    sign(scene,'CAFFE  ORSA',-4,2.6,25.04,2.4,.5,'#4f2a22','#f2e6c8')

    // Church and bell tower on the upper terrace.
    const cy=TOP
    plaster.box(0xe8dcc0,-8,cy+5,-27,12,10,14)
    roof(-8,cy+10,-27,12,14.4,3.2,0xb86a48)
    masonry.box(0xd5c9ae,-8,cy+6.5,-19.9,12.4,13,.4)
    masonry.shape(gable,0xd5c9ae,-8,cy+13,-19.9,12.4,2.4,.4)
    masonry.shape(new T.CylinderGeometry(4,4,10,12,1,false,Math.PI/2,Math.PI),0xe8dcc0,-8,cy+5,-34,1,1,1)
    glass.shape(drum,0xc98a3a,-8,cy+9,-19.68,2.6,.04,2.6,turn(1,0,0,Math.PI/2))
    box(0x4a3020,-8,cy+1.6,-19.66,2,3.2,.1)
    masonry.box(0xbfb5a3,-8,cy+3.4,-19.64,2.6,.3,.2)
    for(let k=0;k<3;k++) masonry.box(0xbfb5a3,-8,cy+.08+k*.16,-19.3+k*.3,4-k*.6,.16,.6)
    for(let k=0;k<4;k++) for(const s of [-1,1]) glass.box(0x8a6a3a,-8+s*6.03,cy+5,-31+k*3,.04,2.4,.9)
    const tx=-16,tz=-21
    masonry.box(0xd8ccb2,tx,cy+8,tz,4,16,4)
    for(const sx2 of [-1,1]) for(const sz2 of [-1,1]) masonry.box(0xd8ccb2,tx+sx2*1.6,cy+18,tz+sz2*1.6,.8,4,.8)
    masonry.box(0xc9bda6,tx,cy+20.2,tz,4.4,.4,4.4)
    masonry.box(0xc9bda6,tx,cy+16.1,tz,4.3,.2,4.3)
    tiles.shape(spire,0xb86a48,tx,cy+20.4,tz,4.6,4.2,4.6)
    beam(0x2a2a2a,tx,cy+24.6,tz,tx,cy+26,tz,.05)
    box(0x2a2a2a,tx,cy+25.6,tz,.7,.06,.06)
    const dial=texture(128,(ctx,n)=>{
      ctx.fillStyle='#f2ead6'
      ctx.beginPath()
      ctx.arc(64,64,58,0,Math.PI*2)
      ctx.fill()
      ctx.strokeStyle='#2a2a2a'
      ctx.lineWidth=4
      ctx.stroke()
      ctx.lineCap='round'
      for(const [a,len,w] of [[Math.PI*2*(6+20/60)/12,28,7],[Math.PI*2*20/60,44,4]]) {
        ctx.lineWidth=w
        ctx.beginPath()
        ctx.moveTo(64,64)
        ctx.lineTo(64+Math.sin(a)*len,64-Math.cos(a)*len)
        ctx.stroke()
      }
    })
    mesh(scene,new T.PlaneGeometry(2.2,2.2),new T.MeshBasicMaterial({map:dial,transparent:true}),tx,cy+13.4,tz+2.03)
    const bell=group(scene,tx,cy+19.3,tz)
    const bronze=batch(bell)
    bronze.beam(0x3a2f27,0,0,0,0,-.4,0,.04)
    bronze.shape(new T.CylinderGeometry(.35,.75,1.1,14,1,true),0x8a6a2a,0,-1,0,1,1,1)
    bronze.shape(drum,0x8a6a2a,0,-.45,0,.7,.12,.7)
    bronze.finish()
    beam(0x3a2f27,tx-1.8,cy+19.3,tz,tx+1.8,cy+19.3,tz,.08)
    // Pigeons circle the tower.
    const flock=group(scene,tx,cy+23,tz)
    const birds=batch(flock)
    for(let k=0;k<9;k++) {
      const a=k*.7, r=5+(k%3)*1.4
      for(const s of [-1,1]) birds.box(0x4b4f55,Math.cos(a)*r+s*.18,0,Math.sin(a)*r,.36,.03,.14,turn(0,0,1,s*.35))
    }
    const wings=birds.finish()

    // Town hall, held as the garrison office.
    for(const [,x,z,w,d,h] of extra.filter(e=>e[0]==='townhall')) masonry.box(0xd9c8a8,x,cy+h/2-.25,z,w,h+.5,d)
    roof(10,cy+7.5,-27,12.4,10.4,2,0xa85e40)
    box(0x3b3430,10,cy+3.6,-27,11.6,.15,9.6)
    for(let k=0;k<5;k++) {
      const x=5.6+k*2.2
      if(k===2) continue
      glass.box(0x33403f,x,cy+1.8,-21.77,1,1.6,.04)
      glass.box(k%2?0xffd59a:0x33403f,x,cy+5.4,-21.77,1,1.6,.04)
      masonry.box(0xc9bda6,x,cy+4.5,-21.7,1.3,.15,.3)
    }
    box(0x4a3020,10,cy+1.25,-21.76,2,2.5,.05)
    masonry.box(0xc9bda6,10,cy+4.4,-21.3,4,.2,1.4)
    for(const s of [-1,1]) beam(0x2a2a2a,10+s*1.9,cy+4.5,-20.6,10+s*1.9,cy+5.4,-20.6,.025)
    box(0x2a2a2a,10,cy+5.4,-20.6,3.8,.04,.04)
    sign(scene,'MUNICIPIO',10,cy+6.7,-21.76,3.4,.55,'#d9c8a8','#3a2e24')
    const banners=[]
    for(const x of [6.7,13.3]) {
      const geo=new T.PlaneGeometry(1.2,3.4,1,8)
      const flag=mesh(scene,geo,new T.MeshLambertMaterial({map:texture(64,(ctx,n)=>{
        ctx.fillStyle='#5b1f1a'
        ctx.fillRect(0,0,n,n)
        ctx.fillStyle='#1d1b1a'
        ctx.fillRect(n*.38,0,n*.24,n)
        ctx.fillStyle='#d8c9a6'
        ctx.beginPath()
        ctx.arc(n/2,n*.3,n*.14,0,Math.PI*2)
        ctx.fill()
      }),side:T.DoubleSide}),x,cy+4.2,-21.5)
      banners.push({flag,rest:geo.attributes.position.array.slice()})
    }
    box(0x5a4632,10,cy+.48,-30.6,3,.08,1)
    for(const x of [8.6,11.4]) box(0x3a2f27,x,cy+.24,-30.6,.1,.48,.9)
    box(0xe9e4d4,9.6,cy+.53,-30.5,.8,.04,.6)
    box(0x2a4a5a,10.4,cy+.55,-30.6,.5,.06,.7)
    for(let k=0;k<4;k++) box(0x5a6468,5,cy+.9,-30.5+k*1.2,.6,1.8,1)
    sign(scene,'ARRESTS  /  06',10,cy+2,-31.77,1.6,.9,'#e6dcc0','#5b1f1a')
    glow(scene,10,cy+3.2,-27,0xffd59a,3.4).material.opacity=.4
    for(const [x,z] of [[8,-19],[3.5,-2.6]]) for(let k=0;k<6;k++) b.box(0x9a8a62,x-1.1+(k%3)*1.1,cy+.25+(k>2?.5:0),z,1.05,.5,.85)
    masonry.box(0xbfb5a3,0,cy+.4,-11,2.4,.8,2.4)
    masonry.box(0xd8ccb2,0,cy+2,-11,1,3.2,1)
    masonry.shape(spire,0xd8ccb2,0,cy+3.6,-11,1,1.2,1)
    masonry.shape(drum,0xa59d8f,-10,cy+.5,-8,2,1,2)
    for(const s of [-1,1]) beam(0x5b4836,-10+s*.9,cy+1,-8,-10+s*.9,cy+2.6,-8,.06)
    beam(0x5b4836,-10.9,cy+2.6,-8,-9.1,cy+2.6,-8,.06)

    // Mill on the east bank. The wheel turns in the stream.
    for(const [,x,z,w,d,h] of extra.filter(e=>e[0]==='mill')) masonry.box(0xbfb3a0,x,cy+h/2-.25,z,w,h+.5,d)
    roof(37.9,cy+7,-23,10.8,10.8,2.4,0x8a5a44)
    box(0x3b3430,37.9,cy+3.6,-23,9.8,.12,9.8)
    masonry.shape(drum,0x8d877c,35.5,cy+.5,-23.5,2,1,2)
    masonry.shape(drum,0xa59d8f,35.5,cy+1.08,-23.5,1.8,.16,1.8)
    for(let k=0;k<5;k++) b.box(0xd8c9a6,42.1,cy+.3+(k>2?.6:0),-19+(k%3)*-.7,.7,.6,.6)
    const grille=group(scene,39.5,cy,-25.6)
    const bars=batch(grille)
    for(let k=0;k<8;k++) bars.beam(0x2a2a2a,-1.47+k*.42,0,0,-1.47+k*.42,2.4,0,.026)
    for(const y of [.1,.88,2.35]) bars.box(0x2a2a2a,0,y,0,3,.06,.06)
    bars.box(0xd99c42,1.24,.94,0,.24,.25,.12)
    bars.finish()
    for(const s of [-1,1]) box(0x2a2a2a,39.5+s*1.5,cy+1.2,-26.6,.06,2.4,2)
    box(0x674531,39.5,cy+.405,-26.95,2,.09,.5)
    for(const side of [-1,1]) box(0x443023,39.5+side*.85,cy+.18,-26.95,.12,.36,.49)
    const aurel=field.Aurel
    aurel.position.set(39.5,cy,-26.87)
    aurel.rotation.y=Math.PI
    scene.add(aurel)
    glow(scene,39.5,cy+2.9,-24,0xffb060,2.2).material.opacity=.45
    sign(scene,'MULINO',37.9,cy+5.5,-17.75,2.2,.5,'#bfb3a0','#3a2e24')
    const wheel=group(scene,31,cy+.6,-24.6)
    const paddles=batch(wheel)
    for(let k=0;k<12;k++) {
      const a=k*Math.PI/6
      paddles.box(0x5b4836,0,Math.sin(a)*1.4,Math.cos(a)*1.4,1.4,.6,.08,turn(1,0,0,Math.PI/2-a))
      paddles.beam(0x4a3a2c,0,0,0,0,Math.sin(a)*1.6,Math.cos(a)*1.6,.05)
    }
    for(const s of [-.65,.65]) paddles.shape(new T.TorusGeometry(1.6,.07,4,24).rotateY(Math.PI/2),0x4a3a2c,s,0,0,1,1,1)
    paddles.finish()
    beam(0x3a2f27,31,cy+.6,-24.6,33,cy+.6,-24.6,.12)

    // Vineyard rows and olive trees.
    for(const [,x,z,w] of extra.filter(e=>e[0]==='vines')) {
      for(let k=0;k<=w;k+=1.5) beam(0x6a5440,x-w/2+k,cy,z,x-w/2+k,cy+1.3,z,.04)
      box(0x2a2a2a,x,cy+1.1,z,w,.02,.02)
      for(let k=0;k<w;k++) stone(rng()<.15?0x5a3a5a:0x5f7f3a,x-w/2+.5+k,cy+.8+rng()*.25,z,.6,.4,.32)
    }
    // Cross two sprays of leaves over each branch. All trees use one draw call.
    const leaves=texture(256,ctx=>{
      for(let k=0;k<96;k++) {
        const a=rng()*Math.PI*2,r=100*Math.sqrt(rng())
        const x=128+Math.cos(a)*r,y=128+Math.sin(a)*r
        for(let i=0;i<52;i++) {
          ctx.fillStyle=['#39483a','#536347','#798355','#a7ab67'][Math.min(3,Math.floor((1-y/256)*2+rng()*2))]
          ctx.beginPath()
          ctx.ellipse(x+40*rng()-20,y+42*rng()-21,6,2.8,rng()*Math.PI,0,2*Math.PI)
          ctx.fill()
        }
      }
    })
    const crowns=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshLambertMaterial({
      map:leaves,alphaTest:.45,side:T.DoubleSide
    }),(olives.length+2)*12)
    const twig=new T.Object3D()
    let index=0
    for(const [x,z,scale=1] of [...olives,[-3,27,1.82],[7.5,41,1.82]]) {
      const y=ground(x,z),u=x+rng()*.5-.25,v=y+scale*1.6
      beam(0x605044,x,y,z,u,v,z,.14*scale)
      for(let k=0;k<6;k++) {
        const a=k*2.4+rng()*.4,r=(k<5?1.1:.2)*scale
        twig.position.set(u+Math.cos(a)*r,v+(.6+rng()*.64)*scale,z+Math.sin(a)*r)
        beam(0x574639,u,v-.48,z,...twig.position.toArray(),.065*scale)
        twig.scale.set(2.88*scale,2*scale,1)
        for(let j=0;j<2;j++) {
          twig.rotation.set(.25-rng()*.6,a+j*Math.PI/2,.22-rng()*.44,'YXZ')
          twig.updateMatrix()
          crowns.setMatrixAt(index++,twig.matrix)
        }
      }
    }
    crowns.castShadow=true
    scene.add(crowns)

    // Checkpoint, depot signs and the meadow landing zone.
    sign(scene,'HALT  /  CHECKPOINT 3',5,2.4,57.4,2.8,.6,'#5b1f1a','#f2e6c8').rotation.y=Math.PI
    for(const x of [1.9,8.1]) beam(0x2a2a2a,x,0,57.5,x,2.8,57.5,.06)
    for(let k=0;k<5;k++) beam(k%2?0xe8e2d0:0xb8352a,2+k*.6,1.1+k*.66,57.5,2.6+k*.6,1.76+k*.66,57.5,.06)
    const search=group(scene,-2,7.2,66)
    mesh(search,new T.CylinderGeometry(.2,3.6,26,12,1,true).translate(0,-13,0),new T.MeshBasicMaterial({color:0xfff2c8,transparent:true,opacity:.07,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide})).rotation.x=-1.2
    for(const [x,z] of [[36,56],[37,59.5],[45,64]]) b.shape(drum,0xd9b860,x,.7,z,1.6,1.6,1.4,turn(1,0,0,Math.PI/2))
    for(let k=0;k<8;k++) {
      const a=k*Math.PI/4
      box(0xff6a2a,41+Math.sin(a)*4.5,.02,62+Math.cos(a)*4.5,.8,.03,.8)
    }
    beam(0x9a9a9a,47.6,0,50.5,47.6,5,50.5,.05)
    const sock=group(scene,47.6,4.9,50.5)
    const tube=batch(sock)
    tube.shape(new T.CylinderGeometry(.3,.15,1.8,10,1,true).rotateZ(Math.PI/2).translate(-.9,0,0),0xff6a2a,0,0,0,1,1,1)
    tube.finish()

    // Backdrop: rising hills, cypress lines and mountains.
    const hills=batch(scene)
    for(let k=0;k<26;k++) {
      const a=k/26*Math.PI*2, r=120+rng()*40
      hills.stone(0x7f9468,8+Math.cos(a)*r,-8,16+Math.sin(a)*r,40+rng()*20,18+rng()*16,30+rng()*10)
    }
    for(let k=0;k<7;k++) hills.stone(0x8a96a8,-120+k*45,-10,-230-rng()*30,60,70+rng()*40,40)
    for(let k=0;k<5;k++) hills.stone(0xeef2f6,-120+k*45+rng()*8,40+rng()*12,-232,22,14,18)
    for(let k=0;k<70;k++) {
      const side=k%4, u=rng()
      const x=side===0?-34-rng()*30:side===1?51+rng()*30:-31+u*79
      const z=side===2?-41-rng()*30:side===3?73+rng()*30:-38+u*108
      const y=ground(Math.max(-31,Math.min(48,x)),Math.max(-38,Math.min(70,z)))
      hills.shape(cypress,0x3f5a3a,x,y+4,z,1.2+rng()*.4,8+rng()*4,1.2+rng()*.4)
    }
    hills.finish()

    // The helicopter arrives after Aurel is free and settles on the landing zone.
    const heli=group(scene)
    heli.visible=false
    let rotor=null, fan=null
    if(field?.Kite) {
      rotor=field.Rotor.clone()
      fan=field.Fan.clone()
      heli.add(field.Kite.clone(),rotor,fan)
      rotor.position.y=1.67
      fan.position.set(.21,1.42,7)
      for(const s of [-1,1]) glow(heli,s*1.32,.5,.7,s>0?0x20ffc0:0xff3810,.82)
    }
    let arrival=null
    const smoke=[]
    for(let k=0;k<5;k++) {
      const puff=glow(scene,0,0,0,0xd8d2c8,2)
      puff.material.blending=T.NormalBlending
      smoke.push(puff)
    }

    terrain.finish(grassMap,6)
    street.finish(cobbleMap,2.5)
    plaster.finish(plasterMap,3)
    tiles.finish(tileMap,1.6)
    masonry.finish(stoneMap,3)

    return (s,t)=>{
      waterMap.offset.y=-t*.25
      fall.material.opacity=.6+Math.sin(t*7)*.08
      spray.scale.set(1+Math.sin(t*9)*.06,1+Math.sin(t*5)*.1,1+Math.cos(t*9)*.06)
      wheel.rotation.x=-t*.8
      bell.rotation.x=s.stage>=4?Math.sin(t*2.6)*.55:Math.sin(t*.4)*.03
      flock.rotation.y=t*.22
      flock.position.y=cy+23+Math.sin(t*.5)*1.2
      wings.scale.y=1+Math.sin(t*14)*.8
      search.rotation.y=Math.sin(t*.35)*1.4
      sock.rotation.y=-.6+Math.sin(t*.7)*.25
      sock.rotation.z=Math.sin(t*1.9)*.05
      if(s.stage>=4) arrival??=t
      else arrival=null
      const released=arrival===null?0:Math.min(1,(t-arrival)*1.5)
      grille.position.y=cy+2.5*released
      grille.visible=released<1
      aurel.visible=released<1
      for(const {cloth,rest} of laundry) {
        const p=cloth.geometry.attributes.position
        for(let k=0;k<p.count;k++) {
          const sag=(rest[k*3+1]<0?1:.25)
          p.setZ(k,Math.sin(t*3.2+rest[k*3]*2.1)*.12*sag)
        }
        p.needsUpdate=true
      }
      for(const {flag,rest} of banners) {
        const p=flag.geometry.attributes.position
        for(let k=0;k<p.count;k++) p.setZ(k,(1+Math.sin(t*2.4-rest[k*3+1]*1.4))*.05*(1.7-rest[k*3+1]))
        p.needsUpdate=true
      }
      for(const [k,puff] of smoke.entries()) {
        const f=(t*.18+k/5)%1, [x,z,w,d,h]=houses[k*3]
        puff.position.set(x-w*.25+f*1.5,ground(x,z)+h+2.4+f*5,z-d*.15+f*.6)
        puff.material.opacity=(1-f)*.35
        puff.scale.setScalar(1.2+f*3)
      }
      heli.visible=arrival!==null && field?.Kite!==undefined
      if(heli.visible) {
        const f=Math.min(1,(t-arrival)/14), ease=1-(1-f)**3
        heli.position.set(70+(41-70)*ease,26*(1-ease)**1.5,170+(62-170)*ease)
        heli.rotation.set(-.12*(1-f),.35*(1-ease),.04*Math.sin(t))
        rotor.rotation.y=t*33
        fan.rotation.x=t*49
      }
    }
  }
}
