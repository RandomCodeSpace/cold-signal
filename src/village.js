// Chapter 4. Orsa at first light. A hill village in two tiers, split by a mill stream.
import { surfaces } from './surfaces.js'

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
// The last value turns the short side of the crown to the nearest house wall.
const planes=[[-3,27,Math.PI/2],[7.5,41,0]]
for(const [x,z] of planes) solid('plane',x,z,.7,.7,4)
solid('fountain',2,34,4,4,1.1)
for(const z of [31.5,36.5]) solid('cafe',-2.5,z,.9,.9,.8)
solid('memorial',0,-11,2,2,3)
solid('well',-10,-8,2,2,1)
solid('sandbag',8,-19,3,.9,1)
solid('sandbag',3.5,-2.6,3,.9,1)
for(const [x,z] of [[36,56],[37,59.5],[45,64]]) solid('bale',x,z,1.6,1.6,1.4)

export const village={
  surfaces:['plaster','masonry','planks'],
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
  build({scene,T,grove,surface,shaft,b,glass,field,glow,group,mesh,sign,batch,texture}) {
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
    const drum=new T.CylinderGeometry(.5,.5,1,14), cone=new T.ConeGeometry(.5,1,10)
    const pot=new T.CylinderGeometry(.5,.36,1,7)
    const {box,beam,stone}=b
    // These textures have their own random values. Skip the values of earlier textures, so that all objects keep their places.
    let own=977
    const dice=()=>((own=Math.imul(own,1664525)+1013904223>>>0)/4294967296)
    for(let i=0;i<36264;i++) rng()
    // Dry summer grass: earth below, then short blades. A blade that crosses the edge continues on the other side.
    const grassMap=tile(512,(ctx,n)=>{
      ctx.fillStyle='#8d8a62'
      ctx.fillRect(0,0,n,n)
      const tones=['#6f7a45','#8f9a5c','#a9ab70','#5d6a3d','#c2bd86','#7d8750']
      ctx.lineWidth=1.6
      for(let i=0;i<tones.length*3;i++) {
        ctx.strokeStyle=tones[i%tones.length]
        ctx.beginPath()
        for(let j=0;j<420;j++) {
          const x=dice()*n,y=dice()*n,a=dice()*6.28,r=4+dice()*9
          for(const u of x<13?[0,n]:x>n-13?[0,-n]:[0]) for(const v of y<13?[0,n]:y>n-13?[0,-n]:[0]) {
            ctx.moveTo(x+u,y+v)
            ctx.lineTo(x+u+Math.cos(a)*r,y+v+Math.sin(a)*r)
          }
        }
        ctx.stroke()
      }
    })
    // Setts of uneven size and tone with worn, rounded tops and dark joints.
    const cobbleMap=tile(512,(ctx,n)=>{
      ctx.fillStyle='#4b463f'
      ctx.fillRect(0,0,n,n)
      for(let row=0;row<16;row++) for(let i=0;i<=16;i++) {
        const edge=k=>((k%16+16)%16*7+row*5)%9-4
        const x=i*32-(row%2)*16+edge(i)*.7,w=32+(edge(i+1)-edge(i))*.7-4,y=row*32+2+(i%16*3+row)%3-1
        const v=138+((i%16)*37+row*53)%64
        const top=ctx.createLinearGradient(x,y,x+w*.5,y+28)
        top.addColorStop(0,'rgb('+(v*1.16|0)+','+(v*1.1|0)+','+(v|0)+')')
        top.addColorStop(1,'rgb('+(v*.84|0)+','+(v*.79|0)+','+(v*.72|0)+')')
        ctx.fillStyle=top
        ctx.beginPath()
        ctx.roundRect(x+2,y,w,27,9)
        ctx.fill()
      }
      for(let i=0;i<5200;i++) {
        ctx.fillStyle=i%2?'#ffffff1c':'#0000002a'
        ctx.fillRect(dice()*n,dice()*n,1+dice()*2,1+dice()*2)
      }
    })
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
    for(let i=0;i<3600;i++) rng()
    // Long soft ripples. The shader derives the waves from them.
    const waterMap=tile(256,(ctx,n)=>{
      ctx.fillStyle='#5f8f9e'
      ctx.fillRect(0,0,n,n)
      for(let i=0;i<900;i++) {
        const x=dice()*n,y=dice()*n,w=4+dice()*13,h=1+dice()*2.6
        ctx.fillStyle=i%2?'#a8d2de2c':'#2d566538'
        for(const u of [0,x<17?n:-n]) for(const v of [0,y<4?n:-n]) {
          ctx.beginPath()
          ctx.ellipse(x+u,y+v,w,h,0,0,7)
          ctx.fill()
        }
      }
    })
    const terrain=batch(scene), street=batch(scene), plaster=batch(scene), tiles=batch(scene), masonry=batch(scene), floor=batch(scene)
    const {skin,paint,atlas,decals}=surfaces(texture,4242)
    const blinds=[[63,111,142],[79,125,88],[138,74,58],[53,106,116]]
    // Doors, windows, shutters, papers and the switchboard share one texture.
    const art=decals(scene,atlas(1024,[
      ['door',128,256,paint.door()],
      ['doorB',128,256,paint.door({base:[66,96,78],panels:[2,3]})],
      ['gate',128,256,paint.door({base:[78,54,36],panels:[1,3],brass:[60,58,56]})],
      ['jacks',256,160,paint.jacks()],
      ['board',256,160,paint.board({head:'ORSA'})],
      ['ledger',96,128,paint.sheet({ruled:true,rows:14})],
      ['window',128,192,paint.window()],
      ['lit',128,192,paint.window({lit:true})],
      ...blinds.map((base,i)=>['shutter'+i,64,192,paint.shutter({base})]),
      // Closed shutters seen through the frame, with daylight between the leaves.
      ['closed',128,192,(ctx,w,h)=>{
        for(const x of [0,w/2]) {
          ctx.save()
          ctx.translate(x,0)
          paint.shutter({base:blinds[0]})(ctx,w/2,h)
          ctx.restore()
        }
        ctx.fillStyle='#ffe9b4'
        ctx.fillRect(w/2-1.5,h*.03,3,h*.94)
      }],
      ['map',256,192,paint.chart({sea:'#dfd8c0',land:'#cfd2a4',title:'ORSA'})],
      ['locker',128,192,paint.locker({base:[110,118,120]})],
      ['rug',192,128,paint.rug()],
      ['order',96,128,paint.sheet({head:'ARREST',stamp:'HELD'})],
      ['poster',96,128,paint.sheet({page:'#e2d6b4',head:'CURFEW',rows:7,ink:'#5b1f1a'})],
      ['vignette',128,128,paint.soft({shape:'frame',alpha:.45})],
      ['shadow',64,64,paint.soft({alpha:.55})],
      ['books',256,64,paint.spines()],
      // Church glass: a stone ring round twelve petals, and a leaded window with a round top.
      ['rose',128,128,(ctx,w)=>{
        ctx.translate(w/2,w/2)
        const disc=(r,c,x=0,y=0,ry=r)=>{
          ctx.fillStyle=c
          ctx.beginPath()
          ctx.ellipse(x,y,r,ry,0,0,Math.PI*2)
          ctx.fill()
        }
        disc(63,'#a89c84')
        disc(54,'#221d1b')
        for(let k=0;k<12;k++) {
          disc(7.6,['#a8582c','#345f7a','#b98a38'][k%3],0,-31,15)
          disc(4,'#b98a38',0,-49.5)
          ctx.rotate(Math.PI/6)
        }
        disc(12,'#a89c84')
        disc(9,'#7c3a34')
      }],
      ['drain',64,64,paint.grille({base:[62,62,60]})],
      ['pane',64,160,(ctx,w,h)=>{
        const arch=(inset,c)=>{
          ctx.fillStyle=c
          ctx.beginPath()
          ctx.arc(w/2,w/2,w/2-inset,Math.PI,0)
          ctx.lineTo(w-inset,h-inset)
          ctx.lineTo(inset,h-inset)
          ctx.fill()
        }
        arch(1,'#b3a68c')
        arch(6,'#8a6434')
        ctx.clip()
        for(let y=0,k=0;y<h;y+=13) for(let x=0;x<w;x+=13,k++) {
          ctx.fillStyle=['#94703c','#7c5a30','#a5814a','#5a6a5c'][k*7%11%4]
          ctx.fillRect(x+1,y+1,11,11)
        }
      }],
      ['hay',128,32,(ctx,w,h)=>{
        ctx.fillStyle='#b99a52'
        ctx.fillRect(0,0,w,h)
        for(let k=0;k<420;k++) {
          ctx.fillStyle=['#cbb06a','#a38645','#c2a45c'][k%3]
          ctx.fillRect(rng()*w-8,rng()*h,5+rng()*16,1)
        }
      }],
      ['haycut',128,128,(ctx,w)=>{
        ctx.beginPath()
        ctx.arc(w/2,w/2,w/2-1,0,Math.PI*2)
        ctx.fillStyle='#b99a52'
        ctx.fill()
        ctx.lineWidth=1.3
        for(let k=0;k<420;k++) {
          const a=rng()*7
          ctx.strokeStyle=['#96793a','#cbb06a','#aa8c47'][k%3]
          ctx.beginPath()
          ctx.arc(w/2,w/2,Math.sqrt(rng())*(w/2-3),a,a+.15+rng()*.5)
          ctx.stroke()
        }
      }]
    ]))
    // Leaf cards for the vines and the plant pots: x, y, z, yaw, lean, width, height.
    const leaves=[]
    // Doorway of an enterable building: timber frame, an open barred transom below the floor slab and wall above it.
    function doorway(x,z,alongX,base,slab,top,skinned,colour,t=.4) {
      for(const s of [-1,1]) box(0x4a3424,alongX?x+s*1.03:x,base+slab/2,alongX?z:z+s*1.03,alongX?.08:t+.1,slab,alongX?t+.1:.08)
      box(0x4a3424,x,base+2.36,z,alongX?2.14:t+.1,.1,alongX?t+.1:2.14)
      for(let k=-2;k<=2;k++) beam(0x1c1c1c,alongX?x+k*.34:x,base+2.4,alongX?z:z+k*.34,alongX?x+k*.34:x,base+slab,alongX?z:z+k*.34,.02)
      skinned.box(colour,x,(base+slab+top)/2,z,alongX?2:t,top-base-slab,alongX?t:2)
      street.box(0xb8b0a0,x,base+.02,z,alongX?2:t+.04,.04,alongX?t+.04:2)
    }
    // Boarded ceiling between joists. The outer bays are darker and a soft shadow gathers at the walls.
    function ceiling(x,y,z,w,d,boards,joists) {
      const n=Math.round(w/1.4), bay=w/n
      for(let k=0;k<n;k++) boards[0].box(k%(n-1)?boards[1]:boards[2],x-w/2+(k+.5)*bay,y-.015,z,bay,.03,d)
      for(let k=0;k<=n;k++) floor.box(joists,x-w/2+k*bay,y-.12,z,.16,.22,d)
      art.shade('vignette',x,y-.04,z,w,d,0,Math.PI/2)
    }
    // Table or desk lamp with a lit shade.
    function lamp(x,y,z,shade=0x4f7d58) {
      b.shape(drum,0x2a2a2a,x,y+.015,z,.14,.03,.14)
      beam(0x2a2a2a,x,y,z,x,y+.4,z,.012)
      b.shape(cone,shade,x,y+.44,z,.26,.16,.26)
      glass.box(0xffe6b8,x,y+.39,z,.05,.04,.05)
      glow(scene,x,y+.36,z,0xffd59a,.9)
    }
    // Hanging lamp below a joist at height y.
    function pendant(x,y,z,drop) {
      beam(0x2a2a2a,x,y,z,x,y-drop,z,.012)
      b.shape(cone,0x4f7d58,x,y-drop,z,.6,.26,.6)
      glass.box(0xffe6b8,x,y-drop-.15,z,.1,.08,.1)
      glow(scene,x,y-drop-.18,z,0xffd59a,1.5).material.opacity=.6
    }
    function indoor(x,y,z,power=12) {
      const light=new T.PointLight(0xffd9a0,power,10)
      light.position.set(x,y,z)
      scene.add(light)
      return light
    }

    // Ground: two tiers split by the stream channel, with ramps and paved streets.
    const grass=0xffffff, upper=0xf2f4ea
    terrain.box(grass,-35.75,-.3,86,130.5,.6,148)
    terrain.box(grass,90.25,-.3,86,115.5,.6,148)
    terrain.box(upper,-35.75,TOP/2-.3,-74,130.5,TOP+.6,172)
    terrain.box(upper,90.25,TOP/2-.3,-74,115.5,TOP+.6,172)
    for(const [y,z,d] of [[TOP-1,-74,172],[-1,86,148]]) masonry.box(0x6c6a60,31,y-.15,z,3,.3,d)
    // The kerbs stand 3 cm proud of the grass on each side, so that no two faces share a plane.
    for(const x of [29.38,32.62]) {
      masonry.box(0x9a948a,x,TOP/2-.27,-74,.3,TOP+.6,172)
      masonry.box(0x9a948a,x,-.57,86,.3,1.2,148)
    }
    masonry.box(0x6c6a60,31,.75,11.9,3,3.5,.2)
    const flow=surface(waterMap,false,{projected:true,stain:[.3,.1,.12,0],polish:[.05,.85,0]})
    flow.color.set(0x8fb9c4)
    flow.transparent=true
    flow.opacity=.86
    waterMap.repeat.set(1,40)
    for(const [y,z,d] of [[TOP-.45,-74,172],[-.45,86,148]]) {
      const water=mesh(scene,new T.PlaneGeometry(3,d),flow,31,y,z)
      water.rotation.x=-Math.PI/2
    }
    // A thin sheet of water with white threads.
    const sheet=tile(64,(ctx,n)=>{
      ctx.fillStyle='rgba(128,168,182,.72)'
      ctx.fillRect(0,0,n,n)
      for(let k=0;k<90;k++) {
        ctx.fillStyle='rgba(240,250,252,'+(.12+rng()*.4)+')'
        const x=rng()*n,y=rng()*n,h=12+rng()*40
        for(const v of [y,y-n]) ctx.fillRect(x,v,.6+rng()*1.6,h)
      }
    })
    const fall=mesh(scene,new T.PlaneGeometry(3,TOP),new T.MeshBasicMaterial({map:sheet,transparent:true,opacity:.75,depthWrite:false}),31,TOP/2-.45,12.15)
    const foam=glow(scene,31,-.2,12.5,0xffffff,1)
    foam.scale.set(4.4,1.2,1)
    foam.material.opacity=.4
    for(const [x0,z0,x1,z1,y] of [[2,-2,8,12,TOP],[-14,-18,14,-2,TOP],[16,-22,29.5,-20,TOP],[-14,-2,-10,12,TOP],
      [2,20,8,70,0],[-6,28,10,40,0],[8,31,29.5,35,0],[-28,40,2,43.8,0],[39.3,20,44,22.5,0],[39.3,22.5,41.7,50,0],[-12,20,-10,28,0]])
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
    for(const [x,w] of [[-66,70],[98,100]]) {
      masonry.box(0xa8a092,x,TOP/2+.25,12.2,w,TOP+1.7,.4)
      box(0xc9c1b0,x,TOP+.85,12.2,w,.12,.52)
    }
    // Footbridge to the mill, stone bridge on the bridge street and the ford.
    for(let z=-21.9;z<-20;z+=.3) b.box(0x7a6550,31,TOP+.04,z,3.4,.1,.26)
    for(const z of [-22,-20]) {
      beam(0x5b4836,29.5,TOP+.95,z,32.6,TOP+.95,z,.05)
      for(const x of [29.6,31.05,32.5]) box(0x5b4836,x,TOP+.42,z,.08,1.04,.08)
    }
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
            const yaw=alongX?(side>0?0:Math.PI):side*Math.PI/2
            ;(lit?art.glow:art.quad)(lit?'lit':'window',alongX?px:x+side*(w/2+.012),y+level,alongX?z+side*(d/2+.012):pz,.86,1.2,yaw)
            for(const s of [-1,1]) art.slab(b,shutter,'shutter'+i%4,px+(alongX?s*.67:side*.01),y+level,pz+(alongX?side*.01:s*.67),.48,1.2,yaw,.05)
            box(0xc9c1b0,px+(alongX?0:side*.05),y+level-.64,pz+(alongX?side*.05:0),alongX?1:.16,.07,alongX?.16:1)
            if(level>2 && rng()<.6) {
              box(0x6a4a34,px+(alongX?0:side*.15),y+level-.65,pz+(alongX?side*.15:0),alongX?.96:.3,.2,alongX?.3:.96)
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
      art.slab(b,0x4a3020,i%2?'doorB':'door',x,y+1.09,front,1.06,2.18,0,.05)
      box(0xc9c1b0,x,y+2.28,front,1.4,.14,.2)
      for(const s of [-1,1]) box(0xc9c1b0,x+s*.61,y+1.1,front+.01,.12,2.2,.1)
      street.box(0xb8b0a0,x,y+.04,front+.2,1.5,.08,.46)
      const cx=x-w*.25, cz=z-d*.15
      masonry.box(0xbfb5a3,cx,y+h+1.3,cz,.7,1.6,.7)
      box(0x6e5d50,cx,y+h+2.15,cz,.85,.1,.85)
      // Wall lamp and plant pots at the door, a downpipe at the corner.
      box(0x2a2a2a,x+.95,y+2.12,front+.06,.05,.05,.2)
      box(0x2a2a2a,x+.95,y+2.1,front+.16,.2,.04,.2)
      glass.box(0xffdf9c,x+.95,y+1.97,front+.16,.13,.22,.13)
      box(0x6d7378,x-w/2+.12,y+h/2,front,.09,h,.07)
      for(const s of i%3?[-1,1]:[-1]) {
        b.shape(pot,0xb0633f,x+s*.95,y+.17,front+.2,.34,.34,.34)
        for(const a of [.4,1.9]) leaves.push([x+s*.95,y+.55,front+.2,a+i,0,.5,.55])
      }
      // A shuttered window in each blank gable. The door side already has a pair.
      for(const side of [-1,1]) {
        if(!alongX && side>0) continue
        const yaw=alongX?side*Math.PI/2:Math.PI
        const a=alongX?x+side*(w/2+.02):x,c=alongX?z:z-d/2-.02
        art.quad('window',a,y+h-1.9,c,.86,1.2,yaw)
        for(const q of [-1,1]) art.slab(b,shutters[i%4],'shutter'+i%4,a+(alongX?0:q*.67),y+h-1.9,c+(alongX?q*.67:0),.48,1.2,yaw)
        box(0xc9c1b0,a,y+h-2.54,c,alongX?.2:1,.08,alongX?1:.2)
        art.slab(b,0x534837,'closed',a,y+1.63,c,1.02,1.24,yaw)
        box(0xc9c1b0,a,y+.97,c,alongX?.2:1.14,.08,alongX?1.14:.2)
      }
      if(alongX) continue
      for(const u of [-1.75,1.75]) {
        art.quad('window',x+u,y+h-1.9,front-.028,.86,1.2)
        for(const s of [-1,1]) art.slab(b,shutters[i%4],'shutter'+i%4,x+u+s*.67,y+h-1.9,front-.01,.48,1.2,0,.05)
        box(0xc9c1b0,x+u,y+h-2.54,front+.01,1,.07,.16)
      }
    }
    // Opposite the safe house: a bench, a climbing vine and wires across the street.
    for(const y of [.44,.72]) box(0x6a4a34,-24.05,y,y>.5?40.09:40.28,1.3,y>.5?.14:.05,y>.5?.05:.36)
    for(const x of [-24.55,-23.55]) box(0x3a3f42,x,.22,40.28,.06,.42,.32)
    for(let k=0;k<7;k++) leaves.push([-20.1+(k%2)*.45,.7+k*.62,40.13+(k%3)*.03,0,(k%2-.5)*.2,1.5-k*.07,1.3])
    for(const [x0,z0,x1,z1,y] of [[-19.4,40,-20.6,43.8,5.3],[-24.6,40,-25.4,43.8,5.5],[-7,24.9,1.6,44,5.9]]) {
      let last=[x0,y,z0]
      for(let k=1;k<=4;k++) {
        const f=k/4, point=[x0+(x1-x0)*f,y-1.6*f*(1-f),z0+(z1-z0)*f]
        beam(0x1b1b1b,...last,...point,.012)
        last=point
      }
    }
    for(const [x,z] of [[-18,42.9],[-6.5,41.2],[4.2,46],[6,30],[19,31.9],[5,3]]) art.quad('drain',x,ground(x,z)+.027,z,.62,.62,0,-Math.PI/2)
    // Laundry between the lower houses, animated as one cloth strip each.
    const laundry=[]
    for(const [x0,z0,x1,z1,y] of [[-16,24,-7,22.5,4.6],[18,41,21,41,4.4],[-19,40,-13,46,4]]) {
      beam(0x2a2a2a,x0,y,z0,x1,y,z1,.012)
      const len=Math.hypot(x1-x0,z1-z0), n=Math.floor(len/.7)
      // Each cloth has two columns, then one column stays open.
      const geo=new T.PlaneGeometry(len*.9,.7,n*2,1), low=geo.attributes.position
      geo.setIndex([...geo.index.array].filter((_,k)=>(k/6|0)%3<2))
      const colors=[]
      for(let k=0;k<geo.attributes.position.count;k++) {
        const item=k%(n*2+1)/3|0, c=new T.Color([0xf5f2ea,0x7fa6c8,0xe6c46a,0xd76a5a,0xf5f2ea][item%5])
        colors.push(c.r,c.g,c.b)
        if(k>n*2) low.setY(k,-.35+item%3*.13)
      }
      geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      const cloth=mesh(scene,geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),(x0+x1)/2,y-.38,(z0+z1)/2)
      cloth.rotation.y=-Math.atan2(z1-z0,x1-x0)
      laundry.push({cloth,rest:geo.attributes.position.array.slice()})
    }

    // Safe house: plank floor, boarded ceiling, closed shutters, the map table and a cot.
    const sx=-24,sz=48
    for(const [,x,z,w,d,h] of extra.filter(e=>e[0]==='safehouse')) masonry.box(0xc9bda6,x,h/2-.25,z,w,h+.5,d)
    roof(sx,6,sz,8.4,8.4,2.2,0xb8694a)
    box(0x3b2e25,sx,3.15,sz,7.6,.15,7.6)
    floor.box(0xa58a6a,sx,.015,sz,7.6,.03,7.6)
    ceiling(sx,3.075,sz,7.6,7.6,[floor,0x8a7458,0x5a4a38],0x4a3a2c)
    doorway(-24.5,44,true,0,3.075,6,masonry,0xc9bda6)
    doorway(-20,49,false,0,3.075,6,masonry,0xc9bda6)
    art.slab(b,0x4a3020,'door',-22.95,1.1,43.775,1,2.2,Math.PI)
    art.slab(b,0x4a3020,'door',-19.775,1.1,50.55,1,2.2,Math.PI/2)
    indoor(-24.4,2.5,48,11)
    // Map table: the valley map with its pins, an oil lamp, a mug and the last message.
    floor.box(0x8a6a4a,-26,.77,47.6,1.86,.06,1.06)
    floor.box(0x6a5038,-26,.69,47.6,1.7,.1,.9)
    for(const [x,z] of [[-26.8,47.2],[-25.2,47.2],[-26.8,48],[-25.2,48]]) floor.box(0x6a5038,x,.37,z,.08,.74,.08)
    art.shade('shadow',-26,.035,47.6,2.6,1.7,0,-Math.PI/2)
    art.quad('map',-26.2,.803,47.6,1.1,.8,0,-Math.PI/2)
    for(let k=0;k<5;k++) box(0xb8352a,-26.6+k*.18,.815,47.4+(k%2)*.2,.03,.03,.03)
    art.quad('order',-25.55,.804,47.3,.2,.28,.3,-Math.PI/2)
    b.shape(drum,0x8a6a2a,-25.4,.84,47.8,.14,.08,.14)
    glass.shape(drum,0xffe2a8,-25.4,.98,47.8,.07,.2,.07)
    b.shape(drum,0x8a6a2a,-25.4,1.09,47.8,.05,.02,.05)
    glow(scene,-25.4,1.15,47.8,0xffc070,2.6)
    b.shape(drum,0xd8d4c8,-26.6,.85,47.95,.08,.1,.08)
    // Cot with a blanket and pillow, a rug and shelves on the walls.
    floor.box(0x7a5a40,-27.2,.22,50.6,1.2,.24,2)
    floor.box(0x6a4a34,-27.2,.55,51.63,1.2,.9,.06)
    box(0xd8d0bc,-27.2,.43,50.6,1.1,.18,1.9)
    box(0x5f6f58,-27.2,.535,50.25,1.12,.04,1.2)
    box(0xe8e2d4,-27.2,.56,51.3,.8,.1,.36)
    art.quad('rug',-24.5,.036,49,3,2,0,-Math.PI/2)
    box(0x5a422e,-21.5,2.1,44.3,1.5,.04,.2)
    box(0x1c1814,-21.5,2.26,44.26,1.4,.28,.1)
    art.quad('books',-21.5,2.26,44.314,1.4,.28)
    art.slab(b,0x5a422e,'board',-20.23,1.8,46.3,1.5,.94,-Math.PI/2)
    box(0x5a422e,-25.3,1.6,51.7,1.4,.04,.2)
    for(let k=0;k<4;k++) b.shape(drum,[0xe8e2d4,0x8a4a3a,0xe8e2d4,0x3f6f8e][k],-25.8+k*.3,1.68,51.7,.12,.12,.12)
    art.quad('poster',-26.7,1.7,51.794,.5,.66,Math.PI)
    for(const z of [46,50]) {
      art.quad('closed',-27.794,2,z,1.1,1.3,Math.PI/2)
      art.quad('closed',-28.206,2,z,1.1,1.3,-Math.PI/2)
      glass.box(0xffe2a8,-27.787,2,z,.012,1.2,.035)
      for(const x of [-27.74,-28.26]) box(0xc9c1b0,x,1.31,z,.14,.06,1.24)
    }
    art.quad('closed',-26.2,2,44.206,1.1,1.3,0)
    art.quad('closed',-26.2,2,43.794,1.1,1.3,Math.PI)
    glass.box(0xffe2a8,-26.2,2,44.213,.035,1.2,.012)
    for(const z of [44.26,43.74]) box(0xc9c1b0,-26.2,1.31,z,1.24,.06,.14)
    sign(scene,'MAP  /  ORSA',-23,1.9,51.78,1.5,.9,'#e6dcc0','#3a2e24').rotation.y=Math.PI

    // Telephone exchange: wires to the square and the switchboard inside.
    for(const [,x,z,w,d,h] of extra.filter(e=>e[0]==='exchange')) plaster.box(0xe3d2b0,x,h/2-.25,z,w,h+.5,d)
    roof(17,6,23,10.4,10.4,1.8)
    box(0x3b3430,17,3.65,23,9.6,.12,9.6)
    floor.box(0xa08768,17,.015,23,9.6,.03,9.6)
    ceiling(17,3.59,23,9.6,9.6,[floor,0x8a7458,0x5a4a38],0x4a3a2c)
    doorway(20,18,true,0,3.59,6,plaster,0xe3d2b0)
    doorway(16,28,true,0,3.59,6,plaster,0xe3d2b0)
    art.slab(b,0x4a3020,'doorB',18.45,1.1,17.775,1,2.2,Math.PI)
    art.slab(b,0x4a3020,'doorB',17.55,1.1,28.225,1,2.2,0)
    const office=indoor(16,3,23)
    sign(scene,'POST  &  TELEGRAPH',16,4.3,28.24,4.6,.6,'#2f4f5e','#f2e6c8')
    for(let k=0;k<3;k++) {
      art.quad('window',13.5+k*3.5,4.5,17.788,.9,1.2,Math.PI)
      box(0xc9c1b0,13.5+k*3.5,3.86,17.75,1.1,.07,.16)
    }
    for(const z of [20.5,25.5]) {
      art.quad('window',22.212,1.75,z,.9,1.2,Math.PI/2)
      art.quad('window',21.788,1.75,z,.9,1.2,-Math.PI/2)
      for(const x of [22.26,21.74]) box(0xc9c1b0,x,1.11,z,.14,.07,1.1)
    }
    // Switchboard: a cabinet of jacks over a key shelf, with patch cords and a header for its sign.
    floor.box(0x5a4030,12.75,1.1,23,.7,2.2,4)
    floor.box(0x4a3426,12.72,2.48,23,.64,.56,2.4)
    art.quad('jacks',13.106,1.42,23,3.7,1.24,Math.PI/2)
    box(0x3a2a1e,13.22,.74,23,.3,.05,3.8,turn(0,0,1,-.25))
    for(let k=0;k<12;k++) box(k%3?0x1b1b1b:0xb8352a,13.24,.78,21.4+k*.29,.03,.06,.03)
    for(let k=0;k<6;k++) beam(0x1b1b1b,13.11,1+k*.12,21.6+k*.55,13.26,.8,21.9+k*.5,.012)
    for(let k=0;k<10;k++) glass.box(k%4?0xfff0b0:0xff5b2e,13.115,1.05+(k*7%6)*.17,21.5+k*.33,.01,.035,.05)
    art.shade('shadow',13.5,.035,23,1.4,4.6,0,-Math.PI/2)
    sign(scene,'SWITCHBOARD',13.05,2.48,23,1.6,.3,'#2b2520','#e8d7a8').rotation.y=Math.PI/2
    art.slab(b,0x5a422e,'board',21.77,1.85,23,1.5,.94,-Math.PI/2)
    for(const [x,name] of [[17.6,'poster'],[18.2,'order']]) art.quad(name,x,1.7,18.214,.5,.66,0)
    pendant(16.3,3.36,23,.5)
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
    masonry.shape(flat(new T.CylinderGeometry(2,2.1,.8,8)),0xbfb5a3,2,.4,34,1,1,1)
    // A raised rim holds the water.
    const rim=[[2.05,.76],[2.05,.97],[1.78,.97],[1.78,.76]].map(([r,y])=>new T.Vector2(r,y))
    masonry.shape(flat(new T.LatheGeometry(rim,8)),0xcfc5b2,2,0,34,1,1,1)
    const still=waterMap.clone()
    still.repeat.set(1.2,1.2)
    const pool=surface(still,false,{projected:true,stain:[.2,.1,.2,0],polish:[.06,.85,0]})
    pool.color.set(0x9fcbd6)
    mesh(scene,new T.CircleGeometry(1.8,8).rotateX(-Math.PI/2),pool,2,.85,34)
    masonry.shape(drum,0xbfb5a3,2,1.3,34,.5,1.8,.5)
    masonry.shape(drum,0xbfb5a3,2,2.25,34,1.2,.15,1.2)
    // The jet rises in a thin column, breaks at the top and falls in threads from the bowl to the basin.
    const threads=tile(64,(ctx,n)=>{
      for(let x=0;x<n;x++) {
        const run=ctx.createLinearGradient(0,0,0,n), a=rng()<.45?.25+rng()*.7:.04
        run.addColorStop(0,'rgba(255,255,255,'+a+')')
        run.addColorStop(rng(),'rgba(255,255,255,'+a*.3+')')
        run.addColorStop(1,'rgba(255,255,255,'+a+')')
        ctx.fillStyle=run
        ctx.fillRect(x,0,1,n)
      }
    })
    threads.repeat.set(3,1)
    const jet=[[.04,0],[.06,.9],[.2,1.14],[.45,1],[.6,.4],[.63,-.05],[.67,-.12],[.82,-1.56]].map(([r,y])=>new T.Vector2(r,y))
    const spray=mesh(scene,new T.LatheGeometry(jet,14),new T.MeshBasicMaterial({map:threads,color:0xeaf6fa,transparent:true,opacity:.8,depthWrite:false,side:T.DoubleSide}),2,2.33,34)
    // Cafe: round tables under umbrellas and slatted chairs.
    function chair(x,z,back) {
      box(0x3f6f5a,x,.45,z,.38,.03,.38)
      for(const a of [-1,1]) for(const c of [-1,1]) beam(0x2d3a3e,x+a*.16,0,z+c*.16,x+a*.16,.45,z+c*.16,.014)
      for(const c of [-1,1]) beam(0x2d3a3e,x+back*.17,.45,z+c*.16,x+back*.2,.86,z+c*.16,.014)
      for(const y of [.62,.73,.84]) box(0x3f6f5a,x+back*.19,y,z,.02,.06,.38)
    }
    for(const z of [31.5,36.5]) {
      b.shape(drum,0x2d3a3e,-2.5,.77,z,.9,.04,.9)
      b.shape(drum,0x2d3a3e,-2.5,.03,z,.5,.06,.5)
      beam(0x2d3a3e,-2.5,0,z,-2.5,2.2,z,.03)
      b.shape(cone,[0xd8434a,0x3f6f8e][z>34?1:0],-2.5,2.3,z,2.6,.5,2.6)
      b.shape(drum,0xe8e2d4,-2.3,.82,z+.12,.08,.06,.08)
      b.shape(drum,0xe8e2d4,-2.72,.82,z-.1,.08,.06,.08)
      for(const s of [-1,1]) chair(-2.5+s*.8,z,s)
    }
    sign(scene,'CAFFE  ORSA',-4,2.6,25.04,2.4,.5,'#4f2a22','#f2e6c8')

    // Church and bell tower on the upper terrace.
    const cy=TOP
    plaster.box(0xe8dcc0,-8,cy+5,-27,12,10,14)
    roof(-8,cy+10,-27.3,12,13.8,3.2,0xb86a48)
    // The front wall ends in a gable that is a little higher and wider than the roof.
    masonry.box(0xd5c9ae,-8,cy+5,-19.9,12.4,10,.4)
    masonry.shape(gable,0xd5c9ae,-8,cy+9.9,-19.9,.4,3.8,13.3,turn(0,1,0,Math.PI/2))
    masonry.shape(new T.CylinderGeometry(4,4,10,12,1,false,Math.PI/2,Math.PI),0xe8dcc0,-8,cy+5,-34,1,1,1)
    art.glow('rose',-8,cy+9,-19.69,3.4,3.4)
    box(0x4a3020,-8,cy+1.6,-19.66,2,3.2,.1)
    for(const s of [-1,1]) art.quad('gate',-8+s*.5,cy+1.6,-19.606,.98,3.16)
    masonry.box(0xbfb5a3,-8,cy+3.4,-19.64,2.6,.3,.2)
    for(let k=0;k<3;k++) masonry.box(0xbfb5a3,-8,cy+.08+k*.16,-19.3+k*.3,4-k*.6,.16,.6)
    for(let k=0;k<4;k++) for(const s of [-1,1]) art.glow('pane',-8+s*6.012,cy+5,-31+k*3,1.05,2.6,s*Math.PI/2)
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
    floor.box(0xa89070,10,cy+.015,-27,11.6,.03,9.6)
    // Plaster covers the stone inside, above a timber dado.
    for(const [,x,z,w,d] of extra.filter(e=>e[0]==='townhall')) {
      const alongX=w>d, off=alongX?Math.sign(-27-z)*.212:Math.sign(10-x)*.212
      plaster.box(0xe6dcc6,alongX?x:x+off,cy+2.3,alongX?z+off:z,alongX?w:.024,2.45,alongX?.024:d)
      floor.box(0x7a5c40,alongX?x:x+off*1.05,cy+.54,alongX?z+off*1.05:z,alongX?w:.04,1.08,alongX?.04:d)
    }
    ceiling(10,cy+3.525,-27,11.6,9.6,[plaster,0xe0d8c4,0xa8a090],0x5a4632)
    doorway(10,-22,true,cy,3.525,cy+7.5,masonry,0xd9c8a8)
    doorway(16,-27,false,cy,3.525,cy+7.5,masonry,0xd9c8a8)
    for(const s of [-1,1]) art.slab(b,0x4a3020,'gate',10+s*1.55,cy+1.15,-21.775,1,2.3,0)
    art.slab(b,0x4a3020,'gate',16.225,cy+1.15,-28.55,1,2.3,Math.PI/2)
    indoor(10,cy+3,-27.4,14)
    for(let k=0;k<5;k++) {
      const x=5.6+k*2.2
      if(k===2) continue
      if(k%4===0) {
        art.quad('window',x,cy+1.8,-21.788,1,1.6)
        art.quad('window',x,cy+1.8,-22.23,1,1.6,Math.PI)
        masonry.box(0xc9bda6,x,cy+.94,-21.7,1.3,.12,.3)
      }
      ;(k%2?art.glow:art.quad)(k%2?'lit':'window',x,cy+5.4,-21.788,1,1.6)
      masonry.box(0xc9bda6,x,cy+4.5,-21.7,1.3,.15,.3)
    }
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
        ctx.ellipse(n/2,n*.3,n*.26,n*.092,0,0,Math.PI*2)
        ctx.fill()
      }),side:T.DoubleSide}),x,cy+4.2,-21.5)
      banners.push({flag,rest:geo.attributes.position.array.slice()})
    }
    // Garrison desk: drawers, a blotter, the open arrest log, loose orders, a lamp and a telephone.
    floor.box(0x6a4c34,10,cy+.47,-30.6,2.9,.94,.94)
    floor.box(0x8a6644,10,cy+.975,-30.6,3.06,.07,1.06)
    for(let k=0;k<3;k++) {
      box(0x7a5c40,9.05+k*.95,cy+.6,-30.118,.86,.56,.03)
      box(0xc9a45a,9.05+k*.95,cy+.72,-30.096,.2,.03,.03)
    }
    art.shade('shadow',10,cy+.035,-30.1,3.8,1.3,0,-Math.PI/2)
    box(0x2f4a3c,10,cy+1.014,-30.6,1.2,.012,.7)
    box(0x3a2a22,10.05,cy+1.03,-30.6,.66,.03,.46)
    for(const x of [9.89,10.21]) art.quad('ledger',x,cy+1.048,-30.6,.3,.42,0,-Math.PI/2)
    art.quad('order',9.05,cy+1.014,-30.5,.26,.36,.25,-Math.PI/2)
    art.quad('order',8.8,cy+1.016,-30.72,.26,.36,-.4,-Math.PI/2)
    lamp(11.1,cy+1.01,-30.85)
    box(0x1c1c1c,10.9,cy+1.06,-30.4,.24,.1,.16)
    box(0x1c1c1c,10.9,cy+1.13,-30.4,.3,.04,.06)
    b.shape(drum,0x23282c,9.45,cy+1.04,-30.85,.08,.06,.08)
    for(let k=0;k<4;k++) art.slab(b,0x6a7478,'locker',4.48,cy+.92,-30.7+k*1.08,1.04,1.84,Math.PI/2,.5)
    art.slab(b,0x5a422e,'map',15.77,cy+1.9,-24.2,1.6,1.2,-Math.PI/2)
    art.slab(b,0x5a422e,'board',15.77,cy+1.85,-30,1.5,.94,-Math.PI/2)
    art.slab(b,0x5a422e,'board',7.48,cy+1.89,-31.75,1.68,1.05)
    art.quad('poster',12.4,cy+1.9,-31.774,.5,.66)
    sign(scene,'ARRESTS  /  06',10,cy+2,-31.77,1.6,.9,'#e6dcc0','#5b1f1a')
    pendant(10.7,cy+3.3,-27.4,.5)
    const bag=new T.SphereGeometry(.5,8,5), seam=bag.attributes.position
    for(let k=0;k<seam.count*3;k++) seam.array[k]=Math.sign(seam.array[k])*.5*Math.abs(seam.array[k]*2)**.6
    bag.computeVertexNormals()
    for(const [x,z] of [[8,-19],[3.5,-2.6]]) for(let k=0;k<6;k++) b.shape(bag,[0x9a8a62,0x877850,0xa69668][k*5%7%3],x+(k%3-1)*(k>2?.92:.98),cy+(k>2?.7:.25),z,k>2?1:1.1,.54,.9)
    masonry.box(0xbfb5a3,0,cy+.4,-11,2.4,.8,2.4)
    masonry.box(0xd8ccb2,0,cy+2,-11,1,3.2,1)
    masonry.shape(spire,0xd8ccb2,0,cy+3.6,-11,1,1.2,1)
    masonry.shape(drum,0xa59d8f,-10,cy+.5,-8,2,1,2)
    for(const s of [-1,1]) beam(0x5b4836,-10+s*.9,cy+1,-8,-10+s*.9,cy+2.6,-8,.06)
    beam(0x5b4836,-10.9,cy+2.6,-8,-9.1,cy+2.6,-8,.06)

    // Mill on the east bank. The wheel turns in the stream.
    for(const [,x,z,w,d,h] of extra.filter(e=>e[0]==='mill')) masonry.box(0xbfb3a0,x,cy+h/2-.25,z,w,h+.5,d)
    roof(37.9,cy+7,-23,10.8,10.8,2.4,0x8a5a44)
    box(0x3b3430,37.9,cy+3.6,-23,9.35,.12,9.55)
    street.box(0xb8b0a0,37.9,cy+.015,-23,9.35,.03,9.55)
    ceiling(37.9,cy+3.54,-23,9.35,9.55,[floor,0x6f5c46,0x4a3c2e],0x4a3a2c)
    doorway(38,-18,true,cy,3.54,cy+7,masonry,0xbfb3a0,.45)
    doorway(33,-21,false,cy,3.54,cy+7,masonry,0xbfb3a0,.45)
    art.slab(b,0x4a3020,'gate',39.55,cy+1.15,-17.75,1,2.3,0)
    art.slab(b,0x4a3020,'gate',32.75,cy+1.15,-22.55,1,2.3,-Math.PI/2)
    masonry.shape(drum,0x8d877c,35.5,cy+.5,-23.5,2,1,2)
    masonry.shape(drum,0xa59d8f,35.5,cy+1.08,-23.5,1.8,.16,1.8)
    for(let k=0;k<5;k++) b.box(0xd8c9a6,42.1,cy+.3+(k>2?.6:0),-19+(k%3)*-.7,.7,.6,.6)
    const grille=group(scene,39.5,cy,-25.6)
    const bars=batch(grille)
    for(let k=0;k<8;k++) bars.beam(0x2a2a2a,-1.47+k*.42,0,0,-1.47+k*.42,2.4,0,.026)
    for(const y of [.1,.88,2.35]) bars.box(0x2a2a2a,0,y,0,3,.06,.06)
    bars.box(0xb98a3c,1.24,.76,.06,.13,.15,.06)
    bars.shape(new T.TorusGeometry(.045,.012,5,10,Math.PI),0x9aa0a4,1.24,.835,.06,1,1,1)
    bars.finish()
    for(const s of [-1,1]) {
      for(let k=0;k<5;k++) box(0x2a2a2a,39.5+s*1.5,cy+1.2,-27.5+k*.42,.045,2.4,.045)
      for(const y of [.1,.88,2.35]) box(0x2a2a2a,39.5+s*1.5,cy+y,-26.6,.06,.06,2)
    }
    box(0x674531,39.5,cy+.405,-26.95,2,.09,.5)
    for(const side of [-1,1]) box(0x443023,39.5+side*.85,cy+.18,-26.95,.12,.36,.49)
    const aurel=field.Aurel
    aurel.position.set(39.5,cy,-26.87)
    aurel.rotation.y=Math.PI
    scene.add(aurel)
    pendant(39.2,cy+3.31,-24,.5)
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
      for(let k=0;k<w;k++) {
        const y=cy+.64+rng()*.14
        for(const s of [-1,1]) leaves.push([x-w/2+.5+k,y,z+s*.12,k%2*Math.PI,s*.22,1.5,1.2])
        if(rng()<.5) for(const s of [-1,1]) stone(0x43304a,x-w/2+.3+k+rng()*.4,y-.18,z+s*.2,.045,.085,.045)
      }
    }
    // Turn and size each tree differently. One draw call covers all trunks or crowns of a kind.
    const {bark,sprays,sycamore}=grove
    sprays.anisotropy=4
    const leaf=new T.MeshLambertMaterial({map:sprays,color:0xffedc4,alphaTest:.4,vertexColors:true})
    const pose=new T.Object3D()
    const card=new T.PlaneGeometry(1,1), half=card.attributes.uv
    for(let k=0;k<4;k++) half.setXY(k,.03+half.getX(k)*.46,.04+half.getY(k)*.95)
    const vines=new T.InstancedMesh(card,new T.MeshLambertMaterial({map:sprays,color:0xe6dcae,alphaTest:.4,side:T.DoubleSide}),leaves.length)
    for(const [k,[x,y,z,yaw,lean,w,h]] of leaves.entries()) {
      pose.position.set(x,y,z)
      pose.rotation.set(lean,yaw,0)
      pose.scale.set(w,h,1)
      pose.updateMatrix()
      vines.setMatrixAt(k,pose.matrix)
    }
    pose.rotation.set(0,0,0)
    vines.castShadow=vines.receiveShadow=true
    scene.add(vines)
    const pale=surface(sycamore),rough=surface(bark)
    rough.color.set(0xc9c2b4)
    for(const [kind,wood,places] of [['Plane',pale,planes],['Olive',rough,olives]]) {
      const parts=[[kind+'Trunk',wood],[kind+'Crown',leaf]].map(([name,material])=>{
        const part=new T.InstancedMesh(grove[name].geometry,material,places.length)
        part.castShadow=part.receiveShadow=true
        scene.add(part)
        return part
      })
      for(const [i,[x,z,turned]] of places.entries()) {
        const size=.92+rng()*.16
        pose.position.set(x,ground(x,z),z)
        pose.rotation.y=turned??rng()*2*Math.PI
        pose.scale.set(size,size,size)
        pose.updateMatrix()
        for(const part of parts) part.setMatrixAt(i,pose.matrix)
      }
    }

    // Checkpoint, depot signs and the meadow landing zone.
    sign(scene,'HALT  /  CHECKPOINT 3',5,2.4,57.4,2.8,.6,'#5b1f1a','#f2e6c8').rotation.y=Math.PI
    for(const x of [1.9,8.1]) beam(0x2a2a2a,x,0,57.5,x,2.8,57.5,.06)
    beam(0x2a2a2a,1.9,2.74,57.5,8.1,2.74,57.5,.045)
    for(let k=0;k<5;k++) beam(k%2?0xe8e2d0:0xb8352a,2+k*.6,1.1+k*.66,57.5,2.6+k*.6,1.76+k*.66,57.5,.06)
    const search=group(scene,-2,7.2,66)
    mesh(search,new T.CylinderGeometry(.2,3.6,26,32,1,true).translate(0,-13,0),shaft(0xfff2c8,.22)).rotation.x=-1.2
    for(const [x,z] of [[36,56],[37,59.5],[45,64]]) {
      art.shade('shadow',x,.033,z,2.6,2.8,0,-Math.PI/2)
      for(let k=0;k<14;k++) {
        const a=k*Math.PI/7
        art.quad('hay',x+Math.cos(a)*.78,.7+Math.sin(a)*.78,z,1.4,.36,Math.PI/2,-a)
      }
      for(const s of [-1,1]) art.quad('haycut',x,.7,z+s*.7,1.6,1.6,s>0?0:Math.PI)
    }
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
    // Smooth hills with a bell profile. Each one has its own low waves, and only the side towards the village.
    function hill(k) {
      const bell=new T.SphereGeometry(1,14,7,0,3.9,0,1).rotateY(Math.PI-1.95), crest=bell.attributes.position
      const tint=new T.Color(), fields=new Float32Array(crest.count*3)
      for(let i=0;i<crest.count;i++) {
        const out=Math.acos(Math.min(1,crest.getY(i))), x=crest.getX(i),z=crest.getZ(i), far=out/Math.max(.01,Math.sin(out))
        const wave=Math.sin(x*4+k*1.7)*Math.cos(z*4.4+k)+.5*Math.sin(z*8+k*2.3)
        crest.setXYZ(i,x*far*1.4,(.5+.5*Math.cos(Math.PI*out))*(1+wave*.12),z*far*1.4)
        tint.set(0x7f9468).lerp(new T.Color(0xb5a46c),T.MathUtils.clamp(.4+wave*.5,0,1)).toArray(fields,i*3)
      }
      bell.computeVertexNormals()
      bell.setAttribute('color',new T.BufferAttribute(fields,3))
      return bell
    }
    const border=[] // Measured from the middle of the village.
    for(let t=-1;t<=1;t+=.1) for(const u of [-1,1]) border.push([t*39.5,u*54],[u*39.5,t*54])
    for(let k=0;k<26;k++) {
      const a=k/26*Math.PI*2,c=Math.cos(a),s=Math.sin(a),far=120+rng()*40,wide=40+rng()*20,high=12+rng()*17,deep=42+rng()*12
      // Move a hill away until its foot is outside the play area.
      const covers=r=>border.some(([x,z])=>Math.hypot((x*c+z*s-r)/wide,(z*c-x*s)/deep)<1.26)
      let r=far
      while(covers(r)) r+=3
      hills.shape(hill(k),null,8+c*r,-1,16+s*r,wide,high,deep,turn(0,1,0,Math.PI-a))
    }
    const slopes=hills.finish(),plumb=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0))
    const cypresses=new T.InstancedMesh(grove.Cypress.geometry,new T.MeshLambertMaterial({map:sprays,color:0x7d8a5c,alphaTest:.4,vertexColors:true}),70)
    const soft=texture(64,(ctx,n)=>{
      const fade=ctx.createRadialGradient(n/2,n/2,0,n/2,n/2,n/2)
      fade.addColorStop(0,'#1c2417c0')
      fade.addColorStop(.35,'#1c241780')
      fade.addColorStop(1,'#1c241700')
      ctx.fillStyle=fade
      ctx.fillRect(0,0,n,n)
    })
    const shadows=new T.InstancedMesh(new T.PlaneGeometry(4.4,4.4).rotateX(-Math.PI/2).translate(0,.04,0),new T.MeshBasicMaterial({map:soft,transparent:true,depthWrite:false}),70)
    for(let k=0;k<70;k++) {
      const side=k%4, u=rng()
      const x=side===0?-34-rng()*30:side===1?51+rng()*30:-31+u*79
      const z=side===2?-41-rng()*30:side===3?73+rng()*30:-38+u*108
      plumb.ray.origin.set(x,60,z)
      const [slope]=plumb.intersectObject(slopes),y=Math.max(ground(Math.max(-31,Math.min(48,x)),Math.max(-38,Math.min(70,z))),slope?slope.point.y:-1)
      const spread=1.1+rng()*.4
      pose.position.set(x,y,z)
      pose.rotation.y=rng()*2*Math.PI
      pose.scale.set(spread,1+rng()*.5,spread)
      pose.updateMatrix()
      cypresses.setMatrixAt(k,pose.matrix)
      shadows.setMatrixAt(k,pose.matrix)
      b.beam(0x4d4034,x,y-.4,z,x,y+1.7,z,.17) // The trunk ends inside the crown.
    }
    scene.add(cypresses,shadows)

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
    const under=mesh(scene,new T.PlaneGeometry(6,13).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:soft,transparent:true,depthWrite:false}),41,.05,64)
    let arrival=null
    const smoke=[]
    for(let k=0;k<5;k++) {
      const puff=glow(scene,0,0,0,0xd8d2c8,2)
      puff.material.blending=T.NormalBlending
      smoke.push(puff)
    }

    terrain.finish(grassMap,3.4,{flat:true,stain:[.34,.22,.24,.2],polish:[.012,.2,0]})
    street.finish(cobbleMap,2.5,{stain:[.24,.16,.16,.2],polish:[.025,.52,0]})
    skin(plaster,'plaster')
    tiles.finish(tileMap,1.6,{flat:true,stain:[.3,.16,.12,.3],polish:[.015,.3,0]})
    skin(masonry,'masonry')
    skin(floor,'planks')
    art.finish()

    return (s,t)=>{
      waterMap.offset.y=-t*.25
      still.offset.set(Math.sin(t*.4)*.06,t*.05)
      threads.offset.y=t*.9
      sheet.offset.y=t*.9
      fall.material.opacity=.85+Math.sin(t*7)*.05
      spray.scale.set(1+Math.sin(t*9)*.06,1+Math.sin(t*5)*.1,1+Math.cos(t*9)*.06)
      wheel.rotation.x=-t*.8
      // The upper terrace hides the exchange. One light fades out at the terrace wall and serves the mill beyond it.
      const side=T.MathUtils.clamp((s.player.z-2)/4,-1,1)
      office.position.set(side<0?38.6:16,side<0?cy+2.6:3,side<0?-23.4:23)
      office.intensity=12*Math.abs(side)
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
      heli.visible=under.visible=arrival!==null && field?.Kite!==undefined
      if(heli.visible) {
        const f=Math.min(1,(t-arrival)/14), ease=1-(1-f)**3
        // The skids are 1.5 m below the origin of the model.
        heli.position.set(70+(41-70)*ease,1.5+26*(1-ease)**1.5,170+(62-170)*ease)
        heli.rotation.set(-.12*(1-f),.35*(1-ease),.04*Math.sin(t))
        under.material.opacity=ease**6
        rotor.rotation.y=t*33
        fan.rotation.x=t*49
      }
    }
  }
}
