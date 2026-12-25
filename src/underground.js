// Chapter 6. The lab is carved as rooms [x0,z0,x1,z1,style,ceiling,floor] on a one metre grid.
import { surfaces } from './surfaces.js'
import { weld } from './rocks.js'

// Rock fills every other cell. Collision, walls, floors and ceilings follow from this list.
const east=52,south=62
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b))
const rooms=[
  [-30,54,-12,57,'duct',6.6,4],[-11,50,-6,59,'cave',12,4],[-5,57,6,59,'cave',12],
  [-5,30,24,56,'cave',12],[7,57,24,59,'cave',12],[-1,26,14,29,'cave',9],
  [18,20,20,29,'tunnel',4.4],[-27,16,44,19,'lab',4.4],
  [1,-1,25,14,'lab',5],[5,15,7,15,'lab',3],[19,15,21,15,'lab',3],[9,15,17,15,'lab',3],
  [29,-1,41,14,'lab',5],[34,15,36,15,'lab',3],[26,5,28,7,'lab',3],
  [-20,6,-8,14,'lab',4.4],[-15,15,-13,15,'lab',3],[-24,9,-21,11,'lab',3],
  [-29,28,-15,42,'tunnel',5.2],[-14,34,-6,36,'cave',3.6],
  [-27,20,-25,27,'tunnel',3.6],[-27,-13,-25,15,'tunnel',3.6],
  [-29,-35,50,-14,'hall',9],[34,-13,37,-2,'tunnel',4.4],
  [-31,-34,-30,-30,'tunnel',5.5],[51,-34,52,-30,'tunnel',5.5]
]
const columns=east+32,rows=south+39,plan=new Int8Array(columns*rows).fill(-1)
rooms.forEach(([x0,z0,x1,z1],i)=>{
  for(let z=z0;z<=z1;z++) plan.fill(i,(z+38)*columns+x0+31,(z+38)*columns+x1+32)
})
const room=(x,z)=>x<-31 || x>east || z<-38 || z>south?-2:plan[(z+38)*columns+x+31]

// A wall stone can reach 2.2 m along the wall and 1.65 m behind it.
// Keep the whole stone if either row of cells behind it meets an opening.
function buried(x,z,dx,dz) {
  const along=dx?z:x
  for(let i=Math.round(along-2.2);i<=Math.round(along+2.2);i++) {
    const a=dx?Math.round(x):i,c=dz?Math.round(z):i
    if(room(a,c)>=0 || room(a+dx,c+dz)>=0) return false
  }
  return true
}

// Keep the normals of the complete stone where the wall or floor cuts it.
function exposed(g,visible) {
  const p=g.attributes.position,index=[],order=g.index.array
  for(let i=0;i<order.length;i+=3) {
    const a=order[i],b=order[i+1],c=order[i+2]
    if(visible(p,a) || visible(p,b) || visible(p,c)) index.push(a,b,c)
  }
  return g.clone().setIndex(index)
}

// Soften the light where two panels meet.
function lining(T,color,wall) {
  const g=new T.BoxGeometry(1,1,1,1,wall?3:1,wall?1:3)
  const p=g.attributes.position,base=new T.Color(color),colors=[]
  for(let i=0;i<p.count;i++) {
    const t=wall?p.getY(i):p.getZ(i)
    if(Math.abs(t)<.5) {
      if(wall) p.setY(i,t*2.3)
      else p.setZ(i,t*2.3)
    }
    base.clone().multiplyScalar(Math.abs(t)===.5?.61:1).toArray(colors,3*i)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return g
}

// Keep the exposed sides of a box, including the short returns into doorways.
function shell(g,keep) {
  const n=g.attributes.normal
  g.setIndex(Array.from(g.index.array).filter(i=>keep(n.getY(i),n.getZ(i))))
  g.clearGroups()
  return g
}

function parapet(T,w,h,d) {
  const g=new T.BoxGeometry(w,h,d,1,2),p=g.attributes.position
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    if(!y) p.setY(i,h/2-.018)
    if(y>0) p.setXYZ(i,x-.018*Math.sign(x),y,z-.018*Math.sign(z))
  }
  g.computeVertexNormals()
  return g
}

// Mineral deposits flare at the rock and taper towards the drip.
function formation(T,floor=false) {
  const cone=new T.ConeGeometry(1,1,floor?12:7,floor?4:2,true),p=cone.attributes.position
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(x,z)
    const waist=Math.cos(y*Math.PI)
    // Preserve the six original flats where the player takes cover.
    const width=floor?1-.115*Math.sin(3*a)**2-.028*waist:1-.027*Math.cos(3*a)-waist*(.14+.09*Math.sin(3*a+2*y))
    const lean=waist*(floor?.011:.048)
    p.setXYZ(i,x*width+lean,y,z*width-.5*lean)
  }
  return weld(cone.toNonIndexed())
}

// The duct and its balcony sit four metres above the cavern. A ramp joins them.
const ramp=x=>clamp((6.5-x)/3,0,4)
function ground(x,z) {
  if(z>49.5 && x<-5.5) return 4
  if(z>56.5 && x<6.5) return ramp(x)
  return 0
}
const rock=[]
{
  const rest=Uint8Array.from(plan,v=>v<0)
  for(let j=0;j<rows;j++) for(let i=0;i<columns;i++) {
    if(!rest[j*columns+i]) continue
    let w=1,d=1
    while(i+w<columns && rest[j*columns+i+w]) w++
    grow: for(;j+d<rows;d++) for(let k=0;k<w;k++) if(!rest[(j+d)*columns+i+k]) break grow
    for(let k=0;k<d;k++) rest.fill(0,(j+k)*columns+i,(j+k)*columns+i+w)
    const x=i-31+(w-1)/2,z=j-38+(d-1)/2
    rock.push(['strata',x,z,w,d,40-ground(x,z)])
  }
}
// Visit every wall run: a solid face, or the strip above a lower doorway.
function runs(visit) {
  for(const [x0,z0,x1,z1,style,ceil,floor=0] of rooms) {
    for(const [dx,dz] of [[0,-1],[0,1],[-1,0],[1,0]]) {
      const n=dx?z1-z0:x1-x0
      let from=null,first=0
      for(let k=0;k<=n+1;k++) {
        const x=dx?(dx<0?x0:x1):x0+k,z=dz?(dz<0?z0:z1):z0+k,other=k>n?-3:room(x+dx,z+dz)
        const base=other===-1?floor:other>=0 && rooms[other][5]<ceil?rooms[other][5]:null
        if(base===from) continue
        if(from!==null) {
          // At a doorway each solid face stops just behind the face around the corner. The strip above reaches it.
          const solid=from===floor,trim=j=>{
            const passage=room((dx?(dx<0?x0:x1):x0+j)+dx,(dz?(dz<0?z0:z1):z0+j)+dz)>=0
            return solid?passage?.02:0:passage?0:-.02
          }
          const start=first-.5+trim(first-1),end=k-.5-trim(k),mid=(start+end)/2,long=end-start,low=solid?from:from+.01
          if(dx) visit(style,dx<0?x0-.65:x1+.65,z0+mid,.3,long,low,ceil,dx,0,solid)
          else visit(style,x0+mid,dz<0?z0-.65:z1+.65,long,.3,low,ceil,0,dz,solid)
        }
        from=base
        first=k
      }
    }
  }
}
const steps=[-5,-3,-1,1,3,5].map(x=>['step',x+.5,56,2,1,ramp(x)+1.1])

// Each pressed sheet spans two opposite blades. The first sheet carries the round centre joint.
function impeller(T,centre) {
  const sections=[[0,0,.196,0],[.075,0,.181,0],[.139,0,.139,0],[.184,0,.068,0],
    [.226,-.01,.068,.042],[.54,-.045,.172,.076],[.74,-.037,.206,.079],[.89,.017,.198,.067],[.977,.098,.14,.042]]
  const sheet=new T.BoxGeometry(.024,16,2,1,16,4),p=sheet.attributes.position
  for(let i=0;i<p.count;i++) {
    const row=Math.abs(p.getY(i)),side=p.getY(i)<0?-1:1,u=p.getZ(i)*side
    const [radius,offset,width,pitch]=sections[row]
    let x=p.getX(i),z=offset+width*u
    if(row<4) {
      if(centre) x=x<0?-.25:.155-1.5*(radius*radius+z*z)
      else z*=.5
    } else x+=.035+pitch*(u+.55*(1-u*u))
    // Round the tips to leave the same gap to the rim at every angle.
    const y=row===8?Math.sqrt(radius*radius-z*z)-.02*u*u:radius
    p.setXYZ(i,x,side*y,side*z)
  }
  sheet.computeVertexNormals()
  return sheet
}

// Whole waves across each tile keep the slope continuous at every seam.
function ripples(ctx,rng) {
  const slope=new Float32Array(256*256),wave=new Float32Array(256),step=Math.PI/128
  for(let i=0;i<46;i++) {
    const a=rng()*Math.PI,f=4+28*rng()**2,dx=Math.round(f*Math.cos(a)),dy=Math.round(f*Math.sin(a))
    const phase=rng()*256|0,amp=(.15+.16*rng())/(1+.025*f),fine=.1+.18*rng(),shift=rng()*Math.PI*2
    for(let j=0;j<256;j++) wave[j]=amp*(Math.sin(j*step)+fine*Math.sin(2*j*step+shift))
    for(let y=0,k=0;y<256;y++) for(let x=0;x<256;x++,k++) slope[k]+=wave[(x*dx+y*dy+phase)&255]
  }
  const image=ctx.createImageData(256,256),data=image.data
  for(let i=0;i<slope.length;i++) {
    const s=slope[i],q=Math.max(0,s-1.04)**2,shine=q/(1+.52*q)
    data[4*i]=12+2*s+36*shine
    data[4*i+1]=60+6*s+45*shine
    data[4*i+2]=60+5*s+46*shine
    data[4*i+3]=255
  }
  ctx.putImageData(image,0,0)
}

// The lamp and the shade of the bank stay put while the ripples drift past.
function sump(T) {
  const g=new T.PlaneGeometry(10,12,8,8).rotateX(-Math.PI/2),p=g.attributes.position,colors=[]
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),z=p.getZ(i),edge=Math.min(1,(5-Math.abs(x))*.7,(6-Math.abs(z))*.7)
    const lit=1/(1+.18*(x*x+z*z))**2
    colors.push(.31+.38*edge+.48*lit,.24+.47*edge+1.06*lit,.32+.41*edge+.88*lit)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return g
}

// The centre of one spoke extends through the wheel into the pump.
function spoke(T,shaft) {
  const n=shaft?5:2,g=shell(new T.BoxGeometry(1,n,1,1,n),y=>!y),p=g.attributes.position
  for(let i=0;i<p.count;i++) {
    const y=p.getY(i),end=Math.abs(y)===n/2,hub=shaft && Math.abs(y)<1
    const x=hub?(p.getX(i)<0?-.044:.11):p.getX(i)*(shaft?.054:.044)
    p.setXYZ(i,x,Math.sign(y)*(end?.616:hub?.075:.103),p.getZ(i)*(end?.057:hub?.18:.09))
  }
  g.computeVertexNormals()
  return g
}

// Cut the tube ends on the bisector of each turn. The last end has a cap.
function returnPipe(T,length,top,base) {
  const g=new T.CylinderGeometry(.12,.12,length,8,1,!!top),p=g.attributes.position
  if(!top) shell(g,y=>y>=0)
  for(let i=0;i<p.count;i++) {
    const y=p.getY(i),cut=y>0?top:base
    if(cut) p.setY(i,y+cut[0]*p.getX(i)+cut[1]*p.getZ(i))
  }
  return g
}

function build({scene,T,b,granite,metal,glass,cement,glow,group,mesh,sign,batch,texture,rng,lights,sky,sun,ambient,bevel,panelGlow}) {
  const {box,beam}=b
  const steel=0x39424a,black=0x121518,dark=0x2b3336,hazard=0xd9a520,teal=0x2f7f86
  const turn=(y,x=0,z=0)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ'))
  const drum=new T.CylinderGeometry(1,1,1,14),tyre=new T.CylinderGeometry(1,1,1,8),spike=formation(T),ring=new T.TorusGeometry(1,.08,6,20)
  // No sky reaches this far down. The sun stays as a shadowless fill from above.
  scene.background=new T.Color(0x05080b)
  scene.fog?.color.set(0x0a1015)
  if(scene.fog) scene.fog.density=.012
  if(sky) sky.visible=false
  if(sun) {
    sun.castShadow=false
    sun.intensity=.5
    sun.color.set(0xc6d8f2)
  }
  if(ambient) {
    ambient.intensity=1.5
    ambient.color?.set(0x9db0c4)
    ambient.groundColor?.set(0x8a8f94)
  }
  for(const [color,power,reach,x,y,z] of [[0xbfe4ff,14,15,-28.6,5.4,55.5],[0x38e0c8,46,28,17.5,2.4,51.5],
    [0xffd9a0,46,22,13,4,6],[0xffb060,110,38,36,6.5,-24]]) {
    const light=new T.PointLight(color,power,reach)
    light.position.set(x,y,z)
    scene.add(light)
  }
  // An earlier texture used these random values. Skip them, so that all objects keep their places.
  for(let i=0;i<31478;i++) rng()
  const stone=batch(scene),pane=batch(scene),gear=batch(scene)
  const {skin:finishWith,paint,atlas,decals}=surfaces(texture,6061)
  const boxes={colours:['#c9b88a','#8a6a2e','#3f6a5a','#7d4630','#54606a','#d8d2c0'],back:'#15181a',lean:false,min:.03,max:.05}
  const closeup=draw=>(ctx,w,h)=>{
    ctx.scale(1.5,1.5)
    draw(ctx,w/1.5,h/1.5)
  }
  // Instrument faces, tape boxes, papers and light pools share one texture.
  const sheet=atlas(1024,[
    ['breaker',192,256,paint.fuses({label:'CCTV  POWER',cols:5,rows:3})],
    ['locker',128,224,paint.locker({base:[84,96,100]})],
    // Tape machine: two wells for the reels above a head block and a meter bridge.
    ['deck',256,192,(ctx,w,h)=>{
      ctx.save()
      ctx.translate(0,h*.6)
      paint.panel({dials:3,face:[58,64,68]})(ctx,w,h*.4)
      ctx.restore()
      ctx.fillStyle='#3a4246'
      ctx.fillRect(0,0,w,h*.6)
      ctx.fillStyle='#ffffff2e'
      ctx.fillRect(0,0,w,3)
      for(const x of [w/2-67,w/2+67]) {
        ctx.fillStyle='#15191b'
        ctx.beginPath()
        ctx.arc(x,69,46,0,7)
        ctx.fill()
        ctx.strokeStyle='#ffffff40'
        ctx.lineWidth=2
        ctx.beginPath()
        ctx.arc(x,69,47,.6,2.6)
        ctx.stroke()
      }
      ctx.fillStyle='#1c2022'
      ctx.fillRect(w/2-17,54,34,58)
      ctx.fillStyle='#b9c0c4'
      ctx.fillRect(w/2-11,90,22,14)
      ctx.fillStyle='#d9d3bd'
      ctx.fillRect(w/2-15,8,30,12)
    }],
    ['board',256,160,paint.board({head:'TAKES',cork:[122,112,98],frame:[60,66,70]})],
    ['reel',128,128,paint.reel()],
    ['rim',16,16,(ctx,w,h)=>{
      ctx.fillStyle='#3a2a20'
      ctx.fillRect(0,0,w,h)
    }],
    ['vu',256,128,paint.panel({dials:4,face:[40,46,50]})],
    ['lines',256,128,paint.panel({dials:3,face:[46,52,50],lamps:['#3ad6a0','#ffa238','#3ad6a0']})],
    ['screen',160,128,paint.screen({head:'FORTRESS 20:10'})],
    ['foam',128,128,paint.grille({base:[74,53,80],holes:true})],
    ['pool',128,128,paint.soft({colour:[255,196,128],alpha:.5})],
    ['order',96,128,paint.sheet({head:'ORDER 0412',stamp:'TAKE 7'})],
    ['script',96,128,paint.sheet({rows:14,page:'#e9e2cf'})],
    ['stencil',192,128,paint.stencil({base:[85,96,61],lines:['LAB 9','FORTRESS'],boards:5,mark:'09'})],
    ['wash',64,128,paint.soft({colour:[255,190,120],alpha:.42,shape:'band'})],
    ['gauges',384,192,closeup(paint.panel({dials:3}))],
    ['hazard',288,144,closeup(paint.stencil({base:[217,165,32],ink:'#1c1c1c',lines:['DANGER','440 V'],hazard:true}))],
    ['grille',384,288,paint.grille({base:[58,64,68]})],
    ['speaker',96,96,paint.grille({base:[40,44,46],holes:true})],
    ['plate',128,96,paint.plate({text:'LAB 9',small:'POWER'})],
    ['cradle',128,96,paint.plate({text:'MASTER',small:'REEL 0412',base:[143,47,26]})],
    ['tapes',256,64,paint.spines(boxes)],
    ['tapes2',256,64,paint.spines(boxes)],
    ['shadow',64,64,paint.soft({alpha:.55})],
    ['keys',128,64,(ctx,w,h)=>{
      ctx.fillStyle='#20262a'
      ctx.fillRect(0,0,w,h)
      ctx.fillStyle='#d8d2c0'
      for(let row=0;row<4;row++) for(let i=0;i<(row===3?1:10);i++) {
        ctx.beginPath()
        ctx.roundRect(row===3?30:7+i*11.6+row*2.5,5+row*15,row===3?68:8.6,10,3)
        ctx.fill()
      }
    }]
  ])
  const art=decals(scene,sheet)
  const skin={lab:cement,tunnel:cement,hall:cement,duct:gear,cave:stone}
  const tone={lab:[0xd4dadd,0x8d979c,0xc3c9cc],tunnel:[0x7d8387,0x5b6063,0x6f7477],hall:[0x8c9193,0x666b6d,0x777c7e],
    duct:[0x59646b,0x414b52,0x525d64],cave:[0x5d534b,0x4b433d,0x514942]}
  const rockFace=weld(new T.DodecahedronGeometry(1))
  const sides={duct:lining(T,tone.duct[0],true),cave:lining(T,tone.cave[0],true)}
  const wall=shell(new T.BoxGeometry(),(y,z)=>!y && z>=0),lintel=shell(new T.BoxGeometry(),(y,z)=>y<=0 && z>=0)
  const plane=new T.PlaneGeometry(),stripe=plane.clone().rotateX(-Math.PI/2)
  rooms.forEach(([x0,z0,x1,z1,style,ceil,floor=0],i)=>{
    const x=(x0+x1)/2,z=(z0+z1)/2,w=x1-x0+1,d=z1-z0+1
    // A low ceiling stops just inside the taller room beside it.
    const inset=(dx,dz)=>{
      for(let k=dx?z1-z0:x1-x0;k>=0;k--) {
        const other=room(dx?(dx<0?x0:x1)+dx:x0+k,dz?(dz<0?z0:z1)+dz:z0+k)
        if(other<0 || rooms[other][5]<=ceil) return 0
      }
      return .02
    }
    const west=inset(-1,0),right=inset(1,0),north=inset(0,-1),back=inset(0,1)
    if(style==='duct') {
      gear.shape(lining(T,tone.duct[2],false),null,x+(west-right)/2,ceil+.2,z,w-west-right,.4,d)
      gear.shape(lining(T,tone.duct[1],false),null,x,floor-.2,z,w,.4,d)
      return
    }
    skin[style].box(tone[style][2],x+(west-right)/2,ceil+.2,z+(north-back)/2,w-west-right,.4,d-north-back)
    // The ramp, the dock and its tunnel mouths get their own floors below.
    if(style==='cave') {
      if(i!==2) stone.box(tone.cave[1],x,floor-.2,z,w,.4,d)
    } else if(style!=='hall' && i<24) cement.shape(stripe,tone[style][1],x,floor,z,w,1,d)
  })
  runs((style,x,z,w,d,from,ceil,dx,dz,solid)=>{
    const inward=turn(Math.atan2(-dx,-dz)),span=dx?d:w
    if(sides[style] && solid) skin[style].shape(sides[style],null,x,(from+ceil)/2,z,w,ceil-from,d)
    else skin[style].shape(solid?wall:lintel,tone[style][0],x,(from+ceil)/2,z,span,ceil-from,.3,inward)
    if(style==='lab' && solid) b.shape(plane,teal,x-dx*.156,from+1.05,z-dz*.156,span,.12,1,inward)
    if(style!=='cave') return
    // The centre sits .65 m behind the face. Rotation about its normal preserves depth.
    const face=solid && exposed(rockFace,(p,i)=>dx*p.getX(i)+dz*p.getZ(i)<-.65)
    // Boulders break up the flat cave faces. They stay within the wall thickness of the player.
    for(let u=1.1-Math.max(w,d)/2;u<Math.max(w,d)/2;u+=2.3) for(let y=1.2;y<ceil-from+.5;y+=3.1) {
      const lump=1.5+rng()*.6,shade=rng()<.5?0x62574e:0x54493f,rise=from+y+rng(),tall=1.7+rng()*.5,lean=rng()
      const a=x+dx*.5+(dx?0:u),c=z+dz*.5+(dz?0:u)
      // Keep the wall clear behind the intercom panel, the wing sign and the balcony lamp.
      if([[6,2.3,25.7,3],[19,5.3,29.5,2.9],[-8.5,6.6,49.6,1.6]].some(([u,v,w,r])=>Math.abs(a-u)<r && Math.abs(rise-v)<2.1 && Math.abs(c-w)<1)) continue
      const surface=solid && buried(a,c,dx,dz)?face:rockFace
      stone.shape(surface,shade,a,rise,c,dx?1:lump,tall,dz?1:lump,dx?turn(0,lean):turn(0,0,lean))
    }
  })

  function fan(x,y,r,pairs,tint) {
    const side=x<0?1:-1,rotor=group(scene,x,y,55.5),blades=batch(rotor)
    const sheet=impeller(T,false)
    for(let i=0;i<pairs;i++) blades.shape(i?sheet:impeller(T,true),0x384650,0,0,0,1,r,r,turn(side<0?Math.PI:0,i*Math.PI/pairs))
    blades.finish().castShadow=false

    // The flange reaches the wall at the back and turns in around the blade tips.
    const section=[[1.09,-.25],[1.083,.14],[1.067,.19],[1.018,.19],[1,.14],[1,-.23]]
    const lip=new T.LatheGeometry(section.map(([width,h])=>new T.Vector2(width*r,h)),48)
    gear.shape(lip,0x596972,x,y,55.5,1,1,1,turn(0,0,-side*Math.PI/2))
    const opening=new T.CircleGeometry(1.014*r,48),colors=[],light=new T.Color(tint)
    for(let i=0;i<opening.attributes.position.count;i++) {
      const shade=i?.57+.12*opening.attributes.position.getY(i)/r:1
      light.clone().multiplyScalar(shade).toArray(colors,3*i)
    }
    opening.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    glass.shape(opening,null,x-side*.215,y,55.5,1,1,1,turn(side*Math.PI/2))
    // The intake guard is in front of the blades. The exhaust bars are behind them.
    for(const offset of side>0?[-.8,0,.8]:[-1.6,1.6]) {
      const span=2*Math.sqrt((1.05*r)**2-offset*offset)
      gear.shape(bevel(.05,side>0?.05:.08,span,.011),0x50616b,x+(side>0?.2:.1),y+offset,55.5,1,1,1)
    }
    return rotor
  }

  // Vent duct. The intake fan turns behind the spawn.
  // Only the open profile is visible. Both ends meet the ceiling frame or the floor.
  const rib=new T.PlaneGeometry(.12,1,5),{position:ribs,normal:normals}=rib.attributes
  for(let i=0;i<ribs.count;i++) {
    const j=i%6,s=j<3?-1:1,k=Math.min(j,5-j)
    ribs.setXYZ(i,s*(k===2?.046:.06),ribs.getY(i),[-.06,.046,.06][k])
    normals.setXYZ(i,k===2?0:s,0,k===2?1:0)
  }
  for(let x=-29;x<-11;x+=2) {
    for(const z of [53.56,57.44]) gear.shape(rib,0x66747c,x,5.25,z,1,2.5,1,z>55.5?turn(Math.PI):null)
    gear.shape(rib,0x66747c,x,6.54,55.5,1,4,1,turn(0,Math.PI/2))
  }
  // Long folds stiffen the sheet metal between the frames.
  const fold=bevel(19,.07,.06,.014)
  for(const z of [53.53,57.47]) for(const y of [4.75,5.75]) gear.shape(fold,0x4e5b63,-21,y,z,1,1,1)
  gear.shape(bevel(19,.018,1.4,.006),0x303b42,-21,4.009,55.5,1,1,1)
  const tread=new T.BoxGeometry(.055,.014,1.4),edge=tread.attributes.position
  for(let i=0;i<edge.count;i++) if(edge.getY(i)>0) edge.setX(i,.56*edge.getX(i))
  tread.computeVertexNormals()
  shell(tread,y=>y>-.99)
  for(let x=-29.5;x<-12;x+=.5) gear.shape(tread,0x414c53,x,4.022,55.5,1,1,1)
  const intake=fan(-30.25,5.3,1.185,3,0xcfe8ff)
  panelGlow(scene,-30,5.3,55.5,5,5,0xbfe4ff,.22).rotation.y=Math.PI/2
  // The sign stands on a plate in front of the duct ribs.
  gear.shape(bevel(2.76,.56,.06,.014),dark,-24,5.75,53.64,1,1,1)
  sign(scene,'VENT 3  /  INTAKE',-24,5.75,53.675,2.6,.42,'#2c3438','#e9c38f')
  for(const [z,lean] of [[53.9,.5],[54.6,.8],[57.1,-.6]]) beam(steel,-11.6,4,z,-11.2+Math.abs(lean),6.3,z+lean,.035)
  for(let i=0;i<4;i++) gear.box(i%2?black:hazard,-12,4.015,54+i,.9,.03,1)
  const lens=bevel(.5,.13,.2,.018),colours=[]
  for(let i=0;i<lens.attributes.position.count;i++) {
    new T.Color(lens.attributes.normal.getY(i)<0?0xffe2b0:0x374249).toArray(colours,3*i)
  }
  lens.setAttribute('color',new T.Float32BufferAttribute(colours,3))
  for(const x of [-18,-13]) {
    glass.shape(lens,null,x,6.535,55.5,1,1,1)
    panelGlow(scene,x,6.45,55.5,1.6,1.3,0xffc27a,.43).rotation.x=Math.PI/2
  }

  // Balcony, parapet and the ramp down to the cavern floor.
  stone.box(tone.cave[0],-5.65,1.995,53,.344,4.01,7)
  cement.shape(parapet(T,1,1.124,7),0x7d8387,-6,4.562,53,1,1,1)
  beam(0x68767f,-6,5.17,49.6,-6,5.17,56.4,.049)
  // Vertical ends meet both landings. The top follows the same plane as ground().
  const slope=lining(T,tone.cave[1],false).scale(12,.4,3),points=slope.attributes.position
  for(let i=0;i<points.count;i++) points.setY(i,points.getY(i)-points.getX(i)/3)
  slope.computeVertexNormals()
  stone.shape(slope,null,.5,1.8,58,1,1,1)
  for(const [,x,z,w,d,h] of steps) {
    cement.shape(parapet(T,w,h,d),0x7d8387,x,h/2,z,1,1,1)
    gear.shape(stripe,hazard,x,h+.004,z,w-.04,1,.2)
  }
  sign(scene,'LABORATORY  9',-5.475,2.3,53,5.2,1.1,'#1a2228','#cfd8dc').rotation.y=Math.PI/2
  glass.box(0xffcd8f,-8.5,6.6,49.56,.9,.25,.124)
  panelGlow(scene,-8.5,6.6,49.64,2.6,1.9,0xffa850,.55)

  // Cavern: sump lake, pumps, stalactites and the intercom bay.
  const ripple=texture(256,ctx=>ripples(ctx,rng))
  ripple.wrapS=ripple.wrapT=T.RepeatWrapping
  ripple.repeat.set(2,2.4)
  mesh(scene,sump(T),new T.MeshBasicMaterial({map:ripple,color:0x9ffff0,vertexColors:true}),17.5,.05,51.5)
  const bank=exposed(rockFace,(p,i)=>.12+.3*p.getY(i)>0)
  for(let i=0;i<40;i++) {
    const side=i%4,u=rng()*(side<2?10:12)-(side<2?5:6),r=.5+rng()*.45
    stone.shape(bank,0x3f3833,17.5+(side<2?u:side===2?-5:5),.12,51.5+(side<2?(side?6:-6):u),r,.3,r*.8,turn(i))
  }
  const foam=new T.RingGeometry(.927,1,18).rotateX(-Math.PI/2),lip=foam.attributes.position,foamTint=[]
  for(let i=0;i<lip.count;i++) {
    const a=Math.atan2(lip.getZ(i),lip.getX(i)),f=.4+.34*Math.sin(4*a)+.22*Math.cos(7*a)
    lip.setXYZ(i,lip.getX(i)*(1+.038*f),0,lip.getZ(i)*(1+.038*f))
    foamTint.push(.009+.046*f,.061+.175*f,.062+.148*f)
  }
  foam.setAttribute('color',new T.Float32BufferAttribute(foamTint,3))
  // Three tangent sections share the same bore. The straight ends enter the pump and the water.
  const inlet=new T.Vector3(11.5,1.5,0),bend=new T.Vector3(13,1.2,0),outlet=new T.Vector3(13.3,-.1,0)
  const top=bend.clone().lerp(inlet,.12),bottom=bend.clone().lerp(outlet,.14)
  const pipes=[new T.LineCurve3(inlet,top),new T.QuadraticBezierCurve3(top,bend,bottom),new T.LineCurve3(bottom,outlet)]
    .map((path,i)=>new T.TubeGeometry(path,i===1?4:1,.13,12))
  const body=bevel(1.6,1.8,3,.023),cover=parapet(T,1.7,.08,3.1),foot=shell(parapet(T,1.8,.1,3.2),y=>y>=0)
  const flange=new T.CylinderGeometry(1,1,1,10),indicator=shell(parapet(T,.1,.044,.3),y=>y>=0)
  const enamel=[],signal=[]
  for(let i=0;i<body.attributes.position.count;i++) {
    new T.Color(0x4a7564).multiplyScalar(.81+.31*body.attributes.position.getY(i)).toArray(enamel,3*i)
  }
  for(let i=0;i<indicator.attributes.position.count;i++) {
    const y=indicator.attributes.position.getY(i)
    new T.Color(0x6affb8).multiplyScalar(y>.018?1:y>0?.54:.16).toArray(signal,3*i)
  }
  body.setAttribute('color',new T.Float32BufferAttribute(enamel,3))
  indicator.setAttribute('color',new T.Float32BufferAttribute(signal,3))
  for(const z of [48,53.5]) {
    gear.shape(body,null,11,.9,z,1,1,1)
    art.quad('gauges',10.194,1.25,z+.75,1.1,.55,-Math.PI/2)
    art.quad('hazard',11.806,1.25,z,.9,.45,Math.PI/2)
    b.shape(foot,steel,11,.05,z,1,1,1)
    b.shape(cover,0x222b2e,11,1.84,z,1,1,1)
    for(const pipe of pipes) gear.shape(pipe,0x65787a,0,0,z,1,1,1)
    for(const [u,v,tilt] of [[11.9,1.42,Math.atan(5)],[13.14,.6,Math.atan(.3/1.3)]]) b.shape(flange,steel,u,v,z,.21,.07,.21,turn(0,0,tilt))
    for(const r of [.24,.44]) glass.shape(foam,null,13.3,.056,z,r,1,r,turn(r*9))
    b.shape(returnPipe(T,9.8,z===48?[0,0]:[0,1]),0x536769,11,6.7,z-.8,1,1,1)
    glass.shape(indicator,null,10.18,1.68,z+1,1,1,1,turn(0,0,Math.PI/2))
  }
  const angle=Math.atan(1.2/8),cut=Math.tan((Math.PI/2-angle)/2)
  b.shape(returnPipe(T,21.7,[0,-1],[cut,0]),0x536769,11,11.6,41.85,1,1,1,turn(0,Math.PI/2))
  b.shape(returnPipe(T,Math.hypot(8,1.2),null,[0,cut]),0x536769,15,11.6,30.4,1,1,1,turn(angle,0,-Math.PI/2))
  const grip=new T.TorusGeometry(1,.078,5,26),shaft=spoke(T,true),bar=spoke(T,false)
  const wheels=[48,53.5].map(z=>{
    const wheel=group(scene,10.1,1,z-.6),rim=batch(wheel)
    rim.shape(grip,0x2c3234,0,0,0,.62,.62,.62,turn(Math.PI/2))
    for(let i=0;i<3;i++) rim.shape(i?bar:shaft,0x97462c,0,0,0,1,1,1,turn(0,i*Math.PI/3))
    rim.finish().castShadow=false
    return wheel
  })
  const spire=formation(T,true),base=rockFace.clone(),skirt=base.attributes.position,shade=[]
  for(let i=0;i<skirt.count;i++) {
    const y=skirt.getY(i)
    if(y<0) skirt.setY(i,y*1.5)
    new T.Color(0x4b433d).multiplyScalar(.53+.53*y).toArray(shade,3*i)
  }
  base.setAttribute('color',new T.Float32BufferAttribute(shade,3))
  base.computeVertexNormals()
  for(const [x,z,h] of [[5,50,3.4],[16.5,38,3.8],[-2,47.5,2.6]]) {
    stone.shape(spire,0x60594e,x,h/2,z,.85,h,.85)
    stone.shape(base,null,x,.2,z,1,.4,1)
  }
  for(let i=0;i<34;i++) {
    const x=-3+rng()*26,z=31+rng()*27,h=1.2+rng()*3.2
    stone.shape(spike,i%3?0x5d534b:0x6a5d52,x,12-h/2,z,.3+h*.13,h,.3+h*.13,turn(i,Math.PI))
    if(i<22) stone.stone(0x514942,-3+rng()*26,12,31+rng()*27,2+rng()*2,.7+rng()*.6,2+rng()*2,turn(i))
  }
  box(black,6,2.3,25.62,3.2,1.5,.14)
  art.quad('speaker',4.95,2.45,25.694,.8,.8)
  art.quad('lines',6.45,2.5,25.694,1.9,.95)
  for(let i=0;i<6;i++) glass.box(i%3?0x3ad6a0:0xffa238,5.6+i*.34,1.8,25.7,.12,.06,.03)
  beam(black,7.4,3,25.6,7.4,8.9,25.6,.04)
  beam(black,7.4,8.9,25.6,19,8.9,29.6,.04)
  sign(scene,'LAB  WING',19,5.3,29.53,3,.7,'#d4dadd','#1a2228')
  glass.box(0xf2fbff,19,4.55,29.56,2.6,.12,.06)
  glow(scene,19,4.4,29.9,0xdff4ff,3).material.opacity=.5
  // The exhaust fan closes the view down the duct and lights the lake below it.
  cement.shape(bevel(.55,7,7,.045),0x5b6063,24.225,7.5,55.5,1,1,1)
  const exhaust=fan(23.7,7.5,2.9,2,0xbff7ee)
  panelGlow(scene,23.44,7.5,55.5,11,11,0x8ffff0,.18).rotation.y=-Math.PI/2
  const bat=new T.BufferGeometry()
  const wings=[]
  for(const s of [-1,1]) {
    const edge=[[0,0,-.1],[s*.16,.03,-.075],[s*.34,.03,.04],[s*.2,.018,.02],[s*.14,.01,.07],[s*.08,.01,.048],[0,0,.1]]
    if(s<0) edge.reverse()
    for(let i=0;i<edge.length;i++) wings.push(s*.095,.02,-.027,...edge[i],...edge[(i+1)%edge.length])
  }
  bat.setAttribute('position',new T.Float32BufferAttribute(wings,3))
  const bats=[0,1,2].map(()=>mesh(scene,bat,new T.MeshBasicMaterial({color:0x08090a,side:T.DoubleSide})))
  const drop=texture(32,ctx=>{
    const fade=ctx.createRadialGradient(16,16,1,16,16,16)
    fade.addColorStop(0,'#ffff')
    fade.addColorStop(1,'#fff0')
    ctx.fillStyle=fade
    ctx.fillRect(0,0,32,32)
  })
  const cloud=(color,opacity)=>{
    const sprite=new T.Sprite(new T.SpriteMaterial({map:drop,color,opacity,transparent:true,depthWrite:false}))
    scene.add(sprite)
    return sprite
  }
  // A flat haze lies on the lake. It ends at the surface, so the water does not cut it.
  const haze=cloud(0x1f9a88,.13)
  haze.position.set(17.5,2.5,51.5)
  haze.scale.set(15,4.9,1)
  // Sample the same soft spot across the ring width to feather both edges.
  const wavelet=new T.RingGeometry(.91,1,28).rotateX(-Math.PI/2),uv=wavelet.attributes.uv
  for(let i=0;i<uv.count;i++) uv.setXY(i,i<uv.count/2?0:1,.5)
  const drips=[[15,48],[20,54]].map(([x,z])=>{
    stone.shape(spike,0x6a5d52,x,10.6,z,.5,2.8,.5,turn(0,Math.PI))
    return {x,z,bead:cloud(0x9ffff0,.8),ring:mesh(scene,wavelet,
      new T.MeshBasicMaterial({map:drop,color:0xbffff4,transparent:true,depthWrite:false}),x,.07,z)}
  })
  for(const x of [-12,-8]) {
    glass.box(0xffc27a,x,3.5,35,.3,.08,.3)
    beam(black,x,3.6,35,x+4,3.6,35,.02)
  }
  glow(scene,-10,3.3,35,0xffa850,2.4).material.opacity=.45

  // Power hall: two generators and the breaker wall that feeds the cameras.
  const flywheels=[-25,-19.5].map(x=>{
    gear.box(0x8a6a2e,x,1.2,38.5,3,2.4,5)
    box(black,x,2.44,38.5,3.1,.08,5.1)
    box(steel,x,.06,38.5,3.2,.12,5.2)
    art.quad('grille',x-.55,1.2,35.994,1.5,1.2,Math.PI)
    art.quad('hazard',x+.85,1.72,35.994,.9,.45,Math.PI)
    art.quad('gauges',x+.85,1.05,35.994,.9,.45,Math.PI)
    for(const side of [-1,1]) {
      art.quad('grille',x+side*1.506,1.3,38.1,2.4,1.3,side*Math.PI/2)
      art.quad('plate',x+side*1.506,1.6,40.2,.7,.52,side*Math.PI/2)
    }
    beam(steel,x+.9,2.4,37,x+.9,5.2,37,.11)
    const wheel=group(scene,x,1.3,41.14),rim=batch(wheel)
    rim.shape(ring,0x1d2326,0,0,0,.9,.9,.9)
    for(let i=0;i<3;i++) rim.box(hazard,0,0,0,.09,1.75,.05,turn(0,0,i*Math.PI/3))
    rim.finish().castShadow=false
    return wheel
  })
  box(dark,-22,1.1,28.2,3,2.2,.6)
  for(const x of [-22.85,-21.6]) art.quad('breaker',x,1.15,28.506,1.2,1.7)
  for(let i=0;i<6;i++) glass.box(i%4?0x62ffb0:0xffa238,-23.3+i*.4,2.1,28.51,.1,.05,.02)
  box(0xb5321c,-20.8,1.25,28.56,.12,.6,.12)
  const breaker=glow(scene,-20.8,1.7,28.7,0x52ffb0,1.5)
  sign(scene,'POWER  /  CCTV',-22,2.75,27.53,2.6,.5,'#16424b','#70ffdd')
  beam(black,-23.3,2.2,28.1,-23.3,5.1,28.1,.05)
  beam(black,-23.3,5.1,28.1,-15.6,5.1,28.6,.05)
  for(const [x,z] of [[-22,31.5],[-22,39],[-17,34]]) {
    glass.box(0xfff2d0,x,5.16,z,.4,.06,3)
    if(z<39) glow(scene,x,5,z,0xffe2a8,3.4).material.opacity=.42
  }
  for(let i=0;i<14;i++) b.shape(stripe,i%2?black:hazard,-28.75+i,.005,35.75,1,1,.3)

  // White corridor with doors north to the lab wing.
  for(let x=-24;x<=42;x+=6) {
    glass.box(0xf2fbff,x,4.37,17.5,3,.05,.5)
    if((x+24)%12===0) glow(scene,x,4.2,17.5,0xdff4ff,3).material.opacity=.36
  }
  b.shape(stripe,teal,8.5,.005,17.5,72,1,.25)
  for(const [x,text] of [[6,'VOICE LAB'],[20,'BOOTHS 3-4'],[35,'ARCHIVE'],[-14,'SCRIPTS']]) {
    for(const side of [-1.54,1.54]) box(steel,x+side,1.5,15.48,.12,3,.18)
    box(steel,x,3.04,15.48,3.24,.12,.14)
    sign(scene,text,x,3.62,15.53,2.4,.46,'#1a2228','#cfd8dc')
  }
  sign(scene,'RAIL DOCK  >',-22,3.5,19.47,2.6,.5,'#8f2f1a').rotation.y=Math.PI
  cement.box(0xc3c9cc,13,.525,15,9,1.05,1)
  box(steel,13,2.88,15,9,.24,.3)
  pane.box(0xffffff,13,1.9,15,9.04,1.74,.05)
  for(const z of [21,26]) {
    glass.box(0xffc27a,-27.44,3,z,.06,.25,.5)
    glass.box(0xf2fbff,19,4.37,z-.5,.5,.05,2)
  }
  for(const z of [-10,-2,6,13]) glass.box(0xffc27a,-27.44,3,z,.06,.25,.5)
  for(const z of [-6,10]) glow(scene,-27.2,3,z,0xffa850,2.2).material.opacity=.5
  beam(black,-27.42,3.3,-13.4,-27.42,3.3,27.4,.03)

  // Script room: where the orders are written before a voice is found for them.
  const shadeForm=new T.CylinderGeometry(.05,.125,.13,10,1,true)
  cement.box(0xb9a98c,-14,.475,6.6,9,.95,1)
  cement.box(0xb9a98c,-14,.45,10.2,4,.9,1.4)
  for(let i=0;i<4;i++) {
    // Typewriter with a sheet in the roller, its keys and the finished pages beside it.
    const x=-17.3+i*2.2
    box(dark,x,1.05,6.5,.5,.2,.3)
    box(0x39424a,x,1.01,6.74,.46,.1,.24,turn(0,.3))
    art.quad('keys',x,1.062,6.756,.42,.21,0,.3-Math.PI/2)
    b.shape(tyre,black,x,1.2,6.45,.045,.56,.045,turn(0,0,Math.PI/2))
    for(const side of [-1,1]) b.shape(tyre,0x8b9391,x+side*.29,1.2,6.45,.06,.03,.06,turn(0,0,Math.PI/2))
    box(0x8b9391,x-.33,1.25,6.5,.14,.016,.016,turn(.6,0,-.6))
    art.quad('script',x,1.36,6.462,.26,.36,0,-.16)
    art.quad('script',x+.5,.954,6.72,.24,.34,i*.3-.4,-Math.PI/2)
    art.quad('order',x-.52,.955,6.8,.24,.34,.2-i*.2,-Math.PI/2)
    // Desk lamp on a stand, with its light on the paper.
    const u=-16.6+i*2.2
    b.shape(tyre,black,u,.96,6.34,.09,.02,.09)
    box(0x8b9391,u,1.1,6.34,.018,.28,.018)
    b.shape(shadeForm,0x2f7f86,u,1.3,6.34,1,1,1)
    glass.shape(tyre,0xffe2b0,u,1.237,6.34,.1,.012,.1)
    art.light('pool',u,.957,6.5,1.5,1,0,-Math.PI/2)
  }
  for(let i=0;i<6;i++) art.quad(i%2?'script':'order',-15.4+i*.55,.904+i*.001,10.2+Math.sin(i*2)*.3,.28,.4,i*1.3,-Math.PI/2)
  box(dark,-12.6,.98,10.3,.5,.16,.36)
  art.quad('tapes',-12.6,.98,10.484,.5,.16)
  art.slab(b,dark,'board',-7.53,1.9,10,2.2,1.38,-Math.PI/2)
  art.slab(b,0x54606a,'locker',-20.43,.98,12.9,.9,1.9,Math.PI/2,.14)
  art.slab(b,0x54606a,'locker',-20.43,.98,7.1,.9,1.9,Math.PI/2,.14)
  sign(scene,'ORDER 0412   /   TAKE 7   /   APPROVED',-14,3.1,5.53,6.4,.6,'#e9e2cf','#3a2a1e')
  const chart=texture(256,ctx=>{
    ctx.fillStyle='#d8cfb6'
    ctx.fillRect(0,0,256,160)
    ctx.strokeStyle='#6f6a55'
    for(let i=0;i<7;i++) {
      ctx.beginPath()
      ctx.ellipse(120,84,22+i*17,10+i*10,.4,0,6.3)
      ctx.stroke()
    }
    ctx.strokeStyle='#b5321c'
    ctx.lineWidth=5
    ctx.beginPath()
    ctx.arc(150,74,22,0,6.3)
    ctx.moveTo(128,52)
    ctx.lineTo(172,96)
    ctx.moveTo(172,52)
    ctx.lineTo(128,96)
    ctx.stroke()
  },160)
  mesh(scene,new T.PlaneGeometry(3.2,2),new T.MeshBasicMaterial({map:chart}),-14,1.75,5.54)
  glass.box(0xfff2d0,-14,4.37,10,3,.05,.5)

  // Voice lab: booths, tape racks, the master console and its waveform wall.
  for(const [x,z] of [[2.2,3.2],[2.2,9.8],[23.8,2.7],[23.8,9.8]]) {
    const out=x<13?1:-1
    for(const [a,c,w,d] of [[0,-1.6,3.4,.2],[0,1.6,3.4,.2],[out*1.6,0,.2,3.4]]) {
      cement.box(0xc3c9cc,x+a,.525,z+c,w,1.05,d)
      // The panes end at the corner posts, so they never overlap. Their upper and lower edges are inside the frame.
      pane.box(0xffffff,x+a,1.8,z+c,w>d?3.14:.04,1.52,w>d?.04:3.14)
    }
    for(const side of [-1,1]) box(dark,x+out*1.6,1.8,z+side*1.6,.07,1.5,.07)
    box(black,x,2.61,z,3.5,.12,3.5)
    box(0x3a2a3a,x,.03,z,3,.02,3)
    box(0x4a3550,x-out*1.6,1.3,z,.12,2.5,3.2)
    for(let i=0;i<3;i++) for(let j=0;j<2;j++) art.quad('foam',x-out*1.536,.68+j*1.24,z-1.04+i*1.04,1.04,1.24,out*Math.PI/2)
    beam(steel,x,0,z,x,1.45,z,.025)
    b.stone(dark,x,1.55,z,.07,.11,.07)
    box(dark,x+out*.7,1.05,z+.5,.5,.03,.4,turn(.5,-.5))
    beam(steel,x+out*.7,0,z+.5,x+out*.7,1.04,z+.5,.02)
    glass.box(0xff3b2e,x+out*1.72,2.36,z,.04,.16,.6)
  }
  const onAir=[[2.2,3.2],[23.8,9.8]].map(([x,z])=>glow(scene,x+(x<13?1.9:-1.9),2.36,z,0xff3b2e,1.5))
  const reels=[]
  for(const x of [9,17]) {
    gear.box(dark,x,1.2,7,1,2.4,6)
    for(const side of [-1,1]) {
      const face=x+side*.506,yaw=side*Math.PI/2
      if(side*(13-x)>0) {
        // The inner face carries two tape machines with a shelf of takes between them.
        for(const z of [5.5,8.5]) art.quad('deck',face,1.55,z,1.9,1.45,yaw)
        for(let j=0;j<4;j++) art.quad(j%2?'tapes2':'tapes',face,.5+j*.5,7,.96,.4,yaw)
        for(const z of [5,6,8,9]) reels.push([x+side*.54,1.75,z,yaw,z%2?2.6:-1.9])
      } else for(let j=0;j<4;j++) for(let i=0;i<3;i++) art.quad((i+j)%2?'tapes2':'tapes',face,.44+j*.52,5+i*2,1.96,.42,yaw)
      for(let i=0;i<5;i++) glass.box((i+x)%3?0x62ffb0:0xffa238,x+side*.515,2.3,4.6+i*1.2,.02,.05,.16)
    }
  }
  box(dark,13,.55,-.8,5,1.1,1.2)
  box(black,13,1.16,-.7,4.8,.06,1,turn(0,.2))
  // Meter bridge on the sloped top, louvres in the plinth and a tape machine on each side of the wall display.
  for(const side of [-1,1]) art.quad('vu',13+side*1.18,1.16+Math.cos(.2)*.034,-.7+Math.sin(.2)*.034,2.3,.92,0,.2-Math.PI/2)
  for(const x of [11.5,14.5]) art.quad('grille',x,.5,-.194,1.6,.7)
  art.quad('order',13,.62,-.194,.34,.46)
  for(let i=0;i<8;i++) glass.box(i%4?0x62ffb0:0xffa238,11.25+i*.5,1.07,-.19,.08,.04,.02)
  for(const x of [7.2,18.8]) {
    box(dark,x,2.5,-1.38,2,1.5,.2)
    art.quad('deck',x,2.55,-1.274,1.9,1.45)
    reels.push([x-.5,2.75,-1.25,0,2.2],[x+.5,2.75,-1.25,0,2.2])
  }
  const wave=texture(512,ctx=>{
    ctx.fillStyle='#061417'
    ctx.fillRect(0,0,512,128)
    ctx.fillStyle='#143238'
    for(let x=0;x<512;x+=32) ctx.fillRect(x,0,1,128)
    ctx.fillRect(0,64,512,1)
    ctx.fillStyle='#62ffd0'
    for(let x=0;x<512;x+=3) {
      const u=x*Math.PI/256,h=4+Math.abs(Math.sin(u*5)*Math.sin(u*19+1)+.5*Math.sin(u*43))*46*(.35+.65*Math.abs(Math.sin(u*2)))
      ctx.fillRect(x,64-h,2,h*2)
    }
  },128)
  wave.wrapS=T.RepeatWrapping
  wave.repeat.x=.5
  box(black,13,3.3,-1.42,9.4,2.6,.1)
  mesh(scene,new T.PlaneGeometry(9,2.25),new T.MeshBasicMaterial({map:wave}),13,3.3,-1.36)
  for(const [x,z] of [[7,4],[19,4],[7,11],[19,11],[13,7.5]]) glass.box(0xfff4e0,x,4.97,z,2,.05,2)
  glow(scene,13,4.6,7.5,0xffe6bc,5).material.opacity=.3

  // Archive: tape shelves and the empty cradle of the master reel.
  const saddle=new T.TorusGeometry(1,.1,4,9,Math.PI).rotateZ(Math.PI)
  for(const x of [31.5,39]) {
    gear.box(0x4a5258,x,1.3,6.5,1.2,2.6,10)
    for(let j=0;j<3;j++) box(dark,x,.22+j*.82,6.5,1.27,.05,10.02)
    for(const side of [-1,1]) for(let i=0;i<5;i++) for(let j=0;j<3;j++) {
      art.quad((i+j+(side>0))%2?'tapes2':'tapes',x+side*.606,.56+j*.82,2.5+i*2,1.9,.62,side*Math.PI/2)
    }
  }
  // An open transport case for the master reel. Only the saddles and the foam are left.
  gear.box(0x3a444a,39.6,.5,-.5,1.8,1,1.2)
  for(const x of [38.74,40.46]) for(const z of [-1.06,.06]) gear.box(0x7d868a,x,.52,z,.1,1.04,.1)
  gear.box(0x7d868a,39.6,1.03,-.5,1.84,.06,1.24)
  box(0x15181a,39.6,1.064,-.5,1.6,.02,1)
  for(const x of [39.02,40.18]) gear.box(0x7d868a,x,.5,.115,.09,.16,.05)
  art.quad('cradle',39.6,.6,.106,.9,.66)
  art.quad('order',40.5,.955,11.6,.26,.36,.4,-Math.PI/2)
  for(const side of [-.42,.42]) {
    // Each saddle is a half ring on two feet, with felt where the reel sat.
    gear.shape(saddle,0x9aa3a6,39.6+side,1.5,-.5,.4,.4,1.5,turn(Math.PI/2))
    b.shape(saddle,0x7a2f26,39.6+side,1.5,-.5,.365,.365,1.1,turn(Math.PI/2))
    for(const z of [-.26,.26]) gear.box(0x7d868a,39.6+side,1.12,-.5+z,.09,.16,.1)
  }
  // The lid stands open against the wall. Two straps hang from it.
  gear.box(0x3a444a,39.6,1.5,-1.13,1.8,.9,.08,turn(0,-.12))
  box(0x15181a,39.6,1.5,-1.08,1.62,.74,.03,turn(0,-.12))
  for(const x of [39,40.2]) box(0xb89b5e,x,1.36,-1.05,.07,.62,.02,turn(0,-.12))
  glass.box(0xff3b2e,40.3,1.07,.02,.12,.03,.05)
  sign(scene,'MASTER REEL  >  RAIL DOCK  20:10',38.4,2.6,-1.47,4.6,.5,'#8f2f1a')
  cement.box(0xb9a98c,40.6,.475,12.6,1.4,.95,3)
  reels.push([40.6,1,12,0,1.7,1],[40.6,1,13.2,0,-2.3,1],[32.13,1.9,10.6,Math.PI/2,1.5])
  for(const [x,z] of [[35.5,3],[35.5,10]]) glass.box(0xfff4e0,x,4.97,z,2,.05,2)
  for(const z of [3,10]) glow(scene,35.5,4.7,z,0xffe6bc,4).material.opacity=.3
  for(const z of [-4,-10]) glass.box(0xffc27a,37.44,3.4,z,.06,.25,.5)
  for(const x of [33.8,37.2]) for(let i=0;i<5;i++) b.shape(stripe,hazard,x,.005,-12.2+i*2.4,.3,1,1.6)
  // Every reel shares one geometry. Each frame only rewrites their matrices.
  // The flanges take the reel face from the atlas. The edge shows the wound tape.
  const disc=new T.CylinderGeometry(.3,.3,.05,20).rotateX(Math.PI/2)
  {
    const [u0,v0,u1,v1]=sheet.where.reel,[a,c]=sheet.where.rim,{uv,normal}=disc.attributes
    for(let i=0;i<uv.count;i++) {
      if(Math.abs(normal.getZ(i))>.5) uv.setXY(i,u0+uv.getX(i)*(u1-u0),v0+uv.getY(i)*(v1-v0))
      else uv.setXY(i,a+.004,c+.004)
    }
  }
  const spools=new T.InstancedMesh(disc,new T.MeshLambertMaterial({map:sheet.map}),reels.length),pose=new T.Object3D()
  // The reels rotate in place, so one bound covers every frame.
  disc.computeBoundingSphere()
  spools.boundingSphere=new T.Sphere().setFromPoints(reels.map(([x,y,z])=>new T.Vector3(x,y,z)))
  spools.boundingSphere.radius+=disc.boundingSphere.radius+.001
  scene.add(spools)

  // Rail dock: platform, crane, dispatch office and the fortress freight.
  cement.box(tone.hall[1],10.5,-.45,-21,80,.9,15)
  cement.box(0x3d4144,10.5,-1.1,-32,84,.4,7)
  b.shape(stripe,hazard,10.5,.005,-28.1,80,1,.3)
  for(const side of [-1,1]) box(0x4a4e50,10.5,-.74,-31.2+side*.72,84,.14,.08)
  // Sleepers sink into the pit floor. The beams end inside the columns.
  const sleeper=shell(new T.BoxGeometry(),y=>y>=0)
  for(let x=-31;x<53;x+=1.5) b.shape(sleeper,0x33281f,x,-.86,-31.2,.26,.1,2.4)
  const girder=shell(new T.BoxGeometry(),(y,z)=>y<=0 && !z)
  for(let x=-24;x<=48;x+=8) {
    cement.shape(lintel,0x666b6d,x,4.5,-13.72,.8,9,.44,turn(Math.PI))
    cement.shape(lintel,0x666b6d,x,4.5,-35.28,.8,9,.44)
    cement.shape(girder,0x666b6d,x,8.7,-24.5,.8,.6,21.6)
    glass.box(0xffcf8a,x,8.36,-21,.5,.08,1.6)
    if((x+24)%16===0) glow(scene,x,8.1,-21,0xffb45c,5).material.opacity=.4
    // Each lamp throws a pool on the platform and washes the walls between the ribs.
    art.light('pool',x,.03,-21,10,10,0,-Math.PI/2)
    if(x<48) {
      art.light('wash',x+4,5.2,-35.49,6.6,7)
      art.light('wash',x+4,5.2,-13.51,6.6,7,Math.PI)
    }
  }
  const hall=[-20,2,20].map(x=>{
    const lamp=new T.PointLight(0xffc890,70,30)
    lamp.position.set(x,6.2,-26.5)
    scene.add(lamp)
    return lamp
  })
  art.slab(b,dark,'board',10,2.1,-13.56,2.4,1.5,Math.PI,.06)
  for(const x of [-12,26]) art.quad('hazard',x,2,-13.505,1.2,.6,Math.PI)
  sign(scene,'FORTRESS LINE     20:10',10,6.2,-26,8,.9,'#101418','#ffb45c')
  for(const x of [6.4,13.6]) beam(steel,x,6.65,-26,x,9,-26,.03)
  for(const x of [-4,18]) box(hazard,x,3.7,-23,.5,7.4,.5)
  box(hazard,7,7.15,-23,22.6,.5,.4)
  const trolley=group(scene,7,6.9,-23),hoist=batch(trolley)
  hoist.box(dark,0,0,0,1.2,.5,.9)
  hoist.beam(black,0,-.2,0,0,-2.5,0,.025)
  hoist.box(0x55603d,0,-3.2,0,1.5,1.4,1.5)
  hoist.box(black,0,-2.5,0,1.6,.06,.2)
  hoist.finish()
  for(const [x,z,w,d] of [[24,-17,.4,6.6],[27,-20,6.4,.4],[30,-18.6,.4,3.2]]) {
    cement.box(0xc3c9cc,x,.525,z,w,1.05,d)
    // Stop the panes at the posts that carry the roof.
    const near=z===-17?.2:z===-18.6?.1:0
    pane.box(0xffffff,x,1.75,z+near,w>d?5.92:.05,1.42,w>d?.05:d-.3)
  }
  for(const [x,z] of [[24,-20],[30,-20],[24,-13.8],[30,-17.06]]) box(dark,x,1.94,z,.12,1.78,.12)
  box(black,27,2.9,-16.85,6.7,.14,6.8)
  box(black,27,2.63,-20,6.4,.4,.42)
  sign(scene,'DISPATCH',27,2.63,-20.23,2.6,.36,'#101418','#ffb45c').rotation.y=Math.PI
  // Dispatch desk: the manifest on screen, a keyboard, the paper copy and an in-tray.
  box(dark,27,.5,-19.1,3,1,.9)
  for(let i=0;i<3;i++) {
    box(0x39424a,26+i,.52,-18.64,.9,.72,.02)
    box(steel,26+i,.7,-18.62,.24,.03,.03)
  }
  box(black,26.4,1.3,-19.41,.9,.62,.3)
  box(black,26.4,1.02,-19.4,.3,.06,.24)
  art.glow('screen',26.4,1.3,-19.256,.82,.54)
  glow(scene,26.4,1.3,-19.1,0x66ffd0,1.4).material.opacity=.35
  box(0x23282c,26.4,1.02,-18.95,.5,.03,.18)
  box(0x6a4a32,27.6,1.008,-19,.34,.016,.46,turn(.2))
  art.quad('order',27.6,1.02,-19,.3,.42,.2,-Math.PI/2)
  box(0x54606a,28.1,1.04,-19.2,.34,.08,.26)
  art.quad('script',28.1,1.082,-19.2,.3,.22,0,-Math.PI/2)
  b.shape(drum,0xd8d4c8,25.75,1.05,-19,.045,.1,.045)
  glass.box(0xfff4e0,27,2.8,-17,1.6,.05,1.6)
  glow(scene,27,2.5,-17,0xffe6bc,3).material.opacity=.4
  const signals=[50.2,-29.2].map(x=>{
    box(black,x,4.9,-28.3,.3,.9,.3)
    return glow(scene,x,4.9,-28.1,0xff2a1a,2.2)
  })
  for(const x of [-1,15]) lights.push(glow(scene,x,7.6,-23,0xffa238,2))
  // Wagon slots are twelve metres. A flat car and a box car repeat every two slots,
  // so the rake can slide by one pair and jump back without a seam.
  const z=-31.2
  function wagon(g,x,body) {
    const c=x+6
    g.box(0x30363a,c,.2,z,11,.24,2.5)
    for(const end of [-3.6,3.6]) {
      g.box(black,c+end,-.2,z,2.2,.3,1.8)
      for(const a of [-.7,.7]) for(const side of [-1,1]) g.shape(tyre,0x2a2d2f,c+end+a,-.25,z+side*.72,.42,.14,.42,turn(0,Math.PI/2))
    }
    for(const end of [.25,11.75]) g.box(black,x+end,.1,z,.5,.2,.3)
    body(g,c)
  }
  // Consignment label: a pale card with typed lines and a red routing mark.
  const label=(g,x,y,face,w,h)=>{
    g.box(0xd8d2c0,x,y,face,w,h,.02)
    for(let i=0;i<3;i++) g.box(0x23282c,x-w*.12-(i%2)*w*.08,y+h*(.26-i*.24),face+.012,w*.6-(i%2)*w*.16,h*.1,.01)
    g.box(0xb5321c,x+w*.36,y+h*.2,face+.012,h*.3,h*.3,.01)
  }
  const flat=(g,c)=>{
    g.box(0x5d6d4c,c-2.3,1.1,z,4.6,1.55,2.3)
    g.box(0x73694f,c+2.6,.95,z,3.4,1.25,2.2)
    label(g,c-2.3,1.3,z+1.16,1.1,.44)
    label(g,c+2.6,1.1,z+1.11,.8,.34)
    for(const x of [-3.6,-1,1.6,3.6]) g.box(black,c+x,1.14,z,.08,1.66,2.42)
    for(const x of [-5.2,5.2]) for(const side of [-1,1]) g.box(0x2a2d2f,c+x,.9,z+side*1.2,.1,1.2,.1)
  }
  const boxcar=(g,c)=>{
    g.box(0x8a452e,c,1.85,z,10.6,3,2.8)
    g.box(0x40464a,c,3.42,z,10.8,.14,3)
    g.box(0x6e3524,c,1.75,z+1.42,2.6,2.6,.06)
    label(g,c-3.6,1.3,z+1.425,1,.5)
    label(g,c+3.4,2.4,z+1.425,.7,.3)
    for(const x of [-5.24,5.24]) g.box(0x57291c,c+x,1.85,z+1.41,.14,3,.06)
    for(const y of [.46,3.24]) g.box(0x57291c,c,y,z+1.41,10.5,.12,.06)
    g.box(0x40464a,c+1.1,1.7,z+1.46,.06,1.1,.05)
    for(let i=0;i<9;i++) if(i<3 || i>5) g.box(0x57291c,c-4.8+i*1.2,1.85,z+1.42,.08,3,.05)
    for(let i=0;i<5;i++) g.box(black,c+4.9,.7+i*.5,z+1.46,.5,.05,.05)
  }
  const train=group(scene),rake=batch(train)
  for(let k=-6;k<2;k++) wagon(rake,2+12*k,k&1?boxcar:flat)
  const cars=finishWith(rake,'steel'),tail=mesh(train,cars.geometry,cars.material,96)
  const head=group(scene),engine=batch(head),lit=batch(head)
  // The courier coach and the locomotive have the colours of the next chapter.
  wagon(engine,26,(g,c)=>{
    g.box(0xffb543,c,1.85,z,10.6,3,2.8)
    g.box(0x40525b,c,.72,z,10.64,.74,2.83)
    g.box(0xffeaca,c,3.02,z,10.64,.1,2.84)
    g.box(black,c,3.42,z,10.8,.14,3)
    for(let i=0;i<12;i++) g.box(i%2?black:hazard,c-4.85+i*.88,.6,z+1.41,.88,.4,.04)
    for(const x of [-5.2,-1.05,1.05,5.2]) g.box(0xc98a2c,c+x,2.12,z+1.41,.1,2,.05)
    // Closed blinds, as inside the coach.
    for(const x of [-3.95,-2.1,2.1,3.95]) {
      g.box(0x20272c,c+x,1.62,z+1.41,1.6,.94,.05)
      for(let i=0;i<5;i++) g.box(i?0x6d7c80:0xb2bdc0,c+x,1.27+i*.175,z+1.435,1.46,.12,.03)
    }
    // Door with a window, a step and two grab rails.
    g.box(0x20272c,c,1.55,z+1.42,1.34,2.36,.07)
    g.box(0x55707c,c,1.52,z+1.445,1.12,2.16,.06)
    g.box(0x20272c,c,2.02,z+1.47,.66,.74,.03)
    g.box(0x3c4d56,c,.78,z+1.475,.98,.46,.02)
    g.box(0xc9ced0,c+.42,1.42,z+1.5,.05,.26,.06)
    for(const side of [-1,1]) {
      g.box(hazard,c+side*.78,1.51,z+1.54,.045,1.6,.045)
      for(const y of [.74,2.28]) g.box(hazard,c+side*.78,y,z+1.47,.04,.04,.14)
      g.box(black,c+side*.5,.26,z+1.56,.04,.04,.42,turn(0,.65))
    }
    g.box(0x59646a,c,.14,z+1.62,1.24,.05,.38)
    g.box(hazard,c,.145,z+1.8,1.24,.06,.03)
  })
  wagon(engine,38,(g,c)=>{
    g.box(0xda5535,c+1.6,1.5,z,7.6,2.3,2.2)
    g.box(0xffb543,c+1.6,.62,z,7.62,.2,2.23)
    g.box(0xda5535,c-3.6,1.95,z,2.8,3.2,2.8)
    g.box(0xffb543,c-3.6,.62,z,2.82,.2,2.83)
    g.box(black,c-3.6,3.6,z,3.1,.12,3)
    for(let i=0;i<5;i++) g.box(i%2?black:hazard,c+5.44,.55+i*.36,z,.06,.36,2.2)
    g.beam(black,c+3.2,2.6,z,c+3.2,3.5,z,.2)
    for(const side of [-1,1]) g.box(0x1b1e20,c+1.6,2.75,z+side*1.2,7.4,.05,.05)
    // Cab window frames, grab rails and louvred engine doors on the platform side.
    for(const side of [-1,1]) g.box(black,c-3.6+side*.7,2.7,z+1.405,1.14,.94,.02)
    for(const x of [c-4.95,c-2.25]) g.beam(hazard,x,.6,z+1.46,x,3.3,z+1.46,.03)
    for(let i=0;i<5;i++) {
      g.box(0xb8452b,c-.9+i*1.4,1.55,z+1.11,1.2,1.62,.02)
      for(let k=0;k<5;k++) g.box(0x2a1a17,c-.9+i*1.4,1+k*.28,z+1.125,1,.07,.02)
      g.box(0xc9ced0,c-.42+i*1.4,1.6,z+1.13,.05,.2,.03)
    }
    label(g,c+5,2.2,z+1.14,.6,.3)
    // Sun visors, window bars and a ladder to the cab.
    for(const side of [-1,1]) {
      g.box(0x20272c,c-3.6+side*.7,3.2,z+1.5,1.16,.05,.24)
      g.box(0x20272c,c-3.6+side*.7,2.7,z+1.44,.05,.82,.03)
    }
    for(let i=0;i<4;i++) g.box(0x59646a,c-2.62,.04+i*.28,z+1.47,.5,.05,.1)
    for(const x of [-2.87,-2.37]) g.box(0x59646a,c+x,.5,z+1.47,.04,1.1,.06)
  })
  finishWith(engine,'steel')
  // Lit cab windows: a bright ceiling above a darker wall, the driver and the control desk.
  for(const side of [-1,1]) {
    const x=40.4+side*.7
    lit.box(0xd9a45c,x,2.7,z+1.41,1,.8,.03)
    lit.box(0xffe2a8,x,3.02,z+1.412,1,.16,.03)
    lit.box(0x8a5a30,x,2.4,z+1.412,1,.2,.03)
  }
  lit.stone(0x35241a,41.36,2.47,z+1.41,.27,.17,.03)
  lit.stone(0x35241a,41.38,2.74,z+1.41,.115,.14,.03)
  lit.box(0x20160f,39.62,2.42,z+1.414,.5,.24,.03)
  lit.box(0x6dffc8,39.6,2.47,z+1.416,.12,.05,.03)
  // Lamp behind the coach door window.
  lit.box(0xffd79a,32,2.02,z+1.475,.54,.62,.03)
  lit.box(0x8a5a30,32,1.81,z+1.477,.54,.2,.03)
  lit.box(0xfff4d0,49.47,2.2,z,.05,.34,.6)
  lit.box(0x58c8ff,32,2.86,z+1.47,.44,.1,.05)
  lit.finish().material=new T.MeshBasicMaterial({vertexColors:true})
  sign(head,'MASTER REEL',29.4,2.5,z+1.47,3,.5,'#101418','#ffb45c')
  glow(head,49.7,2.2,z,0xfff0c8,5)
  glow(head,32,2.86,z+1.75,0x58c8ff,1.3)
  sign(head,'M  /  91',40.4,1.55,z+1.42,1.5,.42)
  const fumes=[0,1].map(()=>cloud(0x34383a,.4))
  let left=null

  // Wet granite. The lamps draw highlights on it.
  stone.finish(granite,4.5,{rock:true,damp:true,beds:[.048,.17],relief:.8,stain:[.4,.18,.27,0],polish:[.032,.49,0]}).material.color.setScalar(2.1)
  finishWith(gear,'steel')
  art.finish()
  pane.finish().material=new T.MeshBasicMaterial({color:0x9fe8ff,opacity:.14,transparent:true,depthWrite:false,side:T.DoubleSide})

  return (s,t,dt)=>{
    // These lamps have no shadow. The first one fades out while the player is in the supply room behind the wall.
    hall[0].intensity=70*(1-.8*Math.max(0,Math.min(1,3.5-Math.abs(s.player.x+16),2.5-Math.abs(s.player.z+19))))
    intake.rotation.x=t*4.6
    exhaust.rotation.x=-t*.9
    wheels.forEach((wheel,i)=>wheel.rotation.x=t*(3.2+i))
    flywheels.forEach((wheel,i)=>wheel.rotation.z=t*(6+i))
    ripple.offset.set(t*.012,t*.02)
    drips.forEach(({x,z,bead,ring},i)=>{
      const fall=(t*.45+i*.53)%1,drop=Math.min(1,fall*2.2),wide=Math.max(0,fall-.45)*1.8
      bead.position.set(x,9.2-9.1*drop*drop,z)
      bead.scale.set(.067,.19,1)
      bead.material.opacity=.78*Math.min(1,60*(1-drop))
      bead.visible=drop<1
      ring.scale.setScalar(.1+wide*1.6)
      ring.material.opacity=.53*Math.min(1,wide*16)*(1-wide)**2
    })
    bats.forEach((bat,i)=>{
      const a=t*(1.1+i*.23)+i*2,r=5+i*2.5
      bat.position.set(8+Math.cos(a)*r,9.4+Math.sin(t*2.3+i)*.6,44+Math.sin(a)*r*1.4)
      bat.rotation.y=Math.PI-a
      bat.scale.x=.45+.55*Math.abs(Math.sin(t*17+i))
    })
    breaker.material.color.set(s.stage>1?0xff3b2e:0x52ffb0)
    wave.offset.x=t*(s.stage>2?.02:.11)
    onAir.forEach((lamp,i)=>lamp.visible=s.stage<3 && (t+i*1.3)%2.6<1.9)
    reels.forEach(([x,y,z,yaw,speed,lying],i)=>{
      pose.position.set(x,y,z)
      pose.rotation.set(lying?-Math.PI/2:0,yaw,t*speed,'YXZ')
      pose.updateMatrix()
      spools.setMatrixAt(i,pose.matrix)
    })
    spools.instanceMatrix.needsUpdate=true
    trolley.position.x=7+8.6*Math.sin(t*.21)
    // The freight leaves once the manifest is read and keeps rolling past the platform.
    if(s.stage<4) left=null
    else left??=t
    const age=left===null?0:t-left,run=1.5*(age-2*(1-Math.exp(-age/2)))
    train.position.x=run%24
    tail.visible=run>=24
    head.visible=run<24
    head.position.x=run
    for(const signal of signals) signal.material.color.set(s.stage>3?0x35ff8a:0xff2a1a)
    fumes.forEach((puff,i)=>{
      const rise=(t*.5+i/2)%1,size=.8+rise*2.2
      puff.visible=head.visible
      puff.position.set(47.2+run-rise*(1+run*.05),3.6+rise*3.4,z)
      puff.scale.set(size,size,1)
      puff.material.opacity=.4*(1-rise)
    })
  }
}

function drawMap(c) {
  c.fillStyle='#2f8f8a'
  c.fillRect(12.5,45.5,10,12)
  c.fillStyle='#16232c'
  c.fillRect(-31,-35.5,84,7)
  c.fillStyle='#8b5a44'
  c.fillRect(-31,-32.7,84,3)
  c.fillStyle='#d9a52088'
  c.fillRect(-29.5,-28.5,80,.4)
}

export const underground={
  surfaces:['steel'],
  name:'Underground', id:6,
  spawn:{x:-27,z:55.5,yaw:Math.PI/2,pitch:0}, east, south,
  pickups:[[-22.5,54.4,'medkit'],[3.5,49,'ammo'],[17,36,'SR4'],[-17,35,'grenade'],[11,11,'medkit'],[3,-23.5,'ammo']],
  time:'19:48', title:'Borrowed voices',
  story:'The vent shaft drops below the reach of any radio, so Mara cannot follow you down. The convoy fed a laboratory that should not exist. It builds orders in voices that belong to other people. Find the session that told Blackwing to bomb her valley and prove that nobody ever spoke it.',
  briefing:'Follow the duct to the cavern and take the ramp down. Tap the intercom in the north bay to hear what the lab plans. The cameras run from the power hall at the end of the west tunnel. Past the white corridor, copy the forged session at the master console of the voice lab. Reach the rail dock through the archive or the west cable gallery. Read the manifest in the dispatch office, then board the freight train before it leaves for the fortress.',
  transmission:'Intercom • Master reel goes on the 20:10 freight. Wipe the booths when it leaves.',
  radio:'LAB 9  /  LINE 2',
  skipTerrain:true,
  objectives:[
    {x:6,z:27.9,name:'Tap the intercom',action:'Splice line'},
    {x:-22,z:29.7,name:'Blind the cameras',action:'Pull breaker'},
    {x:13,z:.9,name:'Find the forged order',action:'Copy session'},
    {x:27,z:-17.6,name:'Trace the master reel',action:'Read manifest'},
    {x:42,z:-25.5,name:'Board the freight train',action:'Climb aboard'}
  ],
  messages:['Line tapped','Cameras blind','Proof copied. The Blackwing order was built here, word by word','Master reel in the courier coach. Train departing'],
  cameras:[{x:13.4,z:30.6,yaw:Math.PI},{x:-4.6,z:31.4,yaw:2.2},{x:-15.6,z:28.6,yaw:-2.35},{x:-22,z:16.4,yaw:Math.PI/2}],
  cabins:[[-1,41,7,5,3.4],[-16,-19,7,5,3.4]],
  fences:[],
  barriers:[[6,38,1,4],[15,34,4,1],[-22,32.5,5,1],[20,-26,3,1],[33,-21,4,1]],
  crates:[[2,47,2.6],[3.5,47,1.3],[-3,54.4,1.3],[-28,29.5,1.3],[43,16.6,2.6],[0,-23.5,2.6],[1.5,-23.5,1.3],
    [8,-22,1.3],[14,-24,2.6],[31.6,-18.5,1.3],[-5.5,-18,1.3]],
  rocks:[[3,53,3,2.5,1.8],[21,37.5,2.5,2.5,2],[23,30.8,2,2,1.6],[12,36,2.5,2.5,1.8]],
  towers:[],
  trucks:[[2,-17.5,1],[12,-17.5,1]],
  hangars:[],
  lamps:[[5,46],[16,31.2],[14,42],[-23,-24],[-12,-24.6],[33,-25.6],[46,-21.5]],
  routes:[
    [[7,34],[7,52],[9,52],[9,34]], [[1,28],[12,28],[12,31],[1,31]],
    [[19,31],[23,33],[23,36],[17,33]], [[12,40],[22,40],[22,44],[12,44]],
    [[-3,32.5],[4,32.5],[4,35],[-3,35]], [[-16,34.5],[-28,34.5],[-28,31],[-16,31]],
    [[-22,35],[-22,41.5],[-16.5,41.5],[-16.5,35]], [[-26,26],[-26,17.5],[-17,17.5],[-26,17.5]],
    [[-10,17],[14,17],[14,18.4],[-10,18.4]], [[24,18.4],[41,18.4],[41,17],[24,17]],
    [[-18,12.5],[-10,12.5],[-10,8.3],[-18,8.3]], [[6,12.5],[20,12.5],[20,11.2],[6,11.2]],
    [[7,1.6],[19,1.6],[19,3],[7,3]], [[12,4.6],[12,9.4],[14,9.4],[14,4.6]],
    [[34.6,1],[36.4,1],[36.4,12],[34.6,12]], [[30,13],[30,.3],[33.2,.3],[33.2,13]],
    [[-10,-16],[-10,-27],[-7,-27],[-7,-16]], [[22,-22],[31,-22],[31,-24.5],[22,-24.5]],
    [[-24,-27],[16,-27],[16,-25.5],[-24,-25.5]], [[36,-16],[47,-16],[47,-20],[36,-20]],
    [[-3,-15],[17,-15],[17,-20.5],[-3,-20.5]], [[48,-23],[39,-23],[39,-27],[48,-27]],
    [[-26,-12],[-26,13]], [[35,-12],[35,-3],[36.4,-3],[36.4,-12]]
  ],
  extra:[...rock,...steps,
    ['parapet',-6,53,1,7,1.1],['water',17.5,51.5,10,12,.05],['pump',11,48,1.6,3,1.8],['pump',11,53.5,1.6,3,1.8],
    ['spike',5,50,1.4,1.4,3.4],['spike',16.5,38,1.4,1.4,3.8],['spike',-2,47.5,1.2,1.2,2.6],
    ['genset',-25,38.5,3,5,2.4],['genset',-19.5,38.5,3,5,2.4],['panel',-22,28.2,3,.6,2.2],
    ['sill',13,15,9,1,1.05],['booth',2.2,3.2,3.4,3.4,1.05],['booth',2.2,9.8,3.4,3.4,1.05],['booth',23.8,2.7,3.4,3.4,1.05],
    ['booth',23.8,9.8,3.4,3.4,1.05],['rack',9,7,1,6,2.4],['rack',17,7,1,6,2.4],['console',13,-.8,5,1.2,1.1],
    ['shelf',31.5,6.5,1.2,10,2.6],['shelf',39,6.5,1.2,10,2.6],['cradle',39.6,-.5,1.8,1.2,1.1],['bench',40.6,12.6,1.4,3,.95],
    ['bench',-14,6.6,9,1,.95],['table',-14,10.2,4,1.4,.9],
    ['pit',10.5,-32,84,7,.1],['train',10.5,-31.2,84,3,3.6],['column',-4,-23,.6,.6,7.4],['column',18,-23,.6,.6,7.4],
    ['sill',24,-17,.4,6.6,1.05],['sill',27,-20,6.4,.4,1.05],['sill',30,-18.6,.4,3.2,1.05],['bench',27,-19.1,3,.9,1]],
  // Ceilings stop rounds. The slabs below the balcony and the ramp stop sight lines from the cavern floor.
  roofs:[...rooms.map(([x0,z0,x1,z1,,ceil])=>[(x0+x1)/2,(z0+z1)/2,x1-x0+1,z1-z0+1,ceil,ceil+1]),
    [-8.5,54.5,6,10,0,3.9],[-21,55.5,19,4,0,3.9],[-4,58,3,3,0,2.9],[-1,58,3,3,0,1.9],[2,58,3,3,0,.9],[27,-16.85,6.7,6.8,2.83,2.97]],
  ground, drawMap, build
}
