// Chapter 4. Orsa at first light. A hill village in two tiers, split by a mill stream.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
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
  build({scene,T,grove,surface,shaft,b,stone:granite,glass,field,glow,group,mesh,sign,batch,texture,bevel}) {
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
    const {box,beam,stone}=b
    // These textures have their own random values. Skip the values of earlier textures, so that all objects keep their places.
    let own=977
    const dice=()=>((own=Math.imul(own,1664525)+1013904223>>>0)/4294967296)
    for(let i=0;i<36264;i++) rng()
    // Keep these colour changes independent of the layout and the other painted surfaces.
    const fleck=surfaces(texture,835).rng
    // Patches of dry earth and damp turf under the cut blades. Wrap the wider patches too.
    const grassMap=tile(512,(ctx,n)=>{
      ctx.fillStyle='#9d956b'
      ctx.fillRect(0,0,n,n)
      const soil=['#c1ae78','#726f44','#805f3f','#ccb275'].map(color=>{
        const fade=ctx.createRadialGradient(0,0,.12,0,0,1)
        fade.addColorStop(0,color+'a6')
        fade.addColorStop(1,color+'00')
        return fade
      })
      for(let k=0;k<640;k++) {
        const x=fleck()*n,y=fleck()*n,r=5+fleck()**2*25,w=r*(.55+fleck()*1.3)
        ctx.fillStyle=soil[k%4]
        for(const u of x<w?[x,x+n]:x>n-w?[x,x-n]:[x]) for(const v of y<r?[y,y+n]:y>n-r?[y,y-n]:[y]) {
          ctx.save()
          ctx.translate(u,v)
          ctx.scale(w,r)
          ctx.fillRect(-1,-1,2,2)
          ctx.restore()
        }
      }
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
    // Adjoining stones follow the same uneven joint. Repeat the outer courses across the tile edges.
    const cobbleMap=tile(512,(ctx,n)=>{
      ctx.fillStyle='#70695c'
      ctx.fillRect(0,0,n,n)
      const seam=(row,x)=>32*row+1.6*Math.sin((x+56*row)*Math.PI/64)+1.8*Math.sin((3*x-32*row)*Math.PI/256)
      const setts=Array.from({length:16},()=>Array.from({length:16},()=>({
        shift:11*fleck()-5.5,value:134+fleck()*48,corner:1+fleck()*5,lean:fleck()*4-2
      })))
      for(let row=-1;row<=16;row++) for(let i=-1;i<=16;i++) {
        const line=setts[row&15],{shift,value,corner,lean}=line[i&15],next=line[(i+1)&15]
        const x=i*32+(row&1)*16+shift+1.3,end=x+32+next.shift-shift-2.6
        const a=seam(row,x)+1.3,b=seam(row,end)+1.3,c=seam(row+1,end)-1.3,d=seam(row+1,x)-1.3
        const stone=k=>'rgb('+(value*k|0)+','+(value*k*.97|0)+','+(value*k*.91|0)+')'
        const face=ctx.createLinearGradient(x,a,x+4,d)
        face.addColorStop(0,stone(.71))
        face.addColorStop(.11,stone(1.12))
        face.addColorStop(.35,stone(1.03))
        face.addColorStop(.84,stone(.96))
        face.addColorStop(1,stone(.67))
        ctx.fillStyle=face
        ctx.strokeStyle='#211d185a'
        ctx.beginPath()
        ctx.moveTo(x+corner,a)
        ctx.lineTo(end-4,b)
        ctx.quadraticCurveTo(end,b,end,b+3)
        ctx.lineTo(end+next.lean,c-corner)
        ctx.quadraticCurveTo(end+next.lean,c,end+next.lean-corner,c)
        ctx.lineTo(x+lean+3,d)
        ctx.quadraticCurveTo(x+lean,d,x+lean,d-4)
        ctx.lineTo(x,a+corner)
        ctx.quadraticCurveTo(x,a,x+corner,a)
        ctx.fill()
        ctx.stroke()
      }
      for(let i=0;i<5200;i++) {
        ctx.fillStyle=i%2?'#ffffff1b':'#00000020'
        ctx.fillRect(dice()*n,dice()*n,1+dice()*2,1+dice()*2)
      }
    })
    // The last tone in each row belongs to the whole course. Wrap the lower lip over the edge of the map.
    const tileMap=tile(256,(ctx,n)=>{
      const tones=Array.from({length:16},()=>Array.from({length:17},()=>200+rng()*55))
      ctx.fillStyle='#6c4232'
      ctx.fillRect(0,0,n,n)
      for(let row=15;row>=-1;row--) for(let k=-1;k<16;k++) {
        const x=k*16+(row&1)*8,y=row*16,r=tones[row&15],v=.8*r[k&15]+.2*r[16]
        const clay=t=>'rgb('+(v*t|0)+','+(v*t*.7|0)+','+(v*t*.55|0)+')'
        const g=ctx.createLinearGradient(x,0,x+16,0)
        g.addColorStop(0,clay(.57))
        g.addColorStop(.28,clay(.83))
        g.addColorStop(.68,clay(.72))
        g.addColorStop(.86,clay(1))
        g.addColorStop(1,clay(.63))
        ctx.fillStyle=g
        ctx.beginPath()
        ctx.moveTo(x,y)
        ctx.lineTo(x+16,y)
        ctx.lineTo(x+16,y+16)
        ctx.quadraticCurveTo(x+9,y+19,x,y+16)
        ctx.fill()
        ctx.fillStyle='#361b125e'
        ctx.fillRect(x,y,16,4)
      }
    })
    for(let i=0;i<3600;i++) rng()
    // Low wave crests wrap across all four edges. The same height image supplies the normals.
    const waterMap=tile(256,(ctx,n)=>{
      ctx.fillStyle='#668a91'
      ctx.fillRect(0,0,n,n)
      const crest=ctx.createLinearGradient(0,-1,0,1)
      crest.addColorStop(0,'#26445200')
      crest.addColorStop(.36,'#2545525a')
      crest.addColorStop(.61,'#cee4e356')
      crest.addColorStop(1,'#a6c7cc00')
      ctx.fillStyle=crest
      for(let i=0;i<900;i++) {
        const x=dice()*n,y=dice()*n,w=3+dice()*16,h=.8+dice()*3.4
        const tilt=.24*Math.sin((x*3+y*2)*2*Math.PI/n)
        for(const u of x<w?[x,x+n]:x>n-w?[x,x-n]:[x]) for(const v of y<10?[y,y+n]:y>n-10?[y,y-n]:[y]) {
          ctx.save()
          ctx.translate(u,v)
          ctx.rotate(tilt)
          ctx.scale(w,h)
          ctx.beginPath()
          ctx.moveTo(-1,0)
          ctx.quadraticCurveTo(-.24,-1.9,1,.18)
          ctx.quadraticCurveTo(.25,1.7,-1,0)
          ctx.fill()
          ctx.restore()
        }
      }
    })
    const terrain=batch(scene), street=batch(scene), plaster=batch(scene), tiles=batch(scene), masonry=batch(scene), floor=batch(scene)
    const {skin,paint,atlas,decals,closeup}=surfaces(texture,4242)
    const blinds=[[63,111,142],[79,125,88],[138,74,58],[53,106,116]]
    // Doors, windows, shutters, papers and the switchboard share one texture.
    // Paint short crossing fibres in bunches, tangential to the roll on the cut face.
    function straw(ctx,w,h,cut=false) {
      ctx.fillStyle='#ad8944'
      ctx.fillRect(0,0,w,h)
      const tones=['#674420','#dec17d','#a57737','#edcf87','#866130','#c79b52','#f9de99']
      for(let k=0;k<420;k++) {
        const u=rng(),v=rng(),length=8+17*rng(),a=u*2*Math.PI,r=Math.sqrt(v)*w*.54
        const x=cut?w/2+r*Math.cos(a):u*w,y=cut?h/2+r*Math.sin(a):v*h
        const layer=cut?Math.sin(r*.11-a+.8*Math.cos(a*3)):Math.sin(v*31+Math.sin(a*2))
        const tone=k%tones.length
        ctx.globalAlpha=.8+.2*layer*(tone===6 || tone%2?1:-1)
        ctx.strokeStyle=tones[tone]
        ctx.lineWidth=k<240?1.5+dice()*1.4:.6+dice()*1.1
        ctx.beginPath()
        for(let j=0;j<24;j++) {
          const span=j<7?32:111
          const px=x+(dice()-.5)*span,py=y+(dice()-.5)*span
          const dir=(cut?Math.atan2(py-h/2,px-w/2)+Math.PI/2:0)+(dice()-.5)*(j%4?.69:2.4)
          const dx=length*Math.cos(dir),dy=length*Math.sin(dir)
          ctx.moveTo(px-dx,py-dy)
          ctx.lineTo(px+dx,py+dy)
          if(!cut && (px-Math.abs(dx)<3 || px+Math.abs(dx)>w-3)) {
            const wrap=px+(px<w/2?w-3:3-w)
            ctx.moveTo(wrap-dx,py-dy)
            ctx.lineTo(wrap+dx,py+dy)
          }
        }
        ctx.stroke()
      }
      ctx.globalAlpha=1
      if(cut) {
        const core=ctx.createRadialGradient(w*.47,h*.48,0,w*.5,h*.5,w*.5)
        core.addColorStop(0,'#321c127d')
        core.addColorStop(.68,'#5a321335')
        core.addColorStop(1,'#69411606')
        ctx.fillStyle=core
        ctx.fillRect(0,0,w,h)
      }
      const fall=ctx.createLinearGradient(0,0,0,h)
      fall.addColorStop(0,cut?'#79512300':'#5c391d77')
      fall.addColorStop(.19,'#79512300')
      fall.addColorStop(.72,'#79512300')
      fall.addColorStop(1,cut?'#331f12bd':'#5c391d77')
      ctx.fillStyle=fall
      ctx.fillRect(0,0,w,h)
    }
    const bindings=[]
    const labels=atlas(1152,[
      ['door',128,256,paint.door({recessed:true}),[0,768]],
      ['doorB',128,256,paint.door({base:[66,96,78],panels:[2,3],recessed:true})],
      ['gate',128,256,paint.door({base:[78,54,36],panels:[1,3],brass:[60,58,56],recessed:true})],
      ['jacks',512,192,paint.jacks()],
      closeup('board',256,160,1.375,paint.board({head:'ORSA'})),
      closeup('ledger',96,128,1.25,paint.sheet({ruled:true,rows:14})),
      ['window',128,192,paint.window({recessed:true,sky:['#263942','#596d72','#354651','#172329']})],
      ['lit',128,192,paint.window({lit:true,recessed:true,frame:[159,153,142]})],
      ...blinds.map((base,i)=>['shutter'+i,64,192,paint.shutter({base})]),
      // Closed shutters seen through the frame, with daylight between the leaves.
      ['closed',128,192,(ctx,w,h)=>{
        for(const x of [0,w]) {
          ctx.save()
          ctx.translate(x,0)
          if(x) ctx.scale(-1,1)
          paint.shutter({base:blinds[0]})(ctx,w/2,h)
          ctx.restore()
        }
        ctx.fillStyle='#c5945c'
        ctx.fillRect(w/2-1.5,h*.03,3,h*.94)
        ctx.fillStyle='#ffe9b4'
        ctx.fillRect(w/2-.7,h*.03,1.4,h*.94)
      }],
      ['map',256,192,paint.chart({sea:'#dfd8c0',land:'#cfd2a4',title:'ORSA'})],
      ['locker',128,192,paint.locker({base:[110,118,120]})],
      ['vignette',128,128,paint.soft({shape:'frame',alpha:.45}),[0,1024]],
      closeup('rug',192,128,2,paint.rug()),
      closeup('order',96,128,1.25,paint.sheet({head:'ARREST',stamp:'HELD'})),
      closeup('poster',96,128,1.25,paint.sheet({page:'#e2d6b4',head:'CURFEW',rows:7,ink:'#5b1f1a'})),
      closeup('books',256,64,1.5,paint.spines({profile:bindings})),
      // Church glass: a stone ring round twelve petals, and a leaded window with a round top.
      ['rose',128,128,(ctx,w)=>{
        ctx.translate(w/2,w/2)
        const disc=(r,c,x=0,y=0,ry=r)=>{
          ctx.fillStyle=c
          ctx.beginPath()
          ctx.ellipse(x,y,r,ry,0,0,Math.PI*2)
          ctx.fill()
        }
        const stone=ctx.createRadialGradient(0,0,53,0,0,63)
        stone.addColorStop(0,'#493b2d')
        stone.addColorStop(.48,'#a2967f')
        stone.addColorStop(.73,'#c0ae92')
        stone.addColorStop(1,'#665848')
        disc(63,stone)
        const frame=ctx.createLinearGradient(0,-54,0,54)
        frame.addColorStop(0,'#332a21')
        frame.addColorStop(.55,'#76654b')
        frame.addColorStop(1,'#aa9574')
        disc(54,frame)
        const glass=[['#91452b','#c9844a'],['#274256','#65909f'],['#946728','#e0ac57']]
        for(let k=0;k<12;k++) {
          const pane=ctx.createLinearGradient(-8,-41,8,-21),[base,light]=glass[k%3]
          pane.addColorStop(0,base)
          pane.addColorStop(.24+.4*(k*7%11)/11,light)
          pane.addColorStop(1,base)
          disc(8.6,'#241e1c',0,-31,16)
          disc(7.6,pane,0,-31,15)
          disc(4.6,'#241e1c',0,-49.5)
          disc(3.6,'#b98a38',0,-49.5)
          ctx.rotate(Math.PI/6)
        }
        disc(12,'#a89c84')
        disc(9,'#7c3a34')
        const shade=ctx.createRadialGradient(6,10,9,0,0,63)
        shade.addColorStop(0,'#fff0c707')
        shade.addColorStop(.66,'#392d241e')
        shade.addColorStop(.81,'#2117126c')
        shade.addColorStop(1,'#3e2e2000')
        disc(63,shade)
      }],
      ['drain',64,64,paint.grille({base:[77,73,68],drain:true})],
      ['shadow',64,64,paint.soft({alpha:.55})],
      ['pane',64,160,(ctx,w,h)=>{
        const arch=(inset,c)=>{
          ctx.fillStyle=c
          ctx.beginPath()
          ctx.arc(w/2,w/2,w/2-inset,Math.PI,0)
          ctx.lineTo(w-inset,h-inset)
          ctx.lineTo(inset,h-inset)
          ctx.fill()
        }
        const stone=ctx.createLinearGradient(0,0,w,0)
        stone.addColorStop(0,'#c4b498')
        stone.addColorStop(.1,'#776047')
        stone.addColorStop(.89,'#66543f')
        stone.addColorStop(1,'#b7a98d')
        arch(1,stone)
        arch(6,'#493a30')
        ctx.clip()
        for(let y=0,k=0;y<h;y+=13) for(let x=0;x<w;x+=13,k++) {
          const tint=['#aa8045','#91683c','#be9256','#667b70'][k*7%11%4]
          const glass=ctx.createLinearGradient(x,y,x+10,y+13)
          glass.addColorStop(0,'#65513e')
          glass.addColorStop(.4,tint)
          glass.addColorStop(1,'#86683f')
          ctx.fillStyle=glass
          ctx.fillRect(x+1,y+1,11,11)
        }
        ctx.lineWidth=6
        ctx.strokeStyle='#231d1777'
        ctx.stroke()
      }],
      ['hay',512,448,straw],
      ['haycut',448,448,(ctx,w,h)=>straw(ctx,w,h,true)]
    ])
    const art=decals(scene,labels)
    // Leaf cards for the vines and the plant pots: x, y, z, yaw, lean, width, height.
    const leaves=[]
    // Omit box faces against the wall, under the ground or inside adjoining parts.
    function exposed(geo,...hidden) {
      const faces=geo.groups.filter(g=>!hidden.includes(g.materialIndex))
      return geo.setIndex(faces.flatMap(g=>Array.from(geo.index.array.subarray(g.start,g.start+g.count))))
    }
    // The ends of each bar sit inside the timber rail and ceiling.
    const bar=tint(new T.CylinderGeometry(.02,.02,1,8,1,true),0x343332,(x,y,z)=>.58+9*z)
    const jamb=tint(exposed(new T.BoxGeometry(1,1,1,1,2),3),0x4a3424,(x,y)=>y===0?1.18:.6)
    // The jambs close the ends of the rail and threshold. The walls meet above the transom.
    const crossRail=exposed(new T.BoxGeometry(),0,1)
    const overDoor=exposed(new T.BoxGeometry(),0,1,2)
    const threshold=exposed(new T.BoxGeometry(),0,1,3)
    function doorway(x,z,alongX,base,slab,top,skinned,colour,t=.4) {
      const q=alongX?null:turn(0,1,0,Math.PI/2)
      for(const s of [-1,1]) b.shape(jamb,null,alongX?x+s*1.03:x,base+slab/2,alongX?z:z+s*1.03,alongX?.08:t+.1,slab,alongX?t+.1:.08)
      b.shape(crossRail,0x4a3424,x,base+2.36,z,1.98,.1,t+.1,q)
      for(let k=-2;k<=2;k++) b.shape(bar,null,alongX?x+k*.34:x,base+(2.4+slab)/2,alongX?z:z+k*.34,1,slab-2.4,1)
      skinned.shape(overDoor,colour,x,(base+slab+top)/2,z,2,top-base-slab,t,q)
      street.shape(threshold,0xb8b0a0,x,base+.02,z,2,.04,t+.04,q)
    }
    // The slab hides the upper faces and the joists close the sides of each bay.
    const board=exposed(new T.BoxGeometry(),0,1,2)
    const joist=exposed(new T.BoxGeometry(),2)
    function ceiling(x,y,z,w,d,boards,joists) {
      const n=Math.round(w/1.4), bay=w/n
      for(let k=0;k<n;k++) boards[0].shape(board,k%(n-1)?boards[1]:boards[2],x-w/2+(k+.5)*bay,y-.015,z,bay,.03,d)
      for(let k=0;k<=n;k++) floor.shape(joist,joists,x-w/2+k*bay,y-.12,z,.16,.22,d)
      art.shade('vignette',x,y-.04,z,w,d,0,Math.PI/2)
    }
    function tint(geo,color,shade) {
      const p=geo.attributes.position,colors=[]
      for(let i=0;i<p.count;i++) {
        const light=shade(p.getX(i),p.getY(i),p.getZ(i),i)
        new T.Color(color).multiplyScalar(light).toArray(colors,i*3)
      }
      geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      return geo
    }
    // Radii, heights and brightness along the profile of each turned part.
    function turned(color,profile,sides=10) {
      const geo=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),sides)
      const colors=[]
      for(let i=0;i<=sides;i++) for(const [,,gain] of profile) {
        new T.Color(color).multiplyScalar(gain).toArray(colors,colors.length)
      }
      geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      return geo
    }
    const bulb=new T.IcosahedronGeometry(.5)
    // The bulb lights the inside of the shade. The outside catches light from the room.
    const shade=turned(0x436d51,[[.49,-.5,.6],[.5,-.477,1.88],[.488,-.436,.68],[.16,.36,1.22],[.05,.476,.55],[.016,.5,.24]],20)
    const lining=turned(0xffebb9,[[.016,.47,2.6],[.155,.335,2.9],[.475,-.44,1.64],[.49,-.5,.75]],20)
    // Turn the lining normals towards the bulb. Light above the fitting cannot reach inside.
    const inside=lining.attributes.normal
    for(let i=0;i<inside.count;i++) inside.setXYZ(i,inside.getX(i)*.22,-.99,inside.getZ(i)*.22)
    function lamp(x,y,z) {
      const foot=turned(0x2a2a2a,[[.46,-.5,.46],[.5,-.29,1.02],[.42,.2,1.35],[.07,.5,.75]])
      b.shape(foot,null,x,y+.015,z,.14,.03,.14)
      beam(0x2a2a2a,x,y,z,x,y+.515,z,.012)
      b.shape(shade,null,x,y+.44,z,.26,.16,.26)
      b.shape(lining,null,x,y+.44,z,.26,.16,.26)
      glass.shape(bulb,0xffe6b8,x,y+.39,z,.05,.04,.05)
      glow(scene,x,y+.36,z,0xffd59a,.9)
    }
    function pendant(x,y,z,drop) {
      // Continue up to the boards where the cord falls between joists.
      beam(0x2a2a2a,x,y+.21,z,x,y-drop-.12,z,.012)
      b.shape(shade,null,x,y-drop,z,.6,.26,.6)
      b.shape(lining,null,x,y-drop,z,.6,.26,.6)
      glass.shape(bulb,0xffe6b8,x,y-drop-.15,z,.1,.08,.1)
      glow(scene,x,y-drop-.18,z,0xffd59a,1.5).material.opacity=.6
    }
    function indoor(x,y,z,power=12) {
      const light=new T.PointLight(0xffd9a0,power,10)
      light.position.set(x,y,z)
      scene.add(light)
      return light
    }

    // Ground: two tiers split by the stream channel, with ramps and paved streets.
    // Keep the same four slabs. Shorter intervals cover the playable area and the damp banks.
    const turf=new T.Color(0xb4ce9f),dry=new T.Color(0xffebbe).multiplyScalar(1.18)
    for(const xs of [[-101,-30,-9,12,26,29.5],[32.5,35,40,46,55,148]]) for(const height of [0,TOP]) {
      const zs=height?[-160,-40,-27,-13,2,12]:[12,24,36,47,57,68,160]
      const cx=(xs[0]+xs.at(-1))/2,cz=(zs[0]+zs.at(-1))/2
      const slab=exposed(new T.BoxGeometry(1,1,1,xs.length-1,1,zs.length-1),3)
      const p=slab.attributes.position,colors=[]
      for(let i=0;i<p.count;i++) {
        const x=xs[Math.round((p.getX(i)+.5)*(xs.length-1))]
        const z=zs[Math.round((p.getZ(i)+.5)*(zs.length-1))]
        const patch=.5+.25*Math.sin(x*.91+z*.28)+.25*Math.cos(x*.3-z*.59)
        const bank=Math.abs(x-31)<2,field=x>33 && z>50
        const straw=bank?.09:field?.6+.4*patch:patch*.82
        turf.clone().lerp(dry,straw).multiplyScalar(bank?.72:.93+.18*patch).toArray(colors,i*3)
        p.setXYZ(i,x-cx,p.getY(i),z-cz)
      }
      slab.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      terrain.shape(slab,null,cx,height/2-.3,cz,1,height+.6,1)
    }
    // The bed is scoured a little deeper directly below the paddles.
    const bed=new T.PlaneGeometry(3,172,1,5).rotateX(-Math.PI/2)
    const bedZ=[-160,-26.6,-25.4,-23.8,-22.6,12]
    for(let k=0;k<bed.attributes.position.count;k++) {
      const z=bedZ[k>>1]
      bed.attributes.position.setZ(k,z+74)
      if(Math.abs(z+24.6)<1) bed.attributes.position.setY(k,-.16)
    }
    bed.computeVertexNormals()
    masonry.shape(bed,0x6c6a60,31,TOP-1,-74,1,1,1)
    masonry.shape(new T.PlaneGeometry(3,148).rotateX(-Math.PI/2),0x6c6a60,31,-1,86,1,1,1)
    // A rolled edge at paving height and a darker band of damp stone just above the water.
    for(const [y,z,d] of [[TOP,-74,172],[0,86,148]]) {
      const kerb=exposed(new T.BoxGeometry(.3,1,d,1,4),3,5)
      const levels=[y?-3.57:-1.17,-.45,-.27,.006,.03]
      tint(kerb,0x9a948a,(x,v,w,k)=>{
        const j=Math.round((v+.5)*4)
        kerb.attributes.position.setXY(k,j===4?x*.86:x,levels[j])
        return [.29,.39,.84,.95,1.16][j]
      })
      kerb.computeVertexNormals()
      for(const x of [29.38,32.62]) masonry.shape(kerb,null,x,y,z,1,1,1)
    }
    masonry.box(0x6c6a60,31,.75,11.9,3,3.5,.2)
    const flow=surface(waterMap,true,{projected:true,stain:[.21,.08,.07,0],polish:[.048,.74,0]})
    flow.color.set(0x91bac2)
    flow.transparent=true
    flow.opacity=.82
    // Let the banks and both bridge decks shade the water. Distance sets the ripple scale.
    function reach(y,z,d,rows) {
      const water=new T.PlaneGeometry(3,d,4,rows.length-1)
      tint(water,0xffffff,(x,v,w,k)=>{
        const [at,shade]=rows[Math.floor(k/5)]
        const edge=Math.abs(x)>1,u=edge?x:x*1.65
        water.attributes.position.setXY(k,u,z-at)
        water.attributes.uv.setXY(k,.5+u/3+.045*Math.sin(at*1.39),-at/4.4)
        return shade*(edge?.46:1)
      })
      mesh(scene,water,flow,31,y-.45,z).rotation.x=-Math.PI/2
    }
    reach(TOP,-74,172,[[-160,1],[-26.5,1],[-24.6,.73],[-22.4,.96],[-21.8,.46],[-20.2,.46],[-19.6,1],[12,1]])
    reach(0,86,148,[[12,1.1],[12.35,2.95],[12.59,3.27],[12.9,1.48],[13.6,1],[30,1],[30.55,.36],[35.45,.36],[36.1,1],[160,1]])
    // The fine runs break at different heights. Wrap each one over the end of the image.
    const sheet=tile(192,(ctx,n)=>{
      ctx.fillStyle='rgba(94,135,145,.68)'
      ctx.fillRect(0,0,n,n)
      for(let k=0;k<90;k++) {
        const a=.17+rng()*.63,x=rng()*n,y=rng()*n,h=(.106+rng()**1.52*.57)*n
        const width=.82+rng()**2*6,bend=10*rng()-5
        for(const top of [y,y-n]) {
          const run=ctx.createLinearGradient(0,top,0,top+h)
          run.addColorStop(0,'#e0f5fc00')
          run.addColorStop(.38,'rgba(227,248,252,'+a+')')
          run.addColorStop(1,'#c7efff00')
          ctx.strokeStyle=run
          ctx.lineWidth=width
          ctx.beginPath()
          ctx.moveTo(x,top)
          ctx.bezierCurveTo(x+bend,top+h*.4,x-bend,top+h*.7,x,top+h)
          ctx.stroke()
        }
      }
    })
    // The sheet starts at the water surface. Its drop grows with the square of the flight time.
    const curtain=new T.PlaneGeometry(3,TOP,12,6)
    curtain.computeBoundingSphere()
    tint(curtain,0xc5dfe3,(x,y,z,k)=>{
      const t=.5-y/TOP,run=.54*Math.sin(x*6+t*2)+.46*Math.cos(x*14-3*t)
      // Small runs break apart as they accelerate. The bottom of the sheet churns white.
      curtain.attributes.uv.setXY(k,.5+x/3+.042*run*t,1-t+.14*run)
      curtain.attributes.position.setXYZ(k,x*(.988-.035*t),TOP/2-(TOP+.01)*t*t,-.15+t*(.43+.022*run))
      return .62+t*(.63+.32*run)+t**6*(.72+.62*run)
    })
    const fall=mesh(scene,curtain,new T.MeshBasicMaterial({map:sheet,vertexColors:true,transparent:true,opacity:.75,depthWrite:false}),31,TOP/2-.45,12.15)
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
    // The cut at the edge of the wood map is wider than the other five.
    const plankRow=k=>.104+.162*(k%6)
    const plank=tint(bevel(3.4,.1,.26,.009),0x837667,(x,y)=>Math.abs(x)>1.695?2.24:y>0?3.89:1.77)
    plank.translate(0,-.061,0)
    for(let z=-21.9;z<-20;z+=.3) floor.shape(plank,null,31,TOP+.04,z,1,1,1)
    const rail=tint(new T.CylinderGeometry(.05,.05,3.1,8).rotateZ(Math.PI/2),0x6f5943,(x,y)=>.95+7*y-.025*x)
    const upright=tint(new T.BoxGeometry(.08,1.04,.08),0x69543e,(x,y,z)=>.8+.72*y+z)
    for(const z of [-22,-20]) {
      b.shape(rail,null,31.05,TOP+.95,z,1,1,1)
      for(const x of [29.6,31.05,32.5]) b.shape(upright,null,x,TOP+.42,z,1,1,1)
    }
    // The underside springs from the banks and clears the current in the middle.
    const deck=exposed(new T.BoxGeometry(3.6,.6,5.2,6),0,1)
    tint(deck,0xb8af9e,(x,y,z,k)=>{
      if(y>0) return .99-.09*Math.abs(x)
      deck.attributes.position.setY(k,.15-.45*(x/1.8)**4)
      return .36
    })
    deck.computeVertexNormals()
    masonry.shape(deck,null,31,-.3,33,1,1,1)
    const parapet=exposed(new T.BoxGeometry(3.4,.9,.4,1,3),3)
    tint(parapet,0xc2b9a6,(x,y,z,k)=>{
      if(y>.3) parapet.attributes.position.setXYZ(k,x*.986,y,z*.88)
      else if(y>0) parapet.attributes.position.setY(k,.422)
      else if(y>-.3) parapet.attributes.position.setY(k,-.31)
      return y>.3?1.17:y<-.3?.56:1
    })
    parapet.computeVertexNormals()
    for(const z of [30.75,35.25]) masonry.shape(parapet,null,31,.45,z,1,1,1)

    // The five treads reach the bed. Trim the facing sides of each close pair.
    for(let i=0;i<5;i++) {
      const tread=exposed(new T.CylinderGeometry(1,1,1,10,3,false,i*.41),2)
      tint(tread,[0xffe7c5,0xe1d4bf,0xffecd3][i%3],(x,y,z,k)=>{
        const wear=Math.sin(8*x+13*z+3*i),s=i%2?1:-1
        const top=y>.4,wet=y<0
        const size=(top?.57:wet?1.16:.91)*(1+.128*wear)
        const u=x*.45*size,v=z*.39*size
        const cut=i?Math.max(0,s*(u+2*v)-.45)/5:0
        const h=top?.333+.011*wear:y>0?.219+.052*wear:y>-.4?-.046+.025*wear:-.66
        tread.attributes.position.setXYZ(k,u-s*cut,h,v-2*s*cut)
        return (top?1.82:wet?.46:1.42)*(1+.21*wear)
      })
      tread.computeVertexNormals()
      granite.shape(tread,null,30+i*.5-.5+(i%2)*.3,-.35,56.6+(i%3)*.4,1,1,1)
    }

    // Houses with tiled gables, shutters and flower boxes.
    const walls=[0xf0e2c4,0xe9c9a0,0xf3ece0,0xe5b7a2,0xd9dcc8], shutters=[0x3f6f8e,0x4f7d58,0x8a4a3a,0x356a74]
    // The gable ends use the wall finish. The overhang shades the join.
    const ends=new T.BufferGeometry()
    ends.setAttribute('position',new T.Float32BufferAttribute([
      -.5,0,.5, -.5,1,0, -.5,0,-.5,
      .5,0,-.5, .5,1,0, .5,0,.5
    ],3))
    ends.computeVertexNormals()
    function roof(x,y,z,w,d,rise,color,wall,finish=plaster) {
      const alongX=w>=d,len=alongX?w:d,span=alongX?d:w
      const q=alongX?null:turn(0,1,0,Math.PI/2),drop=rise*.86/(span+.86)
      const shell=new T.BoxGeometry(len+.54,drop,span+.86,1,1,2)
      const p=shell.attributes.position
      for(let i=0;i<p.count;i++) p.setY(i,(p.getZ(i)===0?rise:0)-(p.getY(i)>0?0:drop))
      // Carry the tile joints over the exposed ends. The soffit remains in the shade.
      const {start,count}=shell.groups[3],faces=Array.from(shell.index.array)
      const soffit=shell.clone().setIndex(faces.splice(start,count))
      shell.setIndex(faces)
      const clay=flat(shell)
      tint(clay,color,(u,v,w,k)=>{
        if(clay.attributes.normal.getY(k)<.1) return Math.abs(v)<.01 || v>rise-.01?1.94:.86
        return .83+.25*v/rise+.08*Math.sin(x+z)
      })
      tiles.shape(clay,null,x,y,z,1,1,1,q)
      b.shape(flat(soffit),0x64402d,x,y,z,1,1,1,q)
      tint(ends,wall,(u,v)=>v?.43:finish===plaster?.72:.87)
      finish.shape(ends,null,x,y,z,len,rise-drop,span,q)
      return alongX
    }
    function houseWall(finish,color,x,y,z,w,h,d) {
      const wall=exposed(new T.BoxGeometry(w,1,d,1,3),2,3),alongX=w>=d
      tint(wall,color,(u,v,w,k)=>{
        const high=v>0
        wall.attributes.position.setY(k,high?(v>.3?h:h-.55):v<-.3?-.5:.92)
        const n=wall.attributes.normal,end=finish===plaster && Math.abs(alongX?n.getX(k):n.getZ(k))>.5
        return v>.3?(end?.72:.42):v<-.3?.4:1+.09*Math.sin(x+z+u*.9+w)
      })
      finish.shape(wall,null,x,y,z,1,1,1)
    }
    // The wall and the painted face close the back and front of each leaf.
    function panel(w,h) {
      const geo=exposed(new T.BoxGeometry(w,h,1),4,5),p=geo.attributes.position
      for(let k=0;k<p.count;k++) if(p.getZ(k)>0) p.setXY(k,p.getX(k)*(1-.03/w),p.getY(k)*(1-.03/h))
      geo.computeVertexNormals()
      return geo
    }
    const door=panel(1.06,2.18),blind=panel(.48,1.2)
    function wallPanel(geo,color,name,x,y,z,depth,yaw) {
      const nx=Math.sin(yaw),nz=Math.cos(yaw),{width,height}=geo.parameters
      b.shape(geo,color,x+nx*depth/2,y,z+nz*depth/2,1,1,depth,turn(0,1,0,yaw))
      art.quad(name,x+nx*depth,y,z+nz*depth,width-.03,height-.03,yaw)
    }
    // Mirror the same shutter cell to put the hinges next to the window on both leaves.
    for(let i=0;i<4;i++) {
      const [u,v,s,t]=labels.where['shutter'+i]
      labels.where['left'+i]=[s,v,u,t]
    }
    const sill=exposed(new T.BoxGeometry(1,.07,1),5)
    tint(sill,0xc9c1b0,(x,y,z,i)=>{
      sill.attributes.position.setY(i,y-.01*z)
      return (y>0?1:.73)+z*.36
    })
    function casement(x,y,z,yaw,i,lit,end=false) {
      const nx=Math.sin(yaw),nz=Math.cos(yaw)
      const depth=end?.059:.069,reach=end?.13:.16
      ;(lit?art.glow:art.quad)(lit?'lit':'window',x+nx*.012,y,z+nz*.012,.86,1.2,yaw)
      for(const s of [-1,1]) {
        wallPanel(blind,shutters[i%4],(s<0?'left':'shutter')+i%4,x+nz*s*.67,y,z-nx*s*.67,depth,yaw)
      }
      b.shape(sill,null,x+nx*reach/2,y-.64,z+nz*reach/2,1,1,reach,turn(0,1,0,yaw))
    }
    const planter=new T.BoxGeometry(.96,.2,.33)
    tint(planter,0x6a4a34,(x,y,z,k)=>{
      if(y<0) planter.attributes.position.setXYZ(k,x*.92,y,z>0?z-.04:z)
      return (y<0?.69:1.23)+z
    })
    planter.computeVertexNormals()
    function facade(x,y,z,w,d,h,i) {
      const alongX=w>=d,len=alongX?w:d,windows=Math.floor(len/2.6)
      for(const side of [-1,1]) {
        const yaw=alongX?(side>0?0:Math.PI):side*Math.PI/2
        for(let k=0;k<windows;k++) {
          const u=-len/2+1.3+k*(len-2.6)/Math.max(1,windows-1)
          for(const level of h>5.4?[1.6,h-1.9]:[1.7]) {
            if(side>0 && level<2 && Math.abs(u)<1.2) continue
            const px=alongX?x+u:x+side*(w/2+.03), pz=alongX?z+side*(d/2+.03):z+u
            casement(alongX?px:x+side*w/2,y+level,alongX?z+side*d/2:pz,yaw,i,rng()<.25)
            if(level>2 && rng()<.6) {
              b.shape(planter,null,px+(alongX?0:side*.135),y+level-.65,pz+(alongX?side*.135:0),1,1,1,turn(0,1,0,yaw))
              box([0xd8434a,0xf0a63a,0xe86aa0][i%3],px+(alongX?0:side*.2),y+level-.47,pz+(alongX?side*.2:0),alongX?.9:.18,.18,alongX?.18:.9)
            }
          }
        }
      }
    }
    const stoneBase=tint(exposed(new T.BoxGeometry(),3),0xa59d8f,(x,y)=>y<0?.48:1)
    const lintel=tint(exposed(new T.BoxGeometry(),5),0xc9c1b0,(x,y,z)=>.92+.35*y+.19*z)
    const step=tint(exposed(new T.BoxGeometry(),3,5),0xb8b0a0,(x,y,z)=>.87+.31*y+.34*z)
    const surrounds=tint(exposed(new T.BoxGeometry(1,1,1,1,2),2,3,5),0xc9c1b0,(x,y,z)=>(y<0?.51:y>0?.72:1)+.28*z)
    const flue=tint(exposed(new T.BoxGeometry(.7,1.6,.7,1,2),2,3),0xbfb5a3,(x,y)=>y<0?.59:y>0?.42:1)
    const chimneyTop=tint(new T.BoxGeometry(),0x6e5d50,(x,y)=>y<0?.51:1.09)
    // The arm comes over the shutter and bends down to the lid.
    const arm=exposed(new T.BoxGeometry(.046,.045,.2,1,1,2),4,5)
    const points=arm.attributes.position
    for(let i=0;i<points.count;i++) {
      const z=points.getZ(i)
      points.setY(i,points.getY(i)+(z<0?.22:z>0?0:.18))
    }
    arm.computeVertexNormals()
    const lantern=exposed(new T.BoxGeometry(.13,.22,.13,1,2),2)
    tint(lantern,0xffdf9c,(x,y,z,k)=>{
      if(y<0) lantern.attributes.position.setXYZ(k,x*.78,y,z*.78)
      return y<0?.68:y>0?.83:1.06
    })
    const pot=turned(0xb0633f,[[.34,-.5,.51],[.447,.27,.86],[.5,.32,1.28],[.49,.5,1.02],[.001,.43,.1]],9)
    for(const [i,[x,z,w,d,h]] of houses.entries()) {
      const y=ground(x,z),base=walls[i%5]
      houseWall(plaster,base,x,y,z,w,h,d)
      masonry.shape(stoneBase,null,x,y+.3,z,w+.08,.6,d+.08)
      const rise=1.5+rng()*.6,alongX=roof(x,y+h,z,w,d,rise,0xc9774f,base)
      facade(x,y,z,w,d,h,i)
      const front=z+d/2+.04
      wallPanel(door,0x4a3020,i%2?'doorB':'door',x,y+1.09,front-.04,.069,0)
      b.shape(lintel,null,x,y+2.28,front,1.4,.2,.2)
      for(const s of [-1,1]) b.shape(surrounds,null,x+s*.61,y+1.1,front+.01,.16,2.2,.1)
      street.shape(step,null,x,y+.04,front+.2,1.5,.08,.46)
      const cx=x-w*.25,cz=z-d*.15
      masonry.shape(flue,null,cx,y+h+1.3,cz,1,1,1)
      b.shape(chimneyTop,null,cx,y+h+2.15,cz,.85,.1,.85)
      // Wall lamp and plant pots at the door, a downpipe at the corner.
      b.shape(arm,0x2a2a2a,x+.95,y+2.12,front+.06,1,1,1)
      box(0x2a2a2a,x+.95,y+2.1,front+.16,.2,.04,.2)
      glass.shape(lantern,null,x+.95,y+1.97,front+.16,1,1,1)
      const pipe=new T.CylinderGeometry(.045,.045,h,8,1,true)
      tint(pipe,0x6d7378,(u,v,r,k)=>{
        if(!alongX && v>0) pipe.attributes.position.setY(k,v+rise*(.12+u)/(w/2+.43))
        return .74+r*9-u*5
      })
      b.shape(pipe,null,x-w/2+.12,y+h/2,front,1,1,8/9)
      for(const s of i%3?[-1,1]:[-1]) {
        b.shape(pot,null,x+s*.95,y+.17,front+.2,.34,.34,.34)
        for(const a of [.4,1.9]) leaves.push([x+s*.95,y+.55,front+.2,a+i,0,.5,.55])
      }
      if(!alongX) for(const u of [-1.75,1.75]) casement(x+u,y+h-1.9,front-.04,0,i,false,true)
    }
    // Opposite the safe house: a bench, a climbing vine and wires across the street.
    const oak=new T.Color(0x6a4a34).multiplyScalar(3.6)
    floor.shape(bevel(1.3,.05,.36,.01),oak,-24.05,.44,40.28,1,1,1)
    floor.shape(bevel(1.3,.14,.05,.009),oak,-24.05,.72,40.09,1,1,1)
    // Bend the rear of each metal support up behind the backrest.
    const side=new T.Shape([[-.235,.73],[-.235,.39],[-.044,.337],[-.154,.01],[.16,.01],[.16,.058],
      [-.076,.058],[.022,.344],[.16,.375],[.16,.429],[-.178,.429],[-.194,.73]].map(([z,y])=>new T.Vector2(z,y)))
    const leg=new T.ExtrudeGeometry(side,{depth:.06,bevelEnabled:false}).translate(0,0,-.03).rotateY(-Math.PI/2)
    for(const x of [-24.55,-23.55]) b.shape(leg,0x3a3f42,x,0,40.28,1,1,1)
    for(let k=0;k<7;k++) leaves.push([-20.1+(k%2)*.45,.7+k*.62,40.13+(k%3)*.03,0,(k%2-.5)*.2,1.5-k*.07,1.3])
    function wire(x0,z0,x1,z1,y,sag,color) {
      const mid=new T.Vector3((x0+x1)/2,y-2*sag,(z0+z1)/2)
      const curve=new T.QuadraticBezierCurve3(new T.Vector3(x0,y,z0),mid,new T.Vector3(x1,y,z1))
      const steps=Math.max(6,Math.ceil(Math.hypot(x1-x0,z1-z0)*.45))
      b.shape(new T.TubeGeometry(curve,steps,.012,4),color,0,0,0,1,1,1)
    }
    for(const span of [[-19.4,40,-20.6,43.8,5.3],[-24.6,40,-25.4,43.8,5.5],[-7,24.9,1.6,44,5.9]]) wire(...span,.4,0x1b1b1b)
    for(const [x,z] of [[-18,42.9],[-6.5,41.2],[4.2,46],[6,30],[19,31.9],[5,3]]) art.quad('drain',x,ground(x,z)+.027,z,.62,.62,0,-Math.PI/2)
    // Each piece follows the line at the top. The folds open and move below it.
    const laundry=[]
    for(const [x0,z0,x1,z1,y] of [[-16,24,-7,22.5,4.6],[18,41,21,41,4.4],[-19,40,-13,46,4]]) {
      const len=Math.hypot(x1-x0,z1-z0),n=Math.floor(len/.7),sag=.06+.009*len
      wire(x0,z0,x1,z1,y,sag,0x2a2a2a)
      const geo=new T.BufferGeometry(),points=[],colors=[],faces=[]
      let radius=0
      for(let item=0;item*3<n*2;item++) {
        const color=new T.Color([0xf5f2ea,0x7fa6c8,0xe6c46a,0xd76a5a,0xf5f2ea][item%5])
        for(let j=0;j<=2;j++) for(let i=0;i<=5;i++) {
          const u=i/5,v=j/2,t=.05+.9*(item*3+u*2)/(n*2)
          const fold=Math.sin(item*1.85+u*6.2+v*.51),drop=4*sag*t*(1-t)
          const x=len*(t-.5)+(.5-u)*(.06+.025*v)+.01*v*Math.sin(item)
          const h=.73-item%3*.13+.021*Math.sin(item+u*4.3)
          const k=points.length/3
          const py=.38-drop*(1-.6*v)-v*h,pz=v*(.04*fold+.016*Math.sin(3*u+item))
          points.push(x,py,pz)
          radius=Math.max(radius,x*x+py*py+(Math.abs(pz)+.12*v)**2)
          color.clone().multiplyScalar(.72+.24*v+.14*fold).toArray(colors,k*3)
          if(i && j) faces.push(k-7,k-1,k-6,k-6,k-1,k)
        }
      }
      geo.setIndex(faces)
      geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
      geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      geo.computeVertexNormals()
      // Include the full swing of the hems when culling the moving strip.
      geo.boundingSphere=new T.Sphere(new T.Vector3(),Math.sqrt(radius))
      const cloth=mesh(scene,geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),(x0+x1)/2,y-.38,(z0+z1)/2)
      cloth.rotation.y=-Math.atan2(z1-z0,x1-x0)
      laundry.push({cloth,rest:geo.attributes.position.array.slice()})
    }

    // Safe house: plank floor, boarded ceiling, closed shutters, the map table and a cot.
    const sx=-24,sz=48
    for(const [,x,z,w,d,h] of extra.filter(e=>e[0]==='safehouse')) houseWall(masonry,0xc9bda6,x,0,z,w,h,d)
    roof(sx,6,sz,8.4,8.4,2.2,0xb8694a,0xc9bda6,masonry)
    box(0x3b2e25,sx,3.15,sz,7.6,.15,7.6)
    floor.box(0xa58a6a,sx,.015,sz,7.6,.03,7.6)
    ceiling(sx,3.075,sz,7.6,7.6,[floor,0x8a7458,0x5a4a38],0x4a3a2c)
    doorway(-24.5,44,true,0,3.075,6,masonry,0xc9bda6)
    doorway(-20,49,false,0,3.075,6,masonry,0xc9bda6)
    art.slab(b,0x4a3020,'door',-22.95,1.1,43.775,1,2.2,Math.PI)
    art.slab(b,0x4a3020,'door',-19.775,1.1,50.55,1,2.2,Math.PI/2)
    indoor(-24.4,2.5,48,11)
    // Map table: the valley map with its pins, an oil lamp, a mug and the last message.
    floor.shape(bevel(1.86,.06,1.06,.008),0x8a6a4a,-26,.77,47.6,1,1,1)
    floor.box(0x6a5038,-26,.69,47.6,1.7,.1,.9)
    for(const [x,z] of [[-26.8,47.2],[-25.2,47.2],[-26.8,48],[-25.2,48]]) floor.box(0x6a5038,x,.37,z,.08,.74,.08)
    art.shade('shadow',-26,.035,47.6,2.6,1.7,0,-Math.PI/2)
    art.quad('map',-26.2,.803,47.6,1.1,.8,0,-Math.PI/2)
    const pin=new T.IcosahedronGeometry(.015)
    for(let k=0;k<5;k++) b.shape(pin,0xb8352a,-26.6+k*.18,.815,47.4+(k%2)*.2,1,1,1)
    art.quad('order',-25.55,.804,47.3,.2,.28,.3,-Math.PI/2)
    const oil=turned(0x8a6a2a,[[.47,-.5,.29],[.5,-.38,1.58],[.28,-.24,.49],[.46,.04,.88],[.42,.29,1.81],[.175,.5,.51]])
    const chimney=turned(0xffca79,[[.35,-.5,.23],[.5,-.25,1.12],[.47,-.09,.94],[.25,.23,.21],[.28,.5,.34]])
    const cap=turned(0x8a6a2a,[[.392,-.5,.54],[.5,-.3,1.25],[.38,.5,.81],[.04,.5,.37]])
    b.shape(oil,null,-25.4,.84,47.8,.14,.08,.14)
    glass.shape(chimney,null,-25.4,.98,47.8,.07,.2,.07)
    b.shape(cap,null,-25.4,1.09,47.8,.05,.02,.05)
    glow(scene,-25.4,1.15,47.8,0xffc070,2.6)
    const mug=turned(0xd8d4c8,[[.36,-.5,.5],[.47,-.4,.87],[.5,.5,1.07],[.426,.5,1.23],[.35,-.39,.33],[.01,-.39,.19]],12)
    b.shape(mug,null,-26.6,.85,47.95,.08,.1,.08)
    // Cot with a blanket and pillow, a rug and shelves on the walls.
    floor.box(0x7a5a40,-27.2,.185,50.6,1.2,.31,2)
    floor.shape(bevel(1.2,.97,.06,.012),0x6a4a34,-27.2,.515,51.63,1,1,1)
    b.shape(bevel(1.1,.18,1.9,.034),0xd8d0bc,-27.2,.43,50.6,1,1,1)
    // The blanket hangs down both sides and rolls over the foot of the mattress.
    const hem=[[0,.547],[.29,.544],[.513,.54],[.556,.504],[.564,.434],[.548,.43]]
    const fold=[[-.61,.45],[-.603,.507],[-.567,.54],[-.25,.545],[.22,.546],[.54,.55],[.6,.517]]
    const blanket=new T.PlaneGeometry(1,1,10,6),cloth=blanket.attributes.position,tones=[]
    for(let i=0;i<cloth.count;i++) {
      const j=i%11-5,[u,side]=hem[Math.abs(j)],[z,end]=fold[i/11|0]
      const x=u*Math.sign(j),wave=Math.sin(16*x+z*3)*Math.cos(7*z-x)
      const y=Math.min(side,end)+wave*.009
      cloth.setXYZ(i,x,y,z)
      new T.Color(0x5f6f58).multiplyScalar(.56+3.5*(y-.43)+.18*wave).toArray(tones,i*3)
    }
    blanket.computeVertexNormals()
    blanket.setAttribute('color',new T.Float32BufferAttribute(tones,3))
    b.shape(blanket,null,-27.2,0,50.25,1,1,1)
    const pillow=new T.SphereGeometry(1,10,6),p=pillow.attributes.position,linen=[]
    const softCorner=v=>Math.sign(v)*Math.abs(v)**.53
    for(let i=0;i<p.count;i++) {
      const x=softCorner(p.getX(i)),z=softCorner(p.getZ(i))
      const y=p.getY(i),crease=x*x*z*z
      p.setXYZ(i,x*.4,.05*y+.005*z-.009*crease,z*.18)
      new T.Color(0xe8e2d4).multiplyScalar(.86+.21*y-.14*crease).toArray(linen,i*3)
    }
    pillow.computeVertexNormals()
    pillow.setAttribute('color',new T.Float32BufferAttribute(linen,3))
    b.shape(pillow,null,-27.2,.564,51.3,1,1,1)
    art.quad('rug',-24.5,.036,49,3,2,0,-Math.PI/2)
    floor.shape(bevel(1.5,.04,.2,.005),0x5a422e,-21.5,2.1,44.3,1,1,1)
    // The painted face covers the bindings. Match the top and ends to the same heights.
    const last=bindings.length-1,row=exposed(new T.BoxGeometry(1,1,1,last),3,4,5)
    const backs=row.attributes.position
    for(let i=0;i<backs.count;i++) {
      const k=Math.round((backs.getX(i)+.5)*last),[x,h]=bindings[k]
      backs.setXY(i,k===0?-.5:k===last?.5:x-.5,backs.getY(i)<0?-.5:h-.5)
    }
    row.computeVertexNormals()
    b.shape(row,0x1c1814,-21.5,2.26,44.26,1.4,.28,.108)
    art.quad('books',-21.5,2.26,44.314,1.4,.28)
    wallPanel(panel(1.5,.94),0x5a422e,'board',-20.2,1.8,46.3,.059,-Math.PI/2)
    floor.shape(bevel(1.4,.04,.2,.005),0x5a422e,-25.3,1.6,51.7,1,1,1)
    const jar=[[.36,-.5,.51],[.5,-.2,.91],[.46,.2,1.12],[.31,.38,.79],[.33,.5,1.16],[.04,.43,.19]]
    for(const [k,color] of [0xe8e2d4,0x8a4a3a,0xe8e2d4,0x3f6f8e].entries()) {
      b.shape(turned(color,jar,8),null,-25.8+k*.3,1.68,51.7,.12,.12,.12)
    }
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
    mount(sign(scene,'MAP  /  ORSA',-23,1.9,51.78,1.5,.9,'#e6dcc0','#3a2e24'),.02).rotation.y=Math.PI

    // Telephone exchange: wires to the square and the switchboard inside.
    for(const [,x,z,w,d,h] of extra.filter(e=>e[0]==='exchange')) houseWall(plaster,0xe3d2b0,x,0,z,w,h,d)
    roof(17,6,23,10.4,10.4,1.8,0xc9774f,0xe3d2b0)
    box(0x3b3430,17,3.65,23,9.6,.12,9.6)
    // The wall shades the last few inches of the floorboards.
    function roomFloor(color,x,y,z,w,d) {
      const face=new T.PlaneGeometry(w,d,3,3).rotateX(-Math.PI/2)
      const inset=(p,n)=>Math.sign(p)*(n/2-(Math.abs(p)>n*.4?0:.32))
      tint(face,color,(u,v,r,i)=>{
        const edge=Math.abs(u)>w*.4 || Math.abs(r)>d*.4
        face.attributes.position.setXYZ(i,inset(u,w),0,inset(r,d))
        return edge?.61:1.06
      })
      floor.shape(face,null,x,y+.03,z,1,1,1)
    }
    roomFloor(0xa08768,17,0,23,9.6,9.6)
    ceiling(17,3.59,23,9.6,9.6,[floor,0x8a7458,0x5a4a38],0x4a3a2c)
    doorway(20,18,true,0,3.59,6,plaster,0xe3d2b0)
    doorway(16,28,true,0,3.59,6,plaster,0xe3d2b0)
    const greenDoor=panel(1,2.2)
    wallPanel(greenDoor,0x4a3020,'doorB',18.45,1.1,17.8,.054,Math.PI)
    wallPanel(greenDoor,0x4a3020,'doorB',17.55,1.1,28.2,.054,0)
    const office=indoor(16,3,23)
    mount(sign(scene,'POST  &  TELEGRAPH',16,4.3,28.24,4.6,.6,'#2f4f5e','#f2e6c8'),.04)
    for(let k=0;k<3;k++) {
      art.quad('window',13.5+k*3.5,4.5,17.788,.9,1.2,Math.PI)
      b.shape(sill,null,13.5+k*3.5,3.86,17.75,1.1,1,.16,turn(0,1,0,Math.PI))
    }
    for(const z of [20.5,25.5]) {
      art.quad('window',22.212,1.75,z,.9,1.2,Math.PI/2)
      art.quad('window',21.788,1.75,z,.9,1.2,-Math.PI/2)
      for(const s of [-1,1]) b.shape(sill,null,22+s*.26,1.11,z,1.1,1,.14,turn(0,1,0,s*Math.PI/2))
    }
    // Switchboard. The key shelf slopes towards the operator.
    const rack=tint(bevel(2.2,.7,4,.014,3).rotateZ(Math.PI/2),0x5a4030,(x,y,z)=>y<-.9?.45:y<0?.82:1.62+z*.08)
    floor.shape(rack,null,12.75,1.1,23,1,1,1)
    const header=tint(bevel(2.4,.56,.64,.012),0x4a3426,(x,y,z)=>1.38+y*.94+z*.48)
    floor.shape(header,null,12.72,2.48,23,1,1,1,turn(0,1,0,Math.PI/2))
    art.quad('jacks',13.106,1.42,23,3.7,1.24,Math.PI/2)
    const shelf=tint(bevel(3.8,.05,.3,.007).rotateY(Math.PI/2),0x3a2a1e,(x,y)=>1.6+x*3+y*19)
    const slope=turn(0,0,1,-.25)
    floor.shape(shelf,null,13.22,.74,23,1,1,1,slope)
    const key=exposed(new T.CylinderGeometry(.015,.01,.06,7),2)
    for(let k=0;k<12;k++) b.shape(key,k%3?0x1b1b1b:0xb8352a,13.24,.78,21.4+k*.29,1,1,1,slope)
    // Seat each cord in the nearest jack. Let the free length hang down into the shelf.
    const jacks=[[0,0],[2,1],[4,2],[5,2],[7,3],[9,4]]
    for(const [k,[i,j]] of jacks.entries()) {
      const z=21.5+i*.33,y=.98+j*.17,end=21.9+k*.5
      const cord=new T.CubicBezierCurve3(new T.Vector3(13.1,y,z),new T.Vector3(13.32,y,z),
        new T.Vector3(13.26,.86,end),new T.Vector3(13.26,.74,end))
      b.shape(new T.TubeGeometry(cord,9,.012,4),0x1b1b1b,0,0,0,1,1,1)
    }
    const lens=new T.SphereGeometry(1,6,3,0,Math.PI).scale(.025,.0175,.014).translate(0,0,-.009).rotateY(Math.PI/2)
    for(let k=0;k<10;k++) {
      tint(lens,k%4?0xfff0b0:0xff5b2e,(x,y)=>.94+x*47+y*4)
      glass.shape(lens,null,13.115,1.05+(k*7%6)*.17,21.5+k*.33,1,1,1)
    }
    art.shade('shadow',13.5,.035,23,1.4,4.6,0,-Math.PI/2)
    mount(sign(scene,'SWITCHBOARD',13.05,2.48,23,1.6,.3,'#2b2520','#e8d7a8'),.01).rotation.y=Math.PI/2
    wallPanel(panel(1.5,.94),0x5a422e,'board',21.8,1.85,23,.059,-Math.PI/2)
    for(const [x,name] of [[17.6,'poster'],[18.2,'order']]) art.quad(name,x,1.7,18.214,.5,.66,0)
    pendant(16.3,3.36,23,.5)
    const post=tint(exposed(new T.CylinderGeometry(.082,.1,6.4,10,2),2),0x5b4836,(x,y,z)=>y<0?.52:1.07+x*2-z)
    const crossarm=tint(bevel(1.2,.1,.1,.008),0x5b4836,(x,y)=>.89+y*6+x*.18)
    for(const [x,z] of [[11.4,29.4],[9.6,20.5],[1.6,44]]) {
      b.shape(post,null,x,3.2,z,1,1,1)
      b.shape(crossarm,null,x,6.2,z,1,1,1)
    }
    // Start on the gable face to clear the overhanging tile at the corner.
    wire(11.81,25,11.4,29.4,6.2,.33,0x1b1b1b)
    wire(11.81,21,9.6,20.5,6.2,.17,0x1b1b1b)
    wire(11.4,29.4,1.6,44,6.2,.49,0x1b1b1b)

    // Square: fountain, cafe and two plane trees.
    const basin=flat(exposed(new T.CylinderGeometry(2,2.1,.8,8),2))
    tint(basin,0xbfb5a3,(x,y)=>y<0?.62:1)
    masonry.shape(basin,null,2,.4,34,1,1,1)
    const rim=turned(0xcfc5b2,[[2,.76,.5],[2.05,.8,.85],[2.05,.938,.99],[2.019,.97,1.12],
      [1.816,.97,.99],[1.78,.936,.77],[1.78,.76,.37]],8)
    masonry.shape(flat(rim),null,2,0,34,1,1,1)
    const still=waterMap.clone()
    still.repeat.set(1.2,1.2)
    const pool=surface(still,true,{projected:true,stain:[.18,.1,.1,0],polish:[.055,.8,0]})
    pool.color.set(0x9fcbd6)
    // The streams enter the basin near a radius of 70 cm.
    const surfaceWater=new T.RingGeometry(.2,1.8,8,5)
    tint(surfaceWater,0xffffff,(x,y,z,k)=>{
      const row=Math.floor(k/9),radius=[.2,.55,.71,.84,1.17,1.8][row]
      const scale=radius/Math.hypot(x,y),wave=Math.sin(14*x+8*y)
      const crest=row===2?1+.37*wave:0
      surfaceWater.attributes.position.setXYZ(k,x*scale,y*scale,.014*crest)
      surfaceWater.attributes.uv.setXY(k,.5+x*scale/3.6,.5+y*scale/3.6)
      return [.67,.97,1.78,1.07,.93,.59][row]+crest
    })
    surfaceWater.computeVertexNormals()
    mesh(scene,surfaceWater.rotateX(-Math.PI/2),pool,2,.85,34)
    const column=turned(0xbfb5a3,[[.27,-.5,.41],[.25,-.29,.88],[.224,.8,1],[.268,.89,.49]],12)
    masonry.shape(column,null,2,1.3,34,1,1,1)
    const bowl=turned(0xbfb5a3,[[.21,-.075,.56],[.44,-.054,.77],[.585,.006,.88],
      [.6,.054,1],[.581,.075,1.09],[.001,.026,.53]],14)
    masonry.shape(bowl,null,2,2.25,34,1,1,1)
    // Taper the existing threads into uneven groups over the lip.
    const threads=tile(128,(ctx,n)=>{
      for(let i=0;i<64;i++) {
        const a=rng()<.45?.25+rng()*.7:.04,phase=rng()
        const strength=a*(.54+.46*Math.cos(i*.59))
        const run=ctx.createLinearGradient(0,0,0,n)
        run.addColorStop(0,'rgba(202,229,231,'+strength*.48+')')
        run.addColorStop(phase,'rgba(239,249,247,'+strength+')')
        run.addColorStop(1,'rgba(202,229,231,'+strength*.48+')')
        ctx.fillStyle=run
        ctx.fillRect(i*2,0,1+phase,n)
      }
    })
    threads.repeat.set(3,1)
    const jet=[[.04,0],[.054,.92],[.16,1.14],[.34,1.06],[.55,.62],[.645,.014],[.672,-.075],[.71,-1.56]].map(([r,y])=>new T.Vector2(r,y))
    const spray=mesh(scene,new T.LatheGeometry(jet,14),new T.MeshBasicMaterial({map:threads,color:0xeaf6fa,transparent:true,opacity:.91,depthWrite:false,side:T.DoubleSide,forceSinglePass:true}),2,2.33,34)
    // Cafe: round tables under umbrellas and slatted chairs.
    const seat=tint(bevel(.38,.03,.38,.007),0x3f6f5a,(x,y,z)=>.93+11*y+.23*z)
    const chairLeg=tint(new T.CylinderGeometry(.014,.015,.45,7,1,true),0x2d3a3e,(x,y,z)=>.83+y+z*10)
    const stay=tint(exposed(new T.CylinderGeometry(.014,.014,.412,7),2),0x2d3a3e,(x,y,z)=>.93+y*.68+z*10)
    const slat=new T.BoxGeometry(.02,.06,.38,1,1,2)
    tint(slat,0x3f6f5a,(x,y,z,i)=>{
      slat.attributes.position.setX(i,x+(z===0?.007:0))
      return .88+y*5+(z===0?.2:0)
    })
    slat.computeVertexNormals()
    function chair(x,z,back) {
      b.shape(seat,null,x,.45,z,1,1,1)
      for(const s of [-1,1]) {
        for(const a of [-1,1]) b.shape(chairLeg,null,x+a*.16,.225,z+s*.16,1,1,1)
        b.shape(stay,null,x+back*.185,.655,z+s*.16,1,1,1,turn(0,0,1,-back*.073))
      }
      for(const y of [.62,.73,.84]) b.shape(slat,null,x+back*(.18+.073*(y-.655)),y,z,1,1,1,turn(0,1,0,back>0?0:Math.PI))
    }
    const table=tint(new T.CylinderGeometry(.445,.45,.04,20),0x344549,(x,y,z)=>.89+11*y+.2*z)
    const base=tint(exposed(new T.CylinderGeometry(.2,.25,.06,16),2),0x2d3a3e,(x,y,z)=>.81+10*y+z*.27)
    const pole=tint(new T.CylinderGeometry(.024,.03,2.505,8,1,true),0x2d3a3e,(x,y,z)=>.89+z*6-y*.13)
    const cup=turned(0xe8e2d4,[[.024,-.03,.67],[.035,-.013,.94],[.04,.029,1.1],[.036,.03,1.19],[.03,-.021,.55],[.001,-.021,.39]],10)
    for(const z of [31.5,36.5]) {
      b.shape(table,null,-2.5,.77,z,1,1,1)
      b.shape(base,null,-2.5,.03,z,1,1,1)
      b.shape(pole,null,-2.5,1.2925,z,1,1,1)
      // The ten cloth panels sag between their high points. Leave the underside open.
      const shade=new T.ConeGeometry(1.3,.5,20,2,true)
      tint(shade,z>34?0x3f6f8e:0xd8434a,(x,y,w,i)=>{
        const t=.5-y*2,dip=(i%21)%2,r=dip?.951:1
        shade.attributes.position.setXYZ(i,x*r,y-.19*t*(1-t)-.023*dip*t,w*r)
        return 1.12-.13*t-.2*dip*t
      })
      shade.computeVertexNormals()
      b.shape(shade,null,-2.5,2.3,z,1,1,1)
      b.shape(cup,null,-2.3,.82,z+.12,1,1,1)
      b.shape(cup,null,-2.72,.82,z-.1,1,1,1)
      for(const s of [-1,1]) chair(-2.5+s*.8,z,s)
    }
    // Use the existing painted border for the edge and keep the face on its original plane.
    function mount(face,depth,free=false) {
      const {width:w,height:h}=face.geometry.parameters
      const edge=new T.BoxGeometry(w,h,depth).translate(0,0,-depth/2)
      if(!free) exposed(edge,5)
      const {position:p,normal,uv}=edge.attributes
      for(let i=0;i<p.count;i++) {
        const x=p.getX(i),y=p.getY(i)
        if(normal.getZ(i)<0) uv.setXY(i,.03,.5)
        else uv.setXY(i,.5+x/w,.5+y/h)
        if(p.getZ(i)<-.001) p.setXY(i,x-Math.sign(x)*.003,y-Math.sign(y)*.003)
      }
      face.geometry.computeBoundingSphere()
      edge.boundingSphere=face.geometry.boundingSphere
      face.geometry=edge
      return face
    }
    mount(sign(scene,'CAFFE  ORSA',-4,2.6,25.04,2.4,.5,'#4f2a22','#f2e6c8'),.04)

    // Church and bell tower on the upper terrace.
    const cy=TOP
    houseWall(plaster,0xe8dcc0,-8,cy,-27,12,10,14)
    roof(-8,cy+10,-27.3,12,13.8,3.2,0xb86a48,0xd5c9ae,masonry)
    // The front wall ends in a gable that is a little higher and wider than the roof.
    const front=exposed(new T.BoxGeometry(12.4,10,.4,1,2),3,5)
    tint(front,0xd5c9ae,(x,y,z,i)=>{
      if(y===0) front.attributes.position.setY(i,-3.8)
      return y<0?.52:y===0?.92:1.06
    })
    masonry.shape(front,null,-8,cy+5,-19.9,1,1,1)
    masonry.shape(gable,0xd5c9ae,-8,cy+9.9,-19.9,.4,3.8,13.3,turn(0,1,0,Math.PI/2))
    const apse=exposed(new T.CylinderGeometry(4,4,10,24,2,false,Math.PI/2,Math.PI),2)
    tint(apse,0xe8dcc0,(x,y,z,i)=>{
      if(y===0) apse.attributes.position.setY(i,-3.8)
      return y<0?.48:y===0?1.03:.85
    })
    masonry.shape(apse,null,-8,cy+5,-34,1,1,1)
    art.glow('rose',-8,cy+9,-19.69,3.4,3.4)
    box(0x4a3020,-8,cy+1.6,-19.66,2,3.2,.1)
    const [gu,gv,gs,gt]=labels.where.gate
    labels.where.gateRight=[gs,gv,gu,gt]
    for(const s of [-1,1]) art.quad(s>0?'gateRight':'gate',-8+s*.5,cy+1.6,-19.606,.98,3.16)
    masonry.shape(lintel,null,-8,cy+3.38,-19.64,2.6,.36,.2)
    // The high tread meets the threshold. Each riser bears on the paving.
    for(let k=0;k<3;k++) {
      const h=.16*(3-k),tread=exposed(new T.BoxGeometry(4-k*.6,h,.6,1,2),3,5)
      tint(tread,0xbfb5a3,(x,y,z,i)=>{
        if(y===0) tread.attributes.position.setY(i,h/2-.017)
        if(y>0) tread.attributes.position.setX(i,x*.992)
        if(z>0 && y>0) tread.attributes.position.setZ(i,z-.018)
        if(z<0 && !k) tread.attributes.position.setZ(i,z-.104)
        return y<0?.52:y>0?1.02:.87
      })
      tread.computeVertexNormals()
      masonry.shape(tread,null,-8,cy+h/2,-19.3+k*.3,1,1,1)
    }
    for(let k=0;k<4;k++) for(const s of [-1,1]) art.glow('pane',-8+s*6.012,cy+5,-31+k*3,1.05,2.6,s*Math.PI/2)
    const tx=-16,tz=-21
    houseWall(masonry,0xd8ccb2,tx,cy,tz,4,16,4)
    const pier=tint(exposed(new T.BoxGeometry(.8,4,.8,1,2),2,3),0xd8ccb2,(x,y)=>y>0?.42:y<0?.61:1.04)
    for(const sx2 of [-1,1]) for(const sz2 of [-1,1]) masonry.shape(pier,null,tx+sx2*1.6,cy+18,tz+sz2*1.6,1,1,1)
    const cornice=new T.BoxGeometry(1,1,1,1,2)
    tint(cornice,0xc9bda6,(x,y,z,k)=>{
      if(y<0) cornice.attributes.position.setXYZ(k,x*.958,y,z*.958)
      return y<0?.55:y>0?.94:1.19
    })
    cornice.computeVertexNormals()
    masonry.shape(cornice,null,tx,cy+20.2,tz,4.4,.4,4.4)
    masonry.shape(cornice,null,tx,cy+16.1,tz,4.3,.2,4.3)
    tiles.shape(spire,0xb86a48,tx,cy+20.4,tz,4.6,4.2,4.6)
    const cross=exposed(new T.CylinderGeometry(.043,.05,1.5,8),2)
    b.shape(cross,0x2a2a2a,tx,cy+25.25,tz,1,1,1)
    box(0x2a2a2a,tx,cy+25.6,tz,.7,.06,.06)
    const dial=texture(128,(ctx,n)=>{
      const enamel=ctx.createRadialGradient(47,39,3,64,64,58)
      enamel.addColorStop(0,'#f2ead6')
      enamel.addColorStop(.82,'#d9cdb8')
      enamel.addColorStop(.93,'#c9bba6')
      enamel.addColorStop(1,'#867360')
      ctx.fillStyle=enamel
      ctx.beginPath()
      ctx.arc(64,64,58,0,Math.PI*2)
      ctx.fill()
      ctx.strokeStyle='#3b312a'
      ctx.lineWidth=4
      ctx.stroke()
      ctx.fillStyle='#272421'
      for(const [a,len,w] of [[Math.PI*2*(6+20/60)/12,28,7],[Math.PI*2*20/60,44,4]]) {
        ctx.save()
        ctx.translate(64,64)
        ctx.rotate(a)
        ctx.beginPath()
        ctx.arc(0,0,w/2,0,Math.PI)
        ctx.lineTo(-w*.32,-len+1)
        ctx.lineTo(0,-len-1)
        ctx.lineTo(w*.32,-len+1)
        ctx.fill()
        ctx.restore()
      }
    })
    mesh(scene,new T.PlaneGeometry(2.2,2.2),new T.MeshBasicMaterial({map:dial,transparent:true}),tx,cy+13.4,tz+2.03)
    const bell=group(scene,tx,cy+19.3,tz)
    const bronze=batch(bell)
    bronze.shape(new T.CylinderGeometry(.04,.04,.4,8,1,true),0x3a2f27,0,-.2,0,1,1,1)
    const skirt=turned(0x8a6a2a,[[.69,-.49,.35],[.73,-.55,.62],[.75,-.509,1.46],[.61,-.36,1.09],
      [.45,-.08,.72],[.37,.35,.81],[.33,.55,.57]],14)
    bronze.shape(skirt,null,0,-1,0,1,1,1)
    bronze.shape(new T.CylinderGeometry(.28,.349,.12,12),0x8a6a2a,0,-.45,0,1,1,1)
    bronze.finish()
    // Both ends of the yoke turn up into the underside of the stone slab.
    const yoke=exposed(new T.BoxGeometry(1,.16,.16,3),0,1)
    tint(yoke,0x493b30,(x,y,z,k)=>{
      const end=Math.abs(x)>.3
      yoke.attributes.position.setXY(k,Math.sign(x)*(end?1.72-y:1.49),end?.71:y)
      return end?.4:.96+y+z
    })
    yoke.computeVertexNormals()
    b.shape(yoke,null,tx,cy+19.3,tz,1,1,1)
    // Pigeons circle the tower. Each pair of wings meets on the orbit and tapers towards the tips.
    const flock=group(scene,tx,cy+23,tz)
    const birds=batch(flock)
    for(const s of [-1,1]) {
      const wing=exposed(new T.BoxGeometry(1,1,1,2),s>0?1:0)
      tint(wing,0x4b4f55,(x,y,z,i)=>{
        const t=.5+s*x,bend=4*t*(1-t)
        const height=y*(.062-.053*t)+.128*t-.083+.084*bend
        const chord=z*(.36-.34*t-.064*bend)-.045*bend+.062*t*t
        wing.attributes.position.setXYZ(i,x*.3,height,chord)
        return 1.02-.37*t+.18*y
      })
      wing.computeVertexNormals()
      for(let k=0;k<9;k++) {
        const a=k*.7,r=5+(k%3)*1.4+s*.15
        birds.shape(wing,null,Math.cos(a)*r,0,Math.sin(a)*r,1,1,1,turn(0,1,0,-a))
      }
    }
    const wings=birds.finish()

    // Town hall, held as the garrison office.
    roof(10,cy+7.5,-27,12.4,10.4,2,0xa85e40,0xd9c8a8,masonry)
    box(0x3b3430,10,cy+3.6,-27,11.6,.15,9.6)
    roomFloor(0xa89070,10,cy,-27,11.6,9.6)
    // The jambs close the ends of the lining. The top of the timber dado stands proud of the plaster.
    const plasterFace=tint(new T.PlaneGeometry(1,1,1,2),0xe6dcc6,(x,y)=>y>0?.7:y<0?.9:1.05)
    const dado=tint(exposed(new T.BoxGeometry(1,1,1,1,2),0,1,3,5),0x7a5c40,(x,y)=>y<0?.46:y>0?1.21:1)
    for(const [,x,z,w,d,h] of extra.filter(e=>e[0]==='townhall')) {
      houseWall(masonry,0xd9c8a8,x,cy,z,w,h,d)
      const nx=w>d?0:Math.sign(10-x),nz=w>d?Math.sign(-27-z):0
      const q=turn(0,1,0,Math.atan2(nx,nz)),span=Math.max(w,d)
      plaster.shape(plasterFace,null,x+nx*.224,cy+2.3,z+nz*.224,span,2.45,1,q)
      floor.shape(dado,null,x+nx*.2226,cy+.54,z+nz*.2226,span,1.08,.04,q)
    }
    ceiling(10,cy+3.525,-27,11.6,9.6,[plaster,0xe0d8c4,0xa8a090],0x5a4632)
    doorway(10,-22,true,cy,3.525,cy+7.5,masonry,0xd9c8a8)
    doorway(16,-27,false,cy,3.525,cy+7.5,masonry,0xd9c8a8)
    const gate=panel(1,2.3)
    for(const s of [-1,1]) wallPanel(gate,0x4a3020,s>0?'gateRight':'gate',10+s*1.55,cy+1.15,-21.8,.054,0)
    wallPanel(gate,0x4a3020,'gate',16.2,cy+1.15,-28.55,.054,Math.PI/2)
    indoor(10,cy+3,-27.4,14)
    for(let k=0;k<5;k++) {
      const x=5.6+k*2.2
      if(k===2) continue
      if(k%4===0) {
        art.quad('window',x,cy+1.8,-21.788,1,1.6)
        art.quad('window',x,cy+1.8,-22.23,1,1.6,Math.PI)
        masonry.shape(sill,null,x,cy+.94,-21.7,1.3,12/7,.3)
      }
      ;(k%2?art.glow:art.quad)(k%2?'lit':'window',x,cy+5.4,-21.788,1,1.6)
      masonry.shape(sill,null,x,cy+4.5,-21.7,1.3,15/7,.3)
    }
    const balcony=exposed(new T.BoxGeometry(4,.2,1.4,1,2),5)
    tint(balcony,0xc9bda6,(x,y,z,i)=>{
      if(z>0) balcony.attributes.position.setZ(i,z+(y<0?0:.029))
      if(y===0) balcony.attributes.position.setY(i,.056)
      return y<0?.56:y>0?1.18:.96
    })
    balcony.computeVertexNormals()
    masonry.shape(balcony,null,10,cy+4.4,-21.3,1,1,1)
    const railPost=tint(new T.CylinderGeometry(.02,.026,.91,8,1,true),0x2a2a2a,(x,y,z)=>.94+y*.75+z*11)
    for(const s of [-1,1]) b.shape(railPost,null,10+s*1.9,cy+4.95,-20.6,1,1,1)
    beam(0x2a2a2a,8.1,cy+5.4,-20.6,11.9,cy+5.4,-20.6,.024)
    mount(sign(scene,'MUNICIPIO',10,cy+6.7,-21.76,3.4,.55,'#d9c8a8','#3a2e24'),.04)
    const banners=[]
    const print=texture(128,(ctx,w)=>{
      const h=ctx.canvas.height
      ctx.fillStyle='#6b2720'
      ctx.fillRect(0,0,w,h)
      ctx.fillStyle='#1d1b1a'
      ctx.fillRect(w*.38,0,w*.24,h)
      ctx.fillStyle='#d8c9a6'
      ctx.beginPath()
      ctx.ellipse(w/2,h*.3,w*.26,h*.092,0,0,Math.PI*2)
      ctx.fill()
      // Light on the nap of the cloth changes across each fold.
      for(let i=0;i<w;i++) {
        const light=Math.cos(i*13/w)
        ctx.fillStyle=light>0?'#fff2d5':'#1c0c09'
        ctx.globalAlpha=Math.abs(light)*(light>0?.065:.27)
        ctx.fillRect(i,0,1,h)
      }
    },352)
    for(const x of [6.7,13.3]) {
      const geo=new T.PlaneGeometry(1.2,3.4,7,6),p=geo.attributes.position
      let radius=0
      for(let k=0;k<p.count;k++) {
        const t=1-geo.attributes.uv.getY(k),u=p.getX(k)
        const fold=Math.sin((u+.6)*11+.74*t)
        const a=u*(.94+.04*t),h=1.66-3.32*t+.023*t*fold
        // The upper edge meets the stone. Allow room for the full sweep of the hem.
        const z=-.299*(1-t)**5+.046*t*fold
        p.setXYZ(k,a,h,z)
        radius=Math.max(radius,a*a+h*h+Math.max(.07-z,z+.34*t-.07)**2)
      }
      geo.computeVertexNormals()
      geo.boundingSphere=new T.Sphere(new T.Vector3(0,0,.07),Math.sqrt(radius)+.0001)
      const flag=mesh(scene,geo,new T.MeshLambertMaterial({map:print,side:T.DoubleSide}),x,cy+4.2,-21.5)
      banners.push({flag,rest:p.array.slice()})
    }
    // Garrison desk: drawers, a blotter, the open arrest log, loose orders, a lamp and a telephone.
    floor.box(0x6a4c34,10,cy+.47,-30.6,2.9,.94,.94)
    floor.shape(bevel(3.06,.07,1.06,.009),0x8a6644,10,cy+.975,-30.6,1,1,1)
    const drawer=bevel(.86,.56,.03,.006),pull=new T.CylinderGeometry(.015,.015,.2,6).rotateZ(Math.PI/2)
    for(let k=0;k<3;k++) {
      floor.shape(drawer,0x7a5c40,9.05+k*.95,cy+.6,-30.118,1,1,1)
      b.shape(pull,0xc9a45a,9.05+k*.95,cy+.72,-30.096,1,1,1)
    }
    art.shade('shadow',10,cy+.035,-30.1,3.8,1.3,0,-Math.PI/2)
    box(0x2f4a3c,10,cy+1.014,-30.6,1.2,.012,.7)
    b.shape(bevel(.66,.03,.46,.004),0x3a2a22,10.05,cy+1.03,-30.6,1,1,1)
    for(const x of [9.89,10.21]) art.quad('ledger',x,cy+1.048,-30.6,.3,.42,0,-Math.PI/2)
    art.quad('order',9.05,cy+1.014,-30.5,.26,.36,.25,-Math.PI/2)
    art.quad('order',8.8,cy+1.016,-30.72,.26,.36,-.4,-Math.PI/2)
    lamp(11.1,cy+1.01,-30.85)
    const phone=bevel(.24,.1,.16,.014),body=phone.attributes.position
    for(let i=0;i<body.count;i++) {
      const x=body.getX(i),y=body.getY(i),z=body.getZ(i)
      if(y>0) body.setXYZ(i,x*.81,y-.105*(z+.08),z*.72-.014)
    }
    phone.computeVertexNormals()
    // A narrow reflection along the curved Bakelite separates the receiver from the cradle.
    tint(phone,0x26272b,(x,y,z)=>y>.045?1.78+.57*z/.08:y<-.045?.3:.62)
    b.shape(phone,null,10.9,cy+1.06,-30.4,1,1,1)
    const receiver=bevel(.3,.044,.065,.013,10),grip=receiver.attributes.position
    for(let i=0;i<grip.count;i++) {
      const x=grip.getX(i),y=grip.getY(i),z=grip.getZ(i)
      const end=T.MathUtils.smoothstep(Math.abs(x),.059,.108)
      grip.setXYZ(i,x,y*(.61+.73*end)+.018-.032*end,z*(.57+.74*end)-.018)
    }
    receiver.computeVertexNormals()
    tint(receiver,0x28282a,(x,y,z,i)=>{
      const edge=Math.abs(x)>.12?.6:0
      return (.63+edge+3.7*Math.max(0,receiver.attributes.normal.getY(i))**3)*(.94+x)
    })
    b.shape(receiver,null,10.9,cy+1.13,-30.4,1,1,1)
    const ink=turned(0x23282c,[[.44,-.5,.53],[.5,-.32,1.16],[.47,.26,1.03],[.3,.38,.65],[.31,.5,1.23],[.04,.44,.24]],8)
    b.shape(ink,null,9.45,cy+1.04,-30.85,.08,.06,.08)
    const caseSide=tint(panel(1.04,1.84),0x6a7478,(x,y,z)=>y<0?.4:1.12+z*.24)
    for(let k=0;k<4;k++) wallPanel(caseSide,null,'locker',4.224,cy+.92,-30.7+k*1.08,.51,Math.PI/2)
    wallPanel(panel(1.6,1.2),0x5a422e,'map',15.776,cy+1.9,-24.2,.035,-Math.PI/2)
    wallPanel(panel(1.5,.94),0x5a422e,'board',15.776,cy+1.85,-30,.035,-Math.PI/2)
    art.quad('poster',12.4,cy+1.9,-31.774,.5,.66)
    mount(sign(scene,'ARRESTS  /  06',10,cy+2,-31.77,1.6,.9,'#e6dcc0','#5b1f1a'),.006)
    pendant(10.7,cy+3.3,-27.4,.5)
    // Flatten the top and bottom under load. Fold both sides together at the sewn ends.
    function sack(tint,k,lo,hi,full=false) {
      const bag=new T.CylinderGeometry(1,1,1,10,6,true)
      const p=bag.attributes.position,colors=[]
      for(let i=0;i<p.count;i++) {
        const u=p.getY(i),v=-p.getX(i),w=p.getZ(i),end=Math.abs(u)>.4
        const fold=Math.sin(5*k+9*u+4*w),press=Math.sin(3*k-4*u)
        const shoulder=Math.abs(u)>.25
        const x=end?u+.013*fold:u*(shoulder?1.21:1.33)+.02*w*press
        const side=Math.sign(w)*Math.abs(w)**(full?.52:.69)
        const z=.5*side*(end?.81+.085*fold:1+.04*fold-(shoulder?.073:0))
        const face=Math.sign(v)*Math.min(1,Math.abs(v)**.64*(full?1.25:1.07))
        // Flour packs into the corners. A full sack rests on most of the bag below.
        const taper=full?.025:.19+.085*fold
        const y=end?(full?.08:.22)*fold+.14*press-.07:face*(1-(shoulder?taper:0))
        p.setXYZ(i,x,(lo+hi+y*(hi-lo))*.5,z)
        const shade=end?.67:v<-.87?.31:v<-.2?.74:v>.86?1.68:1.38
        const wear=(shoulder?1.08:1)+.12*press+.14*fold+(Math.abs(v)<.1?.14*Math.cos(9*w+36*u):0)
        new T.Color(tint).multiplyScalar(shade*wear).toArray(colors,i*3)
      }
      bag.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      bag.computeVertexNormals()
      return bag
    }
    for(const [x,z] of [[8,-19],[3.5,-2.6]]) for(let k=0;k<6;k++) {
      const top=k>2,tint=[0x9a8a62,0x877850,0xa69668][k*5%7%3]
      const bag=sack(tint,k,top?.47:z===-19?0:.02,top?1:.49)
      plaster.shape(bag,null,x+(k%3-1)*(top?.92:.98),cy,z,top?1:1.06,1,.88)
    }
    const plinth=exposed(new T.BoxGeometry(2.4,.8,2.4,1,2),3)
    tint(plinth,0xbfb5a3,(x,y,z,i)=>{
      if(y===0) plinth.attributes.position.setY(i,.34)
      if(y>0) plinth.attributes.position.setXYZ(i,x*.95,y,z*.95)
      return y<0?.54:y>0?1.16:1
    })
    plinth.computeVertexNormals()
    masonry.shape(plinth,null,0,cy+.4,-11,1,1,1)
    const obelisk=exposed(new T.BoxGeometry(1,3.2,1),2,3)
    tint(obelisk,0xd8ccb2,(x,y,z,k)=>{
      if(y>0) obelisk.attributes.position.setXYZ(k,x*.82,y,z*.82)
      return y>0?1.08:.55
    })
    obelisk.computeVertexNormals()
    masonry.shape(obelisk,null,0,cy+2,-11,1,1,1)
    masonry.shape(spire,0xd8ccb2,0,cy+3.6,-11,.82,1.2,.82)
    // The lip turns down into the shaded well. The two uprights bear on the rim.
    const curb=flat(turned(0xa59d8f,[[1,-.5,.56],[1,.46,.99],[.967,.5,1.2],[.73,.5,1],[.7,-.4,.14],[.001,-.45,.09]],18))
    masonry.shape(curb,null,-10,cy+.5,-8,1,1,1)
    const support=tint(new T.CylinderGeometry(.055,.061,1.6,8,1,true),0x5b4836,(x,y,z)=>.86+y*.23+z*2)
    for(const s of [-1,1]) b.shape(support,null,-10+s*.9,cy+1.8,-8,1,1,1)
    beam(0x5b4836,-10.97,cy+2.6,-8,-9.03,cy+2.6,-8,.066)

    // Mill on the east bank. The wheel turns in the stream.
    for(const [,x,z,w,d,h] of extra.filter(e=>e[0]==='mill')) houseWall(masonry,0xbfb3a0,x,cy,z,w,h,d)
    roof(37.9,cy+7,-23,10.8,10.8,2.4,0x8a5a44,0xbfb3a0,masonry)
    box(0x3b3430,37.9,cy+3.6,-23,9.35,.12,9.55)
    const paving=exposed(new T.BoxGeometry(9.35,.03,9.55,2,1,2),0,1,3,4,5)
    tint(paving,0xb8b0a0,(x,y,z)=>1.08-(Math.abs(x)+Math.abs(z))*.05)
    street.shape(paving,null,37.9,cy+.015,-23,1,1,1)
    ceiling(37.9,cy+3.54,-23,9.35,9.55,[floor,0x6f5c46,0x4a3c2e],0x4a3a2c)
    doorway(38,-18,true,cy,3.54,cy+7,masonry,0xbfb3a0,.45)
    doorway(33,-21,false,cy,3.54,cy+7,masonry,0xbfb3a0,.45)
    wallPanel(gate,0x4a3020,'gate',39.55,cy+1.15,-17.775,.054,0)
    wallPanel(gate,0x4a3020,'gate',32.775,cy+1.15,-22.55,.054,-Math.PI/2)
    // A pair of dressed stones. The lower face of each is concealed by its bed.
    function millstone(color,r,h,y) {
      const disc=exposed(new T.CylinderGeometry(r,r,h,28,2),2)
      tint(disc,color,(x,v,z,k)=>{
        const worn=Math.sin(13*x+9*z)
        if(v===0) disc.attributes.position.setY(k,h/2-.024+.005*worn)
        if(v>0) disc.attributes.position.setXYZ(k,x*.976,v,z*.976)
        return v>0?1.86:(v<0?.72:1.45)+.14*worn
      })
      disc.computeVertexNormals()
      granite.shape(disc,null,35.5,cy+y,-23.5,1,1,1)
    }
    millstone(0xe5d4bd,1,.88,.44)
    millstone(0xffebcd,.9,.15,.955)
    for(let k=0;k<5;k++) {
      const bag=sack(0xb7a176,k,k>2?.59:.03,k>2?1.2:.61,true)
      b.shape(bag,null,42.1,cy,-19+(k%3)*-.7,.7,1,.6)
    }
    const grille=group(scene,39.5,cy,-25.6)
    const bars=batch(grille)
    // The tops of the bars end inside the rail. The lower ends show when it rises.
    const iron=exposed(new T.CylinderGeometry(.026,.026,2.35,8),1)
    tint(iron,0x353331,(x,y,z)=>.88+y*.17+z*9-x*3)
    for(let k=0;k<8;k++) bars.shape(iron,null,-1.47+k*.42,1.2,0,1,1,1)
    const crossbar=tint(new T.BoxGeometry(),0x353331,(x,y,z)=>.94+.55*y+.18*z)
    for(const y of [.1,.88,2.35]) bars.shape(crossbar,null,0,y,0,3,.06,.06)
    // Turn the lock on the rail so the shackle passes on either side of it.
    const lock=tint(bevel(.165,.15,.074,.014),0xb98a3c,(x,y,z)=>.88+y*3+z*5-x*2)
    const loop=new T.TorusGeometry(.062,.011,6,12,Math.PI)
    tint(loop,0xb3b6b2,(x,y,z,k)=>{
      if(y>.001) loop.attributes.position.setY(k,y+.065)
      return .87+x*3+y*6+z*5
    })
    const angle=turn(0,1,0,1.06)
    bars.shape(lock,null,1.24,.76,0,1,1,1,angle)
    bars.shape(loop,null,1.24,.83,0,1,1,1,angle)
    bars.finish()
    const stile=tint(exposed(new T.BoxGeometry(),2,3),0x353331,(x,y,z)=>.96+y*.48+z*.25)
    for(const s of [-1,1]) {
      for(let k=0;k<5;k++) b.shape(stile,null,39.5+s*1.5,cy+1.2,-27.5+k*.42,.045,2.35,.045)
      for(const y of [.1,.88,2.35]) b.shape(crossbar,null,39.5+s*1.5,cy+y,-26.6,.06,.06,2)
    }
    floor.shape(bevel(2,.09,.5,.012),oak,39.5,cy+.405,-26.95,1,1,1)
    const foot=tint(exposed(new T.BoxGeometry(),2,3),0x443023,(x,y,z)=>.79+y*.32+z*.29)
    for(const side of [-1,1]) b.shape(foot,null,39.5+side*.85,cy+.18,-26.95,.12,.36,.49)
    const aurel=field.Aurel
    aurel.position.set(39.5,cy,-26.87)
    aurel.rotation.y=Math.PI
    scene.add(aurel)
    pendant(39.2,cy+3.31,-24,.5)
    sign(scene,'MULINO',37.9,cy+5.5,-17.75,2.2,.5,'#bfb3a0','#3a2e24')
    const wheel=group(scene,31,cy+.6,-24.6)
    const paddles=batch(wheel)
    // The grain runs across each paddle, along each spoke and round the two rims.
    function grain(part,at) {
      const p=part.attributes.position,coords=[]
      for(let i=0;i<p.count;i++) coords.push(...at(p.getX(i),p.getY(i),p.getZ(i),i))
      part.setAttribute('grain',new T.Float32BufferAttribute(coords,2))
    }
    const blade=tint(bevel(1.4,.6,.08,.012),0x695e4e,(x,y)=>Math.abs(x)>.69?2.37:3.72-y*2.45)
    const spoke=exposed(new T.BoxGeometry(.127,1.04,.064),2,3)
    tint(spoke,0x584d41,(x,y,z,k)=>{
      spoke.attributes.position.setXYZ(k,x*(1-y*.36),y,z*(1+y*.25))
      return 3.28+.79*y+8*z
    })
    spoke.computeVertexNormals()
    for(let k=0;k<12;k++) {
      const a=k*Math.PI/6,s=Math.sin(a),c=Math.cos(a),rot=turn(1,0,0,Math.PI/2-a)
      grain(blade,(x,y,z)=>[x*.68+z*.52+k*.39,plankRow(k)+y*.17+z*.26])
      grain(spoke,(x,y,z)=>[y*.84+k*.26,plankRow(k)+(x+z)*.54])
      paddles.shape(blade,null,0,s*1.4,c*1.4,1,1,1,rot)
      paddles.shape(spoke,null,0,s*.6,c*.6,1,1,1,rot)
    }
    const hoop=flat(turned(0x51483c,[[1.535,-.045,2.7],[1.665,-.045,3.94],[1.665,.045,3.94],[1.535,.045,2.7],[1.535,-.045,2.7]],32))
    grain(hoop,(x,y,z,i)=>[hoop.attributes.uv.getX(i)*8,plankRow(3)+(Math.hypot(x,z)-1.6+y)*.55])
    hoop.rotateZ(Math.PI/2)
    for(const x of [-.65,.65]) paddles.shape(hoop,null,x,0,0,1,1,1)
    const timber=skin(paddles,'planks',{relief:.46,polish:[.029,.45,0]}).geometry
    timber.setAttribute('uv',timber.attributes.grain).deleteAttribute('grain')
    // The shaft covers the inner ends of the spokes and finishes inside the wall.
    const axle=exposed(new T.CylinderGeometry(.12,.12,2.09,12),1).translate(0,-.045,0)
    tint(axle,0x48382e,(x,y,z)=>.93+x*2.2-y*.14)
    b.shape(axle,null,32,cy+.6,-24.6,1,1,1,turn(0,0,1,-Math.PI/2))

    // Vineyard rows and olive trees.
    const stake=exposed(new T.CylinderGeometry(.037,.043,1.3,7),2)
    tint(stake,0x75614a,(x,y,z,i)=>stake.attributes.normal.getY(i)>0?1.28:.88+y*.46+z*4-x*2)
    const trellisWire=tint(new T.BoxGeometry(),0x373836,(x,y)=>.86+.68*y)
    for(const [,x,z,w] of extra.filter(e=>e[0]==='vines')) {
      for(let k=0;k<=w;k+=1.5) b.shape(stake,null,x-w/2+k,cy+.65,z,1,1,1)
      b.shape(trellisWire,null,x,cy+1.1,z,w,.02,.02)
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
    mount(sign(scene,'HALT  /  CHECKPOINT 3',5,2.4,57.4,2.8,.6,'#5b1f1a','#f2e6c8'),.098,true).rotation.y=Math.PI
    const postTube=tint(exposed(new T.CylinderGeometry(.06,.06,2.8,8),2),0x2a2a2a,(x,y,z)=>.8+y*.26-z*5)
    for(const x of [1.9,8.1]) b.shape(postTube,null,x,1.4,57.5,1,1,1)
    const barTube=tint(new T.CylinderGeometry(.045,.045,6.2,8,1,true),0x2a2a2a,(x,y,z)=>.91-z*8+x*5)
    b.shape(barTube,null,5,2.74,57.5,1,1,1,turn(0,0,1,-Math.PI/2))
    // The five bands share one round section. Only the free end needs a cap.
    const tilt=turn(0,0,1,-Math.atan2(.6,.66))
    for(let k=0;k<5;k++) {
      const band=k===4?exposed(new T.CylinderGeometry(1,1,1,8),2):new T.CylinderGeometry(1,1,1,8,1,true)
      tint(band,k%2?0xe8e2d0:0xb8352a,(x,y,z,i)=>{
        if(!k && y<0) band.attributes.position.setXYZ(i,x*.93,-.66,z*.93)
        return .91-z*.19-x*.16+k*.018
      })
      b.shape(band,null,2.3+k*.6,1.43+k*.66,57.5,.06,Math.hypot(.6,.66),.06,tilt)
    }
    const search=group(scene,-2,7.2,66)
    mesh(search,new T.CylinderGeometry(.2,3.6,26,32,1,true).translate(0,-13,0),shaft(0xfff2c8,.22)).rotation.x=-1.2
    // Compress each roll at the ground and ease the shoulders into the cut ends.
    const bales=[]
    for(const [x,z] of [[36,56],[37,59.5],[45,64]]) {
      art.shade('shadow',x,.008,z,2.6,2.8,0,-Math.PI/2)
      const roll=new T.CylinderGeometry(.795,.795,1.57,18,3).rotateX(Math.PI/2)
      const p=roll.attributes.position
      for(let i=0;i<p.count;i++) {
        const a=p.getX(i),b=p.getY(i),c=p.getZ(i),rim=Math.abs(c)>.7
        const wobble=Math.sin(x+11*a+7*b+c*4),radius=(rim?.97:1)+.012*wobble
        p.setXYZ(i,a*radius,Math.max(-.703,b*.91*radius-.021),Math.sign(c)*(rim?.785:.69)+.01*wobble)
      }
      roll.computeVertexNormals()
      const face=roll.toNonIndexed(),{uv,normal,position}=face.attributes
      for(let i=0;i<uv.count;i+=3) {
        const cut=Math.abs(normal.getZ(i))>.5
        const [u0,v0,u1,v1]=labels.where[cut?'haycut':'hay']
        // Three repeats around the circumference. Use one interval for the whole triangle.
        const tile=Math.floor(uv.getX(i)+uv.getX(i+1)+uv.getX(i+2))
        for(let j=i;j<i+3;j++) {
          const u=cut?.5+position.getX(j)*.61:uv.getX(j)*3-tile
          const v=cut?.5+position.getY(j)*.65:.5+position.getZ(j)*.62
          uv.setXY(j,u0+(u1-u0)*u,v0+(v1-v0)*v)
        }
      }
      bales.push(face.translate(x,.7,z))
    }
    for(let k=0;k<8;k++) {
      const a=k*Math.PI/4
      box(0xff6a2a,41+Math.sin(a)*4.5,.02,62+Math.cos(a)*4.5,.8,.03,.8)
    }
    beam(0x9a9a9a,47.6,0,50.5,47.6,5,50.5,.05)
    const sock=group(scene,47.6,4.9,50.5)
    const tube=batch(sock)
    const fabric=new T.CylinderGeometry(.15,.3,1.8,12,5,true,Math.PI/2).rotateZ(Math.PI/2).translate(-.9,0,0)
    const sleeve=fabric.attributes.position,orange=[],bend=7.7
    for(let i=0;i<sleeve.count;i++) {
      const x=sleeve.getX(i),y=sleeve.getY(i),z=sleeve.getZ(i),t=-x/1.8
      const fold=Math.sin(3*Math.atan2(y,z)+9*t)*t
      // Turn each cross section with the curve so the fabric keeps its length as it droops.
      const a=x/bend,r=bend+y*(1+.21*fold)
      sleeve.setXYZ(i,r*Math.sin(a)+.018*fold,r*Math.cos(a)-bend,z*(1+.16*fold)+.06*t*Math.sin(7*t))
      new T.Color(0xff6a2a).multiplyScalar(1.06+y+.44*fold-.34*t**6).toArray(orange,i*3)
    }
    fabric.computeVertexNormals()
    fabric.setAttribute('color',new T.Float32BufferAttribute(orange,3))
    tube.shape(fabric,null,0,0,0,1,1,1)
    // The mouth remains the widest point through the full swing.
    tube.finish().geometry.boundingSphere=new T.Sphere(new T.Vector3(-.9,0,0),Math.hypot(.9,.3))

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
        const sunlit=T.MathUtils.clamp(.42+wave*.53+.11*Math.sin(11*z+5*x+k),0,1)
        tint.set(0x899e92).lerp(dry,sunlit).multiplyScalar(.83+.18*Math.cos(out*3)).toArray(fields,i*3)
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
    const turfLook={flat:true,stain:[.46,.28,.32,.19],polish:[.013,.18,0]}
    const slopes=hills.finish(grassMap,3.4,turfLook),plumb=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0))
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

    terrain.finish(grassMap,3.4,turfLook)
    street.finish(cobbleMap,2.5,{stain:[.32,.18,.19,.23],polish:[.028,.47,0]})
    skin(plaster,'plaster',{stain:[.32,.14,.16,.26]})
    // Along the ridge and up the slope, independent of the pitch or the direction of the roof.
    const roofMesh=tiles.finish(tileMap,3.52,{flat:true,stain:[.3,.16,.12,.3],polish:[.015,.3,0]})
    const {position,normal,uv}=roofMesh.geometry.attributes
    for(let k=0;k<uv.count;k++) {
      const nx=normal.getX(k),nz=normal.getZ(k),slope=Math.hypot(nx,nz)
      if(slope>.1) uv.setXY(k,(Math.abs(nx)>.5*slope?position.getZ(k):position.getX(k))/3.52,position.getY(k)/(4.16*slope))
    }
    // Follow the stone courses round the apse and the well. Both ends of the curb use the same joint.
    const courses=skin(masonry,'masonry').geometry.attributes
    for(let i=0;i<courses.position.count;i++) {
      if(Math.abs(courses.normal.getY(i))>.6) continue
      const x=courses.position.getX(i),z=courses.position.getZ(i)
      if(z<=-34 && Math.abs(x+8)<=4) courses.uv.setX(i,2*Math.atan2(x+8,-z-34))
      if(Math.abs(x+10)<=1.01 && Math.abs(z+8)<=1.01) {
        let a=Math.atan2(x+10,z+8)
        if(a<0 || a===0 && courses.normal.getX(i)*courses.normal.getZ(i)<0) a+=2*Math.PI
        courses.uv.setX(i,3*a/(2*Math.PI))
      }
    }
    const wood=skin(floor,'planks').geometry.attributes
    // Each footbridge plank takes its grain from one board between the joints.
    for(let i=0;i<wood.position.count;i++) {
      const x=wood.position.getX(i),z=wood.position.getZ(i)
      if(Math.abs(x-31)>1.71 || Math.abs(z+21)>1.04) continue
      const row=Math.round((z+21.9)/.3)
      const y=wood.position.getY(i)-TOP+.021,across=z+21.9-row*.3
      wood.uv.setXY(i,x/1.2+row*.39+across*.36,plankRow(row)-.36*across+.26*y)
    }
    const printed=art.finish()[0]
    printed.geometry=mergeGeometries([printed.geometry,...bales])

    return (s,t)=>{
      waterMap.offset.y=t*.25
      still.offset.set(Math.sin(t*.4)*.06,t*.05)
      threads.offset.y=t*.9
      sheet.offset.y=t*.9
      fall.material.opacity=.85+Math.sin(t*7)*.05
      spray.scale.set(1+Math.sin(t*9)*.06,1+Math.sin(t*5)*.035,1+Math.cos(t*9)*.06)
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
          const loose=Math.floor(k/6)%3*.5
          if(loose) p.setZ(k,rest[k*3+2]+Math.sin(t*3.2+rest[k*3]*2.1)*.12*loose)
        }
        p.needsUpdate=true
      }
      for(const {flag,rest} of banners) {
        const {position:p,uv}=flag.geometry.attributes
        for(let k=0;k<p.count;k++) {
          const y=rest[k*3+1],drop=1-uv.getY(k)
          p.setZ(k,rest[k*3+2]+(1+Math.sin(t*2.4-y*1.4))*.17*drop)
        }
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
        heli.rotation.set(-.12*(1-f),.35*(1-ease),.04*Math.sin(t)*(1-f))
        under.material.opacity=ease**6
        rotor.rotation.y=t*33
        fan.rotation.x=t*49
      }
    }
  }
}
