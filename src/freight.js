// The train is the frame of reference for movement, gunfire and checkpoints.
const cars=[112,92,72,52,32,12,-8,-28]
const freightBoxes=[
  [0,104,4.8,5,3.2],[-1.5,93,4.8,8,3.4],[1.2,83,4.6,4.8,3.4],
  [-1.6,60,4.9,6,3.2],[1.6,46,4.8,8,3.4],[0,23,4.7,5,3.5],
  [-1.5,-5,5,5,2.9],[1.4,-16,5,6,3.5]
]
const rails=[-1,1].map(side=>['sill',side*4.55,42,.17,160,.16])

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
  build({scene,T,b,metal,glass,ice,glow,group,batch,sign,blocks,sky,sun,rng,mesh,texture,trees,granite,wear}) {
    const dark=0x20272c,steel=0x536067,yellow=0xe4952f,red=0x9e3a22
    const sides=[-1,1]
    for(const [i,z] of cars.entries()) {
      const end=i===0?116:z+9.7
      metal.box(steel,0,-.43,(z-9.7+end)/2,8.89,.84,end-z+9.7)
      if(i) b.box(dark,0,-.32,z,5.4,.45,20)
      b.box(steel,0,-.025,z-9.7,8.8,.05,.8)
      for(const s of sides) {
        b.box(yellow,s*4.22,.01,(z-9.7+end)/2,.14,.04,end-z+9.7)
        for(const h of [.56,1.1]) b.beam(steel,s*4.4,h,z+9.6,s*4.4,h,z-9.6,.047)
        for(let j=-9;j<=9;j+=3) b.beam(yellow,s*4.4,0,z+j,s*4.4,1.12,z+j,.063)
        for(const side of sides) {
          const x=s*4.27,u=z+side*9.4
          b.box(dark,x,.42,u,.18,.84,.2)
          glass.box(0xf95729,x,.79,u,.2,.1,.22)
        }
        for(let j=-2;j<=2;j++) b.box(dark,s*4.27,-.32,z+j*3.8,.45,.51,1.6)
      }
      sign(scene,'0'+(8-i),-3.95,.73,z+9.28,.64,.54)
    }
    // The rear ladder opens onto a sloping loading plate.
    for(let j=0;j<24;j++) {
      b.box(j%4?steel:yellow,0,-.23*(j+.5)/4-.04,116+(j+.5)/4,8.7,.09,.26)
    }
    for(const {kind,x,z,w,d,h} of blocks) {
      if(kind==='van') {
        const paint=z>90?red:z>30?0x346273:0x4e6257
        metal.box(paint,x,h/2,z,w,h,d)
        for(const s of sides) {
          b.box(dark,x+s*w*.47,h*.5,z+d/2,.14,h,.18)
          for(let j=-1;j<2;j+=2) {
            b.beam(steel,x+s*w*.27+j*.29,.16,z+d/2+.09,x+s*w*.27+j*.29,h-.16,z+d/2+.09,.054)
          }
          for(const y of [.13,h-.12]) b.box(dark,x,y,z+s*d/2,w,.18,.19)
          for(let j=.2;j<d;j+=.62) b.box(paint,x+s*w/2,h*.5,z-d/2+j,.1,h-.32,.12)
          b.box(0xa89c76,x+s*w*.4,1,z+d/2+.01,.36,.38,.04)
        }
      } else if(kind==='coach') {
        metal.box(yellow,x,h/2,z,w,h,d)
        b.box(dark,x,.53,z,w+.06,.58,d+.06)
        b.box(0xffeaca,x,2.7,z,w+.06,.14,d+.06)
      } else if(kind==='desk') {
        sign(scene,z<0?'RELEASE':z<20?'MASTER':'OPTICS',x,1.31,z+.065,.95,.42,'#181923','#f9c565')
      }
    }
    metal.box(steel,0,3.59,12,6.28,.26,14.36)
    for(let z=7;z<19;z+=3) {
      glass.box(0xffca8a,0,3.44,z,1.8,.06,.23)
      for(const s of sides) b.box(dark,2.91*s,1.75,z,.15,3.5,.14)
    }
    b.box(yellow,0,3,19,2.2,.95,.24)
    sign(scene,'COURIER   /   03',0,3,19.15,2.7,.59)
    const reel=group(scene,0,1.21,8.28)
    const spool=batch(reel)
    for(const x of [-.27,.27]) {
      spool.beam(steel,x,0,0,x,0,.15,.21)
      spool.beam(dark,x,0,.15,x,0,.19,.068)
    }
    spool.finish()
    metal.box(red,0,2,-36,8.7,4,4)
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
