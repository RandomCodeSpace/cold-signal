// Chapter 5. Iron Valley is cut from tapered corridors [x,z,radius,height].
// The corridors give the terrain height, the cliff collision and the cliff dressing.
const east=38,south=152
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b)),mix=(a,b,t)=>a+(b-a)*t
const road=[[17,132],[16,121],[6,110],[1,99],[2,84],[10,71],[10,50],[8,36],[7,10],[3,-8],[2,-31]]
const corridors=[
  // Main floor from the crash basin to the mine yard.
  [[10,137,13,0],[16,121,6.5,0],[-6,101,12,0],[1,83,8,0],[10,66,12.5,0],[11,48,13,0],[8,28,17,0],[4,8,13,0],[2,-14,17.5,0]],
  // Vent pocket.
  [[-11,-19,6,0],[-23,-29,5.5,0]],
  // Slot canyon west of the checkpoint.
  [[-15,97,4,0],[-23,85,3,0],[-24,68,3.2,0],[-19,52,3,0],[-13,43,3.2,0],[-5,37,4,0]],
  // Ledge trail above the checkpoint.
  [[8,84,3.5,0],[18,85,3,2.4],[25,79,3,6],[27.5,63,3,6.5],[28.5,50,3,6],[29,41,3,3.2],[22,32,3.5,0]]
]
// Signed distance to the walkable ground and the height of the cliff that rises from it.
function shape(x,z) {
  let d=1e9,h=1e9
  for(const path of corridors) {
    // The nearest point on the centre line sets the height, so ramps stay smooth at bends.
    let axis=1e9,gap,level
    for(let i=1;i<path.length;i++) {
      const [ax,az,ar,ah]=path[i-1],[bx,bz,br,bh]=path[i]
      const ux=bx-ax,uz=bz-az,t=clamp(((x-ax)*ux+(z-az)*uz)/(ux*ux+uz*uz),0,1)
      const away=Math.hypot(x-ax-ux*t,z-az-uz*t)
      if(away>=axis) continue
      axis=away
      gap=away-mix(ar,br,t)
      level=mix(ah,bh,t)
    }
    d=Math.min(d,gap)
    h=Math.min(h,level+5*Math.max(0,gap-.25))
  }
  const rim=13+3*Math.sin(x*.09+1.3)*Math.cos(z*.06)+1.5*Math.sin(x*.23+z*.17)
  // The helicopter ploughed a furrow into the basin before it stopped.
  const along=clamp(((x-17)*-9+(z-149)*-16)/337,0,1),off=Math.hypot(x-17+9*along,z-149+16*along)
  const furrow=h>0?0:.5*Math.sin(along*Math.PI)*(Math.exp(-off*off/8)*1.6-Math.exp(-off*off/1.6)*2.3)
  return [d,Math.min(h,rim)+furrow]
}
const left=-72,top=-79,wide=east+121,deep=south+120
const heights=new Float32Array(wide*deep)
for(let j=0;j<deep;j++) for(let i=0;i<wide;i++) heights[j*wide+i]=shape(left+i,top+j)[1]
const at=(x,z)=>heights[(clamp(z,top,top+deep-1)-top)*wide+clamp(x,left,left+wide-1)-left]
function ground(x,z) {
  const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j
  return mix(mix(at(i,j),at(i+1,j),u),mix(at(i,j+1),at(i+1,j+1),u),v)
}
// A cell is open when it lies inside a corridor and no neighbour is a step away.
const columns=east+32,rows=south+39,cells=new Float32Array(columns*rows)
const open=(x,z)=>x>=-31 && x<=east && z>=-38 && z<=south && !cells[(z+38)*columns+x+31]
for(let z=-38;z<=south;z++) for(let x=-31;x<=east;x++) {
  const h=at(x,z)
  let peak=0,step=0
  for(let a=-3;a<=3;a++) for(let c=-3;c<=3;c++) {
    peak=Math.max(peak,at(x+a,z+c))
    if(Math.abs(a)+Math.abs(c)===1) step=Math.max(step,Math.abs(at(x+a,z+c)-h))
  }
  // Low cells keep their height so the ledge can see over them.
  if(shape(x,z)[0]> -.5 || step>1.1) cells[(z+38)*columns+x+31]=peak>9?40:Math.ceil(peak)
}
const cliffs=[],edges=[]
for(let z=-38;z<=south;z++) for(let x=-31;x<=east;x++) {
  if(!open(x,z) && (open(x-1,z) || open(x+1,z) || open(x,z-1) || open(x,z+1))) edges.push([x,z])
}
// Merge blocked cells into boxes along the canyon.
{
  const rest=cells.slice()
  for(let i=0;i<columns;i++) for(let j=0;j<rows;j++) {
    const peak=rest[j*columns+i]
    if(!peak) continue
    let w=1,d=1
    while(j+d<rows && rest[(j+d)*columns+i]===peak) d++
    grow: for(;i+w<columns;w++) for(let k=0;k<d;k++) if(rest[(j+k)*columns+i+w]!==peak) break grow
    for(let k=0;k<d;k++) rest.fill(0,(j+k)*columns+i,(j+k)*columns+i+w)
    const x=i-31+(w-1)/2,z=j-38+(d-1)/2
    cliffs.push(['cliff',x,z,w,d,Math.max(.4,peak-ground(x,z))])
  }
}

function build({scene,T,b,metal,glass,cement,field,glow,group,mesh,sign,batch,tower,texture,rng,lights,sky,sun,ambient}) {
  const {box,beam}=b
  const steel=0x39424a,black=0x15191c,rust=0x8f4d2c,olive=0x55603d,ochre=0xc49a4a,ore=0x6e2f22
  const turn=(y,x=0,z=0)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ'))
  const drum=new T.CylinderGeometry(1,1,1,12)
  // Low sun through dust.
  scene.fog?.color.set(0xd3a67a)
  if(scene.fog) scene.fog.density=.0088
  scene.background=new T.Color(0xd3a67a)
  sky?.material?.color.set(0xffc592)
  sun?.color.set(0xffd3a2)
  ambient?.color?.set(0xffe4c8)
  ambient?.groundColor?.set(0xb98560)

  // Sandstone ledges follow the corridor edges. One world-space texture bands every wall.
  const strata=texture(256,ctx=>{
    for(let y=0;y<256;y++) {
      const band=.5+.5*Math.sin(y*Math.PI*18/256)*Math.sin(y*Math.PI*4/256+1),v=146+band*92+rng()*16
      ctx.fillStyle='rgb('+(v|0)+','+(v*.95|0)+','+(v*.88|0)+')'
      ctx.fillRect(0,y,256,1)
    }
    for(let i=0;i<2600;i++) {
      ctx.fillStyle=i%2?'#0000001d':'#ffffff17'
      ctx.fillRect(rng()*256,rng()*256,1+rng()*6,1+rng()*2)
    }
    ctx.fillStyle='#2a120a30'
    for(let i=0;i<26;i++) ctx.fillRect(rng()*256,rng()*256,1,20+rng()*60)
  })
  strata.wrapS=strata.wrapT=T.RepeatWrapping
  const bands=[0xb5673b,0xcd8752,0x9c5230,0xd8a26e,0xa85f3a,0x8a472b]
  const rock=batch(scene)
  for(const [x,z] of edges) {
    if((x*7+z*13)%4) continue
    const d=shape(x,z)[0],nx=shape(x+.5,z)[0]-shape(x-.5,z)[0],nz=shape(x,z+.5)[0]-shape(x,z-.5)[0],n=Math.hypot(nx,nz)||1
    const yaw=Math.atan2(nx,nz)+(rng()-.5)*.24
    for(let k=0;k<6;k++) {
      const y=1.7+k*3+rng(),tall=2.3+rng()*1.3,long=k?6+rng()*3:4.6+rng()
      const off=y/5+2.1-d-(k?.75:.25)-rng()*.3,px=x+nx/n*off,pz=z+nz/n*off
      if(y+tall/2>ground(px,pz)-.2) break
      rock.box(bands[(k+(x+z&1))%6],px,y,pz,long,tall,4,turn(yaw))
    }
  }
  // Buttes beyond the rim give the skyline its steps.
  for(const [x,z,r,h] of [[-54,122,14,30],[62,96,16,36],[-58,34,18,34],[68,12,15,30],[-46,-60,16,38],[6,-62,27,42],
    [64,-50,18,34],[70,150,14,28],[-34,186,16,30],[28,188,18,26]]) {
    for(let k=0;k<4;k++) {
      rock.box(bands[(k*2+1)%6],x+rng()*3,ground(x,z)-2+h*(k+.5)/4,z+rng()*3,r*(2-.36*k),h/4+.2,r*(1.7-.3*k),turn(rng()*.5+k*.3))
    }
  }
  // The stone arch over the road.
  for(let i=0;i<=12;i++) {
    const u=i/12,rise=Math.sin(u*Math.PI)
    rock.stone(bands[i%6],mix(2.5,24.5,u),8.1+5*rise,121+Math.sin(i*2.1)*.5,2.6,2+rise*.5,2.9+i%3*.3,turn(i*.7))
  }
  rock.box(bands[3],13.5,13.6,121,13,1.3,4.6,turn(.05))
  for(const [x,z,w,d,h] of [[3,119,3,3,7],[24,123,3,3,7],[4.5,124,2,2,3]]) rock.stone(bands[2],x,h/2,z,w,h,d,turn(x))
  // Iron ore spilled around the bin and along the rails.
  for(let i=0;i<34;i++) {
    const a=rng()*6.28,r=rng()*3.4,size=.25+rng()*.5
    rock.stone(ore,14+Math.cos(a)*r,size*.4,-20.5+Math.sin(a)*r,size,size*.7,size,turn(a))
  }
  for(const x of [-3.5,7.5]) rock.stone(bands[4],x,2.4,-32.4,1.9,3.2,1.9,turn(x))
  rock.finish(strata,7)

  // Tyre tracks lead from the crash to the mine gate.
  const ruts=texture(64,ctx=>{
    for(const x of [7,45]) {
      ctx.fillStyle='#0009'
      ctx.fillRect(x,0,12,64)
      ctx.fillStyle='#000b'
      for(let y=0;y<64;y+=8) ctx.fillRect(x,y,12,4)
    }
  })
  ruts.wrapT=T.RepeatWrapping
  const path=[]
  for(let i=1;i<road.length;i++) {
    const [ax,az]=road[i-1],[bx,bz]=road[i],n=Math.ceil(Math.hypot(bx-ax,bz-az)/2)
    for(let j=0;j<n;j++) path.push([mix(ax,bx,j/n),mix(az,bz,j/n)])
  }
  path.push(road.at(-1))
  const tracks=new T.PlaneGeometry(1,1,1,path.length-1)
  path.forEach(([x,z],i)=>{
    const [ax,az]=path[Math.max(0,i-1)],[bx,bz]=path[Math.min(path.length-1,i+1)],len=Math.hypot(bx-ax,bz-az)
    for(const side of [0,1]) {
      const u=x+(side-.5)*3.4*(bz-az)/len,v=z-(side-.5)*3.4*(bx-ax)/len
      tracks.attributes.position.setXYZ(i*2+side,u,ground(u,v)+.09,v)
      tracks.attributes.uv.setXY(i*2+side,side,i*.6)
    }
  })
  const decal={transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}
  mesh(scene,tracks,new T.MeshBasicMaterial({map:ruts,color:0x3c2414,opacity:.5,...decal}))

  // Crash site. The rotor is still turning when the player stands up.
  const puff=texture(64,ctx=>{
    const fade=ctx.createRadialGradient(32,32,2,32,32,32)
    fade.addColorStop(0,'#ffff')
    fade.addColorStop(.55,'#fff8')
    fade.addColorStop(1,'#fff0')
    ctx.fillStyle=fade
    ctx.fillRect(0,0,64,64)
  })
  const cloud=(color,opacity)=>{
    const sprite=new T.Sprite(new T.SpriteMaterial({map:puff,color,opacity,transparent:true,depthWrite:false}))
    scene.add(sprite)
    return sprite
  }
  const scorch=new T.PlaneGeometry(15,15,15,15).rotateX(-Math.PI/2).translate(8.5,0,133)
  for(let i=0;i<scorch.attributes.position.count;i++) {
    scorch.attributes.position.setY(i,ground(scorch.attributes.position.getX(i),scorch.attributes.position.getZ(i))+.07)
  }
  mesh(scene,scorch,new T.MeshBasicMaterial({map:puff,color:0x120c08,opacity:.8,...decal}))
  const wreck=group(scene,8,ground(8,132)+1.02,132)
  wreck.rotation.set(-.1,.9,.3,'YXZ')
  const {Kite,Rotor,Fan,Hauler}=field
  if(Kite) {
    wreck.add(Kite,Rotor,Fan)
    Kite.castShadow=true
    Rotor.position.set(0,1.67,0)
    Fan.position.set(.21,1.42,7)
  }
  const flames=[[0,1.9,2.1,3.2],[.5,1.3,3.2,2.2],[-.6,.9,1.2,1.7]].map(([x,y,z,size])=>glow(wreck,x,y,z,0xff7a22,size))
  wreck.updateMatrixWorld()
  const engine=wreck.localToWorld(new T.Vector3(0,2,2.2))
  const smoke=Array.from({length:7},()=>cloud(0x1b1715,.5))
  // Torn panels and seats mark the line of the furrow.
  for(const [x,z,w,d,tilt,color] of [[11,138,1.6,.9,.5,0x49565c],[13.4,142.5,1.1,1.3,-.3,0x49565c],[9.2,136.4,.6,.7,.2,black],
    [14.6,145,2.2,.5,.9,0x5b6a70],[5.4,134.6,1.3,.8,-.7,0x49565c],[12.1,140,.5,.6,.1,black],[3.6,130.2,1.8,.4,1.1,0x5b6a70]]) {
    box(color,x,ground(x,z)+.14,z,w,.07,d,turn(x*3,tilt*.4,tilt*.3))
  }
  beam(steel,10.5,ground(10.5,139)+.1,139,12.6,ground(12.6,141)+.5,141,.05)
  box(0x2f6a55,15.2,ground(15.2,137)+.2,137.6,.9,.4,.5,turn(.4))
  const birds=new T.BufferGeometry()
  birds.setAttribute('position',new T.Float32BufferAttribute([-1.4,.14,.1,0,0,-.4,0,0,.32,1.4,.14,.1,0,0,.32,0,0,-.4,0,0,.32,.16,0,.7,-.16,0,.7],3))
  const feather=new T.MeshBasicMaterial({color:0x17120f,side:T.DoubleSide})
  const vultures=[0,1,2].map(()=>mesh(scene,birds,feather))
  const weeds=[0,1].map(()=>mesh(scene,new T.IcosahedronGeometry(.48,1),new T.MeshBasicMaterial({color:0x8a6a3c,wireframe:true})))

  // The last two trucks of the convoy leave under the arch.
  const lane=[...road.slice(1,6),[9,60],[8.3,47.4]],spans=lane.slice(1).map(([x,z],i)=>Math.hypot(x-lane[i][0],z-lane[i][1]))
  const total=spans.reduce((a,c)=>a+c,0)
  function along(run) {
    let i=0
    while(i<spans.length-1 && run>spans[i]) run-=spans[i++]
    const f=run/spans[i]
    return [mix(lane[i][0],lane[i+1][0],f),mix(lane[i][1],lane[i+1][1],f)]
  }
  const convoy=Hauler?[[13,0],[0,9.2]].map(([lead,gap])=>{
    const truck=Hauler.clone()
    scene.add(truck)
    return {truck,lead,stop:total-gap,dust:[0,1,2].map(()=>cloud(0xcfa77c,.3))}
  }):[]

  // Survey post: a roofless hut, a relay mast and a wind pump that still turns.
  cement.box(0xc19a74,-11,1.3,101.5,6.4,2.6,.4)
  cement.box(0xc19a74,-13.2,2.9,101.5,2,.6,.4)
  cement.box(0xb58f6b,-14,1.1,103,.4,2.2,3)
  metal.box(rust,-11,2.86,103.3,6.8,.08,3.9,turn(0,.09))
  for(const x of [-13.6,-8.4]) beam(steel,x,1.5,101.8,x,2.7,104.6,.05)
  box(0x6a4a30,-9,.45,102.3,1.6,.9,.6)
  sign(scene,'SURVEY  POST  K-2',-12.2,2.05,101.72,2.9,.5,'#5a3a22','#f0d6a8')
  tower(b,-12.5,0,99.8,9)
  lights.push(glow(scene,-12.5,10.6,99.8,0xff3617,3))
  for(const [a,c] of [[-1,-1],[1,-1],[-1,1],[1,1]]) {
    beam(steel,-3+a*1.1,0,95+c*1.1,-3+a*.28,9,95+c*.28,.07)
    for(let y=0;y<9;y+=3) beam(steel,-3+a*(1.1-y*.091),y,95+c*(1.1-y*.091),-3-a*(.83-y*.091),y+3,95+c*(.83-y*.091),.035)
  }
  box(steel,-3,8.3,95,1.9,.08,1.9)
  box(steel,-3,9.3,95,.3,.5,1.5)
  box(rust,-3,9.9,93.7,.06,1.3,1.5)
  const pump=group(scene,-3,9.3,95.85),vanes=batch(pump)
  for(let i=0;i<16;i++) vanes.box(i%4?0xa7adb0:rust,Math.sin(i*Math.PI/8)*1.35,Math.cos(i*Math.PI/8)*1.35,0,.42,1.7,.03,turn(0,0,-i*Math.PI/8).multiply(turn(.35)))
  vanes.shape(new T.TorusGeometry(2.15,.035,5,24),steel,0,0,0,1,1,1)
  vanes.finish().castShadow=false
  beam(steel,-3,9.2,95,-3,.9,95,.03)
  b.shape(drum,0x6c7b80,-6.5,.55,94.5,1.25,1.1,1.25)
  glass.shape(drum,0x3f7f86,-6.5,1.06,94.5,1.15,.02,1.15)
  beam(steel,-3,.5,95,-5.4,.9,94.7,.05)

  // Checkpoint: gatehouse, raised boom, the camera generator and a searchlight.
  metal.box(0x7d5c46,15,1.35,65,3,2.7,3)
  box(black,15,2.79,65,3.5,.16,3.5)
  glass.box(0xffb866,13.47,1.7,65,.05,.7,1.5)
  glow(scene,13.3,1.7,65,0xff9a3c,2.2).material.opacity=.5
  box(steel,12.9,.6,62.7,.3,1.2,.3)
  for(let i=0;i<7;i++) box(i%2?0xd9d4c4:0xb5321c,12.9-i*.34-.17,1.3+i*.72,62.7,.76,.12,.1,turn(0,0,-1.13))
  box(black,13.3,.95,62.7,.5,.5,.3)
  sign(scene,'HALT  /  POST 3',17,1.65,62.16,2.8,.7,'#8f2f1a')
  beam(steel,16.4,0,66.9,16.4,5.2,66.9,.04)
  const cloth=new T.PlaneGeometry(1.7,1,8,1).translate(.87,0,0)
  mesh(scene,cloth,new T.MeshBasicMaterial({color:0x7a2618,side:T.DoubleSide}),16.4,4.6,66.9)
  metal.box(ochre,.5,1,56.5,2.2,1.6,3.4)
  box(steel,.5,.14,56.5,2.4,.28,3.6)
  box(black,1.63,1.15,56.5,.06,.7,1.1)
  for(let i=-1;i<=1;i++) glass.box(i?0x62ffb0:0xffa238,1.67,1.3,56.5+i*.3,.03,.08,.14)
  sign(scene,'CCTV  POWER',1.68,1.72,56.5,1.5,.34,'#16424b','#70ffdd').rotation.y=Math.PI/2
  beam(steel,.1,1.8,55.3,.1,2.9,55.3,.07)
  for(const [x,z] of [[4,63.2],[2,48.2]]) beam(black,.9,.04,x>3?58.2:54.8,x,.04,z,.04)
  beam(black,1.2,.04,58.2,20,.04,63.1,.04)
  const fumes=cloud(0x2a2622,.35)
  const lamp=group(scene,19.5,8.6,58.6)
  lamp.rotation.order='YXZ'
  const cone=new T.ConeGeometry(3.4,30,16,1,true).translate(0,-15,0).rotateX(Math.PI/2)
  mesh(lamp,cone,new T.MeshBasicMaterial({color:0xffe6ac,opacity:.075,transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,fog:false}))
  glow(lamp,0,0,-.2,0xfff0c4,3.4)

  // Truck yard: tents, the open cargo and a fuel bowser.
  const prism=new T.CylinderGeometry(1,1,1,3)
  for(const z of [36,43]) {
    b.shape(prism,0x8b7c57,19,2.3/3,z,4/1.732,4.6,2.3/1.5,turn(0,-Math.PI/2))
    box(0x2b261d,19,.8,z+2.31,1,1.6,.04)
    for(const side of [-1,1]) beam(0x5c5038,19,2.3,z+side*2.3,19,0,z+side*3.6,.02)
    glow(scene,19,.9,z+2.5,0xffa14a,1.8).material.opacity=.45
  }
  box(olive,8,.35,25,2,.7,1.4)
  box(0x48512f,8.2,.95,24.2,2,.07,1.1,turn(0,-1.1))
  for(let i=-1;i<=1;i++) {
    b.shape(drum,0x7c8a78,7.9,.62,25+i*.4,.13,1.5,.13,turn(0,0,Math.PI/2))
    b.shape(drum,0xb5321c,8.72,.62,25+i*.4,.135,.16,.135,turn(0,0,Math.PI/2))
  }
  box(0x9aa3a6,9.6,.3,25.3,.9,.6,.7)
  for(const x of [9.42,9.8]) glass.shape(drum,0xd8c9a2,x,.62,25.3,.17,.03,.17)
  sign(scene,'LAB 9  /  FRAGILE',9.6,.3,25.66,.84,.3,'#d9d2bd','#3a2a1e')
  b.shape(drum,0x8a8f84,20,1.6,21,1.1,4.4,1.1,turn(0,Math.PI/2))
  box(steel,20,.5,21,2,.2,4.8)
  for(const z of [19.4,22.6]) for(const side of [-1,1]) b.shape(drum,black,20+side*1.05,.42,z,.42,.3,.42,turn(0,0,Math.PI/2))
  sign(scene,'FUEL',18.87,1.6,21,1.5,.6,'#b5321c').rotation.y=-Math.PI/2
  for(const [x,z,c] of [[21.6,24.6,rust],[22.4,24.9,0x4f6a78],[21.9,25.5,rust]]) b.shape(drum,c,x,.46,z,.3,.92,.3)
  b.shape(drum,0x3b3f41,-3,.45,28,.36,.9,.36)
  const embers=glow(scene,-3,1.1,28,0xff8a2e,2.4)
  for(const [x,z] of [[-4.2,28.5],[-2.2,29.1],[-2.6,26.9]]) box(0x6a4a30,x,.2,z,.45,.4,.45,turn(x))

  // Compound gate.
  for(const x of [-.2,8.2]) box(steel,x,3.1,4,.4,6.2,.4)
  box(steel,4,6.1,4,8.8,.5,.3)
  for(let x=0;x<8;x+=1.6) beam(steel,x,5.3,4,x+.8,5.9,4,.04)
  box(steel,4,5.3,4,8.4,.1,.1)
  sign(scene,'IRON VALLEY MINE   No. 3',4,6.1,4.17,7.6,.46,'#3a2418','#e9c38f')

  // Hoist house, headframe and the ore belt.
  metal.box(0x8d4c2e,-8,1.9,-3,6,3.8,5)
  box(black,-8,3.88,-3,6.6,.16,5.6)
  glass.box(0xffc27a,-8,2.3,-.47,1.6,.8,.05)
  box(0x2b3336,-4.55,.65,-3,.7,1.3,1.6)
  glass.box(0x66ffd0,-4.18,1.2,-3,.03,.34,1,turn(0,0,.3))
  const ready=glow(scene,-4.1,1.25,-3,0x3dffc0,1.3)
  sign(scene,'HOIST  /  VENT 3',-4.97,2.5,-3,2.2,.42,'#16424b','#70ffdd').rotation.y=Math.PI/2
  const winch=group(scene,-6,1,-6.6),spool=batch(winch)
  spool.shape(drum,0x51585c,0,0,0,.72,2,.72,turn(0,0,Math.PI/2))
  for(const x of [-1,1]) {
    spool.shape(drum,rust,x,0,0,.95,.08,.95,turn(0,0,Math.PI/2))
    for(let i=0;i<4;i++) spool.box(black,x*1.06,Math.sin(i*1.57)*.6,Math.cos(i*1.57)*.6,.04,.18,.18)
  }
  spool.finish()
  for(const x of [-7.1,-4.9]) box(steel,x,.6,-6.6,.14,1.2,1.5)
  for(const [x,z] of [[-8,-18],[-4,-18],[-8,-14],[-4,-14]]) {
    box(steel,x,8.5,z,.36,17,.36)
    const u=x===-8?-4:-8,v=z===-18?-14:-18
    for(let y=0;y<16;y+=4) {
      beam(0x5c4a3c,x,y,z,u,y+4,z,.06)
      beam(0x5c4a3c,x,y,z,x,y+4,v,.06)
      box(steel,(x+u)/2,y+4,z,4,.14,.14)
      box(steel,x,y+4,(z+v)/2,.14,.14,4)
    }
  }
  for(const x of [-7.6,-4.4]) {
    beam(steel,x,17,-14,x,0,-8.8,.2)
    beam(steel,x,8.5,-11.4,x,8.5,-14,.08)
    box(steel,x+Math.sign(x+6)*-.35,18.2,-16,.16,2,1.2)
  }
  // Hoist ropes climb from the drum, pass over the sheaves and drop down the shaft.
  for(const x of [-6.7,-5.3]) {
    beam(black,x,1.7,-6.6,x,20.2,-15.3,.03)
    beam(black,x,18.9,-17.5,x,1.1,-17.5,.03)
  }
  beam(steel,-7.6,5,-10.4,-4.4,5,-10.4,.08)
  for(const z of [-16.75,-15.25]) box(steel,-6,17.25,z,4.3,.3,.25)
  cement.box(0x8d8478,-6,.55,-16,3.4,1.1,3.4)
  box(black,-6,1.11,-16,2.7,.03,2.7)
  lights.push(glow(scene,-6,20.4,-16,0xff3617,3.4))
  const sheaves=group(scene,-6,18.9,-16),wheel=batch(sheaves)
  for(const x of [-.7,.7]) {
    wheel.shape(new T.TorusGeometry(1.5,.09,6,22),0x2a2f33,x,0,0,1,1,1,turn(Math.PI/2))
    for(let i=0;i<3;i++) wheel.box(rust,x,0,0,.07,2.9,.11,turn(0,i*Math.PI/3))
  }
  wheel.beam(steel,-1.2,0,0,1.2,0,0,.1)
  wheel.finish()
  const slope=Math.atan2(5.6,13.9)
  box(0x1b1d1f,4.35,4.8,-16,15,.12,1.2,turn(0,0,slope))
  for(const side of [-1,1]) {
    box(ochre,4.35,5.05,-16+side*.66,15,.3,.06,turn(0,0,slope))
    for(const x of [1,5,9]) beam(steel,x,0,-16+side*.8,x,2.85+x*.403,-16+side*.55,.07)
  }
  for(const x of [1,5,9]) box(steel,x,2.8+x*.403,-16,.12,.12,1.5)
  metal.box(0x6f4a35,-2.4,1.4,-16,2.4,2.8,1.8)
  metal.box(0x6f4a35,11.6,7.9,-16,1.6,1.4,1.6)
  metal.box(0x6f4a35,13.5,5.2,-16,4,2.8,4)
  b.shape(new T.CylinderGeometry(2.8,.7,1.8,4),0x5a3b2a,13.5,2.9,-16,1,1,1,turn(Math.PI/4))
  for(const a of [-1,1]) for(const c of [-1,1]) beam(steel,13.5+a*1.85,0,-16+c*1.85,13.5+a*1.85,3.9,-16+c*1.85,.09)
  const lumps=group(scene,-2.6,2.05,-16),chunk=batch(lumps)
  lumps.rotation.z=slope
  for(let i=0;i<10;i++) chunk.stone(i%3?ore:0x834030,i*1.5+.3,.17,Math.sin(i*5)*.25,.3+i%2*.08,.17,.26,turn(i))
  chunk.finish().castShadow=false
  // Narrow rails run from the sealed portal to the loaded tubs.
  for(const side of [-1,1]) box(0x4a4e50,2+side*.45,.09,-21.6,.07,.1,19.4)
  for(let z=-31;z<-12;z+=.8) box(0x4a3424,2,.04,z,1.5,.07,.2)
  for(const z of [-21,-18.6]) {
    metal.box(rust,2,.85,z,1.3,.8,2)
    box(steel,2,.4,z,1.1,.14,1.7)
    for(const side of [-1,1]) for(const end of [-1,1]) b.shape(drum,black,2+side*.5,.22,z+end*.6,.22,.1,.22,turn(0,0,Math.PI/2))
    for(let i=0;i<4;i++) b.stone(ore,2+Math.sin(i*4+z)*.3,1.28,z-.6+i*.4,.4,.24,.36,turn(i))
  }
  for(const x of [-2,6]) cement.box(0x9a8f80,x,2.7,-31.2,1.3,5.4,1.6)
  cement.box(0x9a8f80,2,5.6,-31.2,9.6,1.5,1.9)
  for(const side of [-1,1]) {
    metal.box(0x4b4f51,2+side*1.69,2.42,-31.6,3.36,4.84,.2)
    for(let i=0;i<5;i++) box(i%2?black:0xd9a520,2+side*(.35+i*.67),.35,-31.48,.67,.6,.05)
    lights.push(glow(scene,2+side*4.3,4.5,-30.3,0xff3617,2.6))
  }
  glass.box(0xffb45c,2,2.4,-31.48,.05,4.7,.04)
  sign(scene,'SHAFT 3   /   NO ENTRY',2,5.6,-30.24,6.6,.8,'#3a2418','#e9c38f')

  // Vent stack: the way in.
  b.shape(drum,0x8d8478,-25,.6,-31,1.5,1.2,1.5)
  metal.box(0x59626a,-25,2.4,-31,2.6,2.4,2.6)
  box(black,-25,3.65,-31,2.9,.1,2.9)
  b.shape(drum,black,-25,2,-29.68,.72,.04,.72,turn(0,Math.PI/2))
  for(let i=0;i<5;i++) box(steel,-25,1.4+i*.3,-29.62,1.6,.04,.04)
  sign(scene,'VENT 3',-25,3.18,-29.68,1.4,.44,'#2c3438','#e9c38f')
  box(0x2f6a55,-23.44,.75,-31,.1,1.1,.9)
  const fan=group(scene,-25,2,-29.66),blades=batch(fan)
  for(let i=0;i<4;i++) blades.box(0x9aa3a6,0,0,0,.2,1.3,.03,turn(0,0,i*Math.PI/4).multiply(turn(.4)))
  blades.finish().castShadow=false
  const draft=[0,1].map(()=>cloud(0xd8c2a2,.25))

  return (s,t,dt)=>{
    // Rotor and tail rotor wind down over the first half minute.
    const spin=84*(1-Math.exp(-t/6))
    if(Rotor) Rotor.rotation.y=spin
    if(Fan) Fan.rotation.x=spin*1.7
    flames.forEach((f,i)=>f.material.opacity=.55+.3*Math.sin(t*(9+i*3.1)+i)+.12*Math.sin(t*23+i*2))
    smoke.forEach((puff,i)=>{
      const age=(t*.11+i/7)%1,size=1.6+age*8
      puff.position.set(engine.x+age*age*10+Math.sin(i*3+t*.4)*age,engine.y+age*17,engine.z-age*4)
      puff.scale.set(size,size,1)
      puff.material.opacity=.6*(1-age)*Math.min(1,age*9)
    })
    vultures.forEach((bird,i)=>{
      const a=t*(.19+i*.03)+i*2.2,r=10+i*4
      bird.position.set(9+Math.cos(a)*r,24+i*3+Math.sin(t*.3+i)*1.2,133+Math.sin(a)*r)
      bird.rotation.set(0,Math.PI-a,.3+.08*Math.sin(t*1.3+i),'YXZ')
    })
    weeds.forEach((weed,i)=>{
      const u=(t*(.045+i*.012)+i*.37)%1,x=i?mix(-11,6,u):mix(1,20,u),z=i?90:128,grow=Math.min(1,u*8,(1-u)*8)
      weed.position.set(x,ground(x,z)+.45+.3*Math.abs(Math.sin(u*40)),z+Math.sin(u*9)*1.5)
      weed.rotation.z=-u*46
      weed.scale.setScalar(grow)
    })
    for(const {truck,lead,stop,dust} of convoy) {
      // Both trucks stop at the tail of the parked column, where their collision boxes wait.
      const run=Math.min(stop,lead+t*6),[x,z]=along(run-2),[u,v]=along(run)
      truck.position.set(u,ground(u,v),v)
      truck.rotation.y=Math.atan2(z-v,u-x)
      dust.forEach((d,i)=>{
        const back=4+i*2.6+(t*3+i)%1.4,size=3+i*1.5
        d.visible=run<stop
        d.position.set(u-(u-x)/2*back,.9+i*.5,v-(v-z)/2*back)
        d.scale.set(size,size,1)
      })
    }
    pump.rotation.z=t*1.3
    winch.rotation.x=t*.5
    sheaves.rotation.x=t*1.4
    lumps.position.set(-2.6+Math.cos(slope)*(t*.8%1.5),2.05+Math.sin(slope)*(t*.8%1.5),-16)
    fan.rotation.z=t*7
    draft.forEach((d,i)=>{
      const age=(t*.3+i/2)%1,size=1+age*2.4
      d.position.set(-25+age*1.5,3.9+age*5,-31)
      d.scale.set(size,size,1)
      d.material.opacity=.25*(1-age)
    })
    const size=.8+((t*.5)%1)*1.4
    fumes.position.set(.1+((t*.5)%1)*.8,3+((t*.5)%1)*2.2,55.3)
    fumes.scale.set(size,size,1)
    fumes.visible=lamp.visible=s.stage<2
    lamp.rotation.set(-.3,Math.PI+.75*Math.sin(t*.33),0)
    embers.material.opacity=.6+.25*Math.sin(t*11)+.1*Math.sin(t*27)
    ready.visible=s.stage>3 || t%1<.6
    const pos=cloth.attributes.position
    for(let i=0;i<pos.count;i++) pos.setZ(i,Math.sin(pos.getX(i)*3.4-t*5)*.13*pos.getX(i))
    pos.needsUpdate=true
  }
}

function drawMap(c) {
  c.lineJoin=c.lineCap='round'
  c.strokeStyle='#c9a06a55'
  c.lineWidth=3.2
  c.beginPath()
  for(const [x,z] of road) c.lineTo(x,z)
  c.stroke()
  c.strokeStyle='#6f7f8a'
  c.lineWidth=.5
  c.beginPath()
  c.moveTo(2,-31)
  c.lineTo(2,-12)
  c.stroke()
  c.fillStyle='#ff8a3a'
  c.beginPath()
  c.arc(8,132,2,0,7)
  c.fill()
}

export const canyon={
  name:'Iron Valley', id:5,
  spawn:{x:17,z:140,yaw:-.3,pitch:.02}, east, south,
  pickups:[[14.7,135.8,'medkit'],[14,122,'ammo'],[2,97,'K9'],[17.5,68,'grenade'],[10,40,'medkit'],[9,-7,'ammo']],
  time:'17:40', title:'Hard landing',
  story:'You followed the convoy south all day. At dusk its escort spotted your helicopter. The pilot put it down in Iron Valley and the rifle burned with the cabin. You have a pistol and a set of tyre tracks. Follow the trucks into the mine.',
  briefing:'The convoy went north under the stone arch. The survey post beyond it has a working radio. Cameras guard the checkpoint and their generator sits north of the fence. Pass the fence through the gate, the slot canyon in the west wall or the ledge above the east wall. Check the cargo in the truck yard. The mine gate stays shut, so release the vent hatch at the hoist house and climb into the vent in the north-west pocket.',
  transmission:'Mara • That mine is on no chart I ever flew. Find out what the trucks carry.',
  radio:'RELAY  /  K-2',
  objectives:[
    {x:-11,z:103.6,name:'Reach the survey radio',action:'Call Mara'},
    {x:2.7,z:56.5,name:'Cut camera power',action:'Stop generator'},
    {x:8,z:26.6,name:'Inspect the cargo',action:'Open crate'},
    {x:-3,z:-3,name:'Release the vent hatch',action:'Release hatch'},
    {x:-20.5,z:-27,name:'Enter the vent shaft',action:'Climb in'}
  ],
  messages:['Mara has your position','Cameras dark','Missiles, and one case of studio tape for Lab 9','Vent hatch released'],
  cameras:[{x:4,z:63.4,yaw:Math.PI},{x:20,z:63.4,yaw:Math.PI},{x:2,z:48.2,yaw:-.35}],
  cabins:[[-3,19,7,5,3.4]],
  fences:[[2.5,62,10,.25],[17.75,62,10.5,.25],[-3.25,4,6.5,.25],[12.5,4,9,.25]],
  barriers:[[5,68,4,1],[15,70,4,1],[13.5,50,5,1],[1,34,1,5],[5,-11,5,1],[-2,-26,1,4],[10,-27,4,1]],
  crates:[[4,97,1.3],[17.5,66.6,1.3],[4,49,2.6],[5.5,49,1.3],[3,40,2.6],[12.5,29,2.6],[12.5,30.5,1.3],[-6,27,1.3],
    [1,9,2.6],[2.5,9,1.3],[11,-7,2.6],[11,-5.5,1.3],[6,-21,1.3],[-21,-23.4,1.3]],
  rocks:[[2,142,4,3,2.2],[20,129,3,4,2.6],[3,126,4,4,3],[9,115,4,3,2.4],[14,110,3,3,1.8],[4,104,4,5,2.6],[-2,110,4,3,2],
    [8,100,3,3,2],[5,93,3,4,2.2],[-4,86,3,3,2],[5,78,4,3,2.4],[12,76,3,4,2.2],[0,73,3,3,1.8],[-24,76,2,2,1.6],
    [-19.5,49.5,2,2,1.5],[-7,40,3,3,2],[22,22,3,4,2.4],[-6.5,8.5,2.5,2.5,2],[15,-22,4,4,2.6],[12,-25,3,3,2],[-9,-24,3,3,2.2]],
  towers:[[19.5,57.5],[13,-3]],
  trucks:[[8,20,0],[8,32,0],[18,27,0]],
  hangars:[],
  lamps:[[-6,105.5],[6.3,64],[14,46],[-1.5,24.5],[14.5,34],[14,13.5],[-1.5,-1],[9.5,-11.5],[-11,-22.5],[8,-26]],
  routes:[
    [[-7,107],[1,107],[1,102],[-6,101]], [[2,91],[3,80],[0,80],[-1,91]],
    [[9,66],[11,66],[11,70],[9,70]], [[-12,108],[-16,104],[-16,99],[-16,104]],
    [[-23,82],[-24,70],[-22,60],[-24,70]], [[3,59],[5.8,59],[5.8,52],[3,52]],
    [[27.5,66],[28,54],[27.5,60]], [[11.5,60.5],[11.5,53],[13,53],[13,60.5]],
    [[16,60],[16,54],[22,54],[22,60]], [[3,45],[3,37.5],[13,37.5],[13,45],[13,37.5],[3,37.5]],
    [[-4,26],[-4,31],[2,31],[2,26]], [[16,24],[16,16],[13,16],[13,24]],
    [[4.5,27],[11.5,27],[11.5,21],[11.5,27]], [[13,41],[15.5,39.5],[22,39.5],[15.5,39.5]],
    [[-2,23.5],[-7.5,23.5],[-7.5,14],[2,14],[2,23.5]], [[6,12],[12,12],[12,7],[6,7]],
    [[9.5,1],[16.5,1],[16.5,-7],[16.5,1]], [[2,6],[6,6],[6,2],[2,2]],
    [[-3,1],[-3,-8],[0,-8],[0,1]], [[-10,-11],[-10,-21],[-2,-22],[-10,-21]],
    [[4,-13],[10,-13],[10,-19.5],[4,-19.5]], [[0,-27],[5,-27],[5,-24],[0,-24]],
    [[2,-9.5],[8,-9.5],[8,-4],[2,-4]], [[-13,-21],[-19,-25],[-17,-29],[-13,-25]]
  ],
  extra:[...cliffs,
    ['wreck',7,131.2,4,4,2.6],['wreck',11.5,135,3.5,3,1.6],
    ['ruin',-11,101.5,6.4,.4,2.6],['ruin',-14,103,.4,3,2.2],['ruin',-9,102.3,1.6,.6,.9],['mast',-12.5,99.8,2.8,2.6,9],['pump',-3,95,2.4,2.4,9],['tank',-6.5,94.5,2.4,2.4,1.1],
    ['hut',15,65,3,3,2.7],['boom',13,62.7,.6,.4,1.2],['genset',.5,56.5,2.2,3.4,1.8],
    ['tent',19,36,4,4.6,2.2],['tent',19,43,4,4.6,2.2],['cargo',8,25,2,1.4,.7],['cargo',9.6,25.3,.9,.7,.6],
    ['lorry',8.3,46,3.4,8,3.7],['lorry',8.6,55.2,3.4,8,3.7],['bowser',20,21,2.4,5,2.6],['drums',22,25,1.5,1.5,.9],['drum',-3,28,.8,.8,.9],
    ['post',-.2,4,.5,.5,6.2],['post',8.2,4,.5,.5,6.2],
    ['shed',-8,-3,6,5,3.8],['console',-4.55,-3,.7,1.6,1.3],['winch',-6,-6.6,2.4,1.9,1.9],
    ['leg',-8,-18,.5,.5,17],['leg',-4,-18,.5,.5,17],['leg',-8,-14,.5,.5,17],['leg',-4,-14,.5,.5,17],
    ['leg',-7.6,-8.9,.5,.6,2],['leg',-4.4,-8.9,.5,.6,2],['collar',-6,-16,3.4,3.4,1.1],
    ['belt',-2.4,-16,2.4,1.8,2.8],['leg',1,-16,.4,1.8,3.5],['leg',5,-16,.4,1.8,5],['leg',9,-16,.4,1.8,6.7],['bin',13.5,-16,4,4,6.6],
    ['tub',2,-19.8,1.4,4.5,1.4],['vent',-25,-31,3,3,3.6]],
  roofs:[[13.5,121,17,5,8.6,14.2],[-11,103.3,6.8,3.9,2.7,3]],
  ground, drawMap, build
}
