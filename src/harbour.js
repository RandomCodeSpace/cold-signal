// Chapter 3. Port Ansel at night in heavy rain. The freighter Corvane lies along the north quay.
import { surfaces } from './surfaces.js'

const DECK=3.2, SLIP=-2.4, SEA=-2.8

function ground(x,z) {
  if(x>=28 && z>=39.3 && z<=50.7) return Math.max(SLIP,(x-28)*SLIP/6)
  if(x>=-11.5 && x<=43.5 && z>=-37.6 && z<=-27.4) return DECK
  if(z>-27.4 && z<-25.4) {
    if((x>=9.5 && x<=11.5) || (x>=29.5 && x<=31.5)) return DECK
    if(z>-26.9 && x>=1 && x<9.5) return DECK*(x-1)/8.5
    if(z>-26.9 && x>31.5 && x<=40.5) return DECK*(40.5-x)/9
  }
  return 0
}

const extra=[]
const solid=(kind,x,z,w,d,h)=>extra.push([kind,x,z,w,d,h])
// Straight wall between two points on one axis, leaving [from,to] openings along it.
function wall(kind,x0,z0,x1,z1,h,gaps=[],t=.3) {
  const alongX=z0===z1
  let start=alongX?x0:z0
  for(const [from,to] of [...gaps,[alongX?x1:z1,0]]) {
    const len=from-start, mid=(start+from)/2
    if(len>0) alongX?solid(kind,mid,z0,len,t,h):solid(kind,x0,mid,t,len,h)
    start=to
  }
}

// Freighter hull, bulwarks and the two gangways.
wall('hull',-12,-27.2,44,-27.2,4.3,[[9.5,11.5],[29.5,31.5]])
solid('hull',16,-37.8,56,.3,4.3)
solid('hull',-11.8,-32.5,.4,11,4.3)
solid('hull',43.7,-32.5,.4,11,4.3)
solid('rail',7.25,-25.2,8.5,.2,1.1)
solid('rail',11.65,-26.35,.3,2.1,1.1)
solid('rail',34.25,-25.2,9.5,.2,1.1)
solid('rail',29.35,-26.35,.3,2.1,1.1)
// Deckhouse with the chart room on the main deck.
wall('steel',-11,-36.45,-3,-36.45,3)
wall('steel',-11,-29.4,-3,-29.4,3,[[-8,-6]])
wall('steel',-10.85,-36.6,-10.85,-29.4,3)
wall('steel',-3.15,-36.6,-3.15,-29.4,3,[[-34,-32]])
solid('chart',-7.5,-35.6,3,1,1)
solid('console',-10.2,-32.5,.8,2.4,1.1)
solid('hatch',6,-32.5,8,6,1.3)
solid('hatch',20,-32.5,8,6,1.3)
solid('mast',13,-32.5,.7,.7,9)
solid('mast',27,-32.5,.7,.7,9)
solid('cargo',33,-35.5,6.1,2.44,2.6)
solid('cargo',33,-29.5,6.1,2.44,5.2)
solid('winch',40,-32.5,2,3,1.2)
// Quay: crane legs, container yard, cold store and the lighthouse.
for(const x of [17.5,22.5]) for(const z of [-24,-14.5]) solid('crane',x,z,1,1,14)
solid('cargo',34,-21.5,6.1,2.44,2.6)
solid('cargo',34,-18,6.1,2.44,5.2)
solid('cargo',41,-19,2.44,6.1,2.6)
solid('cargo',27,-17,2.44,6.1,5.2)
solid('store',35,0,14,12,7.5)
solid('lighthouse',-25,-32,3.6,3.6,18)
solid('booth',6.6,-9.6,1.6,1.8,2.6)
// Mooring bollards. They keep the walkways to both gangways open. The east row leaves room for the patrol.
for(const x of [-30,-22.5,-15,-7.5,.5,15,22.5,28,42.2]) solid('bollard',x,-26.6,.45,.45,.7)
for(let z=-24;z<66;z+=8) if(z<38 || z>52) solid('bollard',43.8,z,.45,.45,.7)
// Two stacks of fish crates in the net shed.
solid('fish',19.69,47.2,2.38,.8,1.2)
// Customs house with the camera room in its north-west corner.
wall('brick',-22,-6,-10,-6,7.2,[[-14,-12]],.4)
wall('brick',-22,6,-10,6,7.2,[[-20,-18]],.4)
wall('brick',-22,-6,-22,6,7.2,[],.4)
wall('brick',-10,-6,-10,6,7.2,[[1,3]],.4)
wall('partition',-22,-1,-16,-1,3.8,[[-20.4,-18.6]],.25)
wall('partition',-16,-6,-16,-1,3.8,[],.25)
solid('rack',-21.4,-3.5,.7,2.4,2.2)
solid('counter',-13,2,4,.8,1.05)
// Fish hall columns and stalls.
for(const x of [4,10,16,22]) for(const z of [3.5,16.5]) solid('column',x,z,.45,.45,4.3)
for(const x of [7,13,19]) for(const z of [8,12.5]) solid('stall',x,z,4,1.4,.95)
// West warehouses. W1 is open at both ends and on its east side.
wall('brick',-30,14,-20,14,6,[[-27,-24]],.4)
wall('brick',-30,30,-20,30,6,[[-27,-24]],.4)
wall('brick',-30,14,-30,30,6,[],.4)
wall('brick',-20,14,-20,30,6,[[20,22.4]],.4)
solid('warehouse',-25,39.5,10,11,6)
// Net shed at the head of the slip and the slip walls below the timber dock.
wall('plank',18,43.9,26,43.9,3)
wall('plank',18,48.1,26,48.1,3)
wall('plank',18.15,43.75,18.15,48.25,3)
solid('quay',36,39.6,16,.6,3.8)
solid('quay',36,50.4,16,.6,3.8)
solid('cradle',2,44,5.2,11,4.5)

export const harbour={
  surfaces:['planks','steel','asphalt','plaster'],
  name:'Silent Harbour', id:3,
  spawn:{x:41,z:45,yaw:-Math.PI/2,pitch:.05}, east:44, south:66,
  pickups:[[36.6,46.45,'medkit'],[15,42,'K9'],[17,17,'ammo'],[-8,-10,'grenade'],[5,-28.4,'medkit'],[-22,25,'ammo']],
  time:'01:40', title:'Below the waterline',
  story:'The strike order reached Blackwing in the cargo papers of a freighter. A fishing boat has dropped you beneath the docks at Port Ansel. Board the Corvane and find out who signed for the shipment.',
  briefing:'Climb the slip to the net shed and find Mara\'s radio. The cameras run from the customs house. Go through the building or round the west end of the fence. Board the Corvane by the main gangway or the bow ladder past the container yard. The manifest is in the chart room under the bridge. Then use the lighthouse to signal the village and leave by the coast road.',
  transmission:'Mara • The manifest is aboard the Corvane. Whoever signed for that cargo passed on the order.',
  radio:'CH 16 / MARA',
  messages:['Mara on channel 16','Harbour cameras dark','Manifest copied: consignee A. Dane, Orsa','Lamp signal sent to Orsa'],
  objectives:[
    {x:22,z:45.55,name:'Find Mara\'s radio',action:'Tune in'},
    {x:-20.2,z:-3.5,name:'Cut harbour cameras',action:'Pull fuses'},
    {x:-7.5,z:-34.3,name:'Steal the manifest',action:'Copy manifest'},
    {x:-25,z:-29.6,name:'Signal the village',action:'Flash the lamp'},
    {x:-25,z:61,name:'Reach the coast road',action:'Extract'}
  ],
  cameras:[
    {x:6,z:-13.4,yaw:Math.PI},{x:-8,z:-25.6,yaw:Math.PI/2},
    {x:24.5,z:18.5,yaw:-2.3},{x:43.5,z:-13,yaw:-2.7}
  ],
  cabins:[[-4,-20,7,5,3.4],[8,32,7,5,3.4]],
  fences:[[-25,-12,6,.25],[-22,-9.1,.25,5.8],[-10,-9.1,.25,5.8],[-5,-12,10,.25],[22,-12,34,.25],[42.5,-12,3,.25],
    [-27,56,8,.25],[2,56,38,.25]],
  barriers:[[1.5,-9.5,2.6,1],[3.8,-14.5,2.6,1],[-21.5,58.5,3,1],[-18.5,54.2,3,1]],
  crates:[[6,-15,2.5],[7.6,-15,1.3],[-14,-16,1.3],[26,-23.5,2.5],[11,5,1.3],[17,15.2,1.3],[-24,19,2.6],
    [-24,25,1.3],[14,40,1.3],[15.6,40,2.6],[-6,48,1.3],[28.5,-35.8,1.3],[28.5,-29.2,2.5]],
  rocks:[[-19,-36.5,4,2.5,1.5],[30,60,6,4,2.2],[38,58,5,5,2.6],[26,64,4,3,1.5]],
  towers:[[-29,8],[-3,52]],
  trucks:[[8,-19,1],[-11,61,1]],
  hangars:[],
  lamps:[[-6,-25.9],[14,-25.9],[27,-25.9],[-27,-26],[1.5,-11],[-9,7.5],[2,19],[24,19],[-17,32],[12,37],[27,38],[-19,55]],
  extra,
  roofs:[[-7,-33,8.6,7.8,6.2,6.6],[-16,0,12.4,12.4,3.8,7.6],[13,10,21,15,4.3,4.8],[-25,22,10.4,16.4,5.6,6.4],
    [22,46,8.6,5,3,3.3],[39,45,10,11.4,-.25,.1]],
  routes:[
    [[.5,-28.3],[11.5,-28.3],[11.5,-36.7],[.5,-36.7]],
    [[-2,-31.5],[-2,-36.5],[-2,-28.5]],
    [[-9,-28.3],[0,-28.3]],
    [[25.5,-36.7],[14.5,-36.7],[14.5,-28.3],[25.5,-28.3]],
    [[37.5,-32.5],[42.5,-28.3],[42.5,-36.7]],
    [[10.5,-26.2],[10.5,-30]],
    [[.5,-24.3],[12,-24.3],[12,-21.5],[.5,-21.5]],
    [[15,-16],[24.4,-16],[24.4,-22.2],[15,-22.2]],
    [[30,-23.5],[43,-23.5],[43,-14.5],[38,-14.5]],
    [[-28,-27.5],[-14,-27.5],[-14,-22],[-28,-22]],
    [[-22,-29],[-29.5,-29],[-29.5,-36],[-22.5,-36]],
    [[-20,-14],[-12,-14],[-12,-9],[-20,-9]],
    [[-14,-4],[-14,4],[-19,4],[-19,1.5]],
    [[3,3],[23,3],[23,17],[3,17]],
    [[4,10.25],[22,10.25]],
    [[26,-9],[43,-9],[43,8],[26,8]],
    [[0,20],[20,20],[20,24],[0,24]],
    [[-28,16],[-28,28],[-22,28],[-22,16]],
    [[-18,12],[-18,46],[-16,46],[-16,12]],
    [[-6,37],[10,37],[10,52],[-6,52]],
    [[-22.5,52.5],[-14,52.5]],
    [[-28,58],[-4,58],[-4,64.5],[-28,64.5]],
    [[14,30],[24,30],[24,38],[14,38]],
    [[30,24],[43,24],[43,34],[30,34]]
  ],
  ground,
  skipTerrain:true,
  drawMap(c) {
    c.fillStyle='#14394c'
    c.fillRect(-45,-60,110,22)
    c.fillRect(44,-60,30,140)
    c.fillRect(44,39,4,12)
    c.fillStyle='#33505c'
    c.fillRect(-12,-38,56,11)
    c.fillRect(1,-26.9,10.5,1.5)
    c.fillRect(29.5,-26.9,11,1.5)
    c.fillStyle='#3c5864'
    c.fillRect(3,3,20,14)
    c.fillRect(-22,-6,12,12)
    c.fillStyle='#2b404b'
    c.fillRect(28,39.3,16,11.4)
    c.fillRect(-45,57,110,8)
  },
  build({scene,T,shaft,surface,b,metal,glass,cement,glow,group,mesh,sign,batch,texture,lights,omitFaces}) {
    let seed=7331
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
    const drum=new T.CylinderGeometry(.5,.5,1,14)
    const bow=flat(new T.CylinderGeometry(1,1,1,3))
    const spire=flat(new T.ConeGeometry(Math.SQRT1_2,1,4).rotateY(Math.PI/4).translate(0,.5,0))

    const brickMap=tile(256,(ctx,n)=>{
      ctx.fillStyle='#c9c1ba'
      ctx.fillRect(0,0,n,n)
      for(let row=0;row<16;row++) for(let i=-1;i<5;i++) {
        const v=150+rng()*70|0
        ctx.fillStyle='rgb('+v+','+(v*.82|0)+','+(v*.74|0)+')'
        ctx.fillRect(i*64+(row%2)*32+2,row*16+2,60,13)
      }
    })
    const {skin,paint,atlas,decals}=surfaces(texture,7331)
    // Doors, windows, papers and instrument faces share one texture.
    const art=decals(scene,atlas(1024,[
      ['hatch',128,256,paint.hatch()],
      ['tower',128,256,paint.door({base:[58,84,88],brass:[160,160,150]})],
      ['door',128,256,paint.door({base:[96,66,46],glass:true})],
      ['fuses',192,256,paint.fuses({label:'CCTV  FEED'})],
      ['net',320,448,paint.net({mesh:17})],
      ['locker',128,224,paint.locker({base:[112,126,122]})],
      ['window',128,192,paint.window({frame:[199,183,156]})],
      ['lit',128,192,paint.window({frame:[199,183,156],lit:true})],
      ['chart',256,192,paint.chart({title:'PORT ANSEL'})],
      ['board',256,160,paint.board({head:'WATCH'})],
      ['gauges',256,128,paint.panel({dials:4})],
      ['scope',128,128,paint.screen({head:'D/F  16',mode:'trace'})],
      ['manifest',96,128,paint.sheet({head:'MANIFEST',stamp:'CLEARED'})],
      ['log',96,128,paint.sheet({ruled:true,rows:14})],
      ['port',128,96,paint.window({frame:[190,196,194],cols:1,rows:1,sky:['#0c1418','#2b3d47','#16242b','#070b0e']})],
      ['crate',256,160,paint.stencil({base:[46,104,146],lines:['ANSEL','FISH'],boards:4})],
      ['grille',128,96,paint.grille()],
      ['pool',128,128,paint.soft({colour:[255,186,112],alpha:.55})],
      ['shadow',64,64,paint.soft({alpha:.62})],
      ['fascia',256,96,paint.panel({dials:5,face:[57,66,74]})],
      ['books',256,64,paint.spines()],
      ['tiles',320,192,(ctx,w,h)=>{
        ctx.fillStyle='#3a2824'
        ctx.fillRect(0,0,w,h)
        const pitch=w/23,step=h/13
        for(let row=12;row>=0;row--) for(let i=-1;i<24;i++) {
          const x=(i+(row%2)*.5)*pitch,y=row*step
          const v=117+14*Math.sin(i*7.1+row*5.3)+8*Math.cos(i*2.7+row*8.3)
          ctx.fillStyle='rgb('+v+','+(v*.65|0)+','+(v*.51|0)+')'
          ctx.beginPath()
          ctx.moveTo(x,y)
          ctx.lineTo(x+pitch-1,y)
          ctx.lineTo(x+pitch-1,y+step)
          ctx.quadraticCurveTo(x+pitch/2,y+step+6,x,y+step)
          ctx.fill()
          ctx.fillStyle='#251d1659'
          ctx.fillRect(x,y,pitch-1,5)
        }
      }],
      ['vignette',128,128,paint.soft({shape:'frame',alpha:.42})]
    ]))
    const brick=batch(scene), wood=batch(scene), plate=batch(scene), wet=batch(scene), lime=batch(scene)
    const cone=new T.ConeGeometry(.5,1,10,1,true)
    const {box,beam}=b
    // Hanging lamp below a beam at height y.
    function pendant(x,y,z,drop) {
      beam(0x1c2226,x,y,z,x,y-drop,z,.015)
      b.shape(cone,0x2f4a55,x,y-drop,z,.7,.3,.7)
      glass.box(0xffe6b8,x,y-drop-.08,z,.12,.12,.12)
      glow(scene,x,y-drop-.12,z,0xffd59a,1.6).material.opacity=.6
    }

    // Sea, quay slabs and wet patches.
    const ripple=tile(128,(ctx,n)=>{
      ctx.fillStyle='#808080'
      ctx.fillRect(0,0,n,n)
      for(let i=0;i<900;i++) {
        ctx.fillStyle=i%2?'#ffffff22':'#00000026'
        ctx.beginPath()
        ctx.ellipse(rng()*n,rng()*n,1+rng()*5,.6+rng()*1.4,0,0,Math.PI*2)
        ctx.fill()
      }
    })
    ripple.repeat.set(90,90)
    // The sea and the wet quay share one shader. Its puddles are the calm patches of the sea.
    const water=surface(ripple,true,{stain:[.2,.1,.1,0],polish:[.03,.86,0],wet:harbour.lamps.length})
    water.color.set(0x3f7f95)
    water.fog=false // The haze would make a pale edge at the horizon.
    const plain=new T.PlaneGeometry(700,700).rotateX(-Math.PI/2).translate(60,SEA,-60)
    plain.setAttribute('color',new T.BufferAttribute(new Float32Array(12).fill(1),3))
    const sea=mesh(scene,plain,water)
    sea.receiveShadow=true
    const quay=0xf4f6f8, coping=0x6d7378
    wet.box(quay,-36,-.15,56.5,128,.3,167)
    wet.box(quay,-26,-.15,-33.5,28,.3,13)
    wet.box(quay,36,-.15,6.15,16,.3,66.3)
    // The quay turns out under the end of the road and the two eastern houses.
    const coast=[[50.7,44],[56.6,44],[56.75,47.25],[65.25,47.25],[67.8,53],[140,53]]
    const shore=new T.BoxGeometry(1,1,1,1,1,coast.length-1)
    tint(shore,quay,(u,v,w,i)=>{
      const [z,right]=coast[Math.round((w+.5)*(coast.length-1))]
      shore.attributes.position.setXYZ(i,u<0?28:right,v<0?SEA-.4:0,z)
      return v<0?.26:1
    })
    shore.computeVertexNormals()
    wet.shape(shore,null,0,0,0,1,1,1)
    // Use the same wet aggregate under the paint, with the gain for a pale surface.
    const edge=new T.Color(0xb7a23a).multiplyScalar(10)
    for(const [x,z,w,d] of [[44.2,6.15,.4,66.3],[44.2,95.35,.4,89.3],[-26,-40.2,28,.4],[-40.2,-33.5,.4,13]]) {
      cement.box(coping,x,(SEA-1)/2,z,w,-SEA+1,d)
      wet.box(edge,x,.012,z,w+.02,.024,d+.02)
    }
    // Cast the shaft, flared lip and painted crown in one piece.
    const lip=[[.173,.056,0x232b31],[.14,.52,0x58656c],[.225,.573,0x29343d],
      [.222,.646,0x48535a],[.187,.687,0x323f49],[.181,.691,0xb7a23a],[0,.705,0xc9ae46]]
    const post=new T.LatheGeometry(lip.map(([r,y])=>new T.Vector2(r,y)),14),iron=[]
    // Only one triangle at the centre of the crown.
    const span=6*(lip.length-1)
    post.setIndex([...post.index.array].filter((_,i)=>i%span<span-3))
    for(let i=0;i<post.attributes.position.count;i++) {
      const [r,,tint]=lip[i%lip.length]
      if(!r) post.attributes.normal.setXYZ(i,0,1,0)
      const wear=r?1+.13*Math.sin(Math.floor(i/lip.length)%14*8.4):1
      new T.Color(tint).multiplyScalar(wear).toArray(iron,i*3)
    }
    post.setAttribute('color',new T.Float32BufferAttribute(iron,3))
    for(const [kind,x,z,w] of extra) if(kind==='bollard') {
      box(0x2d3338,x,.03,z,w,.06,w)
      b.shape(post,null,x,0,z,1,1,1)
    }
    // Earlier puddles used these random values. Skip them, so that the houses keep their places.
    for(let i=0;i<160;i++) rng()
    // The coast road is 2 cm above the quay. Keep the pool just above the paint.
    for(const [x,z] of harbour.lamps) art.light('pool',x,z>52?.03:.007,z+.4,6.4,6.4,0,-Math.PI/2)
    const dash=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
    const paintLine=new T.Color(0xc9b24a).multiplyScalar(11)
    for(let x=-12;x<44;x+=3) wet.shape(dash,paintLine,x,.004,-24.9,1.6,1,.14)
    for(let z=-22;z<56;z+=4) wet.shape(dash,paintLine,-8.5,.004,z,.14,1,2)

    // Keep a single strip of grain along the longest axis of each dock timber.
    const timberUV=[]
    function timber(tint,x,y,z,w,h,d) {
      const board=d>w&&w>h
      const block=new T.BoxGeometry(w,h,d,board?3:1),{position:p,normal:n}=block.attributes,colors=[]
      const axis=w>h&&w>d?0:h>d?1:2,side=(axis+1)%3,other=(axis+2)%3
      const offset=x*.37+z*.59,row=(Math.floor(offset*11)%6+.57)/6
      for(let i=0;i<p.count;i++) {
        // Darken the edges of the deck boards where moisture sits in the joint.
        const joint=board&&Math.abs(p.getX(i))>w*.4
        if(board&&!joint) p.setX(i,Math.sign(p.getX(i))*(w/2-.015))
        const u=n.getComponent(i,axis)?side:axis
        const v=u===side||n.getComponent(i,side)?other:side
        timberUV.push(p.getComponent(i,u)/2.75+offset,p.getComponent(i,v)*.26+row)
        const shade=(y+p.getY(i)<-2?.4:n.getY(i)<0?.76:1)*(.97+.13*Math.sin(offset*29))
        new T.Color(tint).multiplyScalar(joint?shade*.37:shade).toArray(colors,i*3)
      }
      block.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      wood.shape(block,null,x,y,z,1,1,1)
    }

    // Shear the slab so the top runs exactly between the quay and the slip floor.
    function ramp(tint,x,y,drop) {
      const slab=new T.BoxGeometry(6,.3,11.4),p=slab.attributes.position
      for(let i=0;i<p.count;i++) p.setY(i,p.getY(i)+p.getX(i)*drop/6)
      slab.computeVertexNormals()
      cement.shape(slab,tint,x,y+drop/2-.15,45,1,1,1)
    }
    ramp(0x62696c,31,0,SLIP)
    cement.box(0x535b5f,39,SLIP-.15,45,10,.3,11.4)
    ramp(0x4b5355,47,SLIP,-.7)
    const slope=turn(0,0,1,Math.atan2(SLIP,6))
    const upright=new T.CylinderGeometry(.035,.035,1.08,6,1,true)
    const rail=new T.CylinderGeometry(1,1,1,8).rotateZ(Math.PI/2)
    for(const z of [39.6,50.4]) {
      cement.box(0x5f666a,36,SLIP/2-.6,z,16,-SLIP+1.2,.6)
      for(let x=28.5;x<=44;x+=1.55) b.shape(upright,0x485359,x,.54,z,1,1,1)
      b.shape(rail,0x59656c,36,1.08,z,16,.035,.035)
      b.shape(rail,0x465159,36,.6,z,16,.025,.025)
      for(let x=34;x<=50;x+=3) timber(0x614f40,x,-1.6,z+(z<45?.4:-.4),.3,3.4,.3)
    }
    for(let x=34.2;x<50;x+=.5) timber(rng()<.1?0x665747:0x876f5b,x,-.05,45,.481,.12,11.6)
    for(const z of [40.4,43,45,47,49.6]) timber(0x544439,42,-.24,z,16,.26,.22)
    for(const x of [46,48,50]) for(const z of [40.3,49.7]) timber(0x574a3e,x,-2.2,z,.32,4,.32)
    const tub=new T.BoxGeometry(.8,.58,.6,1,2,1),sides=tub.attributes.position
    for(let i=0;i<sides.count;i++) {
      const y=sides.getY(i),scale=y<0?.88:y>0?1:.96
      sides.setXYZ(i,sides.getX(i)*scale,y?y-.04:.19,sides.getZ(i)*scale)
    }
    tub.computeVertexNormals()
    for(let i=0;i<8;i++) {
      const tint=[0x2f6c8a,0xbe4a2b,0x6a7a83][i%3],colors=[]
      for(let j=0;j<sides.count;j++) {
        const y=sides.getY(j)
        new T.Color(tint).multiplyScalar(y<0?.42:y>.2?1.08:.83).toArray(colors,j*3)
      }
      tub.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      b.shape(tub,null,35.5+(i%4)*.9,.34,40.2+(i>>2)*.9,1,1,1)
    }
    art.light('pool',32.42,ground(32.42,45)+.019,45,5.3,3.4,Math.PI/2,-Math.PI/2-Math.atan2(SLIP,6))
    // Only the worn crown of each tread stands above the slab.
    const tread=new T.PlaneGeometry(.2,10.8,3,1).rotateX(-Math.PI/2),ridge=tread.attributes.position
    for(let i=0;i<ridge.count;i++) {
      const x=ridge.getX(i)
      if(Math.abs(x)<.08) ridge.setXY(i,Math.sign(x)*.078,.017)
      else ridge.setY(i,-.012)
    }
    tread.computeVertexNormals()
    for(let x=28.8;x<44;x+=1.15) cement.shape(tread,x<34?0x73797a:0x646b6c,x,ground(x,45),45,1,1,1,x<34?slope:null)
    sign(scene,'SLIP 3',28.3,.75,50.08,1.4,.5,'#1d3340','#e7e1c8').rotation.y=Math.PI
    for(const x of [34.8,43]) {
      box(0x2b3238,x,-.41,45,.5,.1,.3)
      glass.box(0xffe2b0,x,-.48,45,.4,.06,.2)
    }
    glow(scene,34.8,-.55,45,0xffb46a,2.2).material.opacity=.6

    // Mirror the half widths from bow to stern. Each row sets the height, beam, length,
    // paint, brightness and share of the rise at the ends of the deck.
    function plating(side,rows) {
      const rim=side.concat(side.slice().reverse().map(([z,x,rise])=>[z,-x,rise]))
      const n=rim.length,geo=new T.CylinderGeometry(1,1,1,n,rows.length-1)
      const p=geo.attributes.position,colors=[]
      for(let i=0;i<p.count;i++) {
        const u=p.getX(i),v=p.getZ(i),j=Math.round(Math.atan2(u,v)*n/(2*Math.PI))
        const [z,x,sheer=0]=u||v?rim[(j+n)%n]:[0,0]
        const [y,w,d,color,shade,lift=0]=rows[Math.round((p.getY(i)+.5)*(rows.length-1))]
        p.setXYZ(i,x*w,y+sheer*lift,z*d)
        new T.Color(color).multiplyScalar(shade*(1+.08*Math.sin(3*x+2*z))).toArray(colors,i*3)
      }
      geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      geo.computeVertexNormals()
      return geo
    }
    function casing(color,rows) {
      const corners=[[.5,.46],[.46,.5],[-.46,.5],[-.5,.46]]
      return plating(corners,rows.map(([y,w,d,shade])=>[y,w,d,color,shade]))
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
    function panes(color) {
      return tint(new T.BoxGeometry(1,1,1,2,2,1),color,(x,y,z)=>(y>0?.36:y<0?.62:1.04)*(1-1.5*Math.abs(x*z)))
    }

    // The fishing boat that brought you in, still idling at the foot of the slip.
    const boat=group(scene,54.6,SEA,45)
    const hull=batch(boat)
    const blue=0x284e63,keel=0x9d2f25,cream=0xd8d4c8
    const fishing=plating([
      [4.85,.035,.28],[4.37,.72,.17],[3.25,1.32,.05],[2,1.47],[.2,1.5],[-2.55,1.47],[-3.15,1.32,.04],[-3.3,1.03,.05]
    ],[
      [-.275,.68,.84,keel,.38],[-.045,.81,.9,keel,.8],[-.025,.82,.91,blue,.45],[.24,.9,.96,blue,.78],
      [1.16,.965,.98,blue,1.24,.9],[1.27,.967,.982,blue,.59,1],[1.28,1,1,cream,.62,1],
      [1.34,1,1,cream,1.1,1],[1.36,.981,.993,cream,.91,1]
    ])
    hull.shape(fishing,null,0,0,0,1,1,1,turn(0,1,0,Math.PI/2))
    hull.shape(casing(cream,[[1.3,2,1.9,.44],[1.95,2.1,2,.97],[2.55,2.1,2,.85],[2.85,2.18,2.08,.46]]),null,-1,0,0,1,1,1)
    hull.shape(casing(0x1b2228,[[2.84,2.4,2.3,.65],[2.92,2.4,2.3,1.4],[2.96,2.33,2.23,1]]),null,-1,0,0,1,1,1)
    hull.beam(0xb0b6ba,-1,2.9,0,-1,5.6,0,.05)
    // Window posts of the wheelhouse.
    for(const u of [-1.05,-.35,.35,1.05]) for(const side of [-1,1]) {
      hull.box(0xd8d4c8,-1+side*1.08,2.25,u*.96,.06,.52,.1)
      hull.box(0xd8d4c8,-1+u,2.25,side*1.03,.1,.52,.06)
    }
    hull.shape(casing(0x3a4a2f,[[1.325,1.8,1.9,.55],[1.64,1.8,1.9,1.12],[1.675,1.73,1.83,.88]]),null,1.6,0,0,1,1,1)
    const pad=casing(0x151a1f,[[-.025,.9,.5,.72],[.025,.9,.5,1.32]])
    for(const s of [-1,1]) hull.shape(pad,null,-.3+s*.2,1.4,s*1.47,1,1,1,turn(1,0,0,s*Math.PI/2))
    function marinePaint(parts) {
      skin(parts,'steel',{metres:1.46,sheen:.68}).material.color.multiplyScalar(1.68)
    }
    marinePaint(hull)
    const cabin=batch(boat)
    cabin.shape(panes(0xffd59a),null,-1,2.25,0,2.14,.5,2.04)
    cabin.box(0xff3a22,-1,3.02,-.9,.2,.14,.14)
    for(const side of [-1,1]) cabin.beam(0x867e6e,-4.71,-SEA-.04,side*1.4,-3.08,1.39,side,.028)
    const windows=cabin.finish()
    windows.material=new T.MeshBasicMaterial({vertexColors:true})
    glow(boat,-1,5.6,0,0xfff1d0,1.2)
    // Only the ends of the lines on the pier stay fixed as the stern rises and falls.
    const tips=windows.geometry.attributes.position,fixed=[],local=new T.Vector3(),inverse=new T.Quaternion()
    for(let i=0;i<tips.count;i++) if(tips.getX(i)<-4) {
      fixed.push([i,new T.Vector3().fromBufferAttribute(tips,i).add(boat.position)])
    }
    function moor() {
      inverse.copy(boat.quaternion).invert()
      for(const [i,point] of fixed) {
        local.subVectors(point,boat.position).applyQuaternion(inverse)
        tips.setXYZ(i,local.x,local.y,local.z)
      }
      tips.needsUpdate=true
    }

    // Net shed with Mara's radio.
    // Each frame meets the underside of the sloping roof.
    function framing(color,x,z,w,d,base) {
      const frame=new T.BoxGeometry(w,1,d,1,2,1),p=frame.attributes.position
      for(let i=0;i<p.count;i++) {
        const top=3.064+(z+p.getZ(i)-46)*.06
        p.setY(i,base+(p.getY(i)+.5)*(top-base))
      }
      frame.computeVertexNormals()
      tint(frame,color,(u,y)=>y<.1?.48:y>2.9?.65:1.25)
      wood.shape(frame,null,x,0,z,1,1,1)
    }
    for(const [x,z,w,d] of [[22,43.9,8,.3],[22,48.1,8,.3],[18.15,46,.3,4.5]]) framing(0x8a7a62,x,z,w,d,0)
    wood.box(0x5a4b3b,22,3.15,46,8.8,.18,5.4,turn(1,0,0,-.06))
    for(const z of [44.1,47.9]) framing(0x4a3d30,25.85,z,.18,.18,0)
    for(let i=0;i<5;i++) art.quad('net',19+i*1.5,1.6,44.075,Math.hypot(1.5,.03),2.35,(i%2?1:-1)*Math.atan(.02))
    wood.box(0x8f7a60,22.1,.015,46,7.6,.03,3.9)
    for(const x of [19,20.75,22.5,24.25,25.9]) framing(0x574632,x,46,.1,4.2,2.77)

    // Draw the oilskin in at the neck. The outer folds hang short of the hem.
    function oilskin(x,y,z,width,color,side) {
      const coat=new T.PlaneGeometry(1,1,10,5),p=coat.attributes.position
      const rows=[[.527,.33],[.435,.89],[.294,1],[.04,.97],[-.205,.95],[-.46,.99]]
      const depth=[0,.088,.012,.095,.072,.047,.086,.098,.018,.082,0]
      tint(coat,color,(u,v,d,i)=>{
        const col=i%11,row=Math.floor(i/11),[h,w]=rows[row],edge=Math.abs(u)
        const wave=Math.sin(z*3+row*1.8+col*2.5)
        const hem=row===5&&edge>=.3?.148+wave*.027:0
        const drop=row===1?edge*.16:0
        const fold=row?depth[col]*(.84+.23*Math.sin(z*5+col))+.015*wave:.021
        p.setXYZ(i,side*(fold-.04),h+hem-drop+.02*wave,-side*u*width*w*(1+.06*wave))
        return (row?.48+6*fold:.66)+.06*wave
      })
      coat.computeVertexNormals()
      b.shape(coat,null,x,y,z,1,1,1)
    }
    const blade=casing(0xb79a6d,[[-.30,.04,.046,.64],[-.11,.032,.15,1.12],[.255,.028,.16,1],[.30,.024,.123,.71]])
    const paddle=blade.attributes.position
    for(let i=0;i<paddle.count;i++) paddle.setX(i,paddle.getX(i)-.21*Math.max(0,paddle.getY(i)))
    blade.computeVertexNormals()
    for(const z of [44.5,44.75]) {
      beam(0x9a7f55,18.42,.02,z+.5,18.37,2.03,z+.11,.03)
      b.shape(blade,null,18.37,2.3,z+.06,1,1,1,turn(1,0,0,-.19))
    }
    box(0x3a2e24,18.33,2.05,46.6,.06,.06,.9)
    oilskin(18.36,1.5,46.6,.5,0xc9a02a,1)
    const coil=new T.TorusGeometry(1,.2,6,16)
    tint(coil,0xb39a66,(x,y,z,i)=>{
      const angle=Math.atan2(y,x),twist=Math.cos(5*angle+3*Math.atan2(z,Math.hypot(x,y)-1))
      coil.attributes.position.setXYZ(i,x*(.76-.17*y),y*(1.04+.02*twist),z*(1+.1*twist))
      return .82+twist*.26-z*.9+y*.09
    })
    coil.computeVertexNormals()
    for(const x of [24.5,25.25]) {
      b.shape(coil,null,x,1.7,47.9,.22,.22,.24)
      box(0x3a2e24,x,1.94,47.9,.05,.05,.12)
    }
    // The back of each float seats in the net.
    const floats=[0xe5622b,0xf2c64a].map(color=>{
      const buoy=new T.SphereGeometry(.5,10,5,Math.PI/10)
      tint(buoy,color,(x,y,z,i)=>{
        buoy.attributes.position.setZ(i,z-.405*Math.max(0,-2*z)**3)
        return .79+.78*y+.41*z
      })
      buoy.computeVertexNormals()
      return buoy
    })
    for(const [i,x] of [18.8,19.5,20.2,20.9,23.3,24,24.7,25.4].entries()) b.shape(floats[i%3===1?1:0],null,x,2.45-(i%2)*.4,44.35,.35,.35,.35)
    for(let i=0;i<4;i++) {
      const x=19+(i>>1)*1.3+(i%2)*.08,z=47.2,y=(i%2)*.6
      const crate=casing(0x816c55,[[i%2?0:.03,.98,.79,.54],[.56,1,.8,1.15],[.6,.98,.79,.79]])
      wood.shape(crate,null,x,y,z,1,1,1)
      for(const s of [-.3,0,.3]) box(0x2d2a24,x+s,.6+y,z,.039,.012,.8)
      art.quad('crate',x,.3+y,z-.405,.94,.56,Math.PI)
    }
    b.shape(new T.CylinderGeometry(.023,.035,.67,8),0x2b3238,25.6,2.73,46,1,1,1)
    glow(scene,25.6,2.35,46,0xffb05a,2.6)
    sign(scene,'NETS  /  KEEP OUT',22,2.6,48.26,2.4,.45,'#3a2e24','#efe4c8')

    // Boatyard: a trawler on blocks.
    const marine=0x2e5a7a,red=0x8e2b22
    const trawler=plating([
      [6.2,.04,.39],[5.53,1.08,.28],[4.75,1.51,.15],[3,1.68,.04],[0,1.7],[-3.5,1.62,.07],[-4.17,1.43,.13],[-4.3,1,.15]
    ],[
      [.75,.832,.973,red,.38],[1.03,.88,.978,red,.66],[1.57,.947,.98,red,1.09],[1.59,.952,.981,marine,.64],
      [1.92,.974,.991,marine,.98,.15],[3.51,1,1,marine,1.18,.95],[3.65,1,1,marine,.83,1],[3.7,.983,.998,marine,1.34,1]
    ])
    plate.shape(trawler,null,2,0,43.3,1,1,1)
    const house=casing(0xdad6cc,[[3.35,2.5,2.9,.42],[4.45,2.6,3,1],[5.14,2.6,3,.75],[5.25,2.49,2.9,1.11]])
    plate.shape(house,null,2,0,41.5,1,1,1)
    glass.shape(panes(0x2a3a44),null,2,4.7,43.02,2.4,.5,.04)
    for(const z of [40,44,48]) for(const s of [-1,1]) wood.box(0x5a4a38,2+s*1.2,.4,z,.5,.8,.9)
    for(const s of [-1,1]) for(let z=39;z<=49;z+=2.5) beam(0x9aa2a8,2+s*2.4,0,z,2+s*2.4,5.2,z,.05)
    for(const s of [-1,1]) for(const y of [1.8,3.6]) box(0x9aa2a8,2+s*2.4,y,44,.06,.06,10)
    wood.box(0x6e5b46,2-2.35,3.62,44,.5,.06,10)

    // Freighter Corvane. Bulwarks follow the collision walls.
    const navy=0x223845, rust=0x6b3a2b, white=0xd5d9d6
    plate.box(navy,16,-.15,-27.2,55.6,6.7,.3)
    for(const [x0,x1] of [[-11.8,9.5],[11.5,29.5],[31.5,43.8]]) {
      plate.box(navy,(x0+x1)/2,3.75,-27.2,x1-x0,1.1,.3)
      box(white,(x0+x1)/2,4.3,-27.2,x1-x0+.04,.1,.4)
    }
    plate.box(navy,16,.35,-37.8,55.6,7.7,.3)
    plate.box(navy,-11.8,.35,-32.5,.4,7.7,11)
    plate.shape(bow,navy,46.1,.9,-32.5,6.35,8.8,4.67,turn(0,1,0,Math.PI/2))
    box(0x7a2a22,16,SEA-.25,-32.5,56,.8,10.8)
    box(white,16,4.3,-37.8,55.6,.1,.4)
    for(const z of [-27.04,-37.96]) box(0x7a2a22,16,SEA+.3,z,55.6,.5,.02)
    plate.box(rust,16,3.1,-32.5,55.2,.2,10.3)
    sign(scene,'CORVANE',36,1.6,-27.03,6.4,1.1,'#223845','#eef0ea')
    sign(scene,'CORVANE  /  ANSEL',-11.62,1.5,-32.5,5,.8,'#223845','#eef0ea').rotation.y=-Math.PI/2
    for(let i=0;i<6;i++) box(0xd5d9d6,46.5-i*.8,SEA+1.4+i*.4,-27.06,.4,.06,.02)
    // Deckhouse: chart room below, two decks above and the bridge on top.
    for(const [x,z,w,d] of [[-7,-36.45,8,.3],[-9.5,-29.4,3,.3],[-4.5,-29.4,3,.3],[-10.85,-33,.3,7.2],[-3.15,-35.3,.3,2.6],[-3.15,-30.7,.3,2.6]])
      plate.box(white,x,4.7,z,w,3,d)
    box(white,-7,6.1,-29.4,2,.8,.3)
    box(white,-3.15,6.1,-33,.3,.8,2)
    plate.box(white,-7,7.7,-33,8.4,3,7.6)
    plate.box(white,-7.2,10.5,-33,7.2,2.6,9.8)
    box(0x2f3a40,-7,6.25,-33,7.8,.1,7)
    box(0x343c40,-7.2,11.9,-33,7.6,.2,10.2)
    for(const s of [-1,1]) {
      box(white,-5,9.22,-33+s*5.6,3,.15,1.6)
      box(0x2b3238,-5,9.8,-33+s*6.35,3,1,.06)
      glow(scene,-4,10,-33+s*6.4,s<0?0xff2a1a:0x29ff7a,1.2)
    }
    for(let i=0;i<7;i++) art.quad('port',-3.586,10.7,-36.6+i*1.2,1.1,.95,Math.PI/2)
    for(let i=0;i<5;i++) for(const z of [-29.18,-36.82]) glass.box(rng()<.5?0xffd08a:0x37474f,-9.8+i*1.3,7.9,z,.8,.6,.04)
    plate.shape(drum,0x203038,-9.6,14,-33,2.4,4,2.4)
    box(0xe56a2a,-9.6,15.2,-33,2.46,.7,2.46)
    box(0x15191c,-9.6,16.05,-33,2.3,.1,2.3)
    beam(0x9aa2a8,-6,12,-33,-6,16,-33,.08)
    const radar=group(scene,-6,15.6,-33)
    const scan=batch(radar)
    scan.box(0x1b2227,0,0,0,2.6,.18,.3)
    scan.finish()
    glow(scene,-6,16.2,-33,0xfff4dc,1.1)
    lights.push(glow(scene,-6,16.35,-33,0xff3a1f,1.6))
    // Chart room: plank deck, beamed deckhead, chart table, instrument console and the crew's gear.
    const D=DECK, trim=0x9aa2a8, teak=0x8a6a4a, enamel=0x2b3238
    wood.box(0x8f7458,-7,D+.015,-32.925,7.4,.03,6.75)
    // The deckhead bays darken toward the bulkheads. Beams and a conduit hang below them.
    for(let i=0;i<5;i++) plate.box(i%4?0xaab2b4:0x848d90,-9.96+i*1.48,6.19,-32.925,1.48,.04,6.75)
    for(let i=0;i<=5;i++) box(0x6f7a7e,-10.7+i*1.48,6.08,-32.925,.1,.2,6.75)
    for(const z of [-36.2,-29.65]) box(0x6f7a7e,-7,6.1,z,7.4,.16,.1)
    beam(0x3a4246,-10.6,6.03,-31,-3.4,6.03,-31,.03)
    box(0x2a2f33,-7,6.1,-33,.34,.14,.34)
    glass.box(0xffe6b8,-7,6,-33,.22,.1,.22)
    art.shade('vignette',-7,6.165,-32.925,7.4,6.75,0,Math.PI/2)
    glow(scene,-7,5.8,-33,0xffd59a,3.4).material.opacity=.5
    const chartLamp=new T.PointLight(0xffd9a0,14,9)
    chartLamp.position.set(-7,5.5,-33)
    scene.add(chartLamp)
    // Chart table with drawers, the chart in use, the log and the manifest on its clipboard.
    wood.box(teak,-7.5,D+.47,-35.6,2.9,.94,.94)
    box(0x493425,-7.5,D+.079,-35.6,2.96,.128,.99)
    wood.box(0x9c7a54,-7.5,D+.975,-35.6,3.06,.07,1.06)
    for(const [x,z,w,d] of [[-7.5,-36.11,3.06,.03],[-9.02,-35.6,.03,1.06],[-5.98,-35.6,.03,1.06]]) box(0x5a422e,x,D+1.03,z,w,.05,d)
    for(let i=0;i<3;i++) for(let j=0;j<2;j++) {
      const x=-8.45+i*.95, y=D+.7-j*.36
      box(0x7a5c40,x,y,-35.118,.86,.28,.03)
      box(0xc9a45a,x,y,-35.095,.22,.03,.03)
    }
    art.shade('shadow',-7.5,D+.035,-35.24,4.6,1.06,0,-Math.PI/2)
    art.quad('chart',-7.75,D+1.016,-35.6,1.36,.92,0,-Math.PI/2)
    for(const z of [-35.42,-35.52]) box(0x23282c,-7.3,D+1.024,z,.5,.012,.05,turn(0,1,0,.35))
    beam(0xc9a45a,-8.1,D+1.024,-35.3,-7.95,D+1.024,-35.56,.008)
    beam(0xc9a45a,-8.02,D+1.024,-35.3,-7.95,D+1.024,-35.56,.008)
    box(0x2a3a4a,-6.5,D+1.03,-35.55,.36,.04,.5,turn(0,1,0,-.12))
    art.quad('log',-6.5,D+1.054,-35.55,.32,.45,-.12,-Math.PI/2)
    box(0x6a4a32,-8.62,D+1.018,-35.5,.3,.016,.42,turn(0,1,0,.2))
    art.quad('manifest',-8.62,D+1.03,-35.5,.26,.37,.2,-Math.PI/2)
    box(trim,-8.66,D+1.04,-35.68,.12,.02,.03,turn(0,1,0,.2))
    b.shape(drum,0xd8d4c8,-6.15,D+1.06,-35.9,.09,.1,.09)
    b.shape(drum,0x3a2a1c,-6.15,D+1.106,-35.9,.075,.01,.075)
    b.shape(drum,0x2a2f33,-8.85,D+1.025,-35.95,.14,.03,.14)
    beam(0x2a2f33,-8.85,D+1.02,-35.95,-8.85,D+1.4,-35.98,.012)
    beam(0x2a2f33,-8.85,D+1.4,-35.98,-8.55,D+1.54,-35.78,.012)
    b.shape(cone,0x2f4a55,-8.5,D+1.51,-35.75,.22,.14,.22)
    glass.box(0xffe6b8,-8.5,D+1.47,-35.75,.05,.04,.05)
    glow(scene,-8.5,D+1.44,-35.75,0xffd59a,.9)
    art.light('pool',-8.51,D+1.064,-35.69,1.12,.84,0,-Math.PI/2)
    art.light('pool',-8.5,D+1.38,-36.285,1.84,1.78)
    art.shade('vignette',-7,D+.034,-32.925,7.4,6.75,0,-Math.PI/2)
    // Pilot books and two windows on the sea above the table.
    box(0x5a422e,-7.5,D+1.93,-36.2,1.8,.04,.2)
    box(0x1c1814,-7.5,D+2.1,-36.24,1.7,.3,.1)
    art.quad('books',-7.5,D+2.1,-36.186,1.7,.3)
    for(const x of [-9.75,-5.25]) {
      for(const [z,yaw] of [[-36.295,0],[-36.605,Math.PI]]) art.quad('port',x,D+1.85,z,.9,.68,yaw)
      box(trim,x,D+1.47,-36.27,1,.04,.06)
    }
    for(const [x,yaw] of [[-3.305,-Math.PI/2],[-2.995,Math.PI/2]]) art.quad('port',x,D+1.85,-30.7,.9,.68,yaw)
    // Instrument console under a bulkhead panel and the direction finder.
    box(enamel,-10.2,D+.5,-32.5,.8,1,2.4)
    box(enamel,-10.5,D+1.2,-32.5,.2,.44,2.4)
    for(const z of [-33.68,-31.32]) box(enamel,-10.2,D+1.12,z,.8,.3,.04)
    box(0x39424a,-10.14,D+1.16,-32.5,.56,.05,2.36,turn(0,0,1,-.55))
    art.quad('fascia',-10.14+Math.sin(.55)*.03,D+1.16+Math.cos(.55)*.03,-32.5,2.26,.5,Math.PI/2,.55-Math.PI/2)
    for(const z of [-33.1,-31.9]) art.quad('grille',-9.795,D+.56,z,.9,.52,Math.PI/2)
    box(0x1a1e20,-9.79,D+.08,-32.5,.02,.16,2.4)
    box(enamel,-10.66,D+1.92,-32.5,.08,.95,2.36)
    art.quad('gauges',-10.616,D+1.92,-32.82,1.66,.83,Math.PI/2)
    art.glow('scope',-10.616,D+1.98,-31.66,.5,.44,Math.PI/2)
    for(const z of [-33.2,-31.8]) beam(0x3a4246,-10.66,D+2.4,z,-10.66,D+2.95,z,.02)
    art.shade('shadow',-9.5,D+.035,-32.5,1.3,3,0,-Math.PI/2)
    // Lockers, the watch board, oilskins and a life ring line the other bulkheads.
    art.slab(b,0x8d9a96,'locker',-9.6,D+.98,-29.62,.9,1.9,Math.PI,.14)
    art.slab(b,0x5a422e,'board',-4.6,D+1.75,-29.58,1.5,.94,Math.PI)
    // The bottle narrows to the valve and rests against the bulkhead.
    const bottle=new T.CylinderGeometry(1,1,1,10,4)
    const shoulders=[[.067,-.25],[.08,-.234],[.08,.17],[.067,.214],[.03,.25]]
    tint(bottle,0xc0321e,(u,v,w,i)=>{
      const [r,y]=shoulders[Math.round((v+.5)*4)]
      bottle.attributes.position.setXYZ(i,u*r,y,w*r*(w>0?1.4:1))
      return y<-.24?.53:y>.2?1.19:.89-.22*u
    })
    bottle.computeVertexNormals()
    b.shape(bottle,null,-3.6,D+.75,-29.66,1,1,1)
    const valve=casing(0x343d44,[[-.05,.056,.062,.5],[.019,.043,.05,.92],[.045,.105,.045,1.34]])
    b.shape(valve,null,-3.6,D+1.04,-29.66,1,1,1)
    box(0x5a422e,-3.33,D+1.75,-35.1,.04,.08,1.3)
    for(const [z,c] of [[-35.5,0xc9a02a],[-35,0xd9b23a]]) oilskin(-3.37,D+1.25,z,.44,c,-1)
    const ring=tint(new T.TorusGeometry(.25,.062,6,22),0xe56a2a,(x,y,z)=>.89+.43*y+1.9*z)
    b.shape(ring,null,-3.36,D+1.45,-34.35,1,1,1,turn(0,1,0,-Math.PI/2))
    // Weather doors hooked back against the house, with coamings round both openings.
    art.slab(b,0xb9c0c2,'hatch',-2.97,D+1.2,-34.55,1,2.3,Math.PI/2,.06)
    art.slab(b,0xb9c0c2,'hatch',-8.55,D+1.2,-29.22,1,2.3,0,.06)
    for(const [x,z,along] of [[-7,-29.4,true],[-3.15,-33,false]]) {
      for(const s of [-1,1]) box(trim,along?x+s*1.02:x,D+1.25,along?z:z+s*1.02,along?.06:.36,2.5,along?.36:.06)
      box(trim,x,D+2.52,z,along?2.1:.36,.06,along?.36:2.1)
      box(0x4f5a60,x,D+.02,z,along?2:.34,.04,along?.34:2)
    }
    sign(scene,'CHART ROOM',-2.95,5.6,-33,1.6,.36,'#1f2d36','#e3e8e0').rotation.y=Math.PI/2
    // Hatches, kingposts, deck cargo and the bow winch.
    for(const x of [6,20]) {
      plate.box(0x2f4a3d,x,3.85,-32.5,8,1.3,6)
      for(let i=-3;i<=3;i++) box(0x263d32,x+i*1.1,4.55,-32.5,.14,.12,6.04)
      box(0xc9a43a,x,4.52,-29.48,8.04,.06,.06)
    }
    for(const x of [13,27]) {
      box(0xcfa23a,x,7.7,-32.5,.7,9,.7)
      box(0xcfa23a,x,11.4,-32.5,.25,.25,4)
      for(const s of [-1,1]) {
        beam(0xcfa23a,x,4,-32.5+s*.4,x+(x<20?-5:5),9,-32.5+s*2.2,.16)
        beam(0x2a2f33,x,11.4,-32.5+s*2,x+(x<20?-5:5),9,-32.5+s*2.2,.025)
      }
      lights.push(glow(scene,x,12.4,-32.5,0xff3a1f,1.4))
    }
    for(const [x,z,h,color] of [[33,-35.5,2.6,0xb24a2c],[33,-29.5,2.6,0x3d6f8e],[33,-29.5,5.2,0xd9a441]]) {
      metal.box(color,x,DECK+h-1.3,z,6.1,2.58,2.44)
      box(0x2a3136,x+3.06,DECK+h-1.3,z,.04,2.4,2.3)
    }
    plate.box(0x3c4a52,40,DECK+.6,-32.5,2,1.2,3)
    plate.shape(drum,0x2a3136,40,DECK+1.1,-32.5,.9,3.4,.9,turn(1,0,0,Math.PI/2))
    for(let x=-1;x<43;x+=11) for(const z of [-28,-37]) box(0x2a3136,x,DECK+.35,z,.4,.7,.4)
    for(let x=-1;x<41;x+=.5) box(0x4f5a60,x,DECK+.25,-27.8,.5,.12,.12)
    // Gangways: plank walk, landing towers and handrails.
    for(const [x0,x1,land] of [[1,9.5,10.5],[40.5,31.5,30.5]]) {
      const len=Math.hypot(x1-x0,DECK), mid=(x0+x1)/2
      wood.box(0x6e5b46,mid,DECK/2,-26.15,len,.14,1.4,turn(0,0,1,Math.atan2(DECK,x1-x0)))
      wood.box(0x6e5b46,land,DECK-.07,-26.4,2,.14,2)
      for(const z of [-25.4,-26.95]) {
        beam(0xd5d9d6,x0,1,z,x1,DECK+1,z,.03)
        beam(0xd5d9d6,x1,DECK+1,z,land+(x1>x0?1:-1),DECK+1,z,.03)
      }
      for(const dx of [-.9,.9]) beam(0x3c464c,land+dx,0,-25.5,land+dx,DECK,-25.5,.09)
      beam(0x3c464c,land-.9,.2,-25.5,land+.9,DECK-.2,-25.5,.05)
    }

    // Ship-to-shore crane. The trolley animates; the frame bakes.
    const yellow=0xe1a63b
    // The feet and the two cross braces are square steel sections.
    const foot=casing(yellow,[
      [-7,1,1,.24],[-6.82,1,1,.56],[-6.76,.9,.9,1.18],[-6.47,.88,.88,.63],[-6.38,.95,.95,.94],[7,.95,.95,1.13]
    ])
    const brace=new T.BoxGeometry(1,1,1)
    brace.setIndex(Array.from(brace.index.array.subarray(0,12)).concat(Array.from(brace.index.array.subarray(24))))
    function strut(x,y,z,top,end,girth) {
      const length=Math.hypot(top-y,end-z)
      plate.shape(brace,yellow,x,(y+top)/2,(z+end)/2,girth,length,girth,turn(1,0,0,Math.atan2(end-z,top-y)))
    }
    for(const x of [17.5,22.5]) {
      for(const z of [-24,-14.5]) plate.shape(foot,null,x,7,z,1,1,1)
      plate.box(yellow,x,14.5,-19.25,.95,1,10.5)
      for(const z of [-24,-14.5]) strut(x,1.5,z,12,z===-24?-14.5:-24,.25)
    }
    // A broad flange bears on the pavement and a narrower head catches the wet highlight.
    const railSection=new T.Shape([[-.15,0],[.15,0],[.14,.023],[.04,.032],[.06,.057],[.06,.066],[-.06,.066],[-.06,.057],[-.04,.032],[-.14,.023]].map(([x,y])=>new T.Vector2(x,y)))
    const track=new T.ExtrudeGeometry(railSection,{depth:58,bevelEnabled:false}).rotateY(Math.PI/2)
    for(const z of [-24,-14.5]) {
      plate.box(yellow,20,14.5,z,5.9,1,.9)
      plate.shape(track,0x68727c,-14,0,z,1,1,1)
    }
    // Open the outside of the channel so the existing diagonal members sit between the flanges.
    const section=new T.Shape([[-.3,-.6],[.3,-.6],[.3,-.42],[-.16,-.42],[-.16,.42],[.3,.42],[.3,.6],[-.3,.6]].map(([x,y])=>new T.Vector2(x,y)))
    const girder=new T.ExtrudeGeometry(section,{depth:44,bevelEnabled:false}).translate(0,0,-22)
    for(const x of [18.6,21.4]) {
      plate.shape(girder,yellow,x,17.5,-28,1,1,1,turn(0,1,0,x<20?Math.PI:0))
      for(let z=-49;z<-7;z+=3) strut(x,17,z,18,z+3,.13)
    }
    for(let z=-49;z<-7;z+=6) box(yellow,20,16.95,z,3.4,.2,.25)
    for(const x of [18.6,21.4]) {
      strut(x,14.9,-14.5,26,-19,.42)
      strut(x,14.9,-24,26,-19,.42)
      beam(0x2a2f33,x,26,-19,x,18,-48,.05)
      beam(0x2a2f33,x,26,-19,x,18,-8,.05)
    }
    box(yellow,20,26,-19,3.4,.5,.6)
    plate.box(0xc7cbc8,20,19.3,-10,4.4,2.4,4)
    sign(scene,'ANSEL  /  STS 2',20,19.4,-7.99,3.4,.7,'#c7cbc8','#1d2a33')
    lights.push(glow(scene,20,26.6,-19,0xff3a1f,2.4))
    lights.push(glow(scene,20,18.4,-49.5,0xff3a1f,1.8))
    for(const z of [-36,-26,-16]) glow(scene,20,16.6,z,0xfff0cc,3.6).material.opacity=.55
    const trolley=group(scene,20,16.6,-32)
    const carriage=batch(trolley)
    carriage.box(0x9aa2a8,0,0,0,3.2,.7,2.2)
    carriage.shape(casing(0x455560,[[-1.9,1.19,1.33,.39],[-1.7,1.414,1.59,.84],[-.32,1.414,1.59,1]]),null,0,0,-.6,1,1,1)
    carriage.finish()
    const cab=batch(trolley)
    // The corners of the glazed band return into the solid cab.
    const cabRim=[[.5,.41],[.5,.46],[.46,.5],[.41,.5],[-.41,.5],[-.46,.5],[-.5,.46],[-.5,.41]]
    const windscreen=plating(cabRim,[[-.29,1.43,1.61,0xffd59a,.22],[-.21,1.47,1.63,0xffd59a,.85],
      [.09,1.46,1.62,0xffd59a,1.06],[.27,1.436,1.6,0xffd59a,.33]])
    const corners=windscreen.attributes.position
    for(let i=0;i<corners.count;i++) {
      const x=Math.abs(corners.getX(i)),z=Math.abs(corners.getZ(i))
      if(x>.633 && z>.7) windscreen.attributes.color.setXYZ(i,.065,.09,.106)
    }
    cab.shape(windscreen,null,0,-1.2,-.6,1,1,1)
    cab.finish().material=new T.MeshBasicMaterial({vertexColors:true})
    const hoist=group(trolley,0,-1,0)
    const load=batch(hoist)
    for(const s of [-1,1]) for(const t of [-1,1]) load.beam(0x697375,s*.8,0,0,s*2.87,-1.03,t*1.08,.044)
    load.box(0xe2b43a,0,-1.1,0,6,.3,2.4)
    // At the lowest point of the lift the bottom meets the ribs on the hatch.
    const liftHeight=2.54,centre=-1.25-liftHeight/2
    function freightPanel(w,h,n,under=false) {
      const sheet=new T.PlaneGeometry(w,h,n,3)
      tint(sheet,under?0x37534d:0x468c72,(x,y,z,i)=>{
        const rim=Math.abs(y)>h/3,end=Math.abs(x)>w/2-.01
        const column=i%(n+1),fold=!rim && !end && (under?column%2===1:column%4<2)
        const offset=end || under?0:column%2?.04:-.04
        sheet.attributes.position.setXYZ(i,x+offset,rim?y:Math.sign(y)*(h/2-.124),fold?-.05:0)
        return (fold?.65:rim?1.38:1.1)*(y<0 && !under?.73:1.09)
      })
      // Flat faces keep the short, angled sides of the pressings sharp.
      const folded=sheet.toNonIndexed()
      folded.computeVertexNormals()
      return folded
    }
    const sidewall=freightPanel(6.06,liftHeight,42),endwall=freightPanel(2.44,liftHeight,18)
    for(const s of [-1,1]) {
      load.shape(sidewall,null,0,centre,s*1.22,1,1,1,turn(0,1,0,s<0?Math.PI:0))
      load.shape(endwall,null,s*3.03,centre,0,1,1,1,turn(0,1,0,s*Math.PI/2))
    }
    load.shape(freightPanel(6.06,2.44,24,true),null,0,-1.25-liftHeight,0,1,1,1,turn(1,0,0,Math.PI/2))
    load.shape(new T.PlaneGeometry(6.06,2.44),0x2f604f,0,-1.25,0,1,1,1,turn(1,0,0,-Math.PI/2))
    load.finish()
    const cable=batch(trolley)
    for(const s of [-1,1]) cable.box(0x1c2226,s*.8,-.5,0,.04,1,.04)
    const ropes=cable.finish()

    // Lighthouse on the mole. The beam sweeps, then signals after stage four.
    const tower=batch(scene)
    for(let i=0;i<4;i++) {
      const r0=1.9-i*.15, r1=1.9-(i+1)*.15
      tower.shape(new T.CylinderGeometry(r1,r0,4,16),i%2?0xb8352a:0xe9e6df,-25,2+i*4,-32,1,1,1)
    }
    tower.shape(drum,0x6d7378,-25,.35,-32,4.4,.7,4.4)
    tower.shape(drum,0x2a3136,-25,16.1,-32,4.4,.2,4.4)
    tower.shape(new T.ConeGeometry(1.2,1.1,16),0xb8352a,-25,18.4,-32,1,1,1)
    tower.finish()
    for(let i=0;i<16;i++) {
      const a=i*Math.PI/8
      box(0x2a3136,-25+Math.sin(a)*2.1,16.7,-32+Math.cos(a)*2.1,.05,1,.05)
    }
    glass.shape(drum,0xfff1c4,-25,17.1,-32,2.2,1.6,2.2)
    box(0x1b2227,-25,1.1,-30.12,1,2.2,.1)
    art.quad('tower',-25,1.1,-30.066,.94,2.14)
    for(const s of [-1,1]) box(0x6d7378,-25+s*.56,1.15,-30.1,.12,2.3,.16)
    box(0x6d7378,-25,2.36,-30.1,1.36,.14,.18)
    box(0x6d7378,-25,.04,-29.95,1.3,.08,.4)
    box(0x2a3136,-24,1.3,-30,.6,.8,.3)
    box(0x2a3136,-24,.45,-30,.14,.9,.14)
    box(0x6d7378,-24,.03,-30,.4,.06,.4)
    box(0xb5321c,-23.8,1.42,-29.82,.05,.2,.05)
    beam(0x2a3136,-24.2,1.7,-30,-24.2,6,-30.42,.025)
    glass.box(0xff9b36,-24,1.45,-29.84,.3,.12,.03)
    sign(scene,'LAMP',-24,1.05,-29.84,.5,.2,'#1d2a33','#ffd27a')
    const beamMaterial=shaft(0xfff0c0,.3)
    const lamp=group(scene,-25,17.1,-32)
    for(const s of [-1,1]) {
      const cone=mesh(lamp,new T.CylinderGeometry(.35,6,70,32,1,true),beamMaterial,s*35,0,0)
      cone.rotation.z=s*Math.PI/2
    }
    const lampGlow=glow(lamp,0,0,0,0xfff0c0,7)

    // Customs house, two storeys of brick around the camera room.
    const ochre=0xc7b79c
    for(const [,x,z,w,d,h] of extra.filter(e=>e[0]==='brick')) brick.box(0xd59f86,x,h/2,z,w,h,d)
    // The collision walls stop at each doorway. Close the upper floor above it.
    for(const [x,z,w,d] of [[-13,-6,2,.4],[-19,6,2,.4],[-10,2,.4,2]]) brick.box(0xd59f86,x,5.5,z,w,3.4,d)
    art.quad('window',-13.4,5.6,-6.206,1.05,1.56,Math.PI)
    box(0xc7b79c,-13.4,6.45,-6.21,1.3,.18,.12)
    box(0xc7b79c,-13.4,4.76,-6.21,1.3,.1,.2)
    const customs=extra.filter(e=>e[0]==='brick' && e[1]>-23 && e[1]<-9 && Math.abs(e[2])<7)
    for(const [,x,z,w,d] of customs) box(ochre,x,.35,z,w+.04,.7,d+.04)
    for(const [x,z,w,d] of [[-16,-6,12.4,.5],[-16,6,12.4,.5],[-22,0,.5,12.4],[-10,0,.5,12.4]]) {
      box(ochre,x,3.9,z,w+.08,.25,d+.08)
      box(ochre,x,7.25,z,w+.3,.35,d+.3)
    }
    box(0x3a4246,-16,7.2,0,11.6,.1,11.6)
    box(0x2b3236,-16,3.9,0,11.4,.12,11.4)
    // Plank floor, plastered ceiling bays that darken at the walls and joists below them.
    wood.box(0x8a745c,-16,.012,0,11.6,.024,11.6)
    for(let i=0;i<8;i++) lime.box(i%7?0xc9c4b6:0x9a968a,-21.075+i*1.45,3.83,0,1.45,.02,11.6)
    for(let i=0;i<=8;i++) wood.box(0x5a4632,-21.8+i*1.45,3.72,0,.12,.22,11.6)
    art.shade('vignette',-16,3.8,0,11.6,11.6,0,Math.PI/2)
    const officeLamp=new T.PointLight(0xffd9a0,16,11)
    officeLamp.position.set(-13,3.2,1)
    scene.add(officeLamp)
    for(let i=0;i<5;i++) for(const [face,y] of [[0,2],[0,5.6],[1,2],[1,5.6]]) {
      const x=-20.6+i*2.4, z=face?6.21:-6.21
      if((face===0 && x>-14.5 && x<-11.5) || (face===1 && x>-20.5 && x<-17.5 && y<4)) continue
      const lit=rng()<.45
      ;(lit?art.glow:art.quad)(lit?'lit':'window',x,y,face?6.206:-6.206,1.05,1.56,face?0:Math.PI)
      if(y<4 && (face || Math.abs(x+16)>.7)) art.quad('window',x,y,face?5.794:-5.794,1.05,1.56,face?Math.PI:0)
      box(ochre,x,y+.85,z,1.3,.18,.12)
      box(ochre,x,y-.84,z,1.3,.1,.2)
    }
    // Doors stand open against the brick. A timber frame and an open barred transom fill each doorway.
    art.slab(b,0x5a3e2a,'door',-14.52,1.12,-6.25,1,2.2,Math.PI)
    art.slab(b,0x5a3e2a,'door',-17.48,1.12,6.25,1,2.2,0)
    art.slab(b,0x5a3e2a,'door',-9.75,1.12,3.52,1,2.2,Math.PI/2)
    for(const [x,z,along] of [[-13,-6,true],[-19,6,true],[-10,2,false]]) {
      for(const s of [-1,1]) box(0x4a3424,along?x+s*1.03:x,1.9,along?z:z+s*1.03,along?.08:.46,3.8,along?.46:.08)
      box(0x4a3424,x,2.44,z,along?2.14:.46,.1,along?.46:2.14)
      for(let k=-2;k<=2;k++) beam(0x1c2226,along?x+k*.34:x,2.5,along?z:z+k*.34,along?x+k*.34:x,3.78,along?z:z+k*.34,.022)
      box(0x9a9488,x,.02,z,along?2:.4,.04,along?.4:2)
    }
    for(const [x,z,text,r] of [[-13,-6.24,'CUSTOMS  /  PORT ANSEL',Math.PI],[-19,6.24,'HARBOUR OFFICE',0]])
      sign(scene,text,x,3.2,z,3.6,.5,'#203440','#efe7d2').rotation.y=r
    plate.box(0xd5c6aa,-13,9.4,-3,3,4.4,3)
    plate.shape(spire,0x3f5560,-13,11.6,-3,3.4,2.4,3.4)
    const clock=texture(128,(ctx,n)=>{
      ctx.fillStyle='#f2ead6'
      ctx.beginPath()
      ctx.arc(64,64,60,0,Math.PI*2)
      ctx.fill()
      ctx.strokeStyle='#1d2328'
      ctx.lineWidth=5
      ctx.stroke()
      for(let i=0;i<12;i++) {
        const a=i*Math.PI/6
        ctx.fillStyle='#1d2328'
        ctx.fillRect(64+Math.sin(a)*48-2,64-Math.cos(a)*48-2,4,4)
      }
      ctx.lineCap='round'
      for(const [a,len,w] of [[-Math.PI/6+Math.PI*2*40/720,30,7],[Math.PI*2*40/60,46,4]]) {
        ctx.lineWidth=w
        ctx.beginPath()
        ctx.moveTo(64,64)
        ctx.lineTo(64+Math.sin(a)*len,64-Math.cos(a)*len)
        ctx.stroke()
      }
    })
    const face=new T.MeshBasicMaterial({map:clock,transparent:true})
    for(const r of [0,Math.PI]) {
      const dial=mesh(scene,new T.PlaneGeometry(2.1,2.1),face,-13,10,-3+(r?-1.52:1.52))
      dial.rotation.y=r
    }
    beam(0x9aa2a8,-13,13.6,-3,-13,17,-3,.05)
    const flag=mesh(scene,new T.PlaneGeometry(2.2,1.3,10,1),new T.MeshLambertMaterial({map:texture(64,(ctx,n)=>{
      ctx.fillStyle='#5b1f1a'
      ctx.fillRect(0,0,n,n)
      ctx.fillStyle='#d8c9a6'
      ctx.fillRect(0,n*.42,n,n*.16)
      ctx.beginPath()
      ctx.arc(n*.3,n/2,n*.16,0,Math.PI*2)
      ctx.fill()
    }),side:T.DoubleSide}),-11.9,16.3,-3)
    const cloth=flag.geometry.attributes.position, rest=cloth.array.slice()
    // Interior: counter, camera wall and fuse rack.
    // Counter: panelled front, worn top, a ledger, the day's clearances and a lamp.
    wood.box(0x7a5a3e,-13,.5,2,4,1,.8)
    wood.box(0xa07f5a,-13,1.03,2,4.12,.06,.92)
    for(let i=0;i<5;i++) for(const s of [-1,1]) box(0x5f452f,-14.6+i*.8,.52,2+s*.406,.62,.7,.02)
    art.shade('shadow',-13,.03,2,4.8,1.6,0,-Math.PI/2)
    box(0x2a3a4a,-12.4,1.08,2,.5,.04,.36,turn(0,1,0,.1))
    art.quad('log',-12.4,1.104,2,.32,.45,.1+Math.PI/2,-Math.PI/2)
    art.quad('manifest',-13.6,1.066,2.02,.26,.37,-.3,-Math.PI/2)
    art.quad('manifest',-13.95,1.064,1.9,.26,.37,.5,-Math.PI/2)
    box(0x2a2f33,-14.5,1.1,2.1,.2,.08,.12)
    b.shape(drum,0x2a2f33,-11.5,1.075,2.1,.14,.03,.14)
    beam(0x2a2f33,-11.5,1.07,2.1,-11.5,1.46,2.1,.012)
    b.shape(cone,0x4f7d58,-11.5,1.5,2.1,.26,.16,.26)
    glass.box(0xffe6b8,-11.5,1.45,2.1,.05,.04,.05)
    glow(scene,-11.5,1.42,2.1,0xffd59a,.9)
    for(const [x,z,w,d] of extra.filter(e=>e[0]==='partition').map(e=>e.slice(1))) lime.box(0xd4cfc0,x,1.9,z,w,3.8,d)
    art.slab(b,0x5a422e,'board',-16.15,1.9,-3.6,1.5,.94,-Math.PI/2)
    art.slab(b,0x8d9a96,'locker',-17.2,.98,-1.2,.9,1.9,Math.PI,.14)
    art.slab(b,0x5a422e,'chart',-10.23,1.95,-2.2,1.5,1.1,-Math.PI/2)
    // Fuse rack: two boards of fuses under a header that carries the sign.
    box(0x1b2227,-21.4,1.1,-3.5,.7,2.2,2.4)
    box(0x22292e,-21.42,2.45,-3.5,.76,.5,1.7)
    for(const z of [-4.1,-2.9]) art.quad('fuses',-21.044,1.16,z,1.1,1.5,Math.PI/2)
    for(let i=0;i<4;i++) glass.box(i%3?0x48ffb4:0xff5b2e,-21.04,2.02,-4.4+i*.6,.02,.05,.1)
    for(const x of [-19.78,-17.22]) box(0x1b2227,x,2.2,-5.76,.12,2.6,.12)
    for(const y of [.94,3.46]) box(0x1b2227,-18.5,y,-5.76,2.68,.12,.12)
    const feeds=texture(256,(ctx,n)=>{
      ctx.fillStyle='#0b1216'
      ctx.fillRect(0,0,n,n)
      for(let i=0;i<4;i++) {
        const x=(i%2)*128+6,y=(i>>1)*128+6
        ctx.fillStyle='#24343a'
        ctx.fillRect(x,y,116,116)
        ctx.fillStyle='#43575e'
        for(let j=0;j<6;j++) ctx.fillRect(x+rng()*90,y+40+rng()*60,8+rng()*30,4+rng()*20)
        ctx.fillStyle='#bfe9d8'
        ctx.font='bold 14px monospace'
        ctx.fillText('CAM '+(i+1),x+6,y+18)
      }
    })
    const screen=mesh(scene,new T.PlaneGeometry(2.4,2.4),new T.MeshBasicMaterial({map:feeds}),-18.5,2.2,-5.75)
    glow(scene,-18.5,2.2,-5.4,0x8fffe0,3).material.opacity=.3
    sign(scene,'CCTV  /  FUSES',-21.02,2.45,-3.5,1.4,.34,'#16424b','#70ffdd').rotation.y=Math.PI/2
    pendant(-13.05,3.72,0,.75)

    // Fish hall: the columns and glazing meet the roof sheets.
    const column=tint(new T.BoxGeometry(.45,4.35,.45,1,2,1),0x50626e,(x,y)=>y>2?.57:y<-2?.45:1.15)
    for(const [kind,x,z] of extra) if(kind==='column') b.shape(column,null,x,2.175,z,1,1,1)
    metal.box(0x7a8a92,13,4.45,10,21,.2,15)
    metal.box(0x8a989e,13,5.65,10,21,.2,5)
    for(const z of [7.48,12.52]) glass.shape(panes(0xffe2a8),null,13,5.05,z,20.6,1,.05)
    for(const x of [3,23]) box(0x50626e,x,5,10,.2,1.2,5)
    sign(scene,'FISH HALL  02',13,3.7,17.25,4.2,.7,'#18323f','#f0e6c8')
    // The ice hides the undersides. Skip the bins enclosed by the solid counters.
    const fish=new T.PlaneGeometry(1,1,6,2)
    const fishProfile=[[-.21,.012,.002],[-.159,.05,.022],[-.082,.065,.034],[.021,.057,.025],[.095,.033,.006],[.14,.014,-.014],[.21,.048,-.01]]
    tint(fish,0x98b6bd,(u,v,w,i)=>{
      const [x,span,y]=fishProfile[i%7]
      fish.attributes.position.setXYZ(i,x-(i%7===6&&!v?.028:0),v?-.049:y+(x>.1?.012:0),-2*v*span)
      return x>.12?.18:v>0?.095:v<0?1.13:x<-.15?.35:.84
    })
    fish.computeVertexNormals()
    // Fold the upper edge of the counter in over the ice.
    const counter=new T.BoxGeometry(4,.9,1.4,1,2,1)
    tint(counter,0xb4c0c6,(u,v,w,i)=>{
      const inset=v>0?.115:0
      counter.attributes.position.setXYZ(i,u-Math.sign(u)*inset,v<0?v:v>0?.474:.529,w-Math.sign(w)*inset)
      return v<0?.42:v>0?.52:1.26
    })
    counter.computeVertexNormals()
    for(const [kind,x,z] of extra) if(kind==='stall') {
      wood.shape(counter,null,x,.45,z,1,1,1)
      for(const s of [-1,1]) for(const t of [-1,1]) art.quad('crate',x+s*1.1,.42,z+t*.704,1,.6,t>0?0:Math.PI)
      const ice=new T.PlaneGeometry(3.8,1.2,5,4).rotateX(-Math.PI/2)
      tint(ice,0xe8eef0,(u,v,w,i)=>{
        const edge=Math.abs(u)>1.85||Math.abs(w)>.59,grain=Math.sin(i*41+x*7+z)
        const a=Math.abs(u)>1&&Math.abs(u)<1.85?Math.sign(u)*1.84:u
        ice.attributes.position.setXYZ(i,a,edge?-.003:.029+.006*grain,Math.abs(w)<.5?w*1.8:w)
        return (edge?.47:1.05)+grain*.29
      })
      ice.computeVertexNormals()
      b.shape(ice,null,x,.93,z,1,1,1)
      for(let i=0;i<7;i++) {
        const angle=.37*Math.sin(i*4.2+x+z),length=.97+.08*Math.cos(i*1.73-z)
        b.shape(fish,null,x-1.5+i*.5,1,z-.3+(i%2)*.5,length,1,1,turn(0,1,0,angle))
      }
    }
    const lamps=[]
    const hood=new T.LatheGeometry([[.45,-.175],[.446,-.154],[.153,.126],[.019,.17]].map(([r,y])=>new T.Vector2(r,y)),12)
    tint(hood,0x395862,(x,y)=>y<-.16?.43:y>.14?.59:1.28)
    const wire=new T.CylinderGeometry(.02,.02,1.45,6,1,true)
    for(const x of [7,13,19]) {
      const pivot=group(scene,x,4.3,10.25)
      const shade=batch(pivot)
      shade.shape(wire,0x1c2226,0,-.675,0,1,1,1)
      shade.shape(hood,null,0,-1.55,0,1,1,1)
      shade.finish()
      glow(pivot,0,-1.75,0,0xffd9a0,2.4)
      lamps.push(pivot)
    }

    // Cold store, reefers and the container yard.
    const store=tint(new T.BoxGeometry(14,7.5,12,1,2,1),0xd8dde0,(x,y)=>y<0?.5:y>0?.78:1.15)
    metal.shape(store,null,35,3.75,0,1,1,1)
    box(0xb8352a,35,6.8,6.02,14,.4,.04)
    // The interlocking lip of each slat catches a narrow highlight over a dark joint.
    const slats=[[3.2,0,.58]]
    for(let k=9;k>=0;k--) {
      const y=.34+k*.3
      slats.push([y+.057,.008,1.15],[y+.006,-.009,.34],[y-.022,.018,1.74])
    }
    slats.push([.17,.002,.48])
    const door=new T.PlaneGeometry(3,1,2,slats.length-1)
    tint(door,0x34404a,(u,v,w,i)=>{
      const [y,z,light]=slats[Math.floor(i/3)]
      door.attributes.position.setXYZ(i,u,y,z)
      return light*(u?.57:1)
    })
    door.computeVertexNormals()
    const guide=tint(new T.BoxGeometry(.25,3.4,.2),0x46515c,(u,v,w)=>w>0?1:.32)
    const lock=casing(0xc9a43a,[[-.10,.115,.04,.52],[.10,.12,.04,1.26]])
    const lens=panes(0xffc46a).scale(1,1,2.5).translate(0,0,-.75)
    for(const x of [30,35,40]) {
      b.shape(door,null,x,0,6.1,1,1,1)
      box(0x3a464c,x,.09,6.11,2.94,.18,.04)
      b.shape(lock,null,x+1.2,1.3,6.12,1,1,1)
      for(const s of [-1,1]) b.shape(guide,null,x+s*1.6,1.6,6.1,1,1,1)
      glass.shape(lens,null,x,3.45,6.1,.6,.15,.05)
    }
    sign(scene,'COLD STORE  /  ANSEL FISH',35,5.4,6.06,6.4,.8,'#d8dde0','#1f2d36')
    const unit=tint(new T.BoxGeometry(2.4,.6,2),0x6d777c,(x,y)=>y>0?1.14:.53)
    for(const x of [30,34,38]) b.shape(unit,null,x,7.8,-2,1,1,1)
    const containers=[[0xb24a2c,0],[0x3d6f8e,1],[0xd9a441,2],[0x4e7a52,3]]
    for(const [i,[,x,z,w,d,h]] of extra.filter(e=>e[0]==='cargo' && e[2]>-27).entries()) {
      for(let y=1.3;y<h;y+=2.6) {
        metal.box(containers[(i+y|0)%4][0],x,y,z,w,2.58,d)
        box(0x2a3136,x,y+1.27,z,w+.06,.08,d+.06)
      }
    }

    // Warehouses with sawtooth roofs.
    for(const [z0,z1] of [[14,30],[34,45]]) {
      const z=(z0+z1)/2, d=z1-z0
      if(z0===34) brick.box(0xc98d72,-25,3,z,10,6,d)
      for(let x=-30;x<-20;x+=2.5) {
        metal.shape(gable,0x6a747a,x+1.25,6,z,d,1.6,2.5,turn(0,1,0,Math.PI/2))
        glass.box(0x3a4a52,x+.15,6.6,z,.05,.9,d-.4)
      }
      for(const [zz,r] of [[z0-.22,Math.PI],[z1+.22,0]])
        sign(scene,z0===14?'W1':'W2',-28,4.5,zz,1.6,1.2,'#e3dccb','#2a2f33').rotation.y=r
    }
    box(0x24292d,-25,5.7,22,9.6,.1,15.6)
    // Timber trusses and purlins under the roof of W1.
    for(let z=15.3;z<29;z+=2.68) wood.box(0x5a4632,-25,5.5,z,9.6,.24,.16)
    for(const x of [-27.4,-22.6]) wood.box(0x4a3a2c,x,5.34,22,.14,.12,15.6)
    art.shade('vignette',-25,5.62,22,9.6,15.6,0,Math.PI/2)
    // Pallets: three runners below spaced boards.
    for(const z of [18,22,26]) {
      for(const x of [-.9,0,.9]) wood.box(0x5a4632,-25.6+x,.09,z,.12,.18,1.2)
      for(let i=0;i<5;i++) wood.box(0x8a745c,-25.6,.2,z-.5+i*.25,2,.04,.18)
    }
    pendant(-25,5.38,20.66,.9)
    art.light('pool',-25,.03,20.66,7,7,0,-Math.PI/2)

    // Coast road, gatehouse and the town climbing the hill behind it.
    const road=new T.BoxGeometry(150,.02,8,1,1,3)
    tint(road,0xaab0b6,(u,v,w,i)=>{
      if(Math.abs(w)>3) return .65
      road.attributes.position.setZ(i,Math.sign(w)*3.76)
      return 1
    })
    wet.shape(road,null,-28,.01,61,1,1,1)
    const kerb=new T.BoxGeometry(150,.05,.25,1,2,1)
    tint(kerb,0xf4f6f8,(u,v,w,i)=>{
      if(v>0) kerb.attributes.position.setZ(i,w*.82)
      return v>0?1.36:v<0?.44:.85
    })
    kerb.computeVertexNormals()
    for(const z of [56.9,65.1]) wet.shape(kerb,null,-28,.02,z,1,1,1)
    const stripe=new T.Color(0xd8d4c4).multiplyScalar(10)
    for(let x=-100;x<44;x+=5) wet.shape(dash,stripe,x,.024,61,2.2,1,.15)
    plate.box(0x3c4a52,6.6,1.3,-9.6,1.6,2.6,1.8)
    box(0x1b2227,6.6,2.66,-9.6,1.9,.12,2.1)
    for(const [x,z,yaw] of [[6.6,-8.694,0],[6.6,-10.506,Math.PI],[7.406,-9.6,Math.PI/2]]) {
      art.glow('lit',x,1.75,z,1,1.1,yaw)
      box(0x9aa2a8,x,1.16,z,yaw===Math.PI/2?.12:1.16,.06,yaw===Math.PI/2?1.16:.12)
    }
    art.quad('tower',5.794,1.1,-9.6,.95,2.14,-Math.PI/2)
    for(const x of [.1,4.9]) box(0x2a3136,x,1.65,-12.1,.14,3.3,.14)
    box(0x2a3136,2.5,3.3,-12.1,5,.14,.14)
    sign(scene,'CUSTOMS GATE',2.5,2.9,-12,2.6,.45,'#b8352a','#fff2dc')
    // Blend each slope into the flat ground. The road cuts into the lowest bank.
    function hillside(west,k) {
      const h=west?2.6:3,depth=west?100:142
      const far=west?33.5+9*k-150:67+10*k-160
      const land=omitFaces(new T.BoxGeometry(1,1,depth,4,1,k===1?8:3),0,1,3)
      tint(land,0x92947c,(x,y,z,i)=>{
        const row=Math.round((x+.5)*4)
        const offset=.28*Math.sin(z*.67+k*5)
        const cut=west&&z>36?Math.min(3,(z-36)*.4):0
        const across=[far,0,1.1+offset,2.6+offset,3.55+offset][row]-cut
        const grade=[0,0,.21,.8,1.02][row]
        land.attributes.position.setXYZ(i,across,y<0?-1:(k-grade)*h,z)
        return y<0?.32:1.3+.19*Math.sin(z*.82+k+row)+1.9*grade*(1-grade)
      })
      land.computeVertexNormals()
      wet.shape(land,null,west?-33.5-9*k:-18,0,west?20:67+10*k,1,1,1,west?null:turn(0,1,0,Math.PI/2))
    }
    for(let k=1;k<4;k++) {
      hillside(true,k)
      hillside(false,k)
    }

    // Close the gables and the underside of the tile overhang.
    function roofEnds(color,long,span,rise) {
      const points=[],colors=[],drop=.25*rise/span,peak=rise-drop
      function face(tone,a,b,c,d) {
        const rgb=new T.Color(tone)
        for(const v of d?[a,b,c,a,c,d]:[a,b,c]) {
          points.push(...v)
          colors.push(rgb.r,rgb.g,rgb.b)
        }
      }
      for(const s of [-1,1]) {
        const wall=s*long/2,edge=s*(span-.25),x=s*(long+.5)/2,z=s*span
        face(color,[wall,0,-edge],[wall,peak,0],[wall,0,edge])
        face(0x503731,[-x,-drop,z],[x,-drop,z],[x,0,z],[-x,0,z])
        face(0x332c28,[-x,peak,0],[x,peak,0],[x,-drop,z],[-x,-drop,z])
        face(0x634439,[x,0,-z],[x,rise,0],[x,peak,0],[x,-drop,-z])
        face(0x634439,[x,rise,0],[x,0,z],[x,-drop,z],[x,peak,0])
      }
      const roof=new T.BufferGeometry()
      roof.setAttribute('position',new T.Float32BufferAttribute(points,3))
      roof.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      roof.computeVertexNormals()
      return roof
    }
    for(let i=0;i<46;i++) {
      const west=i<22, j=west?i:i-22
      const x=west?-38-(j%4)*9-rng()*3:-26+(j%9)*9+rng()*2
      const z=west?-18+(j>>2)*14+rng()*4:72+(j/9|0)*10
      const lift=west?(j%4)*2.6:(j/9|0)*3, w=5+rng()*3, h=5+rng()*4, d=6+rng()*2
      const rise=1.6+rng(), long=west?d:w, deep=west?w:d, span=deep/2+.25
      const rot=west?turn(0,1,0,Math.PI/2):null
      const colour=new T.Color([0xd8cdb8,0xb9c2c2,0xc9a88e,0x9fb0b6][i%4]).multiplyScalar(.96+.12*Math.sin(x*.79+z*.44))
      // The foot of the plaster stays damp. Only the eave walls have a deep shadow at the top.
      const walls=omitFaces(new T.BoxGeometry(long,1,deep,1,lift?2:3,1),2,3)
      const {position,normal}=walls.attributes
      tint(walls,colour,(u,v,w,index)=>{
        const y=v<-.3?-1:v<0?.62:v<.3?h-.43:h
        position.setY(index,y)
        return y<0?.21:y<1?.76:y<h?1.08:normal.getX(index)?.82:.35
      })
      plate.shape(walls,null,x,lift,z,1,1,1,rot)
      plate.shape(roofEnds(colour.multiplyScalar(.82),long,span,rise),null,x,lift+h,z,1,1,1,rot)
      for(const side of [-1,1]) {
        const yaw=west?side*Math.PI/2:side>0?0:Math.PI
        art.quad('tiles',x+(west?side*span/2:0),lift+h+rise/2,z+(west?0:side*span/2),long+.5,Math.hypot(rise,span),yaw,Math.atan2(rise,span)-Math.PI/2)
      }
      for(let k=0;k<3;k++) {
        const lit=rng()<=.55 && rng()<.8, pane=lit?art.glow:art.quad
        if(west) pane(lit?'lit':'window',x+w/2+.012,lift+h*.6,z-d/2+1+k*(d-2)/2,.9,1.3,Math.PI/2)
        else pane(lit?'lit':'window',x-w/2+1+k*(w-2)/2,lift+h*.6,z-d/2-.012,.9,1.3,Math.PI)
      }
      art.quad('door',west?x+w/2+.014:x,lift+1.07,west?z:z-d/2-.014,1,2.14,west?Math.PI/2:Math.PI)
    }
    const steeple=tint(new T.BoxGeometry(4,20,4,1,3,1),0xd5d0c4,(x,y)=>y>9?.54:y<0?.61:1.04)
    plate.shape(steeple,null,-58,10,40,1,1,1)
    const slate=tint(spire.clone(),0x4b5a62,(x,y)=>.68+.58*y)
    plate.shape(slate,null,-58,20,40,4.4,7,4.4)
    lights.push(glow(scene,-58,27.4,40,0xff3a1f,2))
    for(const [x,z,c] of [[78,-70,0xff3a22],[104,-52,0x2bff7c]]) {
      cement.box(0x4b5355,x,SEA+1.5,z,3,3,3)
      glow(scene,x,SEA+5,z,c,5)
    }
    // Harbour tug alongside the outer quay.
    const tug=group(scene,52,SEA,-6)
    const tugHull=batch(tug)
    const dark=0x1f2a30,scarlet=0xb8352a
    const tugPlates=plating([
      [6.8,.09,.36],[6.47,.85,.29],[5.65,1.54,.16],[4.1,1.83,.03],[3.45,1.85],[-3.53,1.85],[-4.25,1.58,.035],[-4.55,.89,.055]
    ],[
      [-.2,.87,.9,dark,.43],[.21,.945,.985,dark,.75],[1.13,.98,.99,dark,1.38,.59],[1.58,.97,.99,dark,.66,1],
      [1.6,1,1,scarlet,.58,1],[1.755,1,1,scarlet,1.16,1],[1.8,.98,.994,scarlet,.93,1]
    ])
    tugHull.shape(tugPlates,null,0,0,0,1,1,1,turn(0,1,0,Math.PI))
    const pilot=casing(0xe9e6df,[
      [1.79,2.32,2.96,.2],[2.04,2.31,2.96,.96],[2.57,2.29,2.95,.89],[2.65,2.26,2.93,.58],
      [3.37,2.31,3,.24],[3.41,2.45,3.12,.32],[3.52,2.45,3.12,1.08],[3.6,2.34,3.06,.94]
    ])
    tugHull.shape(pilot,null,0,0,1,1,1,1)
    const profile=[[.29,-.58],[.32,-.35],[.34,.68],[.34,.8],[.285,.8],[.285,-.35]]
    const stack=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),18)
    const soot=[.27,1,.69,.34,.06,.03]
    tugHull.shape(tint(stack,scarlet,(x,y,z,i)=>soot[i%soot.length]),null,0,4,2.2,1,1,1)
    const tyre=tint(new T.TorusGeometry(.175,.075,4,8),0x111111,(x,y,z)=>.18+5*Math.hypot(x,y)+y+2*z)
    for(let i=0;i<8;i++) tugHull.shape(tyre,null,1.85,1.1,-3.5+i,1,1,1.8,turn(0,1,0,Math.PI/2))
    marinePaint(tugHull)
    glow(tug,0,4.8,2.2,0xfff1d0,1.2)
    glow(tug,1.3,3.2,-1,0x29ff7a,.9)

    brick.finish(brickMap,2.6)
    // Dock timbers are first in this batch. Keep the default projection on the buildings.
    skin(wood,'planks').geometry.attributes.uv.array.set(timberUV)
    skin(plate,'steel',{metres:1.5,sheen:.7})
    skin(wet,'asphalt',{polish:[.022,.66,0],stain:[.3,.24,.26,0],wet:harbour.lamps.length})
    skin(lime,'plaster')
    art.finish()

    return (s,t)=>{
      ripple.offset.set(t*.012,t*.02)
      boat.position.y=SEA+Math.sin(t*1.3)*.07
      boat.rotation.set(Math.sin(t*1.1)*.025,0,Math.sin(t*.8)*.04)
      moor()
      tug.position.y=SEA+Math.sin(t*.9+1)*.06
      tug.rotation.z=Math.sin(t*.7)*.02
      radar.rotation.y=t*2.1
      // The lights of the two far rooms also serve the slip and the net shed, because more lights cost time in each pixel.
      const {clamp}=T.MathUtils, {x,z}=s.player
      const near=clamp((z-30)/6,0,1)*clamp((x-12)/6,0,1)
      chartLamp.position.set(...near?[36.5,-.9,45]:[-7,5.5,-33])
      chartLamp.intensity=near?26*near:14
      chartLamp.distance=near?16:9
      officeLamp.position.set(...near?x>30?[43,-.9,45]:[24.4,2.3,46]:[-13,3.2,1])
      officeLamp.intensity=near?near*(x>30?20*clamp((x-30)/5,0,1):7*clamp((30-x)/3,0,1)):16
      // Crane cycle: lower onto hatch two, lift, cross over the quay and return.
      const k=(t%36)/36, out=k<.3?0:k<.45?(k-.3)/.15:k<.8?1:1-(k-.8)/.2
      trolley.position.z=-32.5+out*12
      const drop=k<.12?k/.12:k<.24?1-(k-.12)/.12:0
      hoist.position.y=-1-drop*7.2
      ropes.scale.y=1+drop*7.2
      lamp.rotation.y=s.stage>=4?t*.4:t*.9
      const signal=s.stage>=4?(Math.sin(t*9)>0 && t%3<1.8?1:.15):1
      beamMaterial.uniforms.opacity.value=.3*signal
      lampGlow.material.opacity=.4+.6*signal
      for(const [i,pivot] of lamps.entries()) {
        pivot.rotation.x=Math.sin(t*1.7+i)*.09
        pivot.rotation.z=Math.cos(t*1.3+i*2)*.07
      }
      for(let i=0;i<cloth.count;i++) {
        const x=rest[i*3]+1.1
        cloth.setZ(i,Math.sin(t*6-x*2.4)*.16*x)
        cloth.setX(i,rest[i*3]-Math.abs(Math.sin(t*6-x*2.4))*.03*x)
      }
      cloth.needsUpdate=true
    }
  }
}
