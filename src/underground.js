// Chapter 6. The lab is carved as rooms [x0,z0,x1,z1,style,ceiling,floor] on a one metre grid.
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
          const mid=(first+k-1)/2,long=k-first
          if(dx) visit(style,dx<0?x0-.65:x1+.65,z0+mid,.3,long,from,ceil,dx,0,from===floor)
          else visit(style,x0+mid,dz<0?z0-.65:z1+.65,long,.3,from,ceil,0,dz,from===floor)
        }
        from=base
        first=k
      }
    }
  }
}
const steps=[-5,-3,-1,1,3,5].map(x=>['step',x+.5,56,2,1,ramp(x)+1.1])

function build({scene,T,b,metal,glass,cement,glow,group,mesh,sign,batch,texture,rng,lights,sky,sun,ambient}) {
  const {box,beam}=b
  const steel=0x39424a,black=0x121518,dark=0x2b3336,hazard=0xd9a520,rust=0x7d4630,teal=0x2f7f86
  const turn=(y,x=0,z=0)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ'))
  const drum=new T.CylinderGeometry(1,1,1,14),tyre=new T.CylinderGeometry(1,1,1,8),spike=new T.ConeGeometry(1,1,6),ring=new T.TorusGeometry(1,.08,6,20)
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
    ambient.intensity=.95
    ambient.color?.set(0x9db0c4)
    ambient.groundColor?.set(0x564b42)
  }
  for(const [color,power,reach,x,y,z] of [[0xbfe4ff,14,15,-28.6,5.4,55.5],[0x38e0c8,46,28,17.5,2.4,51.5],
    [0xffd9a0,46,22,13,4,6],[0xffb060,110,38,36,6.5,-24]]) {
    const light=new T.PointLight(color,power,reach)
    light.position.set(x,y,z)
    scene.add(light)
  }
  const basalt=texture(256,ctx=>{
    ctx.fillStyle='#bcb4ab'
    ctx.fillRect(0,0,256,256)
    for(let i=0;i<5200;i++) {
      const r=1+rng()*5
      ctx.fillStyle=i%3?'#00000024':'#ffffff1d'
      ctx.fillRect(rng()*256,rng()*256,r,r*.6)
    }
    ctx.strokeStyle='#8a3a2255'
    for(let i=0;i<9;i++) {
      ctx.lineWidth=1+rng()*3
      ctx.beginPath()
      ctx.moveTo(rng()*256,0)
      ctx.bezierCurveTo(rng()*256,90,rng()*256,170,rng()*256,256)
      ctx.stroke()
    }
  })
  basalt.wrapS=basalt.wrapT=T.RepeatWrapping
  const stone=batch(scene),pane=batch(scene)
  const skin={lab:cement,tunnel:cement,hall:cement,duct:metal,cave:stone}
  const tone={lab:[0xd4dadd,0x8d979c,0xc3c9cc],tunnel:[0x7d8387,0x5b6063,0x6f7477],hall:[0x8c9193,0x666b6d,0x777c7e],
    duct:[0x8f9aa0,0x6f7a82,0x89949a],cave:[0x5d534b,0x4b433d,0x514942]}
  rooms.forEach(([x0,z0,x1,z1,style,ceil,floor=0],i)=>{
    const x=(x0+x1)/2,z=(z0+z1)/2,w=x1-x0+1,d=z1-z0+1
    skin[style].box(tone[style][2],x,ceil+.2,z,w,.4,d)
    // The ramp, the dock and its tunnel mouths get their own floors below.
    if(i!==2 && style!=='hall' && i<24) skin[style].box(tone[style][1],x,floor-.2,z,w,.4,d)
  })
  runs((style,x,z,w,d,from,ceil,dx,dz,solid)=>{
    skin[style].box(tone[style][0],x,(from+ceil)/2,z,w,ceil-from,d)
    if(style==='lab' && solid) box(teal,x-dx*.16,from+1.05,z-dz*.16,dx?.02:w,.12,dz?.02:d)
    if(style!=='cave') return
    // Boulders break up the flat cave faces. They stay within the wall thickness of the player.
    for(let u=1.1-Math.max(w,d)/2;u<Math.max(w,d)/2;u+=2.3) for(let y=1.2;y<ceil-from+.5;y+=3.1) {
      const lump=1.5+rng()*.6
      stone.stone(rng()<.5?0x62574e:0x54493f,x+dx*.5+(dx?0:u),from+y+rng(),z+dz*.5+(dz?0:u),dx?1:lump,1.7+rng()*.5,dz?1:lump,dx?turn(0,rng()):turn(0,0,rng()))
    }
  })

  // Vent duct. The intake fan turns behind the spawn.
  for(let x=-29;x<-11;x+=2) {
    for(const z of [53.56,57.44]) box(0x5a656d,x,5.3,z,.12,2.6,.12)
    box(0x5a656d,x,6.54,55.5,.12,.12,4)
  }
  box(0x2c3236,-21,4.02,55.5,19,.04,1.4)
  for(let x=-29.5;x<-12;x+=.5) box(0x1d2124,x,4.045,55.5,.05,.02,1.4)
  glass.shape(drum,0xcfe8ff,-30.47,5.3,55.5,1.24,.03,1.24,turn(0,0,Math.PI/2))
  b.shape(ring,steel,-30.3,5.3,55.5,1.3,1.3,1.3,turn(Math.PI/2))
  for(const y of [4.5,5.3,6.1]) box(steel,-30.05,y,55.5,.05,.05,2.5)
  glow(scene,-30.2,5.3,55.5,0xbfe4ff,5)
  const intake=group(scene,-30.25,5.3,55.5),vanes=batch(intake)
  for(let i=0;i<3;i++) vanes.box(0x1a1f23,0,0,0,.05,2.4,.44,turn(0,i*Math.PI/3).multiply(turn(.5)))
  vanes.finish().castShadow=false
  sign(scene,'VENT 3  /  INTAKE',-24,5.75,53.53,2.6,.42,'#2c3438','#e9c38f')
  for(const [z,lean] of [[53.9,.5],[54.6,.8],[57.1,-.6]]) beam(steel,-11.6,4,z,-11.2+Math.abs(lean),6.3,z+lean,.035)
  for(let i=0;i<4;i++) box(i%2?black:hazard,-12,4.03,54+i,.9,.03,1)
  for(const x of [-18,-13]) {
    glass.box(0xffe2b0,x,6.5,55.5,.5,.05,.2)
    glow(scene,x,6.4,55.5,0xffc27a,1.6).material.opacity=.5
  }

  // Balcony, parapet and the ramp down to the cavern floor.
  stone.box(tone.cave[0],-5.65,2,53,.3,4,7)
  cement.box(0x7d8387,-6,4.55,53,1,1.1,7)
  beam(steel,-6,5.2,49.6,-6,5.2,56.4,.04)
  stone.box(tone.cave[1],.42,1.81,58,12.66,.4,3,turn(0,0,-.3218))
  for(const [,x,z,w,d,h] of steps) {
    cement.box(0x7d8387,x,h/2,z,w,h,d)
    box(hazard,x,h+.03,z,w,.06,.2)
  }
  sign(scene,'LABORATORY  9',-5.49,2.3,53,5.2,1.1,'#1a2228','#cfd8dc').rotation.y=Math.PI/2
  glass.box(0xffc27a,-8.5,6.6,49.56,.9,.25,.08)
  glow(scene,-8.5,6.5,49.9,0xffa850,2.6).material.opacity=.55

  // Cavern: sump lake, pumps, stalactites and the intercom bay.
  const ripple=texture(128,ctx=>{
    ctx.fillStyle='#0b3a3c'
    ctx.fillRect(0,0,128,128)
    ctx.strokeStyle='#8ffff033'
    for(let i=0;i<46;i++) {
      ctx.lineWidth=1+rng()*2
      ctx.beginPath()
      ctx.ellipse(rng()*128,rng()*128,6+rng()*18,3+rng()*8,rng()*3,0,6.3)
      ctx.stroke()
    }
  })
  ripple.wrapS=ripple.wrapT=T.RepeatWrapping
  ripple.repeat.set(2,2.4)
  mesh(scene,new T.PlaneGeometry(10,12).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:ripple,color:0x9ffff0}),17.5,.05,51.5)
  glow(scene,17.5,1,51.5,0x2fe0c8,15).material.opacity=.22
  for(let i=0;i<40;i++) {
    const side=i%4,u=rng()*(side<2?10:12)-(side<2?5:6),r=.5+rng()*.45
    stone.stone(0x3f3833,17.5+(side<2?u:side===2?-5:5),.12,51.5+(side<2?(side?6:-6):u),r,.3,r*.8,turn(i))
  }
  for(const z of [48,53.5]) {
    metal.box(0x3f6a5a,11,.9,z,1.6,1.8,3)
    box(black,11,1.84,z,1.7,.08,3.1)
    beam(0x5a6a70,11.5,1.5,z,14,.3,z,.13)
    beam(0x5a6a70,11,1.8,z-.8,11,11.8,z-.8,.12)
    glass.box(0x62ffb0,10.18,1.4,z+1,.03,.1,.3)
  }
  beam(0x5a6a70,11,11.6,52.7,11,11.6,31,.12)
  beam(0x5a6a70,11,11.6,31,19,11.6,29.8,.12)
  const wheels=[48,53.5].map(z=>{
    const wheel=group(scene,10.1,1,z-.6),rim=batch(wheel)
    rim.shape(ring,0x1d2326,0,0,0,.62,.62,.62,turn(Math.PI/2))
    for(let i=0;i<3;i++) rim.box(rust,0,0,0,.05,1.2,.09,turn(0,i*Math.PI/3))
    rim.finish().castShadow=false
    return wheel
  })
  for(const [x,z,h] of [[5,50,3.4],[16.5,38,3.8],[-2,47.5,2.6]]) {
    stone.shape(spike,0x5d534b,x,h/2,z,.85,h,.85)
    stone.stone(0x4b433d,x,.2,z,1,.4,1)
  }
  for(let i=0;i<34;i++) {
    const x=-3+rng()*26,z=31+rng()*27,h=1.2+rng()*3.2
    stone.shape(spike,i%3?0x5d534b:0x6a5d52,x,12-h/2,z,.3+h*.13,h,.3+h*.13,turn(0,Math.PI))
    if(i<22) stone.stone(0x514942,-3+rng()*26,12,31+rng()*27,2+rng()*2,.7+rng()*.6,2+rng()*2,turn(i))
  }
  box(black,6,2.3,25.62,3.2,1.5,.14)
  for(let i=0;i<8;i++) for(let j=0;j<3;j++) glass.box((i*3+j)%5?0x3ad6a0:0xffa238,4.75+i*.36,1.85+j*.42,25.7,.14,.08,.03)
  beam(black,7.4,3,25.6,7.4,8.9,25.6,.04)
  beam(black,7.4,8.9,25.6,19,8.9,29.6,.04)
  sign(scene,'LAB  WING',19,5.3,29.53,3,.7,'#d4dadd','#1a2228')
  glass.box(0xf2fbff,19,4.55,29.56,2.6,.12,.06)
  glow(scene,19,4.4,29.9,0xdff4ff,3).material.opacity=.5
  // The exhaust fan closes the view down the duct and lights the lake below it.
  cement.box(0x5b6063,24.2,7.5,55.5,.5,7,7)
  glass.shape(drum,0xbff7ee,23.93,7.5,55.5,2.9,.03,2.9,turn(0,0,Math.PI/2))
  b.shape(ring,steel,23.85,7.5,55.5,3,3,3,turn(Math.PI/2))
  for(const a of [-1,1]) box(steel,23.8,7.5+a*1.6,55.5,.06,.08,5.6)
  glow(scene,23.4,7.5,55.5,0x8ffff0,11).material.opacity=.5
  const exhaust=group(scene,23.7,7.5,55.5),sails=batch(exhaust)
  for(let i=0;i<2;i++) sails.box(0x141a1d,0,0,0,.06,5.6,.9,turn(0,i*Math.PI/2).multiply(turn(.45)))
  sails.finish().castShadow=false
  const bat=new T.BufferGeometry()
  bat.setAttribute('position',new T.Float32BufferAttribute([-.34,.03,.04,0,0,-.1,0,0,.1,.34,.03,.04,0,0,.1,0,0,-.1],3))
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
  const drips=[[15,48],[20,54]].map(([x,z])=>{
    stone.shape(spike,0x6a5d52,x,10.6,z,.5,2.8,.5,turn(0,Math.PI))
    return {x,z,bead:cloud(0x9ffff0,.8),ring:mesh(scene,new T.RingGeometry(.8,1,20).rotateX(-Math.PI/2),
      new T.MeshBasicMaterial({color:0xbffff4,transparent:true,depthWrite:false}),x,.07,z)}
  })
  for(const x of [-12,-8]) {
    glass.box(0xffc27a,x,3.5,35,.3,.08,.3)
    beam(black,x,3.6,35,x+4,3.6,35,.02)
  }
  glow(scene,-10,3.3,35,0xffa850,2.4).material.opacity=.45

  // Power hall: two generators and the breaker wall that feeds the cameras.
  const flywheels=[-25,-19.5].map(x=>{
    metal.box(0x8a6a2e,x,1.2,38.5,3,2.4,5)
    box(black,x,2.44,38.5,3.1,.08,5.1)
    for(let i=0;i<6;i++) box(black,x,.7+i*.26,35.98,2.2,.05,.04)
    beam(steel,x+.9,2.4,37,x+.9,5.2,37,.11)
    const wheel=group(scene,x,1.3,41.14),rim=batch(wheel)
    rim.shape(ring,0x1d2326,0,0,0,.9,.9,.9)
    for(let i=0;i<3;i++) rim.box(hazard,0,0,0,.09,1.75,.05,turn(0,0,i*Math.PI/3))
    rim.finish().castShadow=false
    return wheel
  })
  box(dark,-22,1.1,28.2,3,2.2,.6)
  for(let i=0;i<9;i++) for(let j=0;j<3;j++) glass.box((i+j)%4?0x62ffb0:0xffa238,-23.2+i*.3,1.2+j*.3,28.52,.12,.12,.03)
  box(0xb5321c,-20.8,1.25,28.56,.12,.6,.12)
  const breaker=glow(scene,-20.8,1.7,28.7,0x52ffb0,1.5)
  sign(scene,'POWER  /  CCTV',-22,2.75,27.53,2.6,.5,'#16424b','#70ffdd')
  beam(black,-23.3,2.2,28.1,-23.3,5.1,28.1,.05)
  beam(black,-23.3,5.1,28.1,-15.6,5.1,28.6,.05)
  for(const [x,z] of [[-22,31.5],[-22,39],[-17,34]]) {
    glass.box(0xfff2d0,x,5.16,z,.4,.06,3)
    if(z<39) glow(scene,x,5,z,0xffe2a8,3.4).material.opacity=.42
  }
  for(let i=0;i<14;i++) box(i%2?black:hazard,-28.75+i,.012,35.75,1,.02,.3)

  // White corridor with doors north to the lab wing.
  for(let x=-24;x<=42;x+=6) {
    glass.box(0xf2fbff,x,4.37,17.5,3,.05,.5)
    if((x+24)%12===0) glow(scene,x,4.2,17.5,0xdff4ff,3).material.opacity=.36
  }
  box(teal,8.5,.012,17.5,72,.02,.25)
  for(const [x,text] of [[6,'VOICE LAB'],[20,'BOOTHS 3-4'],[35,'ARCHIVE'],[-14,'SCRIPTS']]) {
    for(const side of [-1.56,1.56]) box(steel,x+side,1.5,15.48,.12,3,.14)
    box(steel,x,3.06,15.48,3.24,.12,.14)
    sign(scene,text,x,3.62,15.53,2.4,.46,'#1a2228','#cfd8dc')
  }
  sign(scene,'RAIL DOCK  >',-22,3.5,19.47,2.6,.5,'#8f2f1a').rotation.y=Math.PI
  cement.box(0xc3c9cc,13,.525,15,9,1.05,1)
  box(steel,13,2.88,15,9,.24,.3)
  pane.box(0xffffff,13,1.9,15,9,1.72,.05)
  for(const z of [21,26]) {
    glass.box(0xffc27a,-27.44,3,z,.06,.25,.5)
    glass.box(0xf2fbff,19,4.37,z-.5,.5,.05,2)
  }
  for(const z of [-10,-2,6,13]) glass.box(0xffc27a,-27.44,3,z,.06,.25,.5)
  for(const z of [-6,10]) glow(scene,-27.2,3,z,0xffa850,2.2).material.opacity=.5
  beam(black,-27.42,3.3,-13.4,-27.42,3.3,27.4,.03)

  // Script room: where the orders are written before a voice is found for them.
  cement.box(0xb9a98c,-14,.475,6.6,9,.95,1)
  cement.box(0xb9a98c,-14,.45,10.2,4,.9,1.4)
  for(let i=0;i<4;i++) {
    box(dark,-17.3+i*2.2,1.1,6.6,.5,.3,.42)
    glass.box(0xffe2b0,-16.6+i*2.2,1.3,6.3,.12,.24,.12)
  }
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
      pane.box(0xffffff,x+a,1.8,z+c,w>d?w:.04,1.5,w>d?.04:d)
    }
    box(black,x,2.61,z,3.5,.12,3.5)
    box(0x3a2a3a,x,.03,z,3,.02,3)
    box(0x4a3550,x-out*1.6,1.3,z,.12,2.5,3.2)
    beam(steel,x,0,z,x,1.45,z,.025)
    b.stone(dark,x,1.55,z,.07,.11,.07)
    box(dark,x+out*.7,1.05,z+.5,.5,.03,.4,turn(.5,-.5))
    beam(steel,x+out*.7,0,z+.5,x+out*.7,1.04,z+.5,.02)
    glass.box(0xff3b2e,x+out*1.72,2.36,z,.04,.16,.6)
  }
  const onAir=[[2.2,3.2],[23.8,9.8]].map(([x,z])=>glow(scene,x+(x<13?1.9:-1.9),2.36,z,0xff3b2e,1.5))
  const reels=[]
  for(const x of [9,17]) {
    metal.box(dark,x,1.2,7,1,2.4,6)
    for(const side of [-1,1]) {
      for(let i=0;i<10;i++) for(let j=0;j<2;j++) glass.box((i+j+x)%3?0x62ffb0:0xffa238,x+side*.52,.5+j*.22,4.4+i*.56,.03,.07,.2)
      if(side*(13-x)>0) for(const z of [5,6,8,9]) reels.push([x+side*.54,1.75,z,side*Math.PI/2,z%2?2.6:-1.9])
    }
  }
  box(dark,13,.55,-.8,5,1.1,1.2)
  box(black,13,1.16,-.7,4.8,.06,1,turn(0,.2))
  for(let i=0;i<14;i++) glass.box(i%4?0x62ffb0:0xffa238,10.9+i*.32,1.24,-.42,.1,.05,.1)
  for(const x of [7.2,18.8]) {
    box(dark,x,2.5,-1.38,2,1.5,.2)
    reels.push([x-.45,2.75,-1.25,0,2.2],[x+.45,2.75,-1.25,0,2.2])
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
  for(const x of [31.5,39]) {
    metal.box(0x4a5258,x,1.3,6.5,1.2,2.6,10)
    for(const side of [-1,1]) for(let i=0;i<5;i++) for(let j=0;j<3;j++) {
      box([0x8a6a2e,0x3f6a5a,0x7d4630,0x54606a][(i+j*2+side+1)%4],x+side*.62,.5+j*.82,2.5+i*2,.06,.6,1.7)
    }
  }
  box(dark,39.6,.55,-.5,1.8,1.1,1.2)
  for(const side of [-.5,.5]) box(steel,39.6+side,1.4,-.5,.08,.6,.3)
  sign(scene,'MASTER REEL  >  RAIL DOCK  20:10',38.4,2.6,-1.47,4.6,.5,'#8f2f1a')
  cement.box(0xb9a98c,40.6,.475,12.6,1.4,.95,3)
  reels.push([40.6,1,12,0,1.7,1],[40.6,1,13.2,0,-2.3,1],[32.13,1.9,10.6,Math.PI/2,1.5])
  for(const [x,z] of [[35.5,3],[35.5,10]]) glass.box(0xfff4e0,x,4.97,z,2,.05,2)
  glow(scene,35.5,4.6,6.5,0xffe6bc,4).material.opacity=.3
  for(const z of [-4,-10]) glass.box(0xffc27a,37.44,3.4,z,.06,.25,.5)
  for(const x of [33.8,37.2]) for(let i=0;i<5;i++) box(hazard,x,.012,-12.2+i*2.4,.3,.02,1.6)
  // Every reel shares one geometry. Each frame only rewrites their matrices.
  const proto=batch(scene)
  proto.shape(drum,0x3a2a20,0,0,0,.3,.05,.3,turn(0,Math.PI/2))
  proto.shape(drum,0xb9c0c4,0,0,0,.08,.08,.08,turn(0,Math.PI/2))
  for(let i=0;i<3;i++) proto.box(0xb9c0c4,0,0,.035,.08,.62,.02,turn(0,0,i*Math.PI/3))
  const disc=proto.finish()
  disc.removeFromParent()
  const spools=new T.InstancedMesh(disc.geometry,disc.material,reels.length),pose=new T.Object3D()
  spools.frustumCulled=false
  scene.add(spools)

  // Rail dock: platform, crane, dispatch office and the fortress freight.
  cement.box(tone.hall[1],10.5,-.45,-21,80,.9,15)
  cement.box(0x3d4144,10.5,-1.1,-32,84,.4,7)
  box(hazard,10.5,.012,-28.1,80,.02,.3)
  for(const side of [-1,1]) box(0x4a4e50,10.5,-.74,-31.2+side*.72,84,.14,.08)
  for(let x=-31;x<53;x+=1.5) box(0x33281f,x,-.86,-31.2,.26,.1,2.4)
  for(let x=-24;x<=48;x+=8) {
    cement.box(0x666b6d,x,4.5,-13.72,.8,9,.44)
    cement.box(0x666b6d,x,4.5,-35.28,.8,9,.44)
    cement.box(0x666b6d,x,8.7,-24.5,.8,.6,21.6)
    glass.box(0xffcf8a,x,8.36,-21,.5,.08,1.6)
    if((x+24)%16===0) glow(scene,x,8.1,-21,0xffb45c,5).material.opacity=.4
  }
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
    pane.box(0xffffff,x,1.75,z,w>d?w:.05,1.4,w>d?.05:d)
  }
  box(black,27,2.9,-16.85,6.7,.14,6.8)
  box(black,27,2.63,-20,6.4,.4,.42)
  sign(scene,'DISPATCH',27,2.63,-20.23,2.6,.36,'#101418','#ffb45c').rotation.y=Math.PI
  box(dark,27,.5,-19.1,3,1,.9)
  box(black,26.4,1.3,-19.3,.9,.6,.08)
  glass.box(0x66ffd0,26.4,1.3,-19.25,.8,.5,.03)
  box(0xe9e2cf,27.6,1.02,-19,.4,.02,.55,turn(.2))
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
    g.box(0x1b1e20,c,.2,z,11,.24,2.5)
    for(const end of [-3.6,3.6]) {
      g.box(black,c+end,-.2,z,2.2,.3,1.8)
      for(const a of [-.7,.7]) for(const side of [-1,1]) g.shape(tyre,0x2a2d2f,c+end+a,-.25,z+side*.72,.42,.14,.42,turn(0,Math.PI/2))
    }
    for(const end of [.25,11.75]) g.box(black,x+end,.1,z,.5,.2,.3)
    body(g,c)
  }
  const flat=(g,c)=>{
    g.box(0x4d5a3f,c-2.3,1.1,z,4.6,1.55,2.3)
    g.box(0x5d5545,c+2.6,.95,z,3.4,1.25,2.2)
    for(const x of [-3.6,-1,1.6,3.6]) g.box(black,c+x,1.14,z,.08,1.66,2.42)
    for(const x of [-5.2,5.2]) for(const side of [-1,1]) g.box(0x2a2d2f,c+x,.9,z+side*1.2,.1,1.2,.1)
  }
  const boxcar=(g,c)=>{
    g.box(0x6e3524,c,1.85,z,10.6,3,2.8)
    g.box(0x2a2d2f,c,3.42,z,10.8,.14,3)
    g.box(0x57291c,c,1.75,z+1.42,2.6,2.6,.06)
    for(let i=0;i<9;i++) if(i<3 || i>5) g.box(0x57291c,c-4.8+i*1.2,1.85,z+1.42,.08,3,.05)
    for(let i=0;i<5;i++) g.box(black,c+4.9,.7+i*.5,z+1.46,.5,.05,.05)
  }
  const train=group(scene),rake=batch(train)
  for(let k=-6;k<2;k++) wagon(rake,2+12*k,k&1?boxcar:flat)
  const cars=rake.finish(),tail=mesh(train,cars.geometry,cars.material,96)
  const head=group(scene),engine=batch(head),lit=batch(head)
  wagon(engine,26,(g,c)=>{
    g.box(0x2b3033,c,1.85,z,10.6,3,2.8)
    g.box(black,c,3.42,z,10.8,.14,3)
    for(const x of [-4,-1.4,1.4,4]) g.box(0x1b1e20,c+x,1.85,z+1.42,.3,3,.06)
    for(let i=0;i<12;i++) g.box(i%2?black:hazard,c-4.85+i*.88,.6,z+1.43,.88,.5,.04)
    g.box(0x1b1e20,c,1.9,z+1.45,1.5,2,.08)
  })
  wagon(engine,38,(g,c)=>{
    g.box(0x2f4a3a,c+1.6,1.5,z,7.6,2.3,2.2)
    g.box(0x263c2f,c-3.6,1.95,z,2.8,3.2,2.8)
    g.box(black,c-3.6,3.6,z,3.1,.12,3)
    for(let i=0;i<5;i++) g.box(i%2?black:hazard,c+5.44,.55+i*.36,z,.06,.36,2.2)
    g.beam(black,c+3.2,2.6,z,c+3.2,3.5,z,.2)
    for(const side of [-1,1]) g.box(0x1b1e20,c+1.6,2.75,z+side*1.2,7.4,.05,.05)
  })
  engine.finish()
  for(const side of [-1,1]) lit.box(0xffe2a8,40.4+side*.7,2.7,z+1.41,1,.8,.03)
  lit.box(0xfff4d0,49.47,2.2,z,.05,.34,.6)
  lit.box(0x58c8ff,32,1.9,z+1.5,.3,.3,.03)
  lit.finish().material=new T.MeshBasicMaterial({vertexColors:true})
  sign(head,'MASTER REEL',29.4,2.5,z+1.47,3,.5,'#101418','#ffb45c')
  glow(head,49.7,2.2,z,0xfff0c8,5)
  glow(head,32,1.9,z+1.6,0x58c8ff,1.5)
  const fumes=[0,1].map(()=>cloud(0x34383a,.4))
  let left=null

  stone.finish(basalt,5)
  pane.finish().material=new T.MeshBasicMaterial({color:0x9fe8ff,opacity:.14,transparent:true,depthWrite:false,side:T.DoubleSide})

  return (s,t,dt)=>{
    intake.rotation.x=t*4.6
    exhaust.rotation.x=-t*.9
    wheels.forEach((wheel,i)=>wheel.rotation.x=t*(3.2+i))
    flywheels.forEach((wheel,i)=>wheel.rotation.z=t*(6+i))
    ripple.offset.set(t*.012,t*.02)
    drips.forEach(({x,z,bead,ring},i)=>{
      const fall=(t*.45+i*.53)%1,drop=Math.min(1,fall*2.2),wide=Math.max(0,fall-.45)*1.8
      bead.position.set(x,9.2-9.1*drop*drop,z)
      bead.scale.set(.09,.22,1)
      bead.visible=drop<1
      ring.scale.setScalar(.1+wide*1.6)
      ring.material.opacity=wide?.6*(1-wide):0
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
