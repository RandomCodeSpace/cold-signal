// The train is the frame of reference for movement, gunfire and checkpoints.
const cars=[112,92,72,52,32,12,-8,-28]
const freightBoxes=[
  [0,104,4.8,5,3.2],[-1.5,93,4.8,8,3.4],[1.2,83,4.6,4.8,3.4],
  [-1.6,60,4.9,6,3.2],[1.6,46,4.8,8,3.4],[0,23,4.7,5,3.5],
  [-1.5,-5,5,5,2.9],[1.4,-16,5,6,3.5]
]
const rails=[-1,1].map(side=>['sill',side*4.55,42,.17,160,.16])

// Project the merged batch once. Keep the shared wear map until both images arrive.
export function finishSurface(T,parts,wear,name,metres,gain=1) {
  const {material}=parts.finish(wear,metres)
  const loader=new T.TextureLoader()
  Promise.all(['','-n'].map(s=>loader.loadAsync('./assets/tex/'+name+s+'.webp'))).then(([map,normalMap])=>{
    for(const t of [map,normalMap]) {
      t.wrapS=t.wrapT=T.RepeatWrapping
      t.anisotropy=4
    }
    map.colorSpace=T.SRGBColorSpace
    material.color.setScalar(gain)
    material.map=map
    material.normalMap=normalMap
    material.needsUpdate=true
  }).catch(error=>console.warn('Using fallback for '+name,error))
}

// Cut all wagon markings from a single sheet, including the route numbers.
function markings(T,scene,mesh,texture) {
  const map=texture(1024,ctx=>{
    ctx.fillStyle='#f6f2d7'
    ctx.textBaseline='middle'
    for(let i=0;i<8;i++) {
      const y=i*128
      ctx.font='bold 116px monospace'
      ctx.fillText('0'+(8-i),10,y+66)
      ctx.font='bold 54px monospace'
      ctx.fillText('DF  '+(48510+17*i)+' - '+(i+1),226,y+35)
      ctx.font='bold 36px monospace'
      ctx.fillText('TARE  26 400 KG',230,y+96)
      for(let x=24;x<650;x+=36) ctx.clearRect(x,y,3,128)
    }
  })
  const positions=[],uv=[]
  function stamp(i,x,y,z,side,serial=false) {
    const w=serial?1.25:.56,h=serial?.36:.45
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
    mesh(scene,g,new T.MeshLambertMaterial({map,alphaTest:.45}))
  }
  return {stamp,finish}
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
    {x:0,z:-32,name:'Reach the engine',action:'Take controls'}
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
  build({scene,T,b,glass,ice,glow,group,batch,sign,blocks,sky,sun,rng,mesh,texture,trees,granite,wear}) {
    const dark=0x20272c,steel=0x87969c,yellow=0xffb543,red=0xda5535
    const sides=[-1,1],plate=batch(scene),frame=batch(scene),rust=batch(scene)
    const wood=batch(scene),cloth=batch(scene),labels=markings(T,scene,mesh,texture)
    const bolt=new T.CircleGeometry(.034,6)
    for(const [i,z] of cars.entries()) {
      const end=i===0?116:z+9.7,mid=(z-9.7+end)/2,length=end-z+9.7
      rust.box(0x987f75,0,-.46,mid,8.89,.78,length)
      plate.box(0xe6e7e9,0,-.045,mid,8.89,.08,length)
      if(i) {
        frame.box(dark,0,-.32,z,5.4,.45,20)
        for(const s of sides) {
          const x=s*3.67
          rust.beam(0xffc7a0,x,-.28,end-.14,x,-.28,end+.73,.16)
          frame.box(steel,x,-.28,end+.3,.46,.41,.15)
        }
      }
      plate.box(0xffefd8,0,-.025,z-9.93,8.8,.05,.73)
      for(const s of sides) {
        frame.box(yellow,s*4.22,.008,mid,.14,.024,length)
        frame.box(steel,s*4.4,-.095,mid,.13,.22,length)
        for(const h of [.56,1.1]) {
          frame.beam(steel,s*4.4,h,end-.1,s*4.4,h,z-9.6,.047)
          if(!i) frame.beam(steel,s*4.4,h,end-.1,s*4.4,h-1.3,z+9.6,.047)
        }
        for(let j=-9;j<=9;j+=3) {
          const y=freight.ground(0,z+j)
          frame.beam(yellow,s*4.4,y,z+j,s*4.4,y+1.12,z+j,.063)
          rust.box(0xe9ab7a,s*4.4,y+.1,z+j,.18,.21,.18)
          frame.box(steel,s*4.4,y+.98,z+j,.14,.09,.14)
        }
        for(const side of sides) {
          const x=s*4.27,u=z+side*9.4,y=freight.ground(x,u)
          frame.box(dark,x,y+.42,u,.18,.84,.2)
          glass.box(0xf95729,x,y+.79,u,.2,.1,.22)
        }
        for(let j=-2;j<=2;j++) b.box(dark,s*4.27,-.32,z+j*3.8,.45,.51,1.6)
      }
      const y=.73+freight.ground(0,z+9.28)
      frame.box(0x304052,-3.95,y,z+9.28,.64,.54,.05)
      labels.stamp(i,-3.95,y,z+9.31,0)
    }
    // The rear ladder opens onto a sloping loading plate.
    const ramp=new T.BoxGeometry(),slope=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.atan(.23))
    const length=6*Math.hypot(1,.23)
    plate.shape(ramp,0xf5f5f5,0,freight.ground(0,119)-.046,119,8.88,.09,length,slope)
    for(const s of sides) frame.shape(ramp,yellow,s*4.22,freight.ground(0,119),119,.14,.025,length,slope)
    for(let z=116.2;z<122;z+=.55) frame.box(steel,0,freight.ground(0,z),z,8.19,.045,.07)
    let serial=0
    for(const {kind,x,z,w,d,h} of blocks) {
      if(kind==='van') {
        const paint=z>90?red:z>30?0x49859c:0x76917a,front=z+d/2
        frame.box(paint,x,h/2,z,w,h,d)
        frame.box(dark,x,h/2,front,.046,h,.06)
        labels.stamp(cars.findIndex(center=>Math.abs(center-z)<=10),x+.44,1.94,front+.014,0)
        for(const s of sides) {
          const post=x+s*(w/2-.1)
          rust.box(0xccac93,post,h/2,front,.2,h,.18)
          for(const y of [.26,.7,h-.68,h-.26]) {
            frame.shape(bolt,0xdedbd6,post,y,front+.093,1,1,1)
            frame.box(steel,post-s*.2,y,front+.04,.32,.098,.075)
          }
          for(const j of sides) {
            const u=x+s*w*.27+j*.29
            frame.beam(steel,u,.16,front+.09,u,h-.16,front+.09,.054)
            for(const y of [.38,1.2,h-.37]) frame.box(dark,u,y,front+.08,.16,.11,.18)
            frame.box(0xc6c3ad,u-s*.16,1.2,front+.19,.35,.065,.06)
          }
          for(const y of [.13,h-.12]) {
            frame.box(dark,x,y,z+s*d/2,w,.18,.19)
            rust.box(0xd5b098,x+s*w/2,y,z,.1,.18,d)
          }
          const wall=x+s*w/2
          for(let j=.2;j<d;j+=.62) frame.box(paint,wall,h/2,z-d/2+j,.1,h-.32,.12)
          frame.box(dark,wall,1.53,z,.15,2.7,2.56)
          frame.box(paint,wall,1.53,z,.17,2.59,2.42)
          for(const y of [.27,2.79]) frame.box(steel,wall,y,z,.23,.09,2.91)
          frame.box(steel,wall,1.24,z+.94,.21,.43,.08)
          labels.stamp(serial,wall+s*.1,2.19,z-.33,s,true)
        }
        serial++
      } else if(kind==='coach') {
        frame.box(yellow,x,h/2,z,w,h,d)
        frame.box(0x40525b,x,.4,z,w+.035,.8,d+.035)
        frame.box(0xffeaca,x,2.79,z,w+.04,.13,d+.04)
        if(w>d) {
          const jamb=Math.sign(x)*1.065
          frame.box(dark,jamb,1.73,z,.13,3.46,.32)
          frame.box(steel,x,1.72,z,1.34,1.27,.26)
          frame.box(dark,x,1.72,z,1.21,1.15,.27)
          for(let j=-3;j<=3;j++) frame.box(0x6d7c80,x,1.72+j*.14,z,1.12,.089,.29)
          frame.box(0xd1be92,x,.79,z,1.82,.076,.29)
        }
      } else if(kind==='desk') {
        sign(scene,z<0?'RELEASE':z<20?'MASTER':'OPTICS',x,1.31,z+.065,.95,.42,'#181923','#f9c565')
      }
    }
    labels.finish()
    frame.box(steel,0,3.59,12,6.28,.26,14.36)
    // Darken the floor at the wall and beneath the seats.
    const floor=new T.PlaneGeometry(5.94,14,12,1).rotateX(-Math.PI/2)
    const shades=[]
    for(let i=0;i<floor.attributes.position.count;i++) {
      const x=Math.abs(floor.attributes.position.getX(i))
      new T.Color(0xffeada).multiplyScalar(Math.min(1,3.16-x)).toArray(shades,i*3)
    }
    floor.setAttribute('color',new T.Float32BufferAttribute(shades,3))
    wood.shape(floor,null,0,.012,12,1,1,1)
    for(const s of sides) {
      wood.box(0xffdfb3,s*2.92,.62,12,.08,1.22,13.8)
      for(const y of [.15,1.23,2.54,3.27]) frame.box(0xe0c894,s*2.9,y,12,.13,.075,13.8)
      frame.box(0xf0ebd9,s*2.932,2.97,12,.07,.78,13.8)
      // A shallow parcel rack and closed blinds keep the solid sides opaque.
      for(const x of [2.62,2.72,2.82]) frame.beam(steel,s*x,2.62,5.2,s*x,2.62,18.8,.026)
      frame.beam(steel,s*2.62,2.74,5.2,s*2.62,2.74,18.8,.029)
      for(let i=0;i<6;i++) {
        const z=6.25+2.3*i
        frame.box(dark,s*3.03,1.88,z,.24,1.2,1.92)
        frame.box(0x91a7ae,s*3.03,1.88,z,.26,1.04,1.77)
        for(let j=-3;j<=3;j++) frame.box(j===-3?0xb2bdc0:0x687e8b,s*3.03,1.88+j*.14,z,.31,.083,1.78)
        // Fold-down seats. Leave the crate bay clear.
        if(s>0 && i===4) continue
        frame.box(dark,s*2.77,.39,z,.34,.13,1.84)
        cloth.box(0x529099,s*2.77,.5,z,.35,.13,1.8)
        for(const dz of [-.45,.45]) {
          cloth.box(0x497a81,s*2.84,.87,z+dz,.14,.57,.87)
          cloth.box(0x77a2a6,s*2.77,1.08,z+dz,.06,.12,.8)
          frame.box(dark,s*2.8,.23,z+dz,.17,.24,.072)
        }
        for(const dz of [-.91,.91]) {
          frame.box(steel,s*2.77,.59,z+dz,.31,.37,.05)
          wood.box(0xf3c196,s*2.77,.79,z+dz,.34,.06,.09)
        }
      }
    }
    for(let i=0;i<=6;i++) {
      const z=5.1+i*2.3
      frame.box(0xbec4bf,0,3.41,z,5.88,.11,.12)
      for(const s of sides) {
        frame.box(steel,s*2.88,1.75,z,.15,3.5,.12)
        frame.beam(steel,s*2.9,3.04,z,s*2.62,2.6,z,.034)
      }
    }
    for(const z of [7.4,12,16.6]) {
      frame.box(dark,0,3.34,z,2,.12,.4)
      for(const dz of [-.08,.08]) glass.box(0xffe7b1,0,3.26,z+dz,1.78,.05,.11)
      const light=new T.PointLight(0xffd49c,42,4.65)
      light.position.set(0,3.09,z)
      scene.add(light)
    }
    frame.box(yellow,0,3,19,2.2,.95,.24)
    sign(scene,'COURIER   /   03',0,3,19.15,2.7,.59)
    const reel=group(scene,0,1.21,8.28),spool=batch(reel)
    for(const s of sides) {
      const x=.86*s
      frame.beam(steel,.27*s,1.21,8.28,x,1.21,8.28,.035)
      frame.box(dark,x,1.13,8.12,.38,.28,.32)
      spool.beam(0xa48e71,x,0,0,x,0,.09,.17)
      spool.beam(0xd3d7cb,x,0,.09,x,0,.11,.19)
      spool.beam(dark,x,0,.11,x,0,.14,.054)
      for(let i=0;i<3;i++) {
        const u=x+.11*Math.sin(i*2.094),v=.11*Math.cos(i*2.094)
        spool.beam(dark,u,v,.11,u,v,.114,.043)
      }
    }
    spool.finish()
    frame.box(red,0,2,-36,8.7,4,4)
    finishSurface(T,frame,wear,'steel',1,2.35)
    finishSurface(T,rust,wear,'rust',2.5,1.3)
    finishSurface(T,plate,wear,'treadplate',.8,1.8)
    finishSurface(T,wood,wear,'planks',1.2,2.4)
    finishSurface(T,cloth,wear,'fabric',.25,2.7)
    ice.box(0xc9ced2,0,4,-36,8.8,.15,4.1)
    for(const s of sides) {
      b.box(dark,s*2,2.32,-33.94,3.24,1.31,.09)
      glass.box(0xffebad,s*3.72,3.6,-33.91,.44,.3,.12)
      glow(scene,s*3.72,3.62,-33.74,0xffa240,5)
    }
    sign(scene,'M  /  91',0,1,-33.91,2.4,.61)
    sign(scene,'DANGER    25 kV',0,2.53,106.68,2.1,.57,'#d9a12c','#201a13')
    // Rails, sleepers, catenary and rock cuts pass the cars at 65 km/h.
    const scenery=group(scene),track=batch(scenery),cliffs=batch(scenery)
    for(let z=0;z<96;z+=1.5) track.box(0x5d4a3d,0,-1.72,z,24,.28,.46)
    for(const s of sides) {
      for(const x of [2.2,9,12]) track.box(steel,s*x,-1.55,48,.17,.23,96)
      for(let j=0;j<22;j++) {
        const r=2+rng()*5
        cliffs.stone(j%2?0xd8c2ac:0xad9a88,s*(20+rng()*24),-3,j*4.4,r,r*(1+rng()),r*1.8)
      }
      for(const z of [0,32,64]) {
        track.box(steel,7.7*s,3.8,z,.34,11.3,.36)
        track.beam(dark,7.7*s,6.3,z,s*4.7,9.2,z,.14)
        for(let j=0;j<4;j++) track.box(yellow,7.7*s,j*.48,z,.38,.18,.41)
        track.beam(0x242528,s*2,8.13,z,s*2,8.13,z+32,.045)
        track.box(steel,2*s,8.65,z,.23,1.13,.2)
        if(s===1) track.box(dark,0,9.1,z,15.7,.33,.32)
      }
    }
    const landscape=texture(256,(ctx,n)=>{
      ctx.fillStyle='#654d3d'
      ctx.fillRect(0,0,n,n)
      for(let i=0;i<8000;i++) {
        ctx.fillStyle=i%2?'#301d1855':'#e4c3a755'
        ctx.fillRect(rng()*n,rng()*n,4,2)
      }
    })
    landscape.wrapS=landscape.wrapT=T.RepeatWrapping
    landscape.repeat.set(16,16)
    mesh(scenery,new T.PlaneGeometry(200,96).rotateX(-Math.PI/2),new T.MeshLambertMaterial({map:landscape}),0,-1.83,48)
    track.finish()
    cliffs.finish(granite,5)
    const tree=new T.PlaneGeometry(1,1)
    const uv=tree.attributes.uv
    for(let i=0;i<uv.count;i++) uv.setX(i,uv.getX(i)/3)
    const forest=new T.InstancedMesh(tree,new T.MeshBasicMaterial({map:trees,color:0xd5a57f,alphaTest:.45,side:T.DoubleSide}),96)
    const pine=new T.Object3D()
    for(let i=0;i<forest.count;i++) {
      const h=7+10*rng()
      pine.position.set((i%2?1:-1)*(17+33*rng()),h/2-3,rng()*96)
      pine.rotation.y=rng()*Math.PI
      pine.scale.set(h*.45,h,1)
      pine.updateMatrix()
      forest.setMatrixAt(i,pine.matrix)
    }
    scenery.add(forest)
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
    engine.box(dark,0,-.5,0,4.6,1,21)
    engine.box(red,0,1.61,0,4.22,3.3,20.8)
    engine.box(steel,0,3.26,0,4.26,.4,20.5)
    engine.box(yellow,0,.6,0,4.25,.37,20.87)
    for(const z of [-8.4,8.4]) {
      engine.box(dark,0,2.39,z,4.28,1.27,3.7)
      for(const x of [-1.65,-.73,.73,1.65]) {
        engine.box(steel,x,2.38,z, .12,1.4,3.74)
        engine.beam(dark,x,-.94,z-1.9,x,-.94,z+1.9,.43)
      }
      engine.box(steel,0,3.55,z,4.41,.22,3.86)
    }
    for(let i=-5;i<=5;i++) {
      engine.box(dark,-2.13,1.77,i,.11,1.32,.72)
      for(let k=-3;k<=3;k++) engine.box(steel,-2.2,1.77+.16*k,i,.05,.05,.72)
    }
    for(const x of [-1.52,1.52]) {
      engine.beam(0xf8d279,x,1.21,10.4,x,1.21,10.51,.21)
      glow(escort,x,1.21,10.56,0xffba65,5)
    }
    engine.finish(wear,2.1)
    sign(escort,'E  /  42',-2.15,1.24,8.35,2.57,.67,'#712018').rotation.y=-Math.PI/2
    sign(escort,'E  /  42',0,1.26,10.44,1.72,.58)
    sun.position.set(-70,33,46)
    glow(sky,-63,18,-129,0xff9141,115).material.opacity=.62
    return (s,t)=>{
      reel.visible=s.stage<3
      const braking=t-(s.diverted??t)
      escort.position.z=-11+Math.sin(t*.4)*2+braking*Math.min(braking,16)
      escort.visible=braking<11
      passing.forEach((m,i)=>m.position.z=offsets[i]+(18*t)%96)
    }
  }
}
